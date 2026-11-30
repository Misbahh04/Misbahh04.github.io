import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createScene } from './scene.js';
import { initAsk } from './ask.js';

gsap.registerPlugin(ScrollTrigger);
window.__ready = true;

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ---------- split the name into letters ---------- */
function splitChars(el) {
  const text = el.textContent;
  el.textContent = '';
  [...text].forEach((c) => {
    if (c === ' ') { el.appendChild(document.createTextNode(' ')); return; }
    const s = document.createElement('span');
    s.className = 'ch';
    s.textContent = c;
    el.appendChild(s);
  });
  return $$('.ch', el);
}
const nameChars = splitChars($('.name-line'));
const pinChars = splitChars($('.pin-title'));
if (!fine) $('.window-hint').textContent = 'Touch and drag through the field';

/* ---------- WebGL ---------- */
const canvas = $('#gl');
let scene = null;
try { scene = createScene(canvas, { reduced }); } catch (e) { scene = null; }
if (!scene) canvas.style.display = 'none';

/* ---------- smooth scroll ---------- */
let lenis = null;
if (!reduced) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
}
$$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
  const id = a.getAttribute('href');
  const target = id === '#top' ? 0 : $(id);
  if (target === null) return;
  e.preventDefault();
  if (lenis) lenis.scrollTo(target, { duration: 1.6, offset: 0 });
  else if (target === 0) scrollTo(0, 0);
  else target.scrollIntoView();
  history.replaceState(null, '', id);
}));

/* ---------- loader ---------- */
const loader = $('.loader');
const countEl = $('#count');
function finishLoader() {
  if (reduced) {
    loader.remove();
    scene?.setShape('brain', { duration: 0 });
    return;
  }
  const tl = gsap.timeline({ onComplete: () => { loader.remove(); lenis?.start(); } });
  tl.to(loader, { yPercent: -100, duration: 1.1, ease: 'expo.inOut' })
    .call(() => scene?.setShape('brain', { duration: 2.6 }), null, 0.2)
    .from(nameChars, { yPercent: 105, duration: 1.2, ease: 'expo.out', stagger: 0.045 }, 0.55)
    .from('.links .tile, .rail-left > *, .rail-right > *', { opacity: 0, y: 24, duration: 0.9, ease: 'expo.out', stagger: 0.05 }, 0.8)
    .from('.statement', { opacity: 0, y: 32, duration: 1, ease: 'expo.out' }, 1);
}
if (reduced) {
  finishLoader();
} else {
  const counter = { v: 0 };
  const fontsReady = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2500))]);
  gsap.to(counter, {
    v: 100, duration: 1.7, ease: 'power2.inOut',
    onUpdate: () => { countEl.textContent = Math.round(counter.v); },
    onComplete: () => fontsReady.then(finishLoader),
  });
}

/* ---------- particles follow the page ---------- */
let lastWord = null;
const dims = { brain: 0.95, chunks: 0.55, galaxy: 0.8 };
$$('[data-shape]').forEach((sec) => {
  const shape = sec.dataset.shape;
  ScrollTrigger.create({
    trigger: sec, start: 'top 55%', end: 'bottom 45%',
    onToggle: (self) => {
      if (!self.isActive || !scene) return;
      if (shape === 'chunks' && lastWord) scene.setShape(null, { word: lastWord });
      else scene.setShape(shape);
      scene.setDim(dims[shape] ?? 0.9);
    },
  });
});
// only draw while a see-through section is on screen
if (scene) {
  const seen = new Set();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => (e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)));
    scene.setVisible(seen.size > 0);
  });
  $$('.hero, .ask, .contact').forEach((s) => io.observe(s));
}

/* ---------- ask my portfolio ---------- */
initAsk({
  onAnswer: ({ ok, word }) => {
    if (!scene) return;
    if (ok) { lastWord = word; scene.setShape(null, { word, duration: 1.8 }); scene.setDim(0.6); }
    else { lastWord = null; scene.setShape('cloud', { duration: 1.4 }); scene.setDim(0.45); }
  },
});

