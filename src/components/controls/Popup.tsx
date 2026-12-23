import { popupDismissals } from './overlay';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type ButtonHTMLAttributes,
} from 'react';

type PopupProps = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  'id' | 'disabled' | 'aria-label' | 'aria-describedby' | 'aria-invalid'
> & {
  trigger: ReactNode;
  children: (close: () => void) => ReactNode;
  kind?: 'dialog' | 'listbox';
  className?: string;
  align?: 'start' | 'end';
  onOpen?: () => void;
};

export function Popup({
  trigger,
  children,
  onOpen,
  kind = 'dialog',
  className = '',
  align = 'start',
  ...button
}: PopupProps) {
  const uid = useId();
  const triggerId = button.id ?? uid + '-trigger';
  const panelId = uid + '-popup';
  const anchor = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useLayoutEffect(() => {
    const element = panel.current;
    const control = anchor.current;
    if (!open || !element || !control) return;
    element.showPopover();
    const drawerCalendar = element.closest('.filter-drawer')
      ? element.querySelector('.calendar-picker')
      : null;
    function position() {
      if (!control || !element) return;
      const rect = control.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const right =
        left + (viewport?.width ?? document.documentElement.clientWidth);
      const bottom = top + (viewport?.height ?? innerHeight);
      element.style.maxWidth = Math.max(0, right - left - 16) + 'px';
      element.style.minWidth =
        Math.max(0, Math.min(rect.width, right - left - 16, 384)) + 'px';
      const below = bottom - rect.bottom - 12;
      const above = rect.top - top - 12;
      const showAbove = element.scrollHeight > below && above > below;
      // A short drawer may need the calendar to overlap its trigger so the
      // date grid and its actions fit together inside the visual viewport.
      const room = drawerCalendar
        ? bottom - top - 16
        : showAbove
          ? above
          : below;
      element.style.maxHeight =
        Math.max(0, Math.min(Math.max(80, room), bottom - top - 16)) + 'px';
      const width = element.getBoundingClientRect().width;
      const height = element.getBoundingClientRect().height;
      const alignedLeft = align === 'end' ? rect.right - width : rect.left;
      element.style.left =
        Math.max(left + 8, Math.min(alignedLeft, right - width - 8)) + 'px';
      element.style.top =
        Math.max(
          top + 8,
          Math.min(
            showAbove ? rect.top - height - 4 : rect.bottom + 4,
            bottom - height - 8,
          ),
        ) + 'px';
    }
    position();
    // Positioning changes the observed popup's max-height. Defer those writes
    // until after the current ResizeObserver delivery cycle.
    let frame = 0;
    const size = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(position);
    });
    size.observe(element);
    if (drawerCalendar) size.observe(drawerCalendar);
    (
      element.querySelector<HTMLElement>('[data-initial-focus]') ?? element
    ).focus({ preventScroll: true });
    const outside = (event: PointerEvent) => {
      if (
        !event.composedPath().includes(element) &&
        !event.composedPath().includes(control)
      ) {
        popupDismissals.add(event);
        const target = event.target;
        if (
          target instanceof HTMLDialogElement ||
          !(
            target instanceof HTMLElement &&
            target.closest('button, input, a, textarea, [tabindex], label')
          )
        )
          control.focus({ preventScroll: true });
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', outside, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
    window.visualViewport?.addEventListener('resize', position);
    window.visualViewport?.addEventListener('scroll', position);
    return () => {
      size.disconnect();
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerdown', outside, true);
      window.removeEventListener('resize', position);
      window.removeEventListener('scroll', position, true);
      window.visualViewport?.removeEventListener('resize', position);
      window.visualViewport?.removeEventListener('scroll', position);
      if (element.matches(':popover-open')) element.hidePopover();
    };
  }, [align, open]);

  function close() {
    setOpen(false);
    document.getElementById(triggerId)?.focus({ preventScroll: true });
  }

  function show() {
    if (open) return close();
    onOpen?.();
    setOpen(true);
  }

  return (
    <>
      <button
        {...button}
        id={triggerId}
        ref={anchor}
        type="button"
        className={'control-trigger ' + className}
        aria-expanded={open}
        aria-haspopup={kind}
        aria-controls={panelId}
        onClick={show}
        onKeyDown={(event) => {
          if (open && event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
          if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
            event.preventDefault();
            show();
          }
        }}
      >
        {trigger}
      </button>
      <div
        id={panelId}
        ref={panel}
        popover="manual"
        role={kind}
        aria-labelledby={triggerId}
        tabIndex={-1}
        className="control-popup"
        onBlur={(event) => {
          if (
            event.relatedTarget &&
            !event.currentTarget.contains(event.relatedTarget) &&
            event.relatedTarget !== anchor.current
          )
            setOpen(false);
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            close();
          }
        }}
      >
        {open && children(close)}
      </div>
    </>
  );
}

export function DropdownMenu(props: Omit<PopupProps, 'kind'>) {
  // The profile and row panels contain native links, radios and buttons.
  return <Popup {...props} kind="dialog" />;
}
