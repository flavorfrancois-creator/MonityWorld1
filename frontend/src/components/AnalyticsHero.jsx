import { PieChart, Pie, Cell } from 'recharts';
import { Users, CreditCard, Clock, TrendingUp, ArrowRight } from 'lucide-react';

const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

// Design « Analytics » : carte vedette dégradée, anneau et petites cartes (données réelles de /admin/stats).
export default function AnalyticsHero({ stats, onSeePending }) {
  const users = stats?.total_users || 0;
  const txs = stats?.total_transactions || 0;
  const pending = stats?.pending_transactions || 0;
  const volume = stats?.volume_30d || 0;
  const pendingPct = pct(pending, txs);
  const ring = [{ v: pendingPct || 0.001 }, { v: 100 - pendingPct }];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="analytics-hero">
      <div className="lg:col-span-5 rounded-[2rem] p-6 text-white shadow-xl"
           style={{ background: 'linear-gradient(135deg, hsl(var(--primary-2, 25 95% 53%)), hsl(var(--primary)))' }}>
        <p className="text-sm opacity-90 flex items-center gap-2"><TrendingUp size={16} /> Volume 30 jours</p>
        <p className="text-4xl font-extrabold mt-2" style={{ fontFamily: 'Manrope' }}>${volume.toLocaleString()}</p>
        <div className="grid grid-cols-3 gap-3 mt-8 text-sm">
          <div><p className="opacity-80">Utilisateurs</p><p className="text-xl font-bold">{users.toLocaleString()}</p></div>
          <div className="border-l border-white/30 pl-3"><p className="opacity-80">Transactions</p><p className="text-xl font-bold">{txs.toLocaleString()}</p></div>
          <div className="border-l border-white/30 pl-3"><p className="opacity-80">En attente</p><p className="text-xl font-bold">{pending.toLocaleString()}</p></div>
        </div>
      </div>

      <div className="lg:col-span-4 rounded-[2rem] bg-card border border-border p-6 flex items-center justify-between gap-4">
        <div>
          <p className="font-semibold">Transactions en attente</p>
          <p className="text-4xl font-extrabold mt-2" style={{ fontFamily: 'Manrope' }}>{pending.toLocaleString()}</p>
          <p className="text-xs text-muted-foreground mt-2">{pendingPct}% du total</p>
          <button type="button" onClick={onSeePending} className="mt-3 text-xs font-medium text-primary inline-flex items-center gap-1" data-testid="hero-see-pending">
            Voir <ArrowRight size={12} />
          </button>
        </div>
        <PieChart width={130} height={130}>
          <Pie data={ring} dataKey="v" innerRadius={42} outerRadius={60} startAngle={90} endAngle={-270} stroke="none">
            <Cell fill="hsl(var(--primary))" />
            <Cell fill="hsl(var(--muted))" />
          </Pie>
        </PieChart>
      </div>

      <div className="lg:col-span-3 grid grid-rows-2 gap-5">
        {[{ label: 'Utilisateurs', value: users, icon: Users, share: pct(users, Math.max(users, 1)) },
          { label: 'Transactions', value: txs, icon: CreditCard, share: 100 - pendingPct }].map(({ label, value, icon: Icon, share }) => (
          <div key={label} className="rounded-[2rem] bg-card border border-border p-5 flex flex-col justify-center">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-primary/15 text-primary flex items-center justify-center"><Icon size={18} /></div>
              <div><p className="text-2xl font-bold" style={{ fontFamily: 'Manrope' }}>{value.toLocaleString()}</p><p className="text-xs text-muted-foreground">{label}</p></div>
            </div>
            <div className="h-2 rounded-full bg-muted mt-3 overflow-hidden">
              <div className="h-full rounded-full" style={{ width: `${share}%`, background: 'linear-gradient(90deg, hsl(var(--primary-2, 25 95% 53%)), hsl(var(--primary)))' }} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
