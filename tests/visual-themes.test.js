import assert from 'node:assert/strict';
import test from 'node:test';
import { defaultThemes } from '../public/definitions.js';
import { visualThemes } from '../scripts/visual-themes.cjs';

test('visual checks use only Original unless another palette is explicitly requested', async () => {
  for (const args of [[], ['--layout-only'], ['--reduced-motion'], ['--default-only'], ['--theme=default']]) {
    assert.deepEqual(await visualThemes(args), ['default']);
  }
});

test('visual checks accept bundled theme IDs and the existing Rosewater flag', async () => {
  assert.deepEqual(await visualThemes(['--rosewater']), ['default', 'pastel-rose']);
  for (const { id } of defaultThemes) {
    if (id !== 'default') assert.deepEqual(await visualThemes(['--layout-only', '--theme=' + id]), ['default', id]);
  }
});

test('invalid or conflicting theme flags fail instead of silently checking a different palette', async () => {
  for (const arg of ['--theme', '--theme=', '--theme=unknown']) {
    await assert.rejects(visualThemes([arg]), /Use --theme=/);
  }
  await assert.rejects(visualThemes(['--default-only', '--rosewater']), /Choose one/);
  await assert.rejects(visualThemes(['--theme=pastel-mint', '--theme=pastel-sky']), /Choose one/);
});
