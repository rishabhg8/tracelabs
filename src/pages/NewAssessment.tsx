import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { CASES } from '../data/cases';
import { generateId, generateToken } from '../lib/ids';
import { useApp } from '../state/AppContext';
import type { Assessment } from '../types';

const ROLES = [
  'AI Engineer',
  'Forward-Deployed Engineer',
  'Solutions Engineer',
  'AI Operations',
  'Support Automation Engineer',
];

export function NewAssessment() {
  const { saveAssessmentItem } = useApp();

  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [role, setRole] = useState(ROLES[0]);
  const [caseId, setCaseId] = useState(CASES[0].id);
  const [timeLimitMin, setTimeLimitMin] = useState(30);

  const [errors, setErrors] = useState<{
    candidateName?: string;
    candidateEmail?: string;
    timeLimitMin?: string;
  }>({});
  const [createdToken, setCreatedToken] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: {
      candidateName?: string;
      candidateEmail?: string;
      timeLimitMin?: string;
    } = {};

    const trimmedName = candidateName.trim();
    const trimmedEmail = candidateEmail.trim();

    if (!trimmedName) {
      nextErrors.candidateName = 'Candidate name is required.';
    }
    if (!trimmedEmail) {
      nextErrors.candidateEmail = 'Email is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.candidateEmail = 'Enter a valid email address.';
    }
    if (
      !Number.isFinite(timeLimitMin) ||
      timeLimitMin < 10 ||
      timeLimitMin > 90
    ) {
      nextErrors.timeLimitMin = 'Time limit must be between 10 and 90 minutes.';
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const token = generateToken();
    const assessment: Assessment = {
      id: generateId(),
      token,
      candidateName: trimmedName,
      candidateEmail: trimmedEmail,
      role,
      caseId,
      timeLimitMin,
      createdAt: Date.now(),
      status: 'invited',
      events: [],
    };
    await saveAssessmentItem(assessment);
    setCreatedToken(token);
  };

  const shareLink = createdToken
    ? `${window.location.origin}${window.location.pathname}#/take/${createdToken}`
    : '';

  const handleCopy = async () => {
    if (!shareLink) return;
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard may be unavailable
    }
  };

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-8">
      <div className="mb-6">
        <Link
          to="/employer"
          className="text-sm font-medium text-[#2563eb] hover:underline"
        >
          ← Back to dashboard
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-[#0f172a]">
          New Assessment
        </h1>
      </div>

      {createdToken ? (
        <div
          className="max-w-xl rounded-lg border border-green-200 bg-white p-6 space-y-4"
          data-testid="assessment-created-box"
        >
          <h2 className="text-lg font-semibold text-[#16a34a]">
            Assessment created
          </h2>
          <p className="text-sm text-[#0f172a]">
            Share this candidate link:
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              readOnly
              aria-label="Candidate link"
              value={shareLink}
              className="min-w-0 flex-1 rounded-md border border-[#e2e8f0] bg-[#f8fafc] px-3 py-2 font-mono text-xs text-[#0f172a]"
            />
            <button
              type="button"
              onClick={() => void handleCopy()}
              className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
          <div className="flex items-center gap-4 pt-2">
            <Link
              to="/employer"
              className="rounded-md border border-[#e2e8f0] bg-white px-4 py-2 text-sm font-medium text-[#0f172a] hover:bg-slate-50"
            >
              Back to dashboard
            </Link>
            <Link
              to={`/take/${createdToken}`}
              className="text-sm font-medium text-[#2563eb] hover:underline"
            >
              Open candidate brief
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="max-w-xl rounded-lg border border-[#e2e8f0] bg-white p-6 space-y-4"
        >
          <div className="space-y-1">
            <label
              htmlFor="new-name"
              className="block text-sm font-medium text-[#0f172a]"
            >
              Candidate name
            </label>
            <input
              id="new-name"
              type="text"
              required
              value={candidateName}
              onChange={(e) => setCandidateName(e.target.value)}
              className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
            />
            {errors.candidateName && (
              <p className="text-xs text-[#dc2626]" role="alert">
                {errors.candidateName}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-email"
              className="block text-sm font-medium text-[#0f172a]"
            >
              Candidate email
            </label>
            <input
              id="new-email"
              type="email"
              required
              value={candidateEmail}
              onChange={(e) => setCandidateEmail(e.target.value)}
              className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
            />
            {errors.candidateEmail && (
              <p className="text-xs text-[#dc2626]" role="alert">
                {errors.candidateEmail}
              </p>
            )}
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-role"
              className="block text-sm font-medium text-[#0f172a]"
            >
              Role
            </label>
            <select
              id="new-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
            >
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-case"
              className="block text-sm font-medium text-[#0f172a]"
            >
              Case
            </label>
            <select
              id="new-case"
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className="w-full rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
            >
              {CASES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} (Level {c.level}, {c.estMinutes} min)
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="new-timelimit"
              className="block text-sm font-medium text-[#0f172a]"
            >
              Time limit (minutes, 10–90)
            </label>
            <input
              id="new-timelimit"
              type="number"
              min={10}
              max={90}
              value={timeLimitMin}
              onChange={(e) => setTimeLimitMin(Number(e.target.value))}
              className="w-32 rounded-md border border-[#e2e8f0] bg-white px-3 py-2 text-sm text-[#0f172a]"
            />
            {errors.timeLimitMin && (
              <p className="text-xs text-[#dc2626]" role="alert">
                {errors.timeLimitMin}
              </p>
            )}
          </div>

          <div className="pt-2">
            <button
              type="submit"
              className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-5 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              Create assessment
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
