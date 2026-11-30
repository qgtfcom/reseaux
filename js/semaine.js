// Sauvegarde de la semaine : un ZIP par société et par semaine (lundi → dimanche), rangé sur Google Drive (G:).
// Contenu : tous les fichiers produits (vidéos, images) du dossier d'enregistrement de CET ordinateur + les textes des posts.
// Règle de sécurité : le ZIP est écrit, RELU et comparé ; les fichiers du PC ne sont supprimés qu'ensuite, et seulement ceux qui sont dans le ZIP.
import * as DB from './db.js';
import * as FS from './fs.js';
import { zip } from './zip.js';
import { ecrireEtVerifier, texteLisible } from './archive.js';

export const DOSSIER_ZIP = 'Sauvegardes semaine';
export const DOSSIER_PC = 'Sauvegardes';
const MAX_ZIP = 1.2 * 1024 * 1024 * 1024;
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const sain = s => String(s || 'societe').trim().replace(/[\\/:*?"<>|]/g, '').replace(/\s+/g, ' ');
export const mo = n => n >= 1e9 ? (n / 1e9).toFixed(1) + ' Go' : n >= 1e6 ? Math.round(n / 1e6) + ' Mo' : Math.max(1, Math.round(n / 1e3)) + ' Ko';

export function lundiDe(jour) { const d = new Date(jour + 'T12:00'); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); }
export const lundiCourant = () => lundiDe(iso(new Date()));
export function lundiPrecedent() { const d = new Date(lundiCourant() + 'T12:00'); d.setDate(d.getDate() - 7); return iso(d); }
export function libelleSemaine(l) {
  const a = new Date(l + 'T12:00'), b = new Date(a); b.setDate(b.getDate() + 6);
  const f = d => d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  return `du ${f(a)} au ${f(b)}`;
}

/** Rappel : dû tant que la semaine écoulée n'a pas été sauvegardée (ou passée). */
export async function rappel() {
  const fait = (await DB.getMeta('semaine.fait', '')) || '', prev = lundiPrecedent();
  return { du: fait < prev, semaine: prev, fait };
}
export async function marquer(lundi) { const fait = (await DB.getMeta('semaine.fait', '')) || ''; if (lundi > fait) await DB.setMeta('semaine.fait', lundi); }

/** Faut-il afficher la fenêtre de rappel (une fois par jour, à partir de 6 h) ? */
export async function popupDu() {
  const r = await rappel(); if (!r.du) return false;
  if (new Date().getHours() < 6) return false;
  return (await DB.getMeta('semaine.popup', '')) !== iso(new Date());
}
export const popupVu = () => DB.setMeta('semaine.popup', iso(new Date()));

export async function notifier(titre, corps) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker?.getRegistration();
    const o = { body: corps, tag: 'pr-semaine', icon: './icons/icon-192.png' };
    if (reg) await reg.showNotification(titre, o); else new Notification(titre, o);
  } catch {}
}
export const badge = n => { try { n ? navigator.setAppBadge?.(n) : navigator.clearAppBadge?.(); } catch {} };

const dossierPC = s => (s.dossiers || []).find(d => d.id === 'rec-C');
const dossiersG = s => (s.dossiers || []).filter(d => d.role === 'enregistrement' && d.id !== 'rec-C');

async function parcourir(h) {
  const out = [], jours = []; let vus = 0;
  async function walk(dir, path, prof, jour) {
    for await (const [name, e] of dir.entries()) {
      if (++vus > 20000) return;
      if (e.kind === 'directory') {
        if (prof < 3 && !name.startsWith('.')) {
          const j = /^\d{4}-\d{2}-\d{2}$/.test(name) ? name : jour;
          if (j === name) jours.push({ parent: dir, name, path: path + name + '/' });
          await walk(e, path + name + '/', prof + 1, j);
        }
      } else if (FS.kindOf(name) === 'image' || FS.kindOf(name) === 'video') {
        const file = await e.getFile();
        out.push({ name, path: path + name, parent: dir, file, date: jour || iso(new Date(file.lastModified)) });
      }
    }
  }
  await walk(h, '', 0, null);
  return { fichiers: out, jours };
}

const avec = (p, ms) => Promise.race([p, new Promise(r => setTimeout(() => r('delai'), ms))]);
const accorde = async h => { try { return (await avec(h.queryPermission({ mode: 'readwrite' }), 5000)) === 'granted'; } catch { return false; } };

/** Repère, par société, les semaines qui ont des fichiers sur le PC. Ne demande AUCUNE autorisation (rien ne peut rester bloqué) :
 *  les dossiers à autoriser ou à choisir sont renvoyés dans `actions`, chacun avec son propre bouton. */
