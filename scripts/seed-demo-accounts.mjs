/**
 * Server-side administrative seed script for Gokula Fresh Dairy demo accounts.
 * NEVER expose SUPABASE_SERVICE_ROLE_KEY in frontend code or VITE_* env vars.
 *
 * Usage (Node 20+):
 *   set SUPABASE_URL=https://ofgkuewcpbpvulwlntyy.supabase.co
 *   set SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
 *   set DEMO_CUSTOMER_PASSWORD=YourTempPassword1!
 *   set DEMO_STAFF_PASSWORD=YourTempPassword2!
 *   set DEMO_ADMIN_PASSWORD=YourTempPassword3!
 *   node scripts/seed-demo-accounts.mjs
 */

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error(
    'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment.'
  );
  process.exit(1);
}

const DEMO_ACCOUNTS = [
  {
    email: 'customer.demo@example.com',
    password: process.env.DEMO_CUSTOMER_PASSWORD,
    fullName: 'Sharma',
    role: 'CUSTOMER',
  },
  {
    email: 'delivery.demo@example.com',
    password: process.env.DEMO_STAFF_PASSWORD,
    fullName: 'Demo Delivery Staff',
    role: 'DELIVERY_STAFF',
  },
  {
    email: 'admin.demo@example.com',
    password: process.env.DEMO_ADMIN_PASSWORD,
    fullName: 'Demo Administrator',
    role: 'ADMIN',
  },
];

const supabaseAdmin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const { data: existingList, error: listErr } =
  await supabaseAdmin.auth.admin.listUsers({ perPage: 1000 });
if (listErr) {
  console.error('Failed to list users:', listErr.message);
  process.exit(1);
}

const existingByEmail = new Map(
  (existingList?.users || []).map((u) => [u.email?.toLowerCase(), u])
);

for (const acct of DEMO_ACCOUNTS) {
  let user = existingByEmail.get(acct.email.toLowerCase());

  if (user) {
    console.log(`Exists: ${acct.email} (id=${user.id}) — skipping creation.`);
  } else {
    if (!acct.password || acct.password.length < 6) {
      console.error(
        `Missing temporary password env var for ${acct.email}. Skipping creation.`
      );
      continue;
    }
    const { data: created, error: createErr } =
      await supabaseAdmin.auth.admin.createUser({
        email: acct.email,
        password: acct.password,
        email_confirm: true,
        user_metadata: { full_name: acct.fullName },
        app_metadata: { role: acct.role },
      });
    if (createErr) {
      console.error(`Failed creating ${acct.email}:`, createErr.message);
      continue;
    }
    user = created.user;
    console.log(`Created Auth user: ${acct.email} (role=${acct.role})`);
  }

  // Upsert profile row cleanly
  const { error: profErr } = await supabaseAdmin.from('profiles').upsert({
    id: user.id,
    full_name: acct.fullName,
    email: acct.email,
    role: acct.role,
  });
  if (profErr) {
    console.error(`Profile upsert error for ${acct.email}:`, profErr.message);
  }

  if (acct.role === 'CUSTOMER') {
    await supabaseAdmin
      .from('customers')
      .update({ user_id: user.id })
      .eq('email', acct.email);
  }

  if (acct.role === 'DELIVERY_STAFF') {
    await supabaseAdmin
      .from('delivery_staff')
      .update({ user_id: user.id })
      .eq('email', acct.email);
  }
}

console.log('Demo account setup finished.');
