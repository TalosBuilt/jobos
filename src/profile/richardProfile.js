// Richard Barrett's job search profile — drives scoring, crawl taxonomy, and triage logic

export const CATEGORIES = {
  AI_OPERATIONS:           'ai_operations',
  OPERATIONS_IMPL:         'operations_implementation',
  EDUCATION_ADJACENT:      'education_adjacent',
  RESEARCH_WRITING:        'research_writing_content',
  REMOTE_SUPPORT_FALLBACK: 'remote_support_fallback',
  AUSTIN_LOCAL:            'austin_local',
  CAP_EXEMPT_NONPROFIT:    'cap_exempt_nonprofit',
  OTHER:                   'other',
};

// Future crawl taxonomy — consumed by richard.js (Phase 2)
export const SEARCH_TAXONOMY = [
  {
    category: CATEGORIES.AI_OPERATIONS,
    label: 'AI Operations / Agentic Workflows',
    queries: [
      'AI operations specialist',
      'AI workflow automation specialist',
      'agentic AI coordinator',
      'AI implementation specialist',
      'AI tools coordinator',
      'AI product operations',
      'prompt operations specialist',
    ],
    locations: ['Remote', 'Austin TX'],
  },
  {
    category: CATEGORIES.OPERATIONS_IMPL,
    label: 'Operations / Implementation / Systems',
    queries: [
      'implementation specialist',
      'technical implementation coordinator',
      'operations coordinator',
      'workflow automation specialist',
      'process improvement coordinator',
      'systems coordinator',
    ],
    locations: ['Remote', 'Austin TX'],
  },
  {
    category: CATEGORIES.EDUCATION_ADJACENT,
    label: 'Education-Adjacent / Learning / Training',
    queries: [
      'instructional designer',
      'learning experience designer',
      'curriculum coordinator',
      'training specialist',
      'learning operations specialist',
      'e-learning coordinator',
      'school operations coordinator',
    ],
    locations: ['Remote', 'Austin TX'],
  },
  {
    category: CATEGORIES.RESEARCH_WRITING,
    label: 'Research / Writing / Content / Analysis',
    queries: [
      'content operations specialist',
      'research analyst',
      'technical writer',
      'knowledge management specialist',
      'documentation specialist',
      'communications coordinator',
      'policy analyst',
    ],
    locations: ['Remote', 'Austin TX'],
  },
  {
    category: CATEGORIES.REMOTE_SUPPORT_FALLBACK,
    label: 'Remote Support / Customer Success',
    queries: [
      'customer success specialist',
      'customer support specialist remote',
      'technical support specialist remote',
      'product support specialist',
      'onboarding specialist',
      'implementation support specialist',
    ],
    locations: ['Remote'],
  },
  {
    category: CATEGORIES.AUSTIN_LOCAL,
    label: 'Austin Local Realistic Options',
    queries: [
      'program coordinator Austin TX',
      'administrative coordinator Austin TX',
      'operations coordinator Austin TX',
      'project coordinator Austin TX',
    ],
    locations: ['Austin TX'],
  },
  {
    category: CATEGORIES.CAP_EXEMPT_NONPROFIT,
    label: 'Cap-Exempt / Nonprofit / University',
    queries: [
      'program coordinator nonprofit',
      'program manager university',
      'administrative coordinator university',
      'student services coordinator',
      'program specialist higher education',
      'operations coordinator nonprofit',
    ],
    locations: ['Remote', 'Austin TX'],
  },
];

// Keywords that signal strong role fit — match against title + description
export const STRONG_FIT_KEYWORDS = [
  // AI / automation
  'ai operations', 'agentic', 'workflow automation', 'ai tools', 'prompt engineer',
  'llm', 'generative ai', 'ai workflow', 'automation specialist', 'ai implementation',
  'chatgpt', 'openai', 'langchain', 'no-code', 'low-code', 'zapier', 'make.com',
  'n8n', 'ai agent', 'ai coordinator', 'ai product operations',
  // Implementation / customer success
  'implementation specialist', 'implementation manager', 'implementation coordinator',
  'customer success', 'csm', 'onboarding specialist', 'product support',
  'technical implementation', 'solutions consultant', 'technical account manager',
  // Education / training
  'instructional designer', 'learning experience', 'curriculum developer',
  'training specialist', 'learning operations', 'e-learning', 'lms',
  'instructional technologist', 'curriculum coordinator',
  // Content / research
  'content operations', 'technical writer', 'knowledge management',
  'research analyst', 'documentation specialist',
];

