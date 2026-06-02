// ── Cap-exempt employer patterns ─────────────────────────────────────────────

const CAP_EXEMPT_COMPANY_PATTERNS = [
  /\b(university|universities|college|community college|school of|institute of technology|polytechnic)\b/i,
  /\b(school district|public school|charter school|elementary school|middle school|high school|academy)\b/i,
  /\bnational\s+(lab|laboratory|institute|center)\b/i,
  /\b(nonprofit|non-profit|not-for-profit)\b/i,
  /\b(dept\.?\s+of|department\s+of)\b/i,
  /\b(government|federal|state\s+of\s+\w+|city\s+of\s+\w+|county\s+of\s+\w+)\b/i,
];

const CAP_EXEMPT_DESCRIPTION_PATTERNS = [
  /501\(c\)\(?3\)?/i,
  /tax[- ]?exempt\s+nonprofit/i,
  /nonprofit\s+organization/i,
  /institution\s+of\s+higher\s+education/i,
  /accredited\s+(college|university|institution)/i,
  /public\s+(university|school|college|institution)/i,
  /state\s+(university|college)/i,
  /equal\s+opportunity\s+employer[\s\S]{0,60}(university|college|school|nonprofit)/i,
];

export function detectCapExempt(company, description) {
  const signals = [];

  for (const re of CAP_EXEMPT_COMPANY_PATTERNS) {
    const m = (company ?? '').match(re);
    if (m) signals.push(m[0]);
  }

  for (const re of CAP_EXEMPT_DESCRIPTION_PATTERNS) {
    const m = (description ?? '').match(re);
    if (m) signals.push(m[0]);
  }

  return { isCapExempt: signals.length > 0, signals };
}

// ── Explicit sponsorship phrases ──────────────────────────────────────────────

const SPONSOR_PHRASES = [
  /will\s+sponsor/i,
  /h[- ]?1[- ]?b\s+sponsor/i,
  /visa\s+sponsor(ship)?/i,
  /sponsorship\s+(is\s+)?(available|provided|offered)/i,
  /open\s+to\s+sponsor/i,
  /eligible\s+to\s+sponsor/i,
  /we\s+do\s+(provide|offer)\s+sponsor/i,
  /sponsorship\s+provided/i,
  /able\s+to\s+sponsor/i,
];

const NO_SPONSOR_PHRASES = [
  /not\s+(able|eligible|in\s+a\s+position)\s+to\s+sponsor/i,
  /cannot\s+sponsor/i,
  /no\s+visa\s+sponsor/i,
  /must\s+(be\s+)?(authorized|eligible)\s+to\s+work\s+without\s+sponsor/i,
  /sponsorship\s+is\s+not\s+available/i,
  /sponsorship\s+not\s+available/i,
  /will\s+not\s+sponsor/i,
  /do\s+not\s+(offer|provide)\s+sponsor/i,
  /us\s+citizen(ship)?\s+(or\s+)?permanent\s+resident\s+only/i,
  /must\s+not\s+require\s+(future\s+)?sponsor/i,
  /not\s+provide\s+h[- ]?1[- ]?b/i,
  /no\s+h[- ]?1[- ]?b/i,
  /without\s+employer\s+sponsor/i,
];

// ── Main detector ─────────────────────────────────────────────────────────────

export function detectVisa(text, company = '') {
  // Cap-exempt employer type takes priority over description language
  const capExempt = detectCapExempt(company, text);
  if (capExempt.isCapExempt) {
    return { status: 'cap_exempt', cap_exempt: true, signals: capExempt.signals };
  }

  if (!text) return { status: 'not_mentioned', cap_exempt: false, signals: [] };

  const positiveSignals = SPONSOR_PHRASES
    .map(re => { const m = text.match(re); return m ? m[0] : null; })
    .filter(Boolean);

  const negativeSignals = NO_SPONSOR_PHRASES
    .map(re => { const m = text.match(re); return m ? m[0] : null; })
    .filter(Boolean);

  if (positiveSignals.length && negativeSignals.length) {
    const firstPosIdx = Math.min(...SPONSOR_PHRASES
      .map(re => { const m = re.exec(text); return m ? m.index : Infinity; })
      .filter(i => i < Infinity));
    const firstNegIdx = Math.min(...NO_SPONSOR_PHRASES
      .map(re => { const m = re.exec(text); return m ? m.index : Infinity; })
      .filter(i => i < Infinity));

    return firstNegIdx > firstPosIdx
      ? { status: 'does_not_sponsor', cap_exempt: false, signals: negativeSignals }
      : { status: 'sponsors', cap_exempt: false, signals: positiveSignals };
  }

  if (negativeSignals.length) return { status: 'does_not_sponsor', cap_exempt: false, signals: negativeSignals };
  if (positiveSignals.length) return { status: 'sponsors', cap_exempt: false, signals: positiveSignals };
  return { status: 'not_mentioned', cap_exempt: false, signals: [] };
}
