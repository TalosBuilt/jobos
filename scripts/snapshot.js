/**
 * Generates snapshot artifacts from the current enriched docs/data.json.
 * Writes: exports/jobos-latest.json, exports/jobos-latest.csv,
 *         exports/jobos-top-strong-fit.csv, exports/jobos-top-plausible-stretch.csv,
 *         exports/jobos-daily-report.md, docs/status.json
 *
 * Usage: npm run snapshot
 */

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join, dirname }              from 'node:path';
import { fileURLToPath }              from 'node:url';

const __dir    = dirname(fileURLToPath(import.meta.url));
const ROOT     = join(__dir, '..');
const DATA     = join(ROOT, 'docs', 'data.json');
const MANIFEST = join(ROOT, 'data', 'crawl-manifest.json');
const EXPORTS  = join(ROOT, 'exports');
const STATUS   = join(ROOT, 'docs', 'status.json');

await mkdir(EXPORTS, { recursive: true });

// Read crawl manifest if available (written by richard.js)
let crawlManifest = null;
try { crawlManifest = JSON.parse(await readFile(MANIFEST, 'utf-8')); } catch (_) {}

const raw  = await readFile(DATA, 'utf-8');
const data = JSON.parse(raw);
const jobs = data.jobs ?? [];

if (!jobs.length) {
  console.error('No jobs in data.json — run node export.js then npm run analyze first.');
  process.exit(1);
}

