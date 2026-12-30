const test = require('node:test');
const assert = require('node:assert/strict');
const ProofReporter = require('../e2e/proof-reporter.js');

const LIMIT = 120000;
const attempt = (status, duration) => ({ status, duration, attachments: [] });
const check = (outcome, ...results) => ({ outcome: () => outcome, results, timeout: LIMIT, titlePath: () => ['a check'] });

function runOf(t, checks, { status = 'failed', error } = {}) {
  t.mock.method(console, 'log', () => {});
  const reporter = new ProofReporter();
  reporter.onBegin({ projects: [{ outputDir: 'e2e-proof' }] }, { allTests: () => checks });
  if (error) reporter.onError(error);
  return reporter.onEnd({ status, duration: 1000 }).status;
}

const fine = check('expected', attempt('passed', 900));
const frozen = check('flaky', attempt('timedOut', LIMIT + 190000), attempt('passed', 900));

test('a check the Mac stopped partway counts as passed once it passes when played again', (t) => {
  assert.equal(runOf(t, [fine, frozen]), 'passed');
});

test('a check that passes only on its retry without having been stopped still fails the run', (t) => {
  assert.equal(runOf(t, [fine, frozen, check('flaky', attempt('timedOut', LIMIT + 3000), attempt('passed', 900))]), 'failed');
  assert.equal(runOf(t, [check('flaky', attempt('failed', 900), attempt('passed', 900))]), 'failed');
});

test('a stopped check that fails when played again fails the run', (t) => {
  assert.equal(runOf(t, [check('unexpected', attempt('timedOut', LIMIT + 190000), attempt('failed', 900))]), 'failed');
});

test('an error outside any check, or a run cut short, still fails', (t) => {
  assert.equal(runOf(t, [frozen], { error: new Error('the server fell over') }), 'failed');
  assert.equal(runOf(t, [frozen], { status: 'interrupted' }), 'interrupted');
});
