import { useCallback, useEffect, useMemo, useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Truck,
  Users,
  PauseCircle,
  CheckCircle2,
  XCircle,
  Clock,
  MapPin,
  Phone,
  AlertCircle,
  Loader2,
  Droplets,
  Search,
  RotateCcw,
  CalendarDays,
  PlusCircle,
} from 'lucide-react';
import RoleLayout from '../components/RoleLayout';
import StatCard from '../components/StatCard';
import { useAuth } from '../context/AuthContext';
import { dairyService, todayIsoDate } from '../services/dairyService';

const STAFF_NAV = [
  { to: '/staff', label: 'Staff Home', icon: LayoutDashboard, end: true },
  { to: '/staff/deliveries', label: "Today's Deliveries", icon: Truck },
  { to: '/staff/customers', label: 'Assigned Customers', icon: Users },
  { to: '/staff/paused', label: 'Paused Customers', icon: PauseCircle },
];

export default function StaffPortal() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [submittingId, setSubmittingId] = useState(null);

  const loadData = useCallback(async () => {
    if (!user?.id) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await dairyService.fetchStaffPortal(user.id);
      setData(res);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load staff deliveries.');
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const today = todayIsoDate();
  const [selectedDate, setSelectedDate] = useState(today);

  // Upcoming/today extra milk requests (delivery quantity > base subscription or tagged Extra)
  const upcomingExtraRequests = useMemo(() => {
    if (!data?.staffProfile) return [];
    const custById = new Map(data.customers.map((c) => [c.id, c]));
    const subByCust = new Map(data.subscriptions.map((s) => [s.customer_id, s]));

    return data.deliveries
      .filter((d) => {
        if (d.delivery_date < today) return false;
        const cust = custById.get(d.customer_id);
        if (!cust) return false;
        const sub = subByCust.get(d.customer_id);
        const baseQty = Number(sub?.daily_quantity || 1);
        const extraQty = Number((Number(d.quantity || 0) - baseQty).toFixed(2));
        const hasExtraNote = String(d.notes || '').toLowerCase().includes('extra');
        return extraQty > 0 || hasExtraNote;
      })
      .map((d) => {
        const cust = custById.get(d.customer_id);
        const sub = subByCust.get(d.customer_id);
        const baseQty = Number(sub?.daily_quantity || 1);
        const scheduledQty = Number(d.quantity || baseQty);
        const extraQty = Math.max(0, Number((scheduledQty - baseQty).toFixed(2)));
        return {
          id: d.id,
          customerId: cust.id,
          customerName: cust.name,
          address: cust.address,
          deliveryDate: d.delivery_date,
          baseQuantity: baseQty,
          extraQuantity: extraQty,
          totalQuantity: scheduledQty,
          status: d.status,
          notes: d.notes || '',
        };
      })
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  }, [data, today]);

  const extraByCustomerId = useMemo(() => {
    const map = new Map();
    upcomingExtraRequests.forEach((req) => {
      if (!map.has(req.customerId)) map.set(req.customerId, []);
      map.get(req.customerId).push(req);
    });
    return map;
  }, [upcomingExtraRequests]);

  // Combine assigned customers + selected date's delivery record + pause status
  const todayStops = useMemo(() => {
    if (!data?.staffProfile) return [];
    const subByCust = new Map(
      data.subscriptions.map((s) => [s.customer_id, s])
    );
    const delByCustForDate = new Map(
      data.deliveries
        .filter((d) => d.delivery_date === selectedDate)
        .map((d) => [d.customer_id, d])
    );

    return data.customers.map((customer) => {
      const sub = subByCust.get(customer.id);
      const del = delByCustForDate.get(customer.id);
      const activePause = data.pauses.find(
        (p) =>
          p.customer_id === customer.id &&
          selectedDate >= p.start_date &&
          selectedDate <= p.end_date
      );
      const isPaused = sub?.status === 'paused' || Boolean(activePause);

      let status = del?.status || (isPaused ? 'paused' : 'pending');
      if (isPaused && status === 'pending') status = 'paused';

      const baseQuantity = Number(sub?.daily_quantity || 1);
      const scheduledQuantity =
        del && Number(del.quantity) > 0 ? Number(del.quantity) : baseQuantity;
      const extraQuantity = Math.max(
        0,
        Number((scheduledQuantity - baseQuantity).toFixed(2))
      );

      return {
        customerId: customer.id,
        customerName: customer.name,
        address: customer.address,
        phone: customer.phone,
        route: customer.route_name,
        slot: customer.delivery_slot,
        note: del?.notes || customer.delivery_note,
        baseQuantity,
        extraQuantity,
        dailyQuantity: scheduledQuantity,
        unitPrice: Number(sub?.milk_price || 56),
        existingDeliveryId: del?.id || null,
        status,
        pauseReason: activePause?.reason || '',
        upcomingExtras: extraByCustomerId.get(customer.id) || [],
      };
    });
  }, [data, selectedDate, extraByCustomerId]);

  const activeStops = todayStops.filter((s) => s.status !== 'paused');
  const pausedStops = todayStops.filter((s) => s.status === 'paused');
  const completedStops = activeStops.filter((s) => s.status === 'completed');
  const pendingStops = activeStops.filter((s) => s.status === 'pending');

  async function handleMarkStatus(stop, nextStatus) {
    if (!data?.staffProfile) return;
    setSubmittingId(stop.customerId);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await dairyService.recordStaffDeliveryStatus({
        existingDeliveryId: stop.existingDeliveryId,
        customerId: stop.customerId,
        staffId: data.staffProfile.id,
        deliveryDate: selectedDate,
        quantity: stop.dailyQuantity,
        unitPrice: stop.unitPrice,
        status: nextStatus,
        notes: stop.note,
      });
      setSuccessMsg(
        `Saved ${stop.customerName} (${selectedDate}) as ${
          nextStatus === 'completed' ? 'Completed' : 'Not Delivered'
        }.`
      );
      await loadData();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmittingId(null);
    }
  }

  async function handleResetStatus(stop) {
    if (!data?.staffProfile || !stop.existingDeliveryId) return;
    setSubmittingId(stop.customerId);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      await dairyService.resetStaffDeliveryStatus({
        existingDeliveryId: stop.existingDeliveryId,
        staffId: data.staffProfile.id,
        deliveryDate: selectedDate,
        dailyQuantity: stop.dailyQuantity,
      });
      setSuccessMsg(`Reset ${stop.customerName} (${selectedDate}) back to Pending.`);
      await loadData();
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmittingId(null);
    }
  }

  return (
    <RoleLayout
      roleTitle="Delivery Staff Portal"
      roleSubtitle="Assigned morning route deliveries (strictly delivery access only)"
      navItems={STAFF_NAV}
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
            Loading assigned route from Supabase...
          </span>
        </div>
      ) : !data?.staffProfile ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
          Your account is not linked to an active row in{' '}
          <code>public.delivery_staff</code> yet. Ask your Admin to add or link
          your staff profile.
        </div>
      ) : (
        <Routes>
          <Route
            index
            element={
              <StaffHome
                staffProfile={data.staffProfile}
                activeStops={activeStops}
                completedStops={completedStops}
                pendingStops={pendingStops}
                pausedStops={pausedStops}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                upcomingExtraRequests={upcomingExtraRequests}
                submittingId={submittingId}
                onMarkStatus={handleMarkStatus}
                onResetStatus={handleResetStatus}
              />
            }
          />
          <Route
            path="deliveries"
            element={
              <StaffDeliveriesPage
                stops={activeStops}
                selectedDate={selectedDate}
                onDateChange={setSelectedDate}
                upcomingExtraRequests={upcomingExtraRequests}
                submittingId={submittingId}
                onMarkStatus={handleMarkStatus}
                onResetStatus={handleResetStatus}
              />
            }
          />
          <Route
            path="customers"
            element={<StaffCustomersPage stops={todayStops} />}
          />
          <Route
            path="paused"
            element={<StaffPausedPage pausedStops={pausedStops} />}
          />
          <Route path="*" element={<Navigate to="/staff" replace />} />
        </Routes>
      )}
    </RoleLayout>
  );
}

