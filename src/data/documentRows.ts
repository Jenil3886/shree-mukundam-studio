export function clientFacingRows<T extends { label: string; value: number }>(
  rows: T[],
) {
  return rows.filter((row) => {
    const label = row.label.trim().toLocaleLowerCase();
    if (label !== 'extras' && label !== 'discount') return true;
    if (!Number.isFinite(row.value)) return false;
    return label === 'discount' ? Math.abs(row.value) > 0 : row.value > 0;
  });
}

export function clientFacingAmount(label: string, value: number) {
  return label.trim().toLocaleLowerCase() === 'discount'
    ? Math.abs(value)
    : value;
}
