import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Step, StepType } from '../types';
import { Badge } from './Badge';
import { getStepBadgeInfo, StepDetail } from './StepDetail';

type FilterType = 'all' | StepType | 'errors';

const FILTER_OPTIONS: Array<{ key: FilterType; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'user_message', label: 'User' },
  { key: 'llm_call', label: 'Model' },
  { key: 'tool_call', label: 'Tool call' },
  { key: 'tool_result', label: 'Tool result' },
  { key: 'assistant_message', label: 'Assistant' },
  { key: 'errors', label: 'Errors' },
];

interface TraceRowProps {
  step: Step;
  indexNumber: number;
  isSelected: boolean;
  isPinned: boolean;
  hasAnnotation: boolean;
  onSelect: (stepId: string) => void;
  onTogglePin: (stepId: string) => void;
}

const TraceRow = memo(function TraceRow({
  step,
  indexNumber,
  isSelected,
  isPinned,
  hasAnnotation,
  onSelect,
  onTogglePin,
}: TraceRowProps) {
  const badge = getStepBadgeInfo(step);

  return (
    <div
      className={`flex items-center justify-between gap-2 border-b border-[#e2e8f0] px-3 py-2 text-sm ${
        isSelected ? 'bg-blue-50/70' : 'bg-white hover:bg-slate-50'
      }`}
      data-testid={`trace-row-${step.id}`}
    >
      <button
        type="button"
        onClick={() => onSelect(step.id)}
        aria-pressed={isSelected}
        className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left"
      >
        <span className="w-6 shrink-0 font-mono text-xs text-[#64748b]">
          {indexNumber}
        </span>
        <Badge label={badge.label} tone={badge.tone} />
        {step.isError && <Badge label="Error" tone="red" />}
        <span className="truncate font-medium text-[#0f172a]">
          {step.label}
        </span>
        {hasAnnotation && (
          <span className="shrink-0 text-xs text-[#2563eb]" title="Has note">
            [note]
          </span>
        )}
      </button>

      <div className="flex shrink-0 items-center gap-2">
        {typeof step.durationMs === 'number' && (
          <span className="font-mono text-xs text-[#64748b]">
            {step.durationMs}ms
          </span>
        )}
        {typeof step.tokens === 'number' && (
          <span className="font-mono text-xs text-[#64748b]">
            {step.tokens} tok
          </span>
        )}
        <button
          type="button"
          onClick={() => onTogglePin(step.id)}
          aria-pressed={isPinned}
          aria-label={isPinned ? `Unpin ${step.id}` : `Pin ${step.id}`}
          className={`cursor-pointer rounded border px-2 py-0.5 text-xs font-medium ${
            isPinned
              ? 'border-[#2563eb] bg-[#2563eb] text-white'
              : 'border-[#e2e8f0] bg-white text-[#0f172a] hover:bg-slate-50'
          }`}
        >
          {isPinned ? 'Pinned' : 'Pin'}
        </button>
      </div>
    </div>
  );
});

interface TraceViewerProps {
  steps: Step[];
  pinnedStepIds: string[];
  annotations: Record<string, string>;
  onTogglePin: (stepId: string) => void;
  onSaveAnnotation: (stepId: string, value: string) => void;
  onLogStepOpen: (stepId: string) => void;
  onLogSearch: (query: string) => void;
  onLogFilter: (filterName: string) => void;
}

