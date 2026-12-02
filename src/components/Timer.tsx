import { useEffect, useRef, useState } from 'react';

interface TimerProps {
  startedAt: number;
  timeLimitMin: number;
  onTimeout: () => void;
}

function getRemainingSeconds(startedAt: number, timeLimitMin: number): number {
  const deadline = startedAt + timeLimitMin * 60 * 1000;
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export function formatMmSs(totalSeconds: number): string {
  const clamped = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function Timer({ startedAt, timeLimitMin, onTimeout }: TimerProps) {
  const [remaining, setRemaining] = useState<number>(() =>
    getRemainingSeconds(startedAt, timeLimitMin),
  );
  const firedRef = useRef(false);
  const onTimeoutRef = useRef(onTimeout);
  onTimeoutRef.current = onTimeout;

  useEffect(() => {
    firedRef.current = false;
    const tick = () => {
      const secs = getRemainingSeconds(startedAt, timeLimitMin);
      setRemaining(secs);
      if (secs <= 0 && !firedRef.current) {
        firedRef.current = true;
        onTimeoutRef.current();
      }
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [startedAt, timeLimitMin]);

  const isLow = remaining < 5 * 60;

  return (
    <span
      className={`font-mono text-sm font-semibold ${
        isLow ? 'text-[#dc2626]' : 'text-[#0f172a]'
      }`}
      aria-label="Time remaining"
      data-testid="workspace-timer"
    >
      {formatMmSs(remaining)}
    </span>
  );
}
