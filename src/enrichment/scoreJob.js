import {
  CATEGORIES,
  STRONG_FIT_KEYWORDS,
  STRETCH_FIT_KEYWORDS,
  FALLBACK_KEYWORDS,
  CREDENTIAL_BLOCKER_PATTERNS,
  AUTHORIZATION_RISK_PATTERNS,
  SENIORITY_PATTERNS,
  SCAM_PATTERNS,
  FULLY_REMOTE_SIGNALS,
} from '../profile/richardProfile.js';

// ── Detectors ─────────────────────────────────────────────────────────────────

function hasCredentialBlocker(title, description) {
  const text = `${title ?? ''} ${description ?? ''}`;
  return CREDENTIAL_BLOCKER_PATTERNS.some(re => re.test(text));
}

function hasAuthorizationRisk(description) {
  if (!description) return false;
  return AUTHORIZATION_RISK_PATTERNS.some(re => re.test(description));
}

function detectSeniority(title) {
  if (!title) return 'unknown';
  if (SENIORITY_PATTERNS.executive.test(title)) return 'executive';
  if (SENIORITY_PATTERNS.senior.test(title)) return 'senior';
  if (SENIORITY_PATTERNS.junior.test(title)) return 'junior';
  return 'mid';
}

function isSeniorEngineeringRole(title) {
  return /\b(senior|sr\.?|lead|principal|staff)\b/i.test(title ?? '') &&
    /\b(engineer|developer|architect|devops|sre|data scientist|ml engineer)\b/i.test(title ?? '');
}

function isScam(title, description) {
  const text = `${title ?? ''} ${description ?? ''}`;
  return SCAM_PATTERNS.some(re => re.test(text));
}

function remoteQuality(workArrangement, description) {
  if (workArrangement === 'remote') {
    return FULLY_REMOTE_SIGNALS.some(re => re.test(description ?? ''))
      ? 'fully_remote'
      : 'remote_listed';
  }
  if (workArrangement === 'hybrid')    return 'hybrid';
  if (workArrangement === 'onsite')    return 'onsite';
  return 'unclear';
}

function findCategory(job) {
  const text = `${job.title ?? ''} ${job.description ?? ''} ${job.company ?? ''}`.toLowerCase();
  const loc  = (job.location ?? '').toLowerCase();

  if (/\bai\b|artificial intelligence|agentic|llm|generative ai|prompt engineer|ai tools|ai ops|ai workflow|ai implementation|workflow automat/i.test(text))
    return CATEGORIES.AI_OPERATIONS;

  if (job.visa_status === 'cap_exempt' || /nonprofit|501\(c\)|university|college|school district|higher education/i.test(text))
    return CATEGORIES.CAP_EXEMPT_NONPROFIT;

  if (/instructional|curriculum|e-learning|lms|learning experience|training specialist|learning operations|school operations/i.test(text))
    return CATEGORIES.EDUCATION_ADJACENT;

  if (/research analyst|technical writer|content operations|knowledge management|documentation specialist|communications coordinator|policy analyst/i.test(text))
    return CATEGORIES.RESEARCH_WRITING;

  if (/implementation specialist|implementation manager|technical implementation|customer success|onboarding specialist|product support/i.test(text))
    return CATEGORIES.OPERATIONS_IMPL;

  if (/customer support|customer service|support specialist|help desk|service desk|technical support/i.test(text))
    return CATEGORIES.REMOTE_SUPPORT_FALLBACK;

  if (/austin/i.test(loc) && job.work_arrangement !== 'remote')
    return CATEGORIES.AUSTIN_LOCAL;

  return CATEGORIES.OTHER;
}

