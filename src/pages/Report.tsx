import { Link, useParams } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { ScoreBar } from '../components/ScoreBar';
import { formatMmSs } from '../components/Timer';
import { getCaseById } from '../data/cases';
import { useApp } from '../state/AppContext';
import { CATEGORY_LABELS, type CaseDef, type TelemetryEvent } from '../types';
import { getLevelBadgeTone } from './EmployerDashboard';

function describeEvent(ev: TelemetryEvent, caseDef: CaseDef): string {
  switch (ev.type) {
    case 'session_start':
      return 'Started session';
    case 'step_open': {
      const step = caseDef.steps.find((s) => s.id === ev.stepId);
      const kind = step
        ? step.type.replace('_', ' ')
        : 'step';
      return `Opened step ${ev.stepId ?? ''} (${kind})`.trim();
    }
    case 'panel_view': {
      const label =
        ev.panel === 'prompt'
          ? 'System prompt'
          : ev.panel === 'tools'
            ? 'Tools'
            : ev.panel === 'bug'
              ? 'Bug report'
              : 'Notes';
      return `Viewed ${label} tab`;
    }
    case 'annotation':
      return `Annotated step ${ev.stepId ?? ''}`.trim();
    case 'search':
      return `Searched trace: "${ev.query ?? ''}"`;
    case 'filter':
      return `Filtered trace: ${ev.query ?? 'all'}`;
    case 'note_edit':
      return 'Edited scratch notes';
    case 'submit':
      return 'Submitted assessment';
    case 'timeout':
      return 'Timer expired (auto-submit)';
  }
}

