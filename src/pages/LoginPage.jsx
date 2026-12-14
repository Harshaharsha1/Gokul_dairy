import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Lock, User, Phone, MapPin, AlertCircle, CheckCircle2,
  Loader2, Eye, EyeOff, Truck, ShieldCheck, UserCheck, ArrowLeft,
  Shield, PauseCircle, BarChart3, ArrowRight,
} from 'lucide-react';
import { useAuth, getHomePathForRole } from '../context/AuthContext';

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

export default function LoginPage() {
  const navigate = useNavigate();
  const { session, role, signIn, resetPassword, signUpCustomer, signUpStaff } = useAuth();

  const [view, setView]           = useState('home');
  const [signinRole, setSigninRole] = useState('CUSTOMER');
  const [email, setEmail]         = useState('');
  const [password, setPassword]   = useState('');
  const [showPwd, setShowPwd]     = useState(false);
  const [form, setForm]           = useState({
    fullName: '', phone: '', email: '', address: '',
    routeName: 'Gokulam North', dailyQuantity: 1,
    password: '', confirmPassword: '',
  });
  const [showFormPwd, setShowFormPwd] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [submitting, setSubmitting]   = useState(false);
  const [errorMsg, setErrorMsg]       = useState('');
  const [successMsg, setSuccessMsg]   = useState('');
  const [successScreen, setSuccessScreen] = useState(null);

  useEffect(() => {
    if (session && role && !['customer_signup','staff_signup','success'].includes(view))
      navigate(getHomePathForRole(role), { replace: true });
  }, [session, role, navigate, view]);

  const reset = () => { setErrorMsg(''); setSuccessMsg(''); };
  const goTo  = v  => { reset(); setView(v); };
  const setF  = (k, v) => setForm(f => ({ ...f, [k]: v }));

  async function handleSignIn(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try { const p = await signIn(email, password, signinRole); navigate(getHomePathForRole(p.role), { replace: true }); }
    catch (err) { setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleCustomerSignup(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try {
      const res = await signUpCustomer(form);
      setSuccessScreen({
        title: res?.needsEmailVerification ? 'Verify Your Email!' : 'Account Created!',
        body: res?.message || `Welcome ${form.fullName}! Your account for ${form.email} is ready.`,
        role: 'CUSTOMER',
      });
      setForm({ fullName:'', phone:'', email:'', address:'', routeName:'Gokulam North', dailyQuantity:1, password:'', confirmPassword:'' });
      goTo('success');
    } catch (err) { setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleStaffSignup(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try {
      const res = await signUpStaff(form);
      setSuccessScreen({
        title: res?.needsEmailVerification ? 'Verify Your Email!' : 'Staff Account Created!',
        body: res?.message || `Welcome ${form.fullName}! Your staff account for ${form.email} is ready.`,
        role: 'DELIVERY_STAFF',
      });
      setForm({ fullName:'', phone:'', email:'', address:'', routeName:'Gokulam North', dailyQuantity:1, password:'', confirmPassword:'' });
      goTo('success');
    } catch (err) { setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleForgot(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try { await resetPassword(forgotEmail); setSuccessMsg(`Reset link sent to ${forgotEmail}. Check your inbox.`); }
    catch (err) { setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }

  const iField = `w-full rounded-2xl border border-gray-200 bg-white px-4 py-3 text-sm text-gray-800 placeholder-gray-400 outline-none transition focus:border-green-500 focus:ring-2 focus:ring-green-100`;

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
      <div className="relative w-full max-w-6xl min-h-[600px] rounded-[2.5rem] overflow-hidden shadow-2xl shadow-green-200/50 flex flex-col lg:flex-row bg-white">

        {/* ════════════════════════════════════════════════════════
            LEFT — Branding panel
        ════════════════════════════════════════════════════════ */}
        <div className="relative lg:w-[55%] bg-gradient-to-br from-green-50 via-emerald-50 to-green-100 flex flex-col px-8 py-10 sm:px-12 overflow-hidden">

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
                {"Mysuru's trusted dairy – transparent billing, effortless subscriptions, and real-time delivery tracking."}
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
        <div className="lg:w-[45%] flex flex-col justify-center bg-white px-8 py-10 sm:px-12">

          {/* Error / Success */}
          {errorMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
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
                <h2 className="text-2xl font-black text-gray-800">Welcome Back 👋</h2>
                <p className="text-sm text-gray-500 mt-1">How would you like to continue?</p>
              </div>

              {/* Sign In */}
              <button onClick={() => goTo('signin')}
                className="group w-full flex items-center gap-4 rounded-2xl bg-green-700 hover:bg-green-800 px-5 py-4 text-white shadow-lg shadow-green-200 transition-all hover:-translate-y-0.5">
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
              <button onClick={() => goTo('customer_signup')}
                className="group w-full flex items-center gap-4 rounded-2xl bg-white hover:bg-green-50 border border-gray-200 hover:border-green-300 px-5 py-4 text-gray-800 shadow-sm transition-all hover:-translate-y-0.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-green-50 group-hover:bg-green-100">
                  <UserCheck className="h-5 w-5 text-green-600" />
                </span>
                <div className="text-left flex-1">
                  <p className="font-black text-base text-gray-800">Customer Sign Up</p>
                  <p className="text-xs text-gray-500">Start your daily milk subscription</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-300 group-hover:text-green-500 group-hover:translate-x-1 transition-all" />
              </button>

              {/* Staff Sign Up */}
              <button onClick={() => goTo('staff_signup')}
                className="group w-full flex items-center gap-4 rounded-2xl bg-white hover:bg-teal-50 border border-gray-200 hover:border-teal-300 px-5 py-4 text-gray-800 shadow-sm transition-all hover:-translate-y-0.5">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 group-hover:bg-teal-100">
                  <Truck className="h-5 w-5 text-teal-600" />
                </span>
                <div className="text-left flex-1">
                  <p className="font-black text-base text-gray-800">Delivery Staff Sign Up</p>
                  <p className="text-xs text-gray-500">Register as a delivery team member</p>
                </div>
                <ArrowRight className="h-5 w-5 text-gray-300 group-hover:text-teal-500 group-hover:translate-x-1 transition-all" />
              </button>

              <div className="flex items-center gap-3 pt-2">
                <div className="flex-1 h-px bg-gray-100" />
                <span className="flex items-center gap-1.5 text-xs text-gray-400 font-medium">
                  <Shield className="h-3 w-3 text-green-500" /> Safe &amp; Secure Access
                </span>
                <div className="flex-1 h-px bg-gray-100" />
              </div>
            </div>
          )}

          {/* ── SIGN IN ── */}
          {view === 'signin' && (
            <div>
              <button onClick={() => goTo('home')} className="mb-5 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-green-700 transition">
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <h2 className="text-2xl font-black text-gray-800 mb-1">Sign In</h2>
              <p className="text-sm text-gray-500 mb-6">Select your role and enter your credentials</p>

              {/* Role tabs */}
              <div className="grid grid-cols-3 gap-2 mb-6">
                {[
                  { id:'CUSTOMER',       label:'Customer', icon: UserCheck   },
                  { id:'DELIVERY_STAFF', label:'Staff',    icon: Truck       },
                  { id:'ADMIN',          label:'Admin',    icon: ShieldCheck },
                ].map(({ id, label, icon: Icon }) => {
                  const on = signinRole === id;
                  return (
                    <button key={id} type="button" onClick={() => { setSigninRole(id); reset(); }}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 py-3 text-xs font-bold transition-all ${
                        on ? 'border-green-600 bg-green-600 text-white shadow-md' : 'border-gray-200 bg-white text-gray-500 hover:border-green-200 hover:bg-green-50'
                      }`}>
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSignIn} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Email Address</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-gray-400" />
                    <input type="email" required value={email} onChange={e=>setEmail(e.target.value)}
                      placeholder="you@example.com" className={`${iField} pl-11`} />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Password</label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-gray-400" />
                    <input type={showPwd?'text':'password'} required value={password} onChange={e=>setPassword(e.target.value)}
                      placeholder="Enter your password" className={`${iField} pl-11 pr-12`} />
                    <button type="button" onClick={()=>setShowPwd(v=>!v)}
                      className="absolute right-4 top-3.5 text-gray-400 hover:text-gray-700 transition">
                      {showPwd?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end">
                  <button type="button" onClick={()=>{setForgotEmail(email);goTo('forgot');}}
                    className="text-xs font-semibold text-green-600 hover:underline">Forgot password?</button>
                </div>
                <button type="submit" disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg shadow-green-200 disabled:opacity-60 transition-all hover:-translate-y-0.5">
                  {submitting?<><Loader2 className="h-4 w-4 animate-spin"/>Signing in…</>:'Sign In →'}
                </button>
              </form>
              <p className="text-center text-xs text-gray-500 mt-5">
                New here?{' '}<button onClick={()=>goTo('home')} className="font-bold text-green-600 hover:underline">Create an account</button>
              </p>
            </div>
          )}

          {/* ── CUSTOMER SIGNUP ── */}
          {view === 'customer_signup' && (
            <div className="overflow-y-auto max-h-[80vh] pr-1">
              <button onClick={()=>goTo('home')} className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-green-700 transition">
                <ArrowLeft className="h-3.5 w-3.5"/>Back
              </button>
              <div className="flex items-center gap-3 mb-5">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-green-100">
                  <UserCheck className="h-5 w-5 text-green-700"/>
                </span>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Customer Sign Up</h2>
                  <p className="text-xs text-gray-500">Daily fresh milk subscription</p>
                </div>
              </div>
              <form onSubmit={handleCustomerSignup} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Full Name *</label>
                    <div className="relative"><User className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                      <input type="text" required value={form.fullName} onChange={e=>setF('fullName',e.target.value)} placeholder="Your name" className={`${iField} pl-10`}/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Phone *</label>
                    <div className="relative"><Phone className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                      <input type="text" required value={form.phone} onChange={e=>setF('phone',e.target.value)} placeholder="+91 98450 00000" className={`${iField} pl-10`}/>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Email *</label>
                  <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                    <input type="email" required value={form.email} onChange={e=>setF('email',e.target.value)} placeholder="you@example.com" className={`${iField} pl-10`}/>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Delivery Address *</label>
                  <div className="relative"><MapPin className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                    <input type="text" required value={form.address} onChange={e=>setF('address',e.target.value)} placeholder="House #, Street, Area" className={`${iField} pl-10`}/>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Litres/Day *</label>
                    <input type="number" step="0.5" min="0.5" required value={form.dailyQuantity} onChange={e=>setF('dailyQuantity',e.target.value)} className={`${iField} px-4`}/>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Route Area</label>
                    <select value={form.routeName} onChange={e=>setF('routeName',e.target.value)} className={`${iField} px-4`}>
                      {['Gokulam North','VV Mohalla','Jayalakshmipuram','Yadavagiri','Vijayanagar'].map(r=><option key={r}>{r}</option>)}
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Password *</label>
                    <div className="relative">
                      <input type={showFormPwd?'text':'password'} required minLength={6} value={form.password} onChange={e=>setF('password',e.target.value)} placeholder="Min 6 chars" className={`${iField} pr-10`}/>
                      <button type="button" onClick={()=>setShowFormPwd(v=>!v)} className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-700">
                        {showFormPwd?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Confirm *</label>
                    <input type={showFormPwd?'text':'password'} required minLength={6} value={form.confirmPassword} onChange={e=>setF('confirmPassword',e.target.value)} placeholder="Repeat" className={`${iField} px-4`}/>
                  </div>
                </div>
                <button type="submit" disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg shadow-green-200 disabled:opacity-60 transition-all hover:-translate-y-0.5">
                  {submitting?<><Loader2 className="h-4 w-4 animate-spin"/>Creating…</>:'Create Customer Account →'}
                </button>
                <p className="text-center text-xs text-gray-500">Already registered?{' '}
                  <button type="button" onClick={()=>goTo('signin')} className="font-bold text-green-600 hover:underline">Sign In</button>
                </p>
              </form>
            </div>
          )}

          {/* ── STAFF SIGNUP ── */}
          {view === 'staff_signup' && (
            <div className="overflow-y-auto max-h-[80vh] pr-1">
              <button onClick={()=>goTo('home')} className="mb-4 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-teal-700 transition">
                <ArrowLeft className="h-3.5 w-3.5"/>Back
              </button>
              <div className="flex items-center gap-3 mb-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-100">
                  <Truck className="h-5 w-5 text-teal-700"/>
                </span>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Staff Sign Up</h2>
                  <p className="text-xs text-gray-500">Register as a delivery team member</p>
                </div>
              </div>
              <div className="mb-4 rounded-xl border border-teal-200 bg-teal-50 px-4 py-2.5 text-xs text-teal-800">
                <strong>Note:</strong> Admin will assign your customers after account creation.
              </div>
              <form onSubmit={handleStaffSignup} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Full Name *</label>
                    <div className="relative"><User className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                      <input type="text" required value={form.fullName} onChange={e=>setF('fullName',e.target.value)} placeholder="Your name" className={`${iField} pl-10`}/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Phone *</label>
                    <div className="relative"><Phone className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                      <input type="text" required value={form.phone} onChange={e=>setF('phone',e.target.value)} placeholder="+91 99000 00000" className={`${iField} pl-10`}/>
                    </div>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Email *</label>
                  <div className="relative"><Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-gray-400"/>
                    <input type="email" required value={form.email} onChange={e=>setF('email',e.target.value)} placeholder="you@example.com" className={`${iField} pl-10`}/>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Route Area</label>
                  <select value={form.routeName} onChange={e=>setF('routeName',e.target.value)} className={`${iField} px-4`}>
                    {['Gokulam North','VV Mohalla','Jayalakshmipuram','Yadavagiri','Vijayanagar','Gokulam & Yadavagiri','VV Mohalla & Jayalakshmipuram'].map(r=><option key={r}>{r}</option>)}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Password *</label>
                    <div className="relative">
                      <input type={showFormPwd?'text':'password'} required minLength={6} value={form.password} onChange={e=>setF('password',e.target.value)} placeholder="Min 6 chars" className={`${iField} pr-10`}/>
                      <button type="button" onClick={()=>setShowFormPwd(v=>!v)} className="absolute right-3.5 top-3.5 text-gray-400 hover:text-gray-700">
                        {showFormPwd?<EyeOff className="h-4 w-4"/>:<Eye className="h-4 w-4"/>}
                      </button>
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1 uppercase tracking-wide">Confirm *</label>
                    <input type={showFormPwd?'text':'password'} required minLength={6} value={form.confirmPassword} onChange={e=>setF('confirmPassword',e.target.value)} placeholder="Repeat" className={`${iField} px-4`}/>
                  </div>
                </div>
                <button type="submit" disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-teal-600 hover:bg-teal-700 py-3.5 text-sm font-black text-white shadow-lg shadow-teal-200 disabled:opacity-60 transition-all hover:-translate-y-0.5">
                  {submitting?<><Loader2 className="h-4 w-4 animate-spin"/>Creating…</>:'Create Staff Account →'}
                </button>
                <p className="text-center text-xs text-gray-500">Already registered?{' '}
                  <button type="button" onClick={()=>goTo('signin')} className="font-bold text-teal-600 hover:underline">Sign In</button>
                </p>
              </form>
            </div>
          )}

          {/* ── FORGOT PASSWORD ── */}
          {view === 'forgot' && (
            <div>
              <button onClick={()=>goTo('signin')} className="mb-5 flex items-center gap-1.5 text-xs font-semibold text-gray-400 hover:text-green-700 transition">
                <ArrowLeft className="h-3.5 w-3.5"/>Back to Sign In
              </button>
              <div className="flex items-center gap-3 mb-6">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100">
                  <Lock className="h-5 w-5 text-amber-600"/>
                </span>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Reset Password</h2>
                  <p className="text-xs text-gray-500">We will send a reset link to your email</p>
                </div>
              </div>
              <form onSubmit={handleForgot} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wide">Email Address</label>
                  <div className="relative"><Mail className="pointer-events-none absolute left-4 top-3.5 h-4 w-4 text-gray-400"/>
                    <input type="email" required value={forgotEmail} onChange={e=>setForgotEmail(e.target.value)} placeholder="you@example.com" className={`${iField} pl-11`}/>
                  </div>
                </div>
                <button type="submit" disabled={submitting}
                  className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg disabled:opacity-60 transition-all">
                  {submitting?<><Loader2 className="h-4 w-4 animate-spin"/>Sending…</>:'Send Reset Link →'}
                </button>
              </form>
            </div>
          )}

          {/* ── SUCCESS ── */}
          {view === 'success' && successScreen && (
            <div className="text-center space-y-5">
              <div className="flex flex-col items-center gap-3">
                <div className="flex h-20 w-20 items-center justify-center rounded-full bg-green-100 ring-8 ring-green-50">
                  <CheckCircle2 className="h-10 w-10 text-green-600"/>
                </div>
                <h2 className="text-2xl font-black text-gray-800">{successScreen.title}</h2>
                <p className="text-sm text-gray-500 leading-relaxed max-w-xs">{successScreen.body}</p>
              </div>
              <div className="rounded-2xl bg-green-50 border border-green-200 p-4 text-left space-y-2">
                <p className="text-xs font-black text-green-800 uppercase tracking-wide">Next Steps</p>
                {['Click Go to Sign In below', `Select the ${successScreen.role==='CUSTOMER'?'Customer':'Staff'} tab`, 'Enter your email and password', 'Access your dashboard'].map((s,i)=>(
                  <div key={i} className="flex items-center gap-2.5 text-sm text-green-700">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-green-600 text-white text-xs font-black">{i+1}</span>
                    {s}
                  </div>
                ))}
              </div>
              <button onClick={()=>{setSigninRole(successScreen.role);setEmail('');setPassword('');goTo('signin');}}
                className="w-full flex items-center justify-center gap-2 rounded-2xl bg-green-700 hover:bg-green-800 py-3.5 text-sm font-black text-white shadow-lg shadow-green-200 transition-all hover:-translate-y-0.5">
                Go to Sign In →
              </button>
            </div>
          )}

          {/* Footer */}
          <p className="text-center text-[11px] text-gray-400 mt-8">
            © 2026 Gokula Fresh Dairy · Powered by <span className="text-green-600 font-semibold">Supabase</span> · Secure RLS
          </p>
        </div>
      </div>
    </div>
  );
}
