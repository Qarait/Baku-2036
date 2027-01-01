// Native number fields may silently drop the comma in “0,4” on an English
// keyboard. In Azerbaijani keep the typed text until we have parsed it.
export function parseAzerbaijaniNumber(text) {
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
  return input.type === 'text' ? text.replace('.', ',') : text;
}

export function localizeDecimals(container, lang) {
  if (lang !== 'az') return;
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
  const number = parseAzerbaijaniNumber(input.value);
  const belowMinimum = input.min !== '' && number < Number(input.min);
  const valid = Number.isFinite(number) && !belowMinimum &&
    (input.max === '' || number <= Number(input.max)) &&
    (input.step !== '0.01' || Number(number.toFixed(2)) === number);
  return { value: Number.isFinite(number) ? String(number) : '', number, valid, belowMinimum };
}
