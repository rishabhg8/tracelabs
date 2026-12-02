import { useRef } from 'react';
import { CATEGORY_LABELS, type CategoryId, type Submission } from '../types';

interface DiagnosisFormProps {
  draft: Submission;
  errors: {
    category?: string;
    whatFailed?: string;
  };
  onChange: (updater: (prev: Submission) => Submission) => void;
  onBlurSave: () => void;
  onRemoveEvidence: (stepId: string) => void;
  onLogNoteEdit: () => void;
}

const CATEGORY_ENTRIES = Object.entries(CATEGORY_LABELS) as Array<
  [CategoryId, string]
>;

export function DiagnosisForm({
  draft,
  errors,
  onChange,
  onBlurSave,
  onRemoveEvidence,
  onLogNoteEdit,
}: DiagnosisFormProps) {
  const lastNoteLogRef = useRef<number>(0);

  const handleNotesChange = (val: string) => {
    onChange((prev) => ({ ...prev, notes: val }));
    const now = Date.now();
    if (now - lastNoteLogRef.current >= 5000) {
      lastNoteLogRef.current = now;
      onLogNoteEdit();
    }
  };

  return (
    <div className="flex h-full flex-col overflow-y-auto rounded-lg border border-[#e2e8f0] bg-white p-4 space-y-4">
      <h2 className="text-base font-semibold text-[#0f172a]">Diagnosis</h2>

      {/* 1. Failure type */}
      <div className="space-y-1">
        <label
          htmlFor="diagnosis-category"
          className="block text-sm font-medium text-[#0f172a]"
        >
          Which failure type best fits?
        </label>
        <select
          id="diagnosis-category"
          value={draft.category}
          onChange={(e) =>
            onChange((prev) => ({
              ...prev,
              category: e.target.value as CategoryId | '',
            }))
          }
          onBlur={onBlurSave}
          className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
        >
          <option value="">Choose...</option>
          {CATEGORY_ENTRIES.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        {errors.category && (
          <p className="text-xs text-[#dc2626]" role="alert">
            {errors.category}
          </p>
        )}
      </div>

      {/* 2. What failed and why */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label
            htmlFor="diagnosis-what-failed"
            className="block text-sm font-medium text-[#0f172a]"
          >
            What failed and why?
          </label>
          <span className="font-mono text-xs text-[#64748b]">
            {draft.whatFailed.length}/600
          </span>
        </div>
        <textarea
          id="diagnosis-what-failed"
          rows={4}
          maxLength={600}
          value={draft.whatFailed}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, whatFailed: e.target.value }))
          }
          onBlur={onBlurSave}
          placeholder="Explain the root cause and reference the relevant steps..."
          className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#64748b]"
        />
        {errors.whatFailed && (
          <p className="text-xs text-[#dc2626]" role="alert">
            {errors.whatFailed}
          </p>
        )}
      </div>

      {/* 3. Which steps prove it? */}
      <div className="space-y-1.5">
        <span className="block text-sm font-medium text-[#0f172a]">
          Which steps prove it?
        </span>
        {draft.evidenceStepIds.length === 0 ? (
          <p className="rounded border border-dashed border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 text-xs text-[#64748b]">
            Pin steps in the trace using the pin button
          </p>
        ) : (
          <div
            className="flex flex-wrap gap-1.5"
            data-testid="pinned-steps-chips"
          >
            {draft.evidenceStepIds.map((stepId) => (
              <span
                key={stepId}
                className="inline-flex items-center gap-1 rounded border border-blue-200 bg-blue-50 px-2 py-0.5 font-mono text-xs font-medium text-blue-700"
              >
                {stepId}
                <button
                  type="button"
                  onClick={() => onRemoveEvidence(stepId)}
                  aria-label={`Remove step ${stepId}`}
                  className="cursor-pointer text-blue-700 hover:text-blue-900"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* 4. How would you fix it? */}
      <div className="space-y-1">
        <div className="flex items-center justify-between">
          <label
            htmlFor="diagnosis-fix"
            className="block text-sm font-medium text-[#0f172a]"
          >
            How would you fix it?
          </label>
          <span className="font-mono text-xs text-[#64748b]">
            {draft.proposedFix.length}/400
          </span>
        </div>
        <textarea
          id="diagnosis-fix"
          rows={3}
          maxLength={400}
          value={draft.proposedFix}
          onChange={(e) =>
            onChange((prev) => ({ ...prev, proposedFix: e.target.value }))
          }
          onBlur={onBlurSave}
          placeholder="Describe the prompt, tool, or policy fix..."
          className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#64748b]"
        />
      </div>

      {/* 5. Confidence */}
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium text-[#0f172a]">
          Confidence
        </legend>
        <div className="flex items-center gap-4">
          {([1, 2, 3, 4, 5] as const).map((level) => (
            <label
              key={level}
              className="inline-flex cursor-pointer items-center gap-1.5 text-sm text-[#0f172a]"
            >
              <input
                type="radio"
                name="confidence"
                value={level}
                checked={draft.confidence === level}
                onChange={() => {
                  onChange((prev) => ({ ...prev, confidence: level }));
                  onBlurSave();
                }}
              />
              <span>{level}</span>
            </label>
          ))}
        </div>
      </fieldset>

      {/* 6. Scratch notes */}
      <div className="space-y-1">
        <label
          htmlFor="diagnosis-notes"
          className="block text-sm font-medium text-[#0f172a]"
        >
          Scratch notes
        </label>
        <textarea
          id="diagnosis-notes"
          rows={3}
          value={draft.notes}
          onChange={(e) => handleNotesChange(e.target.value)}
          onBlur={onBlurSave}
          placeholder="Private investigation notes..."
          className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#64748b]"
        />
      </div>
    </div>
  );
}
