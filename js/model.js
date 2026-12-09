// Modèle de données, règles par défaut et import depuis l'ancienne appli « Pilote Réseaux » (artefact Claude).
import * as DB from './db.js';

export const NETS = {
  facebook:  { l: 'Facebook',  c: '#1877f2', publier: 'https://business.facebook.com/latest/home' },
  instagram: { l: 'Instagram', c: '#c13584', publier: 'https://business.facebook.com/latest/home' },
  tiktok:    { l: 'TikTok',    c: '#111111', publier: 'https://www.tiktok.com/tiktokstudio/upload' },
  whatsapp:  { l: 'WhatsApp',  c: '#25d366', publier: 'https://web.whatsapp.com/' },
  linkedin:  { l: 'LinkedIn',  c: '#0a66c2', publier: 'https://www.linkedin.com/feed/' },
};
export const JOURS = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];
export const STATUTS = { idee: 'Idée', a_creer: 'En production', a_valider: 'À valider', a_refaire: 'À refaire', pret: 'Validé', programme: 'Programmé', publie: 'Publié' };
/** Metricool (plan gratuit : une marque par compte Metricool). Adresse de la planification de chaque société ; modifiable dans Sociétés › Réseaux. */
export const METRICOOL_DEFAUT = {
  'biz-solarbat': 'https://app.metricool.com/planner?blogId=8142474&userId=6405754',
  'biz-3ccshop': 'https://app.metricool.com/planner?blogId=8513704&userId=6727045',
};
export const metricoolUrl = s => (s && ((s.liensReseaux || {}).metricool || METRICOOL_DEFAUT[s.id])) || '';

export const ROLES_DOSSIER = { sources: 'Photos / vidéos SOURCES', enregistrement: "ENREGISTREMENT des fichiers produits", musiques: 'MUSIQUES', archives: 'ARCHIVES (ZIP mensuels des posts publiés)' };
export const POLICES = ['Montserrat', 'Poppins', 'Bebas Neue', 'Oswald', 'Anton', 'Inter', 'Roboto', 'Lato', 'Playfair Display', 'Bricolage Grotesque', 'Arial', 'Georgia'];

const CREER = "Média manquant : si on n'a pas la vidéo ou la photo qui correspond au thème du post, on la crée (montage, visuel, motion design). Un média créé n'est jamais présenté comme un vrai chantier ou un vrai client.";
const RYTHME = 'Rythme de fabrication : les visuels (carrousels, Stories) sont construits par exemple le lundi et le mardi ; les vidéos le mercredi ou le jeudi, selon les semaines.';
export const REGLES_DEFAUT = [
  'Le texte est toujours placé EN BAS de l\'image ou de la vidéo, sans cadre ni forme colorée.',
  'Aucun visage de face (vues de dos et mains acceptées).',
  'Le cutter ne reste jamais plus d\'une demi-seconde à l\'écran (idéalement aucun plan cutter). Montrer plutôt le décapeur thermique.',
  'Plaques d\'immatriculation et inscriptions de t-shirts : toujours floutées.',
  'Jamais de faux avant/après, de faux avis ni de fausse réaction client.',
  'Un média généré n\'est jamais présenté comme un vrai chantier ou une vraie réalisation.',
  'Musique : uniquement celle du dossier Musiques, passage différent à chaque vidéo, volume bas, avec fondu. Jamais de musique synthétique douce.',
  RYTHME,
  CREER,
].map((texte, i) => ({ id: 'g' + (i + 1), texte, actif: true }));

export const VISIBILITE_DEFAUT = "Accroche forte dans les 2 premières secondes (résultat, question directe ou erreur courante, jamais de bonjour ni de logo au début) ; vidéos de 15 à 30 s avec un plan toutes les 2 à 3 s et des sous-titres incrustés ; donner une raison d'enregistrer ou de partager (astuce utile, liste, « envoie ça à… ») ; terminer chaque texte par une question qui appelle un commentaire ; glisser des mots-clés locaux (métier + ville) dans le texte et à l'oral ; pas de lien externe dans le texte Facebook ; pour TikTok, suggérer un type de son tendance à choisir dans l'appli ; pour LinkedIn, ton professionnel et concret, orienté entreprises, gestionnaires de bâtiments et collectivités, 3 à 4 hashtags maximum. Dans chaque script, indique l'accroche, le texte à l'écran et la durée de chaque plan.";

