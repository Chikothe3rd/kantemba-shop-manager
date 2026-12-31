import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../src/shop.js';
import { exampleShop } from '../src/example.js';

const D = '2026-03-02';
const base = () => B.addCustomer(B.addProduct(B.addProduct(B.emptyShop(), { name: 'Sugar', cost: 2000, price: 2500, stock: 10, reorder: 3 }, 'sugar'), { name: 'Bread', cost: 1500, price: 2000, stock: 5, reorder: 2 }, 'bread'), { name: 'Mary', limit: 6000 }, 'mary');

test('a sale takes stock off the shelf and earns profit', () => {
  const s = B.sell(base(), { basket: { sugar: 2, bread: 1 }, date: D }, 's1');
  assert.deepEqual(s.products.map(p => p.stock), [8, 4]);
  const sum = B.summary(s, D, D);
  assert.equal(sum.sold, 7000); assert.equal(sum.profit, 1500); assert.equal(sum.cash, 7000);
});
test('selling more than you have changes nothing at all', () => {
  const s = base(); const before = structuredClone(s);
  assert.throws(() => B.sell(s, { basket: { sugar: 1, bread: 6 }, date: D }, 's1'), /Only 5 Bread left/);
  assert.throws(() => B.sell(s, { basket: { sugar: 0 }, date: D }, 's1'), /Add something/);
  assert.throws(() => B.sell(s, { basket: { sugar: 1.5 }, date: D }, 's1'), /whole/);
  assert.deepEqual(s, before);
});
test('credit earns profit but no cash until it is paid back', () => {
  let s = B.sell(base(), { basket: { sugar: 2 }, customerId: 'mary', date: D }, 's1');
  assert.equal(B.owes(s, 'mary'), 5000);
  assert.equal(B.summary(s, D, D).profit, 1000); assert.equal(B.summary(s, D, D).cash, 0);
  assert.throws(() => B.sell(s, { basket: { sugar: 1 }, customerId: 'mary', date: D }, 's2'), /limit is K60/);
  assert.throws(() => B.repay(s, { customerId: 'mary', ngwee: 5001, date: D }, 'r'), /more than they owe/);
  s = B.repay(s, { customerId: 'mary', ngwee: 3000, date: D }, 'r1');
  assert.equal(B.owes(s, 'mary'), 2000); assert.equal(B.summary(s, D, D).cash, 3000);
});
test('new stock at a new price moves the average cost, and old sales keep their profit', () => {
  let s = B.sell(base(), { basket: { sugar: 2 }, date: D }, 's1');
  s = B.restock(s, { productId: 'sugar', count: 8, cost: 2400, date: D }, 'r');
  assert.equal(s.products[0].stock, 16); assert.equal(s.products[0].cost, 2200);
  assert.equal(B.summary(s, D, D).profit, 1000);
  assert.equal(B.summary(s, D, D).cash, 5000 - 19200);
});
test('days left comes from the last 7 days only', () => {
  let s = B.sell(base(), { basket: { sugar: 1 }, date: B.shift(D, -7) }, 'old');
  assert.equal(B.stockLevel(s, s.products[0], D).daysLeft, null);
  s = B.sell(s, { basket: { sugar: 7 }, date: B.shift(D, -6) }, 'new');
  assert.deepEqual(B.stockLevel(s, s.products[0], D), { sold: 7, daysLeft: 2, low: true });
});
test('products need a new name and a price that makes money', () => {
  assert.throws(() => B.addProduct(base(), { name: 'SUGAR', cost: 1, price: 2, stock: 1, reorder: 1 }, 'x'), /already/);
  assert.throws(() => B.addProduct(base(), { name: 'Salt', cost: 200, price: 200, stock: 1, reorder: 1 }, 'x'), /lose money/);
});
test('money and counts are read strictly', () => {
  assert.equal(B.toNgwee('K 1,250.5'), 125050); assert.equal(B.toNgwee('0.29'), 29); assert.equal(B.kwacha(-150), '-K1.50');
  for (const bad of ['', '0', '-2', '1.234', '1e3']) assert.throws(() => B.toNgwee(bad), undefined, bad);
  for (const bad of ['0', '1.5', 'x']) assert.throws(() => B.toCount(bad), undefined, bad);
});
test('moving a date works across months and leap years', () => { assert.equal(B.shift('2028-03-01', -1), '2028-02-29'); });
test('the example shop never goes below zero or past a limit', () => {
  const s = exampleShop(D);
  assert.ok(s.products.every(p => p.stock >= 0)); assert.ok(s.customers.every(c => B.owes(s, c.id) <= c.limit));
  assert.equal(B.days(s, D).length, 7);
});
