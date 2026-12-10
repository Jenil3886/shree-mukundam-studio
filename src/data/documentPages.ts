export type PrintBand = { start: number; end: number };

// Move a break above a row or heading group when it would cut through it.
export function pageSlices(
  height: number,
  capacity: number,
  bands: PrintBand[],
  alignBreak: (target: number, top: number) => number = (target) => target,
) {
  const pages: { top: number; height: number }[] = [];
  for (let top = 0; top < height;) {
    let bottom = Math.min(top + capacity, height);
    if (bottom < height) {
      for (const band of bands) {
        if (band.start > top && band.start < bottom && band.end > bottom)
          bottom = band.start;
      }
    }
    if (bottom < height) {
      const adjusted = alignBreak(bottom, top);
      if (adjusted > top && adjusted <= bottom) bottom = adjusted;
    }
    pages.push({ top, height: bottom - top });
    top = bottom;
  }
  return pages;
}