export function TraceViewer({
  steps,
  pinnedStepIds,
  annotations,
  onTogglePin,
  onSaveAnnotation,
  onLogStepOpen,
  onLogSearch,
  onLogFilter,
}: TraceViewerProps) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterType>('all');
  const [selectedStepId, setSelectedStepId] = useState<string | null>(
    steps[0]?.id ?? null,
  );
  const [detailOpen, setDetailOpen] = useState(false);

  const lastOpenedRef = useRef<Map<string, number>>(new Map());
  const searchTimerRef = useRef<number | null>(null);
  const lastLoggedSearchRef = useRef<string>('');

  const pinnedSet = useMemo(() => new Set(pinnedStepIds), [pinnedStepIds]);

  const filteredSteps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return steps.filter((step) => {
      if (filter === 'errors') {
        if (!step.isError) return false;
      } else if (filter !== 'all' && step.type !== filter) {
        return false;
      }

      if (!q) return true;
      const labelMatch = step.label.toLowerCase().includes(q);
      const idMatch = step.id.toLowerCase().includes(q);
      const contentStr =
        typeof step.content === 'string'
          ? step.content
          : JSON.stringify(step.content);
      const contentMatch = contentStr.toLowerCase().includes(q);
      return labelMatch || idMatch || contentMatch;
    });
  }, [steps, filter, search]);

  const stepIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    steps.forEach((s, i) => m.set(s.id, i + 1));
    return m;
  }, [steps]);

  const logStepOpenThrottled = useCallback(
    (stepId: string) => {
      const now = Date.now();
      const last = lastOpenedRef.current.get(stepId) ?? 0;
      if (now - last >= 1000) {
        lastOpenedRef.current.set(stepId, now);
        onLogStepOpen(stepId);
      }
    },
    [onLogStepOpen],
  );

  const handleSelectStep = useCallback(
    (stepId: string) => {
      if (selectedStepId === stepId && detailOpen) {
        setDetailOpen(false);
        return;
      }
      setSelectedStepId(stepId);
      setDetailOpen(true);
      logStepOpenThrottled(stepId);
    },
    [selectedStepId, detailOpen, logStepOpenThrottled],
  );

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = window.setTimeout(() => {
      const trimmed = value.trim();
      if (trimmed && trimmed !== lastLoggedSearchRef.current) {
        lastLoggedSearchRef.current = trimmed;
        onLogSearch(trimmed);
      }
    }, 600);
  };

  useEffect(() => {
    return () => {
      if (searchTimerRef.current !== null) {
        window.clearTimeout(searchTimerRef.current);
      }
    };
  }, []);

  const handleFilterClick = (key: FilterType) => {
    setFilter(key);
    onLogFilter(key);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    const tag = target.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return;
    }

    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (filteredSteps.length === 0) return;
      e.preventDefault();
      const currentIdx = filteredSteps.findIndex(
        (s) => s.id === selectedStepId,
      );
      let nextIdx = 0;
      if (e.key === 'ArrowDown') {
        nextIdx =
          currentIdx < 0
            ? 0
            : Math.min(filteredSteps.length - 1, currentIdx + 1);
      } else {
        nextIdx = currentIdx <= 0 ? 0 : currentIdx - 1;
      }
      const nextStep = filteredSteps[nextIdx];
      if (nextStep) {
        setSelectedStepId(nextStep.id);
        setDetailOpen(true);
        logStepOpenThrottled(nextStep.id);
      }
      return;
    }

    if (e.key === 'Enter' && selectedStepId && tag !== 'BUTTON') {
      e.preventDefault();
      setDetailOpen((prev) => {
        const nextOpen = !prev;
        if (nextOpen) {
          logStepOpenThrottled(selectedStepId);
        }
        return nextOpen;
      });
      return;
    }

    if ((e.key === 'p' || e.key === 'P') && selectedStepId) {
      e.preventDefault();
      onTogglePin(selectedStepId);
    }
  };

  const selectedStep = useMemo(
    () => steps.find((s) => s.id === selectedStepId) ?? null,
    [steps, selectedStepId],
  );

  return (
    <div
      className="flex h-full flex-col overflow-hidden rounded-lg border border-[#e2e8f0] bg-white"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      aria-label="Agent trace viewer"
    >
      <div className="border-b border-[#e2e8f0] bg-white p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="trace-search" className="sr-only">
            Search trace
          </label>
          <input
            id="trace-search"
            type="search"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search label or JSON content..."
            className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-1.5 text-sm text-[#0f172a] placeholder:text-[#64748b]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter trace steps">
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                onClick={() => handleFilterClick(opt.key)}
                aria-pressed={active}
                className={`cursor-pointer rounded border px-2.5 py-1 text-xs font-medium ${
                  active
                    ? 'border-[#2563eb] bg-[#2563eb] text-white'
                    : 'border-[#e2e8f0] bg-white text-[#64748b] hover:bg-slate-50 hover:text-[#0f172a]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {filteredSteps.length === 0 ? (
          <div className="p-6 text-center text-sm text-[#64748b]">
            No steps match the current filter.
          </div>
        ) : (
          filteredSteps.map((step) => (
            <TraceRow
              key={step.id}
              step={step}
              indexNumber={stepIndexMap.get(step.id) ?? 0}
              isSelected={selectedStepId === step.id}
              isPinned={pinnedSet.has(step.id)}
              hasAnnotation={Boolean(annotations[step.id]?.trim())}
              onSelect={handleSelectStep}
              onTogglePin={onTogglePin}
            />
          ))
        )}
      </div>

      {detailOpen && selectedStep && (
        <StepDetail
          step={selectedStep}
          annotation={annotations[selectedStep.id] ?? ''}
          onSaveAnnotation={onSaveAnnotation}
        />
      )}
    </div>
  );
}
