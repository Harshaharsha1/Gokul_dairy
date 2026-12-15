-- ============================================================================
-- GOKULA FRESH DAIRY — Smart Milk Delivery and Billing Management System
-- Complete 9-Table PostgreSQL Schema + App Settings + Role-Based RLS
-- Roles: CUSTOMER | DELIVERY_STAFF | ADMIN
-- Review and run in Supabase SQL Editor. Do NOT disable Row Level Security.
-- ============================================================================

create extension if not exists "pgcrypto";
create schema if not exists private;

-- Clean reset of prior draft tables so re-running this script succeeds cleanly
drop table if exists public.payments cascade;
drop table if exists public.bills cascade;
drop table if exists public.pauses cascade;
drop table if exists public.deliveries cascade;
drop table if exists public.staff_assignments cascade;
drop table if exists public.delivery_staff cascade;
drop table if exists public.subscriptions cascade;
drop table if exists public.customers cascade;
drop table if exists public.profiles cascade;
drop table if exists public.app_settings cascade;
drop table if exists public.milk_plans cascade;

-- ============================================================================
-- 1. PROFILES (Linked to Supabase Auth users + RBAC role)
-- ============================================================================
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text unique not null,
  phone text not null default '',
  role text not null default 'CUSTOMER'
    check (role in ('CUSTOMER', 'DELIVERY_STAFF', 'ADMIN')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 2. APP SETTINGS (Global milk price managed by Admin, default Rs. 56/L)
-- ============================================================================
create table public.app_settings (
  setting_key text primary key,
  numeric_value numeric(10, 2) not null check (numeric_value > 0),
  description text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.app_settings (setting_key, numeric_value, description)
values ('milk_price', 56.00, 'Default milk price per litre in INR')
on conflict (setting_key) do nothing;

-- ============================================================================
-- 3. CUSTOMERS (Household details; supports edit & deactivate)
-- ============================================================================
create table public.customers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  name text not null,
  email text unique not null,
  phone text not null,
  house_number text not null default '',
  street_area text not null default '',
  city text not null default 'Mysuru',
  pin_code text not null default '570001',
  address text not null,
  route_name text not null default 'Gokulam North',
  delivery_slot text not null default '5:30 AM - 6:15 AM',
  delivery_note text not null default '',
  terms_accepted boolean not null default true,
  terms_accepted_at timestamptz,
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_customers_phone unique (phone),
  constraint chk_customers_phone_10digit check (phone ~ '^[6-9][0-9]{9}$'),
  constraint chk_customers_pin_code_6digit check (pin_code ~ '^[0-9]{6}$'),
  constraint chk_customers_name_format check (char_length(trim(name)) between 3 and 60 and name !~ '[0-9]')
);

-- ============================================================================
-- 4. SUBSCRIPTIONS (Daily milk quantity, price, and active/paused status)
-- ============================================================================
create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  milk_type text not null default 'Fresh Farm Milk',
  daily_quantity numeric(6, 2) not null check (daily_quantity > 0),
  milk_price numeric(10, 2) not null default 56.00 check (milk_price > 0),
  status text not null default 'active' check (status in ('active', 'paused', 'inactive')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 5. DELIVERY STAFF
-- ============================================================================
create table public.delivery_staff (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles(id) on delete set null,
  full_name text not null,
  email text unique not null,
  phone text not null default '',
  route_name text not null default 'Gokulam North',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- 6. STAFF ASSIGNMENTS (Assigns customers to delivery staff)
-- ============================================================================
create table public.staff_assignments (
  id uuid primary key default gen_random_uuid(),
  staff_id uuid not null references public.delivery_staff(id) on delete cascade,
  customer_id uuid not null unique references public.customers(id) on delete cascade,
  assigned_date date not null default current_date,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 7. DELIVERIES (Unique per customer_id + delivery_date prevents duplicates)
-- ============================================================================
create table public.deliveries (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  staff_id uuid references public.delivery_staff(id) on delete set null,
  delivery_date date not null default current_date,
  quantity numeric(6, 2) not null default 0 check (quantity >= 0),
  unit_price numeric(10, 2) not null default 56.00 check (unit_price >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'completed', 'not_delivered', 'paused', 'cancelled')),
  delivered_at timestamptz,
  notes text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint uq_deliveries_customer_date unique (customer_id, delivery_date)
);

-- ============================================================================
-- 8. PAUSES (Start date, end date, reason)
-- ============================================================================
create table public.pauses (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  start_date date not null,
  end_date date not null,
  reason text not null default '',
  status text not null default 'active' check (status in ('active', 'resumed')),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  constraint chk_pauses_date_range check (end_date >= start_date)
);

-- ============================================================================
-- 9. BILLS (15-Day Cycle: Unique per customer_id + billing_month + billing_cycle)
-- ============================================================================
create table public.bills (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  billing_month date not null, -- First day of month, e.g. '2026-12-01'
  billing_cycle integer not null default 1 check (billing_cycle in (1, 2)),
  period_start date,
  period_end date,
  period_label text not null default '',
  milk_price numeric(10, 2) not null default 56.00 check (milk_price > 0),
  total_litres numeric(10, 2) not null default 0 check (total_litres >= 0),
  completed_days integer not null default 0 check (completed_days >= 0),
  paused_days integer not null default 0 check (paused_days >= 0),
  missed_days integer not null default 0 check (missed_days >= 0),
  total_amount numeric(10, 2) not null default 0 check (total_amount >= 0),
  payment_status text not null default 'in_progress'
    check (payment_status in ('in_progress', 'pending_approval', 'approved', 'paid')),
  due_date date,
  approved_at timestamptz,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_by_name text not null default '',
  paid_at timestamptz,
  paid_by uuid references public.profiles(id) on delete set null,
  paid_by_name text not null default '',
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_bills_customer_period unique (customer_id, billing_month, billing_cycle)
);

-- ============================================================================
-- 10. PAYMENTS (Payment records linked to bills & customers)
-- ============================================================================
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  bill_id uuid not null references public.bills(id) on delete cascade,
  customer_id uuid not null references public.customers(id) on delete cascade,
  amount numeric(10, 2) not null check (amount > 0),
  payment_method text not null default 'UPI'
    check (payment_method in ('UPI', 'Cash', 'Bank Transfer', 'Card')),
  reference_no text not null default '',
  paid_at timestamptz not null default now(),
  recorded_by uuid references public.profiles(id) on delete set null,
  is_demo boolean not null default false
);

-- ============================================================================
-- INDEXES
-- ============================================================================
create index idx_profiles_role on public.profiles(role);
create index idx_customers_user_id on public.customers(user_id);
create index idx_customers_active on public.customers(is_active);
create index idx_subscriptions_customer_id on public.subscriptions(customer_id);
create index idx_delivery_staff_user_id on public.delivery_staff(user_id);
create index idx_staff_assignments_staff on public.staff_assignments(staff_id, is_active);
create index idx_staff_assignments_customer on public.staff_assignments(customer_id);
create index idx_deliveries_customer_date on public.deliveries(customer_id, delivery_date desc);
create index idx_deliveries_staff_date on public.deliveries(staff_id, delivery_date);
create index idx_deliveries_date_status on public.deliveries(delivery_date, status);
create index idx_pauses_customer_dates on public.pauses(customer_id, start_date, end_date);
create index idx_bills_customer_month on public.bills(customer_id, billing_month desc, billing_cycle);
create index idx_payments_bill_id on public.payments(bill_id);
create index idx_payments_customer_id on public.payments(customer_id);

-- ============================================================================
-- INTERNAL RLS HELPER FUNCTIONS (private schema, non-exposed)
-- ============================================================================
create or replace function private.current_user_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select p.role from public.profiles p where p.id = (select auth.uid())),
    (select auth.jwt() -> 'app_metadata' ->> 'role'),
    'CUSTOMER'
  );
