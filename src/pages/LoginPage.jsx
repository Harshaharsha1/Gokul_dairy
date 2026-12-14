import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Mail, Lock, User, Phone, MapPin, AlertCircle, CheckCircle2,
  Loader2, Eye, EyeOff, Truck, ShieldCheck, UserCheck, ArrowLeft,
  ArrowRight, Shield, Droplets, Star,
} from 'lucide-react';
import { useAuth, getHomePathForRole } from '../context/AuthContext';

/* ── Inline SVG Cow ── */
function CowSVG({ size = 52 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 80 80" fill="none">
      <circle cx="40" cy="40" r="38" fill="#fff" stroke="#16a34a" strokeWidth="2.5"/>
      <ellipse cx="40" cy="47" rx="18" ry="13" fill="#f0fdf4" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="34" cy="45" rx="5" ry="6" fill="#bbf7d0"/>
      <ellipse cx="47" cy="48" rx="4" ry="5" fill="#bbf7d0"/>
      <ellipse cx="40" cy="30" rx="11" ry="10" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="28" cy="27" rx="4" ry="6" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="52" cy="27" rx="4" ry="6" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="28" cy="27" rx="2" ry="3.5" fill="#fda4af"/>
      <ellipse cx="52" cy="27" rx="2" ry="3.5" fill="#fda4af"/>
      <circle cx="36" cy="28" r="2" fill="#1e293b"/>
      <circle cx="44" cy="28" r="2" fill="#1e293b"/>
      <circle cx="36.8" cy="27.2" r="0.7" fill="#fff"/>
      <circle cx="44.8" cy="27.2" r="0.7" fill="#fff"/>
      <ellipse cx="40" cy="33" rx="4" ry="2.5" fill="#fda4af"/>
      <circle cx="38.5" cy="33" r="0.9" fill="#be123c"/>
      <circle cx="41.5" cy="33" r="0.9" fill="#be123c"/>
      <path d="M31 22 Q28 15 25 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
      <path d="M49 22 Q52 15 55 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
      <rect x="27" y="57" width="5" height="9" rx="2.5" fill="#16a34a"/>
      <rect x="34" y="57" width="5" height="9" rx="2.5" fill="#16a34a"/>
      <rect x="41" y="57" width="5" height="9" rx="2.5" fill="#16a34a"/>
      <rect x="48" y="57" width="5" height="9" rx="2.5" fill="#16a34a"/>
    </svg>
  );
}

/* ── Floating leaf ── */
function Leaf({ style = {} }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" style={{ position:'absolute', pointerEvents:'none', ...style }}>
      <path d="M5 35 Q10 10 35 5 Q30 30 5 35Z" fill="#16a34a" opacity="0.18"/>
      <path d="M5 35 Q20 20 35 5" stroke="#15803d" strokeWidth="1.5" opacity="0.25"/>
    </svg>
  );
}

/* ── Animated milk drop ── */
function MilkDrop({ style = {} }) {
  return (
    <div style={{
      position:'absolute', borderRadius:'50% 50% 50% 50% / 60% 60% 40% 40%',
      background:'linear-gradient(135deg,rgba(255,255,255,0.6),rgba(255,255,255,0.2))',
      border:'1px solid rgba(255,255,255,0.4)',
      animation:'float 3s ease-in-out infinite',
      ...style
    }}/>
  );
}

/* ── Feature pill ── */
function FeaturePill({ icon: Icon, text }) {
  return (
    <div className="flex items-center gap-2 bg-white/15 backdrop-blur rounded-xl px-3 py-2 border border-white/20 animate-fadeUp">
      <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/20">
        <Icon className="h-3.5 w-3.5 text-white" />
      </span>
      <span className="text-xs font-semibold text-white/90">{text}</span>
    </div>
  );
}

/* ── Input field ── */
function Field({ icon: Icon, label, ...props }) {
  return (
    <div>
      {label && (
        <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">
          {label}
        </label>
      )}
      <div className="relative group">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-green-600 transition-colors" />
        <input
          {...props}
          className="w-full pl-10 pr-4 py-3 rounded-2xl border-2 border-gray-100 bg-gray-50 text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-200 focus:border-green-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(34,197,94,0.1)]"
        />
      </div>
    </div>
  );
}

