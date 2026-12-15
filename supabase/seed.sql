-- ============================================================================
-- DEMONSTRATION DATA ONLY — Gokula Fresh Dairy (Rs. 56 per litre)
-- Run in Supabase SQL Editor AFTER supabase/schema.sql
-- Demonstration Accounts:
--   Customer Demo:       customer.demo@example.com  (Role: CUSTOMER)
--   Delivery Staff Demo: delivery.demo@example.com  (Role: DELIVERY_STAFF)
--   Admin Demo:          admin.demo@example.com     (Role: ADMIN)
-- ============================================================================

-- 1. Ensure Milk Price Setting = Rs. 56/L
insert into public.app_settings (setting_key, numeric_value, description)
values ('milk_price', 56.00, 'Default milk price per litre in INR')
on conflict (setting_key) do update set numeric_value = excluded.numeric_value;

-- 2. Demonstration Delivery Staff
insert into public.delivery_staff (full_name, email, phone, route_name, is_active, is_demo)
values
  ('Demo Delivery Staff', 'delivery.demo@example.com', '+91 99000 11001', 'Gokulam & Yadavagiri', true, true),
  ('Prakash S. (Demo)', 'staff2.demo@example.com', '+91 99000 11002', 'VV Mohalla & Jayalakshmipuram', true, true)
on conflict (email) do update
set
  full_name = excluded.full_name,
  route_name = excluded.route_name,
  is_demo = true;

-- 3. Eight Demonstration Households
insert into public.customers (name, email, phone, house_number, street_area, city, pin_code, address, route_name, delivery_slot, delivery_note, terms_accepted, terms_accepted_at, is_active, is_demo)
values
  ('Sharma', 'customer.demo@example.com', '9845010001', '12', '1st Cross, Gokulam Stage 1', 'Mysuru', '570002', '12, 1st Cross, Gokulam Stage 1, Mysuru - 570002', 'Gokulam North', '5:30 AM - 6:15 AM', '[DEMO] Leave bottle in insulated bag near gate', true, now(), true, true),
  ('Rao', 'rao.demo@example.com', '9845010002', '45', 'Contour Road, Gokulam Stage 2', 'Mysuru', '570002', '45, Contour Road, Gokulam Stage 2, Mysuru - 570002', 'Gokulam North', '5:30 AM - 6:15 AM', '[DEMO] Ring bell once and leave at porch', true, now(), true, true),
  ('Iyer', 'iyer.demo@example.com', '9845010003', '88', 'Kalidasa Road, V.V. Mohalla', 'Mysuru', '570002', '88, Kalidasa Road, V.V. Mohalla, Mysuru - 570002', 'VV Mohalla', '6:00 AM - 6:45 AM', '[DEMO] Place on porch table', true, now(), true, true),
  ('Khan', 'khan.demo@example.com', '9845010004', '19', 'Temple Road, Jayalakshmipuram', 'Mysuru', '570012', '19, Temple Road, Jayalakshmipuram, Mysuru - 570012', 'Jayalakshmipuram', '6:15 AM - 7:00 AM', '[DEMO] Gate delivery box', true, now(), true, true),
  ('Gowda', 'gowda.demo@example.com', '9845010005', '104', '5th Main, Yadavagiri', 'Mysuru', '570020', '104, 5th Main, Yadavagiri, Mysuru - 570020', 'Yadavagiri', '5:45 AM - 6:30 AM', '[DEMO] Hand over to security guard', true, now(), true, true),
  ('Thomas', 'thomas.demo@example.com', '9845010006', '27', 'Adipampa Road, V.V. Mohalla', 'Mysuru', '570002', '27, Adipampa Road, V.V. Mohalla, Mysuru - 570002', 'VV Mohalla', '6:00 AM - 6:45 AM', '[DEMO] Front door hook', true, now(), true, true),
  ('Bhat', 'bhat.demo@example.com', '9845010007', '63', '2nd Stage, Vijayanagar', 'Mysuru', '570017', '63, 2nd Stage, Vijayanagar, Mysuru - 570017', 'Vijayanagar', '6:30 AM - 7:15 AM', '[DEMO] Leave near shoe rack', true, now(), true, true),
  ('Reddy', 'reddy.demo@example.com', '9845010008', '150', 'Gokulam Main Road', 'Mysuru', '570002', '150, Gokulam Main Road, Mysuru - 570002', 'Gokulam North', '5:30 AM - 6:15 AM', '[DEMO] Two 1L glass bottles', true, now(), true, true)