$$;

create or replace function private.current_customer_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select c.id from public.customers c where c.user_id = (select auth.uid()) limit 1;
$$;

create or replace function private.current_staff_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select ds.id
  from public.delivery_staff ds
  where ds.user_id = (select auth.uid()) and ds.is_active = true
  limit 1;
$$;

grant usage on schema private to authenticated;
grant execute on function private.current_user_role() to authenticated;
grant execute on function private.current_customer_id() to authenticated;
grant execute on function private.current_staff_id() to authenticated;

-- Prevent non-admin users from self-assigning ADMIN roles
create or replace function private.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Server/SQL Editor (auth.uid() is null) or verified ADMIN can set any valid role
  if (select auth.uid()) is null or private.current_user_role() = 'ADMIN' then
    return new;
  end if;

  -- Public self-signup allows CUSTOMER or DELIVERY_STAFF only (never ADMIN)
  if tg_op = 'INSERT' then
    if new.role not in ('CUSTOMER', 'DELIVERY_STAFF') then
      new.role := 'CUSTOMER';
    end if;
  elsif tg_op = 'UPDATE' then
    new.role := old.role;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_role on public.profiles;
create trigger trg_guard_profile_role
  before insert or update on public.profiles
  for each row
  execute function private.guard_profile_role();

-- Validate and normalize customer records on insert/update
create or replace function private.validate_customer_record()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  new.name := regexp_replace(trim(coalesce(new.name, '')), '\s+', ' ', 'g');
  new.email := lower(trim(coalesce(new.email, '')));
  new.phone := trim(coalesce(new.phone, ''));
  new.house_number := trim(coalesce(new.house_number, ''));
  new.street_area := trim(coalesce(new.street_area, ''));
  new.city := regexp_replace(trim(coalesce(new.city, '')), '\s+', ' ', 'g');
  new.pin_code := trim(coalesce(new.pin_code, ''));

  if char_length(new.name) < 3 or char_length(new.name) > 60 or new.name ~ '[0-9]' then
    raise exception 'Full name must be 3-60 characters and cannot contain numbers.';
  end if;
  if new.email = '' or new.email !~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' then
    raise exception 'Please enter a valid email address.';
  end if;
  if new.phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Please enter a valid 10-digit Indian mobile number.';
  end if;
  if new.house_number = '' or new.street_area = '' or new.city = '' then
    raise exception 'House/Flat number, Street/Area, and City are required.';
  end if;
  if new.pin_code !~ '^[0-9]{6}$' then
    raise exception 'PIN Code must contain exactly 6 numeric digits.';
  end if;
  if tg_op = 'INSERT' and not new.terms_accepted and not coalesce(new.is_demo, false) then
    raise exception 'Terms and Conditions must be accepted before signup.';
  end if;

  if trim(coalesce(new.address, '')) = '' then
    new.address := new.house_number || ', ' || new.street_area || ', ' || new.city || ' - ' || new.pin_code;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_validate_customer_record on public.customers;
