export const DEFAULT_MILK_PRICE = 56;
export const BILLING_CYCLE_MIN_DAYS = 15;

export const BILL_STATUS_LABELS = {
  in_progress: 'In Progress',
  pending_approval: 'Pending Approval',
  approved: 'Approved',
  paid: 'Paid',
};

function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isDatePausedForCustomer(customerId, dateStr, pauses = []) {
  return pauses.some(
    (p) =>
      p.customer_id === customerId &&
      dateStr >= p.start_date &&
      dateStr <= p.end_date
  );
}

/**
 * Returns the 15-day billing cycle boundaries for a given monthKey ('YYYY-MM')
 * and cycle number (1 = Day 1-15, 2 = Day 16-30/31).
 */
export function getBillingPeriodBounds(monthKey, cycle = 1) {
  const [y, m] = String(monthKey).split('-').map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const normalizedCycle = Number(cycle) === 2 ? 2 : 1;

  if (normalizedCycle === 1) {
    return {
      monthKey,
      cycle: 1,
      periodStart: `${monthKey}-01`,
      periodEnd: `${monthKey}-15`,
      periodLabel: 'Day 1–15',
      periodDays: 15,
    };
  }

  return {
    monthKey,
    cycle: 2,
    periodStart: `${monthKey}-16`,
    periodEnd: `${monthKey}-${String(lastDay).padStart(2, '0')}`,
    periodLabel: `Day 16–${lastDay}`,
    periodDays: lastDay - 15,
  };
}

export function getCycleForDate(dateStr) {
  const day = Number(String(dateStr).slice(8, 10));
  return {
    monthKey: String(dateStr).slice(0, 7),
    cycle: day <= 15 ? 1 : 2,
  };
}