on conflict (email) do update
set
  name = excluded.name,
  phone = excluded.phone,
  house_number = excluded.house_number,
  street_area = excluded.street_area,
  city = excluded.city,
  pin_code = excluded.pin_code,
  address = excluded.address,
  route_name = excluded.route_name,
  terms_accepted = true,
  is_demo = true;

-- 4. Subscriptions at Rs. 56 per litre
insert into public.subscriptions (customer_id, milk_type, daily_quantity, milk_price, status)
select
  c.id,
  'Fresh Farm Milk',
  case c.name
    when 'Sharma' then 1.0
    when 'Rao' then 0.5
    when 'Iyer' then 2.0
    when 'Khan' then 1.0
    when 'Gowda' then 1.5
    when 'Thomas' then 0.5
    when 'Bhat' then 1.0
    when 'Reddy' then 2.0
    else 1.0
  end,
  56.00,
  'active'
from public.customers c
where c.is_demo = true
on conflict (customer_id) do update
set
  daily_quantity = excluded.daily_quantity,
  milk_price = excluded.milk_price;

-- 5. Staff Assignments (assign Demo Delivery Staff to primary route + 5 households)
insert into public.staff_assignments (staff_id, customer_id, is_active)
select
  case
    when c.name in ('Sharma', 'Rao', 'Gowda', 'Khan', 'Reddy')
      then (select id from public.delivery_staff where email = 'delivery.demo@example.com' limit 1)
    else (select id from public.delivery_staff where email = 'staff2.demo@example.com' limit 1)
  end,
  c.id,
  true
from public.customers c
where c.is_demo = true
on conflict (customer_id) do update
set
  staff_id = excluded.staff_id,
  is_active = true;

-- 6. Demonstration Pauses: Khan (5th-9th) and Reddy (20th-22nd)
-- Previous month pauses
insert into public.pauses (customer_id, start_date, end_date, reason, status, is_demo)
select
  c.id,
  ((date_trunc('month', current_date) - interval '1 month')::date + 4),
  ((date_trunc('month', current_date) - interval '1 month')::date + 8),
  '[DEMO] Khan scheduled pause (5th to 9th)',
  'resumed',
  true
from public.customers c
where c.email = 'khan.demo@example.com'
  and not exists (
    select 1 from public.pauses p
    where p.customer_id = c.id
      and p.start_date = ((date_trunc('month', current_date) - interval '1 month')::date + 4)
  );

insert into public.pauses (customer_id, start_date, end_date, reason, status, is_demo)
select
  c.id,
  ((date_trunc('month', current_date) - interval '1 month')::date + 19),
  ((date_trunc('month', current_date) - interval '1 month')::date + 21),
  '[DEMO] Reddy scheduled pause (20th to 22nd)',
  'resumed',
  true
from public.customers c
where c.email = 'reddy.demo@example.com'
  and not exists (
    select 1 from public.pauses p
    where p.customer_id = c.id
      and p.start_date = ((date_trunc('month', current_date) - interval '1 month')::date + 19)
  );

-- Current month pauses
insert into public.pauses (customer_id, start_date, end_date, reason, status, is_demo)
select
  c.id,
  (date_trunc('month', current_date)::date + 4),
  (date_trunc('month', current_date)::date + 8),
  '[DEMO] Khan scheduled pause (5th to 9th)',
  case when current_date between (date_trunc('month', current_date)::date + 4) and (date_trunc('month', current_date)::date + 8)
       then 'active' else 'resumed' end,
  true
from public.customers c
where c.email = 'khan.demo@example.com'
  and not exists (
    select 1 from public.pauses p
    where p.customer_id = c.id
      and p.start_date = (date_trunc('month', current_date)::date + 4)
  );