create trigger trg_validate_customer_record
  before insert or update on public.customers
  for each row
  execute function private.validate_customer_record();

-- Duplicate email/phone pre-signup check without exposing personal data
create or replace function public.check_signup_availability(p_email text, p_phone text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_phone text := trim(coalesce(p_phone, ''));
  v_email_exists boolean := false;
  v_phone_exists boolean := false;
begin
  if v_email <> '' then
    select (
      exists (select 1 from auth.users u where lower(u.email) = v_email)
      or exists (select 1 from public.profiles p where lower(p.email) = v_email)
      or exists (select 1 from public.customers c where lower(c.email) = v_email)
    ) into v_email_exists;
  end if;

  if v_phone <> '' then
    select exists (
      select 1 from public.customers c where c.phone = v_phone
    ) into v_phone_exists;
  end if;

  return jsonb_build_object(
    'email_exists', v_email_exists,
    'phone_exists', v_phone_exists
  );
end;
$$;

revoke all on function public.check_signup_availability(text, text) from public;
grant execute on function public.check_signup_availability(text, text) to anon, authenticated;

-- Enforce 15-day billing cycle approval and payment lifecycle rules in DB
create or replace function private.guard_bill_lifecycle()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  ist_today date := (now() at time zone 'Asia/Kolkata')::date;
  resolved_days integer := coalesce(new.completed_days, 0) + coalesce(new.paused_days, 0) + coalesce(new.missed_days, 0);
  period_done boolean := (new.period_end is not null and ist_today > new.period_end) or resolved_days >= 15;
begin
  if new.payment_status in ('approved', 'paid') and not period_done then
    raise exception 'Billing period is still in progress: bills can only be approved after 15 days are completed.';
  end if;

  if tg_op = 'INSERT' and new.payment_status = 'paid' and (select auth.uid()) is not null then
    raise exception 'A bill must be approved before it can be marked as paid.';
  end if;

  if tg_op = 'UPDATE' then
    if old.payment_status in ('approved', 'paid') and new.payment_status = 'approved' and new.approved_at is distinct from old.approved_at then
      raise exception 'Duplicate approval blocked: this bill is already approved.';
    end if;

    if new.payment_status = 'paid' and old.payment_status not in ('approved', 'paid') then
      raise exception 'Bill must be approved before marking as Paid.';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_guard_bill_lifecycle on public.bills;
create trigger trg_guard_bill_lifecycle
  before insert or update on public.bills
  for each row
  execute function private.guard_bill_lifecycle();

-- Server-side RPC: Admin approves a completed 15-day bill (recomputes totals from deliveries)
create or replace function public.approve_period_bill(
  p_customer_id uuid,
  p_billing_month date,
  p_billing_cycle integer
)
returns public.bills
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := private.current_user_role();
  v_admin_name text;
  v_month_start date := date_trunc('month', p_billing_month)::date;
  v_cycle integer := case when p_billing_cycle = 2 then 2 else 1 end;
  v_period_start date;
  v_period_end date;
  v_period_label text;
  v_period_days integer;
  v_ist_today date := (now() at time zone 'Asia/Kolkata')::date;
  v_milk_price numeric(10, 2);
  v_total_litres numeric(10, 2) := 0;
  v_completed_days integer := 0;
  v_paused_days integer := 0;
  v_missed_days integer := 0;
  v_total_amount numeric(10, 2) := 0;
  v_resolved_days integer := 0;
  v_existing public.bills%rowtype;
  v_result public.bills%rowtype;
begin
  if v_uid is null or v_role <> 'ADMIN' then
    raise exception 'Unauthorized: Only Admin can approve bills.';
  end if;

  if v_cycle = 1 then
    v_period_start := v_month_start;
    v_period_end := (v_month_start + 14);
    v_period_label := 'Day 1–15';
  else
    v_period_start := (v_month_start + 15);
    v_period_end := ((date_trunc('month', v_month_start) + interval '1 month - 1 day')::date);
    v_period_label := 'Day 16–' || extract(day from v_period_end)::integer::text;
  end if;
  v_period_days := (v_period_end - v_period_start + 1);

  select coalesce(full_name, email, 'Admin') into v_admin_name
  from public.profiles where id = v_uid;

  select coalesce(s.milk_price, a.numeric_value, 56.00) into v_milk_price
  from (select 1) dummy
  left join public.subscriptions s on s.customer_id = p_customer_id
  left join public.app_settings a on a.setting_key = 'milk_price';

  with dedup as (
    select distinct on (d.delivery_date)
      d.delivery_date,
      d.status,
      d.quantity,
      coalesce(nullif(d.unit_price, 0), v_milk_price) as unit_price,
      exists (
        select 1 from public.pauses p
        where p.customer_id = p_customer_id
          and d.delivery_date between p.start_date and p.end_date
      ) as is_in_pause
    from public.deliveries d
    where d.customer_id = p_customer_id
      and d.delivery_date between v_period_start and v_period_end
    order by d.delivery_date, d.created_at desc
  )
  select
    coalesce(sum(case when not is_in_pause and status in ('completed', 'delivered') and quantity > 0 then quantity else 0 end), 0),
    count(*) filter (where not is_in_pause and status in ('completed', 'delivered') and quantity > 0),
    count(*) filter (where is_in_pause or status = 'paused'),
    count(*) filter (where not is_in_pause and status in ('not_delivered', 'missed', 'cancelled')),
    coalesce(sum(case when not is_in_pause and status in ('completed', 'delivered') and quantity > 0 then round(quantity * unit_price, 2) else 0 end), 0)
  into v_total_litres, v_completed_days, v_paused_days, v_missed_days, v_total_amount
  from dedup;

  v_resolved_days := v_completed_days + v_paused_days + v_missed_days;
  if not (v_ist_today > v_period_end or v_resolved_days >= v_period_days) then
    raise exception 'Billing period (%) is still in progress. Approval is enabled only after completion of 15 days.', v_period_label;
  end if;

  select * into v_existing
  from public.bills
  where customer_id = p_customer_id
    and billing_month = v_month_start
    and billing_cycle = v_cycle;

  if v_existing.id is not null and v_existing.payment_status in ('approved', 'paid') then
    raise exception 'Duplicate approval blocked: this bill is already %.', v_existing.payment_status;
  end if;

  insert into public.bills (
    customer_id, billing_month, billing_cycle, period_start, period_end, period_label,
    milk_price, total_litres, completed_days, paused_days, missed_days, total_amount,
    payment_status, due_date, approved_at, approved_by, approved_by_name, updated_at
  )
  values (
    p_customer_id, v_month_start, v_cycle, v_period_start, v_period_end, v_period_label,
    v_milk_price, v_total_litres, v_completed_days, v_paused_days, v_missed_days, v_total_amount,
    'approved', v_period_end + 5, now(), v_uid, coalesce(v_admin_name, 'Admin'), now()
  )
  on conflict (customer_id, billing_month, billing_cycle) do update
  set
    period_start = excluded.period_start,
    period_end = excluded.period_end,
    period_label = excluded.period_label,
    milk_price = excluded.milk_price,
    total_litres = excluded.total_litres,
    completed_days = excluded.completed_days,
    paused_days = excluded.paused_days,
    missed_days = excluded.missed_days,
    total_amount = excluded.total_amount,
    payment_status = 'approved',
    due_date = excluded.due_date,
    approved_at = now(),
    approved_by = v_uid,
    approved_by_name = coalesce(v_admin_name, 'Admin'),
    updated_at = now()
  returning * into v_result;

  return v_result;
end;
$$;

-- Server-side RPC: Admin marks an Approved bill as Paid & records receipt atomically
create or replace function public.mark_bill_paid(
  p_bill_id uuid,
  p_payment_method text default 'UPI',
  p_reference_no text default ''
)
returns public.bills
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_role text := private.current_user_role();
  v_admin_name text;
  v_bill public.bills%rowtype;
  v_updated public.bills%rowtype;
begin
  if v_uid is null or v_role <> 'ADMIN' then
    raise exception 'Unauthorized: Only Admin can confirm payments.';
  end if;

  select coalesce(full_name, email, 'Admin') into v_admin_name
  from public.profiles where id = v_uid;

  select * into v_bill
  from public.bills
  where id = p_bill_id
  for update;

  if v_bill.id is null then
    raise exception 'Bill record not found.';
  end if;
  if v_bill.payment_status = 'paid' then
    raise exception 'Duplicate payment blocked: this bill is already marked as Paid.';
  end if;
  if v_bill.payment_status <> 'approved' then
    raise exception 'Bill must be Approved before marking as Paid (current status: %).', v_bill.payment_status;
  end if;
  if v_bill.total_amount <= 0 then
    raise exception 'Cannot record payment for a Rs. 0 bill.';
  end if;

  update public.bills
  set
    payment_status = 'paid',
    paid_at = now(),
    paid_by = v_uid,
    paid_by_name = coalesce(v_admin_name, 'Admin'),
    updated_at = now()
  where id = v_bill.id
  returning * into v_updated;

  insert into public.payments (
    bill_id, customer_id, amount, payment_method, reference_no, paid_at, recorded_by
  )
  values (
    v_bill.id,
    v_bill.customer_id,
    v_bill.total_amount,
    coalesce(nullif(trim(p_payment_method), ''), 'UPI'),
    coalesce(nullif(trim(p_reference_no), ''), 'PAY-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6)),
    now(),
    v_uid
  );

  return v_updated;
end;
$$;

revoke all on function public.approve_period_bill(uuid, date, integer) from public, anon;
revoke all on function public.mark_bill_paid(uuid, text, text) from public, anon;
grant execute on function public.approve_period_bill(uuid, date, integer) to authenticated;
grant execute on function public.mark_bill_paid(uuid, text, text) to authenticated;

-- Table-level privileges for authenticated role (row access is enforced by RLS below)
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on
  public.profiles,
  public.app_settings,
  public.customers,
  public.subscriptions,
  public.delivery_staff,
  public.staff_assignments,
  public.deliveries,
  public.pauses,
  public.bills,
  public.payments
to authenticated;
grant usage, select on all sequences in schema public to authenticated;

-- ============================================================================
-- ENABLE ROW LEVEL SECURITY ON ALL TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.customers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.delivery_staff enable row level security;
alter table public.staff_assignments enable row level security;
alter table public.deliveries enable row level security;
alter table public.pauses enable row level security;
alter table public.bills enable row level security;
alter table public.payments enable row level security;

-- ============================================================================
-- RLS POLICIES
-- ============================================================================

-- PROFILES
create policy "Users view own profile" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "Users insert own profile on signup" on public.profiles
  for insert to authenticated
  with check ((select auth.uid()) = id and role in ('CUSTOMER', 'DELIVERY_STAFF'));

create policy "Users update own profile" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id and role = private.current_user_role());

create policy "Admins manage all profiles" on public.profiles
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- APP SETTINGS
create policy "Authenticated users read milk price settings" on public.app_settings
  for select to authenticated
  using (true);

create policy "Admins manage app settings" on public.app_settings
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- CUSTOMERS
create policy "Customers view own record" on public.customers
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Customers register own record" on public.customers
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Customers update own record" on public.customers
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "Staff view assigned customers only" on public.customers
  for select to authenticated
  using (
    private.current_user_role() = 'DELIVERY_STAFF'
    and exists (
      select 1 from public.staff_assignments sa
      where sa.customer_id = public.customers.id
        and sa.staff_id = private.current_staff_id()
        and sa.is_active = true
    )
  );

create policy "Admins manage all customers" on public.customers
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- SUBSCRIPTIONS
create policy "Customers view own subscription" on public.subscriptions
  for select to authenticated
  using (customer_id = private.current_customer_id());

create policy "Customers create own subscription" on public.subscriptions
  for insert to authenticated
  with check (customer_id = private.current_customer_id());

create policy "Customers update own subscription" on public.subscriptions
  for update to authenticated
  using (customer_id = private.current_customer_id())
  with check (customer_id = private.current_customer_id());

create policy "Staff view assigned customer subscriptions" on public.subscriptions
  for select to authenticated
  using (
    private.current_user_role() = 'DELIVERY_STAFF'
    and exists (
      select 1 from public.staff_assignments sa
      where sa.customer_id = public.subscriptions.customer_id
        and sa.staff_id = private.current_staff_id()
        and sa.is_active = true
    )
  );

create policy "Admins manage all subscriptions" on public.subscriptions
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- DELIVERY STAFF
create policy "Staff view own staff profile" on public.delivery_staff
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "Staff insert own profile on signup" on public.delivery_staff
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "Staff link own pre-created profile on signup" on public.delivery_staff
  for update to authenticated
  using (
    user_id is null
    and lower(email) = lower(coalesce((select auth.jwt() ->> 'email'), ''))
  )
  with check (user_id = (select auth.uid()));

create policy "Admins manage all delivery staff" on public.delivery_staff
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- STAFF ASSIGNMENTS
create policy "Staff view own customer assignments" on public.staff_assignments
  for select to authenticated
  using (
    private.current_user_role() = 'DELIVERY_STAFF'
    and staff_id = private.current_staff_id()
  );

create policy "Admins manage all staff assignments" on public.staff_assignments
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- DELIVERIES (Staff strictly restricted to assigned deliveries; no bill access)
create policy "Customers view own deliveries" on public.deliveries
  for select to authenticated
  using (customer_id = private.current_customer_id());

create policy "Staff view assigned deliveries only" on public.deliveries
  for select to authenticated
  using (
    private.current_user_role() = 'DELIVERY_STAFF'
    and (
      staff_id = private.current_staff_id()
      or exists (
        select 1 from public.staff_assignments sa
        where sa.customer_id = public.deliveries.customer_id
          and sa.staff_id = private.current_staff_id()
          and sa.is_active = true
      )
    )
  );

create policy "Staff insert assigned deliveries" on public.deliveries
  for insert to authenticated
  with check (
    private.current_user_role() = 'DELIVERY_STAFF'
    and staff_id = private.current_staff_id()
    and exists (
      select 1 from public.staff_assignments sa
      where sa.customer_id = public.deliveries.customer_id
        and sa.staff_id = private.current_staff_id()
        and sa.is_active = true
    )
  );

create policy "Staff update assigned deliveries only" on public.deliveries
  for update to authenticated
  using (
    private.current_user_role() = 'DELIVERY_STAFF'
    and (
      staff_id = private.current_staff_id()
      or exists (
        select 1 from public.staff_assignments sa
        where sa.customer_id = public.deliveries.customer_id
          and sa.staff_id = private.current_staff_id()
          and sa.is_active = true
      )
    )
  )
  with check (
    private.current_user_role() = 'DELIVERY_STAFF'
    and staff_id = private.current_staff_id()
  );

create policy "Admins manage all deliveries" on public.deliveries
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- PAUSES
create policy "Customers view own pauses" on public.pauses
  for select to authenticated
  using (customer_id = private.current_customer_id());

create policy "Customers insert own pauses" on public.pauses
  for insert to authenticated
  with check (customer_id = private.current_customer_id());

create policy "Customers update own pauses" on public.pauses
  for update to authenticated
  using (customer_id = private.current_customer_id())
  with check (customer_id = private.current_customer_id());

create policy "Staff view pauses for assigned customers" on public.pauses
  for select to authenticated
  using (
    private.current_user_role() = 'DELIVERY_STAFF'
    and exists (
      select 1 from public.staff_assignments sa
      where sa.customer_id = public.pauses.customer_id
        and sa.staff_id = private.current_staff_id()
        and sa.is_active = true
    )
  );

create policy "Admins manage all pauses" on public.pauses
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- BILLS (Customers read own; Admins manage all; Delivery Staff has ZERO access)
create policy "Customers view own bills" on public.bills
  for select to authenticated
  using (customer_id = private.current_customer_id());

create policy "Admins manage all bills" on public.bills
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');

-- PAYMENTS (Customers read own; Admins manage all; Delivery Staff has ZERO access)
create policy "Customers view own payments" on public.payments
  for select to authenticated
  using (customer_id = private.current_customer_id());

create policy "Admins manage all payments" on public.payments
  for all to authenticated
  using (private.current_user_role() = 'ADMIN')
  with check (private.current_user_role() = 'ADMIN');
