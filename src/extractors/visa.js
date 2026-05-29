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

export function detectVisa(text) {
  if (!text) return { status: 'not_mentioned', signals: [] };

  const positiveSignals = SPONSOR_PHRASES
    .map(re => { const m = text.match(re); return m ? m[0] : null; })
    .filter(Boolean);

  const negativeSignals = NO_SPONSOR_PHRASES
    .map(re => { const m = text.match(re); return m ? m[0] : null; })
    .filter(Boolean);

  if (positiveSignals.length && negativeSignals.length) {
    // Later-appearing statement is operative policy
    const firstPosIdx = Math.min(...SPONSOR_PHRASES
      .map(re => { const m = re.exec(text); return m ? m.index : Infinity; })
      .filter(i => i < Infinity));
    const firstNegIdx = Math.min(...NO_SPONSOR_PHRASES
      .map(re => { const m = re.exec(text); return m ? m.index : Infinity; })
      .filter(i => i < Infinity));

    return firstNegIdx > firstPosIdx
      ? { status: 'does_not_sponsor', signals: negativeSignals }
      : { status: 'sponsors', signals: positiveSignals };
  }

  if (negativeSignals.length) return { status: 'does_not_sponsor', signals: negativeSignals };
  if (positiveSignals.length) return { status: 'sponsors', signals: positiveSignals };
  return { status: 'not_mentioned', signals: [] };
}
