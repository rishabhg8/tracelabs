import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CASES } from '../data/cases';
import { generateId, generateToken } from '../lib/ids';
import { useApp } from '../state/AppContext';
import type { Assessment } from '../types';

export function Landing() {
  const navigate = useNavigate();
  const { saveAssessmentItem } = useApp();
  const [creatingDemo, setCreatingDemo] = useState(false);

  const handleCandidateDemo = async () => {
    if (creatingDemo) return;
    setCreatingDemo(true);
    try {
      const firstCase = CASES[0];
      const token = generateToken();
      const assessment: Assessment = {
        id: generateId(),
        token,
        candidateName: 'Demo Candidate',
        candidateEmail: 'demo@example.com',
        role: 'AI Engineer',
        caseId: firstCase.id,
        timeLimitMin: firstCase.estMinutes,
        createdAt: Date.now(),
        status: 'invited',
        events: [],
      };
      await saveAssessmentItem(assessment);
      navigate(`/take/${token}`);
    } finally {
      setCreatingDemo(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-screen max-w-[1200px] flex-col justify-between px-6 py-12">
      <div />
      <main className="mx-auto w-full max-w-xl rounded-lg border border-[#e2e8f0] bg-white p-8">
        <h1 className="text-3xl font-bold tracking-tight text-[#0f172a]">
          TraceLab
        </h1>
        <p className="mt-3 text-base text-[#64748b]">
          Test whether candidates can find and fix a broken AI agent
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => navigate('/employer')}
            className="cursor-pointer rounded-md border border-[#2563eb] bg-[#2563eb] px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
          >
            I&apos;m an employer
          </button>
          <button
            type="button"
            disabled={creatingDemo}
            onClick={() => void handleCandidateDemo()}
            className="cursor-pointer rounded-md border border-[#e2e8f0] bg-white px-5 py-2.5 text-sm font-medium text-[#0f172a] hover:bg-slate-50 disabled:opacity-60"
          >
            Try a candidate demo
          </button>
        </div>
      </main>
      <footer className="text-center text-xs text-[#64748b]">
        Demo mode. Data stays in your browser.
      </footer>
    </div>
  );
}
