// "Ask my portfolio": a tiny retrieval system over the text of this page.
// Chunks are read from the DOM, so every answer is quoted word for word from
// the page, and the citation links to the section it came from.

const STOP = new Set(('a an the and or but of to in on for with at by from as is are was were be been being ' +
  'do does did has have had he his him she her they them their it its this that these those what which who whom ' +
  'whose when where why how can could would should will shall may might must i you your me my we our us ' +
  'about any some tell show give me there here than then so if not no yes also just really very much many ' +
  'misbah uddin mohd khaja guy person someone portfolio page site please').split(' '));

// question words mapped onto words the page actually uses
const SYN = {
  study: ['tech', 'data', 'science', 'lords', 'institute', 'coursework'],
  studied: ['tech', 'data', 'science', 'lords', 'institute'],
  college: ['lords', 'institute', 'tech'],
  university: ['lords', 'institute', 'tech'],
  degree: ['tech', 'data', 'science'],
  education: ['tech', 'lords', 'coursework'],
  graduate: ['tech', '2026'],
  graduat: ['tech', '2026'],
  job: ['intern', 'smartbridge'],
  work: ['intern', 'smartbridge', 'built'],
  experience: ['intern', 'smartbridge'],
  company: ['smartbridge', 'flipnow'],
  internship: ['intern', 'smartbridge'],
  skill: ['toolkit'],
  stack: ['python', 'react', 'fastapi'],
  language: ['python', 'typescript', 'java'],
  contact: ['email', 'linkedin', 'github'],
  email: ['gmail', 'email'],
  hire: ['email', 'open', 'roles'],
  reach: ['email', 'linkedin'],
  live: ['hyderabad', 'india'],
  based: ['hyderabad', 'india', 'remote'],
  location: ['hyderabad', 'india', 'remote'],
  remote: ['remote', 'hyderabad'],
  rag: ['rag', 'retrieval', 'chunk', 'cite', 'source'],
  retrieval: ['rag', 'chunk'],
  llm: ['llm', 'rag', 'gemini', 'prompt'],
  vision: ['yolov8', 'opencv', 'detection'],
  cv: ['yolov8', 'opencv', 'detection'],
  earbud: ['splitbud', 'earbud', 'audio'],
  audio: ['splitbud', 'audio', 'earbud'],
  music: ['music', 'emotion'],
  health: ['triage', 'careconnect', 'patient'],
  medical: ['triage', 'careconnect', 'patient'],
  resume: ['talentai', 'resume', 'ranking'],
  helmet: ['helmet', 'rider'],
  car: ['vehicle', 'plate'],
  accuracy: ['97', 'detection', 'accuracy'],
  ai: ['ai', 'llm', 'genai'],
  genai: ['genai', 'llm', 'rag'],
  agent: ['agent'],
  claude: ['claude', 'mcp'],
  teach: ['knowledge', 'transfer', 'session'],
};

function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es') && !w.endsWith('ses')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

const SYNS = () => Object.fromEntries(Object.entries(SYN).map(([k, v]) => [stem(k), v]));

