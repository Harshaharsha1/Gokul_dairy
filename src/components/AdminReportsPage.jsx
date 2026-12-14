import { useMemo, useState } from 'react';
import {
  FileBarChart2,
  Download,
  CalendarDays,
  Receipt,
  IndianRupee,
  Clock,
  XCircle,
  PauseCircle,
} from 'lucide-react';
import {
  BILL_STATUS_LABELS,
  calculateCustomerPeriodBill,
  extractBillingPeriods,
} from '../utils/billingCalculator';
import { todayIsoDate } from '../services/dairyService';

const REPORT_TABS = [
  { id: 'daily', label: 'Daily Delivery', icon: CalendarDays },
  { id: 'fifteen_day', label: '15-Day Billing', icon: Receipt },
  { id: 'monthly_billing', label: 'Monthly Billing', icon: FileBarChart2 },
  { id: 'monthly_collection', label: 'Payment Collection', icon: IndianRupee },
  { id: 'pending_payments', label: 'Pending Payments', icon: Clock },
  { id: 'missed', label: 'Missed Deliveries', icon: XCircle },
  { id: 'paused', label: 'Paused Deliveries', icon: PauseCircle },
];

function downloadCsvFile(filename, header, rows) {
  const csv = [header, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function AdminReportsPage({
  data,
  availableMonths,
  selectedMonthKey,
  onMonthChange,
  selectedCycle,
  onCycleChange,
}) {
  const [activeTab, setActiveTab] = useState('daily');
  const [reportDate, setReportDate] = useState(todayIsoDate());

  const custById = useMemo(
    () => new Map(data.customers.map((c) => [c.id, c])),
    [data.customers]
  );
  const staffById = useMemo(
    () => new Map(data.deliveryStaff.map((s) => [s.id, s])),
    [data.deliveryStaff]
  );
  const subByCust = useMemo(
    () => new Map(data.subscriptions.map((s) => [s.customer_id, s])),
    [data.subscriptions]
  );

  const storedBillMap = useMemo(
    () =>
      new Map(
        data.bills.map((b) => [
          `${b.customer_id}-${String(b.billing_month).slice(0, 7)}-C${Number(b.billing_cycle || 1)}`,
          b,
        ])
      ),
    [data.bills]
  );

  // 1. Daily delivery report
  const dailyRows = useMemo(
    () =>
      data.deliveries.filter((d) =>
        reportDate ? d.delivery_date === reportDate : true
      ),
    [data.deliveries, reportDate]
  );
  const dailySummary = useMemo(() => {
    let completed = 0;
    let missed = 0;
    let paused = 0;
    let pending = 0;
    let litres = 0;
    dailyRows.forEach((d) => {
      if (d.status === 'completed' || d.status === 'delivered') {
        completed += 1;
        litres += Number(d.quantity || 0);
      } else if (['not_delivered', 'missed', 'cancelled'].includes(d.status)) {
        missed += 1;
      } else if (d.status === 'paused') {
        paused += 1;
      } else {
        pending += 1;
      }
    });
    return { completed, missed, paused, pending, litres: Number(litres.toFixed(2)) };
  }, [dailyRows]);

  // 2. 15-day billing report
  const fifteenDayBills = useMemo(
    () =>
      data.customers.map((customer) =>
        calculateCustomerPeriodBill({
          customer,
          subscription: subByCust.get(customer.id),
          deliveries: data.deliveries,
          pauses: data.pauses,
          monthKey: selectedMonthKey,
          cycle: selectedCycle,
          milkPrice: data.milkPrice,
          storedBill:
            storedBillMap.get(`${customer.id}-${selectedMonthKey}-C${selectedCycle}`) ||
            null,
        })
      ),
    [data.customers, data.deliveries, data.pauses, data.milkPrice, subByCust, storedBillMap, selectedMonthKey, selectedCycle]
  );

  // 3. Monthly customer billing report (combines Day 1-15 & Day 16-30/31)
  const monthlyCustomerSummary = useMemo(() => {
    return data.customers.map((customer) => {
      const c1 = calculateCustomerPeriodBill({
        customer,
        subscription: subByCust.get(customer.id),
        deliveries: data.deliveries,
        pauses: data.pauses,
        monthKey: selectedMonthKey,
        cycle: 1,
        milkPrice: data.milkPrice,
        storedBill: storedBillMap.get(`${customer.id}-${selectedMonthKey}-C1`) || null,
      });
      const c2 = calculateCustomerPeriodBill({
        customer,
        subscription: subByCust.get(customer.id),
        deliveries: data.deliveries,
        pauses: data.pauses,
        monthKey: selectedMonthKey,
        cycle: 2,
        milkPrice: data.milkPrice,
        storedBill: storedBillMap.get(`${customer.id}-${selectedMonthKey}-C2`) || null,
      });
      return {
        customerId: customer.id,
        customerName: customer.name,
        c1Amount: c1.totalAmount,
        c1Status: c1.statusLabel,
        c2Amount: c2.totalAmount,
        c2Status: c2.statusLabel,
        completedDays: c1.completedDays + c2.completedDays,
        pausedDays: c1.pausedDays + c2.pausedDays,
        missedDays: c1.missedDays + c2.missedDays,
        totalLitres: Number((c1.totalLitres + c2.totalLitres).toFixed(2)),
        totalAmount: Number((c1.totalAmount + c2.totalAmount).toFixed(2)),
      };
    });
  }, [data.customers, data.deliveries, data.pauses, data.milkPrice, subByCust, storedBillMap, selectedMonthKey]);

  // 4. Monthly payment collection report
  const monthlyPayments = useMemo(
    () =>
      data.payments.filter((p) =>
        String(p.paid_at).slice(0, 7) === selectedMonthKey
      ),
    [data.payments, selectedMonthKey]
  );
  const monthlyCollectionTotal = useMemo(
    () => monthlyPayments.reduce((s, p) => s + Number(p.amount || 0), 0),
    [monthlyPayments]
  );

  // 5. Pending payment report across all completed 15-day periods
  const allCompletedPendingBills = useMemo(() => {
    const periods = extractBillingPeriods(data.deliveries, data.bills, todayIsoDate());
    const items = [];
    periods.forEach((p) => {
      data.customers.forEach((customer) => {
        const calc = calculateCustomerPeriodBill({
          customer,
          subscription: subByCust.get(customer.id),
          deliveries: data.deliveries,
          pauses: data.pauses,
          monthKey: p.monthKey,
          cycle: p.cycle,
          milkPrice: data.milkPrice,
          storedBill: storedBillMap.get(`${customer.id}-${p.key}`) || null,
        });
        if (
          calc.isPeriodComplete &&
          calc.totalAmount > 0 &&
          calc.paymentStatus !== 'paid'
        ) {
          items.push(calc);
        }
      });
    });
    return items;
  }, [data.customers, data.deliveries, data.pauses, data.bills, data.milkPrice, subByCust, storedBillMap]);

  // 6. Missed delivery report
  const missedDeliveries = useMemo(
    () =>
      data.deliveries.filter((d) =>
        ['not_delivered', 'missed', 'cancelled'].includes(d.status)
      ),
    [data.deliveries]
  );

  // 7. Paused delivery report
  const pausedDeliveries = useMemo(
    () => data.deliveries.filter((d) => d.status === 'paused'),
    [data.deliveries]
  );

  function exportActiveReport() {
    if (activeTab === 'daily') {
      downloadCsvFile(
        `daily-delivery-report-${reportDate || 'all'}.csv`,
        ['Date', 'Customer', 'Staff', 'Quantity (L)', 'Status'],
        dailyRows.map((d) => [
          d.delivery_date,
          custById.get(d.customer_id)?.name || 'Customer',
          staffById.get(d.staff_id)?.full_name || 'Unassigned',
          d.quantity,
          d.status,
        ])
      );
    } else if (activeTab === 'fifteen_day') {
      downloadCsvFile(
        `15day-billing-report-${selectedMonthKey}-c${selectedCycle}.csv`,
        ['Customer', 'Period', 'Completed Days', 'Paused Days', 'Missed Days', 'Litres', 'Amount', 'Status'],
        fifteenDayBills.map((b) => [
          b.customerName,
          b.periodLabel,
          b.completedDays,
          b.pausedDays,
          b.missedDays,
          b.totalLitres,
          b.totalAmount,
          b.statusLabel,
        ])
      );
    } else if (activeTab === 'monthly_billing') {
      downloadCsvFile(
        `monthly-customer-billing-${selectedMonthKey}.csv`,
        ['Customer', 'Day 1-15 (INR)', 'Day 1-15 Status', 'Day 16-30/31 (INR)', 'Day 16-30/31 Status', 'Completed Days', 'Total Litres', 'Monthly Total (INR)'],
        monthlyCustomerSummary.map((r) => [
          r.customerName,
          r.c1Amount,
          r.c1Status,
          r.c2Amount,
          r.c2Status,
          r.completedDays,
          r.totalLitres,
          r.totalAmount,
        ])
      );
    } else if (activeTab === 'monthly_collection') {
      downloadCsvFile(
        `payment-collection-${selectedMonthKey}.csv`,
        ['Paid Date', 'Customer', 'Method', 'Reference No', 'Amount (INR)'],
        monthlyPayments.map((p) => [
          String(p.paid_at).slice(0, 10),
          custById.get(p.customer_id)?.name || 'Customer',
          p.payment_method,
          p.reference_no || '',
          p.amount,
        ])
      );
    } else if (activeTab === 'pending_payments') {
      downloadCsvFile(
        'pending-payments-report.csv',
        ['Customer', 'Period', 'Due Date', 'Litres', 'Amount (INR)', 'Status'],
        allCompletedPendingBills.map((b) => [
          b.customerName,
          b.monthLabel,
          b.dueDate,
          b.totalLitres,
          b.totalAmount,
          b.statusLabel,
        ])
      );
    } else if (activeTab === 'missed') {
      downloadCsvFile(
        'missed-deliveries-report.csv',
        ['Date', 'Customer', 'Staff', 'Status', 'Notes'],
        missedDeliveries.map((d) => [
          d.delivery_date,
          custById.get(d.customer_id)?.name || 'Customer',
          staffById.get(d.staff_id)?.full_name || 'Unassigned',
          d.status,
          d.notes || '',
        ])
      );
    } else if (activeTab === 'paused') {
      downloadCsvFile(
        'paused-deliveries-report.csv',
        ['Customer', 'Start Date', 'End Date', 'Reason', 'Status'],
        data.pauses.map((p) => [
          custById.get(p.customer_id)?.name || 'Customer',
          p.start_date,
          p.end_date,
          p.reason || '',
          p.status,
        ])
      );
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Dairy Operations &amp; Financial Reports
            </h3>
            <p className="text-xs text-slate-500">
              All figures computed live from verified Supabase delivery, pause, bill, and payment records
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {activeTab === 'daily' ? (
              <input
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
              />
            ) : (
              <>
                <select
                  value={selectedMonthKey}
                  onChange={(e) => onMonthChange(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
                >
                  {availableMonths.map((mk) => (
                    <option key={mk} value={mk}>
                      {mk}
                    </option>
                  ))}
                </select>
                {activeTab === 'fifteen_day' && (
                  <select
                    value={selectedCycle}
                    onChange={(e) => onCycleChange(Number(e.target.value))}
                    className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
                  >
                    <option value={1}>Day 1–15</option>
                    <option value={2}>Day 16–30/31</option>
                  </select>
                )}
              </>
            )}
            <button
              type="button"
              onClick={exportActiveReport}
              className="inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800"
            >
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Report Tabs */}
        <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-100 pb-4">
          {REPORT_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'bg-green-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-green-50 hover:text-green-700'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 1. Daily Delivery Report */}
        {activeTab === 'daily' && (
          <div className="mt-5 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
              <div className="rounded-xl border border-green-100 bg-green-50 p-3">
                <p className="text-[11px] font-semibold text-green-800">Completed</p>
                <p className="text-xl font-black text-green-800">{dailySummary.completed}</p>
              </div>
              <div className="rounded-xl border border-red-100 bg-red-50 p-3">
                <p className="text-[11px] font-semibold text-red-700">Missed</p>
                <p className="text-xl font-black text-red-700">{dailySummary.missed}</p>
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50 p-3">
                <p className="text-[11px] font-semibold text-amber-800">Paused</p>
                <p className="text-xl font-black text-amber-800">{dailySummary.paused}</p>
              </div>
              <div className="rounded-xl border border-sky-100 bg-sky-50 p-3">
                <p className="text-[11px] font-semibold text-sky-800">Pending</p>
                <p className="text-xl font-black text-sky-800">{dailySummary.pending}</p>
              </div>
              <div className="rounded-xl border border-green-100 bg-white p-3">
                <p className="text-[11px] font-semibold text-slate-500">Total Litres</p>
                <p className="text-xl font-black text-slate-900">{dailySummary.litres} L</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                    <th className="py-2.5 pr-4">Date</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Staff</th>
                    <th className="py-2.5 pr-4">Litres</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {dailyRows.map((d) => (
                    <tr key={d.id}>
                      <td className="py-2.5 pr-4 text-xs">{d.delivery_date}</td>
                      <td className="py-2.5 pr-4 font-semibold">{custById.get(d.customer_id)?.name || 'Customer'}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{staffById.get(d.staff_id)?.full_name || 'Unassigned'}</td>
                      <td className="py-2.5 pr-4 font-semibold">{d.quantity} L</td>
                      <td className="py-2.5 text-xs uppercase font-semibold">{d.status.replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 2. 15-Day Billing Report */}
        {activeTab === 'fifteen_day' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Period</th>
                  <th className="py-2.5 pr-4">Completed Days</th>
                  <th className="py-2.5 pr-4">Excluded (P/M)</th>
                  <th className="py-2.5 pr-4">Litres</th>
                  <th className="py-2.5 pr-4">Amount</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {fifteenDayBills.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 font-semibold">{b.customerName}</td>
                    <td className="py-2.5 pr-4 text-xs">{b.periodLabel}</td>
                    <td className="py-2.5 pr-4">{b.completedDays}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">{b.pausedDays} / {b.missedDays}</td>
                    <td className="py-2.5 pr-4 font-semibold">{b.totalLitres} L</td>
                    <td className="py-2.5 pr-4 font-bold text-green-800">₹{b.totalAmount.toLocaleString('en-IN')}</td>
                    <td className="py-2.5 text-xs font-semibold">{BILL_STATUS_LABELS[b.paymentStatus]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 3. Monthly Customer Billing Report */}
        {activeTab === 'monthly_billing' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Day 1–15</th>
                  <th className="py-2.5 pr-4">Day 16–30/31</th>
                  <th className="py-2.5 pr-4">Completed Days</th>
                  <th className="py-2.5 pr-4">Total Litres</th>
                  <th className="py-2.5">Monthly Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlyCustomerSummary.map((r) => (
                  <tr key={r.customerId}>
                    <td className="py-2.5 pr-4 font-semibold">{r.customerName}</td>
                    <td className="py-2.5 pr-4 text-xs">₹{r.c1Amount.toLocaleString('en-IN')} ({r.c1Status})</td>
                    <td className="py-2.5 pr-4 text-xs">₹{r.c2Amount.toLocaleString('en-IN')} ({r.c2Status})</td>
                    <td className="py-2.5 pr-4">{r.completedDays} days</td>
                    <td className="py-2.5 pr-4 font-semibold">{r.totalLitres} L</td>
                    <td className="py-2.5 font-bold text-green-800">₹{r.totalAmount.toLocaleString('en-IN')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 4. Monthly Payment Collection Report */}
        {activeTab === 'monthly_collection' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-green-100 bg-green-50 p-4 text-sm font-bold text-green-900">
              Total Collected in {selectedMonthKey}: ₹{monthlyCollectionTotal.toLocaleString('en-IN')} ({monthlyPayments.length} payment(s))
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                    <th className="py-2.5 pr-4">Paid Date</th>
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 pr-4">Reference</th>
                    <th className="py-2.5">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {monthlyPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 text-xs">{String(p.paid_at).slice(0, 10)}</td>
                      <td className="py-2.5 pr-4 font-semibold">{custById.get(p.customer_id)?.name || 'Customer'}</td>
                      <td className="py-2.5 pr-4 text-xs">{p.payment_method}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs">{p.reference_no || '—'}</td>
                      <td className="py-2.5 font-bold text-green-700">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. Pending Payment Report */}
        {activeTab === 'pending_payments' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900">
              Total Unpaid Across Completed 15-Day Periods: ₹{allCompletedPendingBills.reduce((s, b) => s + b.totalAmount, 0).toLocaleString('en-IN')} ({allCompletedPendingBills.length} bill(s))
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Billing Period</th>
                    <th className="py-2.5 pr-4">Due Date</th>
                    <th className="py-2.5 pr-4">Litres</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allCompletedPendingBills.map((b) => (
                    <tr key={b.id}>
                      <td className="py-2.5 pr-4 font-semibold">{b.customerName}</td>
                      <td className="py-2.5 pr-4 text-xs">{b.monthLabel}</td>
                      <td className="py-2.5 pr-4 text-xs">{b.dueDate}</td>
                      <td className="py-2.5 pr-4 font-semibold">{b.totalLitres} L</td>
                      <td className="py-2.5 pr-4 font-bold text-amber-900">₹{b.totalAmount.toLocaleString('en-IN')}</td>
                      <td className="py-2.5 text-xs font-semibold">{b.statusLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 6. Missed Delivery Report */}
        {activeTab === 'missed' && (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">Date</th>
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Staff</th>
                  <th className="py-2.5 pr-4">Status</th>
                  <th className="py-2.5">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {missedDeliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="py-2.5 pr-4 text-xs">{d.delivery_date}</td>
                    <td className="py-2.5 pr-4 font-semibold">{custById.get(d.customer_id)?.name || 'Customer'}</td>
                    <td className="py-2.5 pr-4 text-xs text-slate-600">{staffById.get(d.staff_id)?.full_name || 'Unassigned'}</td>
                    <td className="py-2.5 pr-4 text-xs font-semibold text-red-700 uppercase">{d.status.replace('_', ' ')}</td>
                    <td className="py-2.5 text-xs text-slate-500">{d.notes || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 7. Paused Delivery Report */}
        {activeTab === 'paused' && (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-bold text-amber-900">
              {data.pauses.length} pause window(s) • {pausedDeliveries.length} paused delivery day(s) excluded from billing
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                    <th className="py-2.5 pr-4">Customer</th>
                    <th className="py-2.5 pr-4">Pause Window</th>
                    <th className="py-2.5 pr-4">Reason</th>
                    <th className="py-2.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.pauses.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2.5 pr-4 font-semibold">{custById.get(p.customer_id)?.name || 'Customer'}</td>
                      <td className="py-2.5 pr-4 text-xs">{p.start_date} to {p.end_date}</td>
                      <td className="py-2.5 pr-4 text-xs text-slate-600">{p.reason || '—'}</td>
                      <td className="py-2.5 text-xs font-semibold uppercase">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
