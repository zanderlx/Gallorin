import { HARVESTS } from './harvest-rewards.js';
import { itemCount } from './store-items.js';

// Use common fruit before rarer varieties. The dialog and save use the same order.
const methods = [
  {
    id: 'lasso',
    setting: 'lassoTamingEnabled',
    type: 'gear',
    costKey: 'lassosPerTame',
    defaultCost: 1,
    unit: 'lasso',
    items: [{ id: 'lasso', name: 'lasso' }]
  },
  {
    id: 'apples',
    setting: 'appleTamingEnabled',
    type: 'food',
    costKey: 'applesPerTame',
    defaultCost: 3,
    unit: 'apple',
    items: HARVESTS.apple
  }
];

function tamingLabel(state, method) {
  const cost = state.settings?.[method.costKey] ?? method.defaultCost;
  return { cost, label: cost + ' ' + method.unit + (cost === 1 ? '' : 's') };
}

export function tamingOptions(state) {
  return methods
    .filter(method => state.settings?.[method.setting] !== false)
    .map(method => {
      const { cost, label } = tamingLabel(state, method);
      const payment = [];
      let owned = 0;
      for (const { id, name } of method.items) {
        const count = itemCount(state, id, method.type);
        if (!Number.isSafeInteger(count) || count <= 0) continue;
        if (owned < cost) payment.push({ id, name, type: method.type, count: Math.min(count, cost - owned) });
        owned += count;
      }
      return { id: method.id, label, owned, available: owned >= cost, payment };
    });
}

export function tamingCost(state, method) {
  const option = tamingOptions(state).find(entry => entry.id === method);
  return option?.payment
    .map(item => (item.id === 'lasso' && item.count > 1 ? 'lassos' : item.name) + ' ×' + item.count)
    .join(', ');
}
