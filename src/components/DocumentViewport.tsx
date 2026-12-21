import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from './controls/Fields';

const paperWidth = 794;
const minZoom = 25;
const maxZoom = 140;

export default function DocumentViewport({
  controls,
  children,
}: {
  controls?: ReactNode;
  children: ReactNode;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState(100);
  const [manualZoom, setManualZoom] = useState<number>();
  const zoom = manualZoom ?? fit;

  useLayoutEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry.contentRect.width > 0) {
        setFit(
          Math.min(
            100,
            Math.floor((entry.contentRect.width / paperWidth) * 100),
          ),
        );
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div
        className="actions print-hidden"
        role="group"
        aria-label="Document preview controls"
      >
        <Button
          type="button"
          onClick={() => setManualZoom(Math.max(minZoom, zoom - 15))}
          disabled={zoom <= minZoom}
          aria-label="Zoom out"
          className="btn min-w-[var(--control-height)]"
        >
          −
        </Button>
        <span className="min-w-10 text-center tabular-nums" aria-live="polite">
          {zoom}%
        </span>
        <Button
          type="button"
          onClick={() => setManualZoom(Math.min(maxZoom, zoom + 15))}
          disabled={zoom >= maxZoom}
          aria-label="Zoom in"
          className="btn min-w-[var(--control-height)]"
        >
          +
        </Button>
        <Button
          type="button"
          aria-pressed={manualZoom === undefined}
          onClick={() => {
            setManualZoom(undefined);
            if (viewport.current) viewport.current.scrollLeft = 0;
          }}
        >
          Fit width
        </Button>
        {controls}
      </div>
      <div
        ref={viewport}
        className="min-w-0 overflow-x-auto overscroll-x-contain bg-canvas py-5 md:p-6 print:overflow-visible print:bg-white print:p-0"
        tabIndex={zoom > fit ? 0 : undefined}
        role="region"
        aria-label="Document preview"
      >
        <div className="document-zoom" style={{ zoom: zoom / 100 }}>
          {children}
        </div>
      </div>
    </>
  );
}