// Keywords that indicate plausible but not ideal fit
export const STRETCH_FIT_KEYWORDS = [
  'project coordinator', 'program coordinator', 'operations coordinator',
  'program manager', 'project manager', 'operations manager',
  'account manager', 'account coordinator', 'client success',
  'content strategist', 'communications coordinator', 'communications specialist',
  'policy analyst', 'research coordinator', 'process improvement',
  'business analyst', 'systems analyst',
  'data analyst', 'reporting analyst', 'training coordinator',
  'office manager', 'administrative coordinator', 'hr coordinator',
];

// Keywords indicating income-fallback roles only (valuable but not career-building)
export const FALLBACK_KEYWORDS = [
  'customer service', 'customer support representative', 'call center agent',
  'administrative assistant', 'office administrator', 'receptionist',
  'data entry', 'virtual assistant', 'remote assistant',
  'scheduler', 'dispatcher', 'intake coordinator',
  'enrollment coordinator', 'admissions coordinator',
];

// Disqualify — requires credentials Richard does not have
export const CREDENTIAL_BLOCKER_PATTERNS = [
  /\bcpa\b/i,
  /\bcertified public accountant\b/i,
  /\bbar (exam|passage|required)\b/i,
  /\battorney\b|\blawyer\b/i,
  /\bj\.?d\.? (required|degree|candidate)\b/i,
  /\bmd\.?\b|\bphysician\b|\bdoctor of medicine\b/i,
  /\bregistered nurse\b|\brn\b.*\b(required|license)\b/i,
  /\bnurse practitioner\b/i,
  /\bclinical (social worker|therapist|counselor|psychologist)\b/i,
  /\blcsw\b|\blmft\b|\blpc\b|\blpcc\b/i,
  /\bpharmacist\b/i,
  /\bphd (required|only)\b/i,
  /\bdoctorate required\b/i,
  /\b(top secret|ts\/sci|secret) clearance (required|needed)\b/i,
  /\bclearance required\b/i,
  /\bpe license\b|\bprofessional engineer license\b/i,
  /\bseries [0-9]+\b.*\b(license|exam|required)\b/i,
  /\bfinra\b/i,
];

// Work authorization barriers (heavier than just no-sponsorship language)
export const AUTHORIZATION_RISK_PATTERNS = [
  /must (be|have) (an? )?(us|u\.s\.) citizen/i,
  /us citizenship required/i,
  /united states citizen(ship)? required/i,
  /citizenship required/i,
  /(active|current|valid|required).*security clearance/i,
  /must be authorized to work (in|in the) (us|u\.s\.|united states) without.*sponsor/i,
  /not (able|eligible|in a position) to sponsor/i,
  /cannot sponsor/i,
  /no visa sponsor/i,
  /sponsorship (is )?not available/i,
  /sponsorship not available/i,
  /will not sponsor/i,
  /do not (offer|provide) (visa )?sponsor/i,
  /without employer sponsor/i,
  /must not require.*sponsor/i,
  /not provide h[- ]?1[- ]?b/i,
  /no h[- ]?1[- ]?b/i,
];

export const SENIORITY_PATTERNS = {
  executive: /\b(cto|ceo|coo|cfo|c-suite|svp|evp|chief [a-z]+ officer|head of [a-z ]+|vp of)\b/i,
  senior:    /\b(senior|sr\.?|lead|principal|staff director|distinguished)\b/i,
  junior:    /\b(junior|jr\.?|entry[- ]level|level i\b)\b/i,
};

// Signals that a listing is a scam or commission-only trap
export const SCAM_PATTERNS = [
  /100% commission/i,
  /commission[- ]only/i,
  /\$[0-9,]{4,}\s*\/?\s*(week|wk)\s+(guaranteed|potential)/i,
  /unlimited earning potential/i,
  /be your own boss/i,
  /passive income/i,
  /network marketing\b/i,
  /\bmlm\b/i,
  /multilevel marketing/i,
  /work from home.*no experience (needed|required|necessary)/i,
  /life insurance.*commission.*remote/i,
];

// Phrases that confirm strong remote quality in the description
export const FULLY_REMOTE_SIGNALS = [
  /work from anywhere/i,
  /fully remote/i,
  /100% remote/i,
  /remote[- ]first/i,
  /location[- ]independent/i,
  /anywhere in the (us|united states)/i,
];