export const REGLES_SOCIETE_DEFAUT = {
  'biz-solarbat': ['Ne jamais citer les marques des produits utilisés (films, stores, laques), ni dans les textes ni sur les visuels.'],
};
export const DOSSIERS_DEFAUT = {
  'biz-3ccshop': [
    { role: 'sources', nom: 'Media 3CC.shop (pCloud)', indic: 'P:\\Dossier pro\\3CC.shop\\Media 3CC.shop' },
    { role: 'enregistrement', nom: 'QGTScom › Réseaux sociaux › 3CC Shop', indic: 'Disque G: (Google Drive pour ordinateur)' },
    { role: 'enregistrement', nom: 'Cet ordinateur › Réseaux › 3cc.shop', indic: 'Documents\\QG Tfcom\\Reseaux\\3cc.shop' },
    { role: 'musiques', nom: 'My Music (pCloud)', indic: 'Dossier Musiques fourni par le gérant' },
  ],
  'biz-solarbat': [
    { role: 'sources', nom: 'Media Solarbat (pCloud)', indic: 'P:\\Dossier pro\\SolarBat\\Media Solarbat' },
    { role: 'sources', nom: 'Chantier Films solaires (pCloud)', indic: 'P:\\Dossier pro\\SolarBat\\Chantier Films solaires' },
    { role: 'enregistrement', nom: 'QGTScom › Réseaux sociaux › SolarBat', indic: 'Disque G: (Google Drive pour ordinateur)' },
    { role: 'enregistrement', nom: 'Cet ordinateur › Réseaux › Solar-Bat', indic: 'Documents\\QG Tfcom\\Reseaux\\Solar-Bat' },
    { role: 'musiques', nom: 'My Music (pCloud)', indic: 'Dossier Musiques fourni par le gérant' },
  ],
};

export const uid = (p = 'x') => p + Math.random().toString(36).slice(2, 8);

/** Complète une fiche société avec tous les champs du nouveau logiciel (sans rien perdre de l'ancienne). */
export function normalizeSociete(id, d = {}) {
  const s = {
    nom: '', domaine: '', zone: '', cible: '', ton: '', offres: '', eviter: '', consignes: '',
    couleur: '#2f54eb', couleur2: '', police: '', policeTexte: '', logo: '',
    reseaux: [], liensReseaux: {}, jours: [], heure: '10:00', postsParSemaine: 2,
    retours: [], regles: [], dossiers: [], contacts: [], musiques: [], modeles: {},
    waNumero: '', waAccueil: '', waAbsence: '', waRapides: '', veilleMots: [], liens: '',
    ...d,
  };
  // liens (ancien champ texte multi-lignes) -> liensReseaux
  if (!Object.keys(s.liensReseaux || {}).length && s.liens) {
    s.liens.split('\n').map(x => x.trim()).filter(Boolean).forEach(u => {
      const k = /facebook\./.test(u) ? 'facebook' : /instagram\./.test(u) ? 'instagram' : /tiktok\./.test(u) ? 'tiktok' : /linkedin\./.test(u) ? 'linkedin' : 'site';
      s.liensReseaux[k] = u;
    });
  }
  if (!s.regles.length && REGLES_SOCIETE_DEFAUT[id]) s.regles = REGLES_SOCIETE_DEFAUT[id].map(t => ({ id: uid('r'), texte: t, actif: true }));
  if (!s.dossiers.length && DOSSIERS_DEFAUT[id]) s.dossiers = DOSSIERS_DEFAUT[id].map(x => ({ id: uid('d'), ...x }));
  s.musiques = (s.musiques || []).map(m => ({ fichier: '', ...m }));
  return s;
}

export function newSocieteId(nom) {
  const slug = (nom || 'societe').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '').slice(0, 20) || 'societe';
  return 'biz-' + slug + '-' + Math.random().toString(36).slice(2, 5);
}

