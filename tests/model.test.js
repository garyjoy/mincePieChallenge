import test from 'node:test';
import assert from 'node:assert/strict';
import { freshState, placeOrder, availablePies, remaining, addScore, publish, leaderboard, validateState } from '../src/model.js';

function setup(quantity = 4) {
  const state = freshState();
  state.pies = [1, 2, 3].map(number => ({ id: `pie-${number}`, number, source: `Source ${number}`, quantity }));
  return state;
}
function order(s, count = 3) { return placeOrder(s, { name: 'Alex', count, temperature: 'hot', toppings: ['Cream', 'Custard', 'Ice cream'] }); }
test('allocation reserves stock, excludes sold-out varieties, and never repeats a pie', () => {
  const s = setup(1), o = order(s, 2);
  assert.equal(new Set(o.items.map(i => i.pieId)).size, 2);
  assert.equal(availablePies(s).length, 1);
  assert.equal(remaining(s, o.items[0].pieId), 0);
  assert.throws(() => order(s, 2));
  const last = order(s, 1);
  assert.ok(!o.items.some(i => i.pieId === last.items[0].pieId));
  assert.equal(availablePies(s).length, 0);
  o.status = 'cancelled';
  assert.equal(availablePies(s).length, 2);
});
test('results stay frozen between every third rating, including across a reload', () => {
  let s = setup(), o = order(s);
  o.status = 'served';
  addScore(s, o.id, o.items[0].pieId, 3);
  addScore(s, o.id, o.items[1].pieId, 4);
  assert.equal(s.published.length, 0);
  s = validateState(JSON.parse(JSON.stringify(s)));
  o = s.orders[0];
  addScore(s, o.id, o.items[2].pieId, 5);
  assert.equal(s.published.length, 3);
  assert.equal(o.status, 'complete');
  const frozen = structuredClone(s.published);
  const second = order(s); second.status = 'served';
  addScore(s, second.id, second.items[0].pieId, 1);
  assert.deepEqual(s.published, frozen);
  s.finished = true; publish(s);
  assert.equal(s.published.length, 4);
  assert.equal(validateState(s), s);
  assert.throws(() => order(s));
  assert.throws(() => addScore(s, second.id, second.items[1].pieId, 4));
});
test('scoring requires serving, whole numbers, valid range, and an unscored item', () => {
  const s = setup(), o = order(s), id = o.items[0].pieId;
  assert.throws(() => addScore(s, o.id, id, 5));
  o.status = 'served';
  for (const score of [0, 6, 10, 1.5, NaN, '5']) assert.throws(() => addScore(s, o.id, id, score));
  addScore(s, o.id, id, 5);
  assert.throws(() => addScore(s, o.id, id, 4));
});
test('ranking uses means and retains unrated varieties', () => {
  const s = setup();
  s.published = [{ pieId: 'pie-1', score: 3 }, { pieId: 'pie-1', score: 5 }, { pieId: 'pie-2', score: 2 }];
  const rows = leaderboard(s);
  assert.deepEqual(rows.map(r => [r.number, r.average, r.count]), [[1, 4, 2], [2, 2, 1], [3, null, 0]]);
});
test('backup validation rejects corrupted stock, duplicate identities and false results', () => {
  const s = setup(1); order(s);
  assert.equal(validateState(structuredClone(s)).orders.length, 1);
  for (const corrupt of [
    copy => { copy.pies[0].quantity = 0; },
    copy => { copy.pies[1].number = copy.pies[0].number; },
    copy => { copy.orders[0].items[1].pieId = copy.orders[0].items[0].pieId; },
    copy => { copy.orders[0].items[0].score = 20; },
    copy => { copy.published = [{ pieId: 'pie-1', score: 9 }]; copy.publishedCount = 1; },
  ]) { const copy = structuredClone(s); corrupt(copy); assert.throws(() => validateState(copy)); }
});

test('eight packs of six supply exactly 48 pies without duplicates or overbooking', () => {
  const s = freshState();
  s.pies = Array.from({ length: 8 }, (_, n) => ({ id: `pie-${n + 1}`, number: n + 1, source: `Source ${n + 1}`, quantity: 6 }));
  for (let n = 0; n < 6; n++) {
    const plate = order(s, 8);
    assert.equal(new Set(plate.items.map(i => i.pieId)).size, 8);
  }
  assert.equal(s.orders.flatMap(o => o.items).length, 48);
  assert.equal(availablePies(s).length, 0);
  assert.throws(() => order(s, 1));
  assert.equal(validateState(s), s);
});

test('old ten-point backups convert once and preserve the published snapshot', () => {
  const legacy = setup(); legacy.version = 1;
  const o = order(legacy); o.status = 'complete';
  o.items.forEach((item, n) => { item.score = [1, 7, 10][n]; });
  publish(legacy);
  const pending = order(legacy, 1); pending.status = 'complete'; pending.items[0].score = 9;
  const converted = validateState(legacy);
  assert.equal(converted.version, 2);
  assert.deepEqual(converted.orders[0].items.map(i => i.score), [1, 4, 5]);
  assert.equal(converted.orders[1].items[0].score, 5);
  assert.deepEqual(converted.published.map(i => i.score), [1, 4, 5]);
  assert.equal(converted.publishedCount, 3);
  assert.equal(legacy.orders[0].items[2].score, 10);
  assert.deepEqual(validateState(converted), converted);
  const invalid = structuredClone(converted); invalid.orders[1].items[0].score = 6;
  assert.throws(() => validateState(invalid));
});
