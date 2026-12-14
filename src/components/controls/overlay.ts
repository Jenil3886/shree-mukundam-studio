import { useRef, type PointerEvent } from 'react';

// A popup handles a pointer-down before its parent modal receives that event.
export const popupDismissals = new WeakSet<Event>();

export function useBackdropDismiss(dismiss: () => void) {
  const start = useRef<number | null>(null);

  function isBackdrop(event: PointerEvent<HTMLDialogElement>) {
    if (event.target !== event.currentTarget) return false;
    const rect = event.currentTarget.getBoundingClientRect();
    return (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    );
  }

  return {
    onPointerDown(event: PointerEvent<HTMLDialogElement>) {
      start.current =
        event.isPrimary &&
        event.button === 0 &&
        isBackdrop(event) &&
        !popupDismissals.has(event.nativeEvent) &&
        !event.currentTarget.querySelector(':popover-open')
          ? event.pointerId
          : null;
    },
    onPointerUp(event: PointerEvent<HTMLDialogElement>) {
      const dismissBackdrop =
        start.current === event.pointerId &&
        isBackdrop(event) &&
        !popupDismissals.has(event.nativeEvent);
      start.current = null;
      if (dismissBackdrop) dismiss();
    },
    onPointerCancel() {
      start.current = null;
    },
  };
}

export function snapshotFields(dialog: HTMLElement) {
  const fields = dialog.querySelectorAll<
    HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
  >('input, select, textarea');
  return JSON.stringify(
    Array.from(fields)
      .filter((field) => !field.closest('[popover]'))
      .map((field) => {
        if (
          field instanceof HTMLInputElement &&
          ['radio', 'checkbox'].includes(field.type)
        )
          return [field.name, field.checked, field.value];
        if (field instanceof HTMLInputElement && field.type === 'file')
          return [
            field.name,
            Array.from(field.files ?? [], (file) => [
              file.name,
              file.size,
              file.lastModified,
            ]),
          ];
        if (field instanceof HTMLSelectElement && field.multiple)
          return [
            field.name,
            Array.from(field.selectedOptions, (option) => option.value),
          ];
        return [field.name, field.value];
      }),
  );
}
