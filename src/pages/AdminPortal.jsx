import { useCallback, useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Truck,
  UserCheck,
  Droplets,
  CalendarDays,
  Receipt,
  Settings,
  IndianRupee,
  PauseCircle,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Plus,
  Edit3,
  Power,
  Download,
  RefreshCw,
  X,
  Clock,
  PlayCircle,
  Search,
  FileBarChart2,
  XCircle,
} from 'lucide-react';
import RoleLayout from '../components/RoleLayout';
import StatCard from '../components/StatCard';
import AiDairyAssistant from '../components/AiDairyAssistant';
import AdminReportsPage from '../components/AdminReportsPage';
import { useAuth } from '../context/AuthContext';
import { dairyService, todayIsoDate } from '../services/dairyService';
import {
  BILL_STATUS_LABELS,
  calculateCustomerPeriodBill,
  extractBillingMonths,
  extractBillingPeriods,
  getCycleForDate,
} from '../utils/billingCalculator';
import { downloadCsvFile, formatCsvTimestamp } from '../utils/csvExport';

const ADMIN_PAGE_SIZE = 25;

const BILL_STATUS_BADGE = {
  in_progress: 'bg-slate-100 text-slate-700',
  pending_approval: 'bg-amber-100 text-amber-800',
  approved: 'bg-sky-100 text-sky-800',
  paid: 'bg-green-100 text-green-700',
};

function PaginationBar({ page, totalPages, totalItems, onPageChange }) {
  if (totalPages <= 1) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600">
      <span>
        Page <strong>{page}</strong> of <strong>{totalPages}</strong> ({totalItems} records)
      </span>
      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-slate-200 px-3 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-slate-200 px-3 py-1 font-semibold hover:bg-slate-50 disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}

const ADMIN_NAV = [
  { to: '/admin', label: 'Admin Home', icon: LayoutDashboard, end: true },
  { to: '/admin/customers', label: 'Customers', icon: Users },
  { to: '/admin/staff', label: 'Delivery Staff', icon: Truck },
  { to: '/admin/assignments', label: 'Staff Assignments', icon: UserCheck },
  { to: '/admin/subscriptions', label: 'Subscriptions', icon: PauseCircle },
  { to: '/admin/deliveries', label: 'Delivery Management', icon: CalendarDays },
  { to: '/admin/billing', label: 'Billing & Payments', icon: Receipt },
  { to: '/admin/reports', label: 'Reports', icon: FileBarChart2 },
  { to: '/admin/settings', label: 'Milk Price Settings', icon: Settings },
];