function getDueDateForPeriod(periodEnd) {
  const [y, m, d] = periodEnd.split('-').map(Number);
  const dt = new Date(y, m - 1, d + 5);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

/**
 * Computes a customer's 15-day billing period summary from actual completed
 * delivery records inside that period.
 *
 * Rules:
 * - Counts ONLY completed deliveries ('completed' / 'delivered')
 * - Excludes paused dates (status === 'paused' or inside pauses[])
 * - Excludes not_delivered / missed / pending deliveries
 * - Prevents duplicate charging by deduplicating (customer_id + delivery_date)
 * - Enforces 15-day completion before approval is allowed:
 *   1. in_progress       - 15-day period is not completed yet
 *   2. pending_approval  - 15 days completed and ready for Admin approval
 *   3. approved          - Admin approved the bill (not yet Paid)
 *   4. paid              - Admin confirmed payment received
 */
export function calculateCustomerPeriodBill({
  customer,
  subscription,
  deliveries = [],
  pauses = [],
  monthKey,
  cycle = 1,
  milkPrice = DEFAULT_MILK_PRICE,
  storedBill = null,
  referenceDate = getLocalTodayIso(),
}) {
  const bounds = getBillingPeriodBounds(monthKey, cycle);
  const effectivePrice = Number(
    storedBill?.milk_price ??
      subscription?.milk_price ??
      milkPrice ??
      DEFAULT_MILK_PRICE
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
    if (!d.delivery_date) return;
    if (d.delivery_date < bounds.periodStart || d.delivery_date > bounds.periodEnd) {
      return;
    }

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

    if (
      d.status === 'not_delivered' ||
      d.status === 'missed' ||
      d.status === 'cancelled'
    ) {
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

  const resolvedDays = completedDays + pausedDays + missedDays;
  const requiredDays = Math.min(BILLING_CYCLE_MIN_DAYS, bounds.periodDays);
  const isPeriodComplete =
    resolvedDays >= bounds.periodDays ||
    (completedDays >= requiredDays) ||
    referenceDate > bounds.periodEnd;

  let paymentStatus = 'in_progress';
  if (isPeriodComplete) {
    const storedStatus = storedBill?.payment_status;
    if (storedStatus === 'paid') {
      paymentStatus = 'paid';
    } else if (storedStatus === 'approved') {
      paymentStatus = 'approved';
    } else {
      paymentStatus = 'pending_approval';
    }
  }

  const canApprove = isPeriodComplete && paymentStatus === 'pending_approval';
  const canMarkPaid =
    isPeriodComplete && paymentStatus === 'approved' && totalAmount > 0;

  const baseMonthName = new Date(`${monthKey}-01T00:00:00`).toLocaleDateString(
    'en-IN',
    { month: 'long', year: 'numeric' }
  );
  const monthLabel = `${baseMonthName} (${bounds.periodLabel})`;

  const formulaText =
    completedDays > 0 &&
    dailyQty > 0 &&
    Math.abs(totalLitres - completedDays * dailyQty) < 0.01
      ? `${completedDays} days × ${dailyQty} L × ₹${effectivePrice} = ₹${totalAmount.toLocaleString('en-IN')}`
      : `${totalLitres} L × ₹${effectivePrice} = ₹${totalAmount.toLocaleString('en-IN')}`;

  return {
    id: storedBill?.id || `calc-${monthKey}-c${bounds.cycle}-${customer.id}`,
    isPersistedBill: Boolean(storedBill?.id),
    customerId: customer.id,
    customerName: customer.name,
    dailyQuantity: dailyQty,
    monthKey,
    cycle: bounds.cycle,
    billingMonthDate: `${monthKey}-01`,
    periodStart: bounds.periodStart,
    periodEnd: bounds.periodEnd,
    periodLabel: bounds.periodLabel,
    periodDays: bounds.periodDays,
    monthLabel,
    milkPrice: effectivePrice,
    completedDays,
    pausedDays,
    missedDays,
    pendingDays,
    resolvedDays,
    totalLitres,
    totalAmount,
    formulaText,
    duplicatesPrevented,
    isPeriodComplete,
    canApprove,
    canMarkPaid,
    paymentStatus,
    statusLabel: BILL_STATUS_LABELS[paymentStatus] || paymentStatus,
    approvedAt: storedBill?.approved_at || null,
    approvedBy: storedBill?.approved_by || null,
    approvedByName: storedBill?.approved_by_name || '',
    paidAt: storedBill?.paid_at || null,
    paidBy: storedBill?.paid_by || null,
    paidByName: storedBill?.paid_by_name || '',
    dueDate: storedBill?.due_date || getDueDateForPeriod(bounds.periodEnd),
  };
}

/**
 * Legacy-compatible wrapper defaulting to the requested cycle (or full month if cycle omitted
 * by external callers), while period billing uses calculateCustomerPeriodBill.
 */
export function calculateCustomerMonthlyBill(params) {
  return calculateCustomerPeriodBill({
    ...params,
    cycle: params.cycle ?? 1,
  });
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

export function extractBillingPeriods(
  deliveries = [],
  bills = [],
  fallbackDate = getLocalTodayIso()
) {
  const seen = new Map();
  const addPeriod = (monthKey, cycle) => {
    if (!monthKey) return;
    const c = Number(cycle) === 2 ? 2 : 1;
    const key = `${monthKey}-C${c}`;
    if (!seen.has(key)) {
      const bounds = getBillingPeriodBounds(monthKey, c);
      seen.set(key, { key, monthKey, cycle: c, ...bounds });
    }
  };

  if (fallbackDate) {
    const current = getCycleForDate(fallbackDate);
    addPeriod(current.monthKey, current.cycle);
    if (current.cycle === 2) addPeriod(current.monthKey, 1);
  }
  deliveries.forEach((d) => {
    if (d.delivery_date?.length >= 10) {
      const { monthKey, cycle } = getCycleForDate(d.delivery_date);
      addPeriod(monthKey, cycle);
    }
  });
  bills.forEach((b) => {
    if (b.billing_month?.length >= 7) {
      addPeriod(String(b.billing_month).slice(0, 7), b.billing_cycle || 1);
    }
  });

  return Array.from(seen.values()).sort((a, b) =>
    a.monthKey !== b.monthKey
      ? b.monthKey.localeCompare(a.monthKey)
      : b.cycle - a.cycle
  );
}
