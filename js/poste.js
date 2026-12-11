// Pilote Réseaux : ouvre le bon profil Chrome (celui de la société) sur le réseau voulu, déjà connecté.
// Sur Windows, le lien « cockpit-wa:<société>/<réseau> » lance le fichier Ouvrir-WhatsApp.bat (dossier QG Tfcom),
// installé une fois avec Installer-WhatsApp-Cockpit.reg. Un profil Chrome par société sert à tous les réseaux.
const SLUGS = { solarbat: 'solar-bat', '3ccshop': '3cc-shop', concept3cc: 'concept-3cc', ateliersurface: 'atelier-surface' };
export const SITES = ['whatsapp', 'facebook', 'instagram', 'tiktok', 'metricool', 'linkedin'];

export const slugSociete = nom => SLUGS[String(nom || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '')] || '';
export const estWindows = (ua = '') => /Windows NT/i.test(String(ua)) && !/Mobile|Android|iPhone|iPad/i.test(String(ua));

/** Lien vers le profil de la société, ou '' (autre appareil, société inconnue, réseau non prévu) : on garde alors l'ancien comportement. */
export function lienPoste(nom, site, ua = typeof navigator !== 'undefined' ? navigator.userAgent : '') {
  const s = slugSociete(nom);
  return s && SITES.includes(site) && estWindows(ua) ? `cockpit-wa:${s}/${site}` : '';
}

/** Déclenche le lien sans quitter la page. */
export function lancer(lien) {
  const a = document.createElement('a');
  a.href = lien; a.rel = 'noopener'; a.style.display = 'none';
  document.body.appendChild(a); a.click(); a.remove();
}
