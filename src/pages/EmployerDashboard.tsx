import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { getCaseById } from '../data/cases';
import { hasAiJudgeKey } from '../lib/judge';
import { useApp } from '../state/AppContext';
import type { Assessment, ScoreResult } from '../types';

export function getLevelBadgeTone(
  level: ScoreResult['level'],
): 'red' | 'amber' | 'blue' | 'green' {
  switch (level) {
    case 'Needs development':
      return 'red';
    case 'Working':
      return 'amber';
    case 'Strong':
      return 'blue';
    case 'Expert':
      return 'green';
  }
}

function getStatusBadge(status: Assessment['status']): {
  label: string;
  tone: 'gray' | 'amber' | 'green';
} {
  switch (status) {
    case 'invited':
      return { label: 'Invited', tone: 'gray' };
    case 'in_progress':
      return { label: 'In progress', tone: 'amber' };
    case 'submitted':
      return { label: 'Submitted', tone: 'green' };
  }
}

function formatDateTime(ts?: number): string {
  if (!ts) return '—';
  return new Date(ts).toLocaleString();
}

export function EmployerDashboard() {
  const navigate = useNavigate();
  const {
    assessments,
    settings,
    loading,
    loadDemoData,
    resetAllData,
    updateSettings,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const aiJudgeAvailable = hasAiJudgeKey();

  const stats = useMemo(() => {
    const total = assessments.length;
    const submitted = assessments.filter((a) => a.status === 'submitted');
    const scored = submitted.filter((a) => typeof a.result?.total === 'number');
    const avg =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, a) => sum + (a.result?.total ?? 0), 0) /
              scored.length,
          )
        : null;
    return {
      total,
      submittedCount: submitted.length,
      averageScore: avg,
    };
  }, [assessments]);

  const rows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...assessments]
      .sort((a, b) => b.createdAt - a.createdAt)
      .filter((a) =>
        q ? a.candidateName.toLowerCase().includes(q) : true,
      );
  }, [assessments, searchQuery]);

  const handleLoadDemo = async () => {
    setBusy(true);
    try {
      await loadDemoData();
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    setBusy(true);
    try {
      await resetAllData();
      setResetOpen(false);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyLink = async (a: Assessment) => {
    const url = `${window.location.origin}${window.location.pathname}#/take/${a.token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(a.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Fallback if clipboard blocked
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-8">
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/"
            className="text-xs font-medium text-[#2563eb] hover:underline"
          >
            TraceLab
          </Link>
          <h1 className="mt-1 text-2xl font-bold text-[#0f172a]">
            Employer Dashboard
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/employer/new')}
            className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            New assessment
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLoadDemo()}
            className="cursor-pointer rounded-md border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-medium text-[#0f172a] hover:bg-slate-50 disabled:opacity-60"
          >
            Load demo data
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setResetOpen(true)}
            className="cursor-pointer rounded-md border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-medium text-[#dc2626] hover:bg-red-50 disabled:opacity-60"
          >
            Reset all data
          </button>
        </div>
      </header>

      {/* Top stat boxes */}
      <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[#64748b]">
            Total
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0f172a]">
            {stats.total}
          </div>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[#64748b]">
            Submitted
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0f172a]">
            {stats.submittedCount}
          </div>
        </div>
        <div className="rounded-lg border border-[#e2e8f0] bg-white p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-[#64748b]">
            Average score
          </div>
          <div className="mt-1 text-2xl font-bold text-[#0f172a]">
            {stats.averageScore === null ? '—' : `${stats.averageScore} / 100`}
          </div>
        </div>
      </section>

      {/* Search & Settings */}
      <section className="mb-4 flex flex-wrap items-center justify-between gap-4">
        <div className="w-full max-w-xs">
          <label htmlFor="candidate-search" className="sr-only">
            Search by candidate name
          </label>
          <input
            id="candidate-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by candidate name..."
            className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a] placeholder:text-[#64748b]"
          />
        </div>

        {aiJudgeAvailable && (
          <div className="flex items-center gap-2 rounded-lg border border-[#e2e8f0] bg-white px-3 py-2">
            <input
              id="use-ai-judge"
              type="checkbox"
              checked={settings.useAiJudge}
              onChange={(e) =>
                void updateSettings({ useAiJudge: e.target.checked })
              }
            />
            <label
              htmlFor="use-ai-judge"
              className="cursor-pointer text-sm font-medium text-[#0f172a]"
            >
              Use AI judge
            </label>
          </div>
        )}
      </section>

      {/* Assessments Table */}
      <section className="overflow-x-auto rounded-lg border border-[#e2e8f0] bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-[#64748b]">
            Loading assessments...
          </div>
        ) : assessments.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748b]">
            No assessments yet. Create one or load demo data.
          </div>
        ) : rows.length === 0 ? (
          <div className="p-8 text-center text-sm text-[#64748b]">
            No matching candidates.
          </div>
        ) : (
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-[#e2e8f0] bg-[#f8fafc] text-xs font-semibold uppercase tracking-wide text-[#64748b]">
                <th className="px-4 py-3">Candidate</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Case</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Score</th>
                <th className="px-4 py-3">Level</th>
                <th className="px-4 py-3">Submitted at</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((a) => {
                const caseDef = getCaseById(a.caseId);
                const statusInfo = getStatusBadge(a.status);
                return (
                  <tr
                    key={a.id}
                    className="border-b border-[#e2e8f0] last:border-b-0 hover:bg-slate-50"
                  >
                    <td className="px-4 py-3 font-medium text-[#0f172a]">
                      {a.candidateName}
                    </td>
                    <td className="px-4 py-3 text-[#64748b]">{a.role}</td>
                    <td className="px-4 py-3 text-[#0f172a]">
                      {caseDef ? caseDef.title : a.caseId}
                    </td>
                    <td className="px-4 py-3">
                      <Badge label={statusInfo.label} tone={statusInfo.tone} />
                    </td>
                    <td className="px-4 py-3 font-mono text-[#0f172a]">
                      {a.result ? `${a.result.total}` : '—'}
                    </td>
                    <td className="px-4 py-3">
                      {a.result ? (
                        <Badge
                          label={a.result.level}
                          tone={getLevelBadgeTone(a.result.level)}
                        />
                      ) : (
                        <span className="text-[#64748b]">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#64748b]">
                      {formatDateTime(a.submittedAt)}
                    </td>
                    <td className="px-4 py-3">
                      {a.status === 'submitted' ? (
                        <Link
                          to={`/employer/report/${a.id}`}
                          className="font-medium text-[#2563eb] hover:underline"
                        >
                          View report
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleCopyLink(a)}
                          className="cursor-pointer rounded border border-[#e2e8f0] bg-white px-2.5 py-1 text-xs font-medium text-[#0f172a] hover:bg-slate-50"
                        >
                          {copiedId === a.id ? 'Copied' : 'Copy link'}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <Modal
        open={resetOpen}
        title="Reset all data?"
        message="This will remove all assessments and settings from browser storage. You cannot undo this."
        confirmLabel="Reset all data"
        cancelLabel="Cancel"
        confirmTone="danger"
        onConfirm={() => void handleConfirmReset()}
        onCancel={() => setResetOpen(false)}
      />
    </div>
  );
}
