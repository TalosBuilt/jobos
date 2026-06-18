// Fixture-based sanity check for scoreJob.
// Run: node scripts/checkScoring.js

import { scoreJob } from '../src/enrichment/scoreJob.js';

const fixtures = [
  {
    label: 'Strong fit — AI operations, remote, sponsors H1B',
    job: {
      id: 'fix_1', title: 'AI Operations Specialist',
      company: 'Automata Labs',
      description: 'Manage agentic AI workflows and automation pipelines using n8n and Make.com. Design prompt operations for LLM-based tooling. Will sponsor H1B visa. Fully remote position.',
      work_arrangement: 'remote', visa_status: 'sponsors',
      salary_min: 80000, salary_max: 110000, salary_period: 'year',
    },
    expectedBand: 'Strong fit',
  },
  {
    label: 'Plausible stretch — AI product ops, hybrid, visa unknown',
    job: {
      id: 'fix_2', title: 'AI Product Operations Analyst',
      company: 'DataFlow Inc',
      description: 'Support AI product teams with workflow coordination and process documentation. Familiarity with AI tools preferred. Hybrid schedule.',
      work_arrangement: 'hybrid', visa_status: 'not_mentioned',
      salary_min: 65000, salary_max: 85000, salary_period: 'year',
    },
    expectedBand: 'Strong fit',
  },
  {
    label: 'Income fallback — customer support, remote, visa unknown',
    job: {
      id: 'fix_3', title: 'Customer Support Specialist',
      company: 'SaaS Help Co',
      description: 'Handle inbound customer service tickets via Zendesk. Strong communication skills required. Remote position.',
      work_arrangement: 'remote', visa_status: 'not_mentioned',
      salary_min: 45000, salary_max: 55000, salary_period: 'year',
    },
    expectedBand: 'Income fallback',
  },
  {
    label: 'Strong/Plausible — school operations, Austin, cap-exempt',
    job: {
      id: 'fix_4', title: 'School Operations Coordinator',
      company: 'Austin Independent School District',
      description: 'Coordinate daily school operations including scheduling, facilities, and administrative support. Manage workflow systems across the district.',
      work_arrangement: 'onsite', visa_status: 'cap_exempt',
      salary_min: 52000, salary_max: 62000, salary_period: 'year',
    },
    expectedBand: 'Plausible stretch',
  },
  {
    label: 'Plausible stretch — nonprofit program coordinator, hybrid, cap-exempt',
    job: {
      id: 'fix_5', title: 'Program Coordinator',
      company: 'Austin Community Foundation (501c3 nonprofit)',
      description: 'Coordinate community programs for a 501(c)(3) nonprofit organization. Manage volunteers, track program outcomes, and support communications.',
      work_arrangement: 'hybrid', visa_status: 'cap_exempt',
      salary_min: 48000, salary_max: 58000, salary_period: 'year',
    },
    expectedBand: 'Plausible stretch',
  },
  {
    label: 'Weak fit — senior software engineer (false positive), remote, sponsors',
    job: {
      id: 'fix_6', title: 'Senior Software Engineer',
      company: 'BigTech Corp',
      description: 'Build and scale distributed backend systems in Go and Kubernetes. 8+ years required. We sponsor H1B. Remote.',
      work_arrangement: 'remote', visa_status: 'sponsors',
      salary_min: 180000, salary_max: 240000, salary_period: 'year',
    },
    expectedBand: 'Weak fit',
  },
  {
    label: 'Credential blocker — licensed clinical social worker',
    job: {
      id: 'fix_7', title: 'Licensed Clinical Social Worker (LCSW)',
      company: 'Mental Health Partners',
      description: 'Provide clinical therapy and counseling services. LCSW license required. Telehealth remote position.',
      work_arrangement: 'remote', visa_status: 'not_mentioned',
      salary_min: 60000, salary_max: 75000, salary_period: 'year',
    },
    expectedBand: 'Credential blocker',
  },
  {
    label: 'Weak fit — commission-only sales trap',
    job: {
      id: 'fix_8', title: 'Sales Representative',
      company: 'National Life Partners',
      description: '100% commission only. Unlimited earning potential. Be your own boss selling life insurance from home. No experience needed.',
      work_arrangement: 'remote', visa_status: 'not_mentioned',
      salary_min: null, salary_max: null, salary_period: null,
    },
    expectedBand: 'Weak fit',
  },
  {
    label: 'Weak fit — vague scammy remote posting',
    job: {
      id: 'fix_9', title: 'Work From Home Opportunity',
      company: 'Freedom Financial Group',
      description: 'Make $5,000 per week guaranteed working from home. No experience required. Passive income opportunity. Be your own boss with network marketing.',
      work_arrangement: 'remote', visa_status: 'not_mentioned',
      salary_min: null, salary_max: null, salary_period: null,
    },
    expectedBand: 'Weak fit',
  },
  {
    label: 'Weak fit — hard work authorization blocker',
    job: {
      id: 'fix_10', title: 'Operations Coordinator',
      company: 'Government Contractor LLC',
      description: 'Coordinate operations for federal contracts. Must be a US citizen. We cannot sponsor visas or work authorizations.',
      work_arrangement: 'onsite', visa_status: 'does_not_sponsor',
      salary_min: 55000, salary_max: 70000, salary_period: 'year',
    },
    expectedBand: 'Weak fit',
  },
];

// ── Run checks ────────────────────────────────────────────────────────────────

let passed = 0;
let failed = 0;

for (const { label, job, expectedBand } of fixtures) {
  const result = scoreJob(job);
  const ok = result.fit_band === expectedBand;
  if (ok) passed++;
  else    failed++;

  const status = ok ? '✓ PASS' : '✗ FAIL';
  console.log(`\n${status}  ${label}`);
  console.log(`  Expected: ${expectedBand}`);
  if (!ok) console.log(`  Got:      ${result.fit_band} (score: ${result.fit_score})`);
  console.log(`  Score: ${result.fit_score}  Band: ${result.fit_band}  Category: ${result.search_category}`);
  console.log(`  Why fit:    ${result.why_fit.join(' | ') || '(none)'}`);
  if (result.risk_flags.length)
    console.log(`  Risk flags: ${result.risk_flags.join(' | ')}`);
  if (result.missing_requirements.length)
    console.log(`  Missing:    ${result.missing_requirements.join(' | ')}`);
}

console.log(`\n════════════════════════`);
console.log(`Results: ${passed}/${fixtures.length} passed`);
if (failed > 0) {
  console.log(`         ${failed} failed — review scoring thresholds in scoreJob.js`);
  process.exit(1);
}