/** Atelier Surface (covering d'intérieur) : fiche créée une seule fois, d'après le site atelier-surface.solar-bat.fr. Modifiable ensuite dans Sociétés. */
export const LOGO_ATELIER_SURFACE = 'data:image/jpeg;base64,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';
export const ID_ATELIER_SURFACE = 'biz-ateliersurface';
export const FICHE_ATELIER_SURFACE = {
  nom: 'Atelier Surface',
  domaine: "Covering d'intérieur : pose de films adhésifs décoratifs (bois, pierre, marbre, béton, métal, couleur, cuir, paillettes) directement sur les surfaces existantes, sans démolition : cuisines, meubles, portes, murs, agencements. Plus de 100 finitions. Personnalisation jusqu'aux prises, luminaires et poignées.",
  zone: 'Strasbourg, Eurométropole, Alsace (Bas-Rhin et Haut-Rhin), Vosges ; Grand Est, possible au-delà',
  cible: "Professionnels : hôtellerie, bureaux, restaurants, commerces, architectes d'intérieur (priorité hôtellerie et bureaux). Particuliers : cuisines, meubles, rénovation sans travaux.",
  ton: "Direct, accessible et valorisant. Slogan : « Donnez de la personnalité à chaque surface. » Vouvoiement.",
  offres: "Devis gratuit (atelier-surface@solar-bat.fr, 03 45 16 61 50). Bibliothèque de finitions et simulateur sur le site : atelier-surface.solar-bat.fr.",
  eviter: "Ne jamais citer les marques des films utilisés (Coverstyl, 3M, etc.). Dire « Atelier Surface », jamais « Atelier Surface Covering » (covering = le métier, pas le nom). Pas de films pour vitrages (c'est Solar-Bat).",
  consignes: "Piliers de contenu : 1) transformations réelles de surfaces (cuisine, meuble, porte, mur) ; 2) finitions et matières (bois, pierre, marbre, béton, métal) ; 3) personnalisation jusqu'aux détails (prises, luminaires, poignées) ; 4) rénovation sans démolition : rapide, propre, économique ; 5) hôtellerie et bureaux : réalisations pour les pros ; 6) conseils d'entretien et de choix de finition.\nStyle visuel : sobre et moderne, fond sombre (#0d0d0e), grandes photos de surfaces, texte en bas de l'image.\nAppel à l'action : demander un devis gratuit ; mots-clés locaux (Strasbourg, Alsace) dans les textes.",
  couleur: '#0d0d0e', couleur2: '#ffffff', police: '', policeTexte: '', logo: LOGO_ATELIER_SURFACE,
  reseaux: ['facebook', 'instagram', 'tiktok'],
  liensReseaux: { site: 'https://atelier-surface.solar-bat.fr/' },
  jours: [1, 3], heure: '10:00', postsParSemaine: 2,
  veilleMots: ['covering cuisine', 'rénovation meuble adhésif', 'wrapping couleur', 'surface', 'covering hôtel', 'covering bureaux'],
  regles: [
    'Ne jamais citer les marques des films utilisés, ni dans les textes ni sur les visuels.',
    "Le nom de la société est « Atelier Surface » (jamais « Atelier Surface Covering »).",
    'Photos de vraies surfaces uniquement : pas de rendu ou de simulation présenté comme une réalisation.',
  ].map(t => ({ id: uid('r'), texte: t, actif: true })),
  dossiers: [
    { id: 'rec-G', role: 'enregistrement', nom: 'QGTScom › Réseaux sociaux › Atelier Surface', indic: 'Disque G: (Google Drive pour ordinateur)' },
    { id: 'rec-C', role: 'enregistrement', nom: 'Documents › QG Tfcom › Reseaux › Atelier-Surface', indic: 'Documents\\QG Tfcom\\Reseaux\\Atelier-Surface (disque C:)' },
    { id: 'mus-C', role: 'musiques', nom: 'My music (disque C:)', indic: 'Documents\\QG Tfcom\\Reseaux\\My music' },
  ],
};
/** Crée la fiche une seule fois (jamais recréée si Thomas la supprime). Retourne true si créée. */
export async function ensureAtelierSurface() {
  // 2e passage : ajoute le logo du site à la fiche déjà créée (une seule fois, seulement si elle n'a pas de logo)
  if (await DB.getMeta('seed-atelier-surface') && !(await DB.getMeta('seed-atelier-logo'))) {
    await DB.setMeta('seed-atelier-logo', new Date().toISOString());
    const d = await DB.getDoc('entreprises', ID_ATELIER_SURFACE);
    if (d && !(d.data || {}).logo) { await DB.saveDoc('entreprises', ID_ATELIER_SURFACE, { ...d.data, logo: LOGO_ATELIER_SURFACE, couleur: (d.data || {}).couleur || '#0d0d0e', majLe: new Date().toISOString() }); return true; }
    return false;
  }
  if (await DB.getMeta('seed-atelier-surface')) return false;
  await DB.setMeta('seed-atelier-logo', new Date().toISOString());
  await DB.setMeta('seed-atelier-surface', new Date().toISOString());
  if (await DB.getDoc('entreprises', ID_ATELIER_SURFACE)) return false;
  const existe = (await DB.listDocs('entreprises')).some(x => /atelier\s*surface/i.test((x.data || {}).nom || ''));
  if (existe) return false;
  await DB.saveDoc('entreprises', ID_ATELIER_SURFACE, normalizeSociete(ID_ATELIER_SURFACE, { ...FICHE_ATELIER_SURFACE, majLe: new Date().toISOString() }));
  return true;
}