/* ---------- entrances ---------- */
if (!reduced) {
  $$('[data-reveal]').forEach((el) => {
    const targets = el.tagName === 'TR' ? [el] : [...el.children];
    gsap.set(targets, { opacity: 0, y: 28 });
    ScrollTrigger.create({
      trigger: el, start: 'top 88%', once: true,
      onEnter: () => gsap.to(targets, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', stagger: 0.075 }),
    });
  });
  gsap.from(pinChars, {
    yPercent: 100, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.04,
    scrollTrigger: { trigger: '.experience', start: 'top 75%', once: true },
  });
  gsap.from('.work-head', {
    opacity: 0, y: 40, duration: 1, ease: 'expo.out',
    scrollTrigger: { trigger: '.work', start: 'top 80%', once: true },
  });
  gsap.from('.tl-day', {
    opacity: 0, y: 24, duration: 0.9, ease: 'expo.out',
    scrollTrigger: { trigger: '.timeline', start: 'top 80%', once: true },
  });
  gsap.from('.contact-line, .email, .contact-foot', {
    opacity: 0, y: 60, duration: 1.2, ease: 'expo.out', stagger: 0.1,
    scrollTrigger: { trigger: '.contact', start: 'top 70%', once: true },
  });
  gsap.from('.footer-name', {
    yPercent: 40, opacity: 0, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: '.footer', start: 'top 85%', once: true },
  });

  // scroll-linked moves
  gsap.to('.name-line', {
    xPercent: -6, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
  gsap.fromTo('.photo-tile img', { scale: 1.18 }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true },
  });
  gsap.fromTo('.exp-pic img', { scale: 1.15 }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.exp-pic', start: 'top bottom', end: 'bottom top', scrub: true },
  });
  gsap.fromTo('.case-pic img', { scale: 1.08 }, {
    scale: 1, ease: 'none',
    scrollTrigger: { trigger: '.case-pic', start: 'top bottom', end: 'bottom top', scrub: true },
  });
  gsap.fromTo('.footer-name', { xPercent: 4 }, {
    xPercent: -4, ease: 'none',
    scrollTrigger: { trigger: '.footer', start: 'top bottom', end: 'bottom bottom', scrub: true },
  });

  // scroll speed bends the work list and pushes the marquee
  if (lenis) {
    const skew = gsap.quickTo('.names', 'skewY', { duration: 0.5, ease: 'power3' });
    const track = $('.marquee-track');
    lenis.on('scroll', ({ velocity }) => {
      skew(gsap.utils.clamp(-5, 5, velocity * -0.12));
      track.style.animationDuration = `${gsap.utils.clamp(10, 38, 38 - Math.abs(velocity) * 1.4)}s`;
    });
  }
}

/* ---------- work: names passing the held square ---------- */
const items = $$('.frame-item');
const kind = $('#frame-kind');
const year = $('#frame-year');
const video = $('.frame-video');
function setCurrent(a) {
  $$('.names a').forEach((n) => n.classList.toggle('is-current', n === a));
  items.forEach((it) => it.classList.toggle('is-on', it.dataset.for === a.dataset.key));
  kind.textContent = a.dataset.kind;
  year.textContent = a.dataset.year;
  if (video) {
    if (a.dataset.key === 'vehicles' && !reduced) video.play().catch(() => {});
    else video.pause();
  }
}
const firstName = $('.names a');
if (firstName) setCurrent(firstName);
const nameIO = new IntersectionObserver((entries) => {
  entries.forEach((e) => { if (e.isIntersecting) setCurrent(e.target); });
}, { rootMargin: '-48% 0px -48% 0px' });
$$('.names a').forEach((a) => nameIO.observe(a));
if (reduced && video) video.removeAttribute('autoplay');

/* ---------- toolkit: point at a skill ---------- */
const desc = $('#tk-desc');
$$('.tk-group li').forEach((li) => {
  li.addEventListener('mouseenter', () => {
    $$('.tk-group li.is-on').forEach((x) => x.classList.remove('is-on'));
    li.classList.add('is-on');
    desc.textContent = li.dataset.d;
  });
});

/* ---------- cursor ---------- */
const cursor = $('.cursor');
if (fine && cursor && !reduced) {
  const pos = { x: innerWidth / 2, y: innerHeight / 2 };
  const xTo = gsap.quickTo(cursor, 'x', { duration: 0.35, ease: 'power3' });
  const yTo = gsap.quickTo(cursor, 'y', { duration: 0.35, ease: 'power3' });
  addEventListener('pointermove', (e) => { pos.x = e.clientX; pos.y = e.clientY; xTo(pos.x); yTo(pos.y); }, { passive: true });
  document.addEventListener('pointerover', (e) => {
    cursor.classList.toggle('is-link', !!e.target.closest('a, button, input, .tk-group li'));
  });
  document.addEventListener('pointerleave', () => cursor.classList.add('is-hidden'));
  document.addEventListener('pointerenter', () => cursor.classList.remove('is-hidden'));
}

/* ---------- magnetic controls ---------- */
if (fine && !reduced) {
  $$('[data-magnetic]').forEach((el) => {
    const xTo = gsap.quickTo(el, 'x', { duration: 0.4, ease: 'power3' });
    const yTo = gsap.quickTo(el, 'y', { duration: 0.4, ease: 'power3' });
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      xTo((e.clientX - r.left - r.width / 2) * 0.25);
      yTo((e.clientY - r.top - r.height / 2) * 0.25);
    });
    el.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
  });
}

addEventListener('load', () => ScrollTrigger.refresh());
