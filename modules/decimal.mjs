// Native number fields may silently drop the comma in “0,4” on an English
// keyboard. Keep Turkish and Azerbaijani input intact until it is parsed.
export function parseCommaDecimal(text) {
  const raw = text.trim();
  if (!raw) return NaN;
  // Accept grouped local amounts (60.000,50 or 60 000,50) and plain decimals.
  const grouped = /^-?[1-9]\d{0,2}([.\u00a0\u202f ])\d{3}(?:\1\d{3})*(?:,\d+)?$/;
  const value = grouped.test(raw) ? raw.replace(/[.\s]/g, '') : raw;
  if (!/^-?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(value)) return NaN;
  return Number(value.replace(',', '.'));
}

export function decimalText(input, value) {
  const text = String(value);
  return input.type === 'text' && input.lang !== 'en' ? text.replace('.', ',') : text;
}

export function localizeDecimals(container, lang) {
  if (lang !== 'az' && lang !== 'tr') return;
  for (const input of container.querySelectorAll('input[type="number"][inputmode="decimal"]')) {
    const value = input.value;
    input.type = 'text';
    input.value = decimalText(input, value);
  }
}

// Drafts always store ungrouped numbers so switching languages preserves values.
export function readDecimal(input) {
  if (input.type === 'number') {
    return {
      value: input.value, number: input.valueAsNumber,
      valid: input.validity.valid, belowMinimum: input.validity.rangeUnderflow
    };
  }
  if (!input.value.trim()) return { value: '', number: NaN, valid: true, belowMinimum: false };
  // Cost fields stay text inputs in every language so that rejected drafts
  // also survive switching to English. A blank is the only implicit zero.
  const raw = input.value.trim();
  const number = input.lang === 'en'
    ? (/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(raw) ? Number(raw) : NaN)
    : parseCommaDecimal(raw);
  const belowMinimum = input.min !== '' && number < Number(input.min);
  const valid = Number.isFinite(number) && !belowMinimum &&
    (input.max === '' || number <= Number(input.max)) &&
    (input.step !== '0.01' || Number(number.toFixed(2)) === number);
  return { value: Number.isFinite(number) ? String(number) : '', number, valid, belowMinimum };
}
