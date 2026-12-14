const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

// Saved POS lines normally have HSN only. Leave gstRate undefined in that case.
function item(hsn, price, qty, gstRate) {
  return { name: 'Item ' + hsn, hsn, price, qty, gstRate };
}

function check(order, discount, tax, total, lines) {
  const billed = pricing.computeTotals(order.items, order.coupon);
  const printed = invoice.computeInvoiceFigures(order);
  assert.equal(printed.subtotal, billed.subtotal);
  assert.equal(printed.discount, discount);
  assert.equal(printed.tax, tax);
  assert.equal(printed.total, total);
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax]), lines);
}

test('#1001 uses 5% and 12% HSN slabs', () => {
  check({ items: [item('1006', 200, 2), item('0405', 600, 1)], coupon: '' },
    0, 92, 1092, [[5, 20], [12, 72]]);
});

test('#1002 applies SAVE10 before GST', () => {
  check({ items: [item('0902', 500, 2, 18)], coupon: 'SAVE10' },
    100, 162, 1062, [[18, 162]]);
});

test('#1004 caps SAVE10 at 150 on 2240', () => {
  check({ items: [item('1006', 640, 2), item('0405', 480, 2)], coupon: 'SAVE10' },
    150, 167.20, 2257.20, [[5, 59.71], [12, 107.49]]);
});

test('CURRENT BEHAVIOUR: #1008 all 18% without coupon', () => {
  check({ items: [item('0902', 100, 2), item('0901', 300, 1)], coupon: '' },
    0, 90, 590, [[18, 36], [18, 54]]);
});

test('Mixed HSN lines match checkout after capped SAVE10', () => {
  const items = [item('1006', 640, 2), item('0405', 480, 2)];
  const coupon = 'SAVE10';
  const billed = pricing.computeTotals(items, coupon);
  const printed = invoice.computeInvoiceFigures({ items, coupon });
  for (const key of ['subtotal', 'discount', 'tax', 'cgst', 'sgst', 'total']) {
    assert.equal(printed[key], billed[key], key);
  }
  assert.deepEqual(printed.rows.map(r => [r.gstPercent, r.lineTax, r.line]),
    billed.lines.map(l => [l.gstPercent, l.tax, l.gross]));
});
