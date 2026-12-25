import { useAuth } from '../context/AuthContext';
import { PieChart, Pie, Cell, LineChart, Line, XAxis, Tooltip, BarChart, Bar, ResponsiveContainer } from 'recharts';

const COLORS = ['hsl(var(--primary))', 'hsl(45 95% 55%)', 'hsl(140 45% 55%)', 'hsl(var(--muted-foreground))'];
const pct = (a, b) => (b > 0 ? Math.min(100, Math.round((a / b) * 100)) : 0);

function Bar3({ label, value, ratio, color }) {
  return (
    <div>
      <p className="text-3xl font-extrabold">{value.toLocaleString()}</p>
      <div className="mt-1 h-5 rounded-full bg-muted overflow-hidden">
        <div className="h-full rounded-full text-[10px] text-white px-3 flex items-center" style={{ width: `${Math.max(ratio, 28)}%`, background: color }}>{label}</div>
      </div>
    </div>
  );
}

// Design « Pulse » : cadre violet, cartes blanches, anneau, courbes, barres (données réelles de /admin/stats).
export default function PulseHero({ stats, onSeePending }) {
  const { user } = useAuth();
  const types = stats?.tx_by_type || [];
  const totalTypes = types.reduce((a, t) => a + t.count, 0);
  const top = types[0];
  const daily = stats?.daily_chart || [];
  const countries = (stats?.users_by_country || []).slice(0, 6);
  const users = stats?.total_users || 0;
  const txs = stats?.total_transactions || 0;
  const pending = stats?.pending_transactions || 0;

  return (
    <div className="pulse-frame space-y-4" data-testid="pulse-hero">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-bold">Bonjour, {(user?.name || '').split(' ')[0]} !</p>
          <p className="text-xs text-muted-foreground">{pending > 0 ? `${pending} transaction(s) en attente de validation` : 'Aucune transaction en attente'}</p>
        </div>
        {pending > 0 && <button type="button" onClick={onSeePending} className="rounded-full bg-primary text-primary-foreground text-xs px-4 py-2">Valider</button>}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="pulse-card">
          <p className="text-sm font-semibold mb-2">Répartition des transactions</p>
          <div className="relative h-40">
            <ResponsiveContainer><PieChart><Pie data={types.length ? types : [{ type: '-', count: 1 }]} dataKey="count" nameKey="type" innerRadius={48} outerRadius={68} stroke="none" paddingAngle={3}>
              {(types.length ? types : [0]).map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}</Pie></PieChart></ResponsiveContainer>
            <span className="absolute inset-0 flex items-center justify-center text-2xl font-extrabold">{top ? `${pct(top.count, totalTypes)}%` : '0%'}</span>
          </div>
          <div className="flex flex-wrap gap-3 justify-center text-[10px] text-muted-foreground">
            {types.slice(0, 4).map((t, i) => <span key={t.type} className="inline-flex items-center gap-1 capitalize"><i className="w-2 h-2 rounded-full" style={{ background: COLORS[i % COLORS.length] }} />{t.type}</span>)}
          </div>
        </div>
        <div className="pulse-card">
          <p className="text-sm font-semibold mb-2">Activité (transactions)</p>
          <div className="h-44"><ResponsiveContainer><LineChart data={daily}>
            <XAxis dataKey="label" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip />
            <Line type="monotone" dataKey="count" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} name="Transactions" />
            <Line type="monotone" dataKey="volume" stroke="hsl(45 95% 55%)" strokeWidth={2} dot={false} name="Volume" />
          </LineChart></ResponsiveContainer></div>
        </div>
        <div className="pulse-card">
          <p className="text-sm font-semibold mb-2">Utilisateurs par pays</p>
          <div className="h-44"><ResponsiveContainer><BarChart data={countries}>
            <XAxis dataKey="country" tick={{ fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip />
            <Bar dataKey="count" fill="hsl(var(--primary))" radius={[8, 8, 0, 0]} name="Utilisateurs" />
          </BarChart></ResponsiveContainer></div>
        </div>
      </div>

      <div className="pulse-card grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <div>
          <p className="text-xs text-muted-foreground">Volume des 30 derniers jours</p>
          <p className="text-6xl font-extrabold tracking-tight">${(stats?.volume_30d || 0).toLocaleString()}</p>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <Bar3 label="Utilisateurs" value={users} ratio={100} color="hsl(45 95% 50%)" />
          <Bar3 label="Transactions" value={txs} ratio={pct(txs, Math.max(users, txs))} color="hsl(var(--primary))" />
          <Bar3 label="En attente" value={pending} ratio={pct(pending, txs)} color="hsl(140 45% 50%)" />
        </div>
      </div>
    </div>
  );
}
