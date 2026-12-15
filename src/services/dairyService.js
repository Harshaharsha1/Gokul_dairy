import { supabase } from '../lib/supabaseClient.js';
import {
  DEFAULT_MILK_PRICE,
  calculateCustomerPeriodBill,
  extractBillingMonths,
} from '../utils/billingCalculator.js';
import {
  cleanEmail,
  cleanFullName,
  validateCity,
  validateEmailAddress,
  validateFullName,
  validateHouseNumber,
  validateMilkQuantity,
  validatePhoneNumber,
  validatePinCode,
  validateStreetArea,
} from '../utils/authValidation.js';

function mapCustomerDbError(error) {
  if (!error) return null;
  const msg = String(error.message || '');
  if (error.code === '23505' || msg.includes('duplicate key')) {
    if (msg.includes('uq_customers_phone') || msg.toLowerCase().includes('phone')) {
      return new Error('This 10-digit mobile number is already registered.');
    }
    if (msg.toLowerCase().includes('email')) {
      return new Error('An account with this email address already exists.');
    }
  }
  return new Error(msg || 'Database operation failed.');
}

function buildValidatedCustomerFields(form, { requireEmail = false } = {}) {
  const nameErr = validateFullName(form.name);
  if (nameErr) throw new Error(nameErr);
  const name = cleanFullName(form.name);

  const phoneErr = validatePhoneNumber(form.phone);
  if (phoneErr) throw new Error(phoneErr);
  const phone = String(form.phone || '').trim();

  let email = undefined;
  if (requireEmail || form.email !== undefined) {
    const emailErr = validateEmailAddress(form.email || '');
    if (requireEmail && emailErr) throw new Error(emailErr);
    if (!emailErr) email = cleanEmail(form.email);
  }

  const rawAddress = String(form.address || '').trim();
  const hasStructured =
    form.house_number !== undefined &&
    form.street_area !== undefined &&
    form.city !== undefined &&
    form.pin_code !== undefined;

  let house_number;
  let street_area;
  let city;
  let pin_code;

  if (hasStructured) {
    const hErr = validateHouseNumber(form.house_number);
    const sErr = validateStreetArea(form.street_area);
    const cErr = validateCity(form.city);
    const pErr = validatePinCode(form.pin_code);
    if (hErr) throw new Error(hErr);
    if (sErr) throw new Error(sErr);
    if (cErr) throw new Error(cErr);
    if (pErr) throw new Error(pErr);
    house_number = String(form.house_number).trim();
    street_area = String(form.street_area).trim();
    city = cleanFullName(form.city);
    pin_code = String(form.pin_code).trim();
  } else {
    if (!rawAddress) throw new Error('Delivery address is required.');
    const parts = rawAddress.split(',').map((p) => p.trim()).filter(Boolean);
    const pinMatch = rawAddress.match(/\b([0-9]{6})\b/);
    pin_code = pinMatch ? pinMatch[1] : '570001';
    house_number = parts[0] || rawAddress;
    street_area = parts.length > 1 ? parts.slice(1, -1).join(', ') || parts[1] : rawAddress;
    const rawCityPart = parts.length >= 3 ? parts[parts.length - 1].replace(/\s*-?\s*[0-9]{6}\s*$/, '').trim() : '';
    city = rawCityPart && !/[0-9]/.test(rawCityPart) ? cleanFullName(rawCityPart) : 'Mysuru';
  }

  const address =
    rawAddress || `${house_number}, ${street_area}, ${city} - ${pin_code}`;

  return {
    name,
    phone,
    email,
    house_number,
    street_area,
    city,
    pin_code,
    address,
  };
}

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysIso(baseDateStr, offsetDays) {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d + offsetDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function assertSupabase() {
  if (!supabase) {
    throw new Error('Supabase client is not configured. Check .env.');
  }
}

async function fetchAllRows(buildQuery, pageSize = 1000) {
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) throw new Error(error.message);
    if (!data || data.length === 0) break;
    rows.push(...data);
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

export const dairyService = {
  // =========================================================================
  // CUSTOMER PORTAL (Strictly scoped by RLS to own records)
  // =========================================================================
  async fetchCustomerPortal(userId) {
    assertSupabase();

    const [custRes, priceRes] = await Promise.all([
      supabase
        .from('customers')
        .select('*')
        .eq('user_id', userId)
        .maybeSingle(),
      supabase
        .from('app_settings')
        .select('numeric_value')
        .eq('setting_key', 'milk_price')
        .maybeSingle(),
    ]);

    if (custRes.error) throw new Error(custRes.error.message);
    const milkPrice = Number(priceRes.data?.numeric_value || DEFAULT_MILK_PRICE);
    const customer = custRes.data;

    if (!customer) {
      return {
        customer: null,
        subscription: null,
        pauses: [],
        deliveries: [],
        bills: [],
        payments: [],
        milkPrice,
      };
    }

    const [subRes, pausesRes, delRes, billsRes, payRes] = await Promise.all([
      supabase
        .from('subscriptions')
        .select('*')
        .eq('customer_id', customer.id)
        .maybeSingle(),
      supabase
        .from('pauses')
        .select('*')
        .eq('customer_id', customer.id)
        .order('start_date', { ascending: false }),
      supabase
        .from('deliveries')
        .select('*')
        .eq('customer_id', customer.id)
        .order('delivery_date', { ascending: false }),
      supabase
        .from('bills')
        .select('*')
        .eq('customer_id', customer.id)
        .order('billing_month', { ascending: false }),
      supabase
        .from('payments')
        .select('*')
        .eq('customer_id', customer.id)
        .order('paid_at', { ascending: false }),
    ]);

    if (subRes.error) throw new Error(subRes.error.message);
    if (pausesRes.error) throw new Error(pausesRes.error.message);
    if (delRes.error) throw new Error(delRes.error.message);
    if (billsRes.error) throw new Error(billsRes.error.message);
    if (payRes.error) throw new Error(payRes.error.message);

    return {
      customer,
      subscription: subRes.data,
      pauses: pausesRes.data || [],
      deliveries: delRes.data || [],
      bills: billsRes.data || [],
      payments: payRes.data || [],
      milkPrice: Number(subRes.data?.milk_price || milkPrice),
    };
  },

  async updateCustomerProfile(customerId, updates) {
    assertSupabase();
    const fields = buildValidatedCustomerFields(updates);
    const { error } = await supabase
      .from('customers')
      .update({
        name: fields.name,
        phone: fields.phone,
        house_number: fields.house_number,
        street_area: fields.street_area,
        city: fields.city,
        pin_code: fields.pin_code,
        address: fields.address,
        route_name: updates.route_name,
        delivery_note: updates.delivery_note?.trim() || '',
        updated_at: new Date().toISOString(),
      })
      .eq('id', customerId);

    if (error) throw mapCustomerDbError(error);
  },

  async pauseCustomerDelivery(customerId, { startDate, endDate, reason }) {
    assertSupabase();
    if (!startDate || !endDate) {
      throw new Error('Start date and end date are required.');
    }
    if (endDate < startDate) {
      throw new Error('Pause end date cannot be before start date.');
    }

    const today = todayIsoDate();
    const isPausedToday = today >= startDate && today <= endDate;

    const { error: pauseErr } = await supabase.from('pauses').insert({
      customer_id: customerId,
      start_date: startDate,
      end_date: endDate,
      reason: reason?.trim() || 'Customer requested pause',
      status: 'active',
    });
    if (pauseErr) throw new Error(pauseErr.message);

    // Only mark the subscription paused immediately if today falls within the pause window;
    // future pauses remain 'active' until startDate so today's deliveries are not skipped.
    if (isPausedToday) {
      const { error: subErr } = await supabase
        .from('subscriptions')
        .update({ status: 'paused', updated_at: new Date().toISOString() })
        .eq('customer_id', customerId);
      if (subErr) throw new Error(subErr.message);

      await supabase
        .from('deliveries')
        .update({ status: 'paused', quantity: 0, notes: reason?.trim() || '' })
        .eq('customer_id', customerId)
        .eq('delivery_date', today)
        .eq('status', 'pending');
    }
  },

  async resumeCustomerDelivery(customerId, dailyQuantity) {
    assertSupabase();
    const { error: pauseErr } = await supabase
      .from('pauses')
      .update({ status: 'resumed' })
      .eq('customer_id', customerId)
      .eq('status', 'active');
    if (pauseErr) throw new Error(pauseErr.message);

    const { error: subErr } = await supabase
      .from('subscriptions')
      .update({ status: 'active', updated_at: new Date().toISOString() })
      .eq('customer_id', customerId);
    if (subErr) throw new Error(subErr.message);

    const today = todayIsoDate();
    await supabase
      .from('deliveries')
      .update({ status: 'pending', quantity: dailyQuantity })
      .eq('customer_id', customerId)
      .eq('delivery_date', today)
      .eq('status', 'paused');
  },

  // =========================================================================
  // DELIVERY STAFF PORTAL (Strictly assigned customers & deliveries; no bills)
  // =========================================================================
  async fetchStaffPortal(userId) {
    assertSupabase();

    const { data: staffRow, error: staffErr } = await supabase
      .from('delivery_staff')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (staffErr) throw new Error(staffErr.message);
    if (!staffRow) {
      return {
        staffProfile: null,
        assignments: [],
        customers: [],
        subscriptions: [],
        pauses: [],
        deliveries: [],
      };
    }

    const [
      assignments,
      customers,
      subscriptions,
      pauses,
      deliveries,
    ] = await Promise.all([
      fetchAllRows(() =>
        supabase
          .from('staff_assignments')
          .select('*')
          .eq('staff_id', staffRow.id)
          .eq('is_active', true)
      ),
      fetchAllRows(() =>
        supabase.from('customers').select('*').eq('is_active', true)
      ),
      fetchAllRows(() => supabase.from('subscriptions').select('*')),
      fetchAllRows(() =>
        supabase.from('pauses').select('*').eq('status', 'active')
      ),
      fetchAllRows(() =>
        supabase
          .from('deliveries')
          .select('*')
          .order('delivery_date', { ascending: false })
      ),
    ]);

    return {
      staffProfile: staffRow,
      assignments,
      customers,
      subscriptions,
      pauses,
      deliveries,
    };
  },

  async recordStaffDeliveryStatus({
    existingDeliveryId,
    customerId,
    staffId,
    deliveryDate,
    quantity,
    unitPrice,
    status, // 'completed' | 'not_delivered'
    notes,
  }) {
    assertSupabase();
    if (!['completed', 'not_delivered'].includes(status)) {
      throw new Error('Invalid delivery status.');
    }

    const finalQty = status === 'completed' ? Number(quantity) : 0;
    const deliveredAt = status === 'completed' ? new Date().toISOString() : null;

    if (existingDeliveryId) {
      // Guard prevents duplicate completion of an already completed delivery
      const { data, error } = await supabase
        .from('deliveries')
        .update({
          staff_id: staffId,
          status,
          quantity: finalQty,
          delivered_at: deliveredAt,
          notes: notes || '',
        })
        .eq('id', existingDeliveryId)
        .eq('status', 'pending')
        .select('id');

      if (error) throw new Error(error.message);
      if (!data || data.length === 0) {
        throw new Error(
          'This delivery was already finalized and cannot be recorded twice.'
        );
      }
      return;
    }

    // Insert with duplicate check relying on unique(customer_id, delivery_date)
    const { error } = await supabase.from('deliveries').insert({
      customer_id: customerId,
      staff_id: staffId,
      delivery_date: deliveryDate,
      quantity: finalQty,
      unit_price: Number(unitPrice || DEFAULT_MILK_PRICE),
      status,
      delivered_at: deliveredAt,
      notes: notes || '',
    });

    if (error) {
      if (error.code === '23505') {
        throw new Error(
          'Duplicate delivery prevented: today’s delivery record already exists.'
        );
      }
      throw new Error(error.message);
    }
  },

  async resetStaffDeliveryStatus({
    existingDeliveryId,
    staffId,
    deliveryDate,
    dailyQuantity,
  }) {
    assertSupabase();
    if (!existingDeliveryId) {
      throw new Error('Delivery record ID is missing.');
    }

    const { data, error } = await supabase
      .from('deliveries')
      .update({
        staff_id: staffId,
        status: 'pending',
        quantity: Number(dailyQuantity || 1),
        delivered_at: null,
      })
      .eq('id', existingDeliveryId)
      .eq('delivery_date', deliveryDate)
      .in('status', ['completed', 'not_delivered'])
      .select('id');

    if (error) throw new Error(error.message);
    if (!data || data.length === 0) {
      throw new Error('Could not reset this delivery status.');
    }
  },

  // =========================================================================
  // ADMIN PORTAL (Full operational access under ADMIN RLS)
  // =========================================================================
  async fetchAdminPortal() {
    assertSupabase();

    const [
      customers,
      subscriptions,
      deliveryStaff,
      assignments,
      deliveries,
      pauses,
      bills,
      payments,
      settingsRes,
    ] = await Promise.all([
      fetchAllRows(() =>
        supabase
          .from('customers')
          .select('*')
          .order('created_at', { ascending: false })
      ),
      fetchAllRows(() => supabase.from('subscriptions').select('*')),
      fetchAllRows(() =>
        supabase
          .from('delivery_staff')
          .select('*')
          .order('created_at', { ascending: false })
      ),
      fetchAllRows(() =>
        supabase.from('staff_assignments').select('*').eq('is_active', true)
      ),
      fetchAllRows(() =>
        supabase
          .from('deliveries')
          .select('*')
          .order('delivery_date', { ascending: false })
      ),
      fetchAllRows(() =>
        supabase
          .from('pauses')
          .select('*')
          .order('start_date', { ascending: false })
      ),
      fetchAllRows(() =>
        supabase
          .from('bills')
          .select('*')
          .order('billing_month', { ascending: false })
      ),
      fetchAllRows(() =>
        supabase
          .from('payments')
          .select('*')
          .order('paid_at', { ascending: false })
      ),
      supabase
        .from('app_settings')
        .select('numeric_value')
        .eq('setting_key', 'milk_price')
        .maybeSingle(),
    ]);

    if (settingsRes.error) throw new Error(settingsRes.error.message);

    return {
      customers,
      subscriptions,
      deliveryStaff,
      assignments,
      deliveries,
      pauses,
      bills,
      payments,
      milkPrice: Number(settingsRes.data?.numeric_value || DEFAULT_MILK_PRICE),
    };
  },

  async adminCreateCustomer(form, milkPrice) {
    assertSupabase();
    const fields = buildValidatedCustomerFields(form, { requireEmail: true });
    const qtyErr = validateMilkQuantity(form.daily_quantity);
    if (qtyErr) {
      throw new Error(qtyErr);
    }
    const qty = Number(form.daily_quantity);

    const { data: cust, error: custErr } = await supabase
      .from('customers')
      .insert({
        name: fields.name,
        email: fields.email,
        phone: fields.phone,
        house_number: fields.house_number,
        street_area: fields.street_area,
        city: fields.city,
        pin_code: fields.pin_code,
        address: fields.address,
        route_name: form.route_name || 'Gokulam North',
        delivery_slot: form.delivery_slot || '5:30 AM - 6:15 AM',
        delivery_note: form.delivery_note?.trim() || '',
        terms_accepted: true,
        terms_accepted_at: new Date().toISOString(),
        is_active: true,
      })
      .select('*')
      .single();
    if (custErr) throw mapCustomerDbError(custErr);

    const { error: subErr } = await supabase.from('subscriptions').insert({
      customer_id: cust.id,
      milk_type: form.milk_type || 'Fresh Farm Milk',
      daily_quantity: qty,
      milk_price: Number(milkPrice || DEFAULT_MILK_PRICE),
      status: 'active',
    });
    if (subErr) throw new Error(subErr.message);

    if (form.staff_id) {
      await supabase.from('staff_assignments').upsert(
        {
          customer_id: cust.id,
          staff_id: form.staff_id,
          is_active: true,
        },
        { onConflict: 'customer_id' }
      );
    }

    return cust;
  },

  async adminUpdateCustomer(customerId, form) {
    assertSupabase();
    const fields = buildValidatedCustomerFields(form);
    const qtyErr = validateMilkQuantity(form.daily_quantity);
    if (qtyErr) {
      throw new Error(qtyErr);
    }
    const qty = Number(form.daily_quantity);

    const { error: custErr } = await supabase
      .from('customers')
      .update({
        name: fields.name,
        phone: fields.phone,
        house_number: fields.house_number,
        street_area: fields.street_area,
        city: fields.city,
        pin_code: fields.pin_code,
        address: fields.address,
        route_name: form.route_name || 'Gokulam North',
        delivery_note: form.delivery_note?.trim() || '',
        updated_at: new Date().toISOString(),
      })
      .eq('id', customerId);
    if (custErr) throw mapCustomerDbError(custErr);

    const { error: subErr } = await supabase
      .from('subscriptions')
      .update({
        daily_quantity: qty,
        status: form.sub_status || 'active',
        updated_at: new Date().toISOString(),
      })
      .eq('customer_id', customerId);
    if (subErr) throw new Error(subErr.message);
  },

  async adminUpdateSubscription(customerId, { daily_quantity, status }) {
    assertSupabase();
    const qty = Number(daily_quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Daily quantity must be greater than 0 litres.');
    }
    const { error } = await supabase
      .from('subscriptions')
      .update({
        daily_quantity: qty,
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('customer_id', customerId);
    if (error) throw new Error(error.message);
  },

  async adminToggleCustomerActive(customerId, nextActive) {
    assertSupabase();
    const { error } = await supabase
      .from('customers')
      .update({ is_active: nextActive, updated_at: new Date().toISOString() })
      .eq('id', customerId);
    if (error) throw new Error(error.message);

    await supabase
      .from('subscriptions')
      .update({
        status: nextActive ? 'active' : 'inactive',
        updated_at: new Date().toISOString(),
      })
      .eq('customer_id', customerId);
  },

  async adminCreateDeliveryStaff(form) {
    assertSupabase();
    if (!form.full_name?.trim() || !form.email?.trim()) {
      throw new Error('Staff full name and email are required.');
    }
    const { error } = await supabase.from('delivery_staff').insert({
      full_name: form.full_name.trim(),
      email: form.email.trim().toLowerCase(),
      phone: form.phone?.trim() || '',
      route_name: form.route_name || 'Gokulam North',
      is_active: true,
    });
    if (error) throw new Error(error.message);
  },

  async adminToggleStaffActive(staffId, nextActive) {
    assertSupabase();
    const { error } = await supabase
      .from('delivery_staff')
      .update({ is_active: nextActive, updated_at: new Date().toISOString() })
      .eq('id', staffId);
    if (error) throw new Error(error.message);
  },

  async adminAssignCustomerToStaff(customerId, staffId) {
    assertSupabase();
    if (!staffId) {
      const { error } = await supabase
        .from('staff_assignments')
        .delete()
        .eq('customer_id', customerId);
      if (error) throw new Error(error.message);
      return;
    }

    const { error } = await supabase.from('staff_assignments').upsert(
      {
        customer_id: customerId,
        staff_id: staffId,
        assigned_date: todayIsoDate(),
        is_active: true,
      },
      { onConflict: 'customer_id' }
    );
    if (error) throw new Error(error.message);

    // Update today's pending delivery assignment if present
    await supabase
      .from('deliveries')
      .update({ staff_id: staffId })
      .eq('customer_id', customerId)
      .eq('delivery_date', todayIsoDate())
      .eq('status', 'pending');
  },

  async adminEnsureTodaysDeliveries({ customers, subscriptions, assignments, pauses, milkPrice }) {
    assertSupabase();
    const today = todayIsoDate();
    const subByCust = new Map(subscriptions.map((s) => [s.customer_id, s]));
    const assignByCust = new Map(assignments.map((a) => [a.customer_id, a]));

    const rows = customers
      .filter((c) => c.is_active)
      .map((c) => {
        const sub = subByCust.get(c.id);
        const assign = assignByCust.get(c.id);
        const isPausedToday =
          sub?.status === 'paused' ||
          pauses.some(
            (p) =>
              p.customer_id === c.id &&
              p.status === 'active' &&
              today >= p.start_date &&
              today <= p.end_date
          );

        return {
          customer_id: c.id,
          staff_id: assign?.staff_id || null,
          delivery_date: today,
          quantity: isPausedToday ? 0 : Number(sub?.daily_quantity || 1),
          unit_price: Number(sub?.milk_price || milkPrice || DEFAULT_MILK_PRICE),
          status: isPausedToday ? 'paused' : 'pending',
          notes: c.delivery_note || '',
        };
      });

    if (rows.length === 0) return;
    const { error } = await supabase
      .from('deliveries')
      .upsert(rows, { onConflict: 'customer_id,delivery_date', ignoreDuplicates: true });
    if (error) throw new Error(error.message);
  },

  async adminGeneratePeriodBills({
    monthKey,
    cycle = 1,
    customers,
    subscriptions,
    deliveries,
    pauses,
    existingBills,
    milkPrice,
  }) {
    assertSupabase();
    const billingCycle = Number(cycle) === 2 ? 2 : 1;
    const subByCust = new Map(subscriptions.map((s) => [s.customer_id, s]));
    const billByCust = new Map(
      existingBills
        .filter(
          (b) =>
            String(b.billing_month).startsWith(monthKey) &&
            Number(b.billing_cycle || 1) === billingCycle
        )
        .map((b) => [b.customer_id, b])
    );

    const calcs = customers.map((customer) =>
      calculateCustomerPeriodBill({
        customer,
        subscription: subByCust.get(customer.id),
        deliveries,
        pauses,
        monthKey,
        cycle: billingCycle,
        milkPrice,
        storedBill: billByCust.get(customer.id) || null,
      })
    );

    const completedCalcs = calcs.filter((c) => c.isPeriodComplete);
    if (completedCalcs.length === 0) {
      throw new Error(
        'Billing period is still in progress. Final bills can only be generated after 15 days are completed.'
      );
    }

    const nowIso = new Date().toISOString();
    const upsertRows = completedCalcs.map((calc) => {
      const stored = billByCust.get(calc.customerId);
      const preservedStatus =
        stored?.payment_status === 'paid' || stored?.payment_status === 'approved'
          ? stored.payment_status
          : 'pending_approval';

      return {
        customer_id: calc.customerId,
        billing_month: calc.billingMonthDate,
        billing_cycle: calc.cycle,
        period_start: calc.periodStart,
        period_end: calc.periodEnd,
        period_label: calc.periodLabel,
        milk_price: calc.milkPrice,
        total_litres: calc.totalLitres,
        completed_days: calc.completedDays,
        paused_days: calc.pausedDays,
        missed_days: calc.missedDays,
        total_amount: calc.totalAmount,
        payment_status: preservedStatus,
        due_date: calc.dueDate,
        approved_at: stored?.approved_at || null,
        approved_by: stored?.approved_by || null,
        approved_by_name: stored?.approved_by_name || '',
        paid_at: stored?.paid_at || null,
        paid_by: stored?.paid_by || null,
        paid_by_name: stored?.paid_by_name || '',
        updated_at: nowIso,
      };
    });

    const { error } = await supabase
      .from('bills')
      .upsert(upsertRows, { onConflict: 'customer_id,billing_month,billing_cycle' });
    if (error) throw new Error(error.message);
  },

  async adminApproveBill({ bill }) {
    assertSupabase();
    if (!bill) throw new Error('Bill record is required.');
    if (!bill.isPeriodComplete) {
      throw new Error(
        'Cannot approve bill before the 15-day billing period is completed.'
      );
    }
    if (bill.paymentStatus === 'approved' || bill.paymentStatus === 'paid') {
      throw new Error('This bill has already been approved.');
    }

    const { data, error } = await supabase.rpc('approve_period_bill', {
      p_customer_id: bill.customerId,
      p_billing_month: bill.billingMonthDate,
      p_billing_cycle: bill.cycle,
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async adminMarkBillAsPaid({
    bill,
    paymentMethod,
    referenceNo,
  }) {
    assertSupabase();
    if (!bill) throw new Error('Bill record is required.');
    if (!bill.isPeriodComplete) {
      throw new Error(
        'Cannot mark payment before the 15-day billing period is completed.'
      );
    }
    if (bill.paymentStatus === 'paid') {
      throw new Error('This bill is already marked as Paid.');
    }
    if (bill.paymentStatus !== 'approved' || !bill.isPersistedBill) {
      throw new Error('Bill must be approved first before marking as Paid.');
    }
    if (bill.totalAmount <= 0) {
      throw new Error('Cannot record payment for a ₹0 bill.');
    }

    const { data, error } = await supabase.rpc('mark_bill_paid', {
      p_bill_id: bill.id,
      p_payment_method: paymentMethod || 'UPI',
      p_reference_no: referenceNo?.trim() || '',
    });
    if (error) throw new Error(error.message);
    return data;
  },

  async adminGenerateMonthlyBills(params) {
    return this.adminGeneratePeriodBills(params);
  },

  async adminRecordPayment(params) {
    return this.adminMarkBillAsPaid(params);
  },

  async adminUpdateMilkPrice(newPrice) {
    assertSupabase();
    const parsed = Number(newPrice);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      throw new Error('Milk price must be greater than ₹0.');
    }

    const { error: setErr } = await supabase.from('app_settings').upsert(
      {
        setting_key: 'milk_price',
        numeric_value: parsed,
        description: 'Default milk price per litre in INR',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'setting_key' }
    );
    if (setErr) throw new Error(setErr.message);

    // Update active subscriptions to new rate
    const { error: subErr } = await supabase
      .from('subscriptions')
      .update({ milk_price: parsed, updated_at: new Date().toISOString() })
      .neq('status', 'inactive');
    if (subErr) throw new Error(subErr.message);
  },

  extractBillingMonths,
};
