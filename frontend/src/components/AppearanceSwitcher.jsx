import { useState } from 'react';
import { Palette, Check } from 'lucide-react';
import { Button } from './ui/button';
import { Popover, PopoverContent, PopoverTrigger } from './ui/popover';
import { INTERFACES, ACCENTS, loadAppearance, saveAppearance } from '../utils/appearance';

export default function AppearanceSwitcher() {
  const [value, setValue] = useState(loadAppearance);

  const update = (patch) => {
    const next = { ...value, ...patch };
    setValue(next);
    saveAppearance(next);
  };

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" title="Interface et couleurs" data-testid="appearance-btn">
          <Palette size={18} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 space-y-4">
        <div>
          <p className="text-sm font-semibold mb-2">Interface</p>
          <div className="grid grid-cols-2 gap-2">
            {INTERFACES.map(i => (
              <button
                key={i.id}
                type="button"
                onClick={() => update({ interface: i.id })}
                data-testid={`interface-${i.id}`}
                className={`text-left rounded-lg border p-2 text-xs transition-colors ${value.interface === i.id ? 'border-primary bg-primary/10' : 'border-border hover:bg-accent'}`}
              >
                <span className="font-medium flex items-center justify-between">
                  {i.label}{value.interface === i.id && <Check size={12} />}
                </span>
                <span className="text-muted-foreground">{i.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-sm font-semibold mb-2">Couleur</p>
          <div className="flex gap-3">
            {ACCENTS.map(a => (
              <button
                key={a.id}
                type="button"
                title={a.label}
                onClick={() => update({ accent: a.id })}
                data-testid={`accent-${a.id}`}
                className={`w-9 h-9 rounded-full flex items-center justify-center border-2 ${value.accent === a.id ? 'border-foreground' : 'border-transparent'}`}
                style={{ background: a.swatch }}
              >
                {value.accent === a.id && <Check size={14} className="text-white" />}
              </button>
            ))}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
