import { useEffect, useState } from 'react';
import { computeCountdown, type CountdownSnapshot } from '../lib/countdown';

export function useCountdown(targetIso: string, endIso: string): CountdownSnapshot {
  const [snapshot, setSnapshot] = useState<CountdownSnapshot>(() =>
    computeCountdown(targetIso, endIso, Date.now())
  );

  useEffect(() => {
    setSnapshot(computeCountdown(targetIso, endIso, Date.now()));
    const interval = window.setInterval(() => {
      setSnapshot(computeCountdown(targetIso, endIso, Date.now()));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [targetIso, endIso]);

  return snapshot;
}
