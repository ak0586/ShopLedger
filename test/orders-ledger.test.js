const test = require('node:test');
const assert = require('node:assert/strict');
const orders = require('../lib/orders');
const dates = require('../lib/dates');
const ledger = require('../lib/ledger');

function history(filters) {
  const db = { orders: [
    { id: 1, date: '28/12/2021' },
    { id: 3, date: '15/03/2022' },
    { id: 2, date: '30/01/2022' }
  ] };
  return orders.list(db, filters).map(o => o.id);
}

test('History is newest first', () => {
  assert.deepEqual(history(), [3, 2, 1]);
});

test('Picker bounds include both endpoints', () => {
  const from = '2022-01-30';
  const to = '2022-03-15';
  assert.deepEqual(history({ from }), [3, 2]);
  assert.deepEqual(history({ to }), [3, 2, 1]);
  assert.deepEqual(history({ to: '2022-01-30' }), [2, 1]);
  assert.deepEqual(history({ from, to }), [3, 2]);
});

test('Stored and picker dates share ISO keys', () => {
  assert.equal(dates.normalizeDateKey('2022-03-15'), '2022-03-15');
  assert.equal(dates.normalizeDateKey('15/03/2022'), '2022-03-15');
  assert.equal(dates.normalizeDateKey(''), '');
});

function account() {
  return { customers: [{ id: 1, totalBilled: 2432.01, totalSettled: 1200, balance: 1232.01 }],
    nextSettlementId: 1, settlements: [] };
}

test('CURRENT BEHAVIOUR: numeric 500', () => {
  const result = ledger.recordSettlement(account(), 1, 500);
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

test('String 500 is a numeric payment', () => {
  const result = ledger.recordSettlement(account(), 1, '500');
  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 1700);
  assert.equal(result.customer.balance, 732.01);
  assert.equal(result.settlement.amount, 500);
});

function assertRejected(amount) {
  const db = account();
  assert.equal(ledger.recordSettlement(db, 1, amount).ok, false);
  assert.deepEqual(db, account());
}

test('CURRENT BEHAVIOUR: zero and negative rejected', () => {
  assertRejected(0);
  assertRejected(-500);
});

test('Non-numeric text leaves the ledger unchanged', () => {
  assertRejected('abc');
});

test('History spans years and breaks same-day ties by descending ID', () => {
  const db = { orders: [
    { id: 2, date: '01/01/2022' },
    { id: 1, date: '31/12/2021' },
    { id: 3, date: '01/01/2022' }
  ] };
  const range = { from: '2021-12-31', to: '2022-01-01' };
  assert.deepEqual(orders.list(db, range).map(o => o.id), [3, 2, 1]);
  assert.equal(dates.getFiscalYear('31/03/2022'), 'FY21-22');
  assert.equal(dates.getFiscalYear('2022-04-01'), 'FY22-23');
});

test('Settlement inputs preserve numeric balances and reject invalid values', () => {
  const db = account();
  ledger.recordSettlement(db, 1, '500');
  assert.equal(db.customers[0].balance, 732.01);
  ledger.recordSettlement(db, 1, '0.01');
  assert.equal(db.customers[0].balance, 732);
  for (const amount of [true, [500], {}, ' ', 'Infinity', Infinity, NaN, null, '0.001', 1e308, 1e16]) {
    assertRejected(amount);
  }
});
