const { mkdirSync, mkdtempSync } = require('node:fs');
const { join } = require('node:path');

const runRoot = join(__dirname, '../../test-results/runs');

function createRunDirectory(prefix) {
  mkdirSync(runRoot, { recursive: true });
  return mkdtempSync(join(runRoot, prefix));
}

module.exports = { createRunDirectory, runRoot };
