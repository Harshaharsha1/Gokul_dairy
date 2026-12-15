import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Lock, User, Phone, MapPin, AlertCircle, CheckCircle2,
  Loader2, Eye, EyeOff, Truck, ShieldCheck, UserCheck, ArrowLeft,
  Shield, PauseCircle, BarChart3, ArrowRight, Home, X, Check, FileText,
} from 'lucide-react';
import { useAuth, getHomePathForRole } from '../context/AuthContext';
import { DEFAULT_MILK_PRICE } from '../utils/billingCalculator';
import {
  getPasswordAnalysis,
  validateCity,
  validateConfirmPassword,
  validateCustomerSignupForm,
  validateEmailAddress,
  validateFullName,
  validateHouseNumber,
  validateLoginForm,
  validateMilkQuantity,
  validatePassword,
  validatePhoneNumber,
  validatePinCode,
  validateStaffSignupForm,
  validateStreetArea,
} from '../utils/authValidation';

/* ─── Cow SVG logo (inline, no external image needed) ───────────────────── */
function CowLogo({ size = 56 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none" xmlns="http://www.w3.org/2000/svg">
      <circle cx="40" cy="40" r="38" fill="#fff" stroke="#16a34a" strokeWidth="2.5"/>
      <ellipse cx="40" cy="46" rx="18" ry="14" fill="#f0fdf4"/>
      <ellipse cx="40" cy="46" rx="18" ry="14" fill="none" stroke="#16a34a" strokeWidth="1.5"/>
      {/* body spots */}
      <ellipse cx="34" cy="44" rx="5" ry="6" fill="#bbf7d0"/>
      <ellipse cx="47" cy="47" rx="4" ry="5" fill="#bbf7d0"/>
      {/* head */}
      <ellipse cx="40" cy="30" rx="11" ry="10" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      {/* ears */}
      <ellipse cx="28" cy="27" rx="4" ry="6" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="52" cy="27" rx="4" ry="6" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="28" cy="27" rx="2" ry="3.5" fill="#fda4af"/>
      <ellipse cx="52" cy="27" rx="2" ry="3.5" fill="#fda4af"/>
      {/* eyes */}
      <circle cx="36" cy="28" r="2" fill="#1e293b"/>
      <circle cx="44" cy="28" r="2" fill="#1e293b"/>
      <circle cx="36.8" cy="27.2" r="0.7" fill="#fff"/>
      <circle cx="44.8" cy="27.2" r="0.7" fill="#fff"/>
      {/* nose */}
      <ellipse cx="40" cy="33" rx="4" ry="2.5" fill="#fda4af"/>
      <circle cx="38.5" cy="33" r="0.9" fill="#be123c"/>
      <circle cx="41.5" cy="33" r="0.9" fill="#be123c"/>
      {/* horns */}
      <path d="M31 22 Q28 15 25 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
      <path d="M49 22 Q52 15 55 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
      {/* legs */}
      <rect x="27" y="57" width="5" height="10" rx="2.5" fill="#16a34a"/>
      <rect x="34" y="57" width="5" height="10" rx="2.5" fill="#16a34a"/>
      <rect x="41" y="57" width="5" height="10" rx="2.5" fill="#16a34a"/>
      <rect x="48" y="57" width="5" height="10" rx="2.5" fill="#16a34a"/>
      {/* tail */}
      <path d="M58 50 Q66 46 64 54" stroke="#16a34a" strokeWidth="2" strokeLinecap="round" fill="none"/>
    </svg>
  );
}

/* ─── Milk bottle SVG ────────────────────────────────────────────────────── */
function MilkBottle() {
  return (
    <svg viewBox="0 0 120 220" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-24 h-auto drop-shadow-xl">
      <rect x="40" y="2" width="40" height="20" rx="8" fill="#166534"/>
      <path d="M30 22 Q20 50 20 80 L20 190 Q20 210 60 210 Q100 210 100 190 L100 80 Q100 50 90 22 Z" fill="white" stroke="#16a34a" strokeWidth="2"/>
      <path d="M20 120 Q60 130 100 120 L100 190 Q100 210 60 210 Q20 210 20 190 Z" fill="#f0fdf4"/>
      <ellipse cx="60" cy="120" rx="40" ry="8" fill="#dcfce7"/>
      <text x="60" y="170" textAnchor="middle" fontSize="10" fill="#16a34a" fontWeight="bold">Gokula</text>
      <text x="60" y="183" textAnchor="middle" fontSize="8" fill="#15803d">Fresh Dairy</text>
      <circle cx="60" cy="148" r="12" fill="#16a34a" opacity="0.15"/>
    </svg>
  );
}

/* ─── Leaf SVG ───────────────────────────────────────────────────────────── */
function Leaf({ className = '' }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className}>
      <path d="M5 35 Q10 10 35 5 Q30 30 5 35Z" fill="#16a34a" opacity="0.5"/>
      <path d="M5 35 Q20 20 35 5" stroke="#15803d" strokeWidth="1.5" opacity="0.6"/>
    </svg>
  );
}

const INITIAL_SIGNUP_FORM = {
  fullName: '',
  phone: '',
  email: '',
  houseNumber: '',
  streetArea: '',
  city: '',
  pinCode: '',
  routeName: 'Gokulam North',
  dailyQuantity: '1',
  password: '',
  confirmPassword: '',
  acceptedTerms: false,
};

function FieldFeedback({ touched, error, validText }) {
  if (!touched) return null;
  if (error) {
    return (
      <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-red-600" role="alert">
        <AlertCircle className="h-3 w-3 shrink-0" />
        <span>{error}</span>
      </p>
    );
  }
  if (validText) {
    return (
      <p className="mt-1 flex items-center gap-1 text-[11px] font-medium text-green-700">
        <CheckCircle2 className="h-3 w-3 shrink-0" />
        <span>{validText}</span>
      </p>
    );
  }
  return null;
}

