# GOKULA FRESH DAIRY — Smart Milk Delivery and Billing Management System

A role-based React + Vite + Tailwind CSS + Supabase web application with **one common login/signup page** and **three separate role-based dashboards**:

- **`/login`** — Common Login & Customer Sign Up (reads `public.profiles.role` from Supabase and redirects automatically)
- **`/customer/*`** (`CUSTOMER`) — Customer Home, Profile & Address, Pause/Resume Delivery, Delivery History, Running & Previous Monthly Bills
- **`/staff/*`** (`DELIVERY_STAFF`) — Assigned Customers, Today's Deliveries (`Completed` / `Not Delivered`), Paused Customers (no access to bills or admin settings)
- **`/admin/*`** (`ADMIN`) — Customers (add/edit/deactivate), Delivery Staff, Staff Assignments, Subscriptions, Delivery Reports, Billing & Payments, Milk Price Settings, and AI Dairy Assistant

## Database Setup (Supabase)

1. Configure `.env` with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (Publishable or Legacy anon key).
2. Run [supabase/schema.sql](supabase/schema.sql) in Supabase **SQL Editor** to create all 9 tables (`profiles`, `customers`, `subscriptions`, `delivery_staff`, `staff_assignments`, `deliveries`, `pauses`, `bills`, `payments`), `app_settings`, foreign keys, indexes, and Row Level Security policies.
3. Run [supabase/seed.sql](supabase/seed.sql) to insert the 8 demonstration households (Sharma, Rao, Iyer, Khan, Gowda, Thomas, Bhat, Reddy at ₹56/L), sample delivery staff, and staff assignments.
4. Create test users in **Supabase Dashboard → Authentication → Users** (for example `admin@gokuladairy.demo`, `staff1@gokuladairy.demo`, `sharma@gokuladairy.demo`) and re-run Step 7 of `supabase/seed.sql` so their `profiles.role` (`ADMIN`, `DELIVERY_STAFF`, `CUSTOMER`) and foreign keys link automatically.

## Running Locally

```bash
npm install
npm run dev
```
Open `http://localhost:5173`.
