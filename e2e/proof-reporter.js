const path = require('node:path');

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

  onEnd(result) {
    const tests = this.suite ? this.suite.allTests() : [];
    const broken = tests.filter(function (test) { return test.results.length && test.outcome() !== 'expected'; });
    const seconds = (result.duration / 1000).toFixed(1) + 's';
    if (result.status === 'passed') {
      console.log('\nCHECK PASSED: ' + tests.length + ' checks in ' + seconds + ', screenshots in ' + this.proof);
    } else if (broken.length) {
      console.log('\nBroken, with the folders that hold each one\'s screenshots:\n' + broken.map(describe).join('\n'));
      console.log('\nCHECK FAILED: ' + broken.length + ' of ' + tests.length + ' checks broke, listed above');
    } else {
      console.log('\nCHECK FAILED: ' + result.status + ' before any check broke, see the error above');
    }
  }
}

module.exports = ProofReporter;
