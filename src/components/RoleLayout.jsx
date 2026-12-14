import { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { LogOut, Menu, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function CowIcon() {
  return (
    <svg width="36" height="36" viewBox="0 0 80 80" fill="none">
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
      <ellipse cx="40" cy="33" rx="4" ry="2.5" fill="#fda4af"/>
      <path d="M31 22 Q28 15 25 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
      <path d="M49 22 Q52 15 55 14" stroke="#a16207" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}

const ROLE_THEME = {
  ADMIN:          { gradient:'from-green-800 to-green-700',  activeBg:'bg-green-700',  badge:'bg-green-100 text-green-800',  ring:'ring-green-200'  },
  DELIVERY_STAFF: { gradient:'from-teal-800 to-teal-700',    activeBg:'bg-teal-700',   badge:'bg-teal-100 text-teal-800',    ring:'ring-teal-200'   },
  CUSTOMER:       { gradient:'from-emerald-800 to-emerald-700', activeBg:'bg-emerald-700', badge:'bg-emerald-100 text-emerald-800', ring:'ring-emerald-200'},
};

export default function RoleLayout({ roleTitle, roleSubtitle, navItems, children }) {
  const { profile, signOut } = useAuth();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const theme = ROLE_THEME[profile?.role] || ROLE_THEME.CUSTOMER;

  async function handleLogout() {
    await signOut();
    navigate('/login', { replace: true });
  }

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white border-r border-gray-100">

      {/* Brand */}
      <div className={`bg-gradient-to-br ${theme.gradient} px-5 py-6`}>
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="animate-float" style={{animationDuration:'4s'}}>
              <CowIcon/>
            </div>
            <div>
              <p className="text-base font-black text-white leading-none">Gokula</p>
              <p className="text-base font-black text-green-200 leading-none">Fresh Dairy</p>
              <p className="text-[10px] text-green-300/70 font-medium mt-0.5 italic">Pure · Fresh · Healthy</p>
            </div>
          </div>
          <button type="button" onClick={() => setDrawerOpen(false)}
            className="lg:hidden rounded-xl p-1.5 text-white/60 hover:text-white hover:bg-white/10 transition-colors">
            <X className="h-5 w-5"/>
          </button>
        </div>

        {/* User profile card */}
        <div className="mt-5 rounded-2xl bg-white/10 border border-white/15 px-4 py-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white font-black text-base">
              {(profile?.full_name || 'U')[0].toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="font-bold text-white text-sm truncate">{profile?.full_name || 'User'}</p>
              <p className="text-xs text-green-200/70 truncate">{profile?.email}</p>
            </div>
          </div>
          <span className={`mt-2.5 inline-block rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide ${theme.badge}`}>
            {profile?.role?.replace('_',' ')}
          </span>
        </div>
      </div>

      {/* Navigation */}
      <div className="flex-1 px-4 pt-5 pb-4 overflow-y-auto">
        <p className="px-2 text-[10px] font-black tracking-widest text-gray-400 uppercase mb-3">Navigation</p>
        <nav className="space-y-1">
          {navItems.map((item, i) => {
            const Icon = item.icon;
            return (
              <NavLink key={item.to} to={item.to} end={item.end}
                onClick={() => setDrawerOpen(false)}
                style={{ animationDelay: `${i * 50}ms` }}
                className={({ isActive }) =>
                  `relative flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition-all duration-200 group animate-slideLeft ${
                    isActive
                      ? `${theme.activeBg} text-white shadow-lg`
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`
                }>
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-white/50 rounded-r-full"/>
                    )}
                    <span className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl transition-all duration-200 ${
                      isActive ? 'bg-white/20' : 'bg-gray-100 group-hover:bg-gray-200'
                    }`}>
                      <Icon className="h-4 w-4"/>
                    </span>
                    <span>{item.label}</span>
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Logout */}
      <div className="p-4 border-t border-gray-100">
        <button type="button" onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-gray-100 bg-white px-4 py-2.5 text-xs font-bold text-gray-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-all duration-200 hover:-translate-y-0.5 group">
          <LogOut className="h-4 w-4 group-hover:rotate-12 transition-transform duration-200"/>
          Sign Out
        </button>
        <p className="text-center text-[10px] text-gray-400 mt-3 font-medium">
          © 2026 Gokula Fresh Dairy
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-50/60 via-white to-emerald-50/30">

      {/* Desktop sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-30 lg:block lg:w-64 animate-slideLeft">
        {SidebarContent}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm animate-fadeIn" onClick={() => setDrawerOpen(false)}/>
          <aside className="relative z-50 w-64 shadow-2xl animate-slideLeft">{SidebarContent}</aside>
        </div>
      )}

      <div className="lg:pl-64">

        {/* Top header */}
        <header className="sticky top-0 z-20 bg-white/90 backdrop-blur-md border-b border-gray-100 shadow-sm">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button type="button" onClick={() => setDrawerOpen(true)}
                className="lg:hidden rounded-2xl border-2 border-green-100 bg-green-50 p-2 text-green-700 hover:bg-green-100 transition-all">
                <Menu className="h-5 w-5"/>
              </button>
              <div>
                <h2 className="text-base font-black text-gray-800 sm:text-lg leading-tight">{roleTitle}</h2>
                {roleSubtitle && <p className="hidden text-xs text-gray-500 sm:block mt-0.5">{roleSubtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <div className="hidden sm:flex flex-col items-end">
                <p className="text-xs font-bold text-gray-700">{profile?.full_name}</p>
                <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${theme.badge}`}>
                  {profile?.role?.replace('_',' ')}
                </span>
              </div>
              <button type="button" onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-2xl border-2 border-gray-100 bg-white px-3 py-1.5 text-xs font-bold text-gray-700 hover:border-red-200 hover:bg-red-50 hover:text-red-700 transition-all duration-200 group">
                <LogOut className="h-3.5 w-3.5 group-hover:rotate-12 transition-transform"/>
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Page content */}
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 page-wrapper">
          {children}
        </main>
      </div>
    </div>
  );
}
