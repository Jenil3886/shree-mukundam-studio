import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Field, Dialog, DialogActions } from '../../src/components/ui';
import {
  Combobox,
  DatePicker,
  MonthPicker,
  Option,
  Select,
  TimePicker,
} from '../../src/components/controls';
import '../../src/styles.css';

function Fixture() {
  const [open, setOpen] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [result, setResult] = useState('');
  const [restoreDate, setRestoreDate] = useState('2024-02-28');
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setRestoreDate('2024-02-28');
          setOpen(true);
        }}
      >
        Open editor
      </button>
      {open && (
        <Dialog title="Edit schedule" onClose={() => setOpen(false)}>
          <form
            className="stack"
            onSubmit={(event) => {
              event.preventDefault();
              setResult(
                JSON.stringify(
                  Object.fromEntries(new FormData(event.currentTarget)),
                ),
              );
            }}
          >
            <Field label="Role">
              <Select name="role">
                <Option value="manager">Manager</Option>
                <Option value="editor">Editor</Option>
              </Select>
            </Field>
            <Field label="Client">
              <Combobox name="client" required>
                <Option value="first">Aarav & Meera</Option>
                <Option value="second">Isha & Rohan</Option>
              </Combobox>
            </Field>
            <Field label="Follow-up">
              <DatePicker
                value={restoreDate}
                onValueChange={setRestoreDate}
                name="date"
                min="2024-02-28"
                max="2024-03-02"
                required
              />
            </Field>
            <Field label="Month">
              <MonthPicker name="month" defaultValue="2024-02" />
            </Field>
            <Field label="Start time">
              <TimePicker name="start" defaultValue="23:30" required />
            </Field>
            <Field label="End time">
              <TimePicker name="end" defaultValue="00:30" required />
            </Field>
            <DialogActions>
              <button className="btn primary">Save schedule</button>
            </DialogActions>
            <output>{result}</output>
            <button type="button" onClick={() => setConfirm(true)}>
              Review schedule
            </button>
          </form>
        </Dialog>
      )}
      {confirm && (
        <Dialog title="Review schedule" onClose={() => setConfirm(false)}>
          <DialogActions>
            <button
              type="button"
              onClick={() => {
                setConfirm(false);
                setOpen(false);
              }}
            >
              Finish and close
            </button>
          </DialogActions>
        </Dialog>
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<Fixture />);
