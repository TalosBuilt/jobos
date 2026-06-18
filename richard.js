/**
 * Richard Barrett — curated multi-category crawl.
 * Runs a controlled set of targeted searches, then exports and analyzes results.
 *
 * Usage:  npm run richard
 * Flags:  --dry-run   print plan without crawling
 *         --skip-export   skip export + analyze after crawl
 */

import { execFileSync }              from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath }             from 'node:url';
import { dirname, join }             from 'node:path';
import { parseArgs }                 from 'node:util';
import { run }                       from './src/crawler.js';
import { getAllJobs }                 from './src/db.js';
import logger                        from './src/utils/logger.js';

const __dir = dirname(fileURLToPath(import.meta.url));

const { values: flags } = parseArgs({
  options: {
    'dry-run':      { type: 'boolean', default: false },
    'skip-export':  { type: 'boolean', default: false },
  },
  strict: false,
});

// ── Crawl plan ──────────────────────────────────────────────────────────────
// Rules: max 1 page per query, max 10 queries per run, sensible location scope.
// Add new entries here as Phase 2 expands — keep total ≤ 15.

const CRAWL_PLAN = [
  // AI operations / agentic workflows
  { category: 'ai_operations',          query: 'AI Operations Specialist',          location: 'Remote',    pages: 1 },
  { category: 'ai_operations',          query: 'AI workflow automation specialist', location: 'Remote',    pages: 1 },

  // Implementation / operations
  { category: 'operations_impl',        query: 'implementation specialist',         location: 'Remote',    pages: 1 },
  { category: 'operations_impl',        query: 'operations coordinator',            location: 'Austin TX', pages: 1 },

  // Education-adjacent / learning support
  { category: 'education_adjacent',     query: 'instructional designer',            location: 'Remote',    pages: 1 },
  { category: 'education_adjacent',     query: 'training specialist',               location: 'Remote',    pages: 1 },

  // Research / writing / content ops
  { category: 'research_writing',       query: 'content operations specialist',     location: 'Remote',    pages: 1 },

  // Remote support fallback
  { category: 'remote_support',         query: 'customer success specialist',       location: 'Remote',    pages: 1 },

  // Austin local / nonprofit / university
  { category: 'austin_nonprofit',       query: 'program coordinator',               location: 'Austin TX', pages: 1 },
  { category: 'austin_nonprofit',       query: 'school operations coordinator',     location: 'Austin TX', pages: 1 },
];

// Polite delay between queries — stay well under rate-limit thresholds
const INTER_QUERY_PAUSE_MS = 10_000;

// ── Dry run: print plan and exit ────────────────────────────────────────────
if (flags['dry-run']) {
  console.log('\nRichard crawl plan (dry run — no requests made):\n');
  for (const [i, entry] of CRAWL_PLAN.entries()) {
    console.log(`  ${String(i + 1).padStart(2)}. [${entry.category}] "${entry.query}" @ ${entry.location} (${entry.pages}p)`);
  }
  console.log(`\n  Total: ${CRAWL_PLAN.length} queries`);
  console.log(`  Estimated time: ~${Math.ceil((CRAWL_PLAN.length * 90 + (CRAWL_PLAN.length - 1) * (INTER_QUERY_PAUSE_MS / 1000)) / 60)} min\n`);
  process.exit(0);
}

// ── Execute crawl ──────────────────────────────────────────────────────────

const TOTAL = CRAWL_PLAN.length;
logger.info(`══ Richard Crawl — ${TOTAL} queries, 1 page each ══`);
logger.info(`Est. run time: ~${Math.ceil((TOTAL * 90 + (TOTAL - 1) * (INTER_QUERY_PAUSE_MS / 1000)) / 60)} min`);

const queryStats = [];
const startedAt = Date.now();

