import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {analysisFailureCopy, classifyAnalysisFailure} from '../src/analysis-errors.js';

const json = (status, body) => new Response(JSON.stringify(body), {status, headers: {'content-type': 'application/json; charset=utf-8'}});
const html = status => new Response('<!doctype html><title>Loading</title>', {status, headers: {'content-type': 'text/html'}});

test('an expired Vercel sign-in is named, whether it redirects or answers with its login page', async () => {
 assert.deepEqual(await classifyAnalysisFailure({type: 'opaqueredirect', status: 0, headers: new Headers()}), {kind: 'protection', reference: 'protection'});
 assert.deepEqual(await classifyAnalysisFailure(html(401)), {kind: 'protection', reference: '401'});
 assert.deepEqual(await classifyAnalysisFailure(html(403)), {kind: 'protection', reference: '403'});
});

test('a host page while the server wakes up is not reported as a refusal', async () => {
 assert.deepEqual(await classifyAnalysisFailure(html(200)), {kind: 'waking', reference: '200'});
 assert.deepEqual(await classifyAnalysisFailure(html(502)), {kind: 'waking', reference: '502'});
 assert.deepEqual(await classifyAnalysisFailure(html(503)), {kind: 'waking', reference: '503'});
});

test('server refusals are told apart: not enrolled, refused, invalid text, too large, provider failure', async () => {
 assert.equal((await classifyAnalysisFailure(json(403, {error: 'Sign in with an approved account', code: 'account_not_enrolled'}))).kind, 'notEnrolled');
 assert.equal((await classifyAnalysisFailure(json(403, {error: 'Analysis unavailable for this request'}))).kind, 'refused');
 assert.equal((await classifyAnalysisFailure(json(403, {error: 'Origin denied'}))).kind, 'refused');
 assert.equal((await classifyAnalysisFailure(json(400, {error: 'Invalid analysis request'}))).kind, 'invalid');
 assert.equal((await classifyAnalysisFailure(json(413, {error: 'Too large'}))).kind, 'tooLarge');
 assert.equal((await classifyAnalysisFailure(json(502, {error: 'Analysis unavailable'}))).kind, 'provider');
 assert.equal((await classifyAnalysisFailure(json(504, {error: 'Analysis unavailable'}))).kind, 'provider');
 for (const status of [401, 422, 429, 503]) assert.deepEqual(await classifyAnalysisFailure(json(status, {error: 'x'})), {kind: 'legacy', reference: String(status)});
});

test('a request that never got an answer says so, and a timeout is not called a network failure', async () => {
 assert.deepEqual(await classifyAnalysisFailure(null, new TypeError('Failed to fetch')), {kind: 'network', reference: 'network'});
 assert.deepEqual(await classifyAnalysisFailure(null, Object.assign(new Error('timed out'), {name: 'TimeoutError'})), {kind: 'provider', reference: 'timeout'});
});

test('every failure message exists in all three languages', () => {
 const keys = Object.keys(analysisFailureCopy.en);
 for (const language of ['fa', 'ps']) assert.deepEqual(Object.keys(analysisFailureCopy[language]), keys);
 for (const language of ['en', 'fa', 'ps']) for (const key of keys) assert.ok(analysisFailureCopy[language][key].trim().length > 0);
});

test('the analyzer sends the request without following redirects and shows a reference with each failure', () => {
 const analyzer = readFileSync(new URL('../src/analyzer.js', import.meta.url), 'utf8');
 assert.match(analyzer, /fetch\('\/api\/analyze',\{method:'POST',credentials:apiCredentials\(\),redirect:'manual'/);
 assert.match(analyzer, /classifyAnalysisFailure\(response\)/);
 assert.match(analyzer, /analysis-failure-reference/);
 // A failure is still never retried automatically and still offers the offline path.
 assert.match(analyzer, /deterministic-fallback/);
});
