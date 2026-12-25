import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { ChevronLeft, ChevronRight, ArrowRight } from 'lucide-react';

const DAYS = ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'];
const imageUrl = (p) => (p ? (p.startsWith('http') ? p : `${process.env.REACT_APP_BACKEND_URL || ''}${p}`) : undefined);

function Calendar() {
  const [cur, setCur] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1); });
  const today = new Date();
  const first = cur.getDay();
  const count = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
  const cells = [...Array(first).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const isToday = (d) => d && d === today.getDate() && cur.getMonth() === today.getMonth() && cur.getFullYear() === today.getFullYear();
  return (
    <div className="glass-card p-4" data-testid="glass-calendar">
      <div className="flex items-center justify-between mb-3 text-sm font-medium">
        <button type="button" aria-label="Mois précédent" onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() - 1, 1))}><ChevronLeft size={16} /></button>
        <span className="capitalize">{cur.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })}</span>
        <button type="button" aria-label="Mois suivant" onClick={() => setCur(new Date(cur.getFullYear(), cur.getMonth() + 1, 1))}><ChevronRight size={16} /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[10px] text-muted-foreground mb-1">{DAYS.map(d => <span key={d}>{d}</span>)}</div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
        {cells.map((d, i) => (
          <span key={i} className={`mx-auto w-7 h-7 flex items-center justify-center rounded-full ${isToday(d) ? 'bg-primary text-primary-foreground font-bold' : ''}`}>{d || ''}</span>
        ))}
      </div>
    </div>
  );
}

// Design « Glass » : salutation, horloge, profil, calendrier et listes (données réelles).
export default function GlassHero({ stats, pendingTxs = [], onSeePending, onOpenAccount }) {
  const { user } = useAuth();
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  const types = stats?.tx_by_type || [];
  const countries = stats?.users_by_country || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5" data-testid="glass-hero">
      <div className="lg:col-span-9 flex items-end justify-between flex-wrap gap-3">
        <h2 className="text-2xl font-light">Bonjour <span className="font-semibold">{(user?.name || '').split(' ')[0]}</span>, bon retour !</h2>
        <div className="text-right">
          <p className="text-3xl font-light tabular-nums">{now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</p>
          <p className="text-xs text-muted-foreground uppercase">{now.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })}</p>
        </div>
      </div>
      <div className="lg:col-span-3" />

      <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="glass-card p-5 text-center">
          <p className="text-[10px] uppercase text-muted-foreground">Aperçu du compte</p>
          <div className="mx-auto mt-3 w-24 h-24 rounded-full p-1 border-4 border-primary/50 overflow-hidden">
            {user?.profile_image
              ? <img src={imageUrl(user.profile_image)} alt="" className="w-full h-full rounded-full object-cover" />
              : <div className="w-full h-full rounded-full bg-primary/20 flex items-center justify-center text-xl font-bold">{(user?.name || '?').slice(0, 2).toUpperCase()}</div>}
          </div>
          <p className="mt-2 font-semibold">{user?.name}</p>
          <p className="text-xs text-muted-foreground truncate">{user?.email}</p>
          <button type="button" onClick={onOpenAccount} className="mt-3 w-full rounded-xl bg-primary/15 text-primary text-xs py-2">Modifier le compte</button>
        </div>
        <div className="glass-card p-5 md:col-span-2 grid grid-cols-3 gap-3 content-center text-center">
          {[['Utilisateurs', stats?.total_users], ['Transactions', stats?.total_transactions], ['En attente', stats?.pending_transactions]].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-primary/10 py-5"><p className="text-2xl font-bold">{(v || 0).toLocaleString()}</p><p className="text-xs text-muted-foreground">{l}</p></div>
          ))}
          <div className="col-span-3 rounded-2xl bg-primary/10 py-4"><p className="text-xs text-muted-foreground">Volume 30 jours</p><p className="text-2xl font-bold">${(stats?.volume_30d || 0).toLocaleString()}</p></div>
        </div>

        <div className="glass-card p-5 md:col-span-2">
          <div className="flex justify-between text-sm mb-3"><span className="font-semibold">Transactions en attente</span>
            <button type="button" onClick={onSeePending} className="text-xs text-primary inline-flex items-center gap-1">Voir tout <ArrowRight size={12} /></button></div>
          {pendingTxs.length === 0 && <p className="text-xs text-muted-foreground">Aucune transaction en attente.</p>}
          <ul className="space-y-3">
            {pendingTxs.slice(0, 4).map(tx => (
              <li key={tx.id} className="text-sm"><span className="inline-block w-2 h-2 rounded-full bg-primary mr-2" />
                <span className="font-medium">{tx.sender_name || 'Système'} → {tx.receiver_name}</span>
                <p className="text-xs text-muted-foreground ml-4">{tx.amount} {tx.currency} · {new Date(tx.created_at).toLocaleDateString('fr-FR')}</p></li>
            ))}
          </ul>
        </div>
        <div className="glass-card p-5">
          <p className="font-semibold text-sm mb-3">{types.length ? 'Types de transactions' : 'Utilisateurs par pays'}</p>
          <ul className="space-y-3 text-sm">
            {(types.length ? types.map(t => [t.type, t.count]) : countries.map(c => [c.country || c._id, c.count])).slice(0, 4).map(([k, v]) => (
              <li key={k} className="flex justify-between"><span className="capitalize">{k}</span><span className="rounded-full bg-primary/15 text-primary px-2 text-xs">{v}</span></li>
            ))}
          </ul>
        </div>
      </div>

      <div className="lg:col-span-3"><Calendar /></div>
    </div>
  );
}
