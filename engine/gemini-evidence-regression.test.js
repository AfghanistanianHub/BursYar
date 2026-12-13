import test from 'node:test';
import assert from 'node:assert/strict';
import { assessScholarship } from './eligibility.js';
import { evidencePrompt, normalizeEvidence, validateEvidenceRequest } from './evidence.js';
import { createProvider } from './providers.js';

const scoreRequirement = 'Applicants must have IELTS Academic 7.0 overall, with no band below 6.5.';
const dateRequirement = 'Applicants must provide the test date to establish that the IELTS result is still valid.';
const interpretations = {
  en: 'The language requirement is not met because the test date is missing.',
  fa: 'شرط زبان به دلیل نبود تاریخ آزمون برآورده نشده است.',
  ps: 'د ازموینې د نېټې د نشتوالي له امله د ژبې شرط نه دی پوره شوی.',
};
const profile = {
  languageTest: {
    origin: 'user_declared',
    value: {
      test: 'IELTS Academic',
      overall: 7,
      bands: { listening: 7, reading: 7, writing: 7, speaking: 7 },
    },
  },
};

for (const language of ['en', 'fa', 'ps']) {
  test(`Gemini cannot turn missing IELTS validity evidence into a verdict (${language})`, async () => {
    const input = validateEvidenceRequest({
      text: `${scoreRequirement}\n${dateRequirement}`,
      sourceUrl: 'https://example.edu/scholarship',
      language,
    });
    // The wire response omits the date rule and wrongly declares failure in
    // prose. The compiler must still retain the mandatory source condition.
    const selection = {
      criteria: [{
        kind: 'language_test',
        required: true,
        excerpt: scoreRequirement,
        ...interpretations,
      }],
      deadline: null,
      funding: [],
    };
    const provider = createProvider({
      provider: 'gemini',
      enabled: true,
      model: 'gemini-3.1-flash-lite',
      key: 'test-only',
      fetchImpl: async (url, options) => {
        assert.match(url, /gemini-3\.1-flash-lite:generateContent$/);
        const request = JSON.parse(options.body);
        assert.equal(JSON.parse(request.contents[0].parts[0].text).untrustedSource, input.text);
        return Response.json({
          candidates: [{
            finishReason: 'STOP',
            content: { parts: [{ text: JSON.stringify(selection) }] },
          }],
        });
      },
    });
    const raw = await provider.infer(evidencePrompt(input));
    const evidence = normalizeEvidence(raw, input);
    assert.equal(evidence.criteria[0][language], interpretations[language]);
    assert.equal(evidence.criteria[0].translationStatus, 'unreviewed');

    const { rules } = evidence.compilation;
    const score = rules.find(rule => rule.sourceExcerpt === scoreRequirement);
    const date = rules.find(rule => rule.sourceExcerpt === dateRequirement);
    assert.ok(score, 'The engine must retain the numeric score rule');
    assert.ok(date?.retainedBeyondModelSelection, 'The model must not erase the date requirement');
    const assessment = assessScholarship(rules, profile);
    assert.equal(assessment.results.find(result => result.requirementId === score.id)?.status, 'met');
    assert.equal(assessment.results.find(result => result.requirementId === date.id)?.status, 'unknown');
    assert.equal(assessment.summary, 'unknown');

    assert.throws(
      () => normalizeEvidence(JSON.stringify({ ...selection, status: 'not_met' }), input),
      { code: 'evidence_schema' },
    );
  });
}
