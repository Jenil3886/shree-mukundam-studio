import { Children, isValidElement, useState, type ReactNode } from 'react';
import { Popup } from './Popup';
import { FormValue, useFieldValue, type ValueProps } from './value';

type OptionProps = {
  value?: string | number;
  disabled?: boolean;
  children: ReactNode;
};
export const Option: React.FC<OptionProps> = () => null;

function labelText(value: ReactNode): string {
  return Children.toArray(value)
    .map((item) =>
      typeof item === 'string' || typeof item === 'number' ? String(item) : '',
    )
    .join('')
    .trim();
}

type ChoiceProps = ValueProps & {
  children: ReactNode;
  onSearch?: (value: string) => void;
  more?: ReactNode;
};

function Choices({
  searchable = false,
  ...props
}: ChoiceProps & { searchable?: boolean }) {
  const options = Children.toArray(props.children)
    .filter(
      (child) => isValidElement<OptionProps>(child) && child.type === Option,
    )
    .map((child) => {
      const { children, disabled, value } = (
        child as React.ReactElement<OptionProps>
      ).props;
      return {
        label: labelText(children),
        disabled,
        value: String(value ?? labelText(children)),
      };
    });
  const field = useFieldValue(
    props,
    options.find((option) => !option.disabled)?.value,
  );
  const [query, setQuery] = useState('');
  const [highlight, setHighlight] = useState(-1);
  const matched = props.onSearch
    ? options
    : options.filter((option) =>
        option.label.toLowerCase().includes(query.toLowerCase()),
      );
  const current = options.find((option) => option.value === field.value);
  const selected = matched.findIndex(
    (option) => !option.disabled && option.value === field.value,
  );
  const initial =
    selected < 0 ? matched.findIndex((option) => !option.disabled) : selected;

  const highlighted = highlight >= 0 ? highlight : initial;
  const listId = field.id + '-options';

  return (
    <>
      <Popup
        id={field.id}
        aria-label={props['aria-label']}
        aria-invalid={Boolean(field.invalid) || props['aria-invalid']}
        aria-describedby={field.describedBy}
        disabled={props.disabled}
        kind={searchable ? 'dialog' : 'listbox'}
        onOpen={() => {
          setQuery('');
          props.onSearch?.('');
          setHighlight(-1);
        }}
        trigger={
          <>
            <span>
              {current?.label ?? props.placeholder ?? 'Choose an option'}
            </span>
            <span aria-hidden="true">▾</span>
          </>
        }
      >
        {(close) => (
          <div
            className="grid gap-1"
            onKeyDown={(event) => {
              if (searchable && event.target instanceof HTMLInputElement) {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  const option = matched[highlighted];
                  if (option && !option.disabled) {
                    field.change(option.value);
                    close();
                  }
                } else if (
                  event.key === 'ArrowDown' ||
                  event.key === 'ArrowUp'
                ) {
                  event.preventDefault();
                  const enabled = matched.flatMap((option, index) =>
                    option.disabled ? [] : [index],
                  );
                  if (enabled.length) {
                    const offset = event.key === 'ArrowDown' ? 1 : -1;
                    const next =
                      enabled[
                        (enabled.indexOf(highlighted) +
                          offset +
                          enabled.length) %
                          enabled.length
                      ];
                    setHighlight(next);
                    document
                      .getElementById(listId + '-' + next)
                      ?.scrollIntoView({ block: 'nearest' });
                  }
                }
                return;
              }
              const buttons = Array.from(
                event.currentTarget.querySelectorAll<HTMLButtonElement>(
                  '[role=option]:not(:disabled)',
                ),
              );
              const index = buttons.findIndex(
                (button) => button === document.activeElement,
              );
              const offset = event.key === 'ArrowDown' ? 1 : -1;
              if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                event.preventDefault();
                buttons[
                  index < 0
                    ? offset > 0
                      ? 0
                      : buttons.length - 1
                    : (index + offset + buttons.length) % buttons.length
                ]?.focus();
              } else if (
                (event.key === 'Home' || event.key === 'End') &&
                index >= 0
              ) {
                event.preventDefault();
                buttons[event.key === 'Home' ? 0 : buttons.length - 1]?.focus();
              } else if (
                !searchable &&
                event.key.length === 1 &&
                event.key !== ' ' &&
                !event.ctrlKey &&
                !event.metaKey
              ) {
                const ordered = [
                  ...buttons.slice(index + 1),
                  ...buttons.slice(0, index + 1),
                ];
                ordered
                  .find((button) =>
                    button.textContent
                      ?.toLowerCase()
                      .startsWith(event.key.toLowerCase()),
                  )
                  ?.focus();
              }
            }}
          >
            {searchable && (
              <input
                data-initial-focus
                type="search"
                role="combobox"
                aria-label="Filter options"
                aria-expanded="true"
                aria-autocomplete="list"
                aria-controls={listId}
                aria-activedescendant={
                  highlighted < 0 ? undefined : listId + '-' + highlighted
                }
                placeholder="Search options"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  props.onSearch?.(event.target.value);
                  setHighlight(-1);
                }}
              />
            )}
            <div
              id={searchable ? listId : undefined}
              role={searchable ? 'listbox' : undefined}
              aria-label={searchable ? 'Matching options' : undefined}
              className="grid gap-1"
            >
              {matched.map((option, index) => (
                <button
                  key={option.value}
                  id={searchable ? listId + '-' + index : undefined}
                  type="button"
                  role="option"
                  disabled={option.disabled}
                  aria-selected={option.value === field.value}
                  data-initial-focus={
                    !searchable && index === initial ? '' : undefined
                  }
                  tabIndex={!searchable && index === initial ? 0 : -1}
                  data-highlighted={
                    searchable && index === highlighted ? true : undefined
                  }
                  className="control-option"
                  onClick={() => {
                    field.change(option.value);
                    close();
                  }}
                >
                  {option.label}
                </button>
              ))}
              {!matched.length && (
                <p role="status" className="p-2 text-sm text-muted">
                  No matching options.
                </p>
              )}
            </div>
            {props.more}
          </div>
        )}
      </Popup>
      <FormValue field={field} props={props} />
    </>
  );
}

export function Select(props: ChoiceProps) {
  return <Choices {...props} />;
}
export function Combobox(props: ChoiceProps) {
  return <Choices {...props} searchable />;
}