insert into public.pauses (customer_id, start_date, end_date, reason, status, is_demo)
select
  c.id,
  (date_trunc('month', current_date)::date + 19),
  (date_trunc('month', current_date)::date + 21),
  '[DEMO] Reddy scheduled pause (20th to 22nd)',
  'active',
  true
from public.customers c
where c.email = 'reddy.demo@example.com'
  and not exists (
    select 1 from public.pauses p
    where p.customer_id = c.id
      and p.start_date = (date_trunc('month', current_date)::date + 19)
  );

-- 7. Delivery Records: Previous Month (full month) + Current Month (up to today)
insert into public.deliveries (customer_id, staff_id, delivery_date, quantity, unit_price, status, delivered_at, notes, is_demo)
select
  c.id,
  sa.staff_id,
  d::date,
  case
    when exists (
      select 1 from public.pauses p
      where p.customer_id = c.id and d::date between p.start_date and p.end_date
    ) then 0
    when c.name = 'Sharma' and d::date < date_trunc('month', current_date)::date and extract(day from d::date) > 25 then 0
    when c.name = 'Rao' and d::date < date_trunc('month', current_date)::date and extract(day from d::date) in (12, 24) then 0
    else s.daily_quantity
  end,
  56.00,
  case
    when exists (
      select 1 from public.pauses p
      where p.customer_id = c.id and d::date between p.start_date and p.end_date
    ) then 'paused'
    when c.name = 'Sharma' and d::date < date_trunc('month', current_date)::date and extract(day from d::date) > 25 then 'not_delivered'
    when c.name = 'Rao' and d::date < date_trunc('month', current_date)::date and extract(day from d::date) in (12, 24) then 'not_delivered'
    when d::date = current_date and c.name in ('Sharma', 'Iyer', 'Gowda', 'Bhat') then 'pending'
    else 'completed'
  end,
  case
    when exists (
      select 1 from public.pauses p
      where p.customer_id = c.id and d::date between p.start_date and p.end_date
    ) then null
    when c.name = 'Sharma' and d::date < date_trunc('month', current_date)::date and extract(day from d::date) > 25 then null
    when c.name = 'Rao' and d::date < date_trunc('month', current_date)::date and extract(day from d::date) in (12, 24) then null
    when d::date = current_date and c.name in ('Sharma', 'Iyer', 'Gowda', 'Bhat') then null
    else (d::date + time '06:00')
  end,
  c.delivery_note,
  true
from public.customers c
join public.subscriptions s on s.customer_id = c.id
left join public.staff_assignments sa on sa.customer_id = c.id and sa.is_active = true
cross join generate_series(
  (date_trunc('month', current_date) - interval '1 month')::date,
  current_date,
  interval '1 day'
) as d
where c.is_demo = true
on conflict (customer_id, delivery_date) do nothing;

-- 8. Previous Month 15-Day Billing Records (Day 1-15 & Day 16-30) & Sample Payments
insert into public.bills (
  customer_id, billing_month, billing_cycle, period_start, period_end, period_label,
  milk_price, total_litres, completed_days, paused_days, missed_days, total_amount,
  payment_status, due_date, approved_at, approved_by_name, paid_at, paid_by_name, is_demo
)
select
  c.id,
  (date_trunc('month', current_date) - interval '1 month')::date,
  cyc.billing_cycle,
  case
    when cyc.billing_cycle = 1 then (date_trunc('month', current_date) - interval '1 month')::date
    else ((date_trunc('month', current_date) - interval '1 month')::date + 15)
  end,
  case
    when cyc.billing_cycle = 1 then ((date_trunc('month', current_date) - interval '1 month')::date + 14)
    else (date_trunc('month', current_date)::date - 1)
  end,
  case
    when cyc.billing_cycle = 1 then 'Day 1–15'
    else 'Day 16–' || extract(day from (date_trunc('month', current_date)::date - 1))::integer::text
  end,
  56.00,
  coalesce(sum(case when d.status = 'completed' then d.quantity else 0 end), 0),
  count(*) filter (where d.status = 'completed'),
  count(*) filter (where d.status = 'paused'),
  count(*) filter (where d.status = 'not_delivered'),
  coalesce(sum(case when d.status = 'completed' then d.quantity * d.unit_price else 0 end), 0),
  case
    when cyc.billing_cycle = 1 and c.name in ('Sharma', 'Rao') then 'paid'
    when cyc.billing_cycle = 1 and c.name in ('Iyer', 'Khan') then 'approved'
    else 'pending_approval'
  end,
  (date_trunc('month', current_date)::date + 4),
  case
    when cyc.billing_cycle = 1 and c.name in ('Sharma', 'Rao', 'Iyer', 'Khan') then now() - interval '25 days'
    else null
  end,
  case
    when cyc.billing_cycle = 1 and c.name in ('Sharma', 'Rao', 'Iyer', 'Khan') then 'Dairy Admin'
    else ''
  end,
  case
    when cyc.billing_cycle = 1 and c.name in ('Sharma', 'Rao') then now() - interval '24 days'
    else null
  end,
  case
    when cyc.billing_cycle = 1 and c.name in ('Sharma', 'Rao') then 'Dairy Admin'
    else ''
  end,
  true
