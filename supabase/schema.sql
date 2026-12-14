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
  phone text not null default '',
  address text not null,
  route_name text not null default 'Gokulam North',
  delivery_slot text not null default '5:30 AM - 6:15 AM',
  delivery_note text not null default '',
  is_active boolean not null default true,
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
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
    check (status in ('pending', 'completed', 'not_delivered', 'paused')),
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

-- Prevent non-admin users from self-assigning ADMIN or DELIVERY_STAFF roles
create or replace function private.guard_profile_role()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Allow server/SQL Editor (auth.uid() is null) or verified ADMIN to set any valid role
  if (select auth.uid()) is null or private.current_user_role() = 'ADMIN' then
    return new;
  end if;

  -- Public users can self-register as CUSTOMER or DELIVERY_STAFF only (never ADMIN)
  if tg_op = 'INSERT' then
    if new.role not in ('CUSTOMER', 'DELIVERY_STAFF') then
      new.role := 'CUSTOMER';
    end if;
  elsif tg_op = 'UPDATE' then
    -- Users cannot change their own role once set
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
