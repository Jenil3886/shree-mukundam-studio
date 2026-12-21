import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type AriaAttributes,
} from 'react';

export type ValueProps = Pick<
  AriaAttributes,
  'aria-label' | 'aria-invalid' | 'aria-describedby'
> & {
  id?: string;
  name?: string;
  value?: string | number;
  defaultValue?: string;
  disabled?: boolean;
  required?: boolean;
  placeholder?: string;
  onValueChange?: (value: string) => void;
};

export function useFieldValue(props: ValueProps, initial = '') {
  const uid = useId();
  const id = props.id ?? uid;
  const defaultValue = props.defaultValue ?? initial;
  const [own, setOwn] = useState(defaultValue);
  const [invalid, setInvalid] = useState('');
  const value = props.value === undefined ? own : String(props.value);
  const reset = useCallback(() => {
    setOwn(defaultValue);
    setInvalid('');
  }, [defaultValue]);

  return {
    id,
    value,
    invalid,
    reset,
    describedBy:
      [props['aria-describedby'], invalid && id + '-invalid']
        .filter(Boolean)
        .join(' ') || undefined,
    change(next: string) {
      if (props.value === undefined) setOwn(next);
      setInvalid('');
      props.onValueChange?.(next);
    },
    report(message: string) {
      setInvalid(message);
      document.getElementById(id)?.focus();
    },
  };
}

export function FormValue({
  field,
  props,
  constraint,
}: {
  field: ReturnType<typeof useFieldValue>;
  props: ValueProps;
  constraint?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const { reset } = field;
  useEffect(() => {
    const form = input.current?.form;
    form?.addEventListener('reset', reset);
    return () => form?.removeEventListener('reset', reset);
  }, [reset]);
  useEffect(() => {
    input.current?.setCustomValidity(constraint ?? '');
  }, [constraint]);

  return (
    <>
      <input
        ref={input}
        name={props.name}
        value={field.value}
        required={props.required}
        disabled={props.disabled}
        onChange={() => {}}
        onInvalid={(event) => {
          event.preventDefault();
          field.report(constraint || 'Choose a value for this field.');
        }}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only pointer-events-none"
      />
      {field.invalid && (
        <p
          id={field.id + '-invalid'}
          className="text-sm text-danger"
          role="alert"
        >
          {field.invalid}
        </p>
      )}
    </>
  );
}
