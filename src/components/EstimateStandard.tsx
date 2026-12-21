import { Button } from './controls/Fields';
import { Dialog } from './ui';
import { PolicyText } from './PolicyText';
import { useEffect, useState, type ReactNode } from 'react';
import { structuredRequest } from '../data/structuredEstimate';
import {
  estimatePaymentTriggers,
  money,
  type DefaultPaymentTerm,
  type IssuedPaymentMilestone,
} from '../data/model';
import { Link, useLocation } from 'react-router-dom';
import WorkspaceIcon from './WorkspaceIcon';
import { useStudio } from '../data/store';

export type Standard = {
  startOnNewPage?: boolean;
  formattedTerms?: boolean;
  quotationLayout?: 1;
  rates: {
    name: string;
    category: string;
    details: string;
    unit: string;
    price: number | null;
  }[];
  notice: string;
  sections: { heading: string; text: string }[];
  links?: { label: string; href: string }[];
  instagram: string;
  youtube: string;
  maps: string;
};
export type Defaults = {
  approvedPaymentTerms?: DefaultPaymentTerm[];
  standard: Standard;
  missing: string[];
  topics: string[];
  requirements: { id: string; complete: boolean }[];
};
export function EstimateStandard({
  value,
  paymentSchedule,
  closing,
}: {
  value: Standard;
  paymentSchedule?: IssuedPaymentMilestone[];
  closing?: ReactNode;
}) {
  const paymentTermsInPolicy = paymentSchedule?.some(
    (term) => term.paymentTrigger,
  );
  const categories = [...new Set(value.rates.map((r) => r.category))];
  const renderSections = (sections: Standard['sections']) =>
    sections.map(
      ({ heading, text }) =>
        text && (
          <section
            key={heading}
            className={
              'mt-3' +
              (value.quotationLayout && heading === 'Thank you'
                ? ' print:break-inside-avoid'
                : '')
            }
          >
            <h3
              className={
                'font-semibold print:break-after-avoid ' +
                (heading === 'About Shree Capture' || heading === 'Thank you'
                  ? 'text-lg'
                  : '')
              }
            >
              {heading}
            </h3>
            {value.formattedTerms ? (
              <PolicyText text={text} />
            ) : (
              <p className="whitespace-pre-line">{text}</p>
            )}
            {heading === 'Booking and payment' && paymentTermsInPolicy && (
              <div
                className={
                  value.quotationLayout ? 'print:break-inside-avoid' : undefined
                }
              >
                <p className="mt-2 font-medium">
                  Payment milestones for this quotation
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {paymentSchedule?.map(
                    ({ id, label, amount, percentage, paymentTrigger }) => (
                      <li key={id} className="print:break-inside-avoid">
                        {label}
                        {percentage === undefined
                          ? ''
                          : ` (${percentage}%)`} · {money(amount)}
                        {paymentTrigger &&
                          ' · ' + estimatePaymentTriggers[paymentTrigger]}
                      </li>
                    ),
                  )}
                </ul>
              </div>
            )}
          </section>
        ),
    );
  return (
    <div
      className={
        'mt-4 text-sm leading-relaxed [overflow-wrap:anywhere]' +
        (value.startOnNewPage ? ' quotation-standard-pages' : '') +
        (value.formattedTerms ? ' quotation-formatted-terms' : '')
      }
    >
      <h2 className="text-xl print:break-after-avoid">
        Additional Services &amp; Enhancements
      </h2>
      <p className="my-2 border-l-2 border-focus pl-3 text-xs print:break-after-avoid">
        {value.notice}
      </p>
      {categories.map((category) => (
        <section key={category} className="mt-3">
          <h3 className="font-semibold text-accent print:break-after-avoid">
            {category}
          </h3>
          {value.rates
            .filter((r) => r.category === category)
            .map((r, i) => (
              <div
                key={i}
                className="grid grid-cols-[1fr_auto] gap-2 border-b border-line py-2 print:break-inside-avoid"
              >
                <div>
                  {r.name}
                  {r.details && (
                    <div className="text-xs text-muted">{r.details}</div>
                  )}
                </div>
                <div className="text-right tabular-nums">
                  {r.price === null ? 'Price on request' : money(r.price / 100)}
                  <div className="text-xs text-muted">
                    {r.unit ? 'per ' + r.unit : ''}
                  </div>
                </div>
              </div>
            ))}
        </section>
      ))}
      <h2 className="mt-5 text-xl print:break-after-avoid">
        Standard terms &amp; conditions
      </h2>
      {!paymentTermsInPolicy && !!paymentSchedule?.length && (
        <section className="mt-3">
          <h3 className="font-semibold print:break-after-avoid">
            Payment terms for this quotation
          </h3>
          <ul className="mt-1">
            {paymentSchedule.map(({ id, label, amount, percentage }) => (
              <li
                key={id}
                className="flex justify-between gap-3 py-0.5 print:break-inside-avoid"
              >
                <span>
                  {label}
                  {percentage === undefined ? '' : ` (${percentage}%)`}
                </span>
                <span className="shrink-0 tabular-nums">{money(amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {renderSections(closing ? value.sections.slice(0, -2) : value.sections)}
      <div className={closing ? 'quotation-closing' : undefined}>
        {closing && renderSections(value.sections.slice(-2))}
        <div className="mt-3 flex flex-wrap gap-3 text-accent">
          {(
            value.links ??
            Object.entries({
              Instagram: value.instagram,
              YouTube: value.youtube,
              'Google Maps': value.maps,
            }).map(([label, href]) => ({ label, href }))
          ).map(
            ({ label, href }) =>
              href && (
                <a href={href} key={label} className="underline">
                  {label}
                </a>
              ),
          )}
        </div>
        {closing}
      </div>
    </div>
  );
}
export function DefaultsWarning({
  onConfigure,
  returnAnchor,
}: {
  onConfigure?: () => void;
  returnAnchor?: string;
}) {
  const { role } = useStudio();
  const { pathname, search, hash } = useLocation();
  return (
    <aside className="quotation-setup-warning" role="status">
      <WorkspaceIcon name="failure" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0">
        <strong>Quotation setup incomplete</strong>
        <p>
          Complete your studio’s default quotation information before issuing an
          estimate.
        </p>
        {role === 'owner' ? (
          <Link
            to="/settings/documents?tool=estimate-defaults"
            data-estimate-setup
            state={{
              returnTo: pathname + search + (returnAnchor ?? hash),
            }}
            onClick={onConfigure}
            className="inline-flex min-h-9 items-center gap-1 font-semibold underline underline-offset-4"
          >
            Configure Estimate Defaults{' '}
            <WorkspaceIcon name="arrow" className="size-4" />
          </Link>
        ) : (
          <p className="mt-1 font-medium">
            Ask the Studio Owner to configure Estimate Defaults.
          </p>
        )}
      </div>
    </aside>
  );
}
export function useEstimateDefaults(initial?: Defaults, enabled = true) {
  const [fetched, setData] = useState<Defaults>();
  const [error, setError] = useState('');
  useEffect(() => {
    if (initial || !enabled) return;
    const controller = new AbortController();
    void structuredRequest<Defaults>('defaults', undefined, controller.signal)
      .then(setData)
      .catch(() => {
        if (!controller.signal.aborted)
          setError(
            'Estimate Defaults could not be loaded. Check Settings → Documents before issuing.',
          );
      });
    return () => controller.abort();
  }, [initial, enabled]);
  const data = initial ?? fetched;
  if (
    data &&
    (!Array.isArray(data.missing) ||
      !Array.isArray(data.standard?.rates) ||
      !Array.isArray(data.standard?.sections))
  )
    return {
      data: undefined,
      error:
        'Estimate Defaults unavailable. Check Settings → Documents before issuing.',
    };
  return { data, error: initial ? '' : error };
}

export function DefaultsSummary({
  initial,
  onConfigure,
  status,
}: {
  initial?: Defaults;
  onConfigure?: () => void;
  status?: ReturnType<typeof useEstimateDefaults>;
}) {
  const [showPreview, setShowPreview] = useState(false);
  const { hash } = useLocation();
  const fetched = useEstimateDefaults(initial, !status);
  const { data, error } = status ?? fetched;
  useEffect(() => {
    if (!data || hash !== '#standard-quotation-pages') return;
    const frame = requestAnimationFrame(() =>
      document
        .getElementById('standard-quotation-pages')
        ?.scrollIntoView({ block: 'start' }),
    );
    return () => cancelAnimationFrame(frame);
  }, [data, hash]);
  if (error) return <p role="alert">{error}</p>;
  if (!data) return <p role="status">Checking Estimate Defaults…</p>;
  return (
    <div id="standard-quotation-pages" className="min-w-0 scroll-mt-24 text-sm">
      {data.missing.length > 0 && (
        <DefaultsWarning
          onConfigure={onConfigure}
          returnAnchor={
            onConfigure ? '#estimate-pricing' : '#standard-quotation-pages'
          }
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line py-2">
        <div>
          <strong>Standard Quotation Pages</strong>
          <p className="text-muted">Approved pages are appended at issuance.</p>
        </div>
        <Button type="button" onClick={() => setShowPreview(true)}>
          Preview
        </Button>
      </div>
      {showPreview && (
        <Dialog
          title="Standard Quotation Pages"
          subtitle={
            data.missing.length
              ? 'Draft preview · Setup incomplete'
              : 'Current approved defaults'
          }
          size="wide"
          onClose={() => setShowPreview(false)}
        >
          <EstimateStandard
            value={{ ...data.standard, formattedTerms: true }}
          />
        </Dialog>
      )}
    </div>
  );
}
