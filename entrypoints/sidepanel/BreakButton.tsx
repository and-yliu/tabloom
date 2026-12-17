import { useEffect, useState } from 'react';
import { countDown } from '../../components/countdown';
import { formatBreakTime, loadBreakEnd, startBreak, subscribeToBreak } from '../../services/break';
import NavigationIcon from '../workspace/NavigationIcon';
import { useBreakValue } from './useBreakValue';

export default function BreakButton({ minutes, onError }: {
  minutes: number | undefined; onError: (message: string) => void;
}) {
  const until = useBreakValue(loadBreakEnd, subscribeToBreak, onError);
  const [seconds, setSeconds] = useState(0);
  const [starting, setStarting] = useState(false);

  useEffect(() => countDown(until ?? 0, setSeconds), [until]);

  async function start() {
    setStarting(true);
    try {
      await startBreak();
    } catch (error) {
      onError(error instanceof Error ? error.message : String(error));
    } finally {
      setStarting(false);
    }
  }

  const label = seconds ? `Break · ${formatBreakTime(seconds)}` : minutes ? `Start ${minutes}-minute break` : 'Start break';
  return <button type="button" className="breakButton" aria-label={label}
    title={seconds ? label : `${label} on all websites. You can’t end the break early.`}
    disabled={!minutes || until === undefined || starting || seconds > 0} onClick={() => void start()}>
    <NavigationIcon name="pause" />{label}
  </button>;
}
