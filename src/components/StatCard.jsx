export default function StatCard({ title, value, subtitle, icon: Icon, badge, tone = 'green' }) {
  const tones = {
    green:  { wrap: 'bg-green-50 border-green-200',   icon: 'bg-green-600 text-white',   val: 'text-green-800'  },
    amber:  { wrap: 'bg-amber-50 border-amber-200',   icon: 'bg-amber-500 text-white',   val: 'text-amber-800'  },
    blue:   { wrap: 'bg-blue-50 border-blue-200',     icon: 'bg-blue-600 text-white',    val: 'text-blue-800'   },
    teal:   { wrap: 'bg-teal-50 border-teal-200',     icon: 'bg-teal-600 text-white',    val: 'text-teal-800'   },
    red:    { wrap: 'bg-red-50 border-red-200',       icon: 'bg-red-500 text-white',     val: 'text-red-800'    },
    slate:  { wrap: 'bg-slate-50 border-slate-200',   icon: 'bg-slate-600 text-white',   val: 'text-slate-800'  },
    // legacy aliases
    emerald:{ wrap: 'bg-green-50 border-green-200',   icon: 'bg-green-600 text-white',   val: 'text-green-800'  },
    sky:    { wrap: 'bg-blue-50 border-blue-200',     icon: 'bg-blue-600 text-white',    val: 'text-blue-800'   },
  };
  const t = tones[tone] || tones.green;

  return (
    <div className={`rounded-2xl border ${t.wrap} bg-white p-5 shadow-sm hover:shadow-md transition-all hover:-translate-y-0.5`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wide truncate">{title}</p>
          <p className={`mt-2 text-2xl font-black ${t.val}`}>{value}</p>
        </div>
        {Icon && (
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${t.icon} shadow-sm`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs">
          {subtitle && <span className="text-gray-500 truncate">{subtitle}</span>}
          {badge && (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 font-bold text-green-700 shrink-0">{badge}</span>
          )}
        </div>
      )}
    </div>
  );
}
