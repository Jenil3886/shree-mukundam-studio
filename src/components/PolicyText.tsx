import { Fragment } from 'react';

export function PolicyText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  return (
    <div className="space-y-1 [overflow-wrap:anywhere]">
      {lines.map((line, index) => {
        if (!line.trim())
          return <div key={index} className="h-1" aria-hidden="true" />;
        const heading = /^\s*#{1,6}\s+/.test(line);
        const bullet = /^\s*[-*+]\s+/.test(line);
        const inline = line
          .replace(/^\s*(?:#{1,6}|[-*+])\s+/, '')
          .split(/(\*\*[^*]+\*\*|__[^_]+__)/g)
          .map((part, i) =>
            /^(?:\*\*|__)/.test(part) && part.length > 4 ? (
              <strong key={i}>{part.slice(2, -2)}</strong>
            ) : (
              <Fragment key={i}>{part}</Fragment>
            ),
          );
        return heading ? (
          <h4 className="font-semibold" key={index}>
            {inline}
          </h4>
        ) : (
          <p className={bullet ? 'pl-3' : ''} key={index}>
            {bullet ? '• ' : ''}
            {inline}
          </p>
        );
      })}
    </div>
  );
}
