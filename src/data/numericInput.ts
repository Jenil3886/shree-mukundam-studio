export function normalizeNumericDraft(value: string) {
  return value.replace(/^0+(?=\d)/, '');
}

export function numericDraftError(
  value: string,
  {
    decimals = 0,
    min = 0,
    max,
  }: { decimals?: number; min?: number; max?: number },
) {
  if (!value) return '';
  const pattern = decimals
    ? new RegExp(`^(?:\\d+(?:\\.\\d{0,${decimals}})?|\\.\\d{1,${decimals}})$`)
    : /^\d+$/;
  const amount = Number(value);
  if (!pattern.test(value) || !Number.isFinite(amount)) {
    return decimals
      ? `Enter a number with up to ${decimals} decimal places.`
      : 'Enter a whole number.';
  }
  if (amount < min) return `Enter ${min} or more.`;
  if (max !== undefined && amount > max) return `Enter ${max} or less.`;
  return '';
}

export function draftAmount(value: string) {
  return numericDraftError(value, { decimals: 2 }) ? 0 : Number(value);
}
