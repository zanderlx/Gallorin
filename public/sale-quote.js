import { html, number } from './ui.js';

export function saleQuoteBreakdown(quote) {
  const rows = [
    ['Base Price', number(quote.basePrice)],
    [`Traits (${quote.traitCount} × ${number(quote.modifiers.traitBonus)})`, `+${number(quote.traitBonus)}`],
    [`Mutation Bonus (${quote.mutationCount})`, `+${number(quote.mutationBonus)}`],
    [
      `Skill Levels (${quote.skillLevels} × ${number(quote.modifiers.skillLevelBonus)})`,
      `+${number(quote.skillLevelBonus)}`
    ],
    [
      `Wing Levels (${quote.wingLevels} × ${number(quote.modifiers.wingLevelBonus)})`,
      `+${number(quote.wingLevelBonus)}`
    ]
  ];
  if (quote.special) rows.push([`${quote.special} Multiplier`, `×${number(quote.multiplier)}`]);
  return String(
    html`<dl class="sale-quote-breakdown">${rows.map(([label, value]) => html`<div><dt>${label}</dt><dd>${value}</dd></div>`)}</dl>`
  );
}