export function Report() {
  const { id } = useParams<{ id: string }>();
  const { assessments, loading } = useApp();

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-8 text-sm text-[#64748b]">
        Loading report...
      </div>
    );
  }

  const assessment = assessments.find((a) => a.id === id);
  if (!assessment) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-8 space-y-4">
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-6">
          <h1 className="text-lg font-semibold text-[#0f172a]">
            Assessment not found
          </h1>
          <p className="mt-1 text-sm text-[#64748b]">
            No assessment matches this ID.
          </p>
          <Link
            to="/employer"
            className="mt-4 inline-block text-sm font-medium text-[#2563eb] hover:underline"
          >
            ← Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const caseDef = getCaseById(assessment.caseId);
  if (
    assessment.status !== 'submitted' ||
    !assessment.submission ||
    !assessment.result ||
    !caseDef
  ) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-8 space-y-4">
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-6">
          <h1 className="text-lg font-semibold text-[#0f172a]">
            Report not ready
          </h1>
          <p className="mt-1 text-sm text-[#64748b]">
            This assessment has not been submitted yet.
          </p>
          <Link
            to="/employer"
            className="mt-4 inline-block text-sm font-medium text-[#2563eb] hover:underline"
          >
            ← Back to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const { submission, result, events } = assessment;
  const timeTakenSec =
    assessment.startedAt && assessment.submittedAt
      ? Math.max(
          0,
          Math.round((assessment.submittedAt - assessment.startedAt) / 1000),
        )
      : 0;

  const pickedSet = new Set(submission.evidenceStepIds ?? []);
  const openedSet = new Set(
    events
      .filter((e) => e.type === 'step_open' && typeof e.stepId === 'string')
      .map((e) => e.stepId as string),
  );
  const criticalSet = new Set(caseDef.key.criticalStepIds);
  const redHerringSet = new Set(caseDef.key.redHerringStepIds);
  const sortedEvents = [...events].sort((a, b) => a.t - b.t);

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-8 space-y-6">
      <div>
        <Link
          to="/employer"
          className="text-sm font-medium text-[#2563eb] hover:underline"
        >
          ← Back to dashboard
        </Link>
      </div>

      {/* 1. Header */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-[#0f172a]">
              {assessment.candidateName}
            </h1>
            <p className="mt-1 text-sm text-[#64748b]">
              {assessment.role} · {caseDef.title} (Level {caseDef.level})
            </p>
          </div>
          <div className="text-right text-sm text-[#64748b]">
            <div>
              Submitted:{' '}
              {assessment.submittedAt
                ? new Date(assessment.submittedAt).toLocaleString()
                : '—'}
            </div>
            <div className="mt-0.5 font-mono text-[#0f172a]">
              Time taken: {formatMmSs(timeTakenSec)}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Score & 3. Dimension bars */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-6 flex flex-col justify-center">
          <div className="text-xs font-medium uppercase tracking-wide text-[#64748b]">
            Score
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-4xl font-bold text-[#0f172a]">
              {result.total}
            </span>
            <span className="text-base text-[#64748b]">/ 100</span>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge
              label={result.level}
              tone={getLevelBadgeTone(result.level)}
            />
            <span className="text-xs text-[#64748b]">
              Method: {result.method === 'rules+ai' ? 'rules plus AI judge' : 'rules'}
            </span>
          </div>
        </div>

        <div className="md:col-span-2 rounded-lg border border-[#e2e8f0] bg-white p-6 space-y-3">
          <h2 className="text-base font-semibold text-[#0f172a]">
            Dimension Breakdown
          </h2>
          <ScoreBar label="Root cause" value={result.dims.rootCause} max={40} />
          <ScoreBar label="Evidence" value={result.dims.evidence} max={20} />
          <ScoreBar
            label="Investigation"
            value={result.dims.investigation}
            max={20}
          />
          <ScoreBar
            label="Communication"
            value={result.dims.communication}
            max={20}
          />
        </div>
      </section>

      {/* 4. Flags & Why this score */}
      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0f172a]">Flags</h2>
          {result.flags.length === 0 ? (
            <p className="mt-2 text-sm text-[#64748b]">None</p>
          ) : (
            <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-[#dc2626]">
              {result.flags.map((flag, i) => (
                <li key={i}>{flag}</li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-lg border border-[#e2e8f0] bg-white p-6">
          <h2 className="text-base font-semibold text-[#0f172a]">
            Why this score
          </h2>
          <ul className="mt-2 list-disc pl-5 space-y-1 text-sm text-[#0f172a]">
            {result.reasons.map((reason, i) => (
              <li key={i}>{reason}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* 5. Answer vs. key */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <h2 className="mb-4 text-base font-semibold text-[#0f172a]">
          Answer vs. key
        </h2>
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-3 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-sm font-semibold text-[#0f172a]">
              Candidate answer
            </h3>
            <div>
              <div className="text-xs font-medium text-[#64748b]">Category</div>
              <div className="text-sm text-[#0f172a]">
                {submission.category
                  ? CATEGORY_LABELS[submission.category]
                  : 'None selected'}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-[#64748b]">
                What failed and why
              </div>
              <p className="whitespace-pre-wrap text-sm text-[#0f172a]">
                {submission.whatFailed || '—'}
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-[#64748b]">
                Proposed fix
              </div>
              <p className="whitespace-pre-wrap text-sm text-[#0f172a]">
                {submission.proposedFix || '—'}
              </p>
            </div>
            <div>
              <div className="text-xs font-medium text-[#64748b]">
                Confidence
              </div>
              <div className="text-sm text-[#0f172a]">
                {submission.confidence} / 5
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-md border border-[#e2e8f0] bg-[#f8fafc] p-4">
            <h3 className="text-sm font-semibold text-[#0f172a]">Answer key</h3>
            <div>
              <div className="text-xs font-medium text-[#64748b]">
                Correct category
              </div>
              <div className="text-sm font-medium text-[#16a34a]">
                {CATEGORY_LABELS[caseDef.key.primaryCategory]}
              </div>
            </div>
            <div>
              <div className="text-xs font-medium text-[#64748b]">
                Model answer
              </div>
              <p className="whitespace-pre-wrap text-sm text-[#0f172a]">
                {caseDef.key.modelAnswer}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Evidence check */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <h2 className="mb-3 text-base font-semibold text-[#0f172a]">
          Evidence check
        </h2>
        <div className="divide-y divide-[#e2e8f0] rounded-md border border-[#e2e8f0]">
          {caseDef.steps.map((step) => {
            const isCritical = criticalSet.has(step.id);
            const isRedHerring = redHerringSet.has(step.id);
            const isPicked = pickedSet.has(step.id);
            const isOpened = openedSet.has(step.id);

            return (
              <div
                key={step.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-sm"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#64748b]">
                    {step.id}
                  </span>
                  <span className="text-[#0f172a]">{step.label}</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {isCritical && <Badge label="Critical" tone="green" />}
                  {isRedHerring && <Badge label="Red herring" tone="red" />}
                  {isPicked && (
                    <Badge label="Picked by candidate" tone="blue" />
                  )}
                  {isOpened && (
                    <Badge label="Opened by candidate" tone="gray" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 7. Investigation replay */}
      <section className="rounded-lg border border-[#e2e8f0] bg-white p-6">
        <h2 className="mb-3 text-base font-semibold text-[#0f172a]">
          Investigation replay
        </h2>
        {sortedEvents.length === 0 ? (
          <p className="text-sm text-[#64748b]">No telemetry events recorded.</p>
        ) : (
          <div className="overflow-x-auto rounded-md border border-[#e2e8f0]">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-xs font-semibold uppercase tracking-wide text-[#64748b]">
                  <th className="w-28 px-4 py-2">Time</th>
                  <th className="px-4 py-2">Event</th>
                </tr>
              </thead>
              <tbody>
                {sortedEvents.map((ev, idx) => (
                  <tr
                    key={`${ev.t}-${ev.type}-${idx}`}
                    className="border-b border-[#e2e8f0] last:border-b-0"
                  >
                    <td className="px-4 py-2 font-mono text-xs text-[#64748b]">
                      {formatMmSs(Math.floor(ev.t / 1000))}
                    </td>
                    <td className="px-4 py-2 text-[#0f172a]">
                      {describeEvent(ev, caseDef)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 8. Footer */}
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-[#e2e8f0] pt-4 text-xs text-[#64748b]">
        <span>
          Decision support only. A person must make the final hiring decision.
        </span>
        <Link
          to="/employer"
          className="text-sm font-medium text-[#2563eb] hover:underline"
        >
          ← Back to dashboard
        </Link>
      </footer>
    </div>
  );
}
