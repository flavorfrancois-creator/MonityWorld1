import { useAuth } from '../context/AuthContext';
import { PieChart, Pie, Cell, LineChart, Line, BarChart, Bar, AreaChart, Area, XAxis, Tooltip, ResponsiveContainer } from 'recharts';

const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);
const num = (n) => (n || 0).toLocaleString();

function figures(stats) {
  const users = stats?.total_users || 0;
  const txs = stats?.total_transactions || 0;
  const pending = stats?.pending_transactions || 0;
  return {
    users, txs, pending,
    volume: stats?.volume_30d || 0,
    done: pct(txs - pending, txs),
    daily: stats?.daily_chart || [],
    types: stats?.tx_by_type || [],
    countries: stats?.users_by_country || [],
  };
}

function Gauge({ value, color = 'hsl(var(--primary))', track = 'rgb(128 128 128 / .25)', label }) {
  const data = [{ v: value || 0.001 }, { v: 100 - value }];
  return (
    <div className="relative h-36 w-full">
      <ResponsiveContainer>
        <PieChart>
          <Pie data={data} dataKey="v" startAngle={180} endAngle={0} cy="90%" innerRadius="70%" outerRadius="95%" stroke="none" cornerRadius={8}>
            <Cell fill={color} /><Cell fill={track} />
          </Pie>
        </PieChart>
      </ResponsiveContainer>
      <div className="absolute inset-x-0 bottom-2 text-center"><p className="text-3xl font-extrabold">{value}%</p><p className="text-[11px] opacity-70">{label}</p></div>
    </div>
  );
}

// ---------- Pastel : cartes pastel, courbes et histogrammes ----------
export function PastelHero({ stats, onSeePending }) {
  const f = figures(stats);
  const cards = [
    ['Utilisateurs', f.users, 'bg-pink-100 text-pink-700'],
    ['Transactions', f.txs, 'bg-emerald-100 text-emerald-700'],
    ['En attente', f.pending, 'bg-amber-100 text-amber-700'],
    ['Volume 30j', `$${num(f.volume)}`, 'bg-violet-100 text-violet-700'],
  ];
  return (
    <div className="space-y-4" data-testid="pastel-hero">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map(([l, v, c]) => (
          <div key={l} className={`rounded-2xl p-5 ${c}`}><p className="text-xs font-medium">{l}</p><p className="text-3xl font-extrabold mt-1">{typeof v === 'number' ? num(v) : v}</p></div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="pulse-card"><p className="text-sm font-semibold mb-2">Activité</p>
          <div className="h-44"><ResponsiveContainer><LineChart data={f.daily}><XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip />
            <Line type="monotone" dataKey="count" stroke="#ec4899" strokeWidth={2} dot={false} name="Transactions" />
            <Line type="monotone" dataKey="volume" stroke="#14b8a6" strokeWidth={2} dot={false} name="Volume" /></LineChart></ResponsiveContainer></div></div>
        <div className="pulse-card"><p className="text-sm font-semibold mb-2">Types de transactions</p>
          <div className="h-44"><ResponsiveContainer><BarChart data={f.types}><XAxis dataKey="type" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip />
            <Bar dataKey="count" fill="#14b8a6" radius={[6, 6, 0, 0]} name="Transactions" /></BarChart></ResponsiveContainer></div></div>
        <div className="pulse-card"><p className="text-sm font-semibold mb-2">Volume</p>
          <div className="h-44"><ResponsiveContainer><AreaChart data={f.daily}><XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} /><Tooltip />
            <Area type="monotone" dataKey="volume" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.25} name="Volume" /></AreaChart></ResponsiveContainer></div></div>
      </div>
      {f.pending > 0 && <button type="button" onClick={onSeePending} className="rounded-full bg-primary text-primary-foreground text-xs px-4 py-2">Valider les {f.pending} transactions en attente</button>}
    </div>
  );
}

