import { useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { getCaseById } from '../data/cases';
import { flush, log, registerSessionStartTime } from '../lib/telemetry';
import { useApp } from '../state/AppContext';
import type { Assessment, Submission } from '../types';

const EMPTY_SUBMISSION: Submission = {
  category: '',
  whatFailed: '',
  evidenceStepIds: [],
  proposedFix: '',
  confidence: 3,
  notes: '',
  annotations: {},
};

export function CandidateBrief() {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const { assessments, loading, saveAssessmentItem } = useApp();

  const [agreed, setAgreed] = useState(false);
  const [starting, setStarting] = useState(false);

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-12 text-sm text-[#64748b]">
        Loading assessment...
      </div>
    );
  }

  const assessment = assessments.find((a) => a.token === token);
  const caseDef = assessment ? getCaseById(assessment.caseId) : undefined;

  if (!assessment || !caseDef) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-12">
        <div className="mx-auto max-w-lg rounded-lg border border-[#e2e8f0] bg-white p-6 space-y-3">
          <h1 className="text-lg font-semibold text-[#0f172a]">
            This link is not valid.
          </h1>
          <p className="text-sm text-[#64748b]">
            Please check the assessment link you received or return home.
          </p>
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

  const handleStart = async () => {
    if (!agreed || starting) return;
    setStarting(true);
    try {
      const startedAt = Date.now();
      const updated: Assessment = {
        ...assessment,
        status: 'in_progress',
        startedAt,
        draft: assessment.draft ?? { ...EMPTY_SUBMISSION },
      };
      await saveAssessmentItem(updated);
      registerSessionStartTime(updated.id, startedAt);
      log(updated.id, { type: 'session_start' });
      await flush(updated.id);
      navigate(`/take/${assessment.token}/work`);
    } finally {
      setStarting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-10">
      <div className="mx-auto max-w-2xl rounded-lg border border-[#e2e8f0] bg-white p-8 space-y-6">
        <header className="space-y-2 border-b border-[#e2e8f0] pb-4">
          <p className="text-sm font-medium text-[#64748b]">
            Hello, {assessment.candidateName}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold text-[#0f172a]">
              {caseDef.title}
            </h1>
            <Badge label={`Level ${caseDef.level}`} tone="blue" />
          </div>
          <p className="text-sm text-[#64748b]">
            Time limit: <strong className="text-[#0f172a]">{assessment.timeLimitMin} minutes</strong>
          </p>
        </header>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0f172a]">
            What you will do
          </h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#0f172a]">
            <li>Review the user bug report, system prompt, and tool definitions.</li>
            <li>Inspect the step-by-step agent trace and pin the key evidence steps.</li>
            <li>Identify the failure category, explain the root cause, and propose a fix.</li>
            <li>Submit your diagnosis before the countdown timer reaches zero.</li>
          </ul>
        </section>

        <section className="rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-4 space-y-2">
          <h2 className="text-sm font-semibold text-[#0f172a]">Notice</h2>
          <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#0f172a]">
            <li>
              <strong>What is recorded:</strong> the steps you open, your notes,
              your answers, timestamps.
            </li>
            <li>
              <strong>What is not recorded:</strong> no camera, no microphone, no
              screen capture.
            </li>
            <li>
              <strong>AI tools policy:</strong> &ldquo;You may use outside
              tools, including AI assistants. We score your reasoning and
              whether you verify claims against the trace.&rdquo;
            </li>
            <li>
              Results are decision support only, a person makes hiring
              decisions.
            </li>
          </ul>
        </section>

        {assessment.status === 'in_progress' ? (
          <div className="flex items-center justify-between pt-2">
            <span className="text-sm text-[#64748b]">
              Your assessment is already in progress.
            </span>
            <button
              type="button"
              onClick={() => navigate(`/take/${assessment.token}/work`)}
              className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
            >
              Resume
            </button>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm text-[#0f172a]">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
              />
              <span>I understand and agree</span>
            </label>
            <button
              type="button"
              disabled={!agreed || starting}
              onClick={() => void handleStart()}
              className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:border-[#e2e8f0] disabled:bg-slate-200 disabled:text-[#64748b]"
            >
              Start assessment
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