export default function AdminPortal() {
  const { user, profile } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const today = todayIsoDate();
  const currentPeriod = getCycleForDate(today);
  const [selectedMonthKey, setSelectedMonthKey] = useState(currentPeriod.monthKey);
  const [selectedCycle, setSelectedCycle] = useState(currentPeriod.cycle);

  const loadData = useCallback(async ({ silent = false } = {}) => {
    if (!silent) {
      setLoading(true);
    }
    setErrorMsg('');
    try {
      const res = await dairyService.fetchAdminPortal();
      setData(res);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load admin portal.');
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const availableMonths = useMemo(() => {
    if (!data) return [currentPeriod.monthKey];
    return extractBillingMonths(data.deliveries, data.bills, currentPeriod.monthKey);
  }, [data, currentPeriod.monthKey]);

  const availablePeriods = useMemo(() => {
    if (!data) return [];
    return extractBillingPeriods(data.deliveries, data.bills, today);
  }, [data, today]);

  const allCompletedPeriodBills = useMemo(() => {
    if (!data) return [];
    const subByCust = new Map(data.subscriptions.map((s) => [s.customer_id, s]));
    const storedByPeriodCust = new Map(
      data.bills.map((b) => [
        `${b.customer_id}-${String(b.billing_month).slice(0, 7)}-C${Number(b.billing_cycle || 1)}`,
        b,
      ])
    );
    const results = [];
    availablePeriods.forEach((p) => {
      data.customers.forEach((customer) => {
        results.push(
          calculateCustomerPeriodBill({
            customer,
            subscription: subByCust.get(customer.id),
            deliveries: data.deliveries,
            pauses: data.pauses,
            monthKey: p.monthKey,
            cycle: p.cycle,
            milkPrice: data.milkPrice,
            storedBill: storedByPeriodCust.get(`${customer.id}-${p.key}`) || null,
          })
        );
      });
    });
    return results;
  }, [data, availablePeriods]);

  const computedBillsForSelectedPeriod = useMemo(() => {
    if (!data) return [];
    const subByCust = new Map(
      data.subscriptions.map((s) => [s.customer_id, s])
    );
    const storedByCust = new Map(
      data.bills
        .filter(
          (b) =>
            String(b.billing_month).startsWith(selectedMonthKey) &&
            Number(b.billing_cycle || 1) === Number(selectedCycle)
        )
        .map((b) => [b.customer_id, b])
    );

    return data.customers.map((customer) =>
      calculateCustomerPeriodBill({
        customer,
        subscription: subByCust.get(customer.id),
        deliveries: data.deliveries,
        pauses: data.pauses,
        monthKey: selectedMonthKey,
        cycle: selectedCycle,
        milkPrice: data.milkPrice,
        storedBill: storedByCust.get(customer.id) || null,
      })
    );
  }, [data, selectedMonthKey, selectedCycle]);

  return (
    <RoleLayout
      roleTitle="Admin Operations Portal"
      roleSubtitle="Manage customers, delivery staff, assignments, billing, payments & milk price"
      navItems={ADMIN_NAV}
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

      {loading || !data ? (
        <div className="flex items-center justify-center rounded-2xl border border-green-100 bg-white p-12">
          <Loader2 className="h-6 w-6 animate-spin text-green-700" />
          <span className="ml-3 text-sm font-semibold text-slate-600">
            Loading live records from Supabase...
          </span>
        </div>
      ) : (
        <Routes>
          <Route
            index
            element={
              <AdminHome
                data={data}
                monthlyBills={computedBillsForSelectedPeriod}
                allPeriodBills={allCompletedPeriodBills}
                selectedMonthKey={selectedMonthKey}
              />
            }
          />
          <Route
            path="customers"
            element={
              <AdminCustomersPage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="staff"
            element={
              <AdminStaffPage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="assignments"
            element={
              <AdminAssignmentsPage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="subscriptions"
            element={
              <AdminSubscriptionsPage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="deliveries"
            element={
              <AdminDeliveriesPage
                data={data}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="billing"
            element={
              <AdminBillingPage
                data={data}
                adminUserId={user?.id}
                adminName={profile?.full_name || user?.email || 'Admin'}
                availableMonths={availableMonths}
                availablePeriods={availablePeriods}
                allPeriodBills={allCompletedPeriodBills}
                selectedMonthKey={selectedMonthKey}
                onMonthChange={setSelectedMonthKey}
                selectedCycle={selectedCycle}
                onCycleChange={setSelectedCycle}
                monthlyBills={computedBillsForSelectedPeriod}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route
            path="reports"
            element={
              <AdminReportsPage
                data={data}
                availableMonths={availableMonths}
                selectedMonthKey={selectedMonthKey}
                onMonthChange={setSelectedMonthKey}
                selectedCycle={selectedCycle}
                onCycleChange={setSelectedCycle}
              />
            }
          />
          <Route
            path="settings"
            element={
              <AdminSettingsPage
                milkPrice={data.milkPrice}
                onSuccess={setSuccessMsg}
                onError={setErrorMsg}
                onReload={loadData}
              />
            }
          />
          <Route path="*" element={<Navigate to="/admin" replace />} />
        </Routes>
      )}
    </RoleLayout>
  );
}

function AdminHome({ data, monthlyBills, allPeriodBills = [], selectedMonthKey }) {
  const today = todayIsoDate();
  const activeSubs = data.subscriptions.filter(
    (s) => s.status === 'active'
  ).length;
  const activePauses = data.pauses.filter((p) => p.status === 'active').length;

  const todaysDeliveries = data.deliveries.filter(
    (d) => d.delivery_date === today
  );
  const completedDeliveriesCount = data.deliveries.filter(
    (d) => d.status === 'completed' || d.status === 'delivered'
  ).length;
  const missedDeliveriesCount = data.deliveries.filter((d) =>
    ['not_delivered', 'missed', 'cancelled'].includes(d.status)
  ).length;
  const todaysCompleted = todaysDeliveries.filter(
    (d) => d.status === 'completed' || d.status === 'delivered'
  ).length;
  const todaysPending = todaysDeliveries.filter(
    (d) => d.status === 'pending'
  ).length;

  const totalMilkDelivered = data.deliveries
    .filter((d) => d.status === 'completed' || d.status === 'delivered')
    .reduce((sum, d) => sum + Number(d.quantity || 0), 0);

  const pendingApprovalBills = allPeriodBills.filter(
    (b) => b.paymentStatus === 'pending_approval'
  );
  const pendingPaymentBills = allPeriodBills.filter(
    (b) => b.isPeriodComplete && b.paymentStatus !== 'paid' && b.totalAmount > 0
  );
  const pendingPaymentsAmount = pendingPaymentBills.reduce(
    (sum, b) => sum + b.totalAmount,
    0
  );
  const totalPaymentsReceived = data.payments.reduce(
    (sum, p) => sum + Number(p.amount || 0),
    0
  );

  const assignedCustomerIds = new Set(data.assignments.map((a) => a.customer_id));
  const unassignedCount = data.customers.filter(
    (c) => c.is_active && !assignedCustomerIds.has(c.id)
  ).length;

  // Daily chart series aggregated from actual deliveries
  const dailySeries = useMemo(() => {
    const map = new Map();
    data.deliveries.forEach((d) => {
      if (!map.has(d.delivery_date)) {
        map.set(d.delivery_date, { date: d.delivery_date, litres: 0, revenue: 0 });
      }
      if (d.status === 'completed' || d.status === 'delivered') {
        const entry = map.get(d.delivery_date);
        entry.litres = Number((entry.litres + Number(d.quantity || 0)).toFixed(2));
        entry.revenue = Number(
          (entry.revenue + Number(d.quantity || 0) * Number(d.unit_price || data.milkPrice)).toFixed(2)
        );
      }
    });
    return Array.from(map.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10);
  }, [data.deliveries, data.milkPrice]);

  const maxLitres = Math.max(...dailySeries.map((d) => d.litres), 1);
  const maxRevenue = Math.max(...dailySeries.map((d) => d.revenue), 1);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          title="Total Customers"
          value={data.customers.length}
          subtitle={`${data.customers.filter((c) => c.is_active).length} active accounts • ${data.deliveryStaff.length} staff`}
          icon={Users}
          tone="emerald"
        />
        <StatCard
          title="Active Subscriptions"
          value={activeSubs}
          subtitle={`Rate: ₹${data.milkPrice}/L`}
          icon={Droplets}
          tone="emerald"
        />
        <StatCard
          title="Today's Deliveries"
          value={todaysDeliveries.length}
          subtitle={`${todaysCompleted} completed • ${todaysPending} pending (${today})`}
          icon={Truck}
          tone="sky"
        />
        <StatCard
          title="Completed Deliveries"
          value={completedDeliveriesCount}
          subtitle={`${totalMilkDelivered.toFixed(1)} L total delivered`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Missed Deliveries"
          value={missedDeliveriesCount}
          subtitle="Excluded from billing"
          icon={XCircle}
          tone="red"
        />
        <StatCard
          title="Active Pauses"
          value={activePauses}
          subtitle="Excluded from billing"
          icon={PauseCircle}
          tone="amber"
        />
        <StatCard
          title="Pending Bill Approvals"
          value={pendingApprovalBills.length}
          subtitle="Completed 15-day bills awaiting approval"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Pending Payments"
          value={`₹${pendingPaymentsAmount.toLocaleString('en-IN')}`}
          subtitle={`${pendingPaymentBills.length} unpaid completed period bills`}
          icon={Receipt}
          tone="amber"
        />
        <StatCard
          title="Total Payments Received"
          value={`₹${totalPaymentsReceived.toLocaleString('en-IN')}`}
          subtitle={`${data.payments.length} confirmed receipt(s)`}
          icon={IndianRupee}
          tone="emerald"
        />
      </div>

      {unassignedCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          <span>
            {unassignedCount} active household(s) are not yet assigned to a delivery staff route. Visit Staff Assignments or Customers to assign them.
          </span>
        </div>
      )}

      {/* Analytics Charts: Daily Litres & Daily Revenue */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">
            Daily Milk Delivered (Last 10 Active Days)
          </h3>
          <p className="text-xs text-slate-500">
            Computed live from completed Supabase delivery records
          </p>
          {dailySeries.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">
              No delivery records found yet.
            </p>
          ) : (
            <div className="mt-6 flex h-48 items-end justify-between gap-2 border-b border-slate-100 pt-4 pb-2">
              {dailySeries.map((pt) => {
                const pct = Math.max(8, Math.round((pt.litres / maxLitres) * 100));
                return (
                  <div key={pt.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold text-green-700">
                      {pt.litres}L
                    </span>
                    <div className="flex h-32 w-full max-w-10 items-end rounded-t-xl bg-green-50">
                      <div
                        className="w-full rounded-t-xl bg-green-700 transition-all"
                        style={{ height: `${pct}%` }}
                        title={`${pt.date}: ${pt.litres} L`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {pt.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
          <h3 className="text-base font-bold text-slate-900">
            Daily Revenue Analytics (INR)
          </h3>
          <p className="text-xs text-slate-500">
            Completed litres × ₹{data.milkPrice}/L per day
          </p>
          {dailySeries.length === 0 ? (
            <p className="mt-6 text-sm text-slate-500">
              No revenue records found yet.
            </p>
          ) : (
            <div className="mt-6 flex h-48 items-end justify-between gap-2 border-b border-slate-100 pt-4 pb-2">
              {dailySeries.map((pt) => {
                const pct = Math.max(8, Math.round((pt.revenue / maxRevenue) * 100));
                return (
                  <div key={pt.date} className="flex flex-1 flex-col items-center gap-1.5">
                    <span className="text-[11px] font-bold text-slate-700">
                      ₹{Math.round(pt.revenue)}
                    </span>
                    <div className="flex h-32 w-full max-w-10 items-end rounded-t-xl bg-slate-100">
                      <div
                        className="w-full rounded-t-xl bg-green-500 transition-all"
                        style={{ height: `${pct}%` }}
                        title={`${pt.date}: ₹${pt.revenue}`}
                      />
                    </div>
                    <span className="text-[10px] text-slate-500">
                      {pt.date.slice(5)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* AI Dairy Assistant */}
      <AiDairyAssistant
        customers={data.customers}
        subscriptions={data.subscriptions}
        pauses={data.pauses}
        deliveries={data.deliveries}
        monthlyBills={monthlyBills}
        selectedMonthKey={selectedMonthKey}
        milkPrice={data.milkPrice}
      />
    </div>
  );
}

function AdminCustomersPage({ data, onSuccess, onError, onReload }) {
  const [showModal, setShowModal] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    address: '',
    route_name: 'Gokulam North',
    daily_quantity: 1.0,
    staff_id: '',
    sub_status: 'active',
  });

  const subByCust = new Map(data.subscriptions.map((s) => [s.customer_id, s]));
  const assignByCust = new Map(data.assignments.map((a) => [a.customer_id, a]));
  const staffById = new Map(data.deliveryStaff.map((s) => [s.id, s]));

  const filteredCustomers = data.customers.filter((c) => {
    const isAssigned = assignByCust.has(c.id);
    if (statusFilter === 'active' && !c.is_active) return false;
    if (statusFilter === 'inactive' && c.is_active) return false;
    if (statusFilter === 'unassigned' && (!c.is_active || isAssigned)) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q) ||
        c.route_name.toLowerCase().includes(q)
      );
    }
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCustomers = filteredCustomers.slice(
    (safePage - 1) * ADMIN_PAGE_SIZE,
    safePage * ADMIN_PAGE_SIZE
  );

  function openAdd() {
    setEditingCustomer(null);
    setForm({
      name: '',
      email: '',
      phone: '',
      address: '',
      route_name: 'Gokulam North',
      daily_quantity: 1.0,
      staff_id: data.deliveryStaff[0]?.id || '',
      sub_status: 'active',
    });
    setShowModal(true);
  }

  function openEdit(c) {
    const sub = subByCust.get(c.id);
    setEditingCustomer(c);
    setForm({
      name: c.name,
      email: c.email,
      phone: c.phone,
      address: c.address,
      route_name: c.route_name,
      daily_quantity: sub?.daily_quantity || 1.0,
      staff_id: assignByCust.get(c.id)?.staff_id || '',
      sub_status: sub?.status || 'active',
    });
    setShowModal(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    onError('');
    try {
      if (editingCustomer) {
        await dairyService.adminUpdateCustomer(editingCustomer.id, form);
        onSuccess(`Updated customer "${form.name}".`);
      } else {
        await dairyService.adminCreateCustomer(form, data.milkPrice);
        onSuccess(`Added new customer "${form.name}".`);
      }
      setShowModal(false);
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(c) {
    onError('');
    try {
      await dairyService.adminToggleCustomerActive(c.id, !c.is_active);
      onSuccess(
        `${c.name} is now ${!c.is_active ? 'active' : 'deactivated'}.`
      );
      await onReload();
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Customers ({filteredCustomers.length} of {data.customers.length})
          </h3>
          <p className="text-xs text-slate-500">
            Add, edit, search, or deactivate household accounts
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, route..."
              className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-green-500 focus:bg-white"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
          >
            <option value="all">All</option>
            <option value="active">Active</option>
            <option value="unassigned">Unassigned Route</option>
            <option value="inactive">Deactivated</option>
          </select>
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800"
          >
            <Plus className="h-4 w-4" />
            Add Customer
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
              <th className="py-3 pr-4">Name &amp; Email</th>
              <th className="py-3 pr-4">Address &amp; Route</th>
              <th className="py-3 pr-4">Daily Qty</th>
              <th className="py-3 pr-4">Assigned Staff</th>
              <th className="py-3 pr-4">Account</th>
              <th className="py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pagedCustomers.map((c) => {
              const sub = subByCust.get(c.id);
              const assign = assignByCust.get(c.id);
              const staff = assign ? staffById.get(assign.staff_id) : null;
              return (
                <tr key={c.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">{c.email}</p>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    <p>{c.address}</p>
                    <p className="font-medium text-green-700">{c.route_name}</p>
                  </td>
                  <td className="py-3 pr-4 font-bold text-slate-900">
                    {sub?.daily_quantity || 0} L
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {staff ? staff.full_name : 'Unassigned'}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        c.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {c.is_active ? 'Active' : 'Deactivated'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(c)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(c)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          c.is_active
                            ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                            : 'bg-green-700 text-white hover:bg-green-800'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        {c.is_active ? 'Deactivate' : 'Activate'}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        totalPages={totalPages}
        totalItems={filteredCustomers.length}
        onPageChange={setPage}
      />

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-green-100 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-bold text-slate-900">
                {editingCustomer ? 'Edit Customer' : 'Add New Customer'}
              </h4>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  placeholder="Full Name *"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
                <input
                  type="email"
                  required
                  disabled={Boolean(editingCustomer)}
                  placeholder="Email *"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500 disabled:bg-slate-100"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="tel"
                  required
                  maxLength={10}
                  placeholder="10-digit mobile (e.g. 9845012345) *"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
                <input
                  type="number"
                  step="0.5"
                  min="0.5"
                  required
                  placeholder="Daily Qty (L)"
                  value={form.daily_quantity}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, daily_quantity: e.target.value }))
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
              </div>
              <input
                type="text"
                required
                placeholder="Delivery Address *"
                value={form.address}
                onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
              />
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Route Name"
                  value={form.route_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, route_name: e.target.value }))
                  }
                  className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                />
                {!editingCustomer && (
                  <select
                    value={form.staff_id}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, staff_id: e.target.value }))
                    }
                    className="rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
                  >
                    <option value="">Assign Staff (Optional)</option>
                    {data.deliveryStaff.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.full_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-xl bg-green-700 px-4 py-2 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                >
                  {saving ? 'Saving...' : 'Save Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

function AdminStaffPage({ data, onSuccess, onError, onReload }) {
  const [form, setForm] = useState({
    full_name: '',
    email: '',
    phone: '',
    route_name: 'Gokulam North',
  });
  const [saving, setSaving] = useState(false);

  async function handleAddStaff(e) {
    e.preventDefault();
    setSaving(true);
    onError('');
    try {
      await dairyService.adminCreateDeliveryStaff(form);
      onSuccess(`Added delivery staff "${form.full_name}".`);
      setForm({ full_name: '', email: '', phone: '', route_name: 'Gokulam North' });
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleStaff(staff) {
    onError('');
    try {
      await dairyService.adminToggleStaffActive(staff.id, !staff.is_active);
      onSuccess(
        `${staff.full_name} is now ${!staff.is_active ? 'active' : 'inactive'}.`
      );
      await onReload();
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form
        onSubmit={handleAddStaff}
        className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs"
      >
        <h3 className="text-base font-bold text-slate-900">
          Add Delivery Staff
        </h3>
        <div className="mt-4 space-y-3">
          <input
            type="text"
            required
            placeholder="Full Name *"
            value={form.full_name}
            onChange={(e) =>
              setForm((f) => ({ ...f, full_name: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
          />
          <input
            type="email"
            required
            placeholder="Email (matches Auth user) *"
            value={form.email}
            onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
          />
          <input
            type="text"
            placeholder="Phone"
            value={form.phone}
            onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
          />
          <input
            type="text"
            placeholder="Assigned Route"
            value={form.route_name}
            onChange={(e) =>
              setForm((f) => ({ ...f, route_name: e.target.value }))
            }
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
          />
          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-green-700 py-2.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            {saving ? 'Adding...' : 'Add Delivery Staff'}
          </button>
        </div>
      </form>

      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs lg:col-span-2">
        <h3 className="text-base font-bold text-slate-900">
          Delivery Staff Directory ({data.deliveryStaff.length})
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                <th className="py-2.5 pr-4">Staff Member</th>
                <th className="py-2.5 pr-4">Route</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.deliveryStaff.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">
                      {s.full_name}
                    </p>
                    <p className="text-xs text-slate-500">
                      {s.email} • {s.phone}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {s.route_name}
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        s.is_active
                          ? 'bg-green-100 text-green-700'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {s.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => toggleStaff(s)}
                      className="rounded-lg border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {s.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function AdminAssignmentsPage({ data, onSuccess, onError, onReload }) {
  const assignByCust = new Map(data.assignments.map((a) => [a.customer_id, a]));
  const [busyCustId, setBusyCustId] = useState(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const filteredCustomers = data.customers.filter((c) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      c.name.toLowerCase().includes(q) ||
      c.address.toLowerCase().includes(q) ||
      c.route_name.toLowerCase().includes(q)
    );
  });
  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedCustomers = filteredCustomers.slice(
    (safePage - 1) * ADMIN_PAGE_SIZE,
    safePage * ADMIN_PAGE_SIZE
  );

  async function handleAssign(customerId, staffId) {
    setBusyCustId(customerId);
    onError('');
    try {
      await dairyService.adminAssignCustomerToStaff(customerId, staffId);
      onSuccess('Updated customer-to-staff assignment.');
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusyCustId(null);
    }
  }

  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Assign Customers to Delivery Staff ({filteredCustomers.length})
          </h3>
          <p className="text-xs text-slate-500">
            Only assigned customers appear in each delivery staff member&apos;s portal
          </p>
        </div>
        <div className="relative">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search customer or route..."
            className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-green-500 focus:bg-white"
          />
        </div>
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
              <th className="py-3 pr-4">Customer</th>
              <th className="py-3 pr-4">Address &amp; Route</th>
              <th className="py-3">Assigned Delivery Staff</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pagedCustomers.map((c) => {
              const currentStaffId = assignByCust.get(c.id)?.staff_id || '';
              return (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">
                    {c.name}
                  </td>
                  <td className="py-3 pr-4 text-xs text-slate-600">
                    {c.address} ({c.route_name})
                  </td>
                  <td className="py-3">
                    <select
                      disabled={busyCustId === c.id}
                      value={currentStaffId}
                      onChange={(e) => handleAssign(c.id, e.target.value)}
                      className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 outline-none focus:border-green-500"
                    >
                      <option value="">Unassigned</option>
                      {data.deliveryStaff
                        .filter((s) => s.is_active)
                        .map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.full_name} ({s.route_name})
                          </option>
                        ))}
                    </select>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        totalPages={totalPages}
        totalItems={filteredCustomers.length}
        onPageChange={setPage}
      />
    </div>
  );
}

function AdminSubscriptionsPage({ data, onSuccess, onError, onReload }) {
  const custById = new Map(data.customers.map((c) => [c.id, c]));
  const [busyCustId, setBusyCustId] = useState(null);
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(data.subscriptions.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedSubs = data.subscriptions.slice(
    (safePage - 1) * ADMIN_PAGE_SIZE,
    safePage * ADMIN_PAGE_SIZE
  );

  async function handleToggleSub(sub) {
    setBusyCustId(sub.customer_id);
    onError('');
    try {
      const nextStatus = sub.status === 'active' ? 'paused' : 'active';
      await dairyService.adminUpdateSubscription(sub.customer_id, {
        daily_quantity: sub.daily_quantity,
        status: nextStatus,
      });
      onSuccess(
        `Updated ${custById.get(sub.customer_id)?.name || 'Customer'} subscription to ${nextStatus}.`
      );
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusyCustId(null);
    }
  }

  async function handleChangeQty(sub, delta) {
    const nextQty = Math.max(0.5, Number(sub.daily_quantity) + delta);
    setBusyCustId(sub.customer_id);
    onError('');
    try {
      await dairyService.adminUpdateSubscription(sub.customer_id, {
        daily_quantity: nextQty,
        status: sub.status,
      });
      onSuccess(
        `Updated daily milk to ${nextQty} L for ${custById.get(sub.customer_id)?.name || 'Customer'}.`
      );
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setBusyCustId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">
          Manage Customer Subscriptions ({data.subscriptions.length})
        </h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                <th className="py-3 pr-4">Customer</th>
                <th className="py-3 pr-4">Daily Quantity</th>
                <th className="py-3 pr-4">Price / Litre</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedSubs.map((s) => (
                <tr key={s.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">
                    {custById.get(s.customer_id)?.name || 'Customer'}
                  </td>
                  <td className="py-3 pr-4">
                    <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1">
                      <button
                        type="button"
                        disabled={busyCustId === s.customer_id}
                        onClick={() => handleChangeQty(s, -0.5)}
                        className="h-5 w-5 rounded bg-white text-xs font-bold text-slate-700 hover:bg-green-100"
                      >
                        -
                      </button>
                      <span className="min-w-10 text-center text-xs font-bold text-green-700">
                        {s.daily_quantity} L
                      </span>
                      <button
                        type="button"
                        disabled={busyCustId === s.customer_id}
                        onClick={() => handleChangeQty(s, 0.5)}
                        className="h-5 w-5 rounded bg-white text-xs font-bold text-slate-700 hover:bg-green-100"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="py-3 pr-4">₹{s.milk_price}</td>
                  <td className="py-3 pr-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                        s.status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : s.status === 'paused'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    {s.status !== 'inactive' && (
                      <button
                        type="button"
                        disabled={busyCustId === s.customer_id}
                        onClick={() => handleToggleSub(s)}
                        className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                          s.status === 'active'
                            ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                            : 'bg-green-700 text-white hover:bg-green-800'
                        }`}
                      >
                        {s.status === 'active' ? (
                          <PauseCircle className="h-3.5 w-3.5" />
                        ) : (
                          <PlayCircle className="h-3.5 w-3.5" />
                        )}
                        {s.status === 'active' ? 'Pause' : 'Resume'}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={data.subscriptions.length}
          onPageChange={setPage}
        />
      </div>

      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900">
          Scheduled &amp; Active Pauses ({data.pauses.length})
        </h3>
        <div className="mt-4 space-y-2.5">
          {data.pauses.map((p) => (
            <div
              key={p.id}
              className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/50 px-4 py-3 text-xs"
            >
              <div>
                <p className="font-bold text-slate-900">
                  {custById.get(p.customer_id)?.name || 'Customer'}:{' '}
                  {p.start_date} to {p.end_date}
                </p>
                <p className="text-slate-600">{p.reason}</p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-semibold text-amber-800 uppercase">
                {p.status}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function AdminDeliveriesPage({ data, onSuccess, onError, onReload }) {
  const [dateFilter, setDateFilter] = useState(todayIsoDate());
  const [statusFilter, setStatusFilter] = useState('all');
  const [generating, setGenerating] = useState(false);
  const [page, setPage] = useState(1);

  const custById = new Map(data.customers.map((c) => [c.id, c]));
  const staffById = new Map(data.deliveryStaff.map((s) => [s.id, s]));

  const filtered = data.deliveries.filter((d) => {
    if (dateFilter !== 'all' && d.delivery_date !== dateFilter) return false;
    if (statusFilter !== 'all' && d.status !== statusFilter) return false;
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filtered.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedDeliveries = filtered.slice(
    (safePage - 1) * ADMIN_PAGE_SIZE,
    safePage * ADMIN_PAGE_SIZE
  );

  async function handleGenerateToday() {
    setGenerating(true);
    onError('');
    try {
      await dairyService.adminEnsureTodaysDeliveries({
        customers: data.customers,
        subscriptions: data.subscriptions,
        assignments: data.assignments,
        pauses: data.pauses,
        milkPrice: data.milkPrice,
      });
      onSuccess("Today's delivery schedule generated (duplicates skipped).");
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Daily Delivery Reports ({filtered.length})
          </h3>
          <p className="text-xs text-slate-500">
            Monitor completed, pending, paused, and not-delivered stops
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
          >
            <option value="all">All Statuses</option>
            <option value="completed">Completed</option>
            <option value="pending">Pending</option>
            <option value="not_delivered">Not Delivered</option>
            <option value="paused">Paused</option>
          </select>
          <input
            type="date"
            value={dateFilter === 'all' ? '' : dateFilter}
            onChange={(e) => {
              setDateFilter(e.target.value || 'all');
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
          />
          <button
            type="button"
            onClick={() => {
              setDateFilter('all');
              setPage(1);
            }}
            className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
          >
            All Dates
          </button>
          <button
            type="button"
            disabled={generating}
            onClick={handleGenerateToday}
            className="inline-flex items-center gap-1.5 rounded-xl bg-green-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${generating ? 'animate-spin' : ''}`} />
            Generate Today&apos;s List
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
              <th className="py-3 pr-4">Date</th>
              <th className="py-3 pr-4">Customer</th>
              <th className="py-3 pr-4">Assigned Staff</th>
              <th className="py-3 pr-4">Quantity</th>
              <th className="py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pagedDeliveries.map((d) => (
              <tr key={d.id}>
                <td className="py-3 pr-4 text-xs font-medium text-slate-700">
                  {d.delivery_date}
                </td>
                <td className="py-3 pr-4 font-semibold text-slate-900">
                  {custById.get(d.customer_id)?.name || 'Customer'}
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600">
                  {staffById.get(d.staff_id)?.full_name || 'Unassigned'}
                </td>
                <td className="py-3 pr-4 font-semibold">{d.quantity} L</td>
                <td className="py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      d.status === 'completed'
                        ? 'bg-green-100 text-green-700'
                        : d.status === 'pending'
                          ? 'bg-sky-100 text-sky-700'
                          : d.status === 'not_delivered'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {d.status.replace('_', ' ')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaginationBar
        page={safePage}
        totalPages={totalPages}
        totalItems={filtered.length}
        onPageChange={setPage}
      />
    </div>
  );
}

function AdminBillingPage({
  data,
  adminUserId,
  adminName,
  availableMonths,
  availablePeriods = [],
  allPeriodBills = [],
  selectedMonthKey,
  onMonthChange,
  selectedCycle,
  onCycleChange,
  monthlyBills,
  onSuccess,
  onError,
  onReload,
}) {
  const [generating, setGenerating] = useState(false);
  const [approvingId, setApprovingId] = useState(null);
  const [payingId, setPayingId] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [page, setPage] = useState(1);

  const [paySearch, setPaySearch] = useState('');
  const [payDate, setPayDate] = useState('');
  const [payMethodFilter, setPayMethodFilter] = useState('all');

  const readyPeriodsSummary = useMemo(() => {
    return availablePeriods
      .map((p) => {
        const periodBills = allPeriodBills.filter(
          (b) => b.monthKey === p.monthKey && b.cycle === p.cycle
        );
        const pendingApprovalCount = periodBills.filter(
          (b) => b.paymentStatus === 'pending_approval'
        ).length;
        const approvedCount = periodBills.filter(
          (b) => b.paymentStatus === 'approved' && b.totalAmount > 0
        ).length;
        return {
          ...p,
          pendingApprovalCount,
          approvedCount,
        };
      })
      .filter((p) => p.pendingApprovalCount > 0 || p.approvedCount > 0);
  }, [availablePeriods, allPeriodBills]);

  const filteredPayments = useMemo(() => {
    return data.payments.filter((p) => {
      const custName = (
        data.customers.find((c) => c.id === p.customer_id)?.name || 'Customer'
      ).toLowerCase();
      if (paySearch.trim() && !custName.includes(paySearch.trim().toLowerCase())) {
        return false;
      }
      if (payDate && !String(p.paid_at).startsWith(payDate)) {
        return false;
      }
      if (payMethodFilter !== 'all' && p.payment_method !== payMethodFilter) {
        return false;
      }
      return true;
    });
  }, [data.payments, data.customers, paySearch, payDate, payMethodFilter]);

  const isPeriodReady = monthlyBills.some((b) => b.isPeriodComplete);
  const periodLabel = monthlyBills[0]?.periodLabel || (selectedCycle === 1 ? 'Day 1–15' : 'Day 16–30/31');

  const filteredBills = monthlyBills.filter((b) => {
    if (statusFilter !== 'all' && b.paymentStatus !== statusFilter) return false;
    if (search.trim()) {
      return b.customerName.toLowerCase().includes(search.trim().toLowerCase());
    }
    return true;
  });
  const totalPages = Math.max(1, Math.ceil(filteredBills.length / ADMIN_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedBills = filteredBills.slice(
    (safePage - 1) * ADMIN_PAGE_SIZE,
    safePage * ADMIN_PAGE_SIZE
  );

  async function handleGenerateBills() {
    setGenerating(true);
    onError('');
    try {
      await dairyService.adminGeneratePeriodBills({
        monthKey: selectedMonthKey,
        cycle: selectedCycle,
        customers: data.customers,
        subscriptions: data.subscriptions,
        deliveries: data.deliveries,
        pauses: data.pauses,
        existingBills: data.bills,
        milkPrice: data.milkPrice,
      });
      onSuccess(`Generated & saved 15-day bills for ${selectedMonthKey} (${periodLabel}).`);
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setGenerating(false);
    }
  }

  async function handleApproveBill(bill) {
    setApprovingId(bill.customerId);
    onError('');
    try {
      await dairyService.adminApproveBill({
        bill,
        adminUserId,
        adminName,
      });
      await onReload({ silent: true });
      onSuccess(
        `Approved ₹${bill.totalAmount.toLocaleString('en-IN')} bill for ${bill.customerName} (${bill.periodLabel}). Report CSV is updated and ready to download.`
      );
    } catch (err) {
      onError(err.message);
    } finally {
      setApprovingId(null);
    }
  }

  async function handleMarkAsPaid(bill) {
    setPayingId(bill.customerId);
    onError('');
    try {
      await dairyService.adminMarkBillAsPaid({
        bill,
        paymentMethod: 'UPI',
        referenceNo: `UPI-${Date.now().toString().slice(-6)}`,
        recordedBy: adminUserId,
        adminName,
      });
      await onReload({ silent: true });
      onSuccess(
        `Marked bill as Paid (₹${bill.totalAmount.toLocaleString('en-IN')}) for ${bill.customerName}. Report CSV is updated.`
      );
    } catch (err) {
      onError(err.message);
    } finally {
      setPayingId(null);
    }
  }

  function exportCsv(onlyApproved = false) {
    const sourceBills = onlyApproved
      ? monthlyBills.filter((b) => b.paymentStatus === 'approved' || b.paymentStatus === 'paid')
      : monthlyBills;

    const header = [
      'Customer',
      'Billing Period',
      'Period Dates',
      'Completed Days',
      'Paused Days',
      'Missed Days',
      'Total Litres',
      'Milk Price',
      'Total Amount',
      'Billing Status',
      'Approved',
      'Approved By',
      'Approved At',
      'Paid By',
      'Paid At',
    ];
    const rows = sourceBills.map((b) => [
      b.customerName,
      b.periodLabel,
      `${b.periodStart} to ${b.periodEnd}`,
      b.completedDays,
      b.pausedDays,
      b.missedDays,
      b.totalLitres,
      b.milkPrice,
      b.totalAmount,
      b.statusLabel,
      b.paymentStatus === 'approved' || b.paymentStatus === 'paid' ? 'Yes' : 'No',
      b.approvedByName || '',
      formatCsvTimestamp(b.approvedAt),
      b.paidByName || '',
      formatCsvTimestamp(b.paidAt),
    ]);
    const suffix = onlyApproved ? 'approved' : 'all';
    const filename = `gokula-bills-${selectedMonthKey}-cycle${selectedCycle}-${suffix}.csv`;
    downloadCsvFile(filename, header, rows);
    const approvedCount = sourceBills.filter((b) => b.paymentStatus === 'approved').length;
    const paidCount = sourceBills.filter((b) => b.paymentStatus === 'paid').length;
    onSuccess(
      `Downloaded ${filename} (${sourceBills.length} rows: ${approvedCount} Approved, ${paidCount} Paid).`
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              15-Day Billing &amp; Payments — {periodLabel} (₹{data.milkPrice}/Litre)
            </h3>
            <p className="text-xs text-slate-500">
              Bills are finalized &amp; approvable only after 15 days complete • Paused &amp; missed days excluded
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search customer..."
                className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-green-500 focus:bg-white"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
            >
              <option value="all">All Status</option>
              <option value="in_progress">{BILL_STATUS_LABELS.in_progress}</option>
              <option value="pending_approval">{BILL_STATUS_LABELS.pending_approval}</option>
              <option value="approved">{BILL_STATUS_LABELS.approved}</option>
              <option value="paid">{BILL_STATUS_LABELS.paid}</option>
            </select>
            <select
              value={selectedMonthKey}
              onChange={(e) => {
                onMonthChange(e.target.value);
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
            >
              {availableMonths.map((mk) => (
                <option key={mk} value={mk}>
                  {mk}
                </option>
              ))}
            </select>
            <select
              value={selectedCycle}
              onChange={(e) => {
                onCycleChange(Number(e.target.value));
                setPage(1);
              }}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
            >
              <option value={1}>Day 1–15</option>
              <option value={2}>Day 16–30/31</option>
            </select>
            <button
              type="button"
              disabled={generating || !isPeriodReady}
              onClick={handleGenerateBills}
              title={
                isPeriodReady
                  ? 'Generate/sync completed 15-day bills to Supabase'
                  : 'Available only after 15 days are completed'
              }
              className="rounded-xl bg-green-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {generating ? 'Saving...' : 'Generate 15-Day Bills'}
            </button>
            <button
              type="button"
              onClick={() => exportCsv(false)}
              className="inline-flex items-center gap-1 rounded-xl border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700 hover:bg-green-100"
            >
              <Download className="h-3.5 w-3.5" />
              Report CSV
            </button>
            <button
              type="button"
              onClick={() => exportCsv(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-sky-700 hover:bg-sky-100"
            >
              <Download className="h-3.5 w-3.5" />
              Approved CSV
            </button>
          </div>
        </div>

        {readyPeriodsSummary.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-green-200 bg-green-50/70 px-4 py-2.5 text-xs">
            <span className="font-bold text-green-900">
              Completed 15-Day Cycles Ready for Action:
            </span>
            {readyPeriodsSummary.map((p) => {
              const active =
                p.monthKey === selectedMonthKey && p.cycle === Number(selectedCycle);
              return (
                <button
                  key={p.key}
                  type="button"
                  onClick={() => {
                    onMonthChange(p.monthKey);
                    onCycleChange(p.cycle);
                    setPage(1);
                  }}
                  className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                    active
                      ? 'bg-green-700 text-white'
                      : 'border border-green-200 bg-white text-green-800 hover:bg-green-100'
                  }`}
                >
                  {p.monthKey} ({p.periodLabel}) — {p.pendingApprovalCount} to approve, {p.approvedCount} unpaid
                </button>
              );
            })}
          </div>
        )}

        {!isPeriodReady && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-semibold text-amber-900">
            <Clock className="h-4 w-4 shrink-0 text-amber-700" />
            <span>
              Billing Period in Progress ({periodLabel}): Final bill generation and Admin approval are locked until all 15 days are completed.
            </span>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                <th className="py-3 pr-4">Customer</th>
                <th className="py-3 pr-4">Billing Period</th>
                <th className="py-3 pr-4">Days (Done / Excluded)</th>
                <th className="py-3 pr-4">Delivered Litres</th>
                <th className="py-3 pr-4">Total Amount</th>
                <th className="py-3 pr-4">Billing Status</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagedBills.map((bill) => (
                <tr key={bill.id}>
                  <td className="py-3 pr-4 font-semibold text-slate-900">
                    {bill.customerName}
                  </td>
                  <td className="py-3 pr-4 text-xs">
                    <p className="font-semibold text-slate-800">{bill.periodLabel}</p>
                    <p className="text-[11px] text-slate-400">
                      {bill.periodStart} to {bill.periodEnd}
                    </p>
                  </td>
                  <td className="py-3 pr-4 text-xs">
                    <p className="font-semibold text-slate-800">{bill.completedDays} days</p>
                    <p className="text-[11px] text-slate-400">
                      {bill.pausedDays} paused • {bill.missedDays} missed
                    </p>
                  </td>
                  <td className="py-3 pr-4 font-semibold">{bill.totalLitres} L</td>
                  <td className="py-3 pr-4">
                    <p className="font-bold text-slate-900">
                      ₹{bill.totalAmount.toLocaleString('en-IN')}
                    </p>
                    <p className="text-[11px] font-medium text-green-800">
                      {bill.formulaText}
                    </p>
                  </td>
                  <td className="py-3 pr-4">
                    <span
                      className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        BILL_STATUS_BADGE[bill.paymentStatus] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {bill.statusLabel}
                    </span>
                    {bill.approvedAt && (
                      <p className="mt-1 text-[10px] text-slate-500">
                        Approved {new Date(bill.approvedAt).toLocaleDateString('en-IN')}
                        {bill.approvedByName ? ` by ${bill.approvedByName}` : ''}
                      </p>
                    )}
                    {bill.paidAt && (
                      <p className="text-[10px] font-medium text-green-700">
                        Paid {new Date(bill.paidAt).toLocaleDateString('en-IN')}
                        {bill.paidByName ? ` by ${bill.paidByName}` : ''}
                      </p>
                    )}
                  </td>
                  <td className="py-3 text-right">
                    {!bill.isPeriodComplete ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-semibold text-slate-600">
                        <Clock className="h-3.5 w-3.5" />
                        Billing Period in Progress
                      </span>
                    ) : bill.canApprove ? (
                      <button
                        type="button"
                        disabled={approvingId === bill.customerId}
                        onClick={() => handleApproveBill(bill)}
                        className="inline-flex items-center gap-1 rounded-lg bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {approvingId === bill.customerId ? 'Approving...' : 'Approve Bill'}
                      </button>
                    ) : bill.canMarkPaid ? (
                      <button
                        type="button"
                        disabled={payingId === bill.customerId}
                        onClick={() => handleMarkAsPaid(bill)}
                        className="inline-flex items-center gap-1 rounded-lg bg-green-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
                      >
                        <IndianRupee className="h-3.5 w-3.5" />
                        {payingId === bill.customerId ? 'Saving...' : 'Mark as Paid'}
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-green-700">
                        {bill.paymentStatus === 'paid' ? 'Paid ✓' : 'Approved (₹0)'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <PaginationBar
          page={safePage}
          totalPages={totalPages}
          totalItems={filteredBills.length}
          onPageChange={setPage}
        />
      </div>

      {/* Recorded Payments History */}
      <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Payments History ({filteredPayments.length} of {data.payments.length})
            </h3>
            <p className="text-xs text-slate-500">
              Filter confirmed payments by customer, date, or payment method
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={paySearch}
                onChange={(e) => setPaySearch(e.target.value)}
                placeholder="Filter by customer..."
                className="rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs outline-none focus:border-green-500 focus:bg-white"
              />
            </div>
            <input
              type="date"
              value={payDate}
              onChange={(e) => setPayDate(e.target.value)}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
            />
            {payDate && (
              <button
                type="button"
                onClick={() => setPayDate('')}
                className="rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-600"
              >
                All Dates
              </button>
            )}
            <select
              value={payMethodFilter}
              onChange={(e) => setPayMethodFilter(e.target.value)}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold outline-none focus:border-green-500"
            >
              <option value="all">All Methods</option>
              <option value="UPI">UPI</option>
              <option value="Cash">Cash</option>
              <option value="Bank Transfer">Bank Transfer</option>
              <option value="Card">Card</option>
            </select>
          </div>
        </div>
        {filteredPayments.length === 0 ? (
          <p className="mt-4 text-sm text-slate-500">
            No matching payments recorded yet.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
                  <th className="py-2.5 pr-4">Customer</th>
                  <th className="py-2.5 pr-4">Method</th>
                  <th className="py-2.5 pr-4">Reference No</th>
                  <th className="py-2.5 pr-4">Paid At</th>
                  <th className="py-2.5">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-4 font-semibold text-slate-900">
                      {data.customers.find((c) => c.id === p.customer_id)?.name ||
                        'Customer'}
                    </td>
                    <td className="py-2.5 pr-4 text-xs font-medium text-slate-700">
                      {p.payment_method}
                    </td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-500">
                      {p.reference_no || '—'}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-slate-500">
                      {new Date(p.paid_at).toLocaleDateString('en-IN')}
                    </td>
                    <td className="py-2.5 font-bold text-green-700">
                      ₹{Number(p.amount).toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function AdminSettingsPage({ milkPrice, onSuccess, onError, onReload }) {
  const [priceInput, setPriceInput] = useState(milkPrice);
  const [saving, setSaving] = useState(false);

  async function handleSave(e) {
    e.preventDefault();
    setSaving(true);
    onError('');
    try {
      await dairyService.adminUpdateMilkPrice(priceInput);
      onSuccess(`Updated milk price to ₹${priceInput} per litre.`);
      await onReload();
    } catch (err) {
      onError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-lg rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <h3 className="text-base font-bold text-slate-900">
        Manage Milk Price (INR per Litre)
      </h3>
      <p className="mt-1 text-xs text-slate-500">
        Initial price is ₹56/litre. Updating this updates active customer
        subscriptions in Supabase.
      </p>
      <form onSubmit={handleSave} className="mt-4 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Milk Price (₹ / Litre)
          </label>
          <input
            type="number"
            step="0.5"
            min="1"
            required
            value={priceInput}
            onChange={(e) => setPriceInput(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm outline-none focus:border-green-500"
          />
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-xl bg-green-700 px-5 py-2.5 text-xs font-semibold text-white hover:bg-green-800 disabled:opacity-60"
        >
          {saving ? 'Updating...' : 'Update Milk Price'}
        </button>
      </form>
    </div>
  );
}