// ---------- Cyber : noir profond, KPI, jauge, bulles ----------
export function CyberHero({ stats, pendingTxs = [], onSeePending }) {
  const f = figures(stats);
  const kpis = [['Utilisateurs', f.users, '#22c55e'], ['Transactions', f.txs, '#3b82f6'], ['En attente', f.pending, '#ef4444'], ['Volume 30j', `$${num(f.volume)}`, '#a855f7']];
  const max = Math.max(1, ...f.types.map(t => t.count));
  return (
    <div className="cyber-wrap rounded-3xl p-4 space-y-4 text-slate-100" data-testid="cyber-hero">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map(([l, v, c]) => (
          <div key={l} className="cyber-card flex items-end justify-between gap-2">
            <div><p className="text-xs text-slate-400">{l}</p><p className="text-3xl font-bold mt-1">{typeof v === 'number' ? num(v) : v}</p></div>
            <div className="h-10 w-20"><ResponsiveContainer><BarChart data={f.daily}><Bar dataKey="count" fill={c} radius={2} /></BarChart></ResponsiveContainer></div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        <div className="cyber-card lg:col-span-2">
          <p className="font-semibold">Taux de transactions traitées</p>
          <p className="text-xs text-slate-400 mb-2">Part des transactions non en attente</p>
          <Gauge value={f.done} color="#3b82f6" label="traitées" />
          <div className="flex justify-around text-center mt-2 text-xs text-slate-400">
            <div><p className="text-lg font-bold text-slate-100">{num(f.txs - f.pending)}</p>Traitées</div>
            <div><p className="text-lg font-bold text-slate-100">{num(f.pending)}</p>En attente</div>
          </div>
        </div>
        <div className="cyber-card lg:col-span-3">
          <p className="font-semibold mb-3">Répartition par type</p>
          <div className="flex flex-wrap gap-4 items-center justify-center min-h-[10rem]">
            {f.types.length === 0 && <p className="text-xs text-slate-400">Aucune donnée</p>}
            {f.types.map((t, i) => {
              const size = 56 + Math.round((t.count / max) * 64);
              return <div key={t.type} className="rounded-full flex flex-col items-center justify-center text-center border-4" style={{ width: size, height: size, borderColor: ['#6366f1', '#a855f7', '#06b6d4', '#22c55e'][i % 4], background: 'rgb(255 255 255 / .04)' }}>
                <span className="font-bold text-sm">{t.count}</span><span className="text-[9px] text-slate-400 capitalize">{t.type}</span></div>;
            })}
          </div>
        </div>
      </div>
      <div className="cyber-card">
        <div className="flex justify-between mb-2"><p className="font-semibold">Transactions en attente</p><button type="button" onClick={onSeePending} className="text-xs text-indigo-400">Tout voir</button></div>
        {pendingTxs.length === 0 && <p className="text-xs text-slate-400">Aucune transaction en attente.</p>}
        {pendingTxs.slice(0, 4).map(tx => (
          <div key={tx.id} className="flex justify-between text-sm py-2 border-t border-white/10"><span>{tx.sender_name || 'Système'} → {tx.receiver_name}</span><span className="text-slate-400">{tx.amount} {tx.currency}</span></div>
        ))}
      </div>
    </div>
  );
}

// ---------- Frost : verre givré, jauge et indicateurs ----------
export function FrostHero({ stats, onSeePending }) {
  const { user } = useAuth();
  const f = figures(stats);
  const totalUsers = f.countries.reduce((a, c) => a + c.count, 0);
  const bars = f.daily.slice(-6);
  const maxV = Math.max(1, ...bars.map(b => b.volume || 0));
  return (
    <div className="frost-wrap rounded-3xl p-4 space-y-4" data-testid="frost-hero">
      <div className="frost-card flex items-center justify-between">
        <div><p className="font-semibold">{user?.name}</p><p className="text-xs opacity-70 capitalize">{(user?.role || '').replace(/_/g, ' ')}</p></div>
        {f.pending > 0 && <button type="button" onClick={onSeePending} className="rounded-full bg-primary text-primary-foreground text-xs px-4 py-2">{f.pending} en attente</button>}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="frost-card"><p className="font-semibold">Croissance</p><p className="text-xs opacity-70 mb-2">Volume récent</p>
          <div className="flex items-end gap-2 h-32">{bars.map((b, i) => <div key={i} className="flex-1 rounded-full bg-primary/70" style={{ height: `${Math.max(8, pct(b.volume || 0, maxV))}%` }} title={`${b.label}: ${b.volume || 0}`} />)}</div></div>
        <div className="frost-card"><p className="font-semibold">Transactions traitées</p><Gauge value={f.done} color="hsl(var(--primary))" label="traitées" />
          <div className="flex justify-between text-xs mt-2"><span>Total {num(f.txs)}</span><span>Volume ${num(f.volume)}</span></div></div>
        <div className="frost-card"><p className="font-semibold">Pays</p>
          <ul className="space-y-2 mt-2 text-sm">{f.countries.slice(0, 4).map(c => <li key={c.country} className="flex justify-between"><span>{c.country}</span><span className="font-bold">{pct(c.count, totalUsers)}%</span></li>)}
            {f.countries.length === 0 && <li className="text-xs opacity-70">Aucune donnée</li>}</ul></div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="frost-card md:col-span-2"><p className="font-semibold">Utilisateurs</p><p className="text-5xl font-extrabold mt-2">{num(f.users)}</p>
          <div className="mt-3 flex h-2 rounded-full overflow-hidden"><span className="bg-primary" style={{ width: `${f.done}%` }} /><span className="bg-orange-400" style={{ width: `${100 - f.done}%` }} /></div></div>
        <div className="frost-card"><p className="font-semibold">Mises à jour</p><ul className="mt-2 text-sm space-y-2"><li className="flex justify-between"><span>En attente</span><b>{num(f.pending)}</b></li><li className="flex justify-between"><span>Transactions</span><b>{num(f.txs)}</b></li></ul></div>
      </div>
    </div>
  );
}
