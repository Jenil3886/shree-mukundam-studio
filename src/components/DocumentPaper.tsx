import type { ReactNode, Ref } from 'react';

export function DocumentPaper({
  className,
  paperRef,
  children,
}: {
  className: string;
  paperRef?: Ref<HTMLElement>;
  children: ReactNode;
}) {
  return (
    <article ref={paperRef} className={'document-paper ' + className}>
      <img
        className="document-watermark"
        src="/logo/Antique%20gold%20capture%20symbol-1.png"
        alt=""
      />
      {children}
    </article>
  );
}