const hasEnrichment = jobs.some(j => j.enrichment);
if (!hasEnrichment) {
  console.warn('Warning: no enrichment data found — run npm run analyze before snapshot.');
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function e(job) { return job.enrichment ?? {}; }

function csvCell(val) {
  if (val === null || val === undefined) return '';
  const s = String(val);
  return (s.includes(',') || s.includes('"') || s.includes('\n'))
    ? '"' + s.replace(/"/g, '""') + '"'
    : s;
}

function fmtSalary(job) {
  const { salary_min: min, salary_max: max, salary_period: p } = job;
  if (!min && !max) return '';
  const k = n => n >= 1000 ? '$' + Math.round(n / 1000) + 'k' : '$' + n;
  const sfx = p === 'year' ? '/yr' : p === 'hour' ? '/hr' : p ? '/' + p : '';
  if (min && max) return k(min) + '–' + k(max) + sfx;
  return min ? 'From ' + k(min) + sfx : 'Up to ' + k(max) + sfx;
}

const BAND_ORDER = {
  'Strong fit': 0, 'Plausible stretch': 1,
  'Income fallback': 2, 'Weak fit': 3, 'Credential blocker': 4,
};

function sortedJobs(list) {
  return [...list].sort((a, b) => {
    const ba = BAND_ORDER[e(a).fit_band] ?? 99;
    const bb = BAND_ORDER[e(b).fit_band] ?? 99;
    if (ba !== bb) return ba - bb;
    const sa = e(a).fit_score ?? 0, sb = e(b).fit_score ?? 0;
    if (sa !== sb) return sb - sa;
    const ra = a.work_arrangement === 'remote' ? 0 : 1;
    const rb = b.work_arrangement === 'remote' ? 0 : 1;
    return ra - rb;
  });
}

// ── Aggregate stats ────────────────────────────────────────────────────────────

const sorted = sortedJobs(jobs);
const bandCounts = { 'Strong fit': 0, 'Plausible stretch': 0, 'Income fallback': 0, 'Weak fit': 0, 'Credential blocker': 0 };
const catCounts  = {};
let credBlockers = 0, authRisks = 0, quickApply = 0, h1bFriendly = 0;

for (const j of jobs) {
  const en = e(j);
  if (en.fit_band) bandCounts[en.fit_band] = (bandCounts[en.fit_band] ?? 0) + 1;
  const cat = en.search_category ?? 'other';
  catCounts[cat] = (catCounts[cat] ?? 0) + 1;
  if (en.credential_blocker)    credBlockers++;
  if (en.authorization_risk)    authRisks++;
  if (en.quick_apply_potential) quickApply++;
  if (j.visa_status === 'sponsors' || j.visa_status === 'cap_exempt') h1bFriendly++;
}

// ── CSV generation ────────────────────────────────────────────────────────────

const CSV_HEADERS = [
  'fit_score','fit_band','quick_apply','title','company','location',
  'work_arrangement','remote_quality','visa_status','salary',
  'search_category','credential_blocker','authorization_risk',
  'seniority','why_fit','risk_flags','missing_requirements','application_angle','url',
];

function jobToRow(j) {
  const en = e(j);
  return [
    en.fit_score ?? '',
    en.fit_band ?? '',
    en.quick_apply_potential ? 'yes' : 'no',
    j.title ?? '',
    j.company ?? '',
    j.location ?? '',
    j.work_arrangement ?? '',
    en.remote_quality ?? '',
    j.visa_status ?? '',
    fmtSalary(j),
    en.search_category ?? '',
    en.credential_blocker ? 'yes' : 'no',
    en.authorization_risk ? 'yes' : 'no',
    en.seniority_detected ?? '',
    (en.why_fit ?? []).join(' | '),
    (en.risk_flags ?? []).join(' | '),
    (en.missing_requirements ?? []).join(' | '),
    en.application_angle ?? '',
    j.url ?? '',
  ].map(csvCell).join(',');
}

function buildCsv(list) {
  return [CSV_HEADERS.join(','), ...list.map(jobToRow)].join('\n');
}

// ── Markdown daily report ────────────────────────────────────────────────────

function mdTable(rows, headers) {
  const sep = headers.map(() => '---');
  return [
    '| ' + headers.join(' | ') + ' |',
    '| ' + sep.join(' | ') + ' |',
    ...rows.map(r => '| ' + r.map(c => String(c ?? '').replace(/\|/g, '\\|')).join(' | ') + ' |'),
  ].join('\n');
}

function topTable(list, n = 20) {
  const rows = list.slice(0, n).map((j, i) => {
    const en = e(j);
    const salary = fmtSalary(j) || '—';
    const visa = j.visa_status === 'cap_exempt' ? 'Cap-Exempt' : j.visa_status === 'sponsors' ? 'H1B✓' : j.visa_status === 'does_not_sponsor' ? 'No sponsor' : '—';
    return [
      i + 1,
      en.fit_score ?? '—',
      en.fit_band ?? '—',
      (j.title ?? '').slice(0, 45),
      (j.company ?? '').slice(0, 30),
      j.work_arrangement ?? '—',
      visa,
      salary,
      j.url ? `[View](${j.url})` : '—',
    ];
  });
  return mdTable(rows, ['#', 'Score', 'Band', 'Title', 'Company', 'Arrangement', 'Visa', 'Salary', 'Link']);
}

const now       = new Date();
const dateStr   = now.toISOString().slice(0, 10);
const timeStr   = now.toISOString().slice(0, 19).replace('T', ' ') + ' UTC';

const strongFit    = sorted.filter(j => e(j).fit_band === 'Strong fit');
const stretch      = sorted.filter(j => e(j).fit_band === 'Plausible stretch');
const fallback     = sorted.filter(j => e(j).fit_band === 'Income fallback');
const ignore       = sorted.filter(j => e(j).fit_band === 'Weak fit' || e(j).credential_blocker);
const eduJobs      = sorted.filter(j => e(j).search_category === 'education_adjacent');
const remoteJobs   = sorted.filter(j => j.work_arrangement === 'remote');
const austinJobs   = sorted.filter(j => {
  const loc = (j.location ?? '').toLowerCase();
  return loc.includes('austin') || e(j).search_category === 'austin_nonprofit';
});
const capJobs      = sorted.filter(j => j.visa_status === 'cap_exempt');
const quickJobs    = sorted.filter(j => e(j).quick_apply_potential);

const report = `# JobOS Daily Report — ${dateStr}

**Generated:** ${timeStr}
**Data exported:** ${data.exported_at ?? '—'}
**Enrichment run:** ${data.enriched_at ?? '—'}

---

## Summary

| Metric | Count |
| --- | --- |
| Total jobs indexed | ${jobs.length} |
| Strong fit | ${bandCounts['Strong fit']} |
| Plausible stretch | ${bandCounts['Plausible stretch']} |
| Income fallback | ${bandCounts['Income fallback']} |
| Weak fit | ${bandCounts['Weak fit']} |
| Credential blocker | ${bandCounts['Credential blocker']} |
| Quick-apply candidates | ${quickApply} |
| Authorization risk | ${authRisks} |
| H1B Friendly (sponsor + cap-exempt) | ${h1bFriendly} |

---

## Top 20 by Fit Score

${topTable(sorted, 20)}

---

## Strong Fit Jobs (${strongFit.length})

${strongFit.length ? topTable(strongFit, 20) : '_None found yet — run a broader crawl._'}

---

## Plausible Stretch Jobs (${stretch.length} — top 15)

${stretch.length ? topTable(stretch, 15) : '_None found._'}

---

## Top Education / School / Learning Jobs

${eduJobs.length ? topTable(eduJobs, 10) : '_None found yet._'}

---

## Top Remote Jobs

${remoteJobs.length ? topTable(remoteJobs, 10) : '_None found._'}

---

## Top Austin / Local Jobs

${austinJobs.length ? topTable(austinJobs, 10) : '_None found._'}

---

## Top Cap-Exempt / Nonprofit / University Jobs

${capJobs.length ? topTable(capJobs, 10) : '_None found yet — try adding nonprofit/university queries._'}

---

## Quick Apply Candidates (${quickJobs.length})

${quickJobs.length ? topTable(quickJobs, 10) : '_None found._'}

---

## Jobs to Skip (${ignore.length})

These are credential blockers and weak fits — skip unless desperate.

${ignore.length
  ? mdTable(
      ignore.slice(0, 15).map(j => [
        (j.title ?? '').slice(0, 45),
        j.company ?? '—',
        e(j).fit_band ?? '—',
        (e(j).risk_flags ?? []).join('; ').slice(0, 60) || '—',
      ]),
      ['Title', 'Company', 'Band', 'Risk'],
    )
  : '_None._'
}
`;

// ── Tonight's summary (plain-English, non-technical reader) ──────────────────

function tonightTop10() {
  return sorted.slice(0, 10).map((j, i) => {
    const en     = e(j);
    const visa   = j.visa_status === 'cap_exempt' ? ' · Cap-Exempt' : j.visa_status === 'sponsors' ? ' · H1B Sponsor' : '';
    const arr    = j.work_arrangement === 'remote' ? ' · Remote' : j.work_arrangement === 'hybrid' ? ' · Hybrid' : '';
    const salary = fmtSalary(j) ? ` · ${fmtSalary(j)}` : '';
    return `${i + 1}. **${j.title ?? 'Untitled'}** — ${j.company ?? 'Unknown'}  \n   Score: ${en.fit_score} · ${en.fit_band}${visa}${arr}${salary}`;
  }).join('\n\n');
}

function tonightStrongList() {
  return strongFit.slice(0, 10).map(j => {
    const en = e(j);
    const visa = j.visa_status === 'cap_exempt' ? ' [Cap-Exempt]' : j.visa_status === 'sponsors' ? ' [H1B✓]' : '';
    const arr  = j.work_arrangement === 'remote' ? ' [Remote]' : j.work_arrangement === 'hybrid' ? ' [Hybrid]' : '';
    return `- **${j.title ?? 'Untitled'}** — ${j.company ?? 'Unknown'}${visa}${arr} (score ${en.fit_score})`;
  }).join('\n');
}

const tonightSummary = `# JobOS — Tonight's Session Summary

*Generated: ${timeStr}*

---

## What is JobOS?

JobOS is Richard Barrett's personal job-search intelligence tool. It automatically searches Indeed for roles that match his specific background, scores every posting against his real situation (skills, H-1B status, location preferences, and what's realistic right now), and presents results in a clean triage dashboard — sorted from most to least promising. It runs entirely on his laptop with no subscriptions or third-party services.

---

## What was built tonight

Tonight was the first full run of the Richard-specific pipeline:

- **Crawler** — Searched Indeed across **10 targeted queries**: AI operations, workflow automation, implementation roles, instructional design, training specialist, content operations, customer success, and Austin-area coordinator and school operations roles
- **Scoring engine** — Every job was automatically scored 0–100 against Richard's actual profile: H-1B situation, location preferences, realistic role targets, and red flags (credential requirements, work authorization barriers, scam patterns)
- **Dashboard** — A visual job triage board was built at \`http://localhost:3000\` — filter by fit band, category, visa status, salary, score, quick-apply, and more
- **Export system** — CSV and Markdown reports generated so Richard can review in Excel, Google Sheets, or any text editor

---

## Results at a glance

**${jobs.length} unique jobs scraped and scored tonight.**

| Band | Jobs | What it means for Richard |
| --- | --- | --- |
| **Strong fit** | **${bandCounts['Strong fit']}** | Apply this week — role aligns with his background |
| Plausible stretch | ${bandCounts['Plausible stretch']} | Worth applying with a tailored pitch |
| Income fallback | ${bandCounts['Income fallback']} | Doable for income, not career-building |
| Weak fit | ${bandCounts['Weak fit']} | Wrong role — skip for now |
| Credential blocker | ${bandCounts['Credential blocker']} | Requires a license he doesn't hold — hard skip |

**Additional flags:**
- **${quickApply} jobs** marked Quick Apply — low friction, apply now
- **${h1bFriendly} jobs** are H-1B friendly (sponsor or cap-exempt employer)
- **${authRisks} jobs** have work-authorization risk language — verify before applying

---

## Top 10 jobs to review tomorrow

${tonightTop10()}

---

## Strong fit jobs (${strongFit.length} total)

${strongFit.length ? tonightStrongList() : '_None found yet._'}

---

## What H-1B signals mean

**Cap-Exempt** means the employer is a university, nonprofit, or government entity. These employers are **not subject to the annual H-1B lottery** — they can sponsor at any time of year without competing for quota slots. If Richard needs new H-1B sponsorship, cap-exempt employers are dramatically easier to get approved through. Tonight **${capJobs.length} jobs are at cap-exempt employers**.

**Sponsors H-1B** means the job posting explicitly confirms the employer sponsors visas. These are also strong targets.

**Authorization risk** means the posting contains language like "must be US citizen" or "we cannot sponsor." Verify directly with the employer before investing time.

---

## How to run this again tomorrow

\`\`\`bash
cd C:\\Users\\rich\\repos\\jobos
npm run daily
\`\`\`

This re-crawls Indeed, re-scores all jobs, and regenerates all reports. Takes about 50 minutes.

---

## How to view the dashboard

\`\`\`bash
npm run preview
\`\`\`

Then open: **http://localhost:3000**

---

## Recommended first steps tomorrow

1. Run \`npm run preview\` → open **http://localhost:3000**
2. Select **"Strong fit"** in the Band filter — review the **${bandCounts['Strong fit']} jobs** and click through the ones that look right
3. Open \`exports/jobos-top-strong-fit.csv\` in Excel or Google Sheets for a side-by-side scan
4. Apply to the 5–10 best-fit remote or cap-exempt roles this week
5. Also check Plausible Stretch roles in education, implementation, and AI operations — some are strong actual fits even at a slightly lower score

---

## Files generated tonight

| File | Description |
| --- | --- |
| \`exports/jobos-top-strong-fit.csv\` | ${bandCounts['Strong fit']} strong fit jobs — open in Excel/Sheets |
| \`exports/jobos-top-plausible-stretch.csv\` | ${bandCounts['Plausible stretch']} plausible stretch jobs |
| \`exports/jobos-latest.csv\` | All ${jobs.length} jobs with every scored field |
| \`exports/jobos-daily-report.md\` | Full report with category breakdowns and top 20 |
| \`exports/jobos-tonight-summary.md\` | This file |
| \`docs/data.json\` | Dashboard data (used by visual board) |
`;

// ── Write all artifacts ───────────────────────────────────────────────────────

const latestJson = JSON.stringify({ ...data, jobs: sorted }, null, 2);
const latestCsv  = buildCsv(sorted);
const strongCsv  = buildCsv(strongFit);
const stretchCsv = buildCsv(stretch);

await Promise.all([
  writeFile(join(EXPORTS, 'jobos-latest.json'),              latestJson,     'utf-8'),
  writeFile(join(EXPORTS, 'jobos-latest.csv'),               latestCsv,      'utf-8'),
  writeFile(join(EXPORTS, 'jobos-top-strong-fit.csv'),       strongCsv,      'utf-8'),
  writeFile(join(EXPORTS, 'jobos-top-plausible-stretch.csv'),stretchCsv,     'utf-8'),
  writeFile(join(EXPORTS, 'jobos-daily-report.md'),          report,         'utf-8'),
  writeFile(join(EXPORTS, 'jobos-tonight-summary.md'),       tonightSummary, 'utf-8'),
]);

// ── docs/status.json ─────────────────────────────────────────────────────────

const status = {
  // Crawl metadata (from crawl-manifest.json written by richard.js)
  last_crawl_started:   crawlManifest?.crawl_started  ?? null,
  last_crawl_finished:  crawlManifest?.crawl_finished ?? null,
  crawl_duration_min:   crawlManifest?.duration_min   ?? null,
  queries_attempted:    crawlManifest?.queries_attempted ?? null,
  queries_succeeded:    crawlManifest?.queries_succeeded ?? null,
  queries_failed:       crawlManifest?.queries_failed    ?? null,
  jobs_by_query:        crawlManifest?.jobs_by_query     ?? null,
  errors_by_query:      crawlManifest?.errors            ?? null,
  // Export / analyze times
  last_export:    data.exported_at ?? null,
  last_analyze:   data.enriched_at ?? null,
  last_snapshot:  now.toISOString(),
  // Job counts
  total_jobs:      jobs.length,
  fit_band_counts: bandCounts,
  category_counts: catCounts,
  quick_apply:     quickApply,
  credential_blockers: credBlockers,
  authorization_risks: authRisks,
  h1b_friendly:    h1bFriendly,
  health:          (crawlManifest?.queries_failed ?? 0) === 0 ? 'ok' : 'degraded',
};
await writeFile(STATUS, JSON.stringify(status, null, 2), 'utf-8');

// ── Console summary ───────────────────────────────────────────────────────────

console.log('\n── Snapshot complete ────────────────────────────────');
console.log(`  Total jobs:           ${jobs.length}`);
for (const [band, n] of Object.entries(bandCounts)) {
  if (n) console.log(`  ${band.padEnd(22)} ${n}`);
}
console.log(`  Quick apply:          ${quickApply}`);
console.log(`  Authorization risks:  ${authRisks}`);
console.log(`  Credential blockers:  ${credBlockers}`);
console.log('\n  Artifacts written:');
console.log('    exports/jobos-latest.json');
console.log('    exports/jobos-latest.csv');
console.log('    exports/jobos-top-strong-fit.csv');
console.log('    exports/jobos-top-plausible-stretch.csv');
console.log('    exports/jobos-daily-report.md');
console.log('    exports/jobos-tonight-summary.md');
console.log('    docs/status.json');
