import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabaseClient';
import { DEFAULT_MILK_PRICE } from '../utils/billingCalculator';

const AuthContext = createContext(null);

export const ROLE_HOME_PATHS = {
  CUSTOMER: '/customer',
  DELIVERY_STAFF: '/staff',
  ADMIN: '/admin',
};

export const ROLE_LABELS = {
  CUSTOMER: 'Customer',
  DELIVERY_STAFF: 'Delivery Staff',
  ADMIN: 'Admin',
};

export function getHomePathForRole(role) {
  return ROLE_HOME_PATHS[role] || '/login';
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState('');
  const authBusyRef = useRef(false);

  const ensureDeliveryStaffRow = useCallback(async ({ userId, fullName, email, phone, routeName }) => {
    const cleanEmail = (email || '').trim().toLowerCase();
    // Try linking an existing pre-created delivery_staff row first (email match with user_id = null)
    const { data: linked } = await supabase
      .from('delivery_staff')
      .update({
        user_id: userId,
        full_name: fullName,
        phone: phone || '',
        route_name: routeName || 'Gokulam North',
        updated_at: new Date().toISOString(),
      })
      .eq('email', cleanEmail)
      .is('user_id', null)
      .select('id');

    if (linked && linked.length > 0) return;

    const { data: existingOwn } = await supabase
      .from('delivery_staff')
      .select('id')
      .eq('user_id', userId)
      .maybeSingle();
    if (existingOwn) return;

    const { error: staffErr } = await supabase.from('delivery_staff').insert({
      user_id: userId,
      full_name: fullName,
      email: cleanEmail,
      phone: phone || '',
      route_name: routeName || 'Gokulam North',
      is_active: true,
    });
    if (staffErr && !staffErr.message.includes('duplicate')) {
      throw new Error(staffErr.message);
    }
  }, []);

  const loadUserProfile = useCallback(async (user, { commitState = true } = {}) => {
    if (!supabase || !user) {
      if (commitState) setProfile(null);
      return null;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('id, full_name, email, phone, role')
      .eq('id', user.id)
      .maybeSingle();

    if (error) {
      throw new Error(`Could not load user role from database: ${error.message}`);
    }

    if (data) {
      if (commitState) setProfile(data);
      return data;
    }

    // Auto-provision CUSTOMER or DELIVERY_STAFF profile on first login after email verification
    const meta = user.user_metadata || {};
    const intendedRole =
      meta.signup_role === 'DELIVERY_STAFF' ? 'DELIVERY_STAFF' : 'CUSTOMER';
    const fullName =
      meta.full_name || user.email?.split('@')[0] || (intendedRole === 'DELIVERY_STAFF' ? 'Delivery Staff' : 'Customer');
    const email = (user.email || '').toLowerCase();
    const phone = meta.phone || '';
    const address = meta.address || 'Update your delivery address in Profile';
    const routeName = meta.route_name || 'Gokulam North';
    const dailyQty =
      Number(meta.daily_quantity) > 0 ? Number(meta.daily_quantity) : 1.0;

    // Public auto-provisioning allows only CUSTOMER or DELIVERY_STAFF (trigger strictly blocks ADMIN)
    const { data: createdProfile, error: profErr } = await supabase
      .from('profiles')
      .upsert({
        id: user.id,
        full_name: fullName,
        email,
        phone,
        role: intendedRole,
      })
      .select('id, full_name, email, phone, role')
      .single();

    if (profErr) {
      throw new Error(`Could not create profile: ${profErr.message}`);
    }

    if (createdProfile.role === 'DELIVERY_STAFF') {
      await ensureDeliveryStaffRow({
        userId: user.id,
        fullName,
        email,
        phone,
        routeName,
      });
      if (commitState) setProfile(createdProfile);
      return createdProfile;
    }

    const { data: existingCust } = await supabase
      .from('customers')
      .select('id')
      .eq('user_id', user.id)
      .maybeSingle();

    if (!existingCust) {
      const { data: priceSetting } = await supabase
        .from('app_settings')
        .select('numeric_value')
        .eq('setting_key', 'milk_price')
        .maybeSingle();
      const milkPrice = Number(priceSetting?.numeric_value || DEFAULT_MILK_PRICE);

      const { data: custRow } = await supabase
        .from('customers')
        .insert({
          user_id: user.id,
          name: fullName,
          email,
          phone,
          address,
          route_name: routeName,
          is_active: true,
        })
        .select('id')
        .maybeSingle();

      if (custRow?.id) {
        await supabase.from('subscriptions').upsert(
          {
            customer_id: custRow.id,
            milk_type: 'Fresh Farm Milk',
            daily_quantity: dailyQty,
            milk_price: milkPrice,
            status: 'active',
          },
          { onConflict: 'customer_id' }
        );
      }
    }

    if (commitState) setProfile(createdProfile);
    return createdProfile;
  }, [ensureDeliveryStaffRow]);

  const syncSession = useCallback(async () => {
    if (!isSupabaseConfigured || !supabase) {
      setSession(null);
      setProfile(null);
      setAuthLoading(false);
      return;
    }

    setAuthLoading(true);
    setAuthError('');
    try {
      const { data, error } = await supabase.auth.getSession();
      if (error) throw error;
      const currentSession = data?.session || null;
      setSession(currentSession);
      if (currentSession?.user) {
        await loadUserProfile(currentSession.user);
      } else {
        setProfile(null);
      }
    } catch (err) {
      setAuthError(err.message || 'Failed to restore session.');
      setProfile(null);
    } finally {
      setAuthLoading(false);
    }
  }, [loadUserProfile]);

  useEffect(() => {
    syncSession();

    if (!supabase) return undefined;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, nextSession) => {
      if (authBusyRef.current) return;
      setSession(nextSession);
      if (nextSession?.user) {
        try {
          await loadUserProfile(nextSession.user);
          setAuthError('');
        } catch (err) {
          setAuthError(err.message);
          setProfile(null);
        }
      } else {
        setProfile(null);
      }
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, [syncSession, loadUserProfile]);

  async function signIn(email, password, expectedRole) {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      throw new Error('Email address and password are required.');
    }
    if (!['CUSTOMER', 'DELIVERY_STAFF', 'ADMIN'].includes(expectedRole)) {
      throw new Error('Please select a login role.');
    }

    setAuthError('');
    authBusyRef.current = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error) throw new Error(error.message);

      // Load profile without committing React auth state until role check passes
      const loadedProfile = await loadUserProfile(data.user, { commitState: false });

      // Strictly verify the selected login role matches the database role
      if (loadedProfile.role !== expectedRole) {
        await supabase.auth.signOut();
        setSession(null);
        setProfile(null);
        const actualLabel = ROLE_LABELS[loadedProfile.role] || loadedProfile.role;
        const expectedLabel = ROLE_LABELS[expectedRole] || expectedRole;
        throw new Error(
          `Role mismatch: Your account belongs to ${actualLabel}, not ${expectedLabel}. Please select ${actualLabel} Login to sign in.`
        );
      }

      setProfile(loadedProfile);
      setSession(data.session);
      return loadedProfile;
    } finally {
      authBusyRef.current = false;
    }
  }

  async function resetPassword(email) {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      throw new Error('Please enter a valid email address.');
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message);
  }

  async function signUpCustomer({
    fullName,
    email,
    password,
    confirmPassword,
    phone,
    address,
    routeName,
    dailyQuantity,
  }) {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    const qty = Number(dailyQuantity);

    if (!cleanName || !cleanEmail || !cleanPhone || !cleanAddress) {
      throw new Error('Please fill in name, email, phone, and delivery address.');
    }
    if (!cleanEmail.includes('@')) {
      throw new Error('Please enter a valid email address.');
    }
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters long.');
    }
    if (password !== confirmPassword) {
      throw new Error('Password and Confirm Password do not match.');
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new Error('Daily milk quantity must be greater than 0 litres.');
    }

    const redirectTo = `${window.location.origin}/login`;
    authBusyRef.current = true;
    try {
      const { data: authData, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            signup_role: 'CUSTOMER',
            full_name: cleanName,
            phone: cleanPhone,
            address: cleanAddress,
            route_name: routeName || 'Gokulam North',
            daily_quantity: qty,
          },
        },
      });

      // Surface the exact Supabase error message so user knows what failed
      if (signUpErr) {
        if (signUpErr.message.toLowerCase().includes('email')) {
          throw new Error(
            `Email error: ${signUpErr.message}. Please check your email address or contact admin.`
          );
        }
        throw new Error(signUpErr.message);
      }

      if (!authData.session || !authData.user) {
        return {
          needsEmailVerification: true,
          message:
            `Account created! A verification email has been sent to ${cleanEmail}. ` +
            `Open your inbox, click the verification link, then come back here and sign in under Customer Login.`,
        };
      }

      const userId = authData.user.id;

      // Strictly enforce CUSTOMER role on public signup
      const { error: profErr } = await supabase.from('profiles').upsert({
        id: userId,
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'CUSTOMER',
      });
      if (profErr) throw new Error(profErr.message);

      const { data: priceSetting } = await supabase
        .from('app_settings')
        .select('numeric_value')
        .eq('setting_key', 'milk_price')
        .maybeSingle();
      const milkPrice = Number(priceSetting?.numeric_value || DEFAULT_MILK_PRICE);

      const { data: custRow, error: custErr } = await supabase
        .from('customers')
        .insert({
          user_id: userId,
          name: cleanName,
          email: cleanEmail,
          phone: cleanPhone,
          address: cleanAddress,
          route_name: routeName || 'Gokulam North',
          is_active: true,
        })
        .select('id')
        .single();
      if (custErr) throw new Error(custErr.message);

      const { error: subErr } = await supabase.from('subscriptions').insert({
        customer_id: custRow.id,
        milk_type: 'Fresh Farm Milk',
        daily_quantity: qty,
        milk_price: milkPrice,
        status: 'active',
      });
      if (subErr) throw new Error(subErr.message);

      // Sign out immediately — user must log in manually after signup
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);

      return {
        needsEmailVerification: false,
        message: 'Customer account created! Please sign in with your credentials.',
      };
    } finally {
      authBusyRef.current = false;
    }
  }

  async function signUpStaff({
    fullName,
    email,
    password,
    confirmPassword,
    phone,
    routeName,
  }) {
    if (!supabase) throw new Error('Supabase is not configured. Check .env settings.');

    const cleanName    = fullName.trim();
    const cleanEmail   = email.trim().toLowerCase();
    const cleanPhone   = phone.trim();

    if (!cleanName || !cleanEmail || !cleanPhone) {
      throw new Error('Please fill in name, email, and phone number.');
    }
    if (!cleanEmail.includes('@')) {
      throw new Error('Please enter a valid email address.');
    }
    if (!password || password.length < 6) {
      throw new Error('Password must be at least 6 characters.');
    }
    if (password !== confirmPassword) {
      throw new Error('Passwords do not match.');
    }

    authBusyRef.current = true;
    try {
      const { data: authData, error: signUpErr } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            signup_role: 'DELIVERY_STAFF',
            full_name: cleanName,
            phone: cleanPhone,
            route_name: routeName || 'Gokulam North',
          },
        },
      });
      if (signUpErr) throw new Error(signUpErr.message);

      if (!authData.session || !authData.user) {
        return {
          needsEmailVerification: true,
          message: `Verification email sent to ${cleanEmail}. Verify your email, then sign in under Staff Login.`,
        };
      }

      const userId = authData.user.id;

      // Insert profile with DELIVERY_STAFF role
      const { error: profErr } = await supabase.from('profiles').upsert({
        id: userId,
        full_name: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        role: 'DELIVERY_STAFF',
      });
      if (profErr) throw new Error(profErr.message);

      await ensureDeliveryStaffRow({
        userId,
        fullName: cleanName,
        email: cleanEmail,
        phone: cleanPhone,
        routeName,
      });

      // Sign out immediately — staff must log in manually after signup
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);

      return {
        needsEmailVerification: false,
        message: 'Staff account created! Sign in under Staff Login.',
      };
    } finally {
      authBusyRef.current = false;
    }
  }

  async function signOut() {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
    setProfile(null);
    setAuthError('');
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user || null,
        profile,
        role: profile?.role || null,
        authLoading,
        authError,
        signIn,
        resetPassword,
        signUpCustomer,
        signUpStaff,
        signOut,
        refreshAuth: syncSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
