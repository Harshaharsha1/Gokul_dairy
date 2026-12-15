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
import {
  cleanEmail,
  cleanFullName,
  validateCustomerSignupForm,
  validateEmailAddress,
  validateLoginForm,
  validateStaffSignupForm,
} from '../utils/authValidation';

function mapAuthSignupDbError(error) {
  const msg = String(error?.message || error || '');
  const lower = msg.toLowerCase();
  if (lower.includes('uq_customers_phone') || (lower.includes('duplicate') && lower.includes('phone'))) {
    return new Error('This 10-digit mobile number is already registered.');
  }
  if (
    lower.includes('user already registered') ||
    lower.includes('already been registered') ||
    (lower.includes('duplicate') && lower.includes('email'))
  ) {
    return new Error('An account with this email address already exists.');
  }
  return new Error(msg || 'Authentication failed.');
}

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
    const cleanedEmail = cleanEmail(email || '');
    const { data: linked } = await supabase
      .from('delivery_staff')
      .update({
        user_id: userId,
        full_name: fullName,
        phone: phone || '',
        route_name: routeName || 'Gokulam North',
        updated_at: new Date().toISOString(),
      })
      .eq('email', cleanedEmail)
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
      email: cleanedEmail,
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

    // Auto-provision CUSTOMER or DELIVERY_STAFF profile strictly on first verified login (never ADMIN)
    const meta = user.user_metadata || {};
    const intendedRole =
      meta.signup_role === 'DELIVERY_STAFF' ? 'DELIVERY_STAFF' : 'CUSTOMER';
    const fullName = cleanFullName(
      meta.full_name ||
        user.email?.split('@')[0] ||
        (intendedRole === 'DELIVERY_STAFF' ? 'Delivery Staff' : 'Customer')
    );
    const email = cleanEmail(user.email || '');
    const phone = String(meta.phone || '').trim();
    const houseNumber = String(meta.house_number || '1').trim();
    const streetArea = String(meta.street_area || 'Main Road').trim();
    const city = cleanFullName(meta.city || 'Mysuru');
    const pinCode = /^[0-9]{6}$/.test(String(meta.pin_code || '').trim())
      ? String(meta.pin_code).trim()
      : '570001';
    const address =
      String(meta.address || '').trim() ||
      `${houseNumber}, ${streetArea}, ${city} - ${pinCode}`;
    const routeName = meta.route_name || 'Gokulam North';
    const dailyQty =
      Number(meta.daily_quantity) > 0 ? Number(meta.daily_quantity) : 1.0;

    // Database trigger & RLS allow CUSTOMER or DELIVERY_STAFF on public signup (blocks ADMIN)
    const { data: createdProfile, error: profErr } = await supabase
      .from('profiles')
      .upsert(
        {
          id: user.id,
          full_name: fullName,
          email,
          phone,
          role: intendedRole,
        },
        { onConflict: 'id' }
      )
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
          house_number: houseNumber,
          street_area: streetArea,
          city,
          pin_code: pinCode,
          address,
          route_name: routeName,
          terms_accepted: true,
          terms_accepted_at: meta.terms_accepted_at || new Date().toISOString(),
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
    if (authBusyRef.current) {
      throw new Error('Sign in is already in progress. Please wait.');
    }
    const { isValid, errors, cleanedEmail } = validateLoginForm({ email, password });
    if (!isValid) {
      throw new Error(errors.email || errors.password);
    }
    if (!['CUSTOMER', 'DELIVERY_STAFF', 'ADMIN'].includes(expectedRole)) {
      throw new Error('Please select a login role.');
    }

    setAuthError('');
    authBusyRef.current = true;
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanedEmail,
        password,
      });
      if (error) {
        const lower = error.message.toLowerCase();
        if (lower.includes('invalid login credentials')) {
          throw new Error('Incorrect email or password. Please check your credentials and try again.');
        }
        throw new Error(error.message);
      }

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
    const emailErr = validateEmailAddress(email);
    if (emailErr) {
      throw new Error(emailErr);
    }
    const cleanedEmail = cleanEmail(email);
    const { error } = await supabase.auth.resetPasswordForEmail(cleanedEmail, {
      redirectTo: `${window.location.origin}/login`,
    });
    if (error) throw new Error(error.message);
  }

  async function signUpCustomer(formData) {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }
    if (authBusyRef.current) {
      throw new Error('Account creation is already in progress. Please wait.');
    }

    const { isValid, errors, cleaned } = validateCustomerSignupForm(formData);
    if (!isValid) {
      const firstError = Object.values(errors)[0] || 'Please fix the highlighted validation errors.';
      throw new Error(firstError);
    }

    const redirectTo = `${window.location.origin}/login`;
    const termsAcceptedAt = new Date().toISOString();
    authBusyRef.current = true;
    try {
      // Pre-check email & 10-digit phone availability before creating Supabase Auth user
      const { data: availability, error: availErr } = await supabase.rpc(
        'check_signup_availability',
        {
          p_email: cleaned.email,
          p_phone: cleaned.phone,
        }
      );
      if (!availErr && availability) {
        if (availability.email_exists) {
          throw new Error('An account with this email address already exists.');
        }
        if (availability.phone_exists) {
          throw new Error('This 10-digit mobile number is already registered.');
        }
      }

      // Public signup never passes a privileged role; DB enforces CUSTOMER strictly
      const { data: authData, error: signUpErr } = await supabase.auth.signUp({
        email: cleaned.email,
        password: formData.password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            full_name: cleaned.fullName,
            phone: cleaned.phone,
            house_number: cleaned.houseNumber,
            street_area: cleaned.streetArea,
            city: cleaned.city,
            pin_code: cleaned.pinCode,
            address: cleaned.address,
            route_name: cleaned.routeName,
            daily_quantity: cleaned.dailyQuantity,
            terms_accepted: true,
            terms_accepted_at: termsAcceptedAt,
          },
        },
      });

      if (signUpErr) {
        throw mapAuthSignupDbError(signUpErr);
      }
      if (
        authData?.user &&
        Array.isArray(authData.user.identities) &&
        authData.user.identities.length === 0
      ) {
        throw new Error('An account with this email address already exists.');
      }

      if (!authData.session || !authData.user) {
        return {
          needsEmailVerification: true,
          message:
            `Customer account created! A verification email has been sent to ${cleaned.email}. ` +
            `Please verify your email address, then sign in under Customer Login.`,
        };
      }

      const userId = authData.user.id;

      // Enforce CUSTOMER role on public signup (DB trigger also overrides non-admin inserts)
      const { error: profErr } = await supabase.from('profiles').upsert(
        {
          id: userId,
          full_name: cleaned.fullName,
          email: cleaned.email,
          phone: cleaned.phone,
          role: 'CUSTOMER',
        },
        { onConflict: 'id' }
      );
      if (profErr) throw mapAuthSignupDbError(profErr);

      const { data: priceSetting } = await supabase
        .from('app_settings')
        .select('numeric_value')
        .eq('setting_key', 'milk_price')
        .maybeSingle();
      const milkPrice = Number(priceSetting?.numeric_value || DEFAULT_MILK_PRICE);

      const { data: existingCust } = await supabase
        .from('customers')
        .select('id')
        .eq('user_id', userId)
        .maybeSingle();

      let customerId = existingCust?.id;
      if (!customerId) {
        const { data: custRow, error: custErr } = await supabase
          .from('customers')
          .insert({
            user_id: userId,
            name: cleaned.fullName,
            email: cleaned.email,
            phone: cleaned.phone,
            house_number: cleaned.houseNumber,
            street_area: cleaned.streetArea,
            city: cleaned.city,
            pin_code: cleaned.pinCode,
            address: cleaned.address,
            route_name: cleaned.routeName,
            terms_accepted: true,
            terms_accepted_at: termsAcceptedAt,
            is_active: true,
          })
          .select('id')
          .single();
        if (custErr) throw mapAuthSignupDbError(custErr);
        customerId = custRow.id;
      }

      const { error: subErr } = await supabase.from('subscriptions').upsert(
        {
          customer_id: customerId,
          milk_type: 'Fresh Farm Milk',
          daily_quantity: cleaned.dailyQuantity,
          milk_price: milkPrice,
          status: 'active',
        },
        { onConflict: 'customer_id' }
      );
      if (subErr) throw new Error(subErr.message);

      // Sign out cleanly so customer logs in via verified role form
      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);

      return {
        needsEmailVerification: false,
        message: 'Customer account created successfully! Please sign in under Customer Login.',
      };
    } finally {
      authBusyRef.current = false;
    }
  }

  async function signUpStaff(formData) {
    if (!supabase) {
      throw new Error('Supabase is not configured. Check .env settings.');
    }
    if (authBusyRef.current) {
      throw new Error('Account creation is already in progress. Please wait.');
    }

    const { isValid, errors, cleaned } = validateStaffSignupForm(formData);
    if (!isValid) {
      const firstError =
        Object.values(errors)[0] || 'Please fix the highlighted validation errors.';
      throw new Error(firstError);
    }

    authBusyRef.current = true;
    try {
      const { data: availability, error: availErr } = await supabase.rpc(
        'check_signup_availability',
        {
          p_email: cleaned.email,
          p_phone: '',
        }
      );
      if (!availErr && availability?.email_exists) {
        throw new Error('An account with this email address already exists.');
      }

      const { data: authData, error: signUpErr } = await supabase.auth.signUp({
        email: cleaned.email,
        password: formData.password,
        options: {
          emailRedirectTo: `${window.location.origin}/login`,
          data: {
            signup_role: 'DELIVERY_STAFF',
            full_name: cleaned.fullName,
            phone: cleaned.phone,
            route_name: cleaned.routeName,
          },
        },
      });
      if (signUpErr) throw mapAuthSignupDbError(signUpErr);
      if (
        authData?.user &&
        Array.isArray(authData.user.identities) &&
        authData.user.identities.length === 0
      ) {
        throw new Error('An account with this email address already exists.');
      }

      if (!authData.session || !authData.user) {
        return {
          needsEmailVerification: true,
          message: `Verification email sent to ${cleaned.email}. Verify your email, then sign in under Staff Login.`,
        };
      }

      const userId = authData.user.id;
      const { error: profErr } = await supabase.from('profiles').upsert(
        {
          id: userId,
          full_name: cleaned.fullName,
          email: cleaned.email,
          phone: cleaned.phone,
          role: 'DELIVERY_STAFF',
        },
        { onConflict: 'id' }
      );
      if (profErr) throw mapAuthSignupDbError(profErr);

      await ensureDeliveryStaffRow({
        userId,
        fullName: cleaned.fullName,
        email: cleaned.email,
        phone: cleaned.phone,
        routeName: cleaned.routeName,
      });

      await supabase.auth.signOut();
      setSession(null);
      setProfile(null);

      return {
        needsEmailVerification: false,
        message: 'Staff account created successfully! Please sign in under Staff Login.',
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
