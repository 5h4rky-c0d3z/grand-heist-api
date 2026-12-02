const { drawOptions } = require('../../src/services/rewards.service');

const catalogue = [
  { name: 'Tonic', price: 120 },
  { name: 'Pouch', price: 100 },
  { name: 'Shield', price: 150 },
  { name: 'Buff', price: 200 },
];

test('draws three distinct items without modifying the catalogue', () => {
  expect(drawOptions(catalogue, 1, () => 0).map(({ name }) => name))
    .toEqual(['Tonic', 'Pouch', 'Shield']);
  expect(catalogue).toHaveLength(4);
});

test('the vault loot rate increases the weight of premium items', () => {
  expect(drawOptions(catalogue, 1, () => 0.4)[0].name).toBe('Pouch');
  expect(drawOptions(catalogue, 2, () => 0.4)[0].name).toBe('Shield');
});
