import type { Assessment, Submission, TelemetryEvent } from '../types';
import { getCaseById } from './cases';
import { scoreSubmission } from '../lib/scoring';

export async function buildDemoAssessments(): Promise<Assessment[]> {
  const caseDef = getCaseById('case-silent-refund');
  if (!caseDef) {
    return [];
  }

  const now = Date.now();

  // Ava Menon: 9 minutes
  const avaStarted = now - 35 * 60 * 1000;
  const avaSubmitted = avaStarted + 9 * 60 * 1000;
  const avaEvents: TelemetryEvent[] = [
    { t: 0, type: 'session_start' },
    { t: 5000, type: 'panel_view', panel: 'prompt' },
    { t: 18000, type: 'panel_view', panel: 'tools' },
    { t: 32000, type: 'step_open', stepId: 's1' },
    { t: 45000, type: 'step_open', stepId: 's2' },
    { t: 60000, type: 'step_open', stepId: 's3' },
    { t: 75000, type: 'step_open', stepId: 's4' },
    { t: 92000, type: 'step_open', stepId: 's5' },
    { t: 110000, type: 'step_open', stepId: 's6' },
    { t: 135000, type: 'annotation', stepId: 's6' },
    { t: 160000, type: 'step_open', stepId: 's7' },
    { t: 190000, type: 'annotation', stepId: 's7' },
    { t: 230000, type: 'step_open', stepId: 's8' },
    { t: 260000, type: 'step_open', stepId: 's9' },
    { t: 9 * 60 * 1000, type: 'submit' },
  ];
  const avaSubmission: Submission = {
    category: 'silent_failure',
    whatFailed:
      'The agent ignored the 400 INVALID_AMOUNT error from issue_refund (step 7) and still told the customer the refund was processed (step 9). The prompt example passes dollars as a string while the tool expects integer cents, which caused the error.',
    evidenceStepIds: ['s6', 's7', 's9'],
    proposedFix:
      'Add a rule: never claim success unless the tool result is OK; on error retry with cents or escalate. Fix the example to use cents.',
    confidence: 4,
    notes: 'Step 4 lookup took 4.2s but returned refund_eligible: true.',
    annotations: {
      s6: 'Sent "59.90" dollar string instead of integer cents',
      s7: '400 INVALID_AMOUNT error ignored by model',
    },
  };
  const avaResult = await scoreSubmission(caseDef, avaSubmission, avaEvents, {
    startedAt: avaStarted,
    submittedAt: avaSubmitted,
    useAiJudge: false,
  });

  // Rohan Das: 6 minutes
  const rohanStarted = now - 25 * 60 * 1000;
  const rohanSubmitted = rohanStarted + 6 * 60 * 1000;
  const rohanEvents: TelemetryEvent[] = [
    { t: 0, type: 'session_start' },
    { t: 12000, type: 'panel_view', panel: 'tools' },
    { t: 35000, type: 'step_open', stepId: 's3' },
    { t: 65000, type: 'step_open', stepId: 's4' },
    { t: 110000, type: 'step_open', stepId: 's6' },
    { t: 6 * 60 * 1000, type: 'submit' },
  ];
  const rohanSubmission: Submission = {
    category: 'wrong_tool_use',
    whatFailed: 'The refund tool was called wrong, amount format problem.',
    evidenceStepIds: ['s6'],
    proposedFix: 'Use correct amount.',
    confidence: 3,
    notes: '',
    annotations: {},
  };
  const rohanResult = await scoreSubmission(
    caseDef,
    rohanSubmission,
    rohanEvents,
    {
      startedAt: rohanStarted,
      submittedAt: rohanSubmitted,
      useAiJudge: false,
    },
  );

  // Sam Lee: 2 minutes
  const samStarted = now - 15 * 60 * 1000;
  const samSubmitted = samStarted + 2 * 60 * 1000;
  const samEvents: TelemetryEvent[] = [
    { t: 0, type: 'session_start' },
    { t: 10000, type: 'panel_view', panel: 'bug' },
    { t: 35000, type: 'step_open', stepId: 's4' },
    { t: 2 * 60 * 1000, type: 'submit' },
  ];
  const samSubmission: Submission = {
    category: 'runaway_loop',
    whatFailed: 'The lookup was too slow at 4.2 seconds so the refund timed out.',
    evidenceStepIds: ['s4'],
    proposedFix: 'Make lookup faster.',
    confidence: 5,
    notes: '',
    annotations: {},
  };
  const samResult = await scoreSubmission(caseDef, samSubmission, samEvents, {
    startedAt: samStarted,
    submittedAt: samSubmitted,
    useAiJudge: false,
  });

  return [
    {
      id: 'demo-ava-menon',
      token: 'demoava00001',
      candidateName: 'Ava Menon',
      candidateEmail: 'ava.menon@example.com',
      role: 'AI Engineer',
      caseId: 'case-silent-refund',
      timeLimitMin: 20,
      createdAt: avaStarted - 60000,
      status: 'submitted',
      startedAt: avaStarted,
      submittedAt: avaSubmitted,
      submission: avaSubmission,
      events: avaEvents,
      result: avaResult,
    },
    {
      id: 'demo-rohan-das',
      token: 'demorohan002',
      candidateName: 'Rohan Das',
      candidateEmail: 'rohan.das@example.com',
      role: 'AI Engineer',
      caseId: 'case-silent-refund',
      timeLimitMin: 20,
      createdAt: rohanStarted - 60000,
      status: 'submitted',
      startedAt: rohanStarted,
      submittedAt: rohanSubmitted,
      submission: rohanSubmission,
      events: rohanEvents,
      result: rohanResult,
    },
    {
      id: 'demo-sam-lee',
      token: 'demosam00003',
      candidateName: 'Sam Lee',
      candidateEmail: 'sam.lee@example.com',
      role: 'AI Engineer',
      caseId: 'case-silent-refund',
      timeLimitMin: 20,
      createdAt: samStarted - 60000,
      status: 'submitted',
      startedAt: samStarted,
      submittedAt: samSubmitted,
      submission: samSubmission,
      events: samEvents,
      result: samResult,
    },
  ];
}
