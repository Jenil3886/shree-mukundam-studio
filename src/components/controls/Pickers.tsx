import {
  formatClockTime,
  hours,
  minutes,
  parseClockTime,
  toApiTime,
  twoDigits,
  type Meridiem,
} from '../../data/timeInput';
import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Popup } from './Popup';
import { FormValue, useFieldValue, type ValueProps } from './value';
import {
  dateText,
  monthDays,
  monthNames,
  shiftDay,
  shiftMonth,
  weekdays,
  withinDates,
} from '../../data/calendar';
import { today } from '../../data/model';

function CalendarIcon() {
  return (
    <svg
      aria-hidden="true"
      className="h-4 w-4 shrink-0 text-muted"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M16 3v4M8 3v4M3 10h18" />
    </svg>
  );
}

type DateProps = ValueProps & { min?: string; max?: string };

function clamp(value: string, min?: string, max?: string) {
  return min && value < min ? min : max && value > max ? max : value;
}

function DateGrid({
  selected,
  min,
  max,
  pick,
  close,
  required,
}: {
  selected: string;
  min?: string;
  max?: string;
  required?: boolean;
  pick: (value: string) => void;
  close: () => void;
}) {
  const current = today();
  const [active, setActive] = useState(() =>
    clamp(selected || current, min, max),
  );
  const [month, setMonth] = useState(active.slice(0, 7));
  const [choosingMonth, setChoosingMonth] = useState(false);
  const focusDay = useRef(false);
  const grid = useRef<HTMLDivElement>(null);
  const changeMonth = useRef<HTMLButtonElement>(null);
  const returnToMonth = useRef(false);
  useLayoutEffect(() => {
    if (focusDay.current) {
      focusDay.current = false;
      grid.current?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus();
    }
    if (returnToMonth.current) {
      returnToMonth.current = false;
      changeMonth.current?.focus();
    }
  }, [active, month, choosingMonth]);
  const monthLabel = dateText(month + '-01', {
    month: 'long',
    year: 'numeric',
  });
  const mayShow = (next: string) =>
    withinDates(next, min?.slice(0, 7), max?.slice(0, 7));

  function browse(next: string, focus = false) {
    if (!mayShow(next)) return;
    const last = shiftDay(shiftMonth(next, 1) + '-01', -1);
    const candidate = next + '-' + active.slice(-2);
    if (focus) focusDay.current = true;
    setActive(clamp(candidate > last ? last : candidate, min, max));
    setMonth(next);
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, value: string) {
    const offsets: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    let next: string;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
      event.preventDefault();
      browse(
        shiftMonth(
          month,
          (event.key === 'PageUp' ? -1 : 1) * (event.shiftKey ? 12 : 1),
        ),
        true,
      );
      return;
    }
    if (event.key in offsets) next = shiftDay(value, offsets[event.key]);
    else if (event.key === 'Home' || event.key === 'End') {
      const weekday = (new Date(value + 'T00:00:00Z').getUTCDay() + 6) % 7;
      next = shiftDay(value, event.key === 'Home' ? -weekday : 6 - weekday);
    } else return;
    event.preventDefault();
    if (next === active || !withinDates(next, min, max)) return;
    focusDay.current = true;
    setActive(next);
    setMonth(next.slice(0, 7));
  }

  return (
    <div className="calendar-picker">
      {choosingMonth ? (
        <Months
          selected={month}
          min={min?.slice(0, 7)}
          max={max?.slice(0, 7)}
          onPick={(next) => {
            browse(next, true);
            setChoosingMonth(false);
          }}
          onBack={() => {
            returnToMonth.current = true;
            setChoosingMonth(false);
          }}
        />
      ) : (
        <>
          <div className="picker-heading">
            <button
              type="button"
              className="picker-cell"
              aria-label="Previous month"
              disabled={!mayShow(shiftMonth(month, -1))}
              onClick={() => browse(shiftMonth(month, -1))}
            >
              ‹
            </button>
            <button
              type="button"
              className="picker-cell"
              ref={changeMonth}
              aria-label={monthLabel + ', choose month and year'}
              onClick={() => setChoosingMonth(true)}
            >
              {monthLabel}
            </button>
            <button
              type="button"
              className="picker-cell"
              aria-label="Next month"
              disabled={!mayShow(shiftMonth(month, 1))}
              onClick={() => browse(shiftMonth(month, 1))}
            >
              ›
            </button>
          </div>
          <div
            className="grid grid-cols-7 text-center text-xs text-muted"
            aria-hidden="true"
          >
            {weekdays.map((day) => (
              <span key={day}>{day}</span>
            ))}
          </div>
          <div
            className="grid grid-cols-7"
            ref={grid}
            role="group"
            aria-label={monthLabel}
          >
            {monthDays(month).map((date, index) =>
              date ? (
                <button
                  type="button"
                  className="picker-cell"
                  key={date}
                  aria-label={dateText(date, {
                    weekday: 'long',
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                  aria-pressed={date === selected}
                  aria-current={date === current ? 'date' : undefined}
                  disabled={!withinDates(date, min, max)}
                  data-initial-focus={date === active ? '' : undefined}
                  tabIndex={date === active ? 0 : -1}
                  onKeyDown={(event) => move(event, date)}
                  onClick={() => {
                    pick(date);
                    close();
                  }}
                >
                  {Number(date.slice(-2))}
                </button>
              ) : (
                <span key={index} />
              ),
            )}
          </div>
          <div className="picker-footer">
            {!required && (
              <button
                type="button"
                className="picker-cell"
                onClick={() => {
                  pick('');
                  close();
                }}
              >
                Clear
              </button>
            )}
            <button
              type="button"
              className="picker-cell ml-auto"
              disabled={!withinDates(current, min, max)}
              onClick={() => {
                pick(current);
                close();
              }}
            >
              Today
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export function Months({
  selected,
  min,
  max,
  onPick,
  onBack,
}: {
  selected: string;
  min?: string;
  max?: string;
  onPick: (value: string) => void;
  onBack?: () => void;
}) {
  const current = today().slice(0, 7);
  const [year, setYear] = useState(Number((selected || current).slice(0, 4)));
  const group = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (onBack)
      group.current
        ?.querySelector<HTMLElement>('[data-initial-focus]')
        ?.focus();
    // Focus when switching into month selection, not each month update.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const monthStrings = monthNames.map(
    (_, i) => year + '-' + String(i + 1).padStart(2, '0'),
  );
  const allowed = monthStrings.filter((month) => withinDates(month, min, max));
  const initial = allowed.includes(selected) ? selected : allowed[0];
  return (
    <>
      <div className="picker-heading">
        <button
          type="button"
          className="picker-cell"
          aria-label="Previous year"
          disabled={year <= Number(min?.slice(0, 4) ?? 1)}
          onClick={() => setYear(year - 1)}
        >
          ‹
        </button>
        <strong aria-live="polite">{year}</strong>
        <button
          type="button"
          className="picker-cell"
          aria-label="Next year"
          disabled={year >= Number(max?.slice(0, 4) ?? 9999)}
          onClick={() => setYear(year + 1)}
        >
          ›
        </button>
      </div>
      <div
        ref={group}
        className="grid grid-cols-3 gap-1"
        role="group"
        aria-label={'Months in ' + year}
        onKeyDown={(event) => {
          const offsets: Record<string, number> = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -3,
            ArrowDown: 3,
          };
          if (!(event.key in offsets)) return;
          event.preventDefault();
          const cells = Array.from(
            event.currentTarget.querySelectorAll('button'),
          );
          let index =
            cells.findIndex((cell) => cell === document.activeElement) +
            offsets[event.key];
          while (cells[index]?.disabled) index += Math.sign(offsets[event.key]);
          cells[index]?.focus();
        }}
      >
        {monthStrings.map((month, index) => (
          <button
            type="button"
            key={month}
            className="picker-cell"
            aria-pressed={selected === month}
            data-initial-focus={month === initial ? '' : undefined}
            disabled={!withinDates(month, min, max)}
            onClick={() => onPick(month)}
          >
            {monthNames[index]}
          </button>
        ))}
      </div>
      {onBack && (
        <button type="button" className="picker-cell" onClick={onBack}>
          Back to days
        </button>
      )}
    </>
  );
}

export function DatePicker(props: DateProps) {
  const field = useFieldValue(props);
  const label = field.value
    ? dateText(field.value, { day: 'numeric', month: 'short', year: 'numeric' })
    : (props.placeholder ?? 'Choose a date');
  return (
    <>
      <Popup
        id={field.id}
        aria-label={props['aria-label']}
        aria-invalid={Boolean(field.invalid) || props['aria-invalid']}
        aria-describedby={field.describedBy}
        disabled={props.disabled}
        trigger={
          <>
            <span>{label}</span>
            <CalendarIcon />
          </>
        }
      >
        {(close) => (
          <DateGrid
            selected={field.value}
            min={props.min}
            max={props.max}
            pick={field.change}
            close={close}
            required={props.required}
          />
        )}
      </Popup>
      <FormValue
        props={props}
        field={field}
        constraint={
          field.value && !withinDates(field.value, props.min, props.max)
            ? 'Choose a date within the allowed range.'
            : undefined
        }
      />
    </>
  );
}

export function MonthPicker(props: DateProps) {
  const field = useFieldValue(props);
  const current = today().slice(0, 7);
  const label = field.value
    ? dateText(field.value + '-01', { month: 'long', year: 'numeric' })
    : (props.placeholder ?? 'Choose a month');
  return (
    <>
      <Popup
        id={field.id}
        aria-label={props['aria-label']}
        aria-invalid={Boolean(field.invalid) || props['aria-invalid']}
        aria-describedby={field.describedBy}
        disabled={props.disabled}
        trigger={
          <>
            <span>{label}</span>
            <CalendarIcon />
          </>
        }
      >
        {(close) => (
          <div className="calendar-picker">
            <Months
              selected={field.value}
              min={props.min}
              max={props.max}
              onPick={(next) => {
                field.change(next);
                close();
              }}
            />
            <div className="picker-footer">
              {!props.required && (
                <button
                  type="button"
                  className="picker-cell"
                  onClick={() => {
                    field.change('');
                    close();
                  }}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="picker-cell ml-auto"
                disabled={!withinDates(current, props.min, props.max)}
                onClick={() => {
                  field.change(current);
                  close();
                }}
              >
                This Month
              </button>
            </div>
          </div>
        )}
      </Popup>
      <FormValue
        props={props}
        field={field}
        constraint={
          field.value && !withinDates(field.value, props.min, props.max)
            ? 'Choose a month within the allowed range.'
            : undefined
        }
      />
    </>
  );
}

function ClockOptions({
  selected,
  required,
  pick,
}: {
  selected: string;
  required?: boolean;
  pick: (value: string) => void;
}) {
  const current = parseClockTime(selected);
  const [hour, setHour] = useState(current?.hour ?? 9);
  const [minute, setMinute] = useState(current?.minute ?? 0);
  const [period, setPeriod] = useState<Meridiem>(current?.period ?? 'AM');

  return (
    <div className="grid gap-3 p-2">
      <div className="grid grid-cols-3 gap-2">
        <label className="grid gap-1 text-xs font-medium">
          Hour
          <select
            data-initial-focus
            aria-label="Hour"
            value={hour}
            onChange={(event) => setHour(Number(event.target.value))}
          >
            {hours.map((value) => (
              <option key={value} value={value}>
                {twoDigits(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium">
          Minute
          <select
            aria-label="Minute"
            value={minute}
            onChange={(event) => setMinute(Number(event.target.value))}
          >
            {minutes.map((value) => (
              <option key={value} value={value}>
                {twoDigits(value)}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-medium">
          AM or PM
          <select
            aria-label="AM or PM"
            value={period}
            onChange={(event) => setPeriod(event.target.value as Meridiem)}
          >
            <option>AM</option>
            <option>PM</option>
          </select>
        </label>
      </div>
      <div className="flex items-center justify-between gap-2">
        {!required && (
          <button type="button" className="btn" onClick={() => pick('')}>
            Clear
          </button>
        )}
        <button
          type="button"
          className="btn primary ml-auto"
          onClick={() => pick(toApiTime(hour, minute, period))}
        >
          Use time
        </button>
      </div>
    </div>
  );
}

export function TimePicker(props: ValueProps) {
  const field = useFieldValue(props);
  const formatted = formatClockTime(field.value);
  return (
    <>
      <Popup
        id={field.id}
        disabled={props.disabled}
        aria-label={props['aria-label']}
        aria-describedby={field.describedBy}
        aria-invalid={props['aria-invalid'] || Boolean(field.invalid)}
        trigger={
          <>
            <span className={formatted ? undefined : 'text-muted'}>
              {formatted || field.value || props.placeholder || 'Choose a time'}
            </span>
            <svg
              aria-hidden="true"
              className="h-4 w-4 shrink-0 text-muted"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 7v5l3 2" />
            </svg>
          </>
        }
      >
        {(close) => (
          <ClockOptions
            selected={field.value}
            required={props.required}
            pick={(value) => {
              field.change(value);
              close();
            }}
          />
        )}
      </Popup>
      <FormValue
        field={field}
        props={props}
        constraint={
          field.value && !formatted ? 'Choose a valid time.' : undefined
        }
      />
    </>
  );
}
