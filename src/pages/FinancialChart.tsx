import { useState, useRef, useLayoutEffect } from 'react';
import type { summarize } from '../data/reporting';
import { money } from '../data/model';

type Series = ReturnType<typeof summarize>['series'];
export const expenses = (
  r: Series[number] | ReturnType<typeof summarize>['totals'],
) => r.team + r.vendor + r.overhead;
const axis = new Intl.NumberFormat('en-IN', {
  notation: 'compact',
  maximumSignificantDigits: 4,
});
const label = (period: string) =>
  period.length === 4
    ? period
    : new Date(period + '-01T00:00:00').toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
      });

export function FinancialChart({ series }: { series: Series }) {
  const frame = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [tip, setTip] = useState<{ index: number; left: number }>();
  useLayoutEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setWidth(entry.contentRect.width),
    );
    observer.observe(frame.current!);
    return () => observer.disconnect();
  }, []);
  const points = series.map((r) => [r.revenue, expenses(r), r.profit]);
  const values = points.flat();
  const high = Math.max(0, ...values),
    low = Math.min(0, ...values);
  const rough = Math.max(1, (high - low) / 5);
  const unit = 10 ** Math.floor(Math.log10(rough));
  const step = unit * ([1, 2, 2.5, 5, 10].find((n) => n * unit >= rough) ?? 10);
  const top = Math.ceil(high / step),
    bottom = Math.floor(low / step);
  const height = 192;
  const y = (n: number) =>
    12 + (height * (top - n / step)) / (top - bottom || 1);
  const space = Math.max(68, (width - 76) / Math.max(series.length, 1));
  const x = (i: number) => 70 + space * (i + 0.5);
  const bar = Math.min(24, space * 0.29);
  const names = ['Revenue', 'Expenses', 'Profit'];
  const describe = (i: number) =>
    [
      series[i].period,
      ...points[i].map((n, j) => names[j] + ' ' + money(n / 100)),
    ].join(', ');
  function show(index: number) {
    const left = x(index) - frame.current!.scrollLeft;
    setTip({ index, left: Math.max(0, Math.min(width - 224, left - 112)) });
  }
  return (
    <div className="pl-chart">
      <div className="pl-key">
        {names.map((name, j) => (
          <span key={name}>
            <i className={'pl-series-' + j} />
            {name}
          </span>
        ))}
      </div>
      <div
        ref={frame}
        className="pl-plot"
        onScroll={() => setTip(undefined)}
        onMouseLeave={() => setTip(undefined)}
      >
        {high === low ? (
          <p className="py-6 text-center text-muted">
            {series.length
              ? 'No recognized revenue or matched expenses for this period.'
              : 'No financial activity for this period.'}
          </p>
        ) : (
          <div
            className="relative"
            style={{ width: 76 + series.length * space }}
          >
            <svg width="100%" height="240" aria-hidden="true">
              {Array.from({ length: top - bottom + 1 }, (_, i) => {
                const v = (top - i) * step;
                return (
                  <g key={i}>
                    <line
                      x1="70"
                      x2="100%"
                      y1={y(v)}
                      y2={y(v)}
                      stroke={v ? 'rgb(var(--line))' : 'rgb(var(--muted))'}
                      strokeDasharray={v ? '3 4' : undefined}
                    />
                    <text x="62" y={y(v) + 4} textAnchor="end">
                      ₹{axis.format(v / 100)}
                    </text>
                  </g>
                );
              })}
              {points.map((p, i) => (
                <g key={i}>
                  {p.slice(0, 2).map((v, j) => (
                    <rect
                      key={j}
                      x={x(i) + (j ? 2 : -bar - 2)}
                      width={bar}
                      y={Math.min(y(v), y(0))}
                      height={Math.abs(y(v) - y(0))}
                      rx="3"
                      className={'pl-series-' + j}
                    />
                  ))}
                  <text x={x(i)} y="228" textAnchor="middle">
                    {label(series[i].period)}
                  </text>
                </g>
              ))}
              <polyline
                points={points.map((p, i) => x(i) + ',' + y(p[2])).join(' ')}
                stroke="rgb(var(--ink))"
                strokeWidth="2"
                fill="none"
              />
              {points.map((p, i) => (
                <circle
                  key={i}
                  cx={x(i)}
                  cy={y(p[2])}
                  r="4"
                  fill="rgb(var(--surface))"
                  stroke="rgb(var(--ink))"
                  strokeWidth="2"
                />
              ))}
            </svg>
            {points.map((_, i) => (
              <button
                key={i}
                className="absolute inset-y-0 hover:bg-selected/20"
                style={{ left: 70 + space * i, width: space }}
                aria-label={describe(i)}
                onMouseEnter={() => show(i)}
                onClick={() => show(i)}
                onFocus={() => show(i)}
                onBlur={() => setTip(undefined)}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') setTip(undefined);
                }}
              />
            ))}
          </div>
        )}
      </div>
      {tip && points[tip.index] && (
        <div
          className="pl-tooltip"
          aria-hidden="true"
          style={{ left: tip.left }}
        >
          <strong>{series[tip.index].period}</strong>
          {points[tip.index].map((v, j) => (
            <div key={j}>
              {names[j]} <b>{money(v / 100)}</b>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