from public.customers c
cross join (values (1), (2)) as cyc(billing_cycle)
left join public.deliveries d
  on d.customer_id = c.id
  and d.delivery_date >= (
    case
      when cyc.billing_cycle = 1 then (date_trunc('month', current_date) - interval '1 month')::date
      else ((date_trunc('month', current_date) - interval '1 month')::date + 15)
    end
  )
  and d.delivery_date <= (
    case
      when cyc.billing_cycle = 1 then ((date_trunc('month', current_date) - interval '1 month')::date + 14)
      else (date_trunc('month', current_date)::date - 1)
    end
  )
where c.is_demo = true
group by c.id, c.name, cyc.billing_cycle
on conflict (customer_id, billing_month, billing_cycle) do update
set
  period_start = excluded.period_start,
  period_end = excluded.period_end,
  period_label = excluded.period_label,
  total_litres = excluded.total_litres,
  completed_days = excluded.completed_days,
  paused_days = excluded.paused_days,
  missed_days = excluded.missed_days,
  total_amount = excluded.total_amount;

insert into public.payments (bill_id, customer_id, amount, payment_method, reference_no, is_demo)
select
  b.id,
  b.customer_id,
  b.total_amount,
  'UPI',
  'DEMO-UPI-' || substr(b.id::text, 1, 6),
  true
from public.bills b
where b.is_demo = true
  and b.payment_status = 'paid'
  and b.total_amount > 0
  and not exists (select 1 from public.payments p where p.bill_id = b.id);

-- 9. Link Existing Auth Users to Roles & Profiles
--    Matches:
--      admin.demo@example.com    -> ADMIN
--      delivery.demo@example.com -> DELIVERY_STAFF
--      customer.demo@example.com -> CUSTOMER (Sharma)
insert into public.profiles (id, full_name, email, role)
select
  u.id,
  case
    when lower(u.email) = 'admin.demo@example.com' then 'Demo Administrator'
    when lower(u.email) = 'delivery.demo@example.com' then 'Demo Delivery Staff'
    when lower(u.email) = 'customer.demo@example.com' then 'Sharma'
    else coalesce(u.raw_user_meta_data ->> 'full_name', split_part(u.email, '@', 1))
  end,
  u.email,
  case
    when lower(u.email) = 'admin.demo@example.com' then 'ADMIN'
    when lower(u.email) = 'delivery.demo@example.com' then 'DELIVERY_STAFF'
    else 'CUSTOMER'
  end
from auth.users u
on conflict (id) do update
set
  email = excluded.email,
  full_name = excluded.full_name,
  role = case
    when lower(excluded.email) = 'admin.demo@example.com' then 'ADMIN'
    when lower(excluded.email) = 'delivery.demo@example.com' then 'DELIVERY_STAFF'
    else public.profiles.role
  end;

update public.customers c
set user_id = p.id
from public.profiles p
where lower(c.email) = lower(p.email) and c.user_id is null;

update public.delivery_staff ds
set user_id = p.id
from public.profiles p
where lower(ds.email) = lower(p.email) and ds.user_id is null;

