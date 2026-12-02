import test from 'node:test';
import assert from 'node:assert/strict';
import { getCaseById } from '../data/cases';
import { buildDemoAssessments } from '../data/demo';
import { scoreRuleBased, scoreSubmission } from './scoring';
import { groupMatched, normalize } from './text';

test('normalize and groupMatched handle punctuation and substrings', () => {
  assert.equal(normalize('400 INVALID_AMOUNT!'), '400 invalid_amount');
  assert.equal(
    groupMatched('Returned 400 INVALID_AMOUNT error', ['invalid_amount']),
    true,
  );
  assert.equal(groupMatched('Timeout occurred', ['invalid_amount']), false);
});

test('demo candidates produce expected score ranges and flags', async () => {
  const assessments = await buildDemoAssessments();
  assert.equal(assessments.length, 3);

  const ava = assessments.find((a) => a.candidateName === 'Ava Menon');
  const rohan = assessments.find((a) => a.candidateName === 'Rohan Das');
  const sam = assessments.find((a) => a.candidateName === 'Sam Lee');

  assert.ok(ava?.result);
  assert.ok(rohan?.result);
  assert.ok(sam?.result);

  assert.ok(ava.result.total >= 95 && ava.result.total <= 100);
  assert.equal(ava.result.level, 'Expert');
  assert.equal(ava.result.flags.length, 0);

  assert.ok(rohan.result.total >= 25 && rohan.result.total <= 40);
  assert.equal(rohan.result.level, 'Needs development');

  assert.ok(sam.result.total >= 0 && sam.result.total <= 10);
  assert.equal(sam.result.level, 'Needs development');
  assert.ok(sam.result.flags.includes('Picked a red-herring step as evidence'));
  assert.ok(
    sam.result.flags.includes('Never viewed the system prompt or tools'),
  );
  assert.ok(sam.result.flags.includes('Submitted in under 3 minutes'));
  assert.ok(sam.result.flags.includes('Confidence 5 with a score under 40'));
});

test('no pinned steps scores 0 on evidence even with correct category and explanation', () => {
  const caseDef = getCaseById('case-silent-refund');
  assert.ok(caseDef);

  const res = scoreRuleBased(
    caseDef,
    {
      category: 'silent_failure',
      whatFailed:
        'The agent ignored the 400 INVALID_AMOUNT error and sent dollars instead of cents.',
      evidenceStepIds: [],
      proposedFix: 'Never claim success on error and use cents in example.',
      confidence: 4,
      notes: '',
      annotations: {},
    },
    [{ t: 0, type: 'session_start' }],
    1000,
    5 * 60 * 1000,
  );

  assert.equal(res.dims.evidence, 0);
  assert.equal(res.dims.rootCause, 40);
});

test('selecting a red-herring step lowers evidence score by 3 and adds flag', () => {
  const caseDef = getCaseById('case-silent-refund');
  assert.ok(caseDef);

  const withoutRedHerring = scoreRuleBased(
    caseDef,
    {
      category: 'silent_failure',
      whatFailed: 'Ignored 400 error and cents mismatch.',
      evidenceStepIds: ['s6', 's7'],
      proposedFix: 'Check status and fix example.',
      confidence: 3,
      notes: '',
      annotations: {},
    },
    [],
  );

  const withRedHerring = scoreRuleBased(
    caseDef,
    {
      category: 'silent_failure',
      whatFailed: 'Ignored 400 error and cents mismatch.',
      evidenceStepIds: ['s6', 's7', 's4'],
      proposedFix: 'Check status and fix example.',
      confidence: 3,
      notes: '',
      annotations: {},
    },
    [],
  );

  assert.equal(
    Math.round((withoutRedHerring.dims.evidence - withRedHerring.dims.evidence) * 10) /
      10,
    3,
  );
  assert.ok(
    withRedHerring.flags.includes('Picked a red-herring step as evidence'),
  );
});

test('scoreSubmission never throws when AI judge is off or key is missing', async () => {
  const caseDef = getCaseById('case-unwarned-fare');
  assert.ok(caseDef);

  const res = await scoreSubmission(
    caseDef,
    {
      category: 'conflicting_instructions',
      whatFailed: 'Two instructions conflict between brevity and disclosure.',
      evidenceStepIds: ['s4', 's6', 's8'],
      proposedFix: 'Clarify disclosure takes priority before booking.',
      confidence: 4,
      notes: '',
      annotations: {},
    },
    [{ t: 0, type: 'session_start' }],
    { useAiJudge: true, startedAt: 0, submittedAt: 240000 },
  );

  assert.equal(res.method, 'rules');
  assert.ok(res.total > 0);
});
