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

export const DASHBOARDS = [
  { id: 'classique', label: 'Classique', desc: 'Tableau de bord actuel, version adoucie' },
  { id: 'analytics', label: 'Analytics', desc: 'Carte vedette, anneau et barre latérale sombre' },
  { id: 'glass', label: 'Glass', desc: 'Verre lavande, salutation, calendrier et listes' },
  { id: 'pulse', label: 'Pulse', desc: 'Cadre violet, anneau, courbes et barres' },
  { id: 'pastel', label: 'Pastel', desc: 'Cartes pastel, courbes et histogrammes' },
  { id: 'cyber', label: 'Cyber', desc: 'Noir profond, jauge et cartes KPI' },
  { id: 'frost', label: 'Frost', desc: 'Verre givré, jauge et indicateurs' },
];

const KEY = 'monity_appearance';
const DEFAULTS = { interface: 'sombre', accent: 'vert', dashboard: 'classique', custom: null };

export function hexToHsl(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2;
  let h = 0, sat = 0;
  if (max !== min) {
    const d = max - min;
    sat = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
  }
  return { h: Math.round(h), s: Math.round(sat * 100), l: Math.round(l * 100) };
}

export function loadAppearance() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return {
      interface: INTERFACES.some(i => i.id === v.interface) ? v.interface : DEFAULTS.interface,
      accent: ACCENTS.some(a => a.id === v.accent) ? v.accent : DEFAULTS.accent,
      dashboard: DASHBOARDS.some(d => d.id === v.dashboard) ? v.dashboard : DEFAULTS.dashboard,
      custom: hexToHsl(v.custom) ? v.custom : null,
    };
  } catch {
    return { ...DEFAULTS };
  }
}

export function applyAppearance(a) {
  const el = document.documentElement;
  el.setAttribute('data-interface', a.interface);
  el.setAttribute('data-accent', a.accent);
  el.setAttribute('data-dashboard', a.dashboard || 'classique');
  const hsl = hexToHsl(a.custom);
  const props = ['--primary', '--primary-foreground', '--ring', '--primary-2'];
  if (hsl) {
    el.style.setProperty('--primary', `${hsl.h} ${hsl.s}% ${hsl.l}%`);
    el.style.setProperty('--primary-foreground', hsl.l > 60 ? '0 0% 8%' : '0 0% 100%');
    el.style.setProperty('--ring', `${hsl.h} ${hsl.s}% ${Math.max(hsl.l - 10, 10)}%`);
    el.style.setProperty('--primary-2', `${(hsl.h + 40) % 360} ${hsl.s}% ${hsl.l}%`);
  } else {
    props.forEach(pr => el.style.removeProperty(pr));
  }
}

export function saveAppearance(a) {
  localStorage.setItem(KEY, JSON.stringify(a));
  applyAppearance(a);
}
