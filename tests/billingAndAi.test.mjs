import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_MILK_PRICE,
  isDatePausedForCustomer,
  calculateCustomerMonthlyBill,
  extractBillingMonths,
} from '../src/utils/billingCalculator.js';
import { answerFromGroundedData } from '../src/services/aiAssistantService.js';

test('calculates Sharma 25-day bill at Rs.56/L and excludes missed/paused days', () => {
  const customer = { id: 'cust-sharma', name: 'Sharma' };
  const subscription = { daily_quantity: 1, milk_price: DEFAULT_MILK_PRICE };
  const pauses = [
    { customer_id: 'cust-sharma', start_date: '2026-11-28', end_date: '2026-11-30' },
  ];

  const deliveries = [];
  for (let day = 1; day <= 25; day += 1) {
    deliveries.push({
      customer_id: 'cust-sharma',
      delivery_date: `2026-11-${String(day).padStart(2, '0')}`,
      quantity: 1,
      unit_price: 56,
      status: 'completed',
    });
  }
  deliveries.push(
    { customer_id: 'cust-sharma', delivery_date: '2026-11-26', quantity: 0, status: 'not_delivered' },
    { customer_id: 'cust-sharma', delivery_date: '2026-11-27', quantity: 0, status: 'pending' },
    { customer_id: 'cust-sharma', delivery_date: '2026-11-28', quantity: 0, status: 'paused' }
  );

  const bill = calculateCustomerMonthlyBill({
    customer,
    subscription,
    deliveries,
    pauses,
    monthKey: '2026-11',
  });

  assert.equal(bill.completedDays, 25);
  assert.equal(bill.totalLitres, 25);
  assert.equal(bill.totalAmount, 1400);
  assert.equal(bill.missedDays, 1);
  assert.equal(bill.pendingDays, 1);
  assert.equal(bill.pausedDays, 1);
});

test('excludes paused dates even if delivery row was marked completed and prevents duplicate billing', () => {
  const customer = { id: 'cust-khan', name: 'Khan' };
  const subscription = { daily_quantity: 1, milk_price: 56 };
  const pauses = [
    { customer_id: 'cust-khan', start_date: '2026-12-05', end_date: '2026-12-09' },
  ];

  assert.equal(isDatePausedForCustomer('cust-khan', '2026-12-07', pauses), true);
  assert.equal(isDatePausedForCustomer('cust-khan', '2026-12-10', pauses), false);

  const deliveries = [
    { customer_id: 'cust-khan', delivery_date: '2026-12-06', quantity: 1, unit_price: 56, status: 'completed' },
    { customer_id: 'cust-khan', delivery_date: '2026-12-10', quantity: 1, unit_price: 56, status: 'completed' },
    { customer_id: 'cust-khan', delivery_date: '2026-12-10', quantity: 1, unit_price: 56, status: 'completed' },
  ];

  const bill = calculateCustomerMonthlyBill({
    customer,
    subscription,
    deliveries,
    pauses,
    monthKey: '2026-12',
  });

  assert.equal(bill.completedDays, 1);
  assert.equal(bill.pausedDays, 1);
  assert.equal(bill.duplicatesPrevented, 1);
  assert.equal(bill.totalAmount, 56);
});

test('extractBillingMonths returns unique sorted months descending', () => {
  const months = extractBillingMonths(
    [{ delivery_date: '2026-11-15' }, { delivery_date: '2026-12-01' }],
    [{ billing_month: '2026-10-01' }],
    '2026-12'
  );
  assert.deepEqual(months, ['2026-12', '2026-11', '2026-10']);
});

test('answerFromGroundedData answers customer & pause queries and refuses unknown names', () => {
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
        month: 'December 2026',
        deliveredDays: 10,
        totalLitres: 10,
        pausedDays: 0,
        missedDays: 0,
        totalAmount: 560,
        formulaText: '10 days × 1 L × ₹56 = ₹560',
        status: 'pending',
      },
    ],
    selectedMonthKey: '2026-12',
  };

  const pauseReply = answerFromGroundedData('Which customers have paused deliveries?', context);
  assert.match(pauseReply.answer, /Khan/);

  const unknownReply = answerFromGroundedData("What is Elon Musk's milk bill?", context);
  assert.match(unknownReply.answer, /No matching data found/);
});
