export const INTERFACES = [
  { id: 'sombre', label: 'Sombre', desc: 'Interface classique' },
  { id: 'clair', label: 'Clair', desc: 'Fond clair, plein jour' },
  { id: 'compact', label: 'Compact', desc: 'Plus d\'infos à l\'écran' },
  { id: 'confort', label: 'Confort', desc: 'Texte plus grand' },
];

export const ACCENTS = [
  { id: 'vert', label: 'Vert', swatch: 'hsl(142 71% 45%)' },
  { id: 'bleu', label: 'Bleu', swatch: 'hsl(217 91% 60%)' },
  { id: 'violet', label: 'Violet', swatch: 'hsl(262 83% 62%)' },
  { id: 'orange', label: 'Orange', swatch: 'hsl(25 95% 53%)' },
];

const KEY = 'monity_appearance';
const DEFAULTS = { interface: 'sombre', accent: 'vert' };

export function loadAppearance() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      interface: INTERFACES.some(i => i.id === v.interface) ? v.interface : DEFAULTS.interface,
      accent: ACCENTS.some(a => a.id === v.accent) ? v.accent : DEFAULTS.accent,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function applyAppearance(a) {
  const el = document.documentElement;
  el.setAttribute('data-interface', a.interface);
  el.setAttribute('data-accent', a.accent);
}

export function saveAppearance(a) {
  localStorage.setItem(KEY, JSON.stringify(a));
  applyAppearance(a);
}
