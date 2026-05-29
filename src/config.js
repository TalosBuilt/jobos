export const INDEED_BASE = 'https://www.indeed.com';

export function buildSearchUrl(query, location, start = 0) {
  const params = new URLSearchParams({ q: query, l: location, start: String(start) });
  return `${INDEED_BASE}/jobs?${params}`;
}

// CSS selectors grouped by page. data-testid preferred; structural fallbacks follow.
export const SELECTORS = {
  // --- Search results page ---
  JOB_CARD: '[data-jk]',
  CARD_TITLE: '[data-testid="job-title"] a, h2 a',
  CARD_COMPANY: '[data-testid="company-name"]',
  CARD_LOCATION: '[data-testid="text-location"]',
  CARD_DATE: '[data-testid="myJobsStateDate"], .date, [class*="date"]',
  NEXT_BUTTON: '[data-testid="pagination-page-next"], a[aria-label="Next Page"], a[aria-label="Next"]',

  // --- Job detail page ---
  JOB_TITLE: 'h1.jobsearch-JobInfoHeader-title, h1[data-testid="jobsearch-JobInfoHeader-title"], h1',
  COMPANY_NAME: '[data-testid="inlineHeader-companyName"] a, [data-company-name], [data-testid="inlineHeader-companyName"]',
  COMPANY_RATING: '[data-testid="jobsearch-CompanyInfoContainer"]',
  COMPANY_REVIEWS: 'a[data-testid="review-count"], [data-testid="review-count"]',
  MODAL_CLOSE: 'button[aria-label="Close"], button[aria-label="close"]',
  LOCATION_DETAIL: '[data-testid="inlineHeader-companyLocation"], [data-testid="job-location"]',
  SALARY_SNIPPET: '[id="salaryInfoAndJobType"] span:first-child, [data-testid="attribute_snippet_compensation"], [data-testid="jobsearch-OtherJobDetailsContainer"] span',
  // Job type tiles have testid like "Full-time-tile", "Contract-tile", etc.
  JOB_TYPE_TILES: '[data-testid="vjJobDetails-test"] [data-testid$="-tile"]',
  COMPANY_REVIEWS_CONTAINER: '[data-testid="jobsearch-OtherJobDetailsContainer"]',
  BENEFITS_TOGGLE: '[aria-label*="benefits"], [data-testid="benefits-toggle"], #benefits-toggle',
  BENEFITS_LIST: '[id="benefits"] li, [data-testid="benefits"] li, [class*="benefits"] li',
  DESCRIPTION: '#jobDescriptionText, [data-testid="jobDescriptionText"]',
};

export const DELAYS = {
  MIN_MS: 1500,
  MAX_MS: 4000,
  HUMAN_MIN_MS: 8000,
  HUMAN_MAX_MS: 12000,
  CAPTCHA_MIN_MS: 15000,
  CAPTCHA_MAX_MS: 30000,
};

export const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4.1 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:125.0) Gecko/20100101 Firefox/125.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
];

export function randomUserAgent() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

export const CAPTCHA_SIGNALS = [
  'just a moment',
  'are you a human',
  'ddos-guard',
  'access denied',
  'robot',
];
