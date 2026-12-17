import { useState } from 'react';
import { loadBreakSchedule, setBreakSchedule, skipReminder, subscribeToBreakSchedule } from '../../services/break';
import NavigationIcon from '../workspace/NavigationIcon';
import BreakButton from './BreakButton';
import BreakLength from './BreakLength';
import { useBreakValue } from './useBreakValue';

const intervals = [[0, 'Off'], [60, 'Every hour'], [120, 'Every 2 hours']] as const;

export default function BreakSettings({ minutes, onError, panel = false }: {
  minutes: number | undefined; onError: (message: string) => void; panel?: boolean;
}) {
  const schedule = useBreakValue(loadBreakSchedule, subscribeToBreakSchedule, onError);
  const [saving, setSaving] = useState(false);

  async function save(request: Promise<void>) {
    setSaving(true);
    try {
      await request;
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
    } finally {
      setSaving(false);
    }
  }

  const interval = schedule?.minutes ?? 0;
  const automatic = schedule?.automatic ?? false;
  const disabled = saving || schedule === undefined;
  const nextTime = schedule && new Date(schedule.nextAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const reminder = schedule?.reminderUntil;
  const status = reminder && minutes ? `Time for a ${minutes}-minute break?` : !schedule ? 'Start a break whenever you want.'
    : automatic ? `Next break at ${nextTime}` : `Next reminder at ${nextTime}`;
  const actions = <div className="breakActions">
    {!!reminder && <button type="button" disabled={saving} onClick={() => void save(skipReminder(reminder))}>Skip</button>}
    <BreakButton minutes={minutes} onError={onError} />
  </div>;

  return <div className={panel ? 'panelBreaks' : 'workspaceBreaks'}>
    {!panel && <div className="settingsHeading">
      <h3><NavigationIcon name="pause" />Breaks</h3>
      {actions}
    </div>}
    <div className="breakSettings">
      <div className="breakRow">
        <div><strong>Break length</strong>
          {!panel && <p>Set the next break to 1–30 minutes. A break can’t end early.</p>}
        </div>
        <BreakLength minutes={minutes} onError={onError} />
      </div>
      <div className="breakRow">
        <div><strong>Break schedule</strong>
          {!panel && <p role="status">{status}</p>}
        </div>
        {panel ? <select className="breakInterval" aria-label="Break schedule" value={interval} disabled={disabled}
          onChange={event => {
            const selected = intervals.find(([value]) => String(value) === event.currentTarget.value);
            if (selected) void save(setBreakSchedule(selected[0], automatic));
          }}>
          {intervals.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select> : <div className="intervalChoices" role="radiogroup" aria-label="Break schedule">
          {intervals.map(([value, label]) => <label key={value}>
            <input type="radio" name="break-interval" value={value} checked={interval === value} disabled={disabled}
              onChange={() => void save(setBreakSchedule(value, automatic))} />
            <span>{label}</span>
          </label>)}
        </div>}
      </div>
      {(!panel || schedule) && <label className="breakRow automaticRow">
        <div><strong>Start breaks automatically</strong>
          {!panel && <p>{!schedule ? 'Choose a schedule to enable automatic breaks.'
            : automatic ? 'Browsing pauses without a reminder.' : 'Each reminder lets you start or skip the break.'}</p>}
        </div>
        <input type="checkbox" role="switch" aria-label="Start breaks automatically" className="breakAutomatic"
          disabled={disabled || !schedule} checked={automatic}
          onChange={event => void save(setBreakSchedule(interval, event.currentTarget.checked))} />
      </label>}
      {panel && schedule && <p role="status">{status}</p>}
      {panel && actions}
    </div>
  </div>;
}
