const test = require('node:test');
const assert = require('node:assert/strict');
const inventory = require('../lib/inventory');
const orders = require('../lib/orders');

function product(stock, reserved = 0) {
  return { id: 1, sku: 'R1', name: 'Rice', hsn: '1006', price: 100, stock, reserved };
}

function line({ id, sku, name, hsn, price }, qty) {
  return { id, sku, name, hsn, price, qty };
}

function allowed(p, ...quantities) {
  return inventory.check([p], quantities.map(qty => line(p, qty))).ok;
}

test('The last sellable unit is available', () => {
  assert.equal(allowed(product(1), 1), true);
});

test('CURRENT BEHAVIOUR: two exceed one', () => {
  assert.equal(allowed(product(1), 2), false);
});

test('Inventory rejects zero quantity', () => {
  assert.equal(allowed(product(1), 0), false);
});

test('Four stocked and three reserved leaves one for sale', () => {
  const p = product(4, 3);
  assert.equal(inventory.getSellableStock(p), 1);
  assert.equal(allowed(p, 1), true);
  assert.equal(allowed(p, 2), false);
});

test('Cancellation restores physical stock and preserves reservations', () => {
  const p = product(6, 2);
  const items = [line(p, 3)];
  const db = { products: [p], orders: [{ id: 42, status: 'pending', items }] };
  const counts = () => [p.stock, p.reserved];
  assert.deepEqual(counts(), [6, 2]);
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [3, 2]);
  assert.equal(orders.cancel(db, 42).ok, true);
  assert.equal(db.orders[0].status, 'cancelled');
  assert.deepEqual(counts(), [6, 2]);
});

test('Combined quantities may equal but never exceed sellable stock', () => {
  const p = product(5, 2);
  assert.equal(allowed(p, 2, 2), false);
  assert.equal(allowed(p, 1, 2), true);
  assert.equal(allowed(p, 3), true);
});

test('Cancellation restores every line exactly once', () => {
  const a = product(5, 2);
  const b = { ...product(1), id: 2, sku: 'R2' };
  const items = [line(a, 1), line(b, 1), line(a, 2)];
  const db = { products: [a, b], orders: [{ id: 7, status: 'pending', items }] };
  const counts = () => [a.stock, a.reserved, b.stock, b.reserved];
  inventory.reserve(db.products, items);
  assert.deepEqual(counts(), [2, 2, 0, 0]);
  assert.equal(orders.cancel(db, 7).ok, true);
  assert.deepEqual(counts(), [5, 2, 1, 0]);
  assert.equal(orders.cancel(db, 7).ok, false);
  assert.deepEqual(counts(), [5, 2, 1, 0]);
});
