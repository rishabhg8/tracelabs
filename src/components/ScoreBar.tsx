interface ScoreBarProps {
  label: string;
  value: number;
  max: number;
}

export function ScoreBar({ label, value, max }: ScoreBarProps) {
  const clamped = Math.max(0, Math.min(max, value));
  const pct = max > 0 ? Math.round((clamped / max) * 100) : 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-sm">
        <span className="font-medium text-[#0f172a]">{label}</span>
        <span className="font-mono text-xs text-[#64748b]">
          {clamped.toFixed(1).replace(/\.0$/, '')} / {max}
        </span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded bg-[#e2e8f0]"
        role="progressbar"
        aria-label={label}
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={max}
      >
        <div
          className="h-full bg-[#2563eb]"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
