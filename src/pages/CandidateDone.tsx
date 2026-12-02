import { Link, useParams } from 'react-router-dom';
import { useApp } from '../state/AppContext';

export function CandidateDone() {
  const { token } = useParams<{ token: string }>();
  const { assessments, loading } = useApp();

  if (loading) {
    return (
      <div className="mx-auto max-w-[1200px] px-6 py-12 text-sm text-[#64748b]">
        Loading...
      </div>
    );
  }

  const assessment = assessments.find((a) => a.token === token);
  if (!assessment) {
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

  return (
    <div className="mx-auto max-w-[1200px] px-6 py-16">
      <div className="mx-auto max-w-lg rounded-lg border border-[#e2e8f0] bg-white p-8 space-y-4">
        <h1 className="text-xl font-bold text-[#0f172a]">
          Submission received
        </h1>
        <p className="text-base text-[#0f172a]">
          Thank you, {assessment.candidateName}. Your answer has been submitted.
          The hiring team will contact you.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="text-sm font-medium text-[#2563eb] hover:underline"
          >
            Return to TraceLab
          </Link>
        </div>
      </div>
    </div>
  );
}
