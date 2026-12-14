import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MILK_PRICE,
  isDatePausedForCustomer,
  getBillingPeriodBounds,
  calculateCustomerPeriodBill,
  extractBillingMonths,
  extractBillingPeriods,
} from '../src/utils/billingCalculator.js';
import { answerFromGroundedData } from '../src/services/aiAssistantService.js';

function makeCompletedDeliveries(customerId, yearMonth, startDay, endDay, qty = 1) {
  const rows = [];
  for (let day = startDay; day <= endDay; day += 1) {
    rows.push({
      customer_id: customerId,
      delivery_date: `${yearMonth}-${String(day).padStart(2, '0')}`,
      quantity: qty,
      unit_price: DEFAULT_MILK_PRICE,
      status: 'completed',
    });
  }
  return rows;
}

test('15-day bounds return Day 1-15 and Day 16-30/31 accurately', () => {
  const c1 = getBillingPeriodBounds('2026-12', 1);
  assert.equal(c1.periodStart, '2026-12-01');
  assert.equal(c1.periodEnd, '2026-12-15');
  assert.equal(c1.periodLabel, 'Day 1–15');

  const c2 = getBillingPeriodBounds('2026-12', 2);
  assert.equal(c2.periodStart, '2026-12-16');
  assert.equal(c2.periodEnd, '2026-12-31');
  assert.equal(c2.periodLabel, 'Day 16–31');
});

test('Case 1 (After 1 day): status is In Progress and Admin cannot approve', () => {
  const customer = { id: 'c1', name: 'Sharma' };
  const subscription = { daily_quantity: 1, milk_price: 56 };
  const deliveries = makeCompletedDeliveries('c1', '2026-12', 1, 1, 1);

  const bill = calculateCustomerPeriodBill({
    customer,
    subscription,
    deliveries,
    pauses: [],
    monthKey: '2026-12',
    cycle: 1,
    referenceDate: '2026-12-01',
  });

  assert.equal(bill.completedDays, 1);
  assert.equal(bill.totalAmount, 56);
  assert.equal(bill.isPeriodComplete, false);
  assert.equal(bill.paymentStatus, 'in_progress');
  assert.equal(bill.statusLabel, 'In Progress');
  assert.equal(bill.canApprove, false);
  assert.equal(bill.canMarkPaid, false);
});

test('Case 2 (After 14 days): status is In Progress and Admin cannot approve', () => {
  const customer = { id: 'c1', name: 'Sharma' };
  const subscription = { daily_quantity: 1, milk_price: 56 };
  const deliveries = makeCompletedDeliveries('c1', '2026-12', 1, 14, 1);

  const bill = calculateCustomerPeriodBill({
    customer,
    subscription,
    deliveries,
    pauses: [],
    monthKey: '2026-12',
    cycle: 1,
    referenceDate: '2026-12-14',
  });

  assert.equal(bill.completedDays, 14);
  assert.equal(bill.totalAmount, 14 * 56);
  assert.equal(bill.isPeriodComplete, false);
  assert.equal(bill.paymentStatus, 'in_progress');
  assert.equal(bill.canApprove, false);
  assert.equal(bill.canMarkPaid, false);
});

test('Case 3, 4 & 5 (After 15 completed days -> Pending Approval -> Approved -> Paid)', () => {
  const customer = { id: 'c1', name: 'Sharma' };
  const subscription = { daily_quantity: 1, milk_price: 56 };
  const deliveries = makeCompletedDeliveries('c1', '2026-12', 1, 15, 1);

  // Case 3: 15 days completed -> Pending Approval, Approve enabled
  const pendingBill = calculateCustomerPeriodBill({
    customer,
    subscription,
    deliveries,
    pauses: [],
    monthKey: '2026-12',
    cycle: 1,
    referenceDate: '2026-12-15',
  });
  assert.equal(pendingBill.isPeriodComplete, true);
  assert.equal(pendingBill.completedDays, 15);
  assert.equal(pendingBill.totalLitres, 15);
  assert.equal(pendingBill.totalAmount, 840);
  assert.equal(pendingBill.paymentStatus, 'pending_approval');
  assert.equal(pendingBill.statusLabel, 'Pending Approval');
  assert.equal(pendingBill.canApprove, true);
  assert.equal(pendingBill.canMarkPaid, false);

  // Case 4: After approval -> Approved (NOT automatically Paid), Mark as Paid enabled, cannot approve twice
  const approvedBill = calculateCustomerPeriodBill({
    customer,
    subscription,
    deliveries,
    pauses: [],
    monthKey: '2026-12',
    cycle: 1,
    referenceDate: '2026-12-15',
    storedBill: {
      id: 'bill-1',
      payment_status: 'approved',
      approved_at: '2026-12-15T10:00:00Z',
      approved_by_name: 'Dairy Admin',
    },
  });
  assert.equal(approvedBill.paymentStatus, 'approved');
  assert.equal(approvedBill.statusLabel, 'Approved');
  assert.equal(approvedBill.canApprove, false);
  assert.equal(approvedBill.canMarkPaid, true);

  // Case 5: After Mark as Paid -> status displays Paid
  const paidBill = calculateCustomerPeriodBill({
    customer,
    subscription,
    deliveries,
    pauses: [],
    monthKey: '2026-12',
    cycle: 1,
    referenceDate: '2026-12-15',
    storedBill: {
      id: 'bill-1',
      payment_status: 'paid',
      approved_at: '2026-12-15T10:00:00Z',
      approved_by_name: 'Dairy Admin',
      paid_at: '2026-12-16T08:00:00Z',
      paid_by_name: 'Dairy Admin',
    },
  });
  assert.equal(paidBill.paymentStatus, 'paid');
  assert.equal(paidBill.statusLabel, 'Paid');
  assert.equal(paidBill.canApprove, false);
  assert.equal(paidBill.canMarkPaid, false);
});

