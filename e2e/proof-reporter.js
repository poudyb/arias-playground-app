const path = require('node:path');

class ProofReporter {
  constructor() {
    this.lines = [];
  }

  onTestEnd(test, result) {
    const video = result.attachments.find(function (a) { return a.name === 'video' && a.path; });
    const folder = video ? path.relative(process.cwd(), path.dirname(video.path)) + '/' : 'no artifacts';
    this.lines.push([result.status.toUpperCase(), test.titlePath().filter(Boolean).join(' › '), folder].join('  '));
  }

  onEnd(result) {
    console.log('\nProof (screenshots, video.webm, trace.zip in each folder):');
    this.lines.sort().forEach(function (line) { console.log('  ' + line); });
    console.log('E2E ' + result.status.toUpperCase());
  }
}

module.exports = ProofReporter;
