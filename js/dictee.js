// Dictée vocale : un bouton micro à côté d'un champ, on parle, le texte s'écrit tout seul.
// Utilise la reconnaissance vocale du navigateur (Chrome, Edge, Safari) ; rien n'est envoyé ailleurs par l'appli.
import { ic } from './icons.js';

const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const supporte = () => !!SR;

let s = null;   // dictée en cours : { rec, btn, champ, base, manuel, fini, essais }
export const actif = () => !!s;

const rendre = (btn, on) => {
  btn.classList.toggle('rec', on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', on ? 'Arrêter la dictée' : 'Dicter');
  btn.title = on ? 'Arrêter la dictée' : 'Dicter (parler pour écrire)';
  btn.innerHTML = ic(on ? 'square' : 'mic', 18);
};

/** Arrête la dictée en cours ; la promesse se résout quand le dernier mot est bien écrit dans le champ. */
export function arreter() {
  const cur = s; if (!cur) return Promise.resolve();
  cur.manuel = true;
  return new Promise(ok => { cur.fini = ok; try { cur.rec.stop(); } catch { terminer(cur); } setTimeout(() => terminer(cur), 1500); });
}

function terminer(cur) {
  if (s === cur) s = null;
  try { rendre(cur.btn, false); } catch {}
  const f = cur.fini; cur.fini = null; if (f) f();
}

function lancer(cur) {
  const rec = cur.rec = new SR();
  rec.lang = 'fr-FR'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
  const sep = cur.base && !/\s$/.test(cur.base) ? ' ' : '';
  let aEcrit = false;
  rec.onresult = e => {
    let txt = '';
    for (let i = 0; i < e.results.length; i++) txt += e.results[i][0].transcript;   // on reconstruit tout (évite les doublons sur Android)
    txt = txt.replace(/\s+/g, ' ').trim(); if (!txt) return;
    aEcrit = true; cur.essais = 0;
    cur.champ.value = cur.base + sep + txt;
    cur.champ.dispatchEvent(new Event('input', { bubbles: true }));
    if (cur.champ.scrollHeight > cur.champ.clientHeight && cur.champ.tagName === 'TEXTAREA') cur.champ.scrollTop = cur.champ.scrollHeight;
  };
  rec.onerror = e => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    cur.erreur = e.error; cur.manuel = true;
    cur.toast(e.error === 'not-allowed' || e.error === 'service-not-allowed'
      ? "Micro refusé : autorise le micro pour ce site dans le navigateur (cadenas à côté de l'adresse), ou utilise le micro du clavier du téléphone."
      : e.error === 'network' ? 'La dictée a besoin d\'internet.' : 'Dictée interrompue (' + e.error + ').', 6000);
  };
  rec.onend = () => {
    if (s !== cur) return terminer(cur);
    if (cur.manuel) return terminer(cur);
    // Le navigateur coupe après un silence : on repart en gardant ce qui est déjà écrit.
    cur.base = cur.champ.value; cur.essais = aEcrit ? 0 : cur.essais + 1;
    if (cur.essais >= 3) { cur.toast("Je n'entends rien : dictée arrêtée."); return terminer(cur); }
    try { lancer(cur); } catch { terminer(cur); }
  };
  rec.start();
}

/** Clic sur un bouton micro : démarre la dictée dans `champ`, ou l'arrête si elle y est déjà. */
export async function basculer(btn, champ, toast) {
  if (!SR) return toast("La dictée n'est pas disponible sur ce navigateur. Utilise le micro de ton clavier.");
  const memeBtn = s && s.btn === btn;
  await arreter();
  if (memeBtn) return;
  const cur = s = { rec: null, btn, champ, base: champ.value, manuel: false, fini: null, essais: 0, toast };
  rendre(btn, true);
  try { lancer(cur); } catch (e) { terminer(cur); toast('Impossible de démarrer la dictée.'); }
}
