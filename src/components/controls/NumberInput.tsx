import { useLayoutEffect, useRef, type ComponentProps } from 'react';
import {
  normalizeNumericDraft,
  numericDraftError,
} from '../../data/numericInput';

type NumberInputProps = Omit<
  ComponentProps<'input'>,
  'type' | 'inputMode' | 'min' | 'max' | 'step'
> & {
  decimals?: number;
  min?: number;
  max?: number;
};

export function NumberInput({
  decimals = 0,
  min = 0,
  max,
  onChange,
  onFocus,
  onPointerUp,
  ...props
}: NumberInputProps) {
  const ref = useRef<HTMLInputElement>(null);
  useLayoutEffect(() => {
    const input = ref.current;
    if (input)
      input.setCustomValidity(
        numericDraftError(input.value, { decimals, min, max }),
      );
  });

  return (
    <input
      {...props}
      ref={ref}
      type="text"
      inputMode={decimals ? 'decimal' : 'numeric'}
      onFocus={(event) => {
        if (event.currentTarget.value === '0') event.currentTarget.select();
        onFocus?.(event);
      }}
      onPointerUp={(event) => {
        if (event.currentTarget.value === '0') event.currentTarget.select();
        onPointerUp?.(event);
      }}
      onChange={(event) => {
        const input = event.currentTarget;
        const normalized = normalizeNumericDraft(input.value);
        const removed = input.value.length - normalized.length;
        if (removed) {
          const start = input.selectionStart ?? input.value.length;
          const end = input.selectionEnd ?? start;
          const direction = input.selectionDirection ?? 'none';
          input.value = normalized;
          input.setSelectionRange(
            Math.max(0, start - removed),
            Math.max(0, end - removed),
            direction,
          );
        }
        input.setCustomValidity(
          numericDraftError(normalized, { decimals, min, max }),
        );
        onChange?.(event);
      }}
    />
  );
}