-- 10. Expand Demo Fleet to 180 Daily Households & Backfill Daily Deliveries
do $$
declare
  v_first_names text[] := array[
    'Aarav', 'Aditi', 'Ananya', 'Arjun', 'Bhavana', 'Chetan', 'Deepak', 'Divya', 'Ganesh', 'Harini',
    'Karthik', 'Kavya', 'Mahesh', 'Meera', 'Nikhil', 'Pooja', 'Pranav', 'Priya', 'Raghav', 'Sneha'
  ];
  v_last_names text[] := array[
    'Kulkarni', 'Shetty', 'Nair', 'Deshpande', 'Joshi', 'Hegde', 'Kamath', 'Menon', 'Raju',
    'Murthy', 'Prasad', 'Acharya', 'Narasimhan', 'Patil', 'Bhatia', 'Shastri', 'Verma', 'Nayak'
  ];
  v_initials text[] := array['K.', 'M.', 'N.', 'P.', 'R.', 'S.', 'V.', 'A.', 'B.', 'D.'];
  v_routes text[] := array['Vijayanagar', 'Gokulam North', 'VV Mohalla', 'Jayalakshmipuram', 'Yadavagiri'];
  v_pins text[] := array['570017', '570002', '570002', '570012', '570020'];
  v_slots text[] := array['5:30 AM - 6:15 AM', '6:00 AM - 6:45 AM', '6:30 AM - 7:15 AM'];
  v_staff_ids uuid[];
  v_staff_count integer;
  v_idx integer;
  v_fn text;
  v_ln text;
  v_init text;
  v_full_name text;
  v_email text;
  v_phone text;
  v_route text;
  v_pin text;
  v_house text;
  v_street text;
  v_addr text;
  v_qty numeric(6,2);
  v_sub_status text;
  v_cust_id uuid;
  v_d date;
  v_hash integer;