function detectMissingRequirements(description) {
  const missing = [];
  if (!description) return missing;
  if (/\b(8|9|10|12|15)\+?\s*years?\b/i.test(description))   missing.push('Likely requires 8+ years experience');
  else if (/\b(5|6|7)\+?\s*years?\b/i.test(description))      missing.push('May require 5–7 years experience');
  if (/\bmaster'?s?\b.*\b(required|preferred)\b|\bmba\b/i.test(description)) missing.push("May require Master's/MBA");
  if (/\bpmp\b/i.test(description))                           missing.push('PMP certification mentioned');
  if (/\bsalesforce (admin|developer|architect)\b/i.test(description)) missing.push('Salesforce admin/developer cert likely expected');
  if (/\baws certified\b|\bazure certified\b/i.test(description)) missing.push('Cloud certification expected');
  return missing;
}

// ── Main scorer ───────────────────────────────────────────────────────────────

export function scoreJob(job) {
  const title       = job.title       ?? '';
  const description = job.description ?? '';
  const visaStatus  = job.visa_status ?? 'not_mentioned';
  const arrangement = job.work_arrangement ?? 'not_specified';

  const credBlocker = hasCredentialBlocker(title, description);
  const authRisk    = hasAuthorizationRisk(description);
  const seniority   = detectSeniority(title);
  const scam        = isScam(title, description);
  const rquality    = remoteQuality(arrangement, description);
  const category    = findCategory(job);
  const missing     = detectMissingRequirements(description);

  // Hard overrides — return immediately
  if (credBlocker) {
    return {
      fit_score: 5, fit_band: 'Credential blocker',
      why_fit: [],
      risk_flags: ['Requires professional license or credential Richard does not hold'],
      missing_requirements: ['Required license/credential'],
      application_angle: 'Skip — hard credential requirement',
      search_category: category, remote_quality: rquality,
      credential_blocker: true, authorization_risk: authRisk,
      seniority_detected: seniority, quick_apply_potential: false,
    };
  }

  if (scam) {
    return {
      fit_score: 3, fit_band: 'Weak fit',
      why_fit: [],
      risk_flags: ['Likely commission-only or deceptive posting'],
      missing_requirements: [],
      application_angle: 'Skip — likely a trap',
      search_category: category, remote_quality: rquality,
      credential_blocker: false, authorization_risk: false,
      seniority_detected: seniority, quick_apply_potential: false,
    };
  }

  const whyFit   = [];
  const riskFlags = [];
  let score = 40; // baseline

  // ── Visa / sponsorship signals ─────────────────────────────────────────────
  if (visaStatus === 'cap_exempt') {
    score += 12;
    whyFit.push('Cap-exempt employer (university/nonprofit) — no H1B cap lottery');
  } else if (visaStatus === 'sponsors') {
    score += 15;
    whyFit.push('Employer explicitly sponsors H1B');
  } else if (visaStatus === 'does_not_sponsor') {
    score -= 25;
    riskFlags.push('Employer stated they do not sponsor');
  }

  // ── Authorization risk (description language) ──────────────────────────────
  if (authRisk) {
    score -= 20;
    riskFlags.push('Work authorization risk — citizenship or no-sponsorship language in posting');
  }

  // ── Seniority penalties ────────────────────────────────────────────────────
  if (seniority === 'executive') {
    score -= 30;
    riskFlags.push('Executive-level title — almost certainly out of scope');
  } else if (isSeniorEngineeringRole(title)) {
    score -= 40;
    riskFlags.push('Senior engineering role — not a realistic target');
  }

  // ── Keyword matching ───────────────────────────────────────────────────────
  const combined = `${title} ${description}`.toLowerCase();

  const strongMatches = STRONG_FIT_KEYWORDS.filter(kw => combined.includes(kw.toLowerCase()));
  const stretchMatches = STRETCH_FIT_KEYWORDS.filter(kw => combined.includes(kw.toLowerCase()));
  const fallbackMatches = FALLBACK_KEYWORDS.filter(kw => combined.includes(kw.toLowerCase()));

  if (strongMatches.length) {
    score += Math.min(strongMatches.length * 8, 32);
    whyFit.push(...strongMatches.slice(0, 3).map(kw => `Strong match: "${kw}"`));
  } else if (stretchMatches.length) {
    score += Math.min(stretchMatches.length * 7, 21);
    whyFit.push(...stretchMatches.slice(0, 2).map(kw => `Stretch match: "${kw}"`));
  } else if (fallbackMatches.length) {
    whyFit.push(`Income fallback match: "${fallbackMatches[0]}"`);
    // no score boost — fallback roles score via their own low baseline
  }

  // ── Work arrangement ───────────────────────────────────────────────────────
  if (arrangement === 'remote') {
    score += 10;
    if (!strongMatches.length && !stretchMatches.length) whyFit.push('Remote position');
  } else if (arrangement === 'hybrid') {
    score += 5;
  }

  // ── Category bonuses ───────────────────────────────────────────────────────
  if (category === CATEGORIES.AI_OPERATIONS)        score += 15;
  if (category === CATEGORIES.CAP_EXEMPT_NONPROFIT) score += 10;
  if (category === CATEGORIES.EDUCATION_ADJACENT)   score += 8;

  // ── Salary floor check ─────────────────────────────────────────────────────
  if (job.salary_min && job.salary_min < 35_000) {
    score -= 10;
    riskFlags.push('Salary below viable floor (<$35k)');
  }

  // ── Clamp ──────────────────────────────────────────────────────────────────
  score = Math.max(1, Math.min(100, Math.round(score)));

  // ── Fit band ───────────────────────────────────────────────────────────────
  let fitBand;
  if      (score >= 75) fitBand = 'Strong fit';
  else if (score >= 55) fitBand = 'Plausible stretch';
  else if (score >= 35) fitBand = 'Income fallback';
  else                  fitBand = 'Weak fit';

  // ── Application angle ──────────────────────────────────────────────────────
  let applicationAngle;
  if (fitBand === 'Strong fit') {
    if (category === CATEGORIES.AI_OPERATIONS)
      applicationAngle = 'Lead with AI/automation workflow experience; mention specific tools (n8n, Make, Claude API, Zapier)';
    else if (category === CATEGORIES.CAP_EXEMPT_NONPROFIT)
      applicationAngle = 'Highlight program coordination and operations background; note cap-exempt status is favorable for H1B';
    else if (category === CATEGORIES.EDUCATION_ADJACENT)
      applicationAngle = 'Lead with instructional design / training background; tie to learning systems and curriculum work';
    else
      applicationAngle = 'Lead with implementation and operations experience; emphasize client-facing delivery track record';
  } else if (fitBand === 'Plausible stretch') {
    applicationAngle = 'Frame transferable skills — systems thinking, coordination, stakeholder management, and process ownership';
    if (category === CATEGORIES.CAP_EXEMPT_NONPROFIT)
      applicationAngle += '; cap-exempt employer is favorable for H1B — worth prioritizing';
  } else if (fitBand === 'Income fallback') {
    applicationAngle = 'Keep application brief and honest; highlight reliability, communication, and client-facing experience';
  } else {
    applicationAngle = 'Low priority — skip unless options are exhausted';
  }

  if (authRisk && fitBand !== 'Weak fit')
    applicationAngle += ' — VERIFY sponsorship situation before investing time';

  // ── Quick apply potential ──────────────────────────────────────────────────
  const quickApplyPotential =
    (fitBand === 'Strong fit' || fitBand === 'Plausible stretch') &&
    !authRisk &&
    seniority !== 'executive' &&
    !isSeniorEngineeringRole(title);

  if (!whyFit.length) whyFit.push('No strong keyword or category match');

  return {
    fit_score: score,
    fit_band: fitBand,
    why_fit: whyFit,
    risk_flags: riskFlags,
    missing_requirements: missing,
    application_angle: applicationAngle,
    search_category: category,
    remote_quality: rquality,
    credential_blocker: false,
    authorization_risk: authRisk,
    seniority_detected: seniority,
    quick_apply_potential: quickApplyPotential,
  };
}