export default function LoginPage() {
  const navigate = useNavigate();
  const { session, role, signIn, resetPassword, signUpCustomer, signUpStaff } = useAuth();

  const [view, setView] = useState('home');
  const [signinRole, setSigninRole] = useState('CUSTOMER');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginTouched, setLoginTouched] = useState({ email: false, password: false });
  const [showPwd, setShowPwd] = useState(false);

  const [form, setForm] = useState(INITIAL_SIGNUP_FORM);
  const [signupTouched, setSignupTouched] = useState({});
  const [showFormPwd, setShowFormPwd] = useState(false);
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);

  const [forgotEmail, setForgotEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [successScreen, setSuccessScreen] = useState(null);

  useEffect(() => {
    if (session && role && !['customer_signup', 'staff_signup', 'success'].includes(view)) {
      navigate(getHomePathForRole(role), { replace: true });
    }
  }, [session, role, navigate, view]);

  const loginValidation = useMemo(
    () => validateLoginForm({ email, password }),
    [email, password]
  );

  const signupValidation = useMemo(
    () => validateCustomerSignupForm(form),
    [form]
  );

  const staffValidation = useMemo(
    () => validateStaffSignupForm(form),
    [form]
  );

  const pwdAnalysis = useMemo(
    () => getPasswordAnalysis(form.password),
    [form.password]
  );

  const fieldValidators = {
    fullName: () => validateFullName(form.fullName),
    phone: () => validatePhoneNumber(form.phone),
    email: () => validateEmailAddress(form.email),
    houseNumber: () => validateHouseNumber(form.houseNumber),
    streetArea: () => validateStreetArea(form.streetArea),
    city: () => validateCity(form.city),
    pinCode: () => validatePinCode(form.pinCode),
    dailyQuantity: () => validateMilkQuantity(form.dailyQuantity),
    password: () => validatePassword(form.password),
    confirmPassword: () => validateConfirmPassword(form.password, form.confirmPassword),
    acceptedTerms: () =>
      form.acceptedTerms ? '' : 'You must accept the Terms and Conditions to sign up.',
  };

  const resetMessages = () => {
    setErrorMsg('');
    setSuccessMsg('');
  };

  const goTo = (nextView) => {
    resetMessages();
    setView(nextView);
  };

  const setF = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setSignupTouched((prev) => ({ ...prev, [key]: true }));
    if (errorMsg) setErrorMsg('');
  };

  const markBlur = (key) => {
    setSignupTouched((prev) => ({ ...prev, [key]: true }));
  };

  async function handleSignIn(e) {
    e.preventDefault();
    if (submitting) return;
    resetMessages();
    setLoginTouched({ email: true, password: true });

    if (!loginValidation.isValid) {
      setErrorMsg(
        loginValidation.errors.email ||
          loginValidation.errors.password ||
          'Please enter a valid email and password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const profile = await signIn(email, password, signinRole);
      navigate(getHomePathForRole(profile.role), { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Unable to sign in.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCustomerSignup(e) {
    e.preventDefault();
    if (submitting) return;
    resetMessages();

    const allTouched = {
      fullName: true,
      phone: true,
      email: true,
      houseNumber: true,
      streetArea: true,
      city: true,
      pinCode: true,
      dailyQuantity: true,
      password: true,
      confirmPassword: true,
      acceptedTerms: true,
    };
    setSignupTouched(allTouched);

    if (!signupValidation.isValid) {
      const firstErr =
        Object.values(signupValidation.errors)[0] ||
        'Please fix the highlighted validation errors.';
      setErrorMsg(firstErr);
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpCustomer(form);
      setSuccessScreen({
        title: res?.needsEmailVerification ? 'Verify Your Email!' : 'Customer Account Created!',
        body:
          res?.message ||
          `Welcome ${signupValidation.cleaned.fullName}! Your account for ${signupValidation.cleaned.email} is ready.`,
        role: 'CUSTOMER',
      });
      setForm(INITIAL_SIGNUP_FORM);
      setSignupTouched({});
      goTo('success');
    } catch (err) {
      // Preserve form state on error so user does not lose entered data
      setErrorMsg(err.message || 'Customer signup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleStaffSignup(e) {
    e.preventDefault();
    if (submitting) return;
    resetMessages();

    setSignupTouched({
      fullName: true,
      phone: true,
      email: true,
      password: true,
      confirmPassword: true,
    });

    if (!staffValidation.isValid) {
      const firstErr =
        Object.values(staffValidation.errors)[0] ||
        'Please fix the highlighted validation errors.';
      setErrorMsg(firstErr);
      return;
    }

    setSubmitting(true);
    try {
      const res = await signUpStaff(form);
      setSuccessScreen({
        title: res?.needsEmailVerification ? 'Verify Your Email!' : 'Staff Account Created!',
        body:
          res?.message ||
          `Welcome ${staffValidation.cleaned.fullName}! Your staff account for ${staffValidation.cleaned.email} is ready.`,
        role: 'DELIVERY_STAFF',
      });
      setForm(INITIAL_SIGNUP_FORM);
      setSignupTouched({});
      goTo('success');
    } catch (err) {
      setErrorMsg(err.message || 'Staff signup failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleForgot(e) {
    e.preventDefault();
    if (submitting) return;
    resetMessages();
    const emailErr = validateEmailAddress(forgotEmail);
    if (emailErr) {
      setErrorMsg(emailErr);
      return;
    }
    setSubmitting(true);
    try {
      await resetPassword(forgotEmail);
      setSuccessMsg(`Reset link sent to ${forgotEmail.trim().toLowerCase()}. Check your inbox.`);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  const inputBorderClass = (touched, err) => {
    if (!touched) return 'border-gray-200 focus:border-green-500 focus:ring-green-100';
    if (err) return 'border-red-400 bg-red-50/30 focus:border-red-500 focus:ring-red-100';
    return 'border-green-500 bg-green-50/20 focus:border-green-600 focus:ring-green-100';
  };

  const baseInputClass =
    'w-full rounded-2xl border bg-white px-4 py-2.5 text-sm text-gray-800 placeholder-gray-400 outline-none transition focus:ring-2';

  const strengthColors = [
    'bg-gray-200',
    'bg-red-500',
    'bg-orange-500',
    'bg-amber-500',
    'bg-lime-500',
    'bg-green-600',
  ];

  const qtyNumber = Number(form.dailyQuantity);
  const validQtyEstimate =
    Number.isFinite(qtyNumber) && qtyNumber > 0
      ? Math.round(qtyNumber * DEFAULT_MILK_PRICE * 15)
      : null;

  /* ══════════════════════════════════════════════════════════════════════════
     RENDER
  ══════════════════════════════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 p-4">

      {/* ── Floating leaves decoration ── */}
      <Leaf className="fixed top-6 left-10 w-12 h-12 opacity-40 rotate-12 pointer-events-none" />
      <Leaf className="fixed top-20 right-16 w-8 h-8 opacity-30 -rotate-45 pointer-events-none" />
      <Leaf className="fixed bottom-10 left-20 w-10 h-10 opacity-30 rotate-90 pointer-events-none" />
      <Leaf className="fixed bottom-20 right-10 w-14 h-14 opacity-20 -rotate-12 pointer-events-none" />

      {/* ── Main container ── */}
      <div className="relative w-full max-w-6xl min-h-[620px] rounded-[2.5rem] overflow-hidden shadow-2xl shadow-green-200/50 flex flex-col lg:flex-row bg-white">

        {/* ════════════════════════════════════════════════════════
            LEFT — Branding panel
        ════════════════════════════════════════════════════════ */}
        <div className="relative lg:w-[50%] bg-gradient-to-br from-green-50 via-emerald-50 to-green-100 flex flex-col px-8 py-10 sm:px-12 overflow-hidden">

          {/* Decorative blobs */}
          <div className="pointer-events-none absolute -top-20 -left-20 w-72 h-72 rounded-full bg-green-200/30" />
          <div className="pointer-events-none absolute -bottom-24 -right-16 w-80 h-80 rounded-full bg-teal-200/20" />
          <div className="pointer-events-none absolute top-1/2 left-1/2 w-96 h-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-100/40" />

          {/* ── Logo row ── */}
          <div className="relative z-10 flex items-center gap-4">
            <CowLogo size={60} />
            <div>
              <p className="text-2xl font-black text-green-800 leading-none tracking-tight">Gokula</p>
              <p className="text-2xl font-black text-green-600 leading-none tracking-tight">Fresh Dairy</p>
            </div>
            <div className="ml-auto hidden sm:flex items-center gap-1.5 text-green-700 text-sm font-semibold italic">
              <span className="text-green-500">•</span> Pure
              <span className="text-green-500 mx-0.5">•</span> Fresh
              <span className="text-green-500 mx-0.5">•</span> Healthy
            </div>
          </div>

          {/* ── Hero text + bottle illustration ── */}
          <div className="relative z-10 flex-1 flex items-center gap-6 mt-8">
            <div className="flex-1 space-y-4">
              <h1 className="text-4xl sm:text-5xl font-black leading-tight text-green-900">
                Fresh Milk<br/>
                <span className="text-green-600">Every Morning</span><br/>
                at Your Doorstep
              </h1>
              <p className="text-sm text-gray-600 leading-relaxed max-w-xs">
                {"Mysuru's trusted dairy – transparent 15-day billing, effortless subscriptions, and real-time delivery tracking."}
              </p>

              {/* Feature pills */}
              <div className="grid grid-cols-2 gap-2 pt-2">
                {[
                  { icon: Shield,      label: 'Premium Quality', sub: 'Milk at ₹56 / Litre' },
                  { icon: PauseCircle, label: 'Flexible Pause &', sub: 'Resume Anytime' },
                  { icon: BarChart3,   label: 'Live Delivery Tracking', sub: 'for Every Household' },
                  { icon: ShieldCheck, label: 'Secure Role-Based', sub: 'Access for All Users' },
                ].map(({ icon: Icon, label, sub }) => (
                  <div key={label} className="flex items-start gap-2 bg-white/60 backdrop-blur rounded-xl px-3 py-2.5 shadow-sm">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-green-100">
                      <Icon className="h-3.5 w-3.5 text-green-700" />
                    </span>
                    <div>
                      <p className="text-[11px] font-bold text-green-900 leading-tight">{label}</p>
                      <p className="text-[10px] text-gray-500 leading-tight">{sub}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Milk bottle illustration */}
            <div className="hidden sm:flex flex-col items-center gap-3 shrink-0">
              <MilkBottle />
              <div className="text-center">
                <p className="text-xs font-bold text-green-700">Fresh every day</p>
                <p className="text-[10px] text-gray-500">Farm to doorstep</p>
              </div>
            </div>
          </div>

          {/* ── Bottom tagline ── */}
          <div className="relative z-10 mt-6">
            <p className="text-xl font-black text-green-800 italic">
              Goodness<br/>in Every Drop
              <span className="text-green-500 not-italic"> ✦</span>
            </p>
          </div>
        </div>

        {/* ════════════════════════════════════════════════════════
            RIGHT — Auth panel
        ════════════════════════════════════════════════════════ */}
        <div className="lg:w-[50%] flex flex-col justify-center bg-white px-6 py-8 sm:px-10">

          {/* Error / Success */}
          {errorMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" /><span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" /><span>{successMsg}</span>
            </div>
          )}

          {/* ── HOME ── */}
          {view === 'home' && (
            <div className="space-y-4">
              <div className="text-center mb-2">
                <div className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-green-50 mb-3">
                  <User className="h-7 w-7 text-green-600" />
                </div>
                <h2 className="text-2xl font-black text-gray-800">Welcome Back</h2>
                <p className="text-sm text-gray-500 mt-1">Sign in to your role portal or register as a new household</p>
              </div>

              {/* Sign In */}
              <button
                type="button"
                onClick={() => goTo('signin')}
                className="group w-full flex items-center gap-4 rounded-2xl bg-green-700 hover:bg-green-800 px-5 py-4 text-white shadow-lg shadow-green-200 transition-all hover:-translate-y-0.5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
                  <Lock className="h-5 w-5" />
                </span>
                <div className="text-left flex-1">
                  <p className="font-black text-base">Sign In</p>
                  <p className="text-xs text-green-200">Customer · Delivery Staff · Admin</p>
                </div>
                <ArrowRight className="h-5 w-5 text-green-300 group-hover:translate-x-1 transition-transform" />
              </button>

              {/* Customer Sign Up */}
              <button
                type="button"
                onClick={() => goTo('customer_signup')}
                className="group w-full flex items-center gap-4 rounded-2xl bg-white hover:bg-green-50 border border-gray-200 hover:border-green-300 px-5 py-4 text-gray-800 shadow-sm transition-all hover:-translate-y-0.5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 group-hover:bg-green-100">
                  <UserCheck className="h-5 w-5 text-green-600" />
                </span>
                <div className="text-left flex-1">
                  <p className="font-black text-base text-gray-800">Customer Sign Up</p>
                  <p className="text-xs text-gray-500">Create a verified household milk subscription</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-300 group-hover:text-green-500 group-hover:translate-x-1 transition-all" />
              </button>

              {/* Delivery Staff Sign Up */}
              <button
                type="button"
                onClick={() => goTo('staff_signup')}
                className="group w-full flex items-center gap-4 rounded-2xl bg-white hover:bg-teal-50 border border-gray-200 hover:border-teal-300 px-5 py-4 text-gray-800 shadow-sm transition-all hover:-translate-y-0.5"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 group-hover:bg-teal-100">
                  <Truck className="h-5 w-5 text-teal-600" />
                </span>
                <div className="text-left flex-1">
                  <p className="font-black text-base text-gray-800">Delivery Staff Sign Up</p>
                  <p className="text-xs text-gray-500">Register as a delivery team member</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-300 group-hover:text-teal-500 group-hover:translate-x-1 transition-all" />
              </button>

              <div className="flex items-center gap-3 pt-1">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
                  <Shield className="h-3 w-3 text-green-500" /> Protected by Supabase RLS
                </span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>
            </div>
          )}

          {/* ── SIGN IN ── */}
          {view === 'signin' && (
            <div>
              <button
                type="button"
                onClick={() => goTo('home')}
                className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-green-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <h2 className="text-2xl font-black text-gray-800 mb-1">Sign In</h2>
              <p className="text-sm text-gray-500 mb-5">Select your verified role and enter your credentials</p>

              {/* Role tabs */}
              <div className="grid grid-cols-3 gap-2 mb-5">
                {[
                  { id: 'CUSTOMER', label: 'Customer', icon: UserCheck },
                  { id: 'DELIVERY_STAFF', label: 'Staff', icon: Truck },
                  { id: 'ADMIN', label: 'Admin', icon: ShieldCheck },
                ].map(({ id, label, icon: Icon }) => {
                  const on = signinRole === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setSigninRole(id);
                        resetMessages();
                      }}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 py-3 text-xs font-bold transition-all ${
                        on
                          ? 'border-green-600 bg-green-600 text-white shadow-md'
                          : 'border-gray-200 bg-white text-gray-500 hover:border-green-200 hover:bg-green-50'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSignIn} noValidate className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setLoginTouched((p) => ({ ...p, email: true }));
                        if (errorMsg) setErrorMsg('');
                      }}
                      onBlur={() => setLoginTouched((p) => ({ ...p, email: true }))}
                      placeholder="you@example.com"
                      className={`${baseInputClass} pl-11 ${inputBorderClass(
                        loginTouched.email,
                        loginValidation.errors.email
                      )}`}
                    />
                  </div>
                  <FieldFeedback
                    touched={loginTouched.email}
                    error={loginValidation.errors.email}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">
                    Password *
                  </label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-gray-400" />
                    <input
                      type={showPwd ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setLoginTouched((p) => ({ ...p, password: true }));
                        if (errorMsg) setErrorMsg('');
                      }}
                      onBlur={() => setLoginTouched((p) => ({ ...p, password: true }))}
                      placeholder="Enter your password"
                      className={`${baseInputClass} pl-11 pr-12 ${inputBorderClass(
                        loginTouched.password,
                        loginValidation.errors.password
                      )}`}
                    />
                    <button
                      type="button"
                      aria-label={showPwd ? 'Hide password' : 'Show password'}
                      onClick={() => setShowPwd((v) => !v)}
                      className="absolute right-4 top-3 text-gray-400 hover:text-gray-700 transition"
                    >
                      {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                  <FieldFeedback
                    touched={loginTouched.password}
                    error={loginValidation.errors.password}
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setForgotEmail(email);
                      goTo('forgot');
                    }}
                    className="text-xs font-semibold text-green-600 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg shadow-green-200 disabled:opacity-60 transition-all hover:-translate-y-0.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying credentials…
                    </>
                  ) : (
                    'Sign In →'
                  )}
                </button>
              </form>

              <p className="text-center text-xs text-gray-500 mt-5">
                New customer household?{' '}
                <button
                  type="button"
                  onClick={() => goTo('customer_signup')}
                  className="font-bold text-green-600 hover:underline"
                >
                  Create Customer Account
                </button>
              </p>
            </div>
          )}

          {/* ── CUSTOMER SIGNUP ── */}
          {view === 'customer_signup' && (
            <div className="overflow-y-auto max-h-[84vh] pr-1">
              <button
                type="button"
                onClick={() => goTo('home')}
                className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-green-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>

              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-green-100">
                    <UserCheck className="h-5 w-5 text-green-700" />
                  </span>
                  <div>
                    <h2 className="text-xl font-black text-gray-800">Customer Sign Up</h2>
                    <p className="text-xs text-gray-500">Customer-only public registration</p>
                  </div>
                </div>
                <span className="rounded-full bg-green-50 border border-green-200 px-3 py-1 text-xs font-bold text-green-800 shrink-0">
                  ₹{DEFAULT_MILK_PRICE} / litre
                </span>
              </div>

              <form onSubmit={handleCustomerSignup} noValidate className="space-y-3">
                {/* Name & Phone */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={form.fullName}
                        onChange={(e) => setF('fullName', e.target.value)}
                        onBlur={() => markBlur('fullName')}
                        placeholder="e.g. Rajesh Sharma"
                        className={`${baseInputClass} pl-10 ${inputBorderClass(
                          signupTouched.fullName,
                          fieldValidators.fullName()
                        )}`}
                      />
                    </div>
                    <FieldFeedback
                      touched={signupTouched.fullName}
                      error={fieldValidators.fullName()}
                      validText="Valid full name"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Phone Number (10 digits) *
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={form.phone}
                        onChange={(e) => setF('phone', e.target.value)}
                        onBlur={() => markBlur('phone')}
                        placeholder="9845012345"
                        className={`${baseInputClass} pl-10 ${inputBorderClass(
                          signupTouched.phone,
                          fieldValidators.phone()
                        )}`}
                      />
                    </div>
                    <FieldFeedback
                      touched={signupTouched.phone}
                      error={fieldValidators.phone()}
                      validText="Valid Indian mobile number"
                    />
                  </div>
                </div>

                {/* Email */}
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setF('email', e.target.value)}
                      onBlur={() => markBlur('email')}
                      placeholder="you@example.com"
                      className={`${baseInputClass} pl-10 ${inputBorderClass(
                        signupTouched.email,
                        fieldValidators.email()
                      )}`}
                    />
                  </div>
                  <FieldFeedback
                    touched={signupTouched.email}
                    error={fieldValidators.email()}
                    validText="Valid email format"
                  />
                </div>

                {/* Structured Address: House/Flat No + Street/Area */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      House / Flat Number *
                    </label>
                    <div className="relative">
                      <Home className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        required
                        value={form.houseNumber}
                        onChange={(e) => setF('houseNumber', e.target.value)}
                        onBlur={() => markBlur('houseNumber')}
                        placeholder="e.g. #42, Flat 3B"
                        className={`${baseInputClass} pl-10 ${inputBorderClass(
                          signupTouched.houseNumber,
                          fieldValidators.houseNumber()
                        )}`}
                      />
                    </div>
                    <FieldFeedback
                      touched={signupTouched.houseNumber}
                      error={fieldValidators.houseNumber()}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Street / Area *
                    </label>
                    <div className="relative">
                      <MapPin className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        required
                        value={form.streetArea}
                        onChange={(e) => setF('streetArea', e.target.value)}
                        onBlur={() => markBlur('streetArea')}
                        placeholder="e.g. 2nd Cross, Gokulam"
                        className={`${baseInputClass} pl-10 ${inputBorderClass(
                          signupTouched.streetArea,
                          fieldValidators.streetArea()
                        )}`}
                      />
                    </div>
                    <FieldFeedback
                      touched={signupTouched.streetArea}
                      error={fieldValidators.streetArea()}
                    />
                  </div>
                </div>

                {/* City, PIN Code, Route Area */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      City *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.city}
                      onChange={(e) => setF('city', e.target.value)}
                      onBlur={() => markBlur('city')}
                      placeholder="Mysuru"
                      className={`${baseInputClass} ${inputBorderClass(
                        signupTouched.city,
                        fieldValidators.city()
                      )}`}
                    />
                    <FieldFeedback
                      touched={signupTouched.city}
                      error={fieldValidators.city()}
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      PIN Code *
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      value={form.pinCode}
                      onChange={(e) => setF('pinCode', e.target.value)}
                      onBlur={() => markBlur('pinCode')}
                      placeholder="570002"
                      className={`${baseInputClass} ${inputBorderClass(
                        signupTouched.pinCode,
                        fieldValidators.pinCode()
                      )}`}
                    />
                    <FieldFeedback
                      touched={signupTouched.pinCode}
                      error={fieldValidators.pinCode()}
                    />
                  </div>

                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Route Area
                    </label>
                    <select
                      value={form.routeName}
                      onChange={(e) => setF('routeName', e.target.value)}
                      className={`${baseInputClass} border-gray-200 focus:border-green-500 focus:ring-green-100`}
                    >
                      {[
                        'Gokulam North',
                        'VV Mohalla',
                        'Jayalakshmipuram',
                        'Yadavagiri',
                        'Vijayanagar',
                      ].map((r) => (
                        <option key={r}>{r}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Daily Milk Quantity + ₹56/L Price Info */}
                <div className="rounded-2xl border border-green-100 bg-green-50/50 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-bold text-green-900 uppercase tracking-wide">
                      Daily Milk Quantity (Litres) *
                    </label>
                    <span className="text-[11px] font-semibold text-green-700">
                      ₹{DEFAULT_MILK_PRICE} per litre
                      {validQtyEstimate !== null && ` · ~₹${validQtyEstimate}/15 days`}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      required
                      value={form.dailyQuantity}
                      onChange={(e) => setF('dailyQuantity', e.target.value)}
                      onBlur={() => markBlur('dailyQuantity')}
                      className={`w-28 rounded-xl border bg-white px-3 py-2 text-sm font-bold text-gray-800 outline-none focus:ring-2 ${inputBorderClass(
                        signupTouched.dailyQuantity,
                        fieldValidators.dailyQuantity()
                      )}`}
                    />
                    <div className="flex flex-wrap gap-1.5">
                      {['0.5', '1', '1.5', '2'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => setF('dailyQuantity', preset)}
                          className={`rounded-xl px-2.5 py-1.5 text-xs font-bold border transition ${
                            String(form.dailyQuantity) === preset
                              ? 'border-green-600 bg-green-600 text-white'
                              : 'border-green-200 bg-white text-green-800 hover:bg-green-100'
                          }`}
                        >
                          {preset} L
                        </button>
                      ))}
                    </div>
                  </div>
                  <FieldFeedback
                    touched={signupTouched.dailyQuantity}
                    error={fieldValidators.dailyQuantity()}
                  />
                </div>

                {/* Password & Confirm Password */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showFormPwd ? 'text' : 'password'}
                        required
                        value={form.password}
                        onChange={(e) => setF('password', e.target.value)}
                        onBlur={() => markBlur('password')}
                        placeholder="Min 8 strong chars"
                        className={`${baseInputClass} pr-10 ${inputBorderClass(
                          signupTouched.password,
                          fieldValidators.password()
                        )}`}
                      />
                      <button
                        type="button"
                        aria-label={showFormPwd ? 'Hide password' : 'Show password'}
                        onClick={() => setShowFormPwd((v) => !v)}
                        className="absolute right-3.5 top-3 text-gray-400 hover:text-gray-700"
                      >
                        {showFormPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <FieldFeedback
                      touched={signupTouched.password}
                      error={fieldValidators.password()}
                      validText="Strong password"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Confirm Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPwd ? 'text' : 'password'}
                        required
                        value={form.confirmPassword}
                        onChange={(e) => setF('confirmPassword', e.target.value)}
                        onBlur={() => markBlur('confirmPassword')}
                        placeholder="Re-enter password"
                        className={`${baseInputClass} pr-10 ${inputBorderClass(
                          signupTouched.confirmPassword,
                          fieldValidators.confirmPassword()
                        )}`}
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                        onClick={() => setShowConfirmPwd((v) => !v)}
                        className="absolute right-3.5 top-3 text-gray-400 hover:text-gray-700"
                      >
                        {showConfirmPwd ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <FieldFeedback
                      touched={signupTouched.confirmPassword}
                      error={fieldValidators.confirmPassword()}
                      validText="Passwords match"
                    />
                  </div>
                </div>

                {/* Live Password Strength Meter & Checklist */}
                {(form.password || signupTouched.password) && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-600">Password Strength</span>
                      <span
                        className={
                          pwdAnalysis.isValid
                            ? 'text-green-700'
                            : pwdAnalysis.score >= 3
                            ? 'text-amber-700'
                            : 'text-red-600'
                        }
                      >
                        {pwdAnalysis.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 rounded-full transition-colors ${
                            pwdAnalysis.score >= lvl
                              ? strengthColors[pwdAnalysis.score]
                              : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-1 text-[10px]">
                      {[
                        ['length', '8+ characters'],
                        ['upper', '1 uppercase (A-Z)'],
                        ['lower', '1 lowercase (a-z)'],
                        ['number', '1 number (0-9)'],
                        ['special', '1 special char (!@#)'],
                      ].map(([key, label]) => {
                        const ok = pwdAnalysis.checks[key];
                        return (
                          <span
                            key={key}
                            className={`flex items-center gap-1 font-medium ${
                              ok ? 'text-green-700' : 'text-slate-500'
                            }`}
                          >
                            <Check className={`h-3 w-3 ${ok ? 'text-green-600' : 'text-slate-300'}`} />
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Terms & Conditions */}
                <div>
                  <label className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.acceptedTerms}
                      onChange={(e) => setF('acceptedTerms', e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-green-600 focus:ring-green-500"
                    />
                    <span className="text-xs text-slate-700 leading-snug">
                      I agree to the{' '}
                      <button
                        type="button"
                        onClick={() => setShowTermsModal(true)}
                        className="font-bold text-green-700 underline hover:text-green-800 inline-flex items-center gap-0.5"
                      >
                        <FileText className="h-3 w-3" />
                        Terms and Conditions
                      </button>{' '}
                      for Gokula Fresh Dairy daily delivery and 15-day billing.
                    </span>
                  </label>
                  <FieldFeedback
                    touched={signupTouched.acceptedTerms}
                    error={fieldValidators.acceptedTerms()}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg shadow-green-200 disabled:opacity-60 transition-all hover:-translate-y-0.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Validating &amp; Creating Account…
                    </>
                  ) : (
                    'Create Customer Account →'
                  )}
                </button>

                <p className="text-center text-xs text-gray-500">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => goTo('signin')}
                    className="font-bold text-green-600 hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </form>
            </div>
          )}

          {/* ── STAFF SIGNUP ── */}
          {view === 'staff_signup' && (
            <div className="overflow-y-auto max-h-[84vh] pr-1">
              <button
                type="button"
                onClick={() => goTo('home')}
                className="mb-3 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-teal-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>

              <div className="flex items-center gap-3 mb-4">
                <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-teal-100">
                  <Truck className="h-5 w-5 text-teal-700" />
                </span>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Delivery Staff Sign Up</h2>
                  <p className="text-xs text-gray-500">Register as a morning delivery team member</p>
                </div>
              </div>

              <div className="mb-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-800">
                <strong>Note:</strong> Admin will assign your delivery route households after account creation.
              </div>

              <form onSubmit={handleStaffSignup} noValidate className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Full Name *
                    </label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                      <input
                        type="text"
                        required
                        maxLength={60}
                        value={form.fullName}
                        onChange={(e) => setF('fullName', e.target.value)}
                        onBlur={() => markBlur('fullName')}
                        placeholder="e.g. Karthik Rao"
                        className={`${baseInputClass} pl-10 ${inputBorderClass(
                          signupTouched.fullName,
                          fieldValidators.fullName()
                        )}`}
                      />
                    </div>
                    <FieldFeedback
                      touched={signupTouched.fullName}
                      error={fieldValidators.fullName()}
                      validText="Valid full name"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Phone Number (10 digits) *
                    </label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                      <input
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        required
                        value={form.phone}
                        onChange={(e) => setF('phone', e.target.value)}
                        onBlur={() => markBlur('phone')}
                        placeholder="9900012345"
                        className={`${baseInputClass} pl-10 ${inputBorderClass(
                          signupTouched.phone,
                          fieldValidators.phone()
                        )}`}
                      />
                    </div>
                    <FieldFeedback
                      touched={signupTouched.phone}
                      error={fieldValidators.phone()}
                      validText="Valid Indian mobile number"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                    Email Address *
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setF('email', e.target.value)}
                      onBlur={() => markBlur('email')}
                      placeholder="staff@example.com"
                      className={`${baseInputClass} pl-10 ${inputBorderClass(
                        signupTouched.email,
                        fieldValidators.email()
                      )}`}
                    />
                  </div>
                  <FieldFeedback
                    touched={signupTouched.email}
                    error={fieldValidators.email()}
                    validText="Valid email format"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                    Route Area
                  </label>
                  <select
                    value={form.routeName}
                    onChange={(e) => setF('routeName', e.target.value)}
                    className={`${baseInputClass} border-gray-200 focus:border-teal-500 focus:ring-teal-100`}
                  >
                    {[
                      'Gokulam North',
                      'VV Mohalla',
                      'Jayalakshmipuram',
                      'Yadavagiri',
                      'Vijayanagar',
                      'Gokulam & Yadavagiri',
                      'VV Mohalla & Jayalakshmipuram',
                    ].map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showFormPwd ? 'text' : 'password'}
                        required
                        value={form.password}
                        onChange={(e) => setF('password', e.target.value)}
                        onBlur={() => markBlur('password')}
                        placeholder="Min 8 strong chars"
                        className={`${baseInputClass} pr-10 ${inputBorderClass(
                          signupTouched.password,
                          fieldValidators.password()
                        )}`}
                      />
                      <button
                        type="button"
                        aria-label={showFormPwd ? 'Hide password' : 'Show password'}
                        onClick={() => setShowFormPwd((v) => !v)}
                        className="absolute right-3.5 top-3 text-gray-400 hover:text-gray-700"
                      >
                        {showFormPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    <FieldFeedback
                      touched={signupTouched.password}
                      error={fieldValidators.password()}
                      validText="Strong password"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wide">
                      Confirm Password *
                    </label>
                    <div className="relative">
                      <input
                        type={showConfirmPwd ? 'text' : 'password'}
                        required
                        value={form.confirmPassword}
                        onChange={(e) => setF('confirmPassword', e.target.value)}
                        onBlur={() => markBlur('confirmPassword')}
                        placeholder="Re-enter password"
                        className={`${baseInputClass} pr-10 ${inputBorderClass(
                          signupTouched.confirmPassword,
                          fieldValidators.confirmPassword()
                        )}`}
                      />
                      <button
                        type="button"
                        aria-label={showConfirmPwd ? 'Hide confirm password' : 'Show confirm password'}
                        onClick={() => setShowConfirmPwd((v) => !v)}
                        className="absolute right-3.5 top-3 text-gray-400 hover:text-gray-700"
                      >
                        {showConfirmPwd ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    <FieldFeedback
                      touched={signupTouched.confirmPassword}
                      error={fieldValidators.confirmPassword()}
                      validText="Passwords match"
                    />
                  </div>
                </div>

                {(form.password || signupTouched.password) && (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-slate-600">Password Strength</span>
                      <span
                        className={
                          pwdAnalysis.isValid
                            ? 'text-green-700'
                            : pwdAnalysis.score >= 3
                            ? 'text-amber-700'
                            : 'text-red-600'
                        }
                      >
                        {pwdAnalysis.label}
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[1, 2, 3, 4, 5].map((lvl) => (
                        <div
                          key={lvl}
                          className={`h-1.5 rounded-full transition-colors ${
                            pwdAnalysis.score >= lvl
                              ? strengthColors[pwdAnalysis.score]
                              : 'bg-slate-200'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-2 gap-y-1 text-[10px]">
                      {[
                        ['length', '8+ characters'],
                        ['upper', '1 uppercase (A-Z)'],
                        ['lower', '1 lowercase (a-z)'],
                        ['number', '1 number (0-9)'],
                        ['special', '1 special char (!@#)'],
                      ].map(([key, label]) => {
                        const ok = pwdAnalysis.checks[key];
                        return (
                          <span
                            key={key}
                            className={`flex items-center gap-1 font-medium ${
                              ok ? 'text-green-700' : 'text-slate-500'
                            }`}
                          >
                            <Check className={`h-3 w-3 ${ok ? 'text-green-600' : 'text-slate-300'}`} />
                            {label}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-teal-600 hover:bg-teal-700 py-3.5 text-sm font-black text-white shadow-lg shadow-teal-200 disabled:opacity-60 transition-all hover:-translate-y-0.5"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating Staff Account…
                    </>
                  ) : (
                    'Create Staff Account →'
                  )}
                </button>

                <p className="text-center text-xs text-gray-500">
                  Already registered?{' '}
                  <button
                    type="button"
                    onClick={() => goTo('signin')}
                    className="font-bold text-teal-600 hover:underline"
                  >
                    Sign In
                  </button>
                </p>
              </form>
            </div>
          )}

          {/* ── FORGOT PASSWORD ── */}
          {view === 'forgot' && (
            <div>
              <button
                type="button"
                onClick={() => goTo('signin')}
                className="mb-5 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-green-700 transition"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </button>
              <div className="flex items-center gap-3 mb-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100">
                  <Lock className="h-5 w-5 text-amber-600" />
                </span>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Reset Password</h2>
                  <p className="text-xs text-gray-500">We will send a reset link to your email</p>
                </div>
              </div>
              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-3 h-4 w-4 text-gray-400" />
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="you@example.com"
                      className={`${baseInputClass} border-gray-200 pl-11 focus:border-green-500 focus:ring-green-100`}
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg disabled:opacity-60 transition-all"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Sending…
                    </>
                  ) : (
                    'Send Reset Link →'
                  )}
                </button>
              </form>
            </div>
          )}

          {/* ── SUCCESS ── */}
          {view === 'success' && successScreen && (
            <div className="text-center space-y-5">
              <div className="flex flex-col items-center gap-3">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100 ring-8 ring-green-50">
                  <CheckCircle2 className="h-10 w-10 text-green-600" />
                </div>
                <h2 className="text-2xl font-black text-gray-800">{successScreen.title}</h2>
                <p className="text-sm text-gray-500 leading-relaxed max-w-xs">{successScreen.body}</p>
              </div>
              <div className="rounded-2xl bg-green-50 border border-green-200 p-4 text-left space-y-2">
                <p className="text-xs font-black text-green-800 uppercase tracking-wide">Next Steps</p>
                {[
                  'Click Go to Sign In below',
                  `Select the ${successScreen.role === 'CUSTOMER' ? 'Customer' : 'Staff'} tab`,
                  'Enter your email and password',
                  `Access your ${successScreen.role === 'CUSTOMER' ? 'Customer' : 'Delivery Staff'} Dashboard`,
                ].map((s, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-sm text-green-700">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-600 text-white text-xs font-black">
                      {i + 1}
                    </span>
                    {s}
                  </div>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  setSigninRole(successScreen.role);
                  setEmail('');
                  setPassword('');
                  setLoginTouched({ email: false, password: false });
                  goTo('signin');
                }}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg shadow-green-200 transition-all hover:-translate-y-0.5"
              >
                Go to Sign In →
              </button>
            </div>
          )}

          {/* Footer */}
          <p className="text-center text-[11px] text-gray-400 mt-6">
            © 2026 Gokula Fresh Dairy · Powered by{' '}
            <span className="text-green-600 font-semibold">Supabase</span> · Secure RLS
          </p>
        </div>
      </div>

      {/* ── TERMS & CONDITIONS MODAL ── */}
      {showTermsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="terms-modal-title"
        >
          <div className="w-full max-w-lg rounded-3xl border border-green-100 bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-green-700" />
                <h3 id="terms-modal-title" className="text-lg font-black text-slate-900">
                  Terms &amp; Conditions
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                aria-label="Close terms modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs text-slate-600 leading-relaxed max-h-72 overflow-y-auto pr-1">
              <p>
                <strong>1. Daily Subscription &amp; Pricing:</strong> Fresh Farm Milk is supplied at the standard rate of <strong>₹{DEFAULT_MILK_PRICE} per litre</strong> (or current approved dairy rate) to your registered Mysuru delivery address.
              </p>
              <p>
                <strong>2. Pause &amp; Resume Policy:</strong> Households can pause deliveries for travel or absence by choosing start and end dates in the Customer Portal. Paused days and missed deliveries are never billed.
              </p>
              <p>
                <strong>3. 15-Day Billing Cycle:</strong> Bills are generated strictly per completed 15-day period (Days 1–15 and Days 16–month end) based on verified delivered litres, and finalized only after Admin approval.
              </p>
              <p>
                <strong>4. Account &amp; Data Privacy:</strong> Customer signup creates a <strong>Customer</strong> account linked to one household profile, while Admin accounts cannot be created via public signup. All records are protected by PostgreSQL Row Level Security.
              </p>
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowTermsModal(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setF('acceptedTerms', true);
                  setShowTermsModal(false);
                }}
                className="rounded-xl bg-green-700 px-4 py-2 text-xs font-bold text-white hover:bg-green-800"
              >
                Accept &amp; Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
