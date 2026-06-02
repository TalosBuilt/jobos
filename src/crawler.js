import { launchBrowser } from './browser.js';
import { buildSearchUrl, randomUserAgent, CAPTCHA_SIGNALS } from './config.js';
import { extractSearchStubs, hasNextPage } from './extractors/searchPage.js';
import { extractJobDetail } from './extractors/jobPage.js';
import { randomDelay, humanDelay, captchaDelay } from './utils/delay.js';
import { saveResults } from './utils/output.js';
import { upsertJobs } from './db.js';
import logger from './utils/logger.js';

function isCaptchaPage(page) {
  const title = page.url() + ' ' + (page.title ? '' : '');
  return CAPTCHA_SIGNALS.some(sig => title.toLowerCase().includes(sig));
}

async function checkCaptcha(page) {
  const title = await page.title().catch(() => '');
  const url = page.url();
  return CAPTCHA_SIGNALS.some(sig =>
    title.toLowerCase().includes(sig) || url.toLowerCase().includes(sig)
  );
}

async function fetchSearchPage(browser, url) {
  const ua = randomUserAgent();
  const { page, ctx } = await browser.newPage(ua);
  try {
    logger.info(`Fetching SERP: ${url}`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 });

    if (await checkCaptcha(page)) {
      logger.warn('CAPTCHA detected on SERP — waiting and skipping page');
      await captchaDelay();
      return [];
    }

    // Simulate scroll before extracting
    for (let i = 0; i < 3; i++) {
      await page.evaluate(() => window.scrollBy(0, 300 + Math.random() * 200));
      await randomDelay(300, 800);
    }

    const stubs = await extractSearchStubs(page);
    const more = await hasNextPage(page);
    logger.info(`  Found ${stubs.length} jobs on page`);
    return { stubs, more };
  } finally {
    await ctx.close();
  }
}

async function fetchJobPage(browser, stub, attempt = 0) {
  const ua = randomUserAgent();
  const { page, ctx } = await browser.newPage(ua);
  try {
    logger.info(`  Scraping job: ${stub.title ?? stub.id} @ ${stub.company ?? '?'}`);
    const job = await extractJobDetail(page, stub);

    if (await checkCaptcha(page)) {
      logger.warn(`  CAPTCHA on job ${stub.id} — skipping`);
      await captchaDelay();
      return null;
    }

    return job;
  } catch (err) {
    if (attempt < 2) {
      logger.warn(`  Retry ${attempt + 1} for job ${stub.id}: ${err.message}`);
      await randomDelay(3000, 6000);
      return fetchJobPage(browser, stub, attempt + 1);
    }
    logger.error(`  Failed job ${stub.id} after retries: ${err.message}`);
    return null;
  } finally {
    await ctx.close();
  }
}

export async function run({ queries, location, pages: maxPages }) {
  const browser = await launchBrowser();
  const allJobs = [];

  try {
    // Phase 1: collect all stubs across all queries, deduplicated by job ID
    const seenIds = new Set();
    const allStubs = [];

    for (const query of queries) {
      logger.info(`--- Query: "${query}" ---`);
      for (let pageNum = 0; pageNum < maxPages; pageNum++) {
        const url = buildSearchUrl(query, location, pageNum * 10);
        const result = await fetchSearchPage(browser, url);

        if (!result || !result.stubs) break;

        for (const stub of result.stubs) {
          if (!seenIds.has(stub.id)) {
            seenIds.add(stub.id);
            allStubs.push(stub);
          }
        }

        if (!result.more) {
          logger.info('No more SERP pages — stopping pagination');
          break;
        }

        if (pageNum < maxPages - 1) await randomDelay();
      }
    }

    logger.info(`Collected ${allStubs.length} unique job stubs — starting detail scrape`);

    // Phase 2: scrape each job detail page
    for (let i = 0; i < allStubs.length; i++) {
      const stub = allStubs[i];
      const job = await fetchJobPage(browser, stub);
      if (job) allJobs.push(job);

      // Occasional longer human pause
      if ((i + 1) % 5 === 0) {
        logger.info(`  Pausing after ${i + 1} jobs...`);
        await humanDelay();
      } else {
        await randomDelay();
      }
    }

    const filepath = await saveResults(allJobs);
    const upserted = upsertJobs(allJobs);
    logger.info(`Done. ${allJobs.length} jobs saved to ${filepath} and ${upserted} upserted to SQLite`);
    return filepath;
  } finally {
    await browser.close();
  }
}
