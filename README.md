# GOKULA FRESH DAIRY — Smart Milk Delivery and Billing Management System

A role-based React + Vite + Tailwind CSS + Supabase web application built for a family dairy in **Vijayanagar, Mysuru (fictional)** delivering milk every morning to **180 households** on monthly subscription (`₹56/litre`).

**Live App URL:** https://gokul-dairy.vercel.app

---

## Problem Statement & Baseline Metrics

- **Manual Notebook Tracking:** Delivery staff previously ticked deliveries in a paper notebook each morning.
- **Missed Pause Requests:** Customers called or sent WhatsApp messages when travelling, which were frequently missed.
- **Manual Billing Effort:** The owner spent **2 full days each month** totalling notebook entries manually.
- **Billing Disputes:** About **12 households per month** disputed their bills, mostly due to paused days still being charged.

| Baseline Metric | Before | In This System |
| --- | --- | --- |
| Households served | 180 households | Multi-household digital directory + 8 seeded demo households |
| Monthly billing time | 2 full days | Auto-calculated from completed deliveries (`Total Completed Litres × ₹56`) |
| Monthly bill disputes | ~12 disputes/month | Paused and `not_delivered` days automatically excluded |
| Milk price per litre | ₹56 / litre | Configurable by Admin in Settings |

---

## Role-Based Application Portals

- **`/login`** — Common Login & Customer Sign Up (verifies `public.profiles.role` from Supabase and routes securely)
- **`/customer/*`** (`CUSTOMER`) — Customer Home, Profile & Delivery Address, Pause/Resume Delivery (with start date, end date, reason, and upcoming scheduled pauses), Delivery History, Running & Previous Monthly Bills
- **`/staff/*`** (`DELIVERY_STAFF`) — Mobile-friendly Assigned Customers list, Today's Deliveries (`Completed` / `Not Delivered` with duplicate prevention), and Paused Customers view (no access to billing or admin settings)
- **`/admin/*`** (`ADMIN`) — Overview metrics & daily charts, Customer management (add/edit/deactivate), Delivery Staff & Route Assignments, Subscriptions, Delivery Reports, Monthly Billing & Payments + CSV Export, Milk Price Settings, and grounded **AI Dairy Assistant**

---

## Sample Households Included (`supabase/seed.sql`, Demo Data)

1. **Sharma** — `1.0 L/day`
2. **Rao** — `0.5 L/day`
3. **Iyer** — `2.0 L/day`
4. **Khan** — `1.0 L/day` (paused 5th to 9th)
5. **Gowda** — `1.5 L/day`
6. **Thomas** — `0.5 L/day`
7. **Bhat** — `1.0 L/day` (Vijayanagar, Mysuru)
8. **Reddy** — `2.0 L/day` (paused 20th to 22nd)

---

## Repository Contents

- `README.md` — Project overview, setup, and live link
- `pitch.pdf` — 3-slide client problem, solution architecture, and business value deck
- `src/` — React frontend (login, RBAC routing, Customer/Staff/Admin dashboards, billing calculator, AI Dairy Assistant)
- `supabase/schema.sql` — 9 PostgreSQL tables (`profiles`, `customers`, `subscriptions`, `delivery_staff`, `staff_assignments`, `deliveries`, `pauses`, `bills`, `payments`) + `app_settings` + Row Level Security (RLS) policies
- `supabase/seed.sql` — 8 sample households, pauses, deliveries, bills, payments, and user-role linkage
- `supabase/functions/ai-dairy-assistant/` — Supabase Edge Function for AI Dairy Assistant
- `scripts/seed-demo-accounts.mjs` — Server-side seed script for demonstration auth accounts

---

## Database & Demo Setup (Supabase)

1. Copy `.env.example` to `.env` and configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
2. Run [`supabase/schema.sql`](supabase/schema.sql) in the Supabase **SQL Editor**.
3. Run [`supabase/seed.sql`](supabase/seed.sql) in the Supabase **SQL Editor** to insert the 8 sample households (`₹56/L`), sample staff, assignments, pauses, deliveries, and billing records.
4. Optionally run `scripts/seed-demo-accounts.mjs` with your `SUPABASE_SERVICE_ROLE_KEY` in a terminal to provision the 3 demonstration emails (`customer.demo@example.com`, `delivery.demo@example.com`, `admin.demo@example.com`), then re-run Step 9 of `supabase/seed.sql` if needed.

---

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:5173`.
