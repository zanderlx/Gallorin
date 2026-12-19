import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { inventoryOperationForm, guardInventoryDeletion } from '../public/inventory.js';

test('inventory deletion starts on Cancel and blocks implicit keyboard confirmation', () => {
  const item = { name: 'Apples', count: 5 };
  const deletion = String(inventoryOperationForm(item, false));
  assert.match(deletion, /data-operation-cancel autofocus>Cancel/);
  assert.match(deletion, /class="button danger">Delete/);
  assert.equal(deletion.match(/autofocus/g).length, 1);
  const field = new EventTarget();
  guardInventoryDeletion({ elements: { namedItem: name => name === 'quantity' && field } });
  for (const key of ['Enter', 'ArrowUp', 'Tab', 'Escape']) {
    const event = Object.assign(new Event('keydown', { cancelable: true }), { key });
    field.dispatchEvent(event);
    assert.equal(event.defaultPrevented, key === 'Enter');
  }
  const sale = String(inventoryOperationForm(item, true));
  assert.match(sale, /name="quantity"[^>]+autofocus/);
  assert.match(sale, /class="button primary">Sell/);
});

test('destructive prompts explicitly focus the non-destructive choice', async () => {
  const source = file => readFile(new URL('../public/' + file + '.js', import.meta.url), 'utf8');
  for (const file of [
    'app',
    'horse-folders',
    'species-manager',
    'eyes-manager',
    'mutations-manager',
    'palettes-manager',
    'personality-editor',
    'zone-editor'
  ]) {
    const template = await source(file);
    assert.match(
      template,
      /<button[^>]+class="button secondary"[^>]+autofocus>[^<]*<\/button>\s*<button[^>]+class="button danger"/,
      file
    );
  }
  const music = await source('music-song-actions');
  assert.match(music, /data-no autofocus>Cancel/);
  assert.match(music, /querySelector\('\.music-dialog-close'\)\.autofocus = true/);
  assert.match(await source('music-playlist-remove'), /querySelector\('\[data-no\]'\)\.focus\(\)/);
});
