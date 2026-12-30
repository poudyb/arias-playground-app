const path = require('node:path');

const ONLY_IF_FROZEN_MS = 60000;

function wasFrozen(test) {
  return test.outcome() === 'flaky' && test.results.every(function (result) {
    return result.status === 'passed' || (result.status === 'timedOut' && result.duration > test.timeout + ONLY_IF_FROZEN_MS);
  });
}

function describe(test) {
  const images = test.results.flatMap(function (result) { return result.attachments; }).filter(function (a) {
    return a.path && a.contentType.startsWith('image/');
  });
  const folders = new Set(images.map(function (a) { return path.relative(process.cwd(), path.dirname(a.path)) + '/'; }));
  return [
    '  ' + test.titlePath().filter(Boolean).join(' › ') + (test.outcome() === 'flaky' ? ' (passed only on the retry)' : ''),
    ...Array.from(folders, function (folder) { return '      ' + folder; })
  ].join('\n');
}

class ProofReporter {
  onBegin(config, suite) {
    this.suite = suite;
    this.proof = path.relative(process.cwd(), config.projects[0].outputDir) + '/';
  }

  onError() { this.brokeOutsideAnyCheck = true; }

  onEnd(result) {
    const tests = this.suite ? this.suite.allTests() : [];
    const frozen = tests.filter(wasFrozen);
    const broken = tests.filter(function (test) { return test.results.length && test.outcome() !== 'expected' && !wasFrozen(test); });
    const passed = result.status === 'passed' || (result.status === 'failed' && frozen.length > 0 && !broken.length && !this.brokeOutsideAnyCheck);
    const seconds = (result.duration / 1000).toFixed(1) + 's';
    if (frozen.length) console.log('\nStopped partway by the Mac, then passed when played again:\n' + frozen.map(function (test) { return '  ' + test.titlePath().filter(Boolean).join(' › '); }).join('\n'));
    if (passed) {
      console.log('\nCHECK PASSED: ' + tests.length + ' checks in ' + seconds + ', screenshots in ' + this.proof);
    } else if (broken.length) {
      console.log('\nBroken, with the folders that hold each one\'s screenshots:\n' + broken.map(describe).join('\n'));
      console.log('\nCHECK FAILED: ' + broken.length + ' of ' + tests.length + ' checks broke, listed above');
    } else {
      console.log('\nCHECK FAILED: ' + result.status + ' before any check broke, see the error above');
    }
    return { status: passed ? 'passed' : result.status };
  }
}

module.exports = ProofReporter;