/* ── Password field ── */
function PwdField({ label, value, onChange, placeholder, show, onToggle }) {
  return (
    <div>
      {label && (
        <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">{label}</label>
      )}
      <div className="relative group">
        <Lock className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400 group-focus-within:text-green-600 transition-colors" />
        <input
          type={show ? 'text' : 'password'}
          value={value} onChange={onChange} placeholder={placeholder}
          className="w-full pl-10 pr-11 py-3 rounded-2xl border-2 border-gray-100 bg-gray-50 text-sm text-gray-800 placeholder-gray-400 outline-none transition-all duration-200 focus:border-green-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(34,197,94,0.1)]"
        />
        <button type="button" onClick={onToggle}
          className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 transition-colors p-1 rounded-lg hover:bg-gray-100">
          {show ? <EyeOff className="h-4 w-4"/> : <Eye className="h-4 w-4"/>}
        </button>
      </div>
    </div>
  );
}

/* ── Submit button ── */
function SubmitBtn({ loading, label, loadLabel, color='green' }) {
  const base = "w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl font-black text-sm text-white transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed";
  const colors = {
    green: "bg-gradient-to-r from-green-700 to-green-600 hover:from-green-800 hover:to-green-700 shadow-lg shadow-green-200 hover:shadow-green-300 hover:-translate-y-0.5",
    teal:  "bg-gradient-to-r from-teal-700 to-teal-600 hover:from-teal-800 hover:to-teal-700 shadow-lg shadow-teal-200 hover:shadow-teal-300 hover:-translate-y-0.5",
  };
  return (
    <button type="submit" disabled={loading} className={`${base} ${colors[color]}`}>
      {loading ? <><Loader2 className="h-4 w-4 animate-spin"/>{loadLabel}</> : <>{label} <ArrowRight className="h-4 w-4"/></>}
    </button>
  );
}

