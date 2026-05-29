export function parseSalary(raw) {
  if (!raw) return null;
  // Reject strings that don't contain a currency symbol — they aren't salary data
  if (!/[$£€]/.test(raw)) return null;

  const clean = raw.replace(/,/g, '').trim();

  const period = /year|annual|salary/i.test(clean) ? 'year'
    : /hour/i.test(clean) ? 'hour'
    : /week/i.test(clean) ? 'week'
    : /month/i.test(clean) ? 'month'
    : null;

  const k = s => {
    const str = String(s);
    return str.toUpperCase().endsWith('K') ? parseFloat(str) * 1000 : parseFloat(str);
  };

  // Range: $X–$Y or $X - $Y (handles K suffix)
  const rangeMatch = clean.match(/\$([\d.]+K?)\s*[–\-]\s*\$([\d.]+K?)/i);
  if (rangeMatch) {
    return { raw, min: k(rangeMatch[1]), max: k(rangeMatch[2]), period };
  }

  // Single value
  const singleMatch = clean.match(/\$([\d.]+K?)/i);
  if (singleMatch) {
    const val = k(singleMatch[1]);
    if (/up to/i.test(clean)) return { raw, min: null, max: val, period };
    return { raw, min: val, max: null, period };
  }

  return { raw, min: null, max: null, period: null };
}
