import { useCallback, useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  PauseCircle,
  PlayCircle,
  CalendarDays,
  Receipt,
  Droplets,
  IndianRupee,
  CheckCircle2,
  AlertCircle,
  Loader2,
  MapPin,
  Phone,
  Edit3,
  Save,
  Download,
} from 'lucide-react';
import RoleLayout from '../components/RoleLayout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { dairyService, todayIsoDate, addDaysIso } from '../services/dairyService';
import {
  calculateCustomerPeriodBill,
  extractBillingPeriods,
} from '../utils/billingCalculator';

const CUSTOMER_NAV = [
  { to: '/customer', label: 'Customer Home', icon: LayoutDashboard, end: true },
  { to: '/customer/profile', label: 'Profile & Address', icon: User },
  { to: '/customer/schedule', label: 'Pause / Resume', icon: PauseCircle },
  { to: '/customer/history', label: 'Delivery History', icon: CalendarDays },
  { to: '/customer/bills', label: 'Monthly Bills', icon: Receipt },
];

export default function CustomerPortal() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await dairyService.fetchCustomerPortal(user.id);
      setData(res);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load customer dashboard.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const currentToday = todayIsoDate();

  const monthlyBillsComputed = useMemo(() => {
    if (!data?.customer) return [];
    const periods = extractBillingPeriods(
      data.deliveries,
      data.bills,
      currentToday
    );
    const storedByPeriod = new Map(
      (data.bills || []).map((b) => [
        `${String(b.billing_month).slice(0, 7)}-C${Number(b.billing_cycle || 1)}`,
        b,
      ])
    );

    return periods.map((p) =>
      calculateCustomerPeriodBill({
        customer: data.customer,
        subscription: data.subscription,
        deliveries: data.deliveries,
        pauses: data.pauses,
        monthKey: p.monthKey,
        cycle: p.cycle,
        milkPrice: data.milkPrice,
        storedBill: storedByPeriod.get(p.key) || null,
      })
    );
  }, [data, currentToday]);

  const currentBill = monthlyBillsComputed[0] || null;
  const previousBills = monthlyBillsComputed.slice(1);

  return (
    <RoleLayout
      roleTitle="Customer Portal"
      roleSubtitle="Manage your daily milk subscription, pause dates, delivery history & bills"
      navItems={CUSTOMER_NAV}
    >
      {errorMsg && (
        <div
          role="alert"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
        >
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-800"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {successMsg}
          </span>
          <button
            type="button"
            onClick={() => setSuccessMsg('')}
            className="text-xs font-bold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-green-100 bg-white p-12">
          <Loader2 className="h-6 w-6 animate-spin text-green-700" />
          <span className="ml-3 text-sm font-semibold text-slate-600">
            Loading your dairy account from Supabase...
          </span>
        </div>
      ) : !data?.customer ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          No household record is linked to your profile yet. Ask your Admin to
          link or activate your household account.
        </div>
      ) : (
        <Routes>
          <Route
            index
            element={
              <CustomerHome
                data={data}
                currentBill={currentBill}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="profile"
            element={
              <CustomerProfilePage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="schedule"
            element={
              <CustomerSchedulePage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="history"
            element={<CustomerHistoryPage deliveries={data.deliveries} />}
          />
          <Route
            path="bills"
            element={
              <CustomerBillsPage
                customerName={data.customer.name}
                currentBill={currentBill}
                previousBills={previousBills}
                deliveries={data.deliveries}
                payments={data.payments}
              />
            }
          />
          <Route path="*" element={<Navigate to="/customer" replace />} />
        </Routes>
      )}
    </RoleLayout>
  );
}

function CustomerHome({ data, currentBill, onSuccess, onError, onReload }) {
  const { customer, subscription, milkPrice, deliveries, pauses } = data;
  const [busy, setBusy] = useState(false);

  const today = todayIsoDate();
  const todayDelivery = deliveries.find((d) => d.delivery_date === today);
  const activePause = pauses.find(
    (p) => p.status === 'active' && today >= p.start_date && today <= p.end_date
  );
  const upcomingPause = pauses.find(
    (p) => p.status === 'active' && p.start_date > today
  );
  const isPausedNow =
    subscription?.status === 'paused' || Boolean(activePause);

  async function handleQuickResume() {
    setBusy(true);
    onError('');
    try {
      await dairyService.resumeCustomerDelivery(
        customer.id,
        subscription?.daily_quantity || 1
      );
      onSuccess('Milk delivery resumed! Your daily subscription is now active.');
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Welcome Card */}
      <div className="flex flex-col justify-between gap-4 rounded-2xl border border-green-100 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-bold text-slate-900">
              Welcome, {customer.name}
            </h2>
            <span
              className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
                isPausedNow
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-green-100 text-green-700'
              }`}
            >
              {isPausedNow ? 'paused' : subscription?.status || 'active'}
            </span>
            {customer.is_demo && (
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                Demonstration Data
              </span>
            )}
          </div>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
            <MapPin className="h-3.5 w-3.5 text-green-700" />
            {customer.address} ({customer.route_name})
          </p>
        </div>

        {(isPausedNow || upcomingPause) && (
          <button
            type="button"
            disabled={busy}
            onClick={handleQuickResume}
            className="inline-flex items-center gap-2 rounded-xl bg-green-700 px-4 py-2.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            <PlayCircle className="h-4 w-4" />
            {busy
              ? 'Resuming...'
              : isPausedNow
                ? 'Resume Milk Delivery'
                : 'Cancel Scheduled Pause'}
          </button>
        )}
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Daily Milk Quantity"
          value={`${subscription?.daily_quantity ?? 0} L / day`}
          subtitle={subscription?.milk_type || 'Fresh Farm Milk'}
          icon={Droplets}
          tone="emerald"
        />
        <StatCard
          title="Milk Price"
          value={`₹${milkPrice} / Litre`}
          subtitle="Current subscription rate"
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          title="Running 15-Day Bill"
          value={`₹${(currentBill?.totalAmount ?? 0).toLocaleString('en-IN')}`}
          subtitle={`${currentBill?.periodLabel || 'Day 1–15'} • ${currentBill?.totalLitres ?? 0} L (${currentBill?.completedDays ?? 0} days)`}
          badge={currentBill?.statusLabel || 'In Progress'}
          icon={Receipt}
          tone="sky"
        />
        <StatCard
          title="Today's Status"
          value={
            todayDelivery
              ? todayDelivery.status.replace('_', ' ').toUpperCase()
              : isPausedNow
                ? 'PAUSED'
                : 'SCHEDULED'
          }
          subtitle={
            activePause
              ? `Pause: ${activePause.start_date} to ${activePause.end_date}`
              : upcomingPause
                ? `Scheduled pause: ${upcomingPause.start_date} to ${upcomingPause.end_date}`
                : customer.delivery_slot
          }
          icon={CheckCircle2}
          tone={isPausedNow ? 'amber' : 'emerald'}
        />
      </div>

      {/* Running Bill Formula Card */}
      {currentBill && (
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">
            {currentBill.monthLabel} — Running Bill Calculation
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Formula: Total Bill = Total Completed Litres × Milk Price (paused &amp;
            uncompleted days excluded)
          </p>
          <div className="mt-4 grid gap-4 rounded-xl border border-green-100 bg-green-50/70 p-4 sm:grid-cols-4">
            <div>
              <p className="text-xs font-medium text-green-800">
                Completed Days
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {currentBill.completedDays} days
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-green-800">
                Excluded (Paused / Missed)
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {currentBill.pausedDays} / {currentBill.missedDays}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-green-800">
                Total Litres Delivered
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                {currentBill.totalLitres} L
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium text-green-800">
                Running Total
              </p>
              <p className="mt-1 text-2xl font-extrabold text-green-800">
                ₹{currentBill.totalAmount.toLocaleString('en-IN')}
              </p>
              <p className="text-[11px] font-medium text-green-700">
                {currentBill.formulaText}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CustomerProfilePage({ data, onSuccess, onError, onReload }) {
  const { customer, subscription, milkPrice } = data;
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: customer.name,
    phone: customer.phone,
    address: customer.address,
    route_name: customer.route_name,
    delivery_note: customer.delivery_note,
  });

  async function handleSave(e) {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.address.trim()) {
      onError('Name, phone number, and delivery address are required.');
      return;
    }
    setSaving(true);
    onError('');
    try {
      await dairyService.updateCustomerProfile(customer.id, form);
      setEditing(false);
      onSuccess('Personal profile and delivery address updated.');
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <div className="flex items-center justify-between border-b border-slate-100 pb-4">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Personal Profile &amp; Delivery Address
          </h3>
          <p className="text-xs text-slate-500">
            Keep your doorstep address and contact details up to date
          </p>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-green-200 bg-green-50 px-3.5 py-2 text-xs font-semibold text-green-700 hover:bg-green-100"
          >
            <Edit3 className="h-3.5 w-3.5" />
            Edit Profile
          </button>
        )}
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="mt-5 max-w-xl space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Full Name *
            </label>
            <input
              type="text"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Phone Number *
            </label>
            <input
              type="tel"
              required
              maxLength={10}
              placeholder="10-digit mobile (e.g. 9845012345)"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Delivery Address *
            </label>
            <input
              type="text"
              required
              value={form.address}
              onChange={(e) =>
                setForm((f) => ({ ...f, address: e.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Delivery Note
            </label>
            <input
              type="text"
              value={form.delivery_note}
              onChange={(e) =>
                setForm((f) => ({ ...f, delivery_note: e.target.value }))
              }
              className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
            >
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <dl className="mt-4 divide-y divide-slate-100 text-sm">
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Customer Name</dt>
            <dd className="font-semibold text-slate-900">{customer.name}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Email</dt>
            <dd className="font-medium text-slate-700">{customer.email}</dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="inline-flex items-center gap-1 text-slate-500">
              <Phone className="h-3.5 w-3.5" /> Phone
            </dt>
            <dd className="font-medium text-slate-900">{customer.phone}</dd>
          </div>
          <div className="flex justify-between gap-4 py-3">
            <dt className="text-slate-500">Delivery Address</dt>
            <dd className="text-right font-medium text-slate-900">
              {customer.address}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Route / Slot</dt>
            <dd className="font-medium text-slate-800">
              {customer.route_name} • {customer.delivery_slot}
            </dd>
          </div>
          <div className="flex justify-between py-3">
            <dt className="text-slate-500">Daily Quantity &amp; Price</dt>
            <dd className="font-bold text-green-700">
              {subscription?.daily_quantity} L/day @ ₹{milkPrice}/L
            </dd>
          </div>
        </dl>
      )}
    </div>
  );
}

function CustomerSchedulePage({ data, onSuccess, onError, onReload }) {
  const { customer, subscription, pauses } = data;
  const today = todayIsoDate();
  const [startDate, setStartDate] = useState(today);
  const [endDate, setEndDate] = useState(today);
  const [reason, setReason] = useState('Travelling out of town');
  const [busy, setBusy] = useState(false);

  const activePauseToday = pauses.find(
    (p) => p.status === 'active' && today >= p.start_date && today <= p.end_date
  );
  const scheduledPause = pauses.find(
    (p) => p.status === 'active' && p.start_date > today
  );
  const isPausedNow =
    subscription?.status === 'paused' || Boolean(activePauseToday);

  async function handlePause(e) {
    e.preventDefault();
    onError('');
    setBusy(true);
    try {
      await dairyService.pauseCustomerDelivery(customer.id, {
        startDate,
        endDate,
        reason,
      });
      onSuccess(`Milk delivery paused from ${startDate} to ${endDate}.`);
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleResume() {
    onError('');
    setBusy(true);
    try {
      await dairyService.resumeCustomerDelivery(
        customer.id,
        subscription?.daily_quantity || 1
      );
      onSuccess('Milk delivery resumed successfully.');
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Pause or Resume Milk Delivery
          </h3>
          <span
            className={`rounded-full px-3 py-0.5 text-xs font-bold uppercase ${
              subscription?.status === 'active'
                ? 'bg-green-100 text-green-700'
                : 'bg-amber-100 text-amber-800'
            }`}
          >
            {subscription?.status}
          </span>
        </div>

        {isPausedNow ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Your milk delivery is currently <strong>PAUSED</strong>
              {activePauseToday
                ? ` (${activePauseToday.start_date} to ${activePauseToday.end_date})`
                : ''}
              . Resume anytime to restart morning deliveries.
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleResume}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              <PlayCircle className="h-4 w-4" />
              {busy ? 'Resuming...' : 'Resume Milk Delivery'}
            </button>
          </div>
        ) : scheduledPause ? (
          <div className="mt-5 space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              You have an upcoming scheduled pause from{' '}
              <strong>
                {scheduledPause.start_date} to {scheduledPause.end_date}
              </strong>{' '}
              ({scheduledPause.reason || 'Travelling'}). Morning deliveries stay
              active until {scheduledPause.start_date}.
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={handleResume}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-green-700 py-2.5 text-sm font-semibold text-white hover:bg-green-800 disabled:opacity-60"
            >
              <PlayCircle className="h-4 w-4" />
              {busy ? 'Updating...' : 'Cancel Scheduled Pause & Resume'}
            </button>
          </div>
        ) : (
          <form onSubmit={handlePause} className="mt-4 space-y-4">
            <div className="rounded-xl border border-green-100 bg-green-50/70 px-3 py-2 text-[11px] font-medium text-green-900">
              Morning route cutoff: submit next-day pause requests before 9:00 PM IST.
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { label: 'Tomorrow', start: addDaysIso(today, 1), end: addDaysIso(today, 1) },
                { label: '3 Days', start: addDaysIso(today, 1), end: addDaysIso(today, 3) },
                { label: '1 Week', start: addDaysIso(today, 1), end: addDaysIso(today, 7) },
              ].map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setStartDate(preset.start);
                    setEndDate(preset.end);
                  }}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-green-300 hover:bg-green-50"
                >
                  {preset.label}
                </button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pause Start Date *
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Pause End Date *
                </label>
                <input
                  type="date"
                  required
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Reason *
              </label>
              <input
                type="text"
                required
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Reason for pause"
                className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-amber-50 py-2.5 text-sm font-semibold text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              <PauseCircle className="h-4 w-4" />
              {busy ? 'Pausing...' : 'Pause Milk Delivery'}
            </button>
          </form>
        )}
      </div>

      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">Pause History</h3>
        <p className="text-xs text-slate-500">
          Paused dates are automatically excluded from monthly billing
        </p>
        {pauses.length === 0 ? (
          <p className="mt-6 text-sm text-slate-500">No pauses recorded yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {pauses.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {p.start_date} to {p.end_date}
                  </p>
                  <p className="text-slate-600">{p.reason}</p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-semibold uppercase ${
                    p.status === 'active'
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {p.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function CustomerHistoryPage({ deliveries }) {
  const [filter, setFilter] = useState('all');
  const filtered = deliveries.filter((d) =>
    filter === 'all' ? true : d.status === filter
  );

  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Delivery History
          </h3>
          <p className="text-xs text-slate-500">
            All recorded deliveries, paused dates, and missed stops
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {['all', 'completed', 'pending', 'paused', 'not_delivered'].map(
            (st) => (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${
                  filter === st
                    ? 'bg-green-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-green-50'
                }`}
              >
                {st.replace('_', ' ')}
              </button>
            )
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          No delivery records found for this filter.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                <th className="py-3 pr-4">Date</th>
                <th className="py-3 pr-4">Quantity</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Notes</th>
                <th className="py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td className="py-3 pr-4 font-medium text-slate-900">
                    {row.delivery_date}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-slate-900">
                    {row.quantity} L
                  </td>
                  <td className="py-3 pr-4 text-slate-700">
                    ₹
                    {row.status === 'completed'
                      ? (Number(row.quantity) * Number(row.unit_price)).toFixed(
                          2
                        )
                      : '0.00'}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-500">
                    {row.notes || '—'}
                  </td>
                  <td className="py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        row.status === 'completed'
                          ? 'bg-green-100 text-green-700'
                          : row.status === 'pending'
                            ? 'bg-sky-100 text-sky-700'
                            : row.status === 'not_delivered'
                              ? 'bg-red-100 text-red-700'
                              : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {row.status.replace('_', ' ')}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function CustomerBillsPage({ customerName, currentBill, previousBills, deliveries = [], payments }) {
  function downloadStatementCsv(bill) {
    if (!bill) return;
    const periodRows = deliveries
      .filter(
        (d) =>
          d.delivery_date &&
          d.delivery_date >= bill.periodStart &&
          d.delivery_date <= bill.periodEnd
      )
      .sort((a, b) => a.delivery_date.localeCompare(b.delivery_date));
    const lines = [
      ['Household', customerName],
      ['Billing Period', bill.monthLabel],
      ['Period Dates', `${bill.periodStart} to ${bill.periodEnd}`],
      ['Milk Price (INR/L)', bill.milkPrice],
      ['Completed Days', bill.completedDays],
      ['Excluded Paused Days', bill.pausedDays],
      ['Excluded Missed Days', bill.missedDays],
      ['Total Completed Litres', bill.totalLitres],
      ['Total Bill (INR)', bill.totalAmount],
      ['Billing Status', bill.statusLabel || bill.paymentStatus],
      [],
      ['Date', 'Status', 'Litres', 'Charge (INR)'],
      ...periodRows.map((d) => [
        d.delivery_date,
        d.status,
        d.status === 'completed' ? d.quantity : 0,
        d.status === 'completed' ? (Number(d.quantity) * Number(d.unit_price || bill.milkPrice)).toFixed(2) : '0.00',
      ]),
    ];
    const csv = lines.map((r) => r.map((v) => `"${String(v ?? '').replaceAll('"', '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gokula-bill-${bill.monthKey}-cycle${bill.cycle}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const getStatusClass = (st) =>
    st === 'paid'
      ? 'bg-green-100 text-green-700'
      : st === 'approved'
        ? 'bg-sky-100 text-sky-800'
        : st === 'pending_approval'
          ? 'bg-amber-100 text-amber-800'
          : 'bg-slate-100 text-slate-700';

  return (
    <div className="space-y-6">
      {currentBill && (
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Current 15-Day Running Bill — {currentBill.monthLabel}
              </h3>
              <p className="text-xs text-slate-500">
                Period: {currentBill.periodStart} to {currentBill.periodEnd} • Due date: {currentBill.dueDate}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => downloadStatementCsv(currentBill)}
                className="inline-flex items-center gap-1 rounded-xl border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100"
              >
                <Download className="h-3.5 w-3.5" />
                Download Statement
              </button>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${getStatusClass(currentBill.paymentStatus)}`}
              >
                {currentBill.statusLabel || currentBill.paymentStatus}
              </span>
            </div>
          </div>

          <div className="mt-4 grid gap-4 rounded-xl border border-green-100 bg-green-50/70 p-4 sm:grid-cols-4">
            <div>
              <p className="text-xs font-medium text-green-800">
                Completed Days
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {currentBill.completedDays} days
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-green-800">
                Total Litres &amp; Price
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {currentBill.totalLitres} L × ₹{currentBill.milkPrice}/L
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-green-800">
                Calculation
              </p>
              <p className="mt-1 text-sm font-bold text-emerald-900">
                {currentBill.formulaText}
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-xs font-medium text-green-800">
                Final Bill Amount
              </p>
              <p className="mt-1 text-2xl font-extrabold text-green-800">
                ₹{currentBill.totalAmount.toLocaleString('en-IN')}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">
          Previous 15-Day Billing Periods
        </h3>
        {previousBills.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No previous 15-day bills recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                  <th className="py-3 pr-4">Billing Period</th>
                  <th className="py-3 pr-4">Completed Days</th>
                  <th className="py-3 pr-4">Total Litres</th>
                  <th className="py-3 pr-4">Calculation</th>
                  <th className="py-3 pr-4">Amount</th>
                  <th className="py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previousBills.map((b) => (
                  <tr key={b.id}>
                    <td className="py-3 pr-4 font-semibold text-slate-900">
                      {b.monthLabel}
                    </td>
                    <td className="py-3 pr-4">{b.completedDays}</td>
                    <td className="py-3 pr-4 font-semibold">
                      {b.totalLitres} L
                    </td>
                    <td className="py-3 pr-4 text-xs text-green-800">
                      {b.formulaText}
                    </td>
                    <td className="py-3 pr-4 font-bold">
                      ₹{b.totalAmount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${getStatusClass(b.paymentStatus)}`}
                      >
                        {b.statusLabel || b.paymentStatus}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {payments.length > 0 && (
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">
            Payment Receipts
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                  <th className="py-2 pr-4">Paid At</th>
                  <th className="py-2 pr-4">Method</th>
                  <th className="py-2 pr-4">Reference</th>
                  <th className="py-2">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 text-xs text-slate-600">
                      {new Date(p.paid_at).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-2.5 pr-4 font-medium">
                      {p.payment_method}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">
                      {p.reference_no || '—'}
                    </td>
                    <td className="py-2.5 font-bold text-green-700">
                      ₹{Number(p.amount).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

