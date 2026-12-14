import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X, Droplets } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function CowIcon() {
  return (
    <svg width="32" height="32" viewBox="0 0 80 80" fill="none">
      <circle cx="40" cy="40" r="38" fill="#fff" stroke="#16a34a" strokeWidth="2"/>
      <ellipse cx="40" cy="46" rx="18" ry="14" fill="#f0fdf4" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="34" cy="44" rx="5" ry="6" fill="#bbf7d0"/>
      <ellipse cx="47" cy="47" rx="4" ry="5" fill="#bbf7d0"/>
      <ellipse cx="40" cy="30" rx="11" ry="10" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="28" cy="27" rx="4" ry="6" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="52" cy="27" rx="4" ry="6" fill="#fff" stroke="#16a34a" strokeWidth="1.5"/>
      <ellipse cx="28" cy="27" rx="2" ry="3.5" fill="#fda4af"/>
      <ellipse cx="52" cy="27" rx="2" ry="3.5" fill="#fda4af"/>
      <circle cx="36" cy="28" r="2" fill="#1e293b"/>
      <circle cx="44" cy="28" r="2" fill="#1e293b"/>
      <ellipse cx="40" cy="33" rx="4" ry="2.5" fill="#fda4af"/>
      <path d="M31 22 Q28 15 25 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
      <path d="M49 22 Q52 15 55 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}

const ROLE_COLORS = {
  ADMIN:          { bg: 'bg-green-700',   light: 'bg-green-50',   hover: 'hover:bg-green-50 hover:text-green-700',     text: 'text-green-700',   badge: 'bg-green-100 text-green-800'    },
  DELIVERY_STAFF: { bg: 'bg-teal-700',    light: 'bg-teal-50',    hover: 'hover:bg-teal-50 hover:text-teal-700',       text: 'text-teal-700',    badge: 'bg-teal-100 text-teal-800'      },
  CUSTOMER:       { bg: 'bg-emerald-700', light: 'bg-emerald-50', hover: 'hover:bg-emerald-50 hover:text-emerald-700', text: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-800'},
};

export default function RoleLayout({ roleTitle, roleSubtitle, navItems, children }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const rc = ROLE_COLORS[profile?.role] || ROLE_COLORS.CUSTOMER;

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const Sidebar = (
    <div className="flex h-full flex-col bg-white border-r border-gray-100">

      {/* ── Brand ── */}
      <div className="flex items-center justify-between px-5 py-5 border-b border-gray-100">
        <div className="flex items-center gap-3">
          <CowIcon />
          <div>
            <p className="text-sm font-black text-green-800 leading-none">Gokula</p>
            <p className="text-sm font-black text-green-600 leading-none">Fresh Dairy</p>
          </div>
        </div>
        <button type="button" onClick={() => setDrawerOpen(false)}
          className="lg:hidden rounded-lg p-1.5 text-gray-400 hover:bg-gray-100">
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* ── Role badge ── */}
      <div className={`mx-4 mt-4 rounded-2xl ${rc.light} px-4 py-3`}>
        <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Signed in as</p>
        <p className="font-black text-gray-800 text-sm mt-0.5 truncate">{profile?.full_name || 'User'}</p>
        <p className="text-xs text-gray-500 truncate">{profile?.email}</p>
        <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase ${rc.badge}`}>
          {profile?.role?.replace('_', ' ')}
        </span>
      </div>

      {/* ── Nav ── */}
      <div className="flex-1 px-4 pt-5 pb-4 overflow-y-auto">
        <p className="px-2 text-[10px] font-bold tracking-widest text-gray-400 uppercase mb-2">Menu</p>
        <nav className="space-y-1">
          {navItems.map(item => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end}
                onClick={() => setDrawerOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all ${
                    isActive
                      ? `${rc.bg} text-white shadow-md`
                      : `text-gray-600 ${rc.hover}`
                  }`
                }>
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* ── Logout ── */}
      <div className="p-4 border-t border-gray-100">
        <button type="button" onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-all">
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
        <p className="text-center text-[10px] text-gray-400 mt-3">
          © 2026 Gokula Fresh Dairy
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50/60 via-white to-emerald-50/40">

      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64">
        {Sidebar}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/40" onClick={() => setDrawerOpen(false)} />
          <aside className="relative z-50 w-64 shadow-2xl">{Sidebar}</aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* ── Top header ── */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-gray-100 shadow-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setDrawerOpen(true)}
                className="lg:hidden rounded-xl border border-green-200 bg-green-50 p-2 text-green-700 hover:bg-green-100">
                <Menu className="h-5 w-5" />
              </button>
              <div>
                <h2 className="text-base font-black text-gray-800 sm:text-lg leading-none">{roleTitle}</h2>
                {roleSubtitle && <p className="hidden text-xs text-gray-500 sm:block mt-0.5">{roleSubtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Mobile: show name */}
              <div className="hidden sm:flex flex-col items-end">
                <p className="text-xs font-bold text-gray-700">{profile?.full_name}</p>
                <span className={`text-[10px] font-bold uppercase ${rc.text}`}>{profile?.role?.replace('_',' ')}</span>
              </div>
              <button type="button" onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-all">
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* ── Page content ── */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
