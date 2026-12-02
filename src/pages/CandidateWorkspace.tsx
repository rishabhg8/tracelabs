import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { DiagnosisForm } from '../components/DiagnosisForm';
import { Modal } from '../components/Modal';
import { Timer } from '../components/Timer';
import { TraceViewer } from '../components/TraceViewer';
import { getCaseById } from '../data/cases';
import { scoreSubmission } from '../lib/scoring';
import { getAssessmentById } from '../lib/storage';
import { flush, log, registerSessionStartTime } from '../lib/telemetry';
import { useApp } from '../state/AppContext';
import type { Assessment, Submission } from '../types';

type LeftTab = 'bug' | 'prompt' | 'tools';

const EMPTY_SUBMISSION: Submission = {
  category: '',
  whatFailed: '',
  evidenceStepIds: [],
  proposedFix: '',
  confidence: 3,
  notes: '',
  annotations: {},
};

function formatTimeOfDay(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function CandidateWorkspace() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { assessments, settings, loading, saveAssessmentItem } = useApp();

  const assessment = assessments.find((a) => a.token === token);
  const caseDef = assessment ? getCaseById(assessment.caseId) : undefined;

  const [activeTab, setActiveTab] = useState<LeftTab>('bug');
  const [draft, setDraft] = useState<Submission>(EMPTY_SUBMISSION);
  const [savedLabel, setSavedLabel] = useState<string>('');
  const [validationErrors, setValidationErrors] = useState<{
    category?: string;
    whatFailed?: string;
  }>({});
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const initializedIdRef = useRef<string | null>(null);
  const draftRef = useRef<Submission>(draft);
  draftRef.current = draft;
  const submittingRef = useRef(false);

  useEffect(() => {
    if (!assessment || assessment.status !== 'in_progress') return;
    if (initializedIdRef.current !== assessment.id) {
      initializedIdRef.current = assessment.id;
      const initialDraft: Submission = assessment.draft
        ? {
            ...EMPTY_SUBMISSION,
            ...assessment.draft,
            evidenceStepIds: [...(assessment.draft.evidenceStepIds ?? [])],
            annotations: { ...(assessment.draft.annotations ?? {}) },
          }
        : { ...EMPTY_SUBMISSION };
      setDraft(initialDraft);
      draftRef.current = initialDraft;
      if (assessment.startedAt) {
        registerSessionStartTime(assessment.id, assessment.startedAt);
      }
    }
  }, [assessment]);

  const persistDraft = useCallback(
    async (draftToSave: Submission) => {
      if (!assessment || assessment.status !== 'in_progress') return;
      const latest = await getAssessmentById(assessment.id);
      if (!latest || latest.status !== 'in_progress') return;
      const updated: Assessment = {
        ...latest,
        draft: draftToSave,
      };
      await saveAssessmentItem(updated);
      setSavedLabel(`Saved ${formatTimeOfDay(new Date())}`);
    },
    [assessment, saveAssessmentItem],
  );

  // Autosave every 10 seconds and flush telemetry on pagehide/unmount
  useEffect(() => {
    if (!assessment || assessment.status !== 'in_progress') return;
    const id = window.setInterval(() => {
      void persistDraft(draftRef.current);
    }, 10000);
    const handleUnload = () => {
      void flush(assessment.id);
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
      void flush(assessment.id);
    };
  }, [assessment, persistDraft]);

  const finalizeSubmission = useCallback(
    async (isTimeout: boolean) => {
      if (!assessment || !caseDef || submittingRef.current) return;
      submittingRef.current = true;
      setSubmitting(true);
      setConfirmSubmitOpen(false);
      try {
        if (isTimeout) {
          log(assessment.id, { type: 'timeout' });
        }
        log(assessment.id, { type: 'submit' });
        const flushedEvents = await flush(assessment.id);
        const latest = (await getAssessmentById(assessment.id)) ?? assessment;
        const events =
          flushedEvents.length >= latest.events.length
            ? flushedEvents
            : latest.events;

        const submittedAt = Date.now();
        const startedAt = latest.startedAt ?? submittedAt;
        const finalSubmission: Submission = {
          ...draftRef.current,
          evidenceStepIds: [...draftRef.current.evidenceStepIds],
          annotations: { ...draftRef.current.annotations },
        };

        const result = await scoreSubmission(
          caseDef,
          finalSubmission,
          events,
          {
            useAiJudge: settings.useAiJudge,
            startedAt,
            submittedAt,
          },
        );

        const updated: Assessment = {
          ...latest,
          status: 'submitted',
          submittedAt,
          draft: finalSubmission,
          submission: finalSubmission,
          events,
          result,
        };
        await saveAssessmentItem(updated);
        navigate(`/take/${assessment.token}/done`, { replace: true });
      } finally {
        submittingRef.current = false;
        setSubmitting(false);
      }
    },
    [assessment, caseDef, navigate, saveAssessmentItem, settings.useAiJudge],
  );

  if (loading) {
    return (
      <div className="p-8 text-sm text-[#64748b]">Loading workspace...</div>
    );
  }

  if (!assessment || !caseDef) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-12">
        <div className="mx-auto max-w-lg rounded-lg border border-[#e2e8f0] bg-white p-6 space-y-3">
          <h1 className="text-lg font-semibold text-[#0f172a]">
            This link is not valid.
          </h1>
          <Link
            to="/"
            className="inline-block text-sm font-medium text-[#2563eb] hover:underline"
          >
            Back to TraceLab
          </Link>
        </div>
      </div>
    );
  }

  if (assessment.status === 'submitted') {
    return <Navigate to={`/take/${assessment.token}/done`} replace />;
  }

  if (assessment.status === 'invited' || !assessment.startedAt) {
    return <Navigate to={`/take/${assessment.token}`} replace />;
  }

  const handleTabChange = (tab: LeftTab) => {
    setActiveTab(tab);
    log(assessment.id, { type: 'panel_view', panel: tab });
  };

  const handleTogglePin = (stepId: string) => {
    const prev = draftRef.current;
    const exists = prev.evidenceStepIds.includes(stepId);
    const nextEvidence = exists
      ? prev.evidenceStepIds.filter((id) => id !== stepId)
      : [...prev.evidenceStepIds, stepId];
    const nextDraft: Submission = { ...prev, evidenceStepIds: nextEvidence };
    setDraft(nextDraft);
    draftRef.current = nextDraft;
    void persistDraft(nextDraft);
  };

  const handleSaveAnnotation = async (stepId: string, value: string) => {
    const prev = draftRef.current;
    const nextAnnotations = { ...prev.annotations };
    if (value) {
      nextAnnotations[stepId] = value;
    } else {
      delete nextAnnotations[stepId];
    }
    const nextDraft: Submission = { ...prev, annotations: nextAnnotations };
    setDraft(nextDraft);
    draftRef.current = nextDraft;
    log(assessment.id, { type: 'annotation', stepId });
    await flush(assessment.id);
    await persistDraft(nextDraft);
  };

  const handleRequestSubmit = () => {
    const errs: { category?: string; whatFailed?: string } = {};
    if (!draft.category) {
      errs.category = 'Please choose a failure type.';
    }
    if (draft.whatFailed.trim().length < 10) {
      errs.whatFailed = 'Please write at least 10 characters explaining what failed.';
    }
    setValidationErrors(errs);
    if (Object.keys(errs).length > 0) {
      return;
    }
    setConfirmSubmitOpen(true);
  };

  return (
    <>
      {/* Below 1024px message */}
      <div className="flex min-h-screen items-center justify-center p-6 lg:hidden">
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-6 text-center">
          <p className="text-base font-medium text-[#0f172a]">
            Please use a larger screen
          </p>
        </div>
      </div>

      {/* Desktop workspace (>= 1024px) */}
      <div className="hidden h-screen w-full flex-col bg-[#f8fafc] lg:flex">
        {/* Top bar */}
        <header className="flex shrink-0 items-center justify-between border-b border-[#e2e8f0] bg-white px-4 py-2.5">
          <div className="flex items-center gap-3">
            <h1 className="text-base font-semibold text-[#0f172a]">
              {caseDef.title}
            </h1>
            <Badge label={`Level ${caseDef.level}`} tone="blue" />
          </div>

          <div className="flex items-center gap-4">
            <span className="text-xs text-[#64748b]" data-testid="autosave-status">
              {savedLabel || 'Autosave every 10s'}
            </span>
            <div className="rounded border border-[#e2e8f0] bg-[#f8fafc] px-2.5 py-1">
              <Timer
                startedAt={assessment.startedAt}
                timeLimitMin={assessment.timeLimitMin}
                onTimeout={() => void finalizeSubmission(true)}
              />
            </div>
            <button
              type="button"
              disabled={submitting}
              onClick={handleRequestSubmit}
              className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-4 py-1.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              Submit
            </button>
          </div>
        </header>

        {/* Three columns: 28% / 44% / 28% */}
        <div className="flex min-h-0 flex-1 gap-3 p-3">
          {/* Left column (28%) */}
          <section
            className="flex w-[28%] min-w-0 flex-col overflow-hidden rounded-lg border border-[#e2e8f0] bg-white"
            aria-label="Case context"
          >
            <div
              className="flex shrink-0 border-b border-[#e2e8f0] bg-[#f8fafc]"
              role="tablist"
            >
              {(
                [
                  { id: 'bug', label: 'Bug report' },
                  { id: 'prompt', label: 'System prompt' },
                  { id: 'tools', label: 'Tools' },
                ] as const
              ).map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => handleTabChange(tab.id)}
                    className={`flex-1 cursor-pointer border-b-2 px-3 py-2.5 text-xs font-semibold ${
                      selected
                        ? 'border-[#2563eb] bg-white text-[#2563eb]'
                        : 'border-transparent text-[#64748b] hover:text-[#0f172a]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-4 text-sm text-[#0f172a]">
              {activeTab === 'bug' && (
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-[#0f172a]">
                    User Complaint
                  </h2>
                  <p className="leading-relaxed text-[#0f172a]">
                    {caseDef.bugReport}
                  </p>
                </div>
              )}

              {activeTab === 'prompt' && (
                <div className="space-y-2">
                  <h2 className="text-sm font-semibold text-[#0f172a]">
                    System Prompt
                  </h2>
                  <ol className="space-y-2">
                    {caseDef.systemPrompt.map((line, i) => (
                      <li
                        key={i}
                        className="flex gap-2.5 rounded border border-[#e2e8f0] bg-[#f8fafc] p-2.5 font-mono text-xs"
                      >
                        <span className="shrink-0 font-semibold text-[#64748b]">
                          {i + 1}.
                        </span>
                        <span className="break-words text-[#0f172a]">
                          {line}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {activeTab === 'tools' && (
                <div className="space-y-4">
                  <h2 className="text-sm font-semibold text-[#0f172a]">
                    Available Tools
                  </h2>
                  {caseDef.tools.map((tool) => (
                    <div
                      key={tool.name}
                      className="rounded border border-[#e2e8f0] bg-[#f8fafc] p-3 space-y-2"
                    >
                      <div>
                        <div className="font-mono text-xs font-semibold text-[#0f172a]">
                          {tool.name}
                        </div>
                        <div className="mt-0.5 text-xs text-[#64748b]">
                          {tool.description}
                        </div>
                      </div>
                      <table className="w-full border-collapse text-left text-xs">
                        <thead>
                          <tr className="border-b border-[#e2e8f0] text-[#64748b]">
                            <th className="py-1 pr-2 font-medium">Param</th>
                            <th className="py-1 font-medium">Type / Notes</th>
                          </tr>
                        </thead>
                        <tbody>
                          {Object.entries(tool.params).map(([pName, pDesc]) => (
                            <tr
                              key={pName}
                              className="border-b border-[#e2e8f0] last:border-b-0"
                            >
                              <td className="py-1 pr-2 font-mono text-[#0f172a]">
                                {pName}
                              </td>
                              <td className="py-1 text-[#64748b]">{pDesc}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Center column (44%) */}
          <section className="w-[44%] min-w-0" aria-label="Trace viewer">
            <TraceViewer
              steps={caseDef.steps}
              pinnedStepIds={draft.evidenceStepIds}
              annotations={draft.annotations}
              onTogglePin={handleTogglePin}
              onSaveAnnotation={(stepId, val) =>
                void handleSaveAnnotation(stepId, val)
              }
              onLogStepOpen={(stepId) =>
                log(assessment.id, { type: 'step_open', stepId })
              }
              onLogSearch={(query) =>
                log(assessment.id, { type: 'search', query })
              }
              onLogFilter={(query) =>
                log(assessment.id, { type: 'filter', query })
              }
            />
          </section>

          {/* Right column (28%) */}
          <section className="w-[28%] min-w-0" aria-label="Diagnosis form">
            <DiagnosisForm
              draft={draft}
              errors={validationErrors}
              onChange={(updater) => {
                setDraft((prev) => updater(prev));
              }}
              onBlurSave={() => void persistDraft(draftRef.current)}
              onRemoveEvidence={handleTogglePin}
              onLogNoteEdit={() => log(assessment.id, { type: 'note_edit' })}
            />
          </section>
        </div>
      </div>

      <Modal
        open={confirmSubmitOpen}
        title="Submit your answer?"
        message="Submit your answer? You cannot change it afterwards."
        confirmLabel="Submit"
        cancelLabel="Cancel"
        confirmTone="primary"
        onConfirm={() => void finalizeSubmission(false)}
        onCancel={() => setConfirmSubmitOpen(false)}
      />
    </>
  );
}