begin
  select array_agg(id order by created_at asc)
  into v_staff_ids
  from public.delivery_staff
  where is_active = true;

  v_staff_count := coalesce(array_length(v_staff_ids, 1), 0);

  for v_idx in 10..180 loop
    v_fn := v_first_names[((v_idx - 1) % array_length(v_first_names, 1)) + 1];
    v_ln := v_last_names[(((v_idx - 1) / 3) % array_length(v_last_names, 1)) + 1];
    v_init := v_initials[((v_idx - 1) % array_length(v_initials, 1)) + 1];
    v_full_name := v_fn || ' ' || v_init || ' ' || v_ln;
    v_email := 'household' || lpad(v_idx::text, 3, '0') || '@demo.gokula.in';
    v_phone := '98452' || lpad(v_idx::text, 5, '0');

    v_route := v_routes[((v_idx - 1) % array_length(v_routes, 1)) + 1];
    v_pin := v_pins[((v_idx - 1) % array_length(v_pins, 1)) + 1];
    v_house := '#' || (100 + v_idx)::text;
    v_street := (((v_idx - 1) % 12) + 1)::text || 'th Cross, ' || v_route;
    v_addr := v_house || ', ' || v_street || ', Mysuru - ' || v_pin;

    v_qty := case (v_idx % 4)
      when 0 then 2.0
      when 1 then 1.0
      when 2 then 0.5
      else 1.5
    end;
    v_sub_status := case when (v_idx % 28 = 0) then 'paused' else 'active' end;

    insert into public.customers (
      name, email, phone, house_number, street_area, city, pin_code,
      address, route_name, delivery_slot, delivery_note,
      terms_accepted, terms_accepted_at, is_active, is_demo
    )
    values (
      v_full_name, v_email, v_phone, v_house, v_street, 'Mysuru', v_pin,
      v_addr, v_route, v_slots[((v_idx - 1) % 3) + 1],
      '[DEMO] Morning doorstep milk delivery',
      true, now(), true, true
    )
    on conflict (email) do nothing
    returning id into v_cust_id;

    if v_cust_id is null then
      select id into v_cust_id from public.customers where email = v_email limit 1;
    end if;

    if v_cust_id is not null then
      insert into public.subscriptions (customer_id, milk_type, daily_quantity, milk_price, status)
      values (v_cust_id, 'Fresh Farm Milk', v_qty, 56.00, v_sub_status)
      on conflict (customer_id) do nothing;

      if v_sub_status = 'paused' then
        insert into public.pauses (customer_id, start_date, end_date, reason, status, is_demo)
        select v_cust_id, date '2026-12-13', date '2026-12-17', '[DEMO] Family travel', 'active', true
        where not exists (
          select 1 from public.pauses p
          where p.customer_id = v_cust_id and p.start_date = date '2026-12-13'
        );
      end if;

      if v_staff_count > 0 then
        insert into public.staff_assignments (customer_id, staff_id, is_active)
        values (v_cust_id, v_staff_ids[((v_idx - 1) % v_staff_count) + 1], true)
        on conflict (customer_id) do nothing;
      end if;
    end if;
  end loop;

  for v_cust_id, v_qty in
    select c.id, coalesce(s.daily_quantity, 1.0)
    from public.customers c
    left join public.subscriptions s on s.customer_id = c.id
    where c.is_active = true
  loop
    v_hash := abs(hashtext(v_cust_id::text));
    for v_idx in 0..14 loop
      v_d := date '2026-12-01' + v_idx;

      if exists (
        select 1 from public.pauses p
        where p.customer_id = v_cust_id
          and p.status = 'active'
          and v_d between p.start_date and p.end_date
      ) then
        insert into public.deliveries (
          customer_id, staff_id, delivery_date, quantity, unit_price, status, notes, is_demo
        )
        select
          v_cust_id, sa.staff_id, v_d, 0, 56.00, 'paused', '[DEMO] Delivery paused by household', true
        from (
          select staff_id from public.staff_assignments where customer_id = v_cust_id and is_active = true limit 1
        ) sa
        right join (select 1) x on true
        on conflict (customer_id, delivery_date) do nothing;

      elsif v_d < date '2026-12-15' then
        if ((v_hash + v_idx * 7) % 35) = 0 then
          insert into public.deliveries (
            customer_id, staff_id, delivery_date, quantity, unit_price, status, notes, is_demo
          )
          select
            v_cust_id, sa.staff_id, v_d, 0, 56.00, 'not_delivered', '[DEMO] Gate locked / unavailable', true
          from (
            select staff_id from public.staff_assignments where customer_id = v_cust_id and is_active = true limit 1
          ) sa
          right join (select 1) x on true
          on conflict (customer_id, delivery_date) do nothing;
        else
          insert into public.deliveries (
            customer_id, staff_id, delivery_date, quantity, unit_price, status, delivered_at, notes, is_demo
          )
          select
            v_cust_id, sa.staff_id, v_d, v_qty, 56.00, 'completed',
            (v_d::text || ' 06:25:00+05:30')::timestamptz, '[DEMO] Delivered', true
          from (
            select staff_id from public.staff_assignments where customer_id = v_cust_id and is_active = true limit 1
          ) sa
          right join (select 1) x on true
          on conflict (customer_id, delivery_date) do nothing;
        end if;

      else
        if (v_hash % 9) < 7 then
          insert into public.deliveries (
            customer_id, staff_id, delivery_date, quantity, unit_price, status, delivered_at, notes, is_demo
          )
          select
            v_cust_id, sa.staff_id, v_d, v_qty, 56.00, 'completed',
            (v_d::text || ' 06:18:00+05:30')::timestamptz, '[DEMO] Early morning batch delivered', true
          from (
            select staff_id from public.staff_assignments where customer_id = v_cust_id and is_active = true limit 1
          ) sa
          right join (select 1) x on true
          on conflict (customer_id, delivery_date) do nothing;
        else
          insert into public.deliveries (
            customer_id, staff_id, delivery_date, quantity, unit_price, status, notes, is_demo
          )
          select
            v_cust_id, sa.staff_id, v_d, v_qty, 56.00, 'pending', '[DEMO] Scheduled for morning route', true
          from (
            select staff_id from public.staff_assignments where customer_id = v_cust_id and is_active = true limit 1
          ) sa
          right join (select 1) x on true
          on conflict (customer_id, delivery_date) do nothing;
        end if;
      end if;
    end loop;
  end loop;
end $$;
