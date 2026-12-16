// Écrans de la séance 2 : À valider, Planning (avec temps forts) et Publier (avec WhatsApp).
import * as DB from './db.js';
import * as IA from './ia.js';
import { NETS, STATUTS, JOURS, uid, metricoolUrl } from './model.js';
import { iso, addDays, monday, eventsIn } from './events.js';
import * as FS from './fs.js';
import * as M from './media.js';
import { ic } from './icons.js';
import { lienPoste, lancer } from './poste.js';
import * as Dictee from './dictee.js';

const urlOk = u => typeof u === 'string' && /^(https?:|data:|blob:)/i.test(u);
const QUICK = ['Plus court', 'Plus percutant', 'Plus pro', 'Ajouter la promo', "Moins d'emojis"];

export function createEcrans(c) {
  const { app, esc, toast, copy, canEdit, S, $, $$ } = c;
  const ui = app.ui = { filtre: 'all', statut: 'a_valider', capNet: {}, editing: null, focus: null, semaine: monday(new Date()), ev: null, pm: null };

  const soc = id => app.societes.find(s => s.id === id);
  const fmtJour = d => d ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' }) : '';
  const fmtCourt = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  const tri = (a, b) => (String(a.date) + (a.heure || '')).localeCompare(String(b.date) + (b.heure || ''));
  const visibles = () => app.posts.filter(p => soc(p.entrepriseId) && (ui.filtre === 'all' || p.entrepriseId === ui.filtre));
  const initiales = n => String(n || '?').replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
  const netsDe = p => (p.reseaux || []).filter(n => NETS[n]);
  const netOf = p => { const l = netsDe(p), x = ui.capNet[p.id]; return l.includes(x) ? x : (l.includes('instagram') ? 'instagram' : l[0] || 'instagram'); };
  const legende = (p, n) => { const h = n === 'linkedin' ? (p.hashtags || '').split(/\s+/).filter(Boolean).slice(0, 4).join(' ') : p.hashtags; return (p.textes?.[n] || '') + (h && n !== 'whatsapp' ? '\n\n' + h : ''); };
  const filtreHtml = () => `<select data-chg="filtre" aria-label="Société affichée"><option value="all">Toutes les sociétés</option>${app.societes.map(s => `<option value="${esc(s.id)}" ${ui.filtre === s.id ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select>`;
  const reseaux = p => `<span class="nets">${netsDe(p).map(n => `<span class="net" style="--n:${NETS[n].c}">${NETS[n].l}</span>`).join('')}</span>`;
  const pill = p => `<span class="pill s-${esc(p.statut)}">${esc(STATUTS[p.statut] || p.statut)}</span>`;

  async function savePost(id, patch) {
    const p = app.posts.find(x => x.id === id); if (!p) return;
    const { id: _i, ...data } = p;
    if (patch.media?.fichiers?.length && ['a_creer', 'idee', 'a_refaire'].includes(p.statut)) patch = { ...patch, statut: 'a_valider' };   // média rattaché → le post est prêt à valider
    await DB.saveDoc('posts', id, { ...data, ...patch, majLe: new Date().toISOString() });
    await S.refreshPending(); await c.refresh(); S.sync().then(c.refresh);
  }

  /* ============================== À VALIDER ============================== */
  const aMedia = p => !!(p.media?.fichiers?.length);
  const dossierDe = s => (s?.dossiers || []).filter(d => d.role === 'enregistrement').map(d => d.indic).find(x => /^(Documents|[A-Z]:)/.test(x || '')) || (s?.dossiers || []).find(d => d.role === 'enregistrement')?.indic || '';
  /** Demande de fabrication À L'AVANCE d'un ou plusieurs posts sans média (vidéo prévue plus tard dans la semaine). */
  async function demandeCreation(posts) {
    const parSoc = {}; posts.forEach(p => (parSoc[p.entrepriseId] = parSoc[p.entrepriseId] || []).push(p));
    let corps = '', briefs = '';
    for (const [sid, l] of Object.entries(parSoc)) {
      const s = soc(sid);
      corps += `\n=== ${s?.nom} ===\n` + l.map(p => `- « ${p.titre} » : à publier le ${p.date} à ${p.heure || '?'} sur ${(p.reseaux || []).join(', ')}\n  Type : ${p.type || p.media?.kind || 'vidéo'}\n  Consignes : ${p.consignes || p.visuel || '(aucune, déduis-les du titre et du texte)'}\n  Texte : ${(p.textes?.[netsDe(p)[0]] || p.textes?.facebook || '').slice(0, 500) || '(à écrire)'}\n  Script / idée : ${(p.script || '').slice(0, 500) || '(à proposer)'}`).join('\n');
      briefs += '\n\n' + (await IA.brief(s, app.regles));
    }
    return `DEMANDE DE FABRICATION À L'AVANCE (Pilote Réseaux)

Ces publications sont prévues PLUS TARD dans la semaine : on prépare leur vidéo / visuel MAINTENANT, avant le jour de publication. La date indiquée est la date de publication, pas une date limite proche.

À LIRE D'ABORD : lis "Documents\\QG Tfcom\\Reseaux\\recettes\\README.md" (comment fabriquer et ranger un média, scripts réutilisables dans "recettes\\code"). Fabrique avec MES photos et vidéos sur MON PC (aucun dessin, aucun faux avant/après présenté comme un vrai chantier). S'il n'y a aucune photo ou vidéo réelle pour le thème, fais un média clairement graphique (texte + motion design). Si tu n'as pas accès à mon PC dans cette conversation, dis-le et arrête-toi.

Pour chaque post : fabrique le média pour TOUS les réseaux listés du post (et seulement ceux-là) : version de chaque réseau (Instagram, Facebook, TikTok…), texte propre à chaque réseau + hashtags, et la version Story si c'est un visuel. Range-le au bon nom dans le dossier d'enregistrement de la société, au format « Société - AAAA-MM-JJ - Titre du post - Réseau » (.mp4 vidéo, .jpg images), enregistre la recette dans Reseaux\\recettes, puis dis-moi quand c'est prêt. Le logiciel les retrouve avec « Rattacher automatiquement » et le post passe en « À valider ».

${IA.VEILLE}

Vidéo : verticale 1080x1920, textes lisibles en bas de l'écran (assez longtemps pour être lus), pas de visages de face, musique à volume bas avec fondu entrée/sortie, mp4 H.264 + AAC.

POSTS À PRÉPARER :${corps}${briefs}`;
  }
  /** À fabriquer : posts sans média ; les idées seulement si leur date tombe dans la semaine du planning. */
  const fabricable = p => !aMedia(p) && (['a_creer', 'a_valider', 'a_refaire'].includes(p.statut) || (p.statut === 'idee' && p.date >= iso(ui.semaine) && p.date <= iso(addDays(ui.semaine, 6))));
  const estPasse = p => p.statut !== 'publie' && p.statut !== 'idee' && !!p.date && p.date < iso(new Date());
  function mediaLocal(p) {
    const m = p.media, f = m.fichiers, kind = m.kind || 'image', s = f.filter(x => x.role === 'story'), sl = f.filter(x => x.role === 'slide'), vi = f.filter(x => x.type === 'video');
    const cible = kind === 'video' ? [(vi[0] || f[0]).nom] : kind === 'carousel' ? sl.map(x => x.nom) : [(f.find(x => x.type === 'image' && x.role === 'principal') || f[0]).nom];
    const info = [vi.length ? (vi.length > 1 ? vi.length + ' vidéos' : '1 vidéo') : '', sl.length ? sl.length + ' images de carrousel' : '', s.length ? s.length + ' Stories' : ''].filter(Boolean).join(' · ');
    return `<div class="media" data-act="med-lire" data-lm="${esc(JSON.stringify({ s: p.entrepriseId, k: kind, n: cible }))}">${urlOk(m.poster) ? `<img src="${esc(m.poster)}" alt="${esc(p.titre)}">` : '<div class="wait"><strong>Aperçu indisponible</strong></div>'}</div><div class="carnote">${esc(info)} · fichiers sur le PC</div>`;
  }
  function media(p) {
    if (aMedia(p)) return mediaLocal(p);
    const m = p.media || {}, slides = (m.slides || []).filter(urlOk), u = [m.url, slides[0]].find(urlOk);
    if (m.kind === 'carousel' && slides.length > 1) return `<div class="media car">${slides.map((s, i) => `<img src="${esc(s)}" alt="${esc(p.titre)} – image ${i + 1}" loading="lazy">`).join('')}</div><div class="carnote">${slides.length} images · fais glisser</div>`;
    if (!u) return `<div class="media"><div class="wait"><strong>Média à produire</strong><span>${esc(p.visuel || '')}</span></div></div>`;
    if (m.kind === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(u)) return `<div class="media v"><video src="${esc(u)}" controls playsinline preload="metadata"${urlOk(m.poster) ? ` poster="${esc(m.poster)}"` : ''}></video></div>`;
    return `<div class="media"><img src="${esc(u)}" alt="${esc(p.titre)}" loading="lazy"></div>`;
  }
  function apercu(p) {
    const s = soc(p.entrepriseId), n = netOf(p), nets = netsDe(p);
    return `<div class="phone"><div class="ph"><span class="ava" style="--c:${esc(s?.couleur || '#2f54eb')}">${esc(initiales(s?.nom))}</span><div><b>${esc(s?.nom)}</b><small>${esc(NETS[n]?.l)} · ${esc(fmtJour(p.date))} ${esc(p.heure || '')}</small></div></div>
      ${media(p)}
      ${nets.length > 1 ? `<div class="capnets">${nets.map(x => `<button data-act="av-net" data-id="${esc(p.id)}" data-n="${x}" aria-pressed="${x === n}">${NETS[x].l}</button>`).join('')}</div>` : ''}
      <div class="cap">${esc(legende(p, n)) || '<span class="muted">Pas de texte pour ce réseau.</span>'}</div></div>`;
  }
  function carte(p) {
    const n = netOf(p), ed = ui.editing === p.id, id = esc(p.id);
    const boutons = !canEdit() ? '' : p.statut === 'a_valider'
      ? `<div class="actions"><button class="btn big ok" data-act="av-valider" data-id="${id}">${ic('check',18)} Valider</button><button class="btn ghost" data-act="av-edit" data-id="${id}">${ic('pencil',16)} Modifier / refaire</button></div>`
      : p.statut === 'pret' ? `<div class="actions"><button class="btn ghost" data-act="av-annuler" data-id="${id}">Annuler la validation</button><button class="btn ghost" data-act="av-edit" data-id="${id}">${ic('pencil',16)} Modifier / refaire</button></div>`
        : p.statut === 'publie' ? '' : p.statut === 'a_refaire' ? `<div class="actions"><button class="btn big ok" data-act="av-valider" data-id="${id}">${ic('check',18)} Valider</button><button class="btn ghost" data-act="av-annuler" data-id="${id}">Remettre dans « À valider »</button></div><div class="actions one"><button class="btn ghost" data-act="av-edit" data-id="${id}">${ic('pencil',16)} Modifier / refaire</button></div>` : `<div class="actions"><button class="btn ghost" data-act="av-edit" data-id="${id}">${ic('pencil',16)} Modifier / refaire</button></div>`;
    const bmedia = canEdit() && p.statut !== 'publie' ? `<div class="actions"><button class="btn ghost" data-act="med-open" data-id="${id}">${ic('clip',16)} ${aMedia(p) ? 'Changer le média' : 'Rattacher un média'}</button>${aMedia(p) ? `<button class="btn ghost danger" data-act="med-retirer" data-id="${id}">Retirer</button>` : ''}</div>` : '';
    const bfich = aMedia(p) ? `<div class="actions"><button class="btn ghost" data-act="av-dl" data-id="${id}">${ic('download',16)} Télécharger (version Facebook)</button><button class="btn ghost" data-act="av-ouvrir" data-id="${id}">${ic('folder',16)} Ouvrir le fichier</button><button class="btn ghost" data-act="av-chemin" data-id="${id}">Copier le dossier</button></div>` : '';
    const bcreer = canEdit() && !aMedia(p) && ['idee', 'a_creer', 'a_valider', 'a_refaire'].includes(p.statut) ? `<div class="actions"><button class="btn big" data-act="av-creer" data-id="${id}">${ic('send',16)} Fabriquer ${/vid/i.test(p.type || p.media?.kind || '') ? 'cette vidéo' : 'ce post'} (tous les réseaux)</button></div>` : '';
    const passe = estPasse(p), sc = soc(p.entrepriseId);
    const bsuppr = canEdit() && p.statut !== 'publie' ? `<div class="actions one"><button class="btn ghost danger" data-act="av-suppr" data-id="${id}">${ic('trash',16)} Supprimer ce post${aMedia(p) ? ' et sa vidéo' : ''}</button></div>` : '';
    return `<article class="review ${passe ? 'passe' : ''}" id="r-${id}" style="--sc:${esc(sc?.couleur || '#2f54eb')}"><div class="band"></div>${apercu(p)}
      <div class="sideact"><div class="meta">${pill(p)}${passe ? `<span class="pill late">${ic('clock',14)} Date passée</span>${canEdit() ? `<button class="btn sm ok" data-act="av-publie" data-id="${id}">${ic('check',14)} Déjà publié</button>` : ''}` : ''}<span class="muted small">${esc(soc(p.entrepriseId)?.nom)} · ${esc(fmtJour(p.date))} à ${esc(p.heure || '?')}</span>${reseaux(p)}</div>
      <h3>${esc(p.titre)}</h3>
      ${p.statut === 'a_refaire' && p.demande ? `<div class="why"><b>Ta demande :</b> ${esc(p.demande)}</div>` : ''}
      ${boutons}${bcreer}${bfich}${bmedia}${bsuppr}
      ${ed && canEdit() ? `<div class="editbox">
        <label>Texte ${esc(NETS[n]?.l)}<textarea id="cap-${id}" rows="6">${esc(p.textes?.[n] || '')}</textarea></label>
        <div class="two"><label>Date<input type="date" id="dt-${id}" value="${esc(p.date)}"></label><label>Heure<input type="time" id="hr-${id}" value="${esc(p.heure)}"></label></div>
        <div class="row"><button class="btn" data-act="av-save" data-id="${id}">Enregistrer mes changements</button></div>
        <label>Ce qui ne va pas<textarea id="dem-${id}" rows="3" placeholder="Ex. texte plus court, ton plus fun, autre photo, mettre la promo en avant…"></textarea></label>
        <div class="quick">${QUICK.map(q => `<button class="btn sm ghost" data-act="av-quick" data-id="${id}" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
        <div class="row"><button class="btn ghost" data-act="av-ia" data-id="${id}">Réécrire le texte avec Claude</button><button class="btn ghost" data-act="av-refaire" data-id="${id}">À refaire (mémoriser)</button></div>
        <div class="row"><button class="btn" data-act="av-fab" data-id="${id}">${ic('send',16)} Refaire la vidéo ou le visuel : copier la demande pour Claude</button></div>
        <p class="muted small">Le logiciel ne fabrique pas les vidéos lui-même. « Copier la demande » met le post en « À refaire », garde ta demande en mémoire et copie un message complet (post, fichiers actuels, règles, ce qui ne va pas). Colle-le dans la conversation Claude de fabrication, celle qui est reliée à ton PC. Le message lui demande d'ouvrir ta vidéo actuelle, de reprendre tes vraies photos et rushes, de ne rien dessiner, puis de ranger la nouvelle version sous le même nom.</p></div>` : ''}</div></article>`;
  }
  function viewAvalider() {
    const base = visibles(), nb = s => base.filter(p => p.statut === s).length, nbPasse = base.filter(estPasse).length;
    const tuiles = [['a_creer', 'box', 'En production', nb('a_creer'), 'orange'], ['a_valider', 'circle-check', 'À valider', nb('a_valider'), 'blue'], ['a_refaire', 'redo', 'À refaire', nb('a_refaire'), 'red'], ['pret', 'thumb', 'Validés', nb('pret'), 'green'], ['passe', 'clock', 'Dates passées', nbPasse, 'orange'], ['tous', 'layers', 'Tous', base.filter(p => p.statut !== 'publie').length, 'grey']]
      .map(([k, icn, l, n, c]) => `<button class="tile t-${c} ${ui.statut === k && !ui.focus ? 'on' : ''}" data-act="av-statut" data-s="${k}"><span class="ti">${ic(icn,20)}</span><span class="tn">${n}</span><span class="tl">${l}</span></button>`).join('');
    const liste = base.filter(p => ui.focus ? p.id === ui.focus : ui.statut === 'passe' ? estPasse(p) : (ui.statut === 'tous' ? p.statut !== 'publie' : p.statut === ui.statut)).sort(tri);
    const vide = { a_valider: 'Rien à valider pour le moment.', passe: 'Aucun post en retard.' }[ui.statut] || 'Aucun post dans cette liste.';
    const sansMedia = base.filter(fabricable);
    const lot = '';   // un seul bouton « Fabriquer » par post (pas de fabrication en lot)
    const nettoyer = !ui.focus && ui.statut === 'passe' && liste.length && canEdit() ? `<div class="banner warn">${ic('clock',18)} ${liste.length} post(s) ont une date déjà passée sans être marqués comme publiés. <button class="btn sm ok" data-act="av-publie-tous">${ic('check',16)} Tout marquer comme publié</button> <button class="btn sm ghost danger" data-act="av-suppr-passes">${ic('trash',16)} Tout supprimer</button> <span class="muted small">(les fichiers restent dans tes dossiers)</span></div>` : '';
    return `<div class="row between"><h1>À valider</h1><div class="row">${canEdit() && FS.supported() ? `<button class="btn ok" data-act="med-maj">${ic('clip',16)} Mettre à jour</button>` : ''}${canEdit() && FS.supported() && base.some(p => !aMedia(p) && !['publie', 'idee'].includes(p.statut)) ? `<button class="btn ghost" data-act="med-auto">${ic('clip',16)} Rattacher automatiquement les médias (${base.filter(p => !aMedia(p) && !['publie', 'idee'].includes(p.statut)).length})</button>` : ''}${filtreHtml()}</div></div>
      ${ui.focus ? `<p><button class="btn ghost" data-act="av-retour">${ic('back',16)} Retour à la liste</button></p>` : `<div class="tiles">${tuiles}</div>`}
      ${nettoyer}${lot}${liste.map(carte).join('') || `<section class="card vide"><span class="vi">${ic('inbox',28)}</span><b>${vide}</b></section>`}`;
  }

  /* ============================== PLANNING ============================== */
  function chipEv(e, avecDate) {
    const t = esc(e.nom) + (avecDate && !e.fin ? ' · ' + esc(fmtCourt(new Date(e.date + 'T12:00'))) : '');
    return e.custom ? `<button class="ev perso" data-act="ev-edit" data-id="${esc(e.id)}">${t}</button>` : `<span class="ev ${esc(e.type)}" title="${esc(e.note)}">${t}</span>`;
  }
  function viewPlanning() {
    const lundi = ui.semaine, a = iso(lundi), b = iso(addDays(lundi, 6)), aujourdhui = iso(new Date()), base = visibles();
    const evs = eventsIn(a, b, app.events || [], ui.filtre);
    const jours = JOURS.map((j, i) => {
      const d = addDays(lundi, i), k = iso(d), ps = base.filter(p => p.date === k).sort(tri), es = evs.filter(e => e.date <= k && (e.fin || e.date) >= k);
      return `<div class="day ${k === aujourdhui ? 'today' : ''}"><header><b>${j}</b><span class="muted small">${esc(fmtCourt(d))}</span>${canEdit() ? `<button class="btn sm ghost" data-act="pl-add" data-date="${k}" aria-label="Ajouter un post le ${esc(fmtCourt(d))}" title="Ajouter un post ou une idée ce jour-là">${ic('plus',14)}</button>` : ''}</header>
        ${es.map(e => chipEv(e, false)).join('')}
        ${ps.map(p => `<button class="postchip" style="--c:${esc(soc(p.entrepriseId)?.couleur || '#999')}" data-act="pl-open" data-id="${esc(p.id)}"><span class="t">${esc(p.titre)}</span><span class="muted small">${esc(p.heure || '')} · ${esc(soc(p.entrepriseId)?.nom)}</span>${pill(p)}${reseaux(p)}</button>`).join('') || '<span class="muted small">—</span>'}</div>`;
    }).join('');
    const bilan = {}; base.filter(p => p.date >= a && p.date <= b).forEach(p => bilan[p.statut] = (bilan[p.statut] || 0) + 1);
    const suite = eventsIn(iso(addDays(lundi, 7)), iso(addDays(lundi, 34)), app.events || [], ui.filtre).filter(e => e.date > b);
    const auj = new Date();
    return `<div class="row between"><h1>Planning</h1>${filtreHtml()}</div>
      <div class="row between"><div class="row"><button class="btn ghost" data-act="pl-prev">←</button><button class="btn ghost" data-act="pl-today">Aujourd'hui</button><button class="btn ghost" data-act="pl-next">→</button></div>
      ${canEdit() ? `<button class="btn" data-act="pl-add" data-date="">${ic('plus',16)} Ajouter un post ou une idée</button><button class="btn ghost" data-act="pl-generer">${ic('send',16)} Générer ma semaine avec Claude</button>` : ''}<b>Semaine du ${esc(fmtCourt(lundi))} au ${esc(fmtCourt(addDays(lundi, 6)))}</b><span class="muted small">${Object.entries(bilan).map(([k, v]) => v + ' ' + (STATUTS[k] || k).toLowerCase()).join(' · ') || 'Aucun post cette semaine'}</span></div>
      ${canEdit() ? `<section class="card"><h2>Coller la réponse de Claude</h2><p class="muted small">Après « Générer ma semaine » et ton OK, copie la réponse de Claude (bouton Copier dans la conversation), colle-la ici, puis clique sur « Ajouter au planning ». Les posts apparaissent dans la semaine.</p><textarea id="coll" rows="4" placeholder="Colle ici la réponse de Claude"></textarea><div class="row"><button class="btn" data-act="pl-coller">${ic('check',16)} Ajouter au planning</button></div></section>` : ''}
      <div class="week">${jours}</div>
      <section class="card"><div class="row between"><h2>Temps forts</h2>${canEdit() ? '<button class="btn" data-act="ev-add">+ Ajouter un événement</button>' : ''}</div>
        <p class="eyebrow">Cette semaine</p><div class="evs">${evs.map(e => chipEv(e, true)).join('') || '<span class="muted small">Aucun temps fort cette semaine.</span>'}</div>
        <p class="eyebrow">À préparer, 4 semaines suivantes</p>${suite.length ? `<ul class="up">${suite.map(e => { const n = Math.round((new Date(e.date + 'T12:00') - auj) / 864e5); return `<li><span class="mono">${esc(fmtCourt(new Date(e.date + 'T12:00')))}</span>${chipEv(e, false)}<span class="muted small">${n > 0 ? 'dans ' + n + ' j' : ''}${e.fin ? ' · jusqu\'au ' + esc(fmtCourt(new Date(e.fin + 'T12:00'))) : ''}</span></li>`; }).join('')}</ul>` : '<p class="muted small">Rien de prévu.</p>'}</section>`;
  }
  const TYPES_IDEE = { video: 'Vidéo', visuel: 'Visuel (carrousel + Stories)', les_deux: 'Visuel et vidéo' };
  const micro = id => Dictee.supporte() ? `<button type="button" class="micro" data-act="dictee" data-cible="${id}" aria-pressed="false" aria-label="Dicter" title="Dicter (parler pour écrire)">${ic('mic', 18)}</button>` : '';
  const idees = () => visibles().filter(p => p.statut === 'idee').sort(tri);
  function blocIdees() {
    const l = idees(), dflt = ui.filtre !== 'all' && soc(ui.filtre) ? ui.filtre : app.societes[0]?.id, d0 = iso(addDays(ui.semaine, 1));
    const form = canEdit() ? `<form class="idee-form" onsubmit="return false"><div class="two"><label>Société<select id="id-biz">${app.societes.map(s => `<option value="${esc(s.id)}" ${s.id === dflt ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select></label>
        <label>Date visée<input type="date" id="id-date" value="${esc(d0)}"></label></div>
        <label>Type<select id="id-type">${Object.entries(TYPES_IDEE).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label>Idée (titre court)<div class="voix"><input id="id-titre" placeholder="Ex. Store ou film : le bon choix pour une salle de réunion">${micro('id-titre')}</div></label>
        <label>Détails (ce que tu veux voir, ton, plans, chiffres, photos à utiliser…)<div class="voix"><textarea id="id-det" rows="3" placeholder="Tout ce qui m'aide à construire le visuel ou la vidéo"></textarea>${micro('id-det')}</div></label>
        <p class="muted small">${Dictee.supporte() ? 'Appuie sur le micro, parle, puis réappuie pour arrêter : le texte s\'écrit tout seul (tu peux aussi le corriger au clavier). La première fois, autorise le micro.' : 'La dictée n\'est pas disponible sur ce navigateur : utilise le micro du clavier de ton téléphone.'}</p>
        <div class="row"><button class="btn" data-act="idee-add">${ic('plus',16)} Ajouter l'idée</button></div></form>` : '';
    const liste = l.length ? `<ul class="dos">${l.map(p => `<li><div><b>${esc(p.titre)}</b><div class="muted small">${esc(soc(p.entrepriseId)?.nom)} · ${esc(fmtJour(p.date))} · ${esc(TYPES_IDEE[p.type] || 'Visuel et vidéo')}</div>${p.consignes ? `<div class="small">${esc(p.consignes)}</div>` : ''}</div>${canEdit() ? `<button class="btn sm ghost danger" data-act="idee-del" data-id="${esc(p.id)}">${ic('trash',14)}</button>` : ''}</li>`).join('')}</ul>
      <div class="row"><button class="btn" data-act="idee-copy">${ic('send',16)} Copier les idées pour Claude</button></div>
      <p class="muted small">Colle ce message dans la conversation Claude de fabrication (reliée à ton PC) : Claude crée les textes, les visuels et les vidéos, et les posts arrivent dans « À valider ».</p>` : '<p class="muted small">Aucune idée en attente.</p>';
    return `<section class="card"><h2>Idées de la semaine</h2><p class="muted small">Note ici ce que tu veux comme publications. Les visuels sont construits le lundi et le mardi, les vidéos le mercredi ou le jeudi.</p>${form}<h3>Idées en attente (${l.length})</h3>${liste}</section>`;
  }
  /** Fenêtre « Ajouter un post ou une idée » : le post arrive directement dans le planning, au jour choisi. */
  function renderPm() {
    const e = ui.pm; let m = $('#modal'); if (!e) { m?.remove(); return; }
    if (!m) { m = document.createElement('div'); m.id = 'modal'; document.body.appendChild(m); }
    const sc = soc(e.entrepriseId) || app.societes[0], nets = (sc?.reseaux || []).filter(n => NETS[n]);
    m.innerHTML = `<div class="dialog"><header><h2>Ajouter au planning</h2><button class="btn ghost" data-act="pm-close">✕</button></header>
      <form class="body" onsubmit="return false">
      <div class="two"><label>Société<select id="pm-biz" data-chg="pm-biz">${app.societes.map(s => `<option value="${esc(s.id)}" ${s.id === sc?.id ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select></label>
      <label>Type<select id="pm-type"><option value="">Je ne sais pas encore</option><option value="video" ${e.type === 'video' ? 'selected' : ''}>Vidéo</option><option value="carousel" ${e.type === 'carousel' ? 'selected' : ''}>Visuel (carrousel + Stories)</option></select></label></div>
      <div class="two"><label>Jour<input type="date" id="pm-date" value="${esc(e.date)}"></label><label>Heure<input type="time" id="pm-heure" value="${esc(e.heure || sc?.heure || '10:00')}"></label></div>
      <p class="eyebrow">Réseaux</p><div class="row">${nets.map(n => `<label class="chk"><input type="checkbox" class="pm-net" value="${n}" ${(e.reseaux || nets).includes(n) ? 'checked' : ''}> ${esc(NETS[n].l)}</label>`).join('') || '<span class="muted small">Aucun réseau configuré pour cette société.</span>'}</div>
      <label>Titre court<div class="voix"><input id="pm-titre" value="${esc(e.titre || '')}" placeholder="Ex. Film solaire : la salle de réunion enfin supportable">${micro('pm-titre')}</div></label>
      <label>Mon texte à coller (facultatif : le post tel que tu veux le publier)<div class="voix"><textarea id="pm-texte" rows="5" placeholder="Colle ici le texte du post. Il sera mis tel quel pour chaque réseau coché (hashtags compris).">${esc(e.texte || '')}</textarea>${micro('pm-texte')}</div></label>
      <label>Mon idée / ce que Claude doit faire (facultatif)<div class="voix"><textarea id="pm-det" rows="3" placeholder="Ce que tu veux voir, ton, plans, photos à utiliser… Si tu n'as pas mis de texte, Claude l'écrit.">${esc(e.consignes || '')}</textarea>${micro('pm-det')}</div></label>
      <p class="muted small">Le post apparaît tout de suite dans le planning, au jour choisi, en « En production ». Tu le retrouves dans « À valider » avec le bouton « Fabriquer » pour que Claude fasse le visuel ou la vidéo, ou tu y rattaches ton propre média.</p></form>
      <footer><span></span><button class="btn" data-act="pm-save">Ajouter au planning</button></footer></div>`;
  }
  function renderEv() {
    const e = ui.ev; let m = $('#modal'); if (!e) { m?.remove(); return; }
    if (!m) { m = document.createElement('div'); m.id = 'modal'; document.body.appendChild(m); }
    m.innerHTML = `<div class="dialog"><header><h2>${e.id ? 'Événement' : 'Nouvel événement'}</h2><button class="btn ghost" data-act="ev-close">✕</button></header>
      <form class="body" onsubmit="return false"><label>Nom<input id="ev-nom" value="${esc(e.nom)}" placeholder="Salon de l'habitat, marché de Noël, anniversaire de l'entreprise…"></label>
      <div class="two"><label>Date de début<input type="date" id="ev-date" value="${esc(e.date)}"></label><label>Date de fin (facultatif)<input type="date" id="ev-fin" value="${esc(e.fin || '')}"></label></div>
      <label>Société concernée<select id="ev-biz"><option value="all">Toutes</option>${app.societes.map(s => `<option value="${esc(s.id)}" ${s.id === e.entrepriseId ? 'selected' : ''}>${esc(s.nom)}</option>`).join('')}</select></label>
      <label>Note<input id="ev-note" value="${esc(e.note || '')}"></label></form>
      <footer>${e.id ? '<button class="btn ghost danger" data-act="ev-del">Supprimer</button>' : '<span></span>'}<button class="btn" data-act="ev-save">Enregistrer</button></footer></div>`;
  }

  /* ============================== PUBLIER ============================== */
  const chiffres = t => { let d = String(t || '').replace(/[^\d+]/g, ''); if (d.startsWith('+')) d = d.slice(1); else if (d.startsWith('00')) d = d.slice(2); else if (d.startsWith('0')) d = '33' + d.slice(1); return d.replace(/\D/g, ''); };
  function lignePost(p, s) {
    const id = esc(p.id), faits = p.faits || {}, m = p.media || {}, u = aMedia(p) || [m.url, (m.slides || [])[0]].find(urlOk);
    const lignes = netsDe(p).filter(n => n !== 'whatsapp').map(n => `<div class="pubnet"><span class="net" style="--n:${NETS[n].c}">${NETS[n].l}</span>
      <button class="btn sm ghost" data-act="pub-copy" data-id="${id}" data-n="${n}">Copier le texte</button>${u ? `<button class="btn sm ghost" data-act="pub-dl" data-id="${id}" data-n="${n}">Télécharger le visuel</button>` : ''}
      ${metricoolUrl(s) && ['facebook', 'instagram', 'tiktok'].includes(n) ? `<button class="btn sm" data-act="pub-metri" data-id="${id}" data-n="${n}">Programmer dans Metricool ↗</button>` : ''}<button class="btn sm ${metricoolUrl(s) && ['facebook', 'instagram', 'tiktok'].includes(n) ? 'ghost' : ''}" data-act="pub-open" data-id="${id}" data-n="${n}">Publier sur ${esc(NETS[n].l)} ↗</button>
      ${canEdit() ? `<label class="chk"><input type="checkbox" data-act="pub-fait" data-id="${id}" data-n="${n}" ${faits[n] ? 'checked' : ''}> Fait</label>` : ''}</div>`).join('');
    const stories = (m.fichiers || []).some(x => x.role === 'story') ? `<div class="pubnet"><span class="net" style="--n:#666">Stories</span><button class="btn sm ghost" data-act="pub-dl" data-id="${id}" data-n="story">Télécharger les Stories</button></div>` : '';
    const wa = netsDe(p).includes('whatsapp') ? `<div class="pubnet"><span class="net" style="--n:${NETS.whatsapp.c}">WhatsApp</span>
      ${(s.contacts || []).length ? `<select id="wa-${id}">${s.contacts.map(k => `<option value="${esc(k.id)}">${esc(k.nom)}${k.type === 'groupe' ? ' (groupe)' : ''}</option>`).join('')}</select><button class="btn sm" data-act="pub-wa" data-id="${id}">Envoyer sur WhatsApp ↗</button>` : '<span class="muted small">Aucun contact : ajoute-en dans Sociétés › Modifier › Règles &amp; contacts.</span>'}
      ${canEdit() ? `<label class="chk"><input type="checkbox" data-act="pub-fait" data-id="${id}" data-n="whatsapp" ${faits.whatsapp ? 'checked' : ''}> Fait</label>` : ''}</div>` : '';
    const prog = !canEdit() ? '' : `<div class="row" style="margin:8px 0;align-items:end"><label>Jour<input type="date" id="pd-${id}" value="${esc(p.date || '')}"></label><label>Heure de diffusion<input type="time" id="ph-${id}" value="${esc(p.heure || s.heure || '10:00')}"></label><button class="btn sm ghost" data-act="pub-heure" data-id="${id}">Enregistrer l'heure</button>${p.statut === 'programme' ? `<button class="btn sm ghost" data-act="pub-deprog" data-id="${id}">Annuler « Programmé »</button>` : `<button class="btn sm ok" data-act="pub-prog" data-id="${id}">${ic('check',14)} Marquer programmé</button>`}</div>`;
    return `<div class="pubpost"><div class="row between"><div><b>${esc(p.titre)}</b><div class="muted small">${esc(fmtJour(p.date))} à ${esc(p.heure || '?')}${p.statut === 'programme' ? ' · programmé dans Metricool' : ''}</div></div>${pill(p)}</div>${prog}${lignes}${stories}${wa}</div>`;
  }
  function viewPublier() {
    const base = visibles().filter(p => ['pret', 'programme'].includes(p.statut)).sort(tri);
    const blocs = app.societes.filter(s => ui.filtre === 'all' || s.id === ui.filtre).map(s => {
      const ps = base.filter(p => p.entrepriseId === s.id); if (!ps.length) return '';
      const modeles = [['Message d\'accueil', s.waAccueil], ['Message d\'absence', s.waAbsence], ['Réponses rapides', s.waRapides]].filter(x => x[1]);
      return `<section class="card" style="border-top:5px solid ${esc(s.couleur)}"><h2>${esc(s.nom)}</h2>${ps.map(p => lignePost(p, s)).join('')}
        ${modeles.length ? `<details><summary class="muted small">Messages WhatsApp Business de la société</summary><div class="row">${modeles.map(([l, t], i) => `<button class="btn sm ghost" data-act="pub-modele" data-s="${esc(s.id)}" data-i="${i}">Copier : ${l}</button>`).join('')}</div></details>` : ''}</section>`;
    }).join('');
    return `<div class="row between"><h1>Publier</h1>${filtreHtml()}</div>
      <p class="muted">Ici : les posts <b>validés</b>. Pour chaque réseau : règle le jour et l'heure de diffusion, clique « Programmer dans Metricool » (texte copié, planification ouverte), ajoute le visuel, programme, puis « Marquer programmé ». Après la diffusion, coche « Fait » sur chaque réseau. Quand tous les réseaux sont faits, le post passe en « Publié ».</p>
      ${blocs || '<section class="card"><p>Aucun post validé à publier. Valide-en dans « À valider ».</p></section>'}`;
  }

  /* ============================== ACTIONS ============================== */
  const P = id => app.posts.find(x => x.id === id);
  const actions = {
    filtre: t => { ui.filtre = t.value; ui.focus = null; c.render(); },
    'av-statut': t => { ui.statut = t.dataset.s; ui.focus = null; ui.editing = null; c.render(); },
    'av-retour': () => { ui.focus = null; ui.editing = null; c.render(); },
    'av-net': t => { ui.capNet[t.dataset.id] = t.dataset.n; c.render(); },
    'av-edit': t => { ui.editing = ui.editing === t.dataset.id ? null : t.dataset.id; c.render(); if (ui.editing) setTimeout(() => { const e = document.querySelector('.editbox'); if (e) { e.scrollIntoView({ behavior: 'smooth', block: 'start' }); e.classList.add('flash'); } }, 80); },
    'av-valider': async t => { await savePost(t.dataset.id, { statut: 'pret', valideLe: new Date().toISOString() }); toast('Validé : il apparaît dans « Publier »'); },
    'av-suppr': async t => {
      const p = P(t.dataset.id); if (!p) return;
      if (!confirm(`Supprimer le post « ${p.titre} » ?${aMedia(p) ? '\n\nLa vidéo / les images rattachées sont retirées du post ; les fichiers restent dans tes dossiers.' : ''}`)) return;
      await DB.removeDoc('posts', p.id); await S.refreshPending(); ui.editing = null; ui.focus = null; await c.refresh(); toast('Post supprimé'); S.sync().then(c.refresh);
    },
    'av-publie': async t => {
      const p = P(t.dataset.id), faits = Object.fromEntries([...netsDe(p), 'whatsapp'].map(n => [n, true]));
      await savePost(p.id, { faits: { ...(p.faits || {}), ...faits }, statut: 'publie', publieLe: new Date().toISOString() }); toast('Marqué comme publié : il sort de « Dates passées »');
    },
    'av-publie-tous': async () => {
      const l = visibles().filter(estPasse); if (!l.length) return;
      if (!confirm(`Marquer ces ${l.length} post(s) comme déjà publiés ?\n\n${l.slice(0, 12).map(p => '• ' + p.titre).join('\n')}${l.length > 12 ? '\n…' : ''}`)) return;
      for (const p of l) await savePost(p.id, { faits: Object.fromEntries(netsDe(p).map(n => [n, true])), statut: 'publie', publieLe: new Date().toISOString() });
      toast(l.length + ' post(s) marqué(s) comme publiés');
    },
    'av-suppr-passes': async () => {
      const l = visibles().filter(estPasse); if (!l.length) return;
      if (!confirm(`Supprimer ces ${l.length} post(s) dont la date est passée ?\n\n${l.slice(0, 12).map(p => '• ' + p.titre).join('\n')}${l.length > 12 ? '\n…' : ''}\n\nLes fichiers restent dans tes dossiers.`)) return;
      for (const p of l) await DB.removeDoc('posts', p.id);
      await S.refreshPending(); await c.refresh(); toast(l.length + ' post(s) supprimé(s)'); S.sync().then(c.refresh);
    },
    'av-annuler': t => savePost(t.dataset.id, { statut: 'a_valider', valideLe: '' }),
    'av-save': async t => {
      const id = t.dataset.id, p = P(id), n = netOf(p);
      await savePost(id, { textes: { ...(p.textes || {}), [n]: $('#cap-' + id).value }, date: $('#dt-' + id).value || p.date, heure: $('#hr-' + id).value || p.heure });
      ui.editing = null; c.render(); toast('Modifications enregistrées');
    },
    'av-creer': async t => { const p = P(t.dataset.id); await copy(await demandeCreation([p])); toast('Demande copiée : colle-la dans la conversation Claude de fabrication (reliée à ton PC).', 7000); },
    'av-creer-tous': async () => {
      const l = visibles().filter(fabricable).sort(tri);
      if (!l.length) return; await copy(await demandeCreation(l)); toast(l.length + ' post(s) dans la demande copiée : colle-la dans la conversation Claude de fabrication.', 7000);
    },
    'av-quick': t => { const ta = $('#dem-' + t.dataset.id); ta.value = (ta.value.trim() + ' ' + t.dataset.q + '.').trim(); },
    'av-fab': async t => {
      const id = t.dataset.id, p = P(id), s = soc(p.entrepriseId), dem = ($('#dem-' + id)?.value || '').trim();
      if (!dem) return toast('Écris d\'abord ce qui ne va pas dans la vidéo ou le visuel');
      const fich = (p.media?.fichiers || []).map(f => '- ' + f.nom).join('\n') || '- (aucun média rattaché)';
      const nomsFich = (p.media?.fichiers || []).map(f => f.nom);
      const vids = nomsFich.filter(n => /\.(mp4|mov|m4v)$/i.test(n)), imgs = nomsFich.filter(n => /\.(jpe?g|png|webp)$/i.test(n));
      const doss = (s?.dossiers || []).map(d => `- ${d.role || 'dossier'} : ${d.indic || d.nom}`).join('\n') || '- (aucun dossier renseigné)';
      const msg = `DEMANDE DE FABRICATION : REFAIRE UN MÉDIA EXISTANT (Pilote Réseaux)

À LIRE D'ABORD. Ne repars pas de zéro : lis d'abord "Documents\\QG Tfcom\\Reseaux\\recettes\\README.md" puis la recette de ce post ("recettes\\recettes\\<nom du post>.json") : elle contient les photos, textes, durées, musique et le script déjà prêt à relancer ("recettes\\code"). Ne change que ce que je demande, puis mets la recette à jour. C'est un vrai montage à refaire avec MES fichiers sur MON PC, pas un dessin, pas une illustration, pas un artefact, pas une animation inventée. Si tu n'as pas accès à mon PC dans cette conversation, dis-le tout de suite et arrête-toi (ne dessine rien à la place).

Étapes :
1. Ouvre le média existant ci-dessous (sur mon PC) et regarde-le : extrais des images de la vidéo (ou ouvre les images du carrousel) pour voir ce qui existe.
2. Retrouve les photos et vidéos d'origine (rushes) dans mes dossiers : ce sont elles qu'on utilise. Aucune image générée, aucun faux avant/après, rien qui se fasse passer pour un vrai chantier. Si le thème n'a aucune photo ou vidéo réelle, tu crées un média clairement graphique (texte et motion design), jamais présenté comme un vrai chantier.
3. Garde ce qui allait, change uniquement ce que je demande ci-dessous.
4. Teste le résultat (durée, texte lisible, images extraites de la nouvelle vidéo), puis écris le fichier dans mon dossier, sous le MÊME nom que l'ancien pour qu'il se rattache seul au post. Garde l'ancien en copie « (ancienne version) ».

Société : ${s?.nom}
Post : ${p.titre}
Date : ${p.date} à ${p.heure || '?'}   Réseaux : ${(p.reseaux || []).join(', ')}
Vidéo(s) actuelle(s) à refaire :
${vids.map(n => '- ' + n).join('\n') || '- (aucune vidéo rattachée)'}
Images actuelles (carrousel / Stories) :
${imgs.map(n => '- ' + n).join('\n') || '- (aucune)'}
Mes dossiers sur le PC (l'enregistrement = là où le média refait doit être écrit ; musiques = choisis un morceau et un passage différents des vidéos précédentes) :
${doss}
Légende actuelle : ${(p.textes?.[netOf(p)] || '').slice(0, 600) || '(vide)'}

CE QUI NE VA PAS / CE QUE JE VEUX :
${dem}

Format et règles techniques : vidéo verticale 1080x1920, textes toujours en bas de l'écran (jamais de cadre), pas de visages de face, musique à volume bas avec fondu entrée/sortie, fichier mp4 H.264 + AAC.

` + (await IA.brief(s, app.regles));
      const { id: sid, ...sd } = s;
      await DB.saveDoc('entreprises', sid, { ...sd, retours: [...(s.retours || []), { date: iso(new Date()), type: 'refaire', texte: `${p.titre} : ${dem}` }].slice(-60), majLe: new Date().toISOString() });
      await savePost(id, { statut: 'a_refaire', demande: dem }); await copy(msg); ui.editing = null; c.render();
      toast('Demande copiée : colle-la dans la conversation Claude de fabrication (reliée à ton PC).', 7000);
    },
    'av-refaire': async t => {
      const id = t.dataset.id, p = P(id), dem = ($('#dem-' + id).value || '').trim();
      if (!dem) return toast('Écris d\'abord ce qui ne va pas');
      const s = soc(p.entrepriseId), { id: sid, ...sd } = s;
      await DB.saveDoc('entreprises', sid, { ...sd, retours: [...(s.retours || []), { date: iso(new Date()), type: 'refaire', texte: `${p.titre} : ${dem}` }].slice(-60), majLe: new Date().toISOString() });
      await savePost(id, { statut: 'a_refaire', demande: dem }); ui.editing = null; c.render(); toast('Demande enregistrée : le post passe en « À refaire »');
    },
    'av-ia': async t => {
      const id = t.dataset.id, p = P(id), s = soc(p.entrepriseId), n = netOf(p), dem = ($('#dem-' + id)?.value || '').trim();
      try {
        const prompt = (await IA.brief(s, app.regles)) + `\n\nRéécris le texte ${NETS[n].l} de ce post.\nTitre : ${p.titre}\nTexte actuel :\n${p.textes?.[n] || ''}\nDemande : ${dem || 'améliorer le texte'}\nRéponds uniquement par le nouveau texte.`;
        const r = await IA.demander(prompt);
        if (r.aCopier) { await copy(r.aCopier); toast('Consignes copiées : colle-les dans ton chat Claude, puis colle sa réponse dans le texte.', 6000); }
        else { await savePost(id, { textes: { ...(p.textes || {}), [n]: r.texte.trim() } }); toast('Texte réécrit'); }
      } catch (e) { toast(e.message); }
    },
    /* planning */
    'pl-prev': () => { ui.semaine = addDays(ui.semaine, -7); c.render(); },
    'pl-next': () => { ui.semaine = addDays(ui.semaine, 7); c.render(); },
    'pl-today': () => { ui.semaine = monday(new Date()); c.render(); },
    'pl-open': t => { ui.focus = t.dataset.id; ui.editing = null; c.go('avalider'); },
    'dictee': t => { const champ = $('#' + t.dataset.cible); if (champ) Dictee.basculer(t, champ, toast); },
    'pl-add': t => { const auj = iso(new Date()), a = iso(ui.semaine), b = iso(addDays(ui.semaine, 6)), d = t.dataset.date || (auj >= a && auj <= b ? auj : a); const sid = ui.filtre !== 'all' && soc(ui.filtre) ? ui.filtre : app.societes[0]?.id; ui.ev = null; ui.pm = { entrepriseId: sid, date: d, type: '', titre: '', texte: '', consignes: '' }; renderPm(); },
    'pm-biz': t => { const g = k => ($('#pm-' + k)?.value || ''); ui.pm = { ...ui.pm, entrepriseId: t.value, date: g('date'), heure: '', type: g('type'), titre: g('titre'), texte: g('texte'), consignes: g('det'), reseaux: null }; renderPm(); },
    'pm-close': () => { ui.pm = null; renderPm(); },
    'pm-save': async () => {
      await Dictee.arreter();
      const g = k => ($('#pm-' + k)?.value || '').trim(), sid = g('biz'), sc = soc(sid);
      const reseaux = $$('.pm-net').filter(x => x.checked).map(x => x.value);
      let titre = g('titre'); const texte = g('texte'), det = g('det');
      if (!titre) titre = (texte || det).split(/[.!?\n]/)[0].trim().slice(0, 80);
      if (!titre || !g('date')) return toast('Écris au moins un titre, un texte ou une idée, et le jour');
      if (!reseaux.length) return toast('Coche au moins un réseau');
      const textes = {}; if (texte) reseaux.forEach(n => { textes[n] = texte; });
      await DB.saveDoc('posts', uid('p'), { entrepriseId: sid, titre, date: g('date'), heure: g('heure') || sc?.heure || '10:00', reseaux, type: g('type'), consignes: det, textes, hashtags: '', script: '', source: 'ajout-planning', statut: 'a_creer', majLe: new Date().toISOString() });
      if (ui.filtre !== 'all' && ui.filtre !== sid) ui.filtre = 'all';
      const jour = g('date'), d = new Date(jour + 'T12:00'); ui.semaine = monday(d);
      ui.pm = null; renderPm(); await S.refreshPending(); await c.refresh(); toast('Ajouté au planning : ' + fmtJour(jour), 6000); S.sync().then(c.refresh);
    },
    'pl-coller': async () => {
      const txt = ($('#coll')?.value || '').trim(); if (!txt) return toast('Colle d\'abord la réponse de Claude');
      const cand = []; for (const m of txt.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)) cand.push(m[1]);
      const i = txt.indexOf('['), j = txt.lastIndexOf(']'); if (i >= 0 && j > i) cand.push(txt.slice(i, j + 1));
      let liste = null; for (const c0 of cand) { try { const v = JSON.parse(c0); const l = Array.isArray(v) ? v : Array.isArray(v?.posts) ? v.posts : null; if (l && l.length) { liste = l; break; } } catch {} }
      if (!liste) return toast('Je ne trouve pas de liste de posts dans ce texte. Colle la réponse complète de Claude, avec son bloc json.', 7000);
      const norm = x => String(x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
      let ok = 0, ign = 0;
      for (const it of liste) {
        const d = { ...(it.data || it) }; delete d.id;
        const sid = app.societes.find(s => s.id === d.entrepriseId || norm(s.nom) === norm(d.entrepriseId) || norm(s.id) === norm(d.entrepriseId))?.id;
        if (!sid || !d.titre || !d.date) { ign++; continue; }
        // une idée de la même société et du même jour est complétée (ses mots sont gardés), pas dupliquée
        const idee = !app.posts.some(x => x.id === it.id) && app.posts.find(x => x.statut === 'idee' && x.entrepriseId === sid && x.date === d.date && (!x.type || x.type === 'les_deux' || (x.type === 'video') === /vid/i.test(d.type || '')));
        const id = idee ? idee.id : (it.id || uid('p')), ex = app.posts.find(x => x.id === id), { id: _i, ...old } = ex || {};
        if (idee) { d.titre = old.titre || d.titre; d.consignes = old.consignes || d.consignes; delete d.statut; d.statut = 'a_creer'; }
        d.reseaux = (Array.isArray(d.reseaux) ? d.reseaux : []).map(x => String(x).toLowerCase()).filter(x => NETS[x]);
        await DB.saveDoc('posts', id, { ...old, ...d, entrepriseId: sid, statut: d.statut || old.statut || 'a_creer', majLe: new Date().toISOString() }); ok++;
      }
      await S.refreshPending(); await c.refresh(); S.sync().then(c.refresh);
      toast(ok ? ok + ' post(s) ajouté(s) au planning' + (ign ? ' (' + ign + ' ignoré(s))' : '') : 'Aucun post valable dans ce texte', 6000);
    },
    'pl-generer': async () => {
      const lundi = ui.semaine, a = iso(lundi), b = iso(addDays(lundi, 6));
      const cibles = ui.filtre !== 'all' && soc(ui.filtre) ? [soc(ui.filtre)] : app.societes;
      const evs = eventsIn(a, b, app.events || [], ui.filtre).map(e => `- ${e.date}${e.fin ? ' au ' + e.fin : ''} : ${e.nom}${e.note ? ' (' + e.note + ')' : ''}`).join('\n') || '- (aucun temps fort)';
      const suite = eventsIn(iso(addDays(lundi, 7)), iso(addDays(lundi, 20)), app.events || [], ui.filtre).filter(e => e.date > b).map(e => `- ${e.date} : ${e.nom}`).join('\n') || '- (rien)';
      let parSoc = '', briefs = '';
      for (const s of cibles) {
        const ps = app.posts.filter(p => p.entrepriseId === s.id && p.date >= a && p.date <= b && p.statut !== 'idee').sort(tri), id = idees().filter(p => p.entrepriseId === s.id);
        parSoc += `\n=== ${s.nom} ===\nDéjà prévu cette semaine (${ps.length}) :\n` + (ps.map(p => `- ${p.date} · ${p.titre} (${STATUTS[p.statut] || p.statut})`).join('\n') || '- rien') + `\nMes idées en attente (${id.length}) :\n` + (id.map(p => `- ${p.date} · ${TYPES_IDEE[p.type] || 'Visuel et vidéo'} : ${p.titre}${p.consignes ? ' — ' + p.consignes.replace(/\n/g, ' ') : ''}`).join('\n') || '- aucune');
        briefs += '\n\n' + (await IA.brief(s, app.regles));
      }
      await copy(`GÉNÈRE MA SEMAINE (Pilote Réseaux)

Semaine du ${a} au ${b}. Propose-moi le planning de cette semaine pour : ${cibles.map(s => s.nom).join(', ')}.

Règles : 2 publications par semaine et par société (en comptant ce qui est déjà prévu et mes idées en attente, que tu reprends en priorité). Appuie-toi sur les temps forts de la semaine quand c'est pertinent. Varie les sujets et les formats (visuel carrousel + Stories, vidéo). Donne-moi d'abord la liste proposée (date, heure, réseaux, titre, format, accroche) et attends mon OK avant de fabriquer.

${IA.VEILLE}

Une fois que j'ai validé : fabrique avec MES photos et vidéos sur MON PC (aucun faux avant/après présenté comme un vrai chantier ; à défaut, média clairement graphique). Rythme : visuels le lundi et le mardi, vidéos le mercredi ou le jeudi. Lis d'abord Documents\\QG Tfcom\\Reseaux\\recettes\\README.md. Pour chaque post : texte par réseau + hashtags, média rangé au bon nom dans Documents\\QG Tfcom\\Reseaux\\<société> (vidéos aussi dans P:\\Dossier pro\\<société>\\Vidéos prêtes à publier), recette enregistrée, puis termine TA RÉPONSE par un bloc de code \`\`\`json qui contient un tableau avec un objet par post (je le copie-colle tel quel dans Pilote Réseaux, cadre « Coller la réponse de Claude » du Planning). Champs : entrepriseId (${cibles.map(s => '« ' + s.id + ' » pour ' + s.nom).join(', ')}), titre, date (AAAA-MM-JJ), heure (HH:MM), reseaux (liste parmi facebook, instagram, tiktok, linkedin, uniquement les réseaux où j'ai un compte), type (« video » ou « carousel »), consignes, script, textes (un texte par réseau), hashtags, statut (« a_creer » tant que le média n'est pas fabriqué, « a_valider » quand il l'est). DÈS QUE JE TE DIS OK AU PLANNING, donne-moi tout de suite ce bloc avec les posts en « a_creer » pour que je les voie dans mon planning, puis fabrique-les.

TEMPS FORTS DE LA SEMAINE :
${evs}

À PRÉPARER DANS LES 2 SEMAINES SUIVANTES :
${suite}
${parSoc}
${briefs}`);
      toast('Demande copiée : colle-la dans la conversation Claude de fabrication (reliée à ton PC).', 7000);
    },
    'idee-add': async () => {
      await Dictee.arreter();
      const g = k => ($('#id-' + k)?.value || '').trim();
      // Idée dictée en un seul bloc : si le titre est vide, on le tire du début des détails
      if (!g('titre') && g('det')) { const el = $('#id-titre'); if (el) { const d = g('det').split(/[.!?\n]/)[0].trim(); el.value = d.length > 80 ? d.slice(0, 77).replace(/\s+\S*$/, '') + '…' : d; } }
      if (!g('titre') || !g('date')) return toast('Écris ou dicte au moins l\'idée et la date visée');
      const sc = soc(g('biz'));
      await DB.saveDoc('posts', uid('idee'), { entrepriseId: g('biz'), titre: g('titre'), consignes: g('det'), type: g('type'), date: g('date'), heure: sc?.heure || '10:00', reseaux: sc?.reseaux || [], textes: {}, hashtags: '', script: '', source: 'idee-manuelle', statut: 'idee', majLe: new Date().toISOString() });
      await S.refreshPending(); await c.refresh(); toast('Idée ajoutée'); S.sync().then(c.refresh);
    },
    'idee-del': async t => { if (!confirm('Supprimer cette idée ?')) return; await DB.removeDoc('posts', t.dataset.id); await S.refreshPending(); await c.refresh(); S.sync().then(c.refresh); },
    'idee-copy': async () => {
      const l = idees(); if (!l.length) return toast('Aucune idée à copier');
      const parSoc = app.societes.map(sc => { const m = l.filter(p => p.entrepriseId === sc.id); return m.length ? `### ${sc.nom}\n` + m.map(p => `- ${p.date} · ${TYPES_IDEE[p.type] || 'Visuel et vidéo'} : ${p.titre}${p.consignes ? '\n  Détails : ' + p.consignes.replace(/\n/g, ' ') : ''}`).join('\n') : ''; }).filter(Boolean).join('\n\n');
      await copy(`IDÉES DE LA SEMAINE (Pilote Réseaux)\nFabrique ces publications avec MES photos et vidéos sur MON PC (aucun dessin, aucun média inventé présenté comme réel). Rythme : visuels (carrousel + Stories) le lundi et le mardi, vidéos le mercredi ou le jeudi. Pour chacune : écris le texte par réseau et les hashtags, fabrique le média, range les fichiers au bon nom dans Documents\\QG Tfcom\\Reseaux\\<société> (et les vidéos dans P:\\Dossier pro\\<société>\\Vidéos prêtes à publier), enregistre la recette dans Reseaux\\recettes, puis donne-moi le fichier posts.json à importer (les posts doivent arriver en « À valider »). Lis d'abord Reseaux\\recettes\\README.md.\n\n${parSoc}\n\nRègles de chaque société : Solar-Bat = vouvoiement, noir et jaune, jamais de marque ni de ville précise ; 3CC = tutoiement, orange.`);
      toast('Idées copiées : colle-les dans la conversation Claude de fabrication.', 7000);
    },
    'ev-add': () => { ui.pm = null; ui.ev = { id: '', nom: '', date: iso(ui.semaine), fin: '', entrepriseId: ui.filtre, note: '' }; renderEv(); },
    'ev-edit': t => { const e = (app.events || []).find(x => x.id === t.dataset.id); if (!e) return; ui.ev = { fin: '', note: '', ...e }; renderEv(); },
    'ev-close': () => { ui.ev = null; renderEv(); },
    'ev-save': async () => {
      const g = k => $('#ev-' + k).value.trim(), e = ui.ev;
      if (!g('nom') || !g('date')) return toast('Le nom et la date sont nécessaires');
      await DB.saveDoc('evenements', e.id || uid('ev'), { nom: g('nom'), date: g('date'), fin: g('fin') > g('date') ? g('fin') : '', entrepriseId: g('biz'), note: g('note') });
      ui.ev = null; renderEv(); await S.refreshPending(); await c.refresh(); toast('Événement enregistré'); S.sync().then(c.refresh);
    },
    'ev-del': async () => { if (!confirm('Supprimer cet événement ?')) return; await DB.removeDoc('evenements', ui.ev.id); ui.ev = null; renderEv(); await S.refreshPending(); await c.refresh(); S.sync().then(c.refresh); },
    /* publier */
    'pub-copy': t => copy(legende(P(t.dataset.id), t.dataset.n)),
    'pub-open': async t => { const n = t.dataset.n, p = P(t.dataset.id), s = soc(p.entrepriseId), lien = lienPoste(s?.nom, n); await copy(legende(p, n)); if (lien) { lancer(lien); return void toast(`Texte copié. Le profil Chrome de ${s.nom} s'ouvre sur ${NETS[n].l} : colle le texte.`, 6000); } window.open(NETS[n].publier, '_blank', 'noopener'); toast('Texte copié : colle-le dans la page qui s\'ouvre'); },
    'pub-metri': async t => { const p = P(t.dataset.id), s = soc(p.entrepriseId); await copy(legende(p, t.dataset.n)); { const lien = lienPoste(s?.nom, 'metricool'); if (lien) lancer(lien); else window.open(metricoolUrl(s), '_blank', 'noopener'); } toast(`Texte copié. Dans Metricool : « Créer une publication », colle le texte, ajoute le visuel, choisis le ${fmtJour(p.date)} à ${p.heure || '?'} puis « Programmer ».`, 9000); },
    'pub-heure': async t => { const id = t.dataset.id, d = $('#pd-' + id)?.value, h = $('#ph-' + id)?.value; if (!d || !h) return toast('Choisis le jour et l\'heure'); await savePost(id, { date: d, heure: h }); toast('Heure de diffusion enregistrée : ' + h); },
    'pub-prog': async t => { const id = t.dataset.id, d = $('#pd-' + id)?.value, h = $('#ph-' + id)?.value; await savePost(id, { statut: 'programme', ...(d ? { date: d } : {}), ...(h ? { heure: h } : {}), programmeLe: new Date().toISOString() }); toast('Marqué « Programmé » : tu le retrouves dans Planning et dans Metricool'); },
    'pub-deprog': async t => { await savePost(t.dataset.id, { statut: 'pret', programmeLe: '' }); toast('Remis en « Validé »'); },
    'pub-dl': async t => {
      const p = P(t.dataset.id), m = p.media || {};
      if (aMedia(p)) {
        const s = soc(p.entrepriseId), liste = M.fichiersPour(m, t.dataset.n); let n = 0;
        for (const f of liste) { const u = await M.urlLocale(s, f.nom, { geste: true, force: true }).catch(() => null); if (!u) continue; const a = document.createElement('a'); a.href = u; a.download = f.nom; document.body.appendChild(a); a.click(); a.remove(); n++; await new Promise(r => setTimeout(r, 300)); }
        return toast(n ? n + ' fichier(s) téléchargé(s)' : 'Fichier introuvable : ' + (M.diag.txt || ('ouvre le logiciel sur le PC (' + (liste[0]?.nom || 'média') + ')')), 9000);
      }
      const u = [m.url, (m.slides || [])[0]].find(urlOk); if (u) return void window.open(u, '_blank', 'noopener');
      toast('Aucun média rattaché à ce post : va dans « À valider » et clique sur « Rattacher automatiquement les médias » (ou « Rattacher un média »).', 7000);
    },
    'med-lire': async t => {
      const el = t.closest('[data-lm]'); if (!el || el.querySelector('video')) return; let d; try { d = JSON.parse(el.dataset.lm); } catch { return; }
      const sc = soc(d.s), poster = el.querySelector('img')?.src || '';
      const urls = (await Promise.all(d.n.map((n, i) => M.urlLocale(sc, n, i ? undefined : { geste: true, force: true })))).filter(Boolean);
      if (urls.length !== d.n.length) return alert('Lecture impossible : ' + M.diag.txt);
      if (d.k === 'video') { el.classList.add('v'); el.removeAttribute('data-act'); el.innerHTML = `<video src="${urls[0]}" controls playsinline autoplay ${poster ? `poster="${poster}"` : ''}></video>`; }
      else if (d.k === 'carousel') { el.classList.add('car'); el.removeAttribute('data-act'); el.innerHTML = urls.map((u, i) => `<img src="${u}" alt="image ${i + 1}">`).join(''); }
      else { el.removeAttribute('data-act'); el.innerHTML = `<img src="${urls[0]}" alt="">`; }
    },
    'av-dl': async t => {
      const p = P(t.dataset.id), s = soc(p.entrepriseId), noms = [...new Set(M.fichiersPour(p.media, 'facebook').map(f => f.nom))]; let n = 0;   // une seule version : celle de Facebook
      for (const nom of noms) { const u = await M.urlLocale(s, nom, { geste: true, force: true }).catch(() => null); if (!u) continue; const a = document.createElement('a'); a.href = u; a.download = nom; document.body.appendChild(a); a.click(); a.remove(); n++; await new Promise(r => setTimeout(r, 300)); }
      if (!n) alert('Téléchargement impossible : ' + M.diag.txt); toast(n ? (n > 1 ? n + ' fichiers téléchargés' : 'Fichier téléchargé') + ' (version Facebook, dossier Téléchargements)' : 'Fichiers introuvables sur cet appareil : ouvre le logiciel sur le PC. Dossier : ' + (dossierDe(s) || 'voir Sociétés'), 6000);
    },
    'av-ouvrir': async t => {
      const p = P(t.dataset.id), s = soc(p.entrepriseId), f = p.media?.fichiers || [], prem = f.find(x => x.type === 'video') || f.find(x => x.role !== 'story') || f[0];
      const u = prem && await M.urlLocale(s, prem.nom, { geste: true, force: true }).catch(() => null);
      if (!u) { alert('Ouverture impossible : ' + M.diag.txt); return toast('Fichier introuvable sur cet appareil : ouvre le logiciel sur le PC. Dossier : ' + (dossierDe(s) || 'voir Sociétés'), 6000); }
      window.open(u, '_blank', 'noopener');
    },
    'av-chemin': async t => {
      const p = P(t.dataset.id), s = soc(p.entrepriseId), noms = [...new Set((p.media?.fichiers || []).map(f => f.nom))];
      await copy('Dossier : ' + (dossierDe(s) || '(non renseigné)') + '\n' + noms.join('\n'));
      toast('Dossier et noms des fichiers copiés : colle-les dans la barre de l\'Explorateur Windows (dossier) ou dans la recherche', 6000);
    },
    'pub-fait': async t => {
      const p = P(t.dataset.id), faits = { ...(p.faits || {}), [t.dataset.n]: t.checked }, tous = netsDe(p).every(n => faits[n]);
      await savePost(p.id, tous ? { faits, statut: 'publie', publieLe: new Date().toISOString() } : { faits, statut: p.statut === 'publie' ? 'pret' : p.statut, publieLe: p.statut === 'publie' ? '' : p.publieLe });
      if (tous) toast('Publié partout : le post passe en « Publié »');
    },
    'pub-wa': async t => {
      const p = P(t.dataset.id), s = soc(p.entrepriseId), k = (s.contacts || []).find(x => x.id === $('#wa-' + p.id)?.value), txt = legende(p, 'whatsapp') || legende(p, netsDe(p)[0] || 'facebook');
      if (!k) return toast('Choisis un contact');
      if (k.type === 'groupe' || /^https?:/i.test(k.tel)) { await copy(txt); if (/^https?:/i.test(k.tel)) window.open(k.tel, '_blank', 'noopener'); return toast('Texte copié : colle-le dans le groupe'); }
      const num = chiffres(k.tel); if (num.length < 9) return toast('Numéro invalide pour ' + k.nom);
      if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text: txt }); return; } catch (e) { if (e.name === 'AbortError') return; } }
      window.open(`https://wa.me/${num}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener');
    },
    /* médias */
    'med-open': async t => {
      const p = P(t.dataset.id), s = soc(p.entrepriseId);
      try { const r = await M.indexer(s, { force: true }); const prop = M.proposer(p, r.files).map(x => x.nom), deja = (p.media?.fichiers || []).map(x => x.nom);
        ui.med = { id: p.id, files: r.files, lies: r.lies, refuses: r.refuses, details: r.details, propose: prop, sel: new Set(deja.length ? deja : prop) }; ui.med.propose = [...new Set([...prop, ...deja])]; renderMed(); } catch (e) { toast('Dossier inaccessible : ' + e.message); }
    },
    'med-choisir': async () => {
      const d = ui.med; if (!d) return; const p = P(d.id), s = soc(p.entrepriseId);
      try {
        let dos = (s.dossiers || []).find(x => x.id === 'rec-C');
        if (!dos) { await M.ensureDossiersLocaux(app); dos = { id: 'rec-C' }; }
        const nom = await FS.link(s.id, dos.id); M.oublier(s.id);
        const r = await M.indexer(s, { geste: true, force: true }); const prop = M.proposer(p, r.files).map(x => x.nom);
        d.files = r.files; d.lies = r.lies; d.refuses = r.refuses; d.details = r.details; d.propose = prop; d.sel = new Set(prop); renderMed();
        toast(`Dossier « ${nom} » choisi : ${r.files.length} fichier(s) trouvé(s), ${prop.length} pour ce post`, 6000);
      } catch (e) { if (!(e && e.name === 'AbortError')) toast('Échec : ' + (e && e.message || e), 6000); }
    },
    'med-fichiers': async () => {
      const d = ui.med; if (!d) return; const p = P(d.id), s = soc(p.entrepriseId);
      let fl; try { fl = await M.choisir(s); } catch (e) { if (e && e.name === 'AbortError') return; return alert('Choix impossible : ' + (e && e.message || e)); }
      if (!fl.length) return;
      const sel = fl.map(f => infoFichier(f)); d.attente = 'Rattachement en cours…'; renderMed();
      try { const m = await rattacher(p, s, sel, fl); ui.med = null; renderMed(); c.render(); toast('Média rattaché : ' + fl.length + ' fichier(s), lisible sans autorisation', 5000); if (m.secours) alert('Rattaché. La miniature a été remplacée par une image simple (' + m.secours + ').'); }
      catch (e) { d.attente = ''; renderMed(); alert('Le rattachement a échoué : ' + (e && e.message || e)); }
    },
    'med-reautoriser': async () => {
      const d = ui.med; if (!d) return; const p = P(d.id), s = soc(p.entrepriseId);
      try { const r = await M.indexer(s, { geste: true, force: true }); const prop = M.proposer(p, r.files).map(x => x.nom);
        d.files = r.files; d.lies = r.lies; d.refuses = r.refuses; d.details = r.details; d.propose = prop; d.sel = new Set(prop); renderMed(); } catch (e) { toast('Échec : ' + (e && e.message || e), 6000); }
    },
    'med-toggle': t => { const d = ui.med; t.checked ? d.sel.add(t.dataset.nom) : d.sel.delete(t.dataset.nom); const n = $('#modal footer .muted'); if (n) n.textContent = d.sel.size + ' fichier(s) choisi(s)'; },
    'med-close': () => { ui.med = null; renderMed(); },
    'med-save': async () => {
      const d = ui.med, p = P(d.id), s = soc(p.entrepriseId), sel = d.files.filter(f => d.sel.has(f.name)).map(f => infoFichier(f));
      if (!sel.length) return toast('Coche au moins un fichier');
      d.attente = 'Fabrication de la miniature…'; renderMed();
      try { const m = await rattacher(p, s, sel, d.files); ui.med = null; renderMed(); c.render(); if (m.secours) alert('Médias rattachés, mais la miniature n\'a pas pu être fabriquée à partir de la vidéo (' + m.secours + '). Une image simple la remplace.'); toast(`Média rattaché (${m.kind === 'video' ? 'vidéo' : m.kind === 'carousel' ? 'carrousel' : 'image'}, miniature ${Math.round(m.posterOctets / 1024)} Ko)`); }
      catch (e) { d.attente = ''; renderMed(); alert('Le rattachement a échoué : ' + (e && e.message || e)); }
    },
    'med-retirer': async t => { if (!confirm('Retirer le média de ce post ? Les fichiers ne sont pas supprimés.')) return; try { const p0 = P(t.dataset.id); await M.oublierCopies(soc(p0.entrepriseId), (p0.media?.fichiers || []).map(f => f.nom)); } catch {} await savePost(t.dataset.id, { media: {} }); toast('Média retiré'); },
    'med-maj': async () => {
      // Un seul bouton : relit les dossiers d'enregistrement, prend pour chaque fichier l'exemplaire le PLUS RÉCENT (heure de modification),
      // remplace l'ancienne copie gardée par l'appli, refait la miniature et rattache les posts qui n'ont pas encore de média.
      toast('Mise à jour des médias…', 60000);
      const cibles = visibles().filter(p => !['publie', 'idee'].includes(p.statut));
      const ids = [...new Set(cibles.map(p => p.entrepriseId))], idx = {};
      await Promise.all(ids.map(async id => { try { idx[id] = await M.indexer(soc(id), { geste: true, force: true }); } catch { idx[id] = { files: [], details: [] }; } }));
      let maj = 0, neufs = 0, err = 0; const rapport = [];
      for (const p of cibles) {
        const sc = soc(p.entrepriseId), r = idx[p.entrepriseId] || { files: [] };
        try {
          if (!aMedia(p)) { const prop = M.proposer(p, r.files); if (prop.length) { await rattacher(p, sc, prop, r.files); neufs++; } continue; }
          let change = false;
          for (const f of p.media.fichiers) {
            const e = r.files.find(x => x.name === f.nom); if (!e) continue;
            const nouv = await M.plusRecent(e); if (!nouv) continue;
            const vieux = await M.gardee(sc, f.nom);
            if (!vieux || nouv.lastModified > vieux.lastModified || nouv.size !== vieux.size) { await M.garder(sc, f.nom, nouv); M.viderCache(sc.id, f.nom); change = true; }
          }
          if (change) { const { secours, ...media } = await M.construireMedia(sc, p.media.fichiers, [], p.titre); await savePost(p.id, { media, ...(p.statut === 'a_refaire' ? { statut: 'a_valider' } : {}) }); maj++; }
        } catch (e) { err++; rapport.push('« ' + p.titre + ' » : ' + (e && e.message || e)); }
      }
      toast(maj || neufs ? `${maj} média(s) remplacé(s) par la version la plus récente${neufs ? ', ' + neufs + ' rattaché(s)' : ''}${err ? ', ' + err + ' en échec' : ''}` : (err ? err + ' en échec' : 'Tout est déjà à jour'), 7000);
      if (err) alert('Échec pour :\n' + rapport.join('\n'));
      c.render();
    },
    'med-auto': async () => {
      const cibles = visibles().filter(p => !aMedia(p) && !['publie', 'idee'].includes(p.statut)); let ok = 0, sans = 0, err = 0; const rapport = [];
      if (!cibles.length) return toast('Aucun post sans média à rattacher');
      // 1) Recherche automatique dans les dossiers d'enregistrement déjà liés (sous-dossiers par date compris) : aucun fichier à choisir.
      toast('Recherche des médias dans vos dossiers…', 40000);
      const ids = [...new Set(cibles.map(p => p.entrepriseId))], idx = {};
      await Promise.all(ids.map(async id => { try { idx[id] = await M.indexer(soc(id), { geste: true, force: true }); } catch { idx[id] = { files: [], details: [] }; } }));
      for (const p of cibles) {
        const sc = soc(p.entrepriseId), r = idx[p.entrepriseId] || { files: [] }, prop = M.proposer(p, r.files);
        if (!prop.length) { sans++; continue; }
        try { await rattacher(p, sc, prop, r.files); ok++; } catch (e) { err++; rapport.push('« ' + p.titre + ' » : ' + (e && e.message || e)); }
      }
      if (ok) {
        toast(`${ok} post(s) rattaché(s) automatiquement${sans ? ', ' + sans + ' sans fichier correspondant' : ''}${err ? ', ' + err + ' en échec' : ''}`, 7000);
        if (err) alert('Échec pour :\n' + rapport.join('\n'));
        return c.render();
      }
      // 2) Rien trouvé dans les dossiers liés : on propose le choix de fichiers en secours, en disant pourquoi.
      const raison = ids.map(id => (idx[id]?.details || []).join(' · ')).filter(Boolean).join(' | ') || 'aucun dossier d\'enregistrement lié sur cet ordinateur';
      toast('Rien trouvé automatiquement (' + raison + '). Choisis les fichiers.', 9000);
      const sc0 = soc(cibles[0].entrepriseId); let fl;
      try { fl = await M.choisir(sc0); } catch (e) { if (e && e.name === 'AbortError') return; return alert('Choix impossible : ' + (e && e.message || e)); }
      if (!fl.length) return;
      toast('Rattachement…', 40000);
      for (const p of cibles) {
        const sc = soc(p.entrepriseId), prop = M.proposer(p, fl); if (!prop.length) continue;
        try { await rattacher(p, sc, prop, fl); ok++; } catch (e) { err++; rapport.push('« ' + p.titre + ' » : ' + (e && e.message || e)); }
      }
      toast(`${ok} post(s) rattaché(s)${err ? ', ' + err + ' en échec' : ''}`, 7000);
      if (!ok) alert('Aucun des fichiers choisis ne correspond à un post (le nom doit contenir la date et le titre : « Société - AAAA-MM-JJ - Titre - Réseau »).' + (rapport.length ? '\n\n' + rapport.join('\n') : ''));
    },
    'med-autoriser': async () => { for (const sc of app.societes) { try { await M.indexer(sc, { geste: true, force: true }); } catch {} } c.render(); },
    'pub-modele': t => { const s = soc(t.dataset.s); copy([s.waAccueil, s.waAbsence, s.waRapides].filter(Boolean)[Number(t.dataset.i)]); },
  };
  /* ============================== MÉDIAS ============================== */
  const infoFichier = (f, d) => f.p || { nom: f.name, type: f.kind, role: 'principal', reseau: '', n: 0 };
  const etiquette = f => [f.type === 'video' ? 'vidéo' : 'image', f.role === 'story' ? 'Story ' + (f.n || '') : f.role === 'slide' ? 'carrousel ' + (f.n || '') : '', f.reseau ? NETS[f.reseau]?.l : ''].filter(Boolean).join(' · ');
  function renderMed() {
    const d = ui.med; let m = $('#modal'); if (!d) { m?.remove(); return; }
    if (!m) { m = document.createElement('div'); m.id = 'modal'; document.body.appendChild(m); }
    const p = P(d.id), prop = new Set(d.propose), ligne = f => `<li><label class="chk"><input type="checkbox" data-act="med-toggle" data-nom="${esc(f.name)}" ${d.sel.has(f.name) ? 'checked' : ''}> <span><b>${esc(f.name)}</b><span class="muted small"> — ${esc(etiquette(infoFichier(f)))} · ${esc(f.dossier)}</span></span></label></li>`;
    const a = d.propose.map(n => d.files.find(f => f.name === n)).filter(Boolean), b = d.files.filter(f => !prop.has(f.name)).sort((x, y) => y.name.localeCompare(x.name)).slice(0, 150);
    const corps = d.attente ? `<p>${esc(d.attente)}</p>` : `<div class="banner warn"><b>Le plus simple :</b> clique sur « Choisir le fichier vidéo… » en bas, sélectionne la vidéo (ou les images) dans l'Explorateur, c'est rattaché. Aucune autorisation à accorder.</div>${d.lies && !d.refuses ? `<p class="muted small">${(d.details || []).map(esc).join(' · ')}</p>` : ''}<p class="muted small">Ou coche ci-dessous des fichiers déjà trouvés dans tes dossiers, puis « Rattacher la sélection ».</p>
         <h3>Proposés pour « ${esc(p?.titre)} » (${a.length})</h3><ul class="dos">${a.map(ligne).join('') || '<li class="muted">Aucun fichier ne correspond au titre et à la date.</li>'}</ul>
         <h3>Autres fichiers (${d.files.length - a.length})</h3><ul class="dos">${b.map(ligne).join('') || '<li class="muted">—</li>'}</ul>`;
    m.innerHTML = `<div class="dialog wide"><header><h2>Média du post</h2>${d.attente ? '' : '<button class="btn ghost" data-act="med-close">✕</button>'}</header><div class="body">${corps}</div>
      <footer><span class="muted small">${d.sel.size} fichier(s) choisi(s)</span>${d.attente ? '' : '<button class="btn" data-act="med-fichiers">Choisir le fichier vidéo…</button>'}${d.attente ? '' : '<button class="btn ghost" data-act="med-save">Rattacher la sélection</button>'}</footer></div>`;
  }
  async function rattacher(p, s, sel, indexes = []) {
    const { secours, ...media } = await M.construireMedia(s, sel, indexes, p.titre);
    for (const f of sel) { const x = indexes.find(i => i.name === f.nom); try { const file = x ? (x.file || await x.handle.getFile()) : await M.ouvrirFichier(s, f.nom); if (file) await M.garder(s, f.nom, file); } catch {} }
    await savePost(p.id, { media });
    if (secours) media.secours = secours;
    return media;
  }
  return { viewAvalider, viewPlanning, viewPublier, actions, renderMed };
}