for (let i = 0; i < CRAWL_PLAN.length; i++) {
  const { category, query, location, pages } = CRAWL_PLAN[i];
  const label = `[${i + 1}/${TOTAL}] "${query}" @ ${location}`;
  logger.info(`\n${label}`);

  const t0 = Date.now();
  let jobCount = 0;
  try {
    const filepath = await run({ queries: [query], location, pages });
    const elapsed  = ((Date.now() - t0) / 1000).toFixed(1);
    try {
      const resultData = JSON.parse(await readFile(filepath, 'utf-8'));
      jobCount = Array.isArray(resultData) ? resultData.length : 0;
    } catch (_) { /* non-critical — job count stays 0 */ }
    queryStats.push({ category, query, location, status: 'ok', elapsed, jobs_found: jobCount });
    logger.info(`  ✓ done in ${elapsed}s (${jobCount} jobs)`);
  } catch (err) {
    const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
    queryStats.push({ category, query, location, status: 'error', elapsed, jobs_found: 0, error: err.message });
    logger.error(`  ✗ FAILED (${elapsed}s): ${err.message}`);
    logger.warn('  Continuing to next query...');
  }

  if (i < CRAWL_PLAN.length - 1) {
    logger.info(`  Pausing ${INTER_QUERY_PAUSE_MS / 1000}s before next query...`);
    await new Promise(r => setTimeout(r, INTER_QUERY_PAUSE_MS));
  }
}

// ── Crawl summary ──────────────────────────────────────────────────────────

const totalElapsed = ((Date.now() - startedAt) / 1000 / 60).toFixed(1);
const succeeded    = queryStats.filter(s => s.status === 'ok');
const failed       = queryStats.filter(s => s.status === 'error');

logger.info('\n══ Crawl summary ══');
logger.info(`Duration:   ${totalElapsed} min`);
logger.info(`Succeeded:  ${succeeded.length}/${TOTAL}`);
logger.info(`Failed:     ${failed.length}/${TOTAL}`);

if (failed.length) {
  logger.warn('\nFailed queries:');
  for (const f of failed) {
    logger.warn(`  • [${f.category}] "${f.query}" @ ${f.location}: ${f.error}`);
  }
  if (failed.length === TOTAL) {
    logger.error('\nAll queries failed — skipping export and analyze.');
    logger.error('Indeed may be blocking requests. Consider Phase 2B: Greenhouse/Lever/RemoteOK adapters.');
    process.exit(1);
  }
}

const totalDb = getAllJobs().length;
logger.info(`\nTotal jobs in database: ${totalDb}`);

// ── Write crawl manifest (read by snapshot.js for status.json) ──────────────

const manifest = {
  crawl_started:     new Date(startedAt).toISOString(),
  crawl_finished:    new Date().toISOString(),
  duration_min:      parseFloat(totalElapsed),
  queries_attempted: CRAWL_PLAN.length,
  queries_succeeded: succeeded.length,
  queries_failed:    failed.length,
  total_jobs_in_db:  totalDb,
  jobs_by_query:     queryStats.map(s => ({
    query:      s.query,
    category:   s.category,
    location:   s.location,
    jobs_found: s.jobs_found ?? 0,
    elapsed_s:  parseFloat(s.elapsed),
    status:     s.status,
    error:      s.error ?? null,
  })),
  errors: failed.map(f => ({ query: f.query, location: f.location, error: f.error })),
};
await mkdir(join(__dir, 'data'), { recursive: true });
await writeFile(join(__dir, 'data', 'crawl-manifest.json'), JSON.stringify(manifest, null, 2), 'utf-8');
logger.info('Crawl manifest → data/crawl-manifest.json');

if (flags['skip-export']) {
  logger.info('--skip-export set — stopping before export/analyze.');
  process.exit(0);
}

// ── Export → analyze ───────────────────────────────────────────────────────

logger.info('\n── Exporting to docs/data.json...');
execFileSync(process.execPath, [join(__dir, 'export.js')], {
  stdio: 'inherit',
  cwd: __dir,
});

logger.info('\n── Running enrichment analysis...');
execFileSync(process.execPath, [join(__dir, 'analyze.js')], {
  stdio: 'inherit',
  cwd: __dir,
});