test('Case 6: Excludes paused & missed deliveries and prevents duplicate date billing', () => {
  const customer = { id: 'cust-khan', name: 'Khan' };
  const subscription = { daily_quantity: 1, milk_price: 56 };
  const pauses = [
    { customer_id: 'cust-khan', start_date: '2026-11-05', end_date: '2026-11-09' },
  ];

  assert.equal(isDatePausedForCustomer('cust-khan', '2026-11-07', pauses), true);
  assert.equal(isDatePausedForCustomer('cust-khan', '2026-11-10', pauses), false);

  const deliveries = [
    ...makeCompletedDeliveries('cust-khan', '2026-11', 1, 4, 1),
    // Day 6 mistakenly marked completed in raw row, must still be excluded because it falls in pauses[]
    { customer_id: 'cust-khan', delivery_date: '2026-11-06', quantity: 1, unit_price: 56, status: 'completed' },
    { customer_id: 'cust-khan', delivery_date: '2026-11-10', quantity: 0, status: 'not_delivered' },
    ...makeCompletedDeliveries('cust-khan', '2026-11', 11, 15, 1),
    // Duplicate Day 15 entry
    { customer_id: 'cust-khan', delivery_date: '2026-11-15', quantity: 1, unit_price: 56, status: 'completed' },
  ];

  const bill = calculateCustomerPeriodBill({
    customer,
    subscription,
    deliveries,
    pauses,
    monthKey: '2026-11',
    cycle: 1,
    referenceDate: '2026-12-14',
  });

  // Days 1-4 (4) + Days 11-15 (5) = 9 completed days; Day 6 paused (1), Day 10 missed (1)
  assert.equal(bill.completedDays, 9);
  assert.equal(bill.pausedDays, 1);
  assert.equal(bill.missedDays, 1);
  assert.equal(bill.duplicatesPrevented, 1);
  assert.equal(bill.totalLitres, 9);
  assert.equal(bill.totalAmount, 9 * 56);
  assert.equal(bill.paymentStatus, 'pending_approval');
});

test('extractBillingMonths and extractBillingPeriods sort descending', () => {
  const months = extractBillingMonths(
    [{ delivery_date: '2026-11-15' }, { delivery_date: '2026-12-01' }],
    [{ billing_month: '2026-10-01', billing_cycle: 1 }],
    '2026-12'
  );
  assert.deepEqual(months, ['2026-12', '2026-11', '2026-10']);

  const periods = extractBillingPeriods(
    [{ delivery_date: '2026-11-20' }, { delivery_date: '2026-11-05' }],
    [],
    '2026-12-14'
  );
  assert.deepEqual(
    periods.map((p) => p.key),
    ['2026-12-C1', '2026-11-C2', '2026-11-C1']
  );
});

test('answerFromGroundedData answers customer & pause queries cleanly', () => {
  const context = {
    customers: [
      { id: 'c1', name: 'Sharma', dailyQuantity: 1, pricePerLiter: 56, status: 'active' },
      {
        id: 'c2',
        name: 'Khan',
        dailyQuantity: 1,
        pricePerLiter: 56,
        status: 'paused',
        pausedFrom: '2026-12-05',
        pausedUntil: '2026-12-09',
        pausedReason: 'Travel',
      },
    ],
    pauses: [{ customerId: 'c2', startDate: '2026-12-05', endDate: '2026-12-09', reason: 'Travel', status: 'active' }],
    todaysDeliveries: [{ customerId: 'c2', customerName: 'Khan', status: 'paused' }],
    allMonthlyBills: [
      {
        customerId: 'c1',
        monthKey: '2026-12',
        month: 'December 2026 (Day 1–15)',
        deliveredDays: 14,
        totalLitres: 14,
        pausedDays: 0,
        missedDays: 0,
        totalAmount: 784,
        formulaText: '14 days × 1 L × ₹56 = ₹784',
        status: 'in_progress',
      },
    ],
    selectedMonthKey: '2026-12',
  };

  const pauseReply = answerFromGroundedData('Which customers have paused deliveries?', context);
  assert.match(pauseReply.answer, /Khan/);

  const unknownReply = answerFromGroundedData("What is Elon Musk's milk bill?", context);
  assert.match(unknownReply.answer, /No matching data found/);
});