function tokens(text) {
  return text.toLowerCase()
    .replace(/[’']/g, '')
    .replace(/b\.tech/g, 'btech tech')
    .split(/[^a-z0-9+#.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w && !STOP.has(w))
    .map(stem);
}

function buildChunks() {
  const out = [];
  const add = (text, source, href, word) => {
    text = text.replace(/\s+/g, ' ').trim();
    if (text) out.push({ text, source, href, word, toks: tokens(text + ' ' + source) });
  };

  document.querySelectorAll('.case').forEach((c) => {
    const title = c.querySelector('h3').textContent.trim();
    const meta = c.querySelector('.meta')?.textContent || '';
    const word = c.id.replace('case-', '') === 'pdfs' ? 'RAG' : title.split(' ')[0].toUpperCase();
    c.querySelectorAll('.case-body p').forEach((p) => {
      const t = p.classList.contains('stack') ? `${title} is built with ${p.textContent.trim().replace(/\s*·\s*/g, ', ')}.` : p.textContent;
      add(t + (p === c.querySelector('.case-body p') ? ` (${meta})` : ''), `Work › ${title}`, '#' + c.id, word);
    });
  });

  document.querySelectorAll('.exp-item').forEach((e) => {
    if (e.tagName === 'FIGURE') return;
    add(e.textContent, 'Experience › SmartBridge', '#experience', 'SMARTBRIDGE');
  });

  document.querySelectorAll('.tk-group').forEach((g) => {
    const name = g.querySelector('.tk-name').textContent.trim();
    const items = [...g.querySelectorAll('li')].map((li) => li.textContent.trim());
    add(`${name}: ${items.join(', ')}.`, `Toolkit › ${name}`, '#toolkit', 'TOOLKIT');
  });

  document.querySelectorAll('.tl tbody tr').forEach((tr) => {
    const cells = [...tr.cells].map((td) => td.textContent.trim());
    const isEdu = /tech|coursework/i.test(cells[0]);
    add(cells.join(', ') + '.', isEdu ? 'Education' : 'Timeline', '#timeline', isEdu ? 'B.TECH' : 'NOW');
  });

  const facts = [...document.querySelectorAll('.facts li')].map((li) => li.textContent.trim());
  add(facts.join('. ') + '.', 'About', '#top', 'HELLO');
  add(document.querySelector('.statement p').textContent, 'About', '#top', 'HELLO');
  add('Email misbahelegaent@gmail.com, or find me on LinkedIn and GitHub. Based in Hyderabad, India, and open to remote roles.',
    'Contact', '#contact', 'HELLO');
  return out;
}

function bm25(chunks) {
  const N = chunks.length;
  const df = new Map();
  let total = 0;
  chunks.forEach((c) => {
    total += c.toks.length;
    new Set(c.toks).forEach((t) => df.set(t, (df.get(t) || 0) + 1));
  });
  const avg = total / N;
  return (qToks, weight = () => 1) => chunks.map((c) => {
    let s = 0;
    const tf = new Map();
    c.toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1));
    const hits = [];
    new Set(qToks).forEach((q) => {
      const f = tf.get(q);
      if (!f) return;
      const idf = Math.log(1 + (N - df.get(q) + 0.5) / (df.get(q) + 0.5));
      s += weight(q) * idf * (f * 2.2) / (f + 1.2 * (0.25 + 0.75 * c.toks.length / avg));
      hits.push(q);
    });
    return { c, s, hits };
  }).sort((a, b) => b.s - a.s);
}

export function initAsk({ onAnswer } = {}) {
  const form = document.getElementById('ask-form');
  if (!form) return;
  const input = document.getElementById('q');
  const box = document.getElementById('answer');
  const qEl = document.getElementById('answer-q');
  const tEl = document.getElementById('answer-text');
  const sEl = document.getElementById('answer-src');
  const chunks = buildChunks();
  const search = bm25(chunks);
  const syn = SYNS();
  document.getElementById('chunk-count').textContent = chunks.length;

  let typing = null;
  function type(el, text) {
    clearInterval(typing);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) { el.textContent = text; return; }
    let i = 0;
    el.textContent = '';
    typing = setInterval(() => {
      i += 3;
      el.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(typing);
    }, 16);
  }

  function ask(question) {
    question = question.trim();
    if (!question) return;
    let q = tokens(question);
    const expanded = [...q];
    q.forEach((t) => (syn[t] || []).forEach((s) => expanded.push(stem(s))));
    const typed = new Set(q);
    const ranked = search(expanded, (t) => (typed.has(t) ? 2 : 1));
    const top = ranked[0];
    const ok = top && top.s > 2;
    qEl.textContent = question;
    box.classList.toggle('is-refusal', !ok);
    if (ok) {
      type(tEl, top.c.text);
      sEl.innerHTML = '';
      const a = document.createElement('a');
      a.href = top.c.href;
      a.textContent = top.c.source;
      sEl.append('Source: ', a, ` · retrieved 1 of ${chunks.length} chunks · matched “${[...new Set(top.hits)].slice(0, 4).join('”, “')}”`);
      onAnswer && onAnswer({ ok: true, word: top.c.word });
    } else {
      type(tEl, 'Not in my sources. This page doesn’t say, so I won’t guess. Try asking about a project, the internship, skills or education.');
      sEl.textContent = top && top.s > 0
        ? `Closest chunk scored ${top.s.toFixed(2)}, below the 2.00 needed to answer.`
        : 'No chunk shared a word with the question.';
      onAnswer && onAnswer({ ok: false });
    }
  }

  form.addEventListener('submit', (e) => { e.preventDefault(); ask(input.value); });
  document.querySelectorAll('.chip').forEach((b) => b.addEventListener('click', () => {
    input.value = b.textContent;
    ask(b.textContent);
  }));
}
