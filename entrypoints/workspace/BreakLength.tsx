import { useState } from 'react';
import { setBreakMinutes } from '../../services/break';

export default function BreakLength({ minutes, onError }: {
  minutes: number | undefined; onError: (message: string) => void;
}) {
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const value = Number(draft ?? minutes);
  const valid = Number.isInteger(value) && value >= 1 && value <= 30;

  async function commit(next: number) {
    setDraft(undefined);
    if (next === minutes) return;
    setSaving(true);
    try {
      await setBreakMinutes(next);
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  return <div className="breakLength">
    <button type="button" aria-label="Decrease break length" disabled={saving || !valid || value <= 1}
      onMouseDown={event => event.preventDefault()} onClick={() => void commit(value - 1)}>−</button>
    <label>
      <input aria-label="Break length in minutes" type="number" inputMode="numeric" min={1} max={30} step={1}
        disabled={minutes === undefined} value={draft ?? minutes ?? ''} aria-invalid={draft !== undefined && !valid}
        onFocus={event => event.currentTarget.select()} onChange={event => setDraft(event.currentTarget.value)}
        onBlur={() => { if (draft !== undefined) void commit(value); }}
        onKeyDown={event => {
          if (event.key === 'Enter') event.currentTarget.blur();
          if (event.key === 'Escape') setDraft(undefined);
        }} />
      <span>min</span>
    </label>
    <button type="button" aria-label="Increase break length" disabled={saving || !valid || value >= 30}
      onMouseDown={event => event.preventDefault()} onClick={() => void commit(value + 1)}>+</button>
  </div>;
}
