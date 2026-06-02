import { SELECTORS } from '../config.js';
import { parseSalary } from './salary.js';
import { detectVisa } from './visa.js';

async function safeText(page, ...selectors) {
  for (const sel of selectors) {
    try {
      const text = await page.$eval(sel, el => el.innerText.trim());
      if (text) return text;
    } catch (_) { /* try next selector */ }
  }
  return null;
}

async function safeTexts(page, selector) {
  try {
    return await page.$$eval(selector, els => els.map(e => e.innerText.trim()).filter(Boolean));
  } catch (_) {
    return [];
  }
}

function deriveWorkArrangement(location, description) {
  const haystack = `${location ?? ''} ${(description ?? '').slice(0, 400)}`.toLowerCase();
  if (/\bremote\b/.test(haystack)) return 'remote';
  if (/\bhybrid\b/.test(haystack)) return 'hybrid';
  if (/\bin[- ]person\b|\bonsite\b|\bon[- ]site\b/.test(haystack)) return 'onsite';
  return 'not_specified';
}

function parseRating(text) {
  if (!text) return null;
  // Extract first decimal number in range 0.0–5.0 (company star rating)
  const m = text.match(/\b([0-4]\.\d|5\.0)\b/);
  return m ? parseFloat(m[1]) : null;
}

function parseReviews(text) {
  if (!text) return null;
  const m = text.replace(/,/g, '').match(/(\d+)/);
  return m ? parseInt(m[1], 10) : null;
}

export async function extractJobDetail(page, stub) {
  await page.goto(stub.url, { waitUntil: 'domcontentloaded', timeout: 30_000 });

  try {
    await page.waitForSelector(SELECTORS.DESCRIPTION, { timeout: 15_000 });
  } catch (_) {
    // Page may have loaded without the standard description container
  }

  // Dismiss any sign-in modal
  try {
    await page.click(SELECTORS.MODAL_CLOSE, { timeout: 2000 });
    await page.waitForTimeout(400);
  } catch (_) { /* no modal */ }

  // Try to expand benefits section
  try {
    await page.click(SELECTORS.BENEFITS_TOGGLE, { timeout: 2000 });
    await page.waitForTimeout(600);
  } catch (_) { /* benefits toggle not present */ }

  const description = await safeText(page, SELECTORS.DESCRIPTION);
  const rawSalary = await safeText(page, SELECTORS.SALARY_SNIPPET);
  const ratingText = await safeText(page, SELECTORS.COMPANY_RATING);
  // Review count lives in an async-loaded container — give it a moment
  await page.waitForTimeout(800);
  const reviewsContainerText = await safeText(page, SELECTORS.COMPANY_REVIEWS_CONTAINER);
  const reviewsText = reviewsContainerText?.match(/([\d,]+)\s+reviews/i)?.[0] ?? null;
  const locationDetail = await safeText(page, SELECTORS.LOCATION_DETAIL);
  const company = await safeText(page, SELECTORS.COMPANY_NAME);
  const title = await safeText(page, SELECTORS.JOB_TITLE);
  // Job type: filter tile texts to recognized job type values only
  const KNOWN_JOB_TYPES = /^(full[- ]?time|part[- ]?time|contract|temporary|internship|permanent|freelance|per diem|casual)$/i;
  const allTiles = await safeTexts(page, SELECTORS.JOB_TYPE_TILES);
  const jobTypeChips = allTiles.filter(t => KNOWN_JOB_TYPES.test(t.trim()));
  const benefits = await safeTexts(page, SELECTORS.BENEFITS_LIST);

  const location = locationDetail ?? stub.location;

  return {
    id: stub.id,
    crawled_at: new Date().toISOString(),
    url: stub.url,
    title: title ?? stub.title,
    company: company ?? stub.company,
    location,
    posted: stub.posted,
    work_arrangement: deriveWorkArrangement(location, description),
    job_type: jobTypeChips,
    salary: parseSalary(rawSalary),
    description,
    benefits,
    company_rating: parseRating(ratingText),
    company_reviews: parseReviews(reviewsText),
    visa_sponsorship: detectVisa(description ?? '', (company ?? stub.company) ?? ''),
  };
}
