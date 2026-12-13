export const DEFAULT_MILK_PRICE = 56;

export function isDatePausedForCustomer(customerId, dateStr, pauses = []) {
  return pauses.some(
    (p) =>
      p.customer_id === customerId &&
      dateStr >= p.start_date &&
      dateStr <= p.end_date
  );
}

/**
 * Computes a customer's monthly bill from actual completed delivery records.
 * Formula: Total Bill = Total Completed Litres x Milk Price
 *
 * Rules:
 * - Counts ONLY completed deliveries (status === 'completed')
 * - Excludes paused dates (status === 'paused' or inside pauses[])
 * - Excludes not_delivered / pending deliveries
 * - Prevents duplicate billing by deduplicating (customer_id + delivery_date)
 */
export function calculateCustomerMonthlyBill({
  customer,
  subscription,
  deliveries = [],
  pauses = [],
  monthKey, // 'YYYY-MM'
  milkPrice = DEFAULT_MILK_PRICE,
  storedBill = null,
}) {
  const effectivePrice = Number(
    storedBill?.milk_price ?? subscription?.milk_price ?? milkPrice ?? DEFAULT_MILK_PRICE
  );
  const dailyQty = Number(subscription?.daily_quantity ?? 0);

  const seenDates = new Set();
  let duplicatesPrevented = 0;
  let completedDays = 0;
  let pausedDays = 0;
  let missedDays = 0;
  let pendingDays = 0;
  let totalLitres = 0;
  let totalAmount = 0;

  deliveries.forEach((d) => {
    if (d.customer_id !== customer.id) return;
    if (!d.delivery_date || !d.delivery_date.startsWith(monthKey)) return;

    if (seenDates.has(d.delivery_date)) {
      duplicatesPrevented += 1;
      return;
    }
    seenDates.add(d.delivery_date);

    if (
      d.status === 'paused' ||
      isDatePausedForCustomer(customer.id, d.delivery_date, pauses)
    ) {
      pausedDays += 1;
      return;
    }

    if (d.status === 'not_delivered' || d.status === 'missed') {
      missedDays += 1;
      return;
    }

    if (d.status === 'pending') {
      pendingDays += 1;
      return;
    }

    if (d.status === 'completed' || d.status === 'delivered') {
      const qty = Number(d.quantity || 0);
      if (qty <= 0) return;
      const unitRate = Number(d.unit_price || effectivePrice);
      completedDays += 1;
      totalLitres = Number((totalLitres + qty).toFixed(2));
      totalAmount = Number((totalAmount + qty * unitRate).toFixed(2));
    }
  });

  const monthLabel = new Date(`${monthKey}-01T00:00:00`).toLocaleDateString(
    'en-IN',
    { month: 'long', year: 'numeric' }
  );

  const formulaText =
    completedDays > 0 &&
    dailyQty > 0 &&
    Math.abs(totalLitres - completedDays * dailyQty) < 0.01
      ? `${completedDays} days × ${dailyQty} L × ₹${effectivePrice} = ₹${totalAmount.toLocaleString('en-IN')}`
      : `${totalLitres} L × ₹${effectivePrice} = ₹${totalAmount.toLocaleString('en-IN')}`;

  return {
    id: storedBill?.id || `calc-${monthKey}-${customer.id}`,
    isPersistedBill: Boolean(storedBill?.id),
    customerId: customer.id,
    customerName: customer.name,
    dailyQuantity: dailyQty,
    monthKey,
    billingMonthDate: `${monthKey}-01`,
    monthLabel,
    milkPrice: effectivePrice,
    completedDays,
    pausedDays,
    missedDays,
    pendingDays,
    totalLitres,
    totalAmount,
    formulaText,
    duplicatesPrevented,
    paymentStatus: storedBill?.payment_status || 'pending',
    dueDate: storedBill?.due_date || getDueDateForMonth(monthKey),
  };
}

function getDueDateForMonth(monthKey) {
  const [y, m] = monthKey.split('-').map(Number);
  const nextMonth = m === 12 ? 1 : m + 1;
  const nextYear = m === 12 ? y + 1 : y;
  return `${nextYear}-${String(nextMonth).padStart(2, '0')}-05`;
}

export function extractBillingMonths(deliveries = [], bills = [], fallbackMonth) {
  const set = new Set();
  if (fallbackMonth) set.add(fallbackMonth);
  deliveries.forEach((d) => {
    if (d.delivery_date?.length >= 7) set.add(d.delivery_date.slice(0, 7));
  });
  bills.forEach((b) => {
    if (b.billing_month?.length >= 7) set.add(b.billing_month.slice(0, 7));
  });
  return Array.from(set).sort((a, b) => b.localeCompare(a));
}