function UpcomingExtraRequestsBanner({
  requests,
  selectedDate,
  onSelectDate,
}) {
  if (!requests || requests.length === 0) return null;
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <PlusCircle className="h-4 w-4 text-amber-700 shrink-0" />
          <h3 className="text-sm font-bold text-amber-950">
            Special Extra Milk Requests ({requests.length})
          </h3>
        </div>
        <span className="text-[11px] font-semibold text-amber-800">
          Scheduled customer add-on quantities
        </span>
      </div>
      <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
        {requests.map((req) => (
          <div
            key={req.id}
            className="flex flex-col justify-between gap-2 rounded-xl border border-amber-200 bg-white p-3 sm:flex-row sm:items-center"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-bold text-slate-900">{req.customerName}</p>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-900">
                  +{req.extraQuantity} L Extra
                </span>
                <span className="rounded-full bg-green-100 px-2 py-0.5 text-[11px] font-bold text-green-800">
                  Total {req.totalQuantity} L
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600">
                Date: <strong>{req.deliveryDate}</strong> • Base {req.baseQuantity} L + {req.extraQuantity} L Extra
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">{req.address}</p>
              {req.notes && (
                <p className="mt-1 text-[11px] font-medium text-amber-800">{req.notes}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onSelectDate(req.deliveryDate)}
              className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                selectedDate === req.deliveryDate
                  ? 'bg-green-700 text-white'
                  : 'border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
              }`}
            >
              {selectedDate === req.deliveryDate ? `Viewing ${req.deliveryDate}` : `Open ${req.deliveryDate} →`}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function StaffHome({
  staffProfile,
  activeStops,
  completedStops,
  pendingStops,
  pausedStops,
  selectedDate,
  onDateChange,
  upcomingExtraRequests,
  submittingId,
  onMarkStatus,
  onResetStatus,
}) {
  const totalLitres = activeStops.reduce((s, i) => s + i.dailyQuantity, 0);
  const finishedStops = activeStops.filter((s) => s.status !== 'pending').length;
  const pct = activeStops.length > 0 ? Math.round((finishedStops / activeStops.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-green-100 bg-white p-4 shadow-xs sm:flex-row sm:items-center">
        <div>
          <h2 className="text-lg font-bold text-slate-900">
            Hello, {staffProfile.full_name}
          </h2>
          <p className="text-xs text-slate-500">
            Assigned Route: {staffProfile.route_name} • Viewing: {selectedDate}
          </p>
        </div>
        <span className="w-fit rounded-full bg-green-100 px-3 py-1 text-xs font-bold text-green-800">
          {finishedStops} / {activeStops.length} Stops Completed ({pct}%)
        </span>
      </div>

      <UpcomingExtraRequestsBanner
        requests={upcomingExtraRequests}
        selectedDate={selectedDate}
        onSelectDate={onDateChange}
      />

      <div className="rounded-2xl border border-green-100 bg-white p-4 shadow-xs">
        <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
          <span>Today&apos;s Route Completion ({finishedStops} of {activeStops.length} active stops)</span>
          <span className="text-green-700">{pct}%</span>
        </div>
        <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full rounded-full bg-green-600 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          title="Assigned Active Stops"
          value={activeStops.length}
          subtitle={`Route: ${staffProfile.route_name}`}
          icon={Truck}
          tone="emerald"
        />
        <StatCard
          title="Pending Today"
          value={pendingStops.length}
          subtitle="Remaining deliveries"
          icon={Clock}
          tone="amber"
        />
        <StatCard
          title="Completed Today"
          value={completedStops.length}
          subtitle={`${totalLitres.toFixed(1)} L total route`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Paused Customers"
          value={pausedStops.length}
          subtitle="Skip delivery today"
          icon={PauseCircle}
          tone="slate"
        />
      </div>

      <StaffDeliveriesPage
        stops={activeStops}
        selectedDate={selectedDate}
        onDateChange={onDateChange}
        upcomingExtraRequests={upcomingExtraRequests}
        submittingId={submittingId}
        onMarkStatus={onMarkStatus}
        onResetStatus={onResetStatus}
      />
    </div>
  );
}

function StaffDeliveriesPage({
  stops,
  selectedDate,
  onDateChange,
  upcomingExtraRequests = [],
  submittingId,
  onMarkStatus,
  onResetStatus,
}) {
  const [filter, setFilter] = useState('all');
  const [search, setSearch] = useState('');
  const today = todayIsoDate();
  const specialDates = Array.from(
    new Set([today, ...upcomingExtraRequests.map((r) => r.deliveryDate)])
  );

  const filtered = stops.filter((s) => {
    if (filter !== 'all' && s.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        s.customerName.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.route.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-green-100 bg-white p-4 shadow-xs lg:flex-row lg:items-center">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Delivery List ({selectedDate})
          </h3>
          <p className="text-xs text-slate-500">
            Mark each stop as Completed or Not Delivered (switch date for scheduled extra milk requests)
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {specialDates.map((dt) => (
              <button
                key={dt}
                type="button"
                onClick={() => onDateChange(dt)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  selectedDate === dt
                    ? 'bg-green-700 text-white'
                    : 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                }`}
              >
                <CalendarDays className="h-3 w-3" />
                {dt === today ? `Today (${dt})` : `${dt} (+Extra)`}
              </button>
            ))}
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => e.target.value && onDateChange(e.target.value)}
              className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-700 outline-none focus:border-green-500"
            />
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search customer or address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs outline-none focus:border-green-500 focus:bg-white sm:w-56"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[
              { id: 'all', label: `All (${stops.length})` },
              {
                id: 'pending',
                label: `Pending (${stops.filter((s) => s.status === 'pending').length})`,
              },
              {
                id: 'completed',
                label: `Delivered (${stops.filter((s) => s.status === 'completed').length})`,
              },
              {
                id: 'not_delivered',
                label: `Missed (${stops.filter((s) => s.status === 'not_delivered').length})`,
              },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition ${
                  filter === tab.id
                    ? 'bg-green-700 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-green-50'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-green-100 bg-white p-8 text-center text-sm text-slate-500">
          No deliveries in this view.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((stop) => {
            const busy = submittingId === stop.customerId;
            return (
              <div
                key={stop.customerId}
                className="flex flex-col justify-between rounded-2xl border border-green-100 bg-white p-4 shadow-xs sm:p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h4 className="text-base font-bold text-slate-900">
                        {stop.customerName}
                      </h4>
                      <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-green-700" />
                        {stop.address}
                      </p>
                    </div>
                    <div className="rounded-xl border border-green-200 bg-green-50 px-3 py-1.5 text-right shrink-0">
                      <p className="text-base font-extrabold text-green-800">
                        {stop.dailyQuantity} L
                      </p>
                      <p className="text-[10px] text-green-700">
                        {stop.extraQuantity > 0
                          ? `Base ${stop.baseQuantity}L + ${stop.extraQuantity}L Extra`
                          : 'Daily Qty'}
                      </p>
                    </div>
                  </div>

                  {stop.extraQuantity > 0 && (
                    <div className="mt-2 inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      <PlusCircle className="h-3 w-3" />+{stop.extraQuantity} L Extra Request
                    </div>
                  )}

                  {stop.phone && (
                    <a
                      href={`tel:${stop.phone}`}
                      className="mt-3 inline-flex items-center gap-1 rounded-lg bg-green-50 px-2.5 py-1 text-xs font-semibold text-green-700"
                    >
                      <Phone className="h-3 w-3" />
                      {stop.phone}
                    </a>
                  )}
                  {stop.note && (
                    <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      Note: {stop.note}
                    </p>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3">
                  {stop.status === 'pending' ? (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onMarkStatus(stop, 'completed')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-green-700 px-3 py-2.5 text-xs font-bold text-white hover:bg-green-800 disabled:opacity-60"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {busy ? 'Saving...' : 'Mark Delivered'}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => onMarkStatus(stop, 'not_delivered')}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 py-2.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-60"
                      >
                        <XCircle className="h-4 w-4" />
                        Mark Missed
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 text-xs font-bold">
                      <span
                        className={
                          stop.status === 'completed'
                            ? 'text-green-700'
                            : 'text-red-700'
                        }
                      >
                        {stop.status === 'completed'
                          ? 'Delivered (Recorded)'
                          : 'Missed (Recorded)'}
                      </span>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 uppercase ${
                            stop.status === 'completed'
                              ? 'bg-green-100 text-green-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {stop.status.replace('_', ' ')}
                        </span>
                        {stop.existingDeliveryId && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => onResetStatus(stop)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 disabled:opacity-50"
                            title="Undo mistake and revert to Pending"
                          >
                            <RotateCcw className="h-3 w-3" />
                            Undo
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StaffCustomersPage({ stops }) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const filtered = stops.filter((s) => {
    if (statusFilter !== 'all' && s.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        s.customerName.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        s.route.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Assigned Customers ({filtered.length} of {stops.length})
          </h3>
          <p className="text-xs text-slate-500">
            Only customers assigned to your delivery route are visible
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold outline-none focus:border-green-500"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="completed">Completed</option>
            <option value="not_delivered">Not Delivered</option>
            <option value="paused">Paused</option>
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name or address..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-xs outline-none focus:border-green-500 focus:bg-white sm:w-52"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-xs font-semibold text-slate-400 uppercase">
              <th className="py-3 pr-4">Customer</th>
              <th className="py-3 pr-4">Address</th>
              <th className="py-3 pr-4">Daily Milk</th>
              <th className="py-3">Today Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((s) => (
              <tr key={s.customerId}>
                <td className="py-3 pr-4 font-semibold text-slate-900">
                  {s.customerName}
                </td>
                <td className="py-3 pr-4 text-xs text-slate-600">
                  {s.address}
                </td>
                <td className="py-3 pr-4 font-bold text-green-700">
                  <div className="inline-flex flex-wrap items-center gap-1.5">
                    <span className="inline-flex items-center gap-1">
                      <Droplets className="h-3.5 w-3.5" />
                      {s.dailyQuantity} L
                    </span>
                    {(s.upcomingExtras || []).map((req) => (
                      <span
                        key={req.id}
                        className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-900"
                      >
                        +{req.extraQuantity} L Extra on {req.deliveryDate}
                      </span>
                    ))}
                  </div>
                </td>
                <td className="py-3 text-xs font-semibold capitalize">
                  <span
                    className={`rounded-full px-2.5 py-0.5 uppercase ${
                      s.status === 'completed'
                        ? 'bg-green-100 text-green-700'
                        : s.status === 'pending'
                          ? 'bg-sky-100 text-sky-700'
                          : s.status === 'not_delivered'
                            ? 'bg-red-100 text-red-700'
                            : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {s.status.replace('_', ' ')}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function StaffPausedPage({ pausedStops }) {
  return (
    <div className="rounded-2xl border border-green-100 bg-white p-6 shadow-xs">
      <h3 className="text-base font-bold text-slate-900">
        Paused Customers Today ({pausedStops.length})
      </h3>
      <p className="text-xs text-slate-500">
        Do not deliver milk to these assigned households today
      </p>
      {pausedStops.length === 0 ? (
        <p className="mt-6 text-sm text-slate-500">
          No paused customers on your route today.
        </p>
      ) : (
        <div className="mt-4 space-y-3">
          {pausedStops.map((s) => (
            <div
              key={s.customerId}
              className="flex flex-col justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center"
            >
              <div>
                <p className="font-bold text-slate-900">{s.customerName}</p>
                <p className="text-xs text-slate-600">
                  {s.address} • {s.dailyQuantity} L/day
                </p>
                {s.pauseReason && (
                  <p className="mt-1 text-xs font-medium text-amber-800">
                    Reason: {s.pauseReason}
                  </p>
                )}
              </div>
              <span className="w-fit rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 uppercase">
                Paused
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

