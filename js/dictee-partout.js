// Un seul bouton micro flottant : il apparaît sur le champ texte où l'on tape (n'importe lequel) et lance la dictée dans ce champ.
import * as Dictee from './dictee.js';
import { ic } from './icons.js';

const TYPES = new Set(['text', 'search', 'url', 'tel', '']);
let btn = null, champ = null;

const eligible = el => el && el.isConnected && !el.disabled && !el.readOnly && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && TYPES.has((el.getAttribute('type') || '').toLowerCase()))) &&
  !el.closest('.micro, [data-nodictee]') && !(el.parentElement && el.parentElement.querySelector(':scope > .micro:not(.flot)'));

function placer() {
  if (!btn || !champ) return;
  if (!champ.isConnected) return cacher(true);
  const r = champ.getBoundingClientRect();
  if (r.width < 80 || r.bottom < 0 || r.top > innerHeight) { btn.style.display = 'none'; return; }
  const haut = champ.tagName === 'TEXTAREA' ? r.top + 6 : r.top + (r.height - 34) / 2;
  btn.style.display = 'inline-flex'; btn.style.left = Math.max(4, r.right - 46) + 'px'; btn.style.top = Math.max(4, haut) + 'px';
}
function cacher(force) {
  if (!btn) return;
  if (!force && Dictee.actif()) return;
  btn.style.display = 'none'; champ = null;
}

export function init(toast) {
  if (!Dictee.supporte()) return;
  btn = document.createElement('button');
  btn.type = 'button'; btn.className = 'micro flot'; btn.setAttribute('aria-pressed', 'false'); btn.setAttribute('aria-label', 'Dicter'); btn.title = 'Dicter (parler pour écrire)';
  btn.innerHTML = ic('mic', 18); btn.style.display = 'none'; document.body.appendChild(btn);
  const garder = e => e.preventDefault();               // le clic sur le micro ne doit pas faire perdre le focus au champ
  btn.addEventListener('pointerdown', garder); btn.addEventListener('mousedown', garder);
  btn.addEventListener('click', e => {
    e.stopPropagation();
    if (champ) Dictee.basculer(btn, champ, toast);
  });
  document.addEventListener('focusin', e => {
    const el = e.target;
    if (el === btn) return;
    if (!eligible(el)) { cacher(); return; }
    if (Dictee.actif() && champ !== el) Dictee.arreter();
    champ = el; if (!el.dataset.pdp) { el.dataset.pdp = '1'; el.style.paddingRight = '56px'; }
    placer();
  });
  document.addEventListener('focusout', () => setTimeout(() => { if (!Dictee.actif() && document.activeElement !== champ) cacher(); }, 250));
  addEventListener('scroll', placer, true); addEventListener('resize', placer);
  setInterval(() => { if (champ) placer(); }, 600);
}
