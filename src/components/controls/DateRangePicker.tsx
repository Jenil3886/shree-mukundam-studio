import { Field } from '../ui';
import { DatePicker } from './Pickers';
import { Option, Select } from './Select';

export type DateRange = {
  preset: number | 'custom';
  start: string;
  end: string;
};
export const allDates: DateRange = { preset: 0, start: '', end: '' };

export function DateRangePicker({
  value,
  onValueChange,
  presets,
}: {
  value: DateRange;
  onValueChange: (value: DateRange) => void;
  presets: readonly (readonly [label: string, start: string, end: string])[];
}) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      <Field label="Reporting period">
        <Select
          value={value.preset}
          onValueChange={(next) => {
            if (next === 'custom')
              onValueChange({ ...value, preset: 'custom' });
            else {
              const [, start, end] = presets[Number(next)];
              onValueChange({ preset: Number(next), start, end });
            }
          }}
        >
          {presets.map(([label], index) => (
            <Option key={label} value={index}>
              {label}
            </Option>
          ))}
          <Option value="custom">Custom range</Option>
        </Select>
      </Field>
      {value.preset === 'custom' && (
        <>
          <Field label="From date">
            <DatePicker
              value={value.start}
              max={value.end || undefined}
              onValueChange={(start) => onValueChange({ ...value, start })}
            />
          </Field>
          <Field label="Through date">
            <DatePicker
              value={value.end}
              min={value.start || undefined}
              onValueChange={(end) => onValueChange({ ...value, end })}
            />
          </Field>
        </>
      )}
    </div>
  );
}
