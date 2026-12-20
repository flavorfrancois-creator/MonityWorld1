import { useState, useEffect, useCallback } from 'react';
import API from '../../utils/api';
import { toast } from 'sonner';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { describePricing } from '../../components/EcommerceServicePanel';

const TABS = [['requests', 'Demandes'], ['pricing', 'Tarification'], ['sites', 'Sites & facturation'], ['charter', 'Charte']];
const EMPTY = { mode: 'per_tx', currency: 'USD', fixed_fee: 0, unit_fee: 0, tiers: [], mixed_order: 'per_tx_first' };

export default function AdminEcommerceService() {
  const [tab, setTab] = useState('requests');
  const [requests, setRequests] = useState([]);
  const [pricing, setPricing] = useState([]);
  const [sites, setSites] = useState([]);
  const [countries, setCountries] = useState([]);
  const [country, setCountry] = useState('*');
  const [form, setForm] = useState(EMPTY);
  const [charter, setCharter] = useState('');

  const load = useCallback(async () => {
    try {
      const [r, p, s, c, ch] = await Promise.all([
        API.get('/admin/ecommerce-service/requests'),
        API.get('/admin/ecommerce-service/pricing'),
        API.get('/admin/ecommerce-service/sites'),
        API.get('/countries').catch(() => ({ data: [] })),
        API.get('/ecommerce-service/charter'),
      ]);
      setRequests(r.data.requests);
      setPricing(p.data.pricing);
      setSites(s.data.sites);
      setCountries(Array.isArray(c.data) ? c.data : c.data.countries || []);
      setCharter(ch.data.text);
    } catch (e) {
      toast.error('Erreur de chargement');
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const act = async (fn, ok) => {
    try {
      await fn();
      toast.success(ok);
      load();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Erreur');
    }
  };

  const review = (r, approve) => {
    const note = approve ? null : window.prompt('Motif du rejet (optionnel)') ;
    if (!approve && note === null) return;
    act(() => API.post(`/admin/ecommerce-service/requests/${r.id}/review`, { approve, note }), approve ? 'Approuvée' : 'Rejetée');
  };

  const selectCountry = (code) => {
    setCountry(code);
    const existing = pricing.find(p => p.country === code);
    setForm(existing ? { ...EMPTY, ...existing } : EMPTY);
  };

  const num = (v) => (v === '' ? 0 : parseFloat(v));
  const setTier = (i, key, v) => setForm(f => ({ ...f, tiers: f.tiers.map((t, j) => j === i ? { ...t, [key]: num(v) } : t) }));

  const savePricing = () => act(() => API.put(`/admin/ecommerce-service/pricing/${country}`, {
    mode: form.mode, currency: form.currency, fixed_fee: form.fixed_fee, unit_fee: form.unit_fee,
    tiers: form.tiers.map(t => ({ from_count: t.from_count, to_count: t.to_count, fee: t.fee })),
    mixed_order: form.mixed_order,
  }), 'Tarification enregistrée');

  const showPerTx = form.mode === 'per_tx' || form.mode === 'mixed';
  const showTiers = form.mode === 'tiers' || form.mode === 'mixed';

  return (
    <div className="space-y-6" data-testid="admin-ecommerce-service">
      <h1 className="text-2xl font-bold text-foreground">Service Liens E-commerce</h1>
      <div className="flex gap-2 border-b border-border pb-2">
        {TABS.map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)}
            className={`px-4 py-2 rounded-t-lg font-medium ${tab === k ? 'bg-primary/10 text-primary border-b-2 border-primary' : 'text-muted-foreground hover:text-foreground'}`}>
            {label}{k === 'requests' && requests.filter(r => r.status === 'pending').length > 0 ? ` (${requests.filter(r => r.status === 'pending').length})` : ''}
          </button>
        ))}
      </div>

      {tab === 'requests' && (
        <div className="space-y-3">
          {requests.length === 0 && <p className="text-muted-foreground">Aucune demande.</p>}
          {requests.map(r => (
            <div key={r.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium text-foreground">{r.site_url}</div>
                <div className="text-xs text-muted-foreground">
                  {r.user_name} · {r.user_phone} · {r.country} · {[r.use_receive && 'réception', r.use_send && 'envoi'].filter(Boolean).join(' + ')}
                </div>
                {r.note && <div className="text-xs text-muted-foreground">« {r.note} »</div>}
              </div>
              {r.status === 'pending' ? (
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => review(r, true)}>Approuver</Button>
                  <Button size="sm" variant="outline" onClick={() => review(r, false)}>Rejeter</Button>
                </div>
              ) : <span className="text-sm text-muted-foreground">{r.status === 'approved' ? 'Approuvée' : 'Rejetée'}</span>}
            </div>
          ))}
        </div>
      )}

      {tab === 'pricing' && (
        <div className="grid md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <select value={country} onChange={(e) => selectCountry(e.target.value)}
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground">
              <option value="*">Tous les pays (par défaut)</option>
              {countries.map(c => <option key={c.code} value={c.code}>{c.name || c.code}</option>)}
            </select>
            {pricing.map(p => (
              <div key={p.country} className="text-xs bg-card border border-border rounded-lg p-2 text-muted-foreground">
                <b className="text-foreground">{p.country === '*' ? 'Défaut' : p.country}</b> — {describePricing(p)}
              </div>
            ))}
          </div>
          <div className="bg-card border border-border rounded-xl p-4 space-y-3">
            <select value={form.mode} onChange={(e) => setForm({ ...form, mode: e.target.value })}
              className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground">
              <option value="per_tx">1 — Frais fixe + (coût × nb transactions)</option>
              <option value="tiers">2 — Frais fixe par plage de transactions</option>
              <option value="mixed">3 — Mixte (1 + 2, cumulés)</option>
            </select>
            <Input placeholder="Devise" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} />
            {showPerTx && (
              <div className="grid grid-cols-2 gap-2">
                <Input type="number" placeholder="Frais fixe / mois" value={form.fixed_fee} onChange={(e) => setForm({ ...form, fixed_fee: num(e.target.value) })} />
                <Input type="number" placeholder="Coût par transaction" value={form.unit_fee} onChange={(e) => setForm({ ...form, unit_fee: num(e.target.value) })} />
              </div>
            )}
            {showTiers && (
              <div className="space-y-2">
                {form.tiers.map((t, i) => (
                  <div key={i} className="grid grid-cols-4 gap-2">
                    <Input type="number" placeholder="De" value={t.from_count} onChange={(e) => setTier(i, 'from_count', e.target.value)} />
                    <Input type="number" placeholder="À" value={t.to_count} onChange={(e) => setTier(i, 'to_count', e.target.value)} />
                    <Input type="number" placeholder="Coût/mois" value={t.fee} onChange={(e) => setTier(i, 'fee', e.target.value)} />
                    <Button size="sm" variant="outline" onClick={() => setForm(f => ({ ...f, tiers: f.tiers.filter((_, j) => j !== i) }))}>✕</Button>
                  </div>
                ))}
                <Button size="sm" variant="outline" onClick={() => {
                  const last = form.tiers[form.tiers.length - 1];
                  setForm(f => ({ ...f, tiers: [...f.tiers, { from_count: last ? last.to_count + 1 : 1, to_count: last ? last.to_count + 100 : 100, fee: 0 }] }));
                }}>+ Plage</Button>
                <p className="text-xs text-muted-foreground">Au-delà de la dernière plage, la plus haute s'applique.</p>
              </div>
            )}
            {form.mode === 'mixed' && (
              <select value={form.mixed_order} onChange={(e) => setForm({ ...form, mixed_order: e.target.value })}
                className="w-full bg-secondary border border-border rounded-lg px-3 py-2 text-foreground">
                <option value="per_tx_first">Ordre : (1) fixe + unitaire d'abord, puis (2) plages</option>
                <option value="tiers_first">Ordre : (2) plages d'abord, puis (1) fixe + unitaire</option>
              </select>
            )}
            <Button onClick={savePricing}>Enregistrer pour {country === '*' ? 'tous les pays' : country}</Button>
          </div>
        </div>
      )}

      {tab === 'sites' && (
        <div className="space-y-3">
          <Button size="sm" variant="outline" onClick={() => act(() => API.post('/admin/ecommerce-service/settle'), 'Facturation exécutée')}>Lancer la facturation</Button>
          {sites.map(s => (
            <div key={s.id} className="bg-card border border-border rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-medium text-foreground">{s.site_host} <span className="text-xs text-muted-foreground">({s.status}{s.suspended_reason ? ` : ${s.suspended_reason}` : ''})</span></div>
                <div className="text-xs text-muted-foreground">
                  {s.user_name} · {s.country} · ce mois : {s.current_count} tx{s.current_cost ? ` → ${s.current_cost.total} ${s.current_cost.currency}` : ''} · impayées : {s.unpaid_count}
                </div>
              </div>
              {s.status === 'suspended'
                ? <Button size="sm" onClick={() => act(() => API.post(`/admin/ecommerce-service/sites/${s.id}/unsuspend`), 'Réactivé')}>Réactiver</Button>
                : <Button size="sm" variant="outline" onClick={() => act(() => API.post(`/admin/ecommerce-service/sites/${s.id}/suspend`, { reason: 'admin' }), 'Suspendu')}>Suspendre</Button>}
            </div>
          ))}
        </div>
      )}

      {tab === 'charter' && (
        <div className="space-y-3">
          <textarea value={charter} onChange={(e) => setCharter(e.target.value)} rows={14}
            className="w-full bg-secondary border border-border rounded-lg p-3 text-foreground text-sm" />
          <Button onClick={() => act(() => API.put('/admin/ecommerce-service/charter', { text: charter }), 'Charte mise à jour')}>Publier la charte</Button>
        </div>
      )}
    </div>
  );
}
