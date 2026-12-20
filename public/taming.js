import { HARVESTS } from './harvest-rewards.js';
import { itemCount } from './store-items.js';

// Use common fruit before rarer varieties. The dialog and save use the same order.
const methods = [
  {
    id: 'lasso',
    setting: 'lassoTamingEnabled',
    type: 'gear',
    cost: 1,
    label: '1 lasso',
    items: [{ id: 'lasso', name: 'lasso' }]
  },
  { id: 'apples', setting: 'appleTamingEnabled', type: 'food', cost: 3, label: '3 apples', items: HARVESTS.apple }
];

export function tamingOptions(state) {
  return methods
    .filter(method => state.settings?.[method.setting] !== false)
    .map(method => {
      const payment = [];
      let owned = 0;
      for (const { id, name } of method.items) {
        const count = itemCount(state, id, method.type);
        if (!Number.isSafeInteger(count) || count <= 0) continue;
        if (owned < method.cost)
          payment.push({ id, name, type: method.type, count: Math.min(count, method.cost - owned) });
        owned += count;
      }
      return { id: method.id, label: method.label, owned, available: owned >= method.cost, payment };
    });
}

export function tamingCost(state, method) {
  const option = tamingOptions(state).find(entry => entry.id === method);
  return option?.payment.map(item => item.name + ' ×' + item.count).join(', ');
}
