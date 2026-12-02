import React, { useEffect, useState } from 'react';
import type { Step } from '../types';
import { Badge } from './Badge';

interface StepDetailProps {
  step: Step;
  annotation: string;
  onSaveAnnotation: (stepId: string, value: string) => void;
}

export function getStepBadgeInfo(step: Step): {
  label: string;
  tone: 'gray' | 'blue' | 'purple' | 'green' | 'teal' | 'red';
} {
  switch (step.type) {
    case 'user_message':
      return { label: 'User', tone: 'gray' };
    case 'llm_call':
      return { label: 'Model', tone: 'blue' };
    case 'tool_call':
      return { label: 'Tool call', tone: 'purple' };
    case 'tool_result':
      return { label: 'Tool result', tone: step.isError ? 'red' : 'green' };
    case 'assistant_message':
      return { label: 'Assistant', tone: 'teal' };
  }
}

export function StepDetail({
  step,
  annotation,
  onSaveAnnotation,
}: StepDetailProps) {
  const [noteInput, setNoteInput] = useState(annotation);
  const [copied, setCopied] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setNoteInput(annotation);
    setSavedNotice(false);
    setCopied(false);
  }, [step.id, annotation]);

  const formattedContent =
    typeof step.content === 'string'
      ? step.content
      : JSON.stringify(step.content, null, 2);

  const badge = getStepBadgeInfo(step);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formattedContent);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleAnnotationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveAnnotation(step.id, noteInput.trim());
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1500);
  };

  return (
    <div
      className="border-t border-[#e2e8f0] bg-[#f8fafc] p-3"
      data-testid="step-detail-pane"
    >
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-[#0f172a]">
            {step.id}
          </span>
          <Badge label={badge.label} tone={badge.tone} />
          {step.isError && <Badge label="Error" tone="red" />}
          <span className="text-sm font-medium text-[#0f172a]">
            {step.label}
          </span>
        </div>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="cursor-pointer rounded border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-medium text-[#0f172a] hover:bg-slate-50"
        >
          {copied ? 'Copied' : 'Copy'}
        </button>
      </div>

      <pre className="max-h-48 overflow-auto rounded border border-[#e2e8f0] bg-white p-3 font-mono text-xs text-[#0f172a] whitespace-pre-wrap break-words">
        {formattedContent}
      </pre>

      <form
        onSubmit={handleAnnotationSubmit}
        className="mt-2.5 flex items-center gap-2"
      >
        <label
          htmlFor={`annotation-${step.id}`}
          className="text-xs font-medium text-[#64748b] whitespace-nowrap"
        >
          Step note
        </label>
        <input
          id={`annotation-${step.id}`}
          type="text"
          value={noteInput}
          onChange={(e) => setNoteInput(e.target.value)}
          placeholder="Add a short note for this step..."
          className="min-w-0 flex-1 rounded border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs text-[#0f172a]"
        />
        <button
          type="submit"
          className="cursor-pointer rounded border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-medium text-[#0f172a] hover:bg-slate-50"
        >
          Save
        </button>
        {savedNotice && (
          <span className="text-xs text-[#16a34a]">Saved</span>
        )}
      </form>
    </div>
  );
}
