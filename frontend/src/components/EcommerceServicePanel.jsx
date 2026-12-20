import { useState } from 'react';
import API from '../utils/api';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Input } from './ui/input';

const STATUS_LABELS = {
  pending: ['En attente', 'text-yellow-500'],
  approved: ['Approuvée', 'text-green-500'],
  rejected: ['Rejetée', 'text-red-500'],
  awaiting_charter: ['Charte à accepter', 'text-yellow-500'],
  active: ['Actif', 'text-green-500'],
  suspended: ['Suspendu', 'text-red-500'],
};

const REASONS = {
  other_site_usage: 'utilisation depuis un autre site',
  unpaid_invoice: 'facture impayée',
  admin: 'décision administrateur',
};

export function describePricing(p) {
  if (!p) return null;
  const parts = [];
  if (p.mode === 'per_tx' || p.mode === 'mixed') {
    parts.push(`${p.fixed_fee} ${p.currency} + ${p.unit_fee} ${p.currency} × transactions`);
  }
  if (p.mode === 'tiers' || p.mode === 'mixed') {
    parts.push(p.tiers.map(t => `${t.from_count}-${t.to_count}: ${t.fee} ${p.currency}/mois`).join(' ; '));
  }
  if (p.mode === 'mixed') {
    return parts.join(p.mixed_order === 'tiers_first' ? ' (plages) + (unitaire) ' : ' + ');
  }
  return parts.join('');
}

export default function EcommerceServicePanel({ service, onChange }) {
  const [siteUrl, setSiteUrl] = useState('');
  const [useReceive, setUseReceive] = useState(true);
  const [useSend, setUseSend] = useState(false);
  const [note, setNote] = useState('');
  const [charterFor, setCharterFor] = useState(null);
  const [agree, setAgree] = useState(false);

  const submit = async () => {
    if (!siteUrl.trim()) return toast.error("Adresse du site requise");
    try {
      await API.post('/ecommerce-service/requests', {
        site_url: siteUrl.trim(), use_receive: useReceive, use_send: useSend, note: note.trim() || null,
      });
      toast.success('Demande envoyée pour approbation');
      setSiteUrl(''); setNote('');
      onChange();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Erreur');
    }
  };

  const accept = async () => {
    try {
      await API.post(`/ecommerce-service/sites/${charterFor.id}/accept-charter`);
      toast.success('Charte acceptée, service actif');
      setCharterFor(null); setAgree(false);
      onChange();
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Erreur');
    }
  };

  const payInvoices = async (site) => {
    try {
      await API.post(`/ecommerce-service/sites/${site.id}/pay-invoices`);
      toast.success('Factures réglées');
    } catch (e) {
      toast.error(e.response?.data?.detail || 'Erreur');
    }
    onChange();
  };

  const badge = (key) => {
    const [label, cls] = STATUS_LABELS[key] || [key, ''];
    return <span className={`text-xs font-medium ${cls}`}>{label}</span>;
  };

  return (
    <div className="space-y-6" data-testid="ecommerce-service-panel">
      <div className="bg-card border border-border rounded-xl p-4 space-y-1">
        <h3 className="font-semibold text-foreground">Tarification de votre pays</h3>
        <p className="text-sm text-muted-foreground">
          {service.pricing ? describePricing(service.pricing) : "Une grille standard (frais fixe + coût par transaction) sera créée à votre première demande."}
        </p>
        <p className="text-xs text-muted-foreground">
          Les liens de réception et d'envoi d'un même site sont regroupés dans un paiement unique, facturé chaque mois sur votre portefeuille. Seules les transactions abouties sont comptées.
        </p>
      </div>

      <div className="bg-card border border-border rounded-xl p-4 space-y-3">
        <h3 className="font-semibold text-foreground">Demander le service pour un site</h3>
        <Input placeholder="https://monsite.com" value={siteUrl} onChange={(e) => setSiteUrl(e.target.value)} data-testid="service-site-url" />
        <div className="flex gap-4 text-sm text-foreground">
          <label className="flex items-center gap-2"><input type="checkbox" checked={useReceive} onChange={(e) => setUseReceive(e.target.checked)} /> Recevoir de l'argent</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={useSend} onChange={(e) => setUseSend(e.target.checked)} /> Envoyer de l'argent</label>
        </div>
        <Input placeholder="Message pour l'administrateur (optionnel)" value={note} onChange={(e) => setNote(e.target.value)} />
        <Button onClick={submit} data-testid="service-submit">Envoyer la demande</Button>
      </div>

      <div className="space-y-3">
        <h3 className="font-semibold text-foreground">Mes sites</h3>
        {service.sites.length === 0 && <p className="text-sm text-muted-foreground">Aucun site approuvé.</p>}
        {service.sites.map(site => (
          <div key={site.id} className="bg-card border border-border rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-medium text-foreground">{site.site_host}</span>
              {badge(site.status)}
            </div>
            <div className="text-xs text-muted-foreground">
              Services : {[site.use_receive && 'réception', site.use_send && 'envoi'].filter(Boolean).join(' + ')}
              {' · '}Liens créés : {site.links.length ? site.links.join(', ') : 'aucun'}
            </div>
            {site.status === 'suspended' && (
              <div className="text-xs text-red-500">Suspendu : {REASONS[site.suspended_reason] || site.suspended_reason}</div>
            )}
            {site.current_cost && (
              <div className="text-xs text-muted-foreground">
                {site.current_period} : {site.current_count} transaction(s) → {site.current_cost.total} {site.current_cost.currency}
              </div>
            )}
            {site.status === 'awaiting_charter' && (
              <Button size="sm" onClick={() => setCharterFor(site)} data-testid="service-charter">Lire et accepter la charte</Button>
            )}
            {site.unpaid_invoices?.length > 0 && (
              <Button size="sm" variant="outline" onClick={() => payInvoices(site)}>
                Régler {site.unpaid_invoices.length} facture(s) impayée(s)
              </Button>
            )}
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <h3 className="font-semibold text-foreground">Mes demandes</h3>
        {service.requests.map(r => (
          <div key={r.id} className="flex items-center justify-between text-sm bg-card border border-border rounded-lg px-3 py-2">
            <span className="text-foreground">{r.site_host}</span>
            <span>{badge(r.status)}{r.review_note ? <span className="text-xs text-muted-foreground"> — {r.review_note}</span> : null}</span>
          </div>
        ))}
      </div>

      {charterFor && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4">
          <div className="bg-card border border-border rounded-xl p-5 max-w-lg w-full space-y-3">
            <h3 className="font-semibold text-foreground">Charte et conditions d'utilisation</h3>
            <pre className="whitespace-pre-wrap text-sm text-muted-foreground max-h-80 overflow-y-auto">{service.charter?.text}</pre>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              J'ai lu et j'accepte la charte et les conditions d'utilisation
            </label>
            <div className="flex gap-2 justify-end">
              <Button variant="outline" onClick={() => { setCharterFor(null); setAgree(false); }}>Annuler</Button>
              <Button disabled={!agree} onClick={accept}>Accepter</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