export async function scanner(app, onEtape = () => {}) {
  const items = [], problemes = [], actions = [], cur = lundiCourant();
  for (const s of app.societes) {
    const dp = dossierPC(s); if (!dp) continue;
    const hPC = await FS.handleOf(s.id, dp.id), gd = dossiersG(s);
    let hG = null, ok = true;
    if (!hPC) { actions.push({ sid: s.id, did: dp.id, nom: dp.nom, mode: 'choisir', soc: s.nom }); ok = false; }
    else if (!(await accorde(hPC))) { actions.push({ sid: s.id, did: dp.id, nom: dp.nom, mode: 'autoriser', soc: s.nom }); ok = false; }
    for (const d of gd) { const h = await FS.handleOf(s.id, d.id); if (h && !hG && await accorde(h)) hG = h; }
    if (!hG && gd.length) {
      const d = gd[0], h = await FS.handleOf(s.id, d.id);
      actions.push({ sid: s.id, did: d.id, nom: d.nom, mode: h ? 'autoriser' : 'choisir', soc: s.nom }); ok = false;
    } else if (!gd.length) { problemes.push(`${s.nom} : aucun dossier Google Drive (G:) dans Sociétés › Modifier › Dossiers.`); ok = false; }
    if (!ok) continue;
    onEtape(`Lecture du dossier ${s.nom}…`);
    const { fichiers, jours } = await avec(parcourir(hPC), 90000).then(r => { if (r === 'delai') throw new Error('lecture trop longue'); return r; });
    const par = new Map();
    for (const f of fichiers) { const l = lundiDe(f.date); if (!par.has(l)) par.set(l, []); par.get(l).push(f); }
    const semaines = [...par.entries()].sort((x, y) => y[0].localeCompare(x[0])).map(([lundi, fl]) => ({
      lundi, fichiers: fl, octets: fl.reduce((n, f) => n + f.file.size, 0), coche: lundi < cur,
    }));
    if (semaines.length) items.push({ societe: s, hPC, hG, jours, semaines });
  }
  return { items, problemes, actions };
}

function postsDeLaSemaine(app, societe, lundi, noms) {
  const fin = new Date(lundi + 'T12:00'); fin.setDate(fin.getDate() + 6); const f = iso(fin);
  return app.posts.filter(p => p.entrepriseId === societe.id && p.statut !== 'idee' &&
    ((String(p.date || '') >= lundi && String(p.date || '') <= f) || (p.media?.fichiers || []).some(x => noms.has(x.nom))));
}

async function viderSiVide(j) {
  try { const h = await j.parent.getDirectoryHandle(j.name); for await (const _ of h.entries()) return false; await j.parent.removeEntry(j.name); return true; } catch { return false; }
}

/** Sauvegarde les semaines cochées. `suppr` : supprimer du PC après vérification. */
export async function sauvegarder(app, items, suppr, onEtape = () => {}) {
  const rapport = [];
  for (const it of items) for (const sem of it.semaines.filter(w => w.coche)) {
    const nom = `${sain(it.societe.nom)} - ${sem.lundi} - Semaine ${libelleSemaine(sem.lundi)} - Sauvegarde.zip`;
    const lib = `${it.societe.nom} · semaine ${libelleSemaine(sem.lundi)}`;
    try {
      if (sem.octets > MAX_ZIP) throw new Error(`trop volumineux pour un seul ZIP (${mo(sem.octets)}). Sauvegarde cette semaine en plusieurs fois, ou garde-la sur le PC.`);
      const files = [], noms = new Set(sem.fichiers.map(f => f.name));
      let i = 0;
      for (const f of sem.fichiers) {
        onEtape(`${lib} : lecture de ${f.name} (${++i}/${sem.fichiers.length})…`);
        files.push({ name: 'fichiers/' + f.path, data: new Uint8Array(await f.file.arrayBuffer()), date: new Date(f.file.lastModified) });
      }
      const posts = postsDeLaSemaine(app, it.societe, sem.lundi, noms);
      files.unshift({ name: 'LISEZMOI.txt', data: `Sauvegarde Pilote Réseaux — ${it.societe.nom} — semaine ${libelleSemaine(sem.lundi)}\nCréée le ${new Date().toLocaleString('fr-FR')}\n\n${sem.fichiers.length} fichier(s) dans « fichiers » (vidéos et images produites, tels quels, sans perte) ; ${posts.length} post(s) dans posts.txt et posts.json.\n` });
      files.push({ name: 'posts.json', data: JSON.stringify(posts.map(p => ({ ...p })), null, 1) });
      files.push({ name: 'posts.txt', data: posts.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))).map(texteLisible).join('\n') || '(aucun post cette semaine)' });
      onEtape(`${lib} : création du ZIP…`);
      const bytes = zip(files);
      onEtape(`${lib} : écriture sur Google Drive et vérification…`);
      const dest = await it.hG.getDirectoryHandle(DOSSIER_ZIP, { create: true });
      const ecrit = await ecrireEtVerifier(dest, nom, bytes);
      onEtape(`${lib} : copie du ZIP sur le PC et vérification…`);
      const copie = await ecrireEtVerifier(await it.hPC.getDirectoryHandle(DOSSIER_PC, { create: true }), nom, bytes);   // 2e copie, relue elle aussi, avant toute suppression
      let supprimes = 0, echecs = 0;
      if (suppr) {
        onEtape(`${lib} : ZIP vérifié, nettoyage du PC…`);
        for (const f of sem.fichiers) { try { await f.parent.removeEntry(f.name); supprimes++; } catch { echecs++; } }
        for (const j of it.jours) await viderSiVide(j);
      }
      await marquer(sem.lundi);
      rapport.push({ ok: true, lib, msg: `${sem.fichiers.length} fichier(s), ${posts.length} post(s) → ${ecrit} (${mo(bytes.length)}) sur Google Drive + copie sur le PC (dossier ${DOSSIER_PC}), vérifiés` + (suppr ? ` · ${supprimes} supprimé(s) du PC` + (echecs ? `, ${echecs} non supprimé(s)` : '') : '') });
    } catch (e) {
      rapport.push({ ok: false, lib, msg: 'Échec, rien n\'a été supprimé : ' + (e.message || e) });
    }
  }
  return rapport;
}
