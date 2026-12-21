import { dateLabel } from '../data/model';

export function DocumentHeader({
  studioName,
  title,
  number,
  date,
  revision,
  validUntil,
}: {
  studioName: string;
  title: string;
  number: string;
  date: string;
  revision?: string;
  validUntil?: string;
}) {
  return (
    <header className="document-header grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-focus pb-3">
      <div className="min-w-0">
        <img
          className="h-auto w-[42mm] max-w-full object-contain"
          src="/brand/shree-capture-dark.png"
          alt={studioName}
        />
        <p className="eyebrow mt-0.5 text-[9px] leading-tight">
          Portrait · Wedding · Travel
        </p>
      </div>
      <div className="min-w-0 text-right">
        <h1 className="font-display text-[23px] leading-tight uppercase">
          {title}
        </h1>
        <p className="mt-1 text-xs leading-snug">
          <strong className="font-semibold tabular-nums">{number}</strong>
          {revision && ` · Revision ${revision}`}
        </p>
        <p className="mt-0.5 text-xs leading-snug">Issued {dateLabel(date)}</p>
        {validUntil && (
          <p className="mt-0.5 text-xs leading-snug text-muted">
            Valid until {dateLabel(validUntil)}
          </p>
        )}
      </div>
    </header>
  );
}