export async function ensureParametres() {
  const rg = await DB.getDoc('parametres', 'regles');
  if (!rg) await DB.saveDoc('parametres', 'regles', { globales: REGLES_DEFAUT, visibilite: VISIBILITE_DEFAUT });
  else { const d = rg.data || rg; if (Array.isArray(d.globales)) { const manque = [RYTHME, CREER].filter(t => !d.globales.some(r => r.texte === t)); if (manque.length) await DB.saveDoc('parametres', 'regles', { ...d, globales: [...d.globales, ...manque.map((texte, i) => ({ id: 'g' + (d.globales.length + 1 + i) + 'r', texte, actif: true }))] }); } }
  if (!(await DB.getDoc('parametres', 'app'))) await DB.saveDoc('parametres', 'app', { retentionJours: 365, archiveStockage: 'both' });
}

/** Importe sociétés, posts et vidéos de l'ancienne appli depuis les fichiers JSON choisis sur l'ordinateur
 *  (entreprises.json, posts.json, videos.json). Ils ne sont JAMAIS publiés sur GitHub. Idempotent. */
export async function importerAncienneAppli({ files = [], force = false } = {}) {
  const get = async name => { const f = files.find(x => x.name.toLowerCase() === name); if (!f) return []; try { return JSON.parse(await f.text()); } catch { throw new Error('Fichier illisible : ' + name); } };
  if (!files.some(x => /^(entreprises|posts|videos)\.json$/i.test(x.name))) throw new Error('Choisis les fichiers entreprises.json, posts.json et videos.json du dossier « donnees-a-importer ».');
  const [ent, posts, vids] = await Promise.all([get('entreprises.json'), get('posts.json'), get('videos.json')]);
  const res = { societes: 0, posts: 0, videos: 0, ignores: 0 };
  for (const e of ent) {
    if (!force && await DB.getDoc('entreprises', e.id)) { res.ignores++; continue; }
    await DB.saveDoc('entreprises', e.id, normalizeSociete(e.id, e.data)); res.societes++;
  }
  for (const p of posts) {
    if (!force && await DB.getDoc('posts', p.id)) { res.ignores++; continue; }
    const d = { ...p.data };
    if (d.statut === 'publie' && !d.publieLe) d.publieLe = d.valideLe || (d.date ? d.date + 'T12:00:00.000Z' : new Date().toISOString());
    await DB.saveDoc('posts', p.id, d); res.posts++;
  }
  for (const v of vids) {
    if (!force && await DB.getDoc('videos', v.id)) { res.ignores++; continue; }
    await DB.saveDoc('videos', v.id, v.data); res.videos++;
  }
  await ensureParametres();
  await DB.setMeta('imported', new Date().toISOString());
  return res;
}
