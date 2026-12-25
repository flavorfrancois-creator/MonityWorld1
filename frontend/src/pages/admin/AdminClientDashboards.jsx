import { useEffect, useState, useCallback } from 'react';
import API from '../../utils/api';
import { toast } from 'sonner';
import { DASHBOARDS } from '../../utils/appearance';
import { Input } from '../../components/ui/input';

const label = (id) => DASHBOARDS.find(d => d.id === id)?.label || id;

// L'administrateur choisit le design du tableau de bord appliqué aux clients de chaque pays.
export default function AdminClientDashboards() {
  const [data, setData] = useState(null);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    try { setData((await API.get('/admin/country-dashboards')).data); }
    catch (e) { toast.error('Erreur de chargement'); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const save = async (code, design) => {
    setBusy(code);
    try {
      if (design) await API.put(`/admin/country-dashboards/${code}`, { design });
      else await API.delete(`/admin/country-dashboards/${code}`);
      toast.success('Design enregistré');
      await load();
    } catch (e) { toast.error(e?.response?.data?.detail || 'Échec de l\'enregistrement'); }
    finally { setBusy(''); }
  };

  if (!data) return <div className="skeleton h-40 w-full rounded-xl" />;
  const rows = data.countries.filter(c => `${c.name} ${c.code}`.toLowerCase().includes(search.toLowerCase()));

  return (
    <div className="space-y-5 max-w-3xl" data-testid="client-dashboards">
      <div>
        <h1 className="text-2xl font-bold">Dashboards clients</h1>
        <p className="text-sm text-muted-foreground">Choisissez le design du tableau de bord affiché aux clients de chaque pays. Les pays sans choix utilisent le design par défaut.</p>
      </div>
      <div className="pulse-card flex items-center justify-between gap-3">
        <div><p className="font-semibold">Design par défaut</p><p className="text-xs text-muted-foreground">Appliqué aux pays sans choix</p></div>
        <select className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={data.default} disabled={busy === 'ALL'}
                onChange={(e) => save('ALL', e.target.value)} data-testid="default-design">
          {data.designs.map(d => <option key={d} value={d}>{label(d)}</option>)}
        </select>
      </div>
      <Input placeholder="Rechercher un pays" value={search} onChange={(e) => setSearch(e.target.value)} />
      <div className="space-y-2">
        {rows.map(c => (
          <div key={c.code} className="pulse-card !p-3 flex items-center justify-between gap-3" data-testid={`country-design-${c.code}`}>
            <span className="text-sm font-medium">{c.flag} {c.name} <span className="text-muted-foreground">({c.code})</span></span>
            <select className="rounded-lg border border-border bg-background px-3 py-2 text-sm" value={c.design || ''} disabled={!c.editable || busy === c.code}
                    onChange={(e) => save(c.code, e.target.value)}>
              <option value="">Par défaut ({label(data.default)})</option>
              {data.designs.map(d => <option key={d} value={d}>{label(d)}</option>)}
            </select>
          </div>
        ))}
        {rows.length === 0 && <p className="text-sm text-muted-foreground">Aucun pays.</p>}
      </div>
    </div>
  );
}
