import { readFile, writeFile } from 'node:fs/promises';
import { scoreJob } from './src/enrichment/scoreJob.js';

const DATA_FILE = 'docs/data.json';

const raw  = await readFile(DATA_FILE, 'utf-8');
const data = JSON.parse(raw);

if (!data.jobs?.length) {
  console.error('No jobs found in', DATA_FILE, '— run node export.js first');
  process.exit(1);
}

// Enrich every job in place
const enriched = data.jobs.map(job => ({ ...job, enrichment: scoreJob(job) }));

// ── Aggregate stats ───────────────────────────────────────────────────────────

const bandOrder = ['Strong fit', 'Plausible stretch', 'Income fallback', 'Weak fit', 'Credential blocker'];
const bandCounts    = Object.fromEntries(bandOrder.map(b => [b, 0]));
const categoryCounts = {};
let credBlockers = 0;
let authRisks    = 0;
let quickApply   = 0;

for (const job of enriched) {
  const e = job.enrichment;
  bandCounts[e.fit_band] = (bandCounts[e.fit_band] ?? 0) + 1;
  categoryCounts[e.search_category] = (categoryCounts[e.search_category] ?? 0) + 1;
  if (e.credential_blocker) credBlockers++;
  if (e.authorization_risk) authRisks++;
  if (e.quick_apply_potential) quickApply++;
}

const top10 = [...enriched]
  .sort((a, b) => b.enrichment.fit_score - a.enrichment.fit_score)
  .slice(0, 10);

// ── Write enriched data back to data.json ─────────────────────────────────────

const output = { ...data, enriched_at: new Date().toISOString(), jobs: enriched };
await writeFile(DATA_FILE, JSON.stringify(output, null, 2), 'utf-8');

// ── Print report ──────────────────────────────────────────────────────────────

console.log('\n════════════════════════════════════');
console.log('  JobOS Analysis — Richard Barrett');
console.log('════════════════════════════════════');
console.log(`Total jobs:            ${enriched.length}`);
console.log(`Enriched at:           ${output.enriched_at}`);

console.log('\n── Fit band breakdown ───────────────');
for (const band of bandOrder) {
  const count = bandCounts[band] ?? 0;
  const bar   = '█'.repeat(count);
  console.log(`  ${band.padEnd(22)} ${String(count).padStart(3)}  ${bar}`);
}

console.log('\n── Category breakdown ───────────────');
for (const [cat, count] of Object.entries(categoryCounts).sort((a, b) => b[1] - a[1])) {
  console.log(`  ${cat.padEnd(28)} ${count}`);
}

console.log('\n── Key flags ────────────────────────');
console.log(`  Credential blockers:     ${credBlockers}`);
console.log(`  Authorization risk:      ${authRisks}`);
console.log(`  Quick-apply candidates:  ${quickApply}`);

console.log('\n── Top 10 by fit score ──────────────');
for (const job of top10) {
  const e = job.enrichment;
  const visa  = job.visa_status === 'sponsors' ? ' [H1B✓]' : job.visa_status === 'cap_exempt' ? ' [CAP✓]' : '';
  const arr   = job.work_arrangement === 'remote' ? ' [remote]' : job.work_arrangement === 'hybrid' ? ' [hybrid]' : '';
  console.log(`  [${String(e.fit_score).padStart(3)}] ${(job.title ?? 'Untitled').slice(0, 40).padEnd(40)}  ${e.fit_band}${visa}${arr}`);
  console.log(`         ${(job.company ?? 'Unknown').slice(0, 50)}`);
}

console.log('\n── Sample enriched job (rank #1) ────');
const sample = top10[0];
if (sample) {
  console.log(JSON.stringify({
    title:       sample.title,
    company:     sample.company,
    location:    sample.location,
    visa_status: sample.visa_status,
    work_arrangement: sample.work_arrangement,
    enrichment:  sample.enrichment,
  }, null, 2));
}

console.log(`\nEnriched data written → ${DATA_FILE}`);
