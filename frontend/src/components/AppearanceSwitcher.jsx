import { useState } from 'react';
import { Check } from 'lucide-react';
import { INTERFACES, ACCENTS, DASHBOARDS, loadAppearance, saveAppearance } from '../utils/appearance';

// Choix de l'interface et de la couleur (affiché dans Profil / Mon compte).
export default function AppearanceSwitcher({ showDashboard = false }) {
  const [value, setValue] = useState(loadAppearance);

  const update = (patch) => {
    const next = { ...value, ...patch };
    setValue(next);
    saveAppearance(next);
  };

  return (
    <div className="space-y-4" data-testid="appearance-panel">
      <div>
        <p className="text-sm font-semibold mb-2">Interface</p>
        <div className="grid grid-cols-2 gap-2">
          {INTERFACES.map(i => (
            <button
              key={i.id}
              type="button"
              onClick={() => update({ interface: i.id })}
              data-testid={`interface-${i.id}`}
              className={`text-left rounded-lg border p-3 text-xs transition-colors ${value.interface === i.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
            >
              <span className="font-medium flex items-center justify-between text-sm">
                {i.label}{value.interface === i.id && <Check size={14} />}
              </span>
              <span className="text-muted-foreground">{i.desc}</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="text-sm font-semibold mb-2">Couleur</p>
        <div className="flex flex-wrap items-center gap-3">
          {ACCENTS.map(a => (
            <button
              key={a.id}
              type="button"
              title={a.label}
              onClick={() => update({ accent: a.id })}
              data-testid={`accent-${a.id}`}
              className={`w-10 h-10 rounded-full flex items-center justify-center border-2 ${value.accent === a.id ? 'border-foreground' : 'border-transparent'}`}
              style={{ background: a.swatch }}
            >
              {value.accent === a.id && <Check size={16} className="text-white" />}
            </button>
          ))}
          <label className="flex items-center gap-2 text-xs cursor-pointer" title="Couleur personnalisée">
            <input
              type="color"
              value={value.custom || '#22c55e'}
              onChange={(e) => update({ custom: e.target.value })}
              data-testid="accent-custom"
              className="w-10 h-10 rounded-full border-0 p-0 bg-transparent cursor-pointer"
            />
            Personnalisée
          </label>
          {value.custom && (
            <button type="button" className="text-xs underline text-muted-foreground" onClick={() => update({ custom: null })}>
              Réinitialiser
            </button>
          )}
        </div>
      </div>
      {showDashboard && (
        <div>
          <p className="text-sm font-semibold mb-2">Design du tableau de bord</p>
          <div className="grid grid-cols-2 gap-2">
            {DASHBOARDS.map(d => (
              <button
                key={d.id}
                type="button"
                onClick={() => update({ dashboard: d.id })}
                data-testid={`dashboard-${d.id}`}
                className={`text-left rounded-lg border p-3 text-xs transition-colors ${value.dashboard === d.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
              >
                <span className="font-medium flex items-center justify-between text-sm">
                  {d.label}{value.dashboard === d.id && <Check size={14} />}
                </span>
                <span className="text-muted-foreground">{d.desc}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
