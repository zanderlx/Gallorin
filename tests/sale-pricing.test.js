import { test } from 'node:test';
import assert from 'node:assert/strict';
import { horseSalePrice, validateSaleModifiers } from '../public/sale-pricing.js';
import { saleQuoteBreakdown } from '../public/sale-quote.js';

const settings = { sellingPrice: 300, saleModifiers: { traitBonus: 15, mutationBonus: 50 } };
const horse = {
  traits: {
    Mane: ['Long'],
    Tail: ['Flowing'],
    'Eye Color': ['Amber'],
    Pattern: ['Spotted', 'Striped'],
    Paint: ['Socks'],
    Cosmetic: ['None', 'Awaiting species data']
  },
  mutations: [{ name: 'Double Jump' }]
};

test('sale price counts assigned optional traits and mutations, excluding essentials and placeholders', () => {
  const quote = horseSalePrice(horse, settings);
  assert.equal(quote.traitCount, 3);
  assert.equal(quote.mutationCount, 1);
  assert.equal(quote.total, 395);
  assert.equal(horseSalePrice({ traits: {}, mutations: [] }, settings).total, 300);
});
test('all special multipliers apply after additive bonuses and only once', () => {
  for (const [name, multiplier] of [
    ['Solar', 6],
    ['Lunar', 6],
    ['Heavenly', 15],
    ['Void', 15],
    ['Astral', 10],
    ['Blood Moon', 10],
    ['Aurora', 10],
    ['Prismatic', 10]
  ]) {
    const quote = horseSalePrice({ ...horse, specialSpawn: name, mutations: [...horse.mutations, { name }] }, settings);
    assert.equal(quote.subtotal, 445);
    assert.equal(quote.multiplier, multiplier);
    assert.equal(quote.total, Math.round(445 * multiplier));
  }
  assert.equal(horseSalePrice({ ...horse, palette: { name: 'Solar' } }, settings).total, 395);
  assert.equal(horseSalePrice({ ...horse, mutations: ['Solar', 'Void'] }, settings).total, Math.round(445 * 15));
});
test('custom modifiers and duplicate mutations count, with whole-gold rounding', () => {
  const quote = horseSalePrice(
    { ...horse, mutations: ['Solar', 'Double Jump', 'Double Jump'] },
    { sellingPrice: 101, saleModifiers: { traitBonus: 2, mutationBonus: 3, solarMultiplier: 1.5 } }
  );
  assert.equal(quote.total, 174);
  assert.equal(quote.mutationCount, 3);
  assert.equal(
    horseSalePrice({ ...horse, specialSpawn: 'Solar' }, { ...settings, saleModifiers: { solarMultiplier: 0 } }).total,
    0
  );
});
test('invalid modifiers are rejected', () => {
  for (const value of [
    null,
    [],
    { traitBonus: -1 },
    { mutationBonus: 0.5 },
    { solarMultiplier: Infinity },
    { voidMultiplier: 1001 },
    { unknown: 4 }
  ])
    assert.throws(() => validateSaleModifiers(value));
});

test('skill and wing levels add separate configurable bonuses before cosmic multipliers', () => {
  const trained = {
    ...horse,
    skills: { bond: { level: 2, xp: 0 }, agility: { level: 1, xp: 0 }, wing: { level: 3, xp: 0 } }
  };
  const quote = horseSalePrice(trained, settings);
  assert.equal(quote.skillLevelBonus, 45);
  assert.equal(quote.wingLevelBonus, 75);
  assert.equal(quote.total, 515);
  const custom = horseSalePrice(
    { ...trained, specialSpawn: 'Solar' },
    { ...settings, saleModifiers: { skillLevelBonus: 10, wingLevelBonus: 2 } }
  );
  assert.equal(custom.total, (316 + 30 + 6) * 6);
  assert.match(saleQuoteBreakdown(quote), /Skill Levels \(3 × 15\)/);
  assert.match(saleQuoteBreakdown(quote), /Wing Levels \(3 × 25\)/);
  for (const modifiers of [{ skillLevelBonus: -1 }, { wingLevelBonus: 0.5 }])
    assert.throws(() => validateSaleModifiers(modifiers));
});

test('sale confirmation explains counted bonuses and the special multiplier', () => {
  const html = saleQuoteBreakdown(horseSalePrice({ ...horse, specialSpawn: 'Solar' }, settings));
  assert.match(html, /Traits \(3 × 15\)/);
  assert.match(html, /Mutation Bonus \(1\)<\/dt><dd>\+50/);
  assert.match(html, /Solar Multiplier/);
  assert.match(html, />×6</);
});

test('default economy uses 20 base gold, 2 per optional trait and one total mutation bonus', async () => {
  const { readFile } = await import('node:fs/promises');
  const defaults = JSON.parse(await readFile(new URL('../data/defaults/settings.json', import.meta.url), 'utf8'));
  assert.equal(defaults.sellingPrice, 20);
  assert.equal(validateSaleModifiers({}).traitBonus, 2);
  assert.deepEqual(validateSaleModifiers({}), defaults.saleModifiers);
  assert.equal(horseSalePrice(horse, defaults).total, 36);
  const traits = { Pattern: Array(10).fill('Spots') };
  for (const [count, base] of [40, 50, 80, 200, 500, 500].entries()) {
    const mutations = Array(count).fill('Double Jump');
    const normal = horseSalePrice({ traits, mutations }, defaults);
    assert.equal(normal.total, base);
    if (!count) continue;
    for (const [name, multiplier] of [
      ['Lunar', 6],
      ['Astral', 10],
      ['Void', 15]
    ]) {
      mutations[0] = name;
      const quote = horseSalePrice({ traits, mutations, specialSpawn: name }, defaults);
      assert.equal(quote.total, base * multiplier);
      assert.equal(quote.mutationBonus, base - 40);
    }
  }
});
