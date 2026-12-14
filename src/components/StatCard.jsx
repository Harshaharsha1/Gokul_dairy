export default function StatCard({ title, value, subtitle, icon: Icon, badge, tone = 'green' }) {
  const tones = {
    green:   { wrap:'border-green-200 bg-gradient-to-br from-green-50 to-white',   icon:'bg-green-600 text-white shadow-green-200',   val:'text-green-900'  },
    amber:   { wrap:'border-amber-200 bg-gradient-to-br from-amber-50 to-white',   icon:'bg-amber-500 text-white shadow-amber-200',   val:'text-amber-900'  },
    blue:    { wrap:'border-blue-200 bg-gradient-to-br from-blue-50 to-white',     icon:'bg-blue-600 text-white shadow-blue-200',     val:'text-blue-900'   },
    teal:    { wrap:'border-teal-200 bg-gradient-to-br from-teal-50 to-white',     icon:'bg-teal-600 text-white shadow-teal-200',     val:'text-teal-900'   },
    red:     { wrap:'border-red-200 bg-gradient-to-br from-red-50 to-white',       icon:'bg-red-500 text-white shadow-red-200',       val:'text-red-900'    },
    slate:   { wrap:'border-slate-200 bg-gradient-to-br from-slate-50 to-white',   icon:'bg-slate-600 text-white shadow-slate-200',   val:'text-slate-900'  },
    emerald: { wrap:'border-green-200 bg-gradient-to-br from-green-50 to-white',   icon:'bg-green-600 text-white shadow-green-200',   val:'text-green-900'  },
    sky:     { wrap:'border-blue-200 bg-gradient-to-br from-blue-50 to-white',     icon:'bg-blue-600 text-white shadow-blue-200',     val:'text-blue-900'   },
  };
  const t = tones[tone] || tones.green;

  return (
    <div className={`rounded-2xl border ${t.wrap} p-5 hover-lift transition-all duration-200 cursor-default`}>
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-bold text-gray-500 uppercase tracking-wider truncate">{title}</p>
          <p className={`mt-2 text-2xl font-black ${t.val} stat-number`}>{value}</p>
        </div>
        {Icon && (
          <div className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl shadow-lg ${t.icon}`}>
            <Icon className="h-5 w-5"/>
          </div>
        )}
      </div>
      {(subtitle || badge) && (
        <div className="mt-3 flex items-center justify-between gap-2 text-xs border-t border-black/5 pt-3">
          {subtitle && <span className="text-gray-500 truncate">{subtitle}</span>}
          {badge && (
            <span className="rounded-full bg-green-100 px-2.5 py-0.5 font-bold text-green-700 shrink-0">{badge}</span>
          )}
        </div>
      )}
    </div>
  );
}
