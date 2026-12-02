import type { CaseDef, ScoreResult, Submission, TelemetryEvent } from '../types';
import { countWords, groupMatched } from './text';
import { hasAiJudgeKey, runAiJudge } from './judge';

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

export function getLevel(total: number): ScoreResult['level'] {
  if (total >= 85) return 'Expert';
  if (total >= 65) return 'Strong';
  if (total >= 40) return 'Working';
  return 'Needs development';
}

export interface RuleBreakdown {
  result: ScoreResult;
  categoryPoints: number;
  explanationPoints: number;
  stepRefPoints: number;
}

export function computeRuleBreakdown(
  caseDef: CaseDef,
  submission: Submission,
  events: TelemetryEvent[],
  startedAt?: number,
  submittedAt?: number,
): RuleBreakdown {
  const { key } = caseDef;

  // 7.1 Root cause: 40 points
  let categoryPoints = 0;
  let categoryReason = 'an incorrect failure type';
  if (submission.category === key.primaryCategory) {
    categoryPoints = 10;
    categoryReason = 'the correct failure type';
  } else if (
    submission.category !== '' &&
    key.relatedCategories.includes(submission.category)
  ) {
    categoryPoints = 5;
    categoryReason = 'a related failure type';
  }

  const totalRootCauseGroups = key.rootCauseGroups.length;
  let matchedRootCauseGroups = 0;
  for (const group of key.rootCauseGroups) {
    if (groupMatched(submission.whatFailed, group)) {
      matchedRootCauseGroups += 1;
    }
  }
  const explanationPoints =
    totalRootCauseGroups > 0
      ? 30 * (matchedRootCauseGroups / totalRootCauseGroups)
      : 0;
  const rootCauseRaw = categoryPoints + explanationPoints;

  // 7.2 Evidence: 20 points
  const criticalSet = new Set(key.criticalStepIds);
  const redHerringSet = new Set(key.redHerringStepIds);
  const selectedUnique = Array.from(new Set(submission.evidenceStepIds));

  let criticalSelectedCount = 0;
  let redHerringSelectedCount = 0;
  let otherSelectedCount = 0;

  for (const stepId of selectedUnique) {
    if (criticalSet.has(stepId)) {
      criticalSelectedCount += 1;
    } else if (redHerringSet.has(stepId)) {
      redHerringSelectedCount += 1;
    } else {
      otherSelectedCount += 1;
    }
  }

  const recall = criticalSet.size > 0 ? criticalSelectedCount / criticalSet.size : 0;
  const penalty = 3 * redHerringSelectedCount + 1 * otherSelectedCount;
  const evidenceRaw = Math.max(0, 20 * recall - penalty);

  // 7.3 Investigation: 20 points (from telemetry)
  const openedStepIds = new Set(
    events
      .filter((e) => e.type === 'step_open' && typeof e.stepId === 'string')
      .map((e) => e.stepId as string),
  );
  let criticalOpenedCount = 0;
  for (const cId of criticalSet) {
    if (openedStepIds.has(cId)) {
      criticalOpenedCount += 1;
    }
  }
  const criticalOpenScore =
    criticalSet.size > 0 ? 10 * (criticalOpenedCount / criticalSet.size) : 0;
  const viewedPromptOrTools = events.some(
    (e) =>
      e.type === 'panel_view' && (e.panel === 'prompt' || e.panel === 'tools'),
  );
  const usedAnnotationsOrNotes = events.some(
    (e) => e.type === 'annotation' || e.type === 'note_edit',
  );
  const investigationRaw =
    criticalOpenScore +
    (viewedPromptOrTools ? 5 : 0) +
    (usedAnnotationsOrNotes ? 5 : 0);

  // 7.4 Communication: 20 points
  const combinedText = `${submission.whatFailed} ${submission.proposedFix}`;
  const words = countWords(combinedText);
  const clarityPoints = words >= 30 && words <= 200 ? 8 : 0;
  const stepRefPoints = /\bstep\s*\d+\b|\bs\d+\b/i.test(combinedText) ? 6 : 0;
  const fixMatched = key.fixGroups.some((group) =>
    groupMatched(submission.proposedFix, group),
  );
  const fixPoints = fixMatched ? 6 : 0;
  const communicationRaw = clarityPoints + stepRefPoints + fixPoints;

  const total = Math.round(
    rootCauseRaw + evidenceRaw + investigationRaw + communicationRaw,
  );
  const level = getLevel(total);

  // Flags
  const flags: string[] = [];
  if (redHerringSelectedCount > 0) {
    flags.push('Picked a red-herring step as evidence');
  }
  if (!viewedPromptOrTools) {
    flags.push('Never viewed the system prompt or tools');
  }
  const durationMs =
    typeof startedAt === 'number' && typeof submittedAt === 'number'
      ? submittedAt - startedAt
      : events.length > 0
        ? Math.max(...events.map((e) => e.t))
        : 0;
  if (
    (typeof startedAt === 'number' &&
      typeof submittedAt === 'number' &&
      durationMs < 3 * 60 * 1000) ||
    (typeof startedAt !== 'number' &&
      events.length > 0 &&
      durationMs < 3 * 60 * 1000)
  ) {
    flags.push('Submitted in under 3 minutes');
  }
  if (criticalOpenedCount < criticalSet.size) {
    flags.push('Did not open all critical steps');
  }
  if (submission.confidence === 5 && total < 40) {
    flags.push('Confidence 5 with a score under 40');
  }

  // Reasons (one plain sentence per dimension)
  const rootCauseSentence = `Root cause: matched ${matchedRootCauseGroups} of ${totalRootCauseGroups} key ideas and ${categoryReason}.`;
  const evidenceSentence = `Evidence: pinned ${criticalSelectedCount} of ${criticalSet.size} critical steps${
    redHerringSelectedCount > 0
      ? ` with ${redHerringSelectedCount} red-herring penalty`
      : otherSelectedCount > 0
        ? ` with ${otherSelectedCount} extra step penalty`
        : ''
  }.`;
  const investigationSentence = `Investigation: opened ${criticalOpenedCount} of ${criticalSet.size} critical steps, ${
    viewedPromptOrTools ? 'checked' : 'did not check'
  } prompt/tools, and ${
    usedAnnotationsOrNotes ? 'recorded' : 'did not record'
  } notes or annotations.`;
  const communicationSentence = `Communication: ${words} words (${
    clarityPoints > 0 ? 'in 30–200 range' : 'outside 30–200 range'
  }), ${stepRefPoints > 0 ? 'cited' : 'did not cite'} step numbers, and ${
    fixPoints > 0 ? 'included' : 'missed'
  } an actionable fix.`;

  return {
    result: {
      total,
      level,
      dims: {
        rootCause: round1(rootCauseRaw),
        evidence: round1(evidenceRaw),
        investigation: round1(investigationRaw),
        communication: round1(communicationRaw),
      },
      reasons: [
        rootCauseSentence,
        evidenceSentence,
        investigationSentence,
        communicationSentence,
      ],
      flags,
      method: 'rules',
    },
    categoryPoints,
    explanationPoints,
    stepRefPoints,
  };
}

