const path = require('node:path');

class ProofReporter {
  constructor() {
    this.lines = [];
  }

  onTestEnd(test, result) {
    const files = result.attachments.filter(function (a) { return a.path; }).map(function (a) {
      return path.relative(process.cwd(), a.path);
    });
    const title = test.titlePath().filter(Boolean).join(' › ') + (result.retry ? ' (retry)' : '');
    this.lines.push([result.status.toUpperCase(), title].join('  ') + files.map(function (file) { return '\n      ' + file; }).join(''));
  }

  onEnd(result) {
    console.log('\nProof:');
    this.lines.sort().forEach(function (line) { console.log('  ' + line); });
    console.log('E2E ' + result.status.toUpperCase());
  }
}

module.exports = ProofReporter;