/* ═══════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════ */
export default function LoginPage() {
  const navigate = useNavigate();
  const { session, role, signIn, resetPassword, signUpCustomer, signUpStaff } = useAuth();

  const [view, setView]             = useState('home');
  const [signinRole, setSigninRole] = useState('CUSTOMER');
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [showPwd, setShowPwd]       = useState(false);
  const [form, setForm]             = useState({
    fullName:'', phone:'', email:'', address:'',
    routeName:'Gokulam North', dailyQuantity:1,
    password:'', confirmPassword:'',
  });
  const [showFormPwd, setShowFormPwd]   = useState(false);
  const [forgotEmail, setForgotEmail]   = useState('');
  const [submitting, setSubmitting]     = useState(false);
  const [errorMsg, setErrorMsg]         = useState('');
  const [successMsg, setSuccessMsg]     = useState('');
  const [successScreen, setSuccessScreen] = useState(null);
  const [mounted, setMounted]           = useState(false);

  useEffect(() => { setMounted(true); }, []);

  useEffect(() => {
    if (session && role && !['customer_signup','staff_signup','success'].includes(view))
      navigate(getHomePathForRole(role), { replace: true });
  }, [session, role, navigate, view]);

  const reset = () => { setErrorMsg(''); setSuccessMsg(''); };
  const goTo  = v  => { reset(); setView(v); setMounted(false); setTimeout(()=>setMounted(true),10); };
  const setF  = (k,v)=> setForm(f=>({...f,[k]:v}));

  async function handleSignIn(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try { const p = await signIn(email,password,signinRole); navigate(getHomePathForRole(p.role),{replace:true}); }
    catch(err){ setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleCustomerSignup(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try {
      await signUpCustomer(form);
      setSuccessScreen({ title:'Account Created!', body:`Welcome ${form.fullName}! Your account for ${form.email} is ready. Please sign in.`, role:'CUSTOMER' });
      setForm({fullName:'',phone:'',email:'',address:'',routeName:'Gokulam North',dailyQuantity:1,password:'',confirmPassword:''});
      goTo('success');
    } catch(err){ setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleStaffSignup(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try {
      await signUpStaff(form);
      setSuccessScreen({ title:'Staff Account Created!', body:`Welcome ${form.fullName}! Your staff account for ${form.email} is ready.`, role:'DELIVERY_STAFF' });
      setForm({fullName:'',phone:'',email:'',address:'',routeName:'Gokulam North',dailyQuantity:1,password:'',confirmPassword:''});
      goTo('success');
    } catch(err){ setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }
  async function handleForgot(e) {
    e.preventDefault(); reset(); setSubmitting(true);
    try { await resetPassword(forgotEmail); setSuccessMsg(`Reset link sent to ${forgotEmail}. Check your inbox.`); }
    catch(err){ setErrorMsg(err.message); }
    finally { setSubmitting(false); }
  }

  const ROUTES = ['Gokulam North','VV Mohalla','Jayalakshmipuram','Yadavagiri','Vijayanagar'];
  const STAFF_ROUTES = [...ROUTES,'Gokulam & Yadavagiri','VV Mohalla & Jayalakshmipuram'];

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-white to-emerald-50/60 p-3 relative overflow-hidden">

      {/* Background animated blobs */}
      <div style={{position:'absolute',top:'-10%',left:'-8%',width:'500px',height:'500px',borderRadius:'50%',background:'radial-gradient(circle,rgba(74,222,128,0.12),transparent)',animation:'float 6s ease-in-out infinite',pointerEvents:'none'}}/>
      <div style={{position:'absolute',bottom:'-5%',right:'-5%',width:'400px',height:'400px',borderRadius:'50%',background:'radial-gradient(circle,rgba(13,148,136,0.1),transparent)',animation:'float 8s ease-in-out infinite reverse',pointerEvents:'none'}}/>

      {/* Floating leaves */}
      <Leaf style={{top:'8%',left:'5%',width:'60px',height:'60px',transform:'rotate(20deg)',animation:'rotateSlow 20s linear infinite'}}/>
      <Leaf style={{top:'15%',right:'8%',width:'40px',height:'40px',transform:'rotate(-40deg)',animation:'rotateSlow 25s linear infinite reverse'}}/>
      <Leaf style={{bottom:'12%',left:'10%',width:'50px',height:'50px',transform:'rotate(60deg)',animation:'rotateSlow 18s linear infinite'}}/>
      <Leaf style={{bottom:'20%',right:'6%',width:'35px',height:'35px',transform:'rotate(-10deg)',animation:'rotateSlow 22s linear infinite reverse'}}/>

      {/* Milk drops */}
      <MilkDrop style={{top:'25%',left:'3%',width:'16px',height:'20px',animationDelay:'0s'}}/>
      <MilkDrop style={{top:'60%',right:'4%',width:'12px',height:'16px',animationDelay:'1s'}}/>
      <MilkDrop style={{bottom:'30%',left:'7%',width:'10px',height:'13px',animationDelay:'2s'}}/>

      {/* ── Main card ── */}
      <div className={`relative w-full max-w-5xl rounded-[2.5rem] overflow-hidden shadow-2xl shadow-green-100/60 flex flex-col lg:flex-row bg-white ${mounted ? 'animate-scaleIn' : 'opacity-0'}`}
        style={{minHeight:'620px'}}>

        {/* ══ LEFT PANEL ══ */}
        <div className="relative lg:w-[52%] flex flex-col justify-between overflow-hidden px-8 py-10 sm:px-12"
          style={{background:'linear-gradient(145deg,#14532d 0%,#15803d 45%,#0d9488 100%)'}}>

          {/* Panel decorations */}
          <div style={{position:'absolute',top:'-60px',right:'-60px',width:'240px',height:'240px',borderRadius:'50%',background:'rgba(255,255,255,0.05)',pointerEvents:'none'}}/>
          <div style={{position:'absolute',bottom:'-40px',left:'-40px',width:'200px',height:'200px',borderRadius:'50%',background:'rgba(255,255,255,0.04)',pointerEvents:'none'}}/>

          {/* Logo */}
          <div className="relative z-10 flex items-center gap-3 animate-slideLeft">
            <div className="relative animate-float" style={{animationDuration:'4s'}}>
              <CowSVG size={56}/>
              <div style={{position:'absolute',bottom:'-4px',right:'-4px',width:'18px',height:'18px',background:'#4ade80',borderRadius:'50%',border:'2px solid white',display:'flex',alignItems:'center',justifyContent:'center'}}>
                <Star className="h-2.5 w-2.5 text-white fill-white"/>
              </div>
            </div>
            <div>
              <p className="text-xl font-black text-white leading-none tracking-tight">Gokula</p>
              <p className="text-xl font-black text-green-200 leading-none tracking-tight">Fresh Dairy</p>
              <p className="text-xs text-green-300/80 font-medium mt-1 italic">Pure · Fresh · Healthy</p>
            </div>
          </div>

          {/* Centre content */}
          <div className="relative z-10 my-8 space-y-5">
            <div className="animate-fadeUp delay-100">
              <span className="inline-flex items-center gap-2 bg-white/15 border border-white/20 rounded-full px-4 py-1.5 text-xs font-bold text-green-100 uppercase tracking-widest">
                <span className="w-1.5 h-1.5 rounded-full bg-green-300 animate-pulseGlow inline-block"/>
                Farm to Doorstep · Mysuru
              </span>
            </div>

            <h1 className="text-3xl sm:text-4xl font-black text-white leading-tight animate-fadeUp delay-200">
              Fresh Milk<br/>
              <span className="text-green-300">Every Morning</span><br/>
              at Your Doorstep
            </h1>

            <p className="text-sm text-green-100/80 leading-relaxed max-w-xs animate-fadeUp delay-300">
              {"Mysuru's trusted dairy – transparent billing, effortless subscriptions, and real-time delivery tracking."}
            </p>

            <div className="grid grid-cols-2 gap-2 animate-fadeUp delay-400">
              <FeaturePill icon={Shield}    text="Premium Quality · ₹56/L" />
              <FeaturePill icon={Droplets}  text="Flexible Pause & Resume" />
              <FeaturePill icon={Truck}     text="Live Delivery Tracking" />
              <FeaturePill icon={ShieldCheck} text="Secure Role-Based Access" />
            </div>
          </div>

          {/* Stats row */}
          <div className="relative z-10 grid grid-cols-3 gap-2 animate-fadeUp delay-500">
            {[['180+','Households'],['₹56','Per Litre'],['3','Roles']].map(([n,l])=>(
              <div key={l} className="rounded-2xl bg-white/10 border border-white/15 px-3 py-3 text-center hover-lift">
                <p className="text-xl font-black text-white">{n}</p>
                <p className="text-[10px] text-green-200/80 font-semibold mt-0.5">{l}</p>
              </div>
            ))}
          </div>

          {/* Tagline */}
          <p className="relative z-10 mt-5 text-base font-black text-green-200/70 italic animate-fadeUp delay-600">
            Goodness in Every Drop ✦
          </p>
        </div>

        {/* ══ RIGHT PANEL ══ */}
        <div className="lg:w-[48%] flex flex-col justify-center bg-white px-8 py-10 sm:px-12 overflow-y-auto max-h-screen">

          {/* Error / Success banners */}
          {errorMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 animate-slideRight">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0"/>
              <span>{errorMsg}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800 animate-slideRight">
              <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0"/>
              <span>{successMsg}</span>
            </div>
          )}

          {/* ── HOME ── */}
          {view === 'home' && (
            <div className="space-y-4 animate-fadeUp">
              <div className="text-center mb-6">
                <div className="inline-flex h-16 w-16 items-center justify-center rounded-3xl bg-green-50 mb-3 animate-float" style={{animationDuration:'4s'}}>
                  <UserCheck className="h-8 w-8 text-green-600"/>
                </div>
                <h2 className="text-2xl font-black text-gray-800">Welcome Back 👋</h2>
                <p className="text-sm text-gray-500 mt-1">How would you like to continue?</p>
              </div>

              {[
                { label:'Sign In', sub:'Customer · Delivery Staff · Admin', Icon:Lock, color:'green', action:()=>goTo('signin') },
                { label:'Customer Sign Up', sub:'Start your daily milk subscription', Icon:UserCheck, color:'emerald', action:()=>goTo('customer_signup') },
                { label:'Delivery Staff Sign Up', sub:'Register as a delivery team member', Icon:Truck, color:'teal', action:()=>goTo('staff_signup') },
              ].map(({label,sub,Icon,color,action},i)=>(
                <button key={label} onClick={action}
                  className={`group w-full flex items-center gap-4 rounded-2xl px-5 py-4 text-left transition-all duration-200 hover:-translate-y-0.5 animate-fadeUp delay-${(i+1)*100} ${
                    i===0
                      ? 'bg-gradient-to-r from-green-700 to-green-600 text-white shadow-lg shadow-green-200 hover:shadow-green-300'
                      : 'bg-white border-2 border-gray-100 hover:border-green-200 hover:shadow-md hover:shadow-green-50'
                  }`}>
                  <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl transition-transform group-hover:scale-110 ${
                    i===0 ? 'bg-white/20' : `bg-${color}-50 group-hover:bg-${color}-100`
                  }`}>
                    <Icon className={`h-5 w-5 ${i===0 ? 'text-white' : `text-${color}-600`}`}/>
                  </span>
                  <div className="flex-1">
                    <p className={`font-black text-base ${i===0?'text-white':'text-gray-800'}`}>{label}</p>
                    <p className={`text-xs mt-0.5 ${i===0?'text-green-100':'text-gray-500'}`}>{sub}</p>
                  </div>
                  <ArrowRight className={`h-5 w-5 transition-transform group-hover:translate-x-1 ${i===0?'text-green-200':'text-gray-300 group-hover:text-green-500'}`}/>
                </button>
              ))}

              <div className="flex items-center gap-3 pt-1">
                <div className="flex-1 h-px bg-gray-100"/>
                <span className="flex items-center gap-1.5 text-xs text-gray-400 font-semibold">
                  <Shield className="h-3 w-3 text-green-500"/> Safe &amp; Secure Access
                </span>
                <div className="flex-1 h-px bg-gray-100"/>
              </div>
            </div>
          )}

          {/* ── SIGN IN ── */}
          {view === 'signin' && (
            <div className="animate-fadeUp">
              <button onClick={()=>goTo('home')} className="mb-6 flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-green-700 transition-colors group">
                <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform"/> Back to Home
              </button>

              <h2 className="text-2xl font-black text-gray-800">Sign In</h2>
              <p className="text-sm text-gray-500 mt-1 mb-6">Select your role and enter your credentials</p>

              {/* Role selector */}
              <div className="grid grid-cols-3 gap-2 mb-6">
                {[
                  {id:'CUSTOMER',       label:'Customer', Icon:UserCheck,   bg:'bg-green-600' },
                  {id:'DELIVERY_STAFF', label:'Staff',    Icon:Truck,       bg:'bg-teal-600'  },
                  {id:'ADMIN',          label:'Admin',    Icon:ShieldCheck, bg:'bg-violet-600'},
                ].map(({id,label,Icon,bg})=>{
                  const on = signinRole===id;
                  return (
                    <button key={id} onClick={()=>{setSigninRole(id);reset();}}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 py-3 px-2 text-xs font-bold transition-all duration-200 ${
                        on ? `border-transparent ${bg} text-white shadow-lg scale-105` : 'border-gray-200 bg-white text-gray-500 hover:border-gray-300 hover:bg-gray-50'
                      }`}>
                      <Icon className="h-5 w-5"/>
                      {label}
                    </button>
                  );
                })}
              </div>

              <form onSubmit={handleSignIn} className="space-y-4">
                <Field icon={Mail} label="Email Address" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/>
                <PwdField label="Password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="Enter your password" show={showPwd} onToggle={()=>setShowPwd(v=>!v)}/>

                <div className="flex justify-end">
                  <button type="button" onClick={()=>{setForgotEmail(email);goTo('forgot');}}
                    className="text-xs font-bold text-green-600 hover:text-green-800 hover:underline transition-colors">
                    Forgot password?
                  </button>
                </div>

                <SubmitBtn loading={submitting} label="Sign In" loadLabel="Signing in…"/>
              </form>

              <p className="text-center text-xs text-gray-500 mt-5">
                New here?{' '}
                <button onClick={()=>goTo('home')} className="font-black text-green-600 hover:text-green-800 hover:underline transition-colors">
                  Create an account
                </button>
              </p>
            </div>
          )}

          {/* ── CUSTOMER SIGNUP ── */}
          {view === 'customer_signup' && (
            <div className="animate-fadeUp">
              <button onClick={()=>goTo('home')} className="mb-5 flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-green-700 transition-colors group">
                <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform"/> Back
              </button>
              <div className="flex items-center gap-3 mb-5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-green-100 animate-float" style={{animationDuration:'4s'}}>
                  <UserCheck className="h-6 w-6 text-green-700"/>
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Customer Sign Up</h2>
                  <p className="text-xs text-gray-500">Daily fresh milk subscription</p>
                </div>
              </div>

              <form onSubmit={handleCustomerSignup} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field icon={User}  label="Full Name *"  type="text"  required value={form.fullName} onChange={e=>setF('fullName',e.target.value)} placeholder="Your name"/>
                  <Field icon={Phone} label="Phone *"      type="text"  required value={form.phone}    onChange={e=>setF('phone',e.target.value)}    placeholder="+91 98450 00000"/>
                </div>
                <Field icon={Mail}   label="Email *"           type="email" required value={form.email}   onChange={e=>setF('email',e.target.value)}   placeholder="you@example.com"/>
                <Field icon={MapPin} label="Delivery Address *" type="text"  required value={form.address} onChange={e=>setF('address',e.target.value)} placeholder="House #, Street, Area"/>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Litres/Day *</label>
                    <input type="number" step="0.5" min="0.5" required value={form.dailyQuantity} onChange={e=>setF('dailyQuantity',e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl border-2 border-gray-100 bg-gray-50 text-sm outline-none transition-all focus:border-green-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(34,197,94,0.1)]"/>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Route Area</label>
                    <select value={form.routeName} onChange={e=>setF('routeName',e.target.value)}
                      className="w-full px-4 py-3 rounded-2xl border-2 border-gray-100 bg-gray-50 text-sm outline-none transition-all focus:border-green-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(34,197,94,0.1)]">
                      {ROUTES.map(r=><option key={r}>{r}</option>)}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <PwdField label="Password *"       value={form.password}        onChange={e=>setF('password',e.target.value)}        placeholder="Min 6 chars" show={showFormPwd} onToggle={()=>setShowFormPwd(v=>!v)}/>
                  <PwdField label="Confirm *"         value={form.confirmPassword} onChange={e=>setF('confirmPassword',e.target.value)} placeholder="Repeat"     show={showFormPwd} onToggle={()=>setShowFormPwd(v=>!v)}/>
                </div>

                <SubmitBtn loading={submitting} label="Create Customer Account" loadLabel="Creating…"/>
              </form>

              <p className="text-center text-xs text-gray-500 mt-4">
                Already registered?{' '}
                <button type="button" onClick={()=>goTo('signin')} className="font-black text-green-600 hover:underline transition-colors">Sign In</button>
              </p>
            </div>
          )}

          {/* ── STAFF SIGNUP ── */}
          {view === 'staff_signup' && (
            <div className="animate-fadeUp">
              <button onClick={()=>goTo('home')} className="mb-5 flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-teal-700 transition-colors group">
                <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform"/> Back
              </button>
              <div className="flex items-center gap-3 mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-100 animate-float" style={{animationDuration:'4s'}}>
                  <Truck className="h-6 w-6 text-teal-700"/>
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Staff Sign Up</h2>
                  <p className="text-xs text-gray-500">Register as a delivery team member</p>
                </div>
              </div>

              <div className="mb-4 rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs text-teal-800 animate-slideRight">
                <strong>Note:</strong> Admin will assign your customers after account creation.
              </div>

              <form onSubmit={handleStaffSignup} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field icon={User}  label="Full Name *" type="text" required value={form.fullName} onChange={e=>setF('fullName',e.target.value)} placeholder="Your name"/>
                  <Field icon={Phone} label="Phone *"     type="text" required value={form.phone}    onChange={e=>setF('phone',e.target.value)}    placeholder="+91 99000 00000"/>
                </div>
                <Field icon={Mail} label="Email *" type="email" required value={form.email} onChange={e=>setF('email',e.target.value)} placeholder="you@example.com"/>

                <div>
                  <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">Route Area</label>
                  <select value={form.routeName} onChange={e=>setF('routeName',e.target.value)}
                    className="w-full px-4 py-3 rounded-2xl border-2 border-gray-100 bg-gray-50 text-sm outline-none transition-all focus:border-teal-400 focus:bg-white focus:shadow-[0_0_0_4px_rgba(13,148,136,0.1)]">
                    {STAFF_ROUTES.map(r=><option key={r}>{r}</option>)}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <PwdField label="Password *"  value={form.password}        onChange={e=>setF('password',e.target.value)}        placeholder="Min 6 chars" show={showFormPwd} onToggle={()=>setShowFormPwd(v=>!v)}/>
                  <PwdField label="Confirm *"    value={form.confirmPassword} onChange={e=>setF('confirmPassword',e.target.value)} placeholder="Repeat"     show={showFormPwd} onToggle={()=>setShowFormPwd(v=>!v)}/>
                </div>

                <SubmitBtn loading={submitting} label="Create Staff Account" loadLabel="Creating…" color="teal"/>
              </form>

              <p className="text-center text-xs text-gray-500 mt-4">
                Already registered?{' '}
                <button type="button" onClick={()=>goTo('signin')} className="font-black text-teal-600 hover:underline transition-colors">Sign In</button>
              </p>
            </div>
          )}

          {/* ── FORGOT PASSWORD ── */}
          {view === 'forgot' && (
            <div className="animate-fadeUp">
              <button onClick={()=>goTo('signin')} className="mb-6 flex items-center gap-1.5 text-xs font-bold text-gray-400 hover:text-green-700 transition-colors group">
                <ArrowLeft className="h-3.5 w-3.5 group-hover:-translate-x-0.5 transition-transform"/> Back to Sign In
              </button>
              <div className="flex items-center gap-3 mb-6">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100">
                  <Lock className="h-6 w-6 text-amber-600"/>
                </div>
                <div>
                  <h2 className="text-xl font-black text-gray-800">Reset Password</h2>
                  <p className="text-xs text-gray-500">We will send a secure reset link</p>
                </div>
              </div>
              <form onSubmit={handleForgot} className="space-y-4">
                <Field icon={Mail} label="Email Address" type="email" required value={forgotEmail} onChange={e=>setForgotEmail(e.target.value)} placeholder="you@example.com"/>
                <SubmitBtn loading={submitting} label="Send Reset Link" loadLabel="Sending…"/>
              </form>
            </div>
          )}

          {/* ── SUCCESS ── */}
          {view === 'success' && successScreen && (
            <div className="text-center space-y-5 animate-scaleIn">
              <div className="flex flex-col items-center gap-4">
                <div className="relative">
                  <div className="flex h-24 w-24 items-center justify-center rounded-full bg-green-100 ring-8 ring-green-50 animate-pulseGlow">
                    <CheckCircle2 className="h-12 w-12 text-green-600"/>
                  </div>
                  <div style={{position:'absolute',top:'-4px',right:'-4px',width:'28px',height:'28px',background:'linear-gradient(135deg,#4ade80,#22c55e)',borderRadius:'50%',border:'3px solid white',display:'flex',alignItems:'center',justifyContent:'center'}}>
                    <Star className="h-3.5 w-3.5 text-white fill-white"/>
                  </div>
                </div>
                <div>
                  <h2 className="text-2xl font-black text-gray-800">{successScreen.title}</h2>
                  <p className="text-sm text-gray-500 mt-2 leading-relaxed max-w-xs mx-auto">{successScreen.body}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-green-50 border border-green-200 p-5 text-left space-y-3">
                <p className="text-xs font-black text-green-800 uppercase tracking-widest">What to do next</p>
                {[
                  'Click "Go to Sign In" below',
                  `Select the ${successScreen.role==='CUSTOMER'?'Customer':'Staff'} tab`,
                  'Enter your email and password',
                  'Access your personal dashboard',
                ].map((step,i)=>(
                  <div key={i} className={`flex items-center gap-3 text-sm text-green-700 animate-fadeUp delay-${(i+1)*100}`}>
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-600 text-white text-xs font-black">{i+1}</span>
                    {step}
                  </div>
                ))}
              </div>

              <button
                onClick={()=>{setSigninRole(successScreen.role);setEmail('');setPassword('');goTo('signin');}}
                className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-2xl bg-gradient-to-r from-green-700 to-green-600 text-white font-black text-sm shadow-lg shadow-green-200 hover:shadow-green-300 hover:-translate-y-0.5 transition-all duration-200">
                Go to Sign In <ArrowRight className="h-4 w-4"/>
              </button>
            </div>
          )}

          {/* Footer */}
          <p className="text-center text-[11px] text-gray-400 mt-8">
            © 2026 Gokula Fresh Dairy · Powered by{' '}
            <span className="text-green-600 font-bold">Supabase</span> · Secure RLS
          </p>
        </div>
      </div>
    </div>
  );
}