export function scoreRuleBased(
  caseDef: CaseDef,
  submission: Submission,
  events: TelemetryEvent[],
  startedAt?: number,
  submittedAt?: number,
): ScoreResult {
  return computeRuleBreakdown(caseDef, submission, events, startedAt, submittedAt)
    .result;
}

export async function scoreSubmission(
  caseDef: CaseDef,
  submission: Submission,
  events: TelemetryEvent[],
  options?: {
    useAiJudge?: boolean;
    startedAt?: number;
    submittedAt?: number;
  },
): Promise<ScoreResult> {
  const breakdown = computeRuleBreakdown(
    caseDef,
    submission,
    events,
    options?.startedAt,
    options?.submittedAt,
  );
  const base = breakdown.result;

  if (!options?.useAiJudge || !hasAiJudgeKey()) {
    return base;
  }

  const aiOutput = await runAiJudge(caseDef, submission);
  if (!aiOutput) {
    return {
      ...base,
      reasons: [
        ...base.reasons,
        'AI judge unavailable; fell back to rule-based scoring.',
      ],
    };
  }

  const rootCauseRaw = breakdown.categoryPoints + aiOutput.explanation;
  const communicationRaw =
    aiOutput.clarity + aiOutput.fix + breakdown.stepRefPoints;
  const total = Math.round(
    rootCauseRaw +
      base.dims.evidence +
      base.dims.investigation +
      communicationRaw,
  );
  const level = getLevel(total);

  // Re-evaluate confidence flag with updated total
  const flags = base.flags.filter(
    (f) => f !== 'Confidence 5 with a score under 40',
  );
  if (submission.confidence === 5 && total < 40) {
    flags.push('Confidence 5 with a score under 40');
  }

  return {
    total,
    level,
    dims: {
      rootCause: round1(rootCauseRaw),
      evidence: base.dims.evidence,
      investigation: base.dims.investigation,
      communication: round1(communicationRaw),
    },
    reasons: [...base.reasons, `AI judge: ${aiOutput.reason}`],
    flags,
    method: 'rules+ai',
  };
}
