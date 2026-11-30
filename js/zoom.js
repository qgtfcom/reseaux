// Zoom de la page affichée (pas de tout Cockpit) : un seul réglage, gardé quand on change d'onglet et d'une visite à l'autre.
export const PALIERS = [30, 40, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300];
export const MIN = PALIERS[0], MAX = PALIERS[PALIERS.length - 1];
// Accepte « 135 », « 135 % », « 1,35 » (= 135 %) ; hors limites on borne ; illisible → 100.
export const lire = (v) => {
  let t = String(v ?? '').replace(',', '.').replace('%', '').trim(); if (!/^\d+(\.\d+)?$/.test(t)) return 100;
  let n = Number(t); if (n > 0 && n <= 3 && String(v).includes('.') || (n > 0 && n <= 3 && String(v).includes(','))) n *= 100;
  return Math.max(MIN, Math.min(MAX, Math.round(n)));
};
export const clean = (v) => (Number.isFinite(Number(v)) && Number(v) >= MIN && Number(v) <= MAX ? Math.round(Number(v)) : 100);
export const pas = (v, sens) => { const z = clean(v); return sens > 0 ? (PALIERS.find((p) => p > z) ?? MAX) : ([...PALIERS].reverse().find((p) => p < z) ?? MIN); };
export const style = (v) => (clean(v) === 100 ? '' : ` style="zoom:${clean(v) / 100}"`);
export function controle(v) {
  const z = clean(v);
  return `<span class="zoomctl noprint" role="group" aria-label="Zoom de la page"><button type="button" data-act="zoom-out" aria-label="Dézoomer la page" title="Dézoomer"${z <= MIN ? ' disabled' : ''}>−</button><input class="zoompct" type="text" inputmode="numeric" pattern="[0-9]*" value="${z}" data-zoomset="1" aria-label="Zoom en pourcentage : touche pour écrire une valeur" title="Touche pour écrire un pourcentage"><span class="zoomsign" aria-hidden="true">%</span><button type="button" data-act="zoom-in" aria-label="Zoomer la page" title="Zoomer"${z >= MAX ? ' disabled' : ''}>+</button>${z === 100 ? '' : '<button type="button" data-act="zoom-reset" aria-label="Revenir à 100 %" title="Revenir à 100 %">↺</button>'}</span>`;
}
