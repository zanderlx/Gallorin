import { horseSalePrice } from './sale-pricing.js';
import { html, number, setHTML } from './ui.js';
import { tamingCost } from './taming.js';

export function createHorseDialogs({ getState, findHorse, save, onSaved, notify }) {
  let dialog,
    current,
    saving = false;
  function open(id, kind, method) {
    const horse = findHorse(id);
    if (!horse || !['catch', 'rename'].includes(kind)) return;
    if (kind === 'rename' && !getState().horses.some(h => h.id === id)) return;
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'horse-edit-dialog';
      dialog.setAttribute('aria-labelledby', 'horse-edit-title');
      document.body.append(dialog);
      dialog.addEventListener('input', event => {
        if (current?.kind === 'catch' && event.target.name === 'value') {
          event.target.classList.toggle('default-horse-name', event.target.value === event.target.defaultValue);
        }
      });
      dialog.addEventListener('click', event => {
        if (event.target.closest('[data-horse-cancel]')) dialog.close();
      });
      dialog.addEventListener('submit', async event => {
        event.preventDefault();
        if (saving) return;
        const { id, kind, method } = current;
        const value = new FormData(event.target).get('value');
        saving = true;
        dialog.querySelectorAll('button').forEach(button => (button.disabled = true));
        try {
          await save(kind, { id, name: value, method });
          dialog.close();
          await onSaved(id, kind);
          notify(kind === 'catch' ? 'Your companion is saved in My Horses.' : 'Horse updated.');
        } catch (error) {
          dialog.querySelector('[role=status]').textContent = error.message;
        } finally {
          saving = false;
          dialog.querySelectorAll('button').forEach(button => (button.disabled = false));
        }
      });
    }
    current = { id, kind, method };
    dialog.classList.toggle('catch-name-dialog', kind === 'catch');
    const title = kind === 'catch' ? 'Name Your New Companion?' : 'Rename Horse';
    const state = getState();
    const cost = tamingCost(state, method);
    const canSell = kind === 'catch' && state.settings.sellOnTameEnabled !== false;
    const hint = cost
      ? (canSell ? 'Saving or selling uses ' : 'Saving uses ') + cost + '.'
      : canSell
        ? 'Save this horse to your stable or sell it for gold.'
        : 'Choose a name before saving this horse to your stable.';
    setHTML(
      dialog,
      html`<form><div class="dialog-top"><h2 id="horse-edit-title">${title}</h2>
      ${kind === 'catch' ? '' : html`<button type="button" class="icon-button" data-horse-cancel aria-label="Close">×</button>`}</div>
      <div class="horse-edit-body">
        ${kind === 'catch' ? html`<p>${hint}</p>` : ''}
        <input class="${kind === 'catch' ? 'default-horse-name' : ''}" aria-label="Horse name" name="value" maxlength="60" value="${horse.name || horse.species}">
        <p role="status"></p><div class="form-actions">
        <button type="submit" class="button primary">${kind === 'catch' ? 'Save' : 'Save Changes'}</button>
        ${canSell ? html`<button type="button" class="button secondary" data-action="sell" data-id="${id}">Sell for ${number(horseSalePrice(horse, state.settings).total)} gold</button>` : ''}
        <button type="button" class="text-button" data-horse-cancel>Cancel</button>
      </div></div></form>`
    );
    dialog.showModal();
    dialog.querySelector('input,select').focus();
  }
  function pendingTame(id) {
    if (!dialog?.open || current.kind !== 'catch' || current.id !== id) return;
    const name = dialog.querySelector('input').value.trim();
    return { tame: true, method: current.method, name: name || undefined };
  }
  return { open, pendingTame, close: () => dialog?.close() };
}
