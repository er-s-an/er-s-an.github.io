import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('style.css', import.meta.url), 'utf8');
const script = readFileSync(new URL('script.js', import.meta.url), 'utf8');
const localization = readFileSync(new URL('i18n.js', import.meta.url), 'utf8');
import { liquidDistanceField } from './prepare-metal.mjs';

test('public content, anchors, local assets and brand credits are complete', () => {
  for (const match of html.matchAll(/(?:href|src)="([^"?#]+)"/g)) {
    if (!/^(https?:|data:|mailto:)/.test(match[1])) assert.ok(existsSync(new URL(match[1].replace(/^\//, ''), import.meta.url)), match[1]);
  }
  for (const match of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${match[1]}"`), match[1]);
  for (const text of ['Caesar', 'adventurex.svg', 'redstar-wordmark.png', 'brand-intro', 'CTO of', 'Explore my work', 'https://makebook.xyz', 'https://x.com/Aiyakale', 'turns stories into browser games', 'LLM Research Intern', 'Game Design Intern', 'AI &amp; New Media Intern', 'INJECTIVE BLOCKCHAIN × AI INNOVATION', 'AdventureX 2026.', 'We’re raising an angel round.']) assert.ok(html.includes(text), text);
  for (const obsolete of ['makebook.hk2048.online', 'pixelify', 'jacket', 'uniform-panel']) assert.ok(!(html + css + script).toLowerCase().includes(obsolete === 'jacket' ? 'jacket-body' : obsolete), obsolete);
  for (const match of css.matchAll(/url\('([^']+)'\)/g)) assert.ok(existsSync(new URL(match[1], import.meta.url)), match[1]);
  assert.ok(existsSync(new URL('assets/brands/SOURCES.md', import.meta.url)));
  assert.ok(css.includes('@media(prefers-reduced-motion:reduce)'));
  assert.ok(!html.includes('maximum-scale'));
  assert.equal((html.match(/<h1\b/g) || []).length, 1);
  assert.match(html, /class="id-top" id="brand-name">MAKEBOOK \/ STARTUP/);
  assert.match(html, /class="id-name" id="brand-role">CTO &amp; builder/);
  assert.ok(!css.includes('brand-depart'));
  for (const name of ['makebook', 'tencent', 'advx', 'redstar', 'caesar']) {
    const png = readFileSync(new URL(`assets/metal/${name}.png`, import.meta.url));
    assert.equal(png.toString('ascii', 1, 4), 'PNG');
    assert.equal(png.readUInt32BE(20) % 2, 0);
  }
});

test('distance fields preserve logo edges and reject empty masks', () => {
  const distanceField = liquidDistanceField;
  const mask = new Uint8Array(81);
  for (let y = 2; y <= 6; y++) for (let x = 2; x <= 6; x++) mask[y * 9 + x] = 255;
  const field = distanceField(mask, 9, 9);
  assert.ok(field[40] < field[22] && field[22] < 0);
  assert.ok(field[0] > field[10] && field[10] > 0);
  assert.equal(field[0], field[8]);
  assert.ok([...field].every(Number.isFinite));
  assert.throws(() => distanceField(new Uint8Array(81), 9, 9), /Empty/);
});

function setup({ reduced = false, hash = '#work', gpu = true, assetsDelay = 0, savedLanguage, browserLanguage = 'en-US', query = '', storageBlocked = false, session = new Map(), observe = false } = {}) {
  let now = 0, nextId = 1;
  const jobs = new Map();
  const schedule = (fn, delay, frame = false) => { const id = nextId++; jobs.set(id, { at: now + delay, fn, frame }); return id; };
  const element = (dataset = {}) => {
    const classes = new Set();
    return { dataset, attributes: {}, listeners: {}, textContent: '', hidden: true,
      classList: { add: (...v) => v.forEach(x => classes.add(x)), remove: (...v) => v.forEach(x => classes.delete(x)), contains: x => classes.has(x), toggle: (x, on) => on ? classes.add(x) : classes.delete(x) },
      style: { setProperty(k, v) { this[k] = v; }, removeProperty(k) { delete this[k]; } },
      setAttribute(k, v) { this.attributes[k] = v; }, getAttribute(k) { return this.attributes[k] ?? null; },
      addEventListener(k, fn) { this.listeners[k] = (event = { button: 0, preventDefault() {} }) => fn(event); }, contains() { return false; },
      getBoundingClientRect() { return { left: 200, top: 300, width: 700, height: 222 }; },
      animate(frames, options) { this.animation = { frames, options }; return { finished: new Promise(resolve => schedule(resolve, options.duration)), cancel() {} }; }
    };
  };
  const root = element(), button = element(), label = element(), symbol = element();
  root.lang = 'en';
  button.querySelector = q => q === '.motion-label' ? label : symbol;
  const intro = element(), logo = element(), veil = element(), introCanvas = element(), brandCanvas = element(), stage = element(), caption = element();
  const signature = element();
  signature.decode = () => Promise.resolve();
  signature.setAttribute('src', 'signature.webp');
  logo.querySelector = () => signature;
  const monogram = element();
  monogram.getBoundingClientRect = () => ({ left: 48, top: 25, width: 145, height: 46 });
  const hero = element();
  const names = ['makebook', 'tencent', 'advx', 'redstar'];
  const slides = names.map(brand => element({ brand }));
  slides[0].hidden = false;
  const buttons = names.map(brand => element({ brand }));
  buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === 0)));
  const scenes = [element(), element(), element()];
  const name = element(), role = element(), note = element();
  const one = { '.motion-button': button, '.brand-intro': intro, '.intro-logo': logo, '.intro-veil': veil, '.intro-liquid': introCanvas, '.brand-stage': stage, '.brand-liquid': brandCanvas, '.intro-caption': caption, '.hero-art': hero, '.monogram': monogram, '#brand-name': name, '#brand-role': role, '#brand-note': note };
  for (const selector of ['link[rel="canonical"]', 'meta[property="og:url"]', 'meta[property="og:locale"]', 'meta[property="og:locale:alternate"]']) one[selector] = element();
  names.forEach(brand => { one[`#brand-${brand} image`] = element(); });
  const many = { '.brand-slide': slides, '.brand-controls button': buttons, '[data-scroll-scene]': scenes };
  const languageButtons = ['en', 'zh'].map(language => element({ language }));
  many['[data-language]'] = languageButtons;
  const localizedText = [...html.matchAll(/<([a-z0-9]+)\b[^>]*data-i18n="([^"]+)"[^>]*>([\s\S]*?)<\/\1>/g)].map(([, , key, english]) => {
    const node = element(); node.setAttribute('data-i18n', key); node.innerHTML = english; return node;
  });
  many['[data-i18n]'] = localizedText;
  for (const [marker, attribute] of [['data-i18n-aria', 'aria-label'], ['data-i18n-content', 'content']]) {
    many[`[${marker}]`] = [...html.matchAll(new RegExp(`<[^>]*${marker}="([^"]+)"[^>]*>`, 'g'))].map(([tag, key]) => {
      const node = element(); node.setAttribute(marker, key); node.setAttribute(attribute, tag.match(new RegExp(`${attribute}="([^"]*)"`))[1]); return node;
    });
  }
  one['.language-switch'] = element();
  const media = { matches: reduced, addEventListener(_, fn) { this.change = fn; } };
  const window = { listeners: {}, addEventListener(k, fn) { this.listeners[k] = fn; } };
  if (observe) window.IntersectionObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(element) { element.intersect = isIntersecting => this.callback([{ target: element, isIntersecting }]); }
  };
  const document = { fonts: { ready: assetsDelay ? new Promise(resolve => schedule(resolve, assetsDelay)) : Promise.resolve() }, hidden: false, activeElement: null, listeners: {}, documentElement: root, querySelector: q => one[q], querySelectorAll: q => many[q] || [], addEventListener(k, fn) { this.listeners[k] = fn; }, dispatchEvent(event) { this.listeners[event.type]?.(event); } };
  const renderers = [];
  const createLiquidMetal = async (canvas, sources, width, height, onLoss) => {
    if (!gpu) throw new Error('WebGL unavailable');
    const renderer = { canvas, calls: [], onLoss, draw(...args) { this.calls.push(args); }, destroy() { this.destroyed = true; } };
    renderers.push(renderer);
    return renderer;
  };
  const location = { hash, href: `https://er-s-an.github.io/${query}${hash}` };
  const storage = new Map(savedLanguage ? [['caesar-language', savedLanguage]] : []);
  const localStorage = { getItem(key) { if (storageBlocked) throw new Error('Storage blocked'); return storage.get(key); }, setItem(key, value) { if (storageBlocked) throw new Error('Storage blocked'); storage.set(key, value); } };
  const sessionStorage = storageBlocked ? localStorage : { getItem: key => session.get(key), setItem: (key, value) => session.set(key, value) };
  const history = { state: null, replaceState(_, __, url) { location.href = String(url); location.hash = url.hash; } };
  runInNewContext(localization + '\n' + script, { document, window, IntersectionObserver: window.IntersectionObserver, createLiquidMetal, localStorage, sessionStorage, history, URL, Event, navigator: { language: browserLanguage }, matchMedia: () => media, location, scrollY: 0, innerHeight: 900, performance: { now: () => now }, setTimeout: (fn, delay) => schedule(fn, delay), clearTimeout: id => jobs.delete(id), requestAnimationFrame: fn => schedule(fn, 16, true), cancelAnimationFrame: id => jobs.delete(id) });
  async function advance(ms) {
    await new Promise(resolve => setImmediate(resolve));
    const end = now + ms;
    for (;;) {
      const due = [...jobs].filter(([, job]) => job.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!due) break;
      const [id, job] = due;
      jobs.delete(id); now = job.at; job.fn(job.frame ? now : undefined);
      await Promise.resolve();
    }
    now = end;
    await Promise.resolve();
  }
  return { root, button, label, media, intro, logo, slides, buttons, name, role, stage, hero, scenes, window, document, renderers, advance, languageButtons, localizedText, storage, location };
}

test('Chinese covers every marked field and English restores the original markup', async () => {
  const s = setup();
  const originals = s.localizedText.map(node => node.innerHTML);
  assert.equal(originals.length, (html.match(/data-i18n="/g) || []).length);
  s.languageButtons[1].listeners.click();
  assert.equal(s.root.lang, 'zh-Hans');
  const copy = JSON.parse(localization.slice(localization.indexOf('{'), localization.indexOf('\n};') + 2));
  for (const key of html.matchAll(/data-i18n(?:-aria|-content)?="([^"]+)"/g)) assert.equal(typeof copy[key[1]], 'string', key[1]);
  assert.match(s.localizedText.find(node => node.getAttribute('data-i18n') === 'hero.intro').innerHTML, /https:\/\/makebook.xyz/);
  assert.equal(s.role.textContent, 'CTO / 产品与工程');
  assert.equal(s.storage.get('caesar-language'), 'zh');
  assert.equal(new URL(s.location.href).hash, '#work');
  s.languageButtons[0].listeners.click();
  assert.equal(s.root.lang, 'en');
  assert.deepEqual(s.localizedText.map(node => node.innerHTML), originals);
});

test('language URLs override saved preferences; Chinese browsers have a sensible first visit', () => {
  assert.equal(setup({ browserLanguage: 'zh-HK' }).root.lang, 'zh-Hans');
  assert.equal(setup({ savedLanguage: 'zh', query: '?lang=en' }).root.lang, 'en');
  assert.equal(setup({ savedLanguage: 'en', query: '?lang=zh' }).root.lang, 'zh-Hans');
  const s = setup({ storageBlocked: true, query: '?lang=invalid&ref=cv' });
  s.languageButtons[1].listeners.click();
  assert.equal(s.root.lang, 'zh-Hans');
  const url = new URL(s.location.href);
  assert.equal(url.searchParams.get('ref'), 'cv');
  assert.equal(url.pathname, '/zh/');
  assert.equal(url.searchParams.get('lang'), null);
});

test('language changes preserve a playing transition and the paused state', async () => {
  const s = setup();
  await s.advance(30);
  s.buttons[1].listeners.click();
  await s.advance(300);
  s.languageButtons[1].listeners.click();
  await s.advance(950);
  assert.equal(s.role.textContent, 'AI Agent 工程实习生');
  s.button.listeners.click();
  assert.equal(s.button.getAttribute('aria-label'), '继续动效');
  s.languageButtons[0].listeners.click();
  assert.equal(s.root.classList.contains('motion-paused'), true);
  assert.equal(s.button.getAttribute('aria-label'), 'Resume animations');
  assert.equal(s.role.textContent, 'AI Agent Engineering Intern');
  s.buttons[2].listeners.click();
  s.languageButtons[1].listeners.click();
  assert.equal(s.role.textContent, '区块链 × AI 创新赛道 · 第一名');
});

test('pause during a brand transition cancels it cleanly; resume cycles again', async () => {
  const s = setup();
  await s.advance(4900);
  s.button.listeners.click();
  await s.advance(1000);
  assert.equal(s.slides.filter(x => !x.hidden).length, 1);
  assert.equal(s.slides[1].hidden, false);
  assert.equal(s.button.getAttribute('aria-label'), 'Resume animations');
  assert.equal(s.label.textContent, 'MOTION OFF');
  s.button.listeners.click();
  await s.advance(6500);
  assert.equal(s.role.textContent, 'Blockchain × AI · 1st place');
  assert.equal(s.buttons.filter(x => x.getAttribute('aria-pressed') === 'true').length, 1);
});

test('reduced motion skips intro and autoplay, but manual brand selection works', async () => {
  const s = setup({ reduced: true, hash: '' });
  await s.advance(10000);
  assert.equal(s.intro.hidden, true);
  assert.equal(s.button.disabled, true);
  assert.equal(s.slides[0].hidden, false);
  s.buttons[3].listeners.click();
  assert.equal(s.role.textContent, 'AI & New Media Intern');
  assert.equal(s.renderers.length, 0);
  s.media.matches = false; s.media.change();
  s.button.listeners.click();
  s.media.matches = true; s.media.change();
  s.media.matches = false; s.media.change();
  assert.equal(s.root.classList.contains('motion-paused'), true);
});

test('deep links skip the intro and defer the hero renderer until it enters view', async () => {
  for (const hash of ['#writing', '#hy4-review', '#open-source']) {
    const s = setup({ hash, observe: true });
    assert.equal(s.intro.hidden, true);
    assert.equal(s.hero.intersect, undefined);
    s.window.listeners.load();
    await s.advance(30);
    s.hero.intersect(false);
    s.languageButtons[1].listeners.click();
    await s.advance(6000);
    assert.equal(s.renderers.length, 0);
    assert.equal(s.slides[0].hidden, false);
    s.hero.intersect(true);
    await s.advance(100);
    assert.equal(s.renderers.length, 1);
    assert.equal(s.stage.classList.contains('has-liquid-metal'), true);
    s.hero.intersect(false);
    const count = s.renderers[0].calls.length;
    await s.advance(1000);
    assert.equal(s.renderers[0].calls.length, count);
    s.hero.intersect(true);
    await s.advance(100);
    assert.equal(s.renderers.length, 1);
    assert.ok(s.renderers[0].calls.length > count);
  }
});

test('the hero waits for both motion permission and a visible tab', async () => {
  const s = setup({ hash: '', observe: true, reduced: true });
  s.hero.intersect(true);
  assert.equal(s.renderers.length, 0);
  s.document.hidden = true; s.document.listeners.visibilitychange();
  s.media.matches = false; s.media.change();
  assert.equal(s.renderers.length, 0);
  s.document.hidden = false; s.document.listeners.visibilitychange();
  await s.advance(100);
  assert.equal(s.renderers.length, 1);
  assert.equal(s.intro.hidden, true);
});

test('intro plays only once per tab and tolerates unavailable session storage', async () => {
  const session = new Map();
  const first = setup({ hash: '', session, observe: true });
  assert.equal(first.intro.hidden, false);
  first.hero.intersect(true);
  await first.advance(2000);
  assert.equal(first.intro.hidden, true);
  assert.equal(first.renderers.length, 2);
  const repeat = setup({ hash: '#top', session, observe: true });
  assert.equal(repeat.intro.hidden, true);
  repeat.hero.intersect(true);
  await repeat.advance(100);
  assert.equal(repeat.renderers.length, 1);
  assert.equal(repeat.stage.classList.contains('has-liquid-metal'), true);
  const blocked = setup({ hash: '', storageBlocked: true });
  assert.equal(blocked.intro.hidden, false);
  await blocked.advance(2000);
  assert.equal(blocked.intro.hidden, true);
});

test('full-screen metal drains to a signature, docks to the measured header, and clears within two seconds', async () => {
  const s = setup({ hash: '#top' });
  await s.advance(100);
  assert.equal(s.intro.dataset.phase, 'loading');
  assert.ok(s.renderers[1].calls.some(([, , p, , width]) => p === 0 && width === 700));
  await s.advance(650);
  assert.equal(s.intro.hidden, false);
  assert.equal(s.root.classList.contains('intro-active'), true);
  assert.ok(s.renderers[1].calls.some(([, , p]) => p > .5 && p < 1));
  await s.advance(650);
  assert.equal(s.logo.animation.options.duration, 400);
  assert.ok(s.logo.animation.frames[1].transform.includes('scale(0.20714285714285716)'));
  await s.advance(500);
  assert.equal(s.intro.hidden, true);
  assert.equal(s.root.classList.contains('intro-active'), false);
});

test('intro waits for first-screen assets and slow loading has a bounded exit', async () => {
  const delayed = setup({ hash: '', assetsDelay: 500 });
  await delayed.advance(400);
  assert.equal(delayed.intro.dataset.phase, 'loading');
  await delayed.advance(150);
  assert.equal(delayed.intro.dataset.phase, 'draining');
  const slow = setup({ hash: '', assetsDelay: 10000 });
  await slow.advance(650);
  assert.equal(slow.intro.dataset.phase, 'loading');
  await slow.advance(2200);
  assert.equal(slow.intro.hidden, true);
});

test('manual morph reaches its final mark in under 1.2 seconds and idle lighting keeps moving', async () => {
  const s = setup();
  await s.advance(30);
  s.buttons[1].listeners.click();
  await s.advance(1200);
  const renderer = s.renderers[0];
  assert.equal(s.role.textContent, 'AI Agent Engineering Intern');
  assert.ok(renderer.calls.some(([, to, p]) => to === 1 && p === 1));
  const time = renderer.calls.at(-1)[3];
  await s.advance(200);
  assert.ok(renderer.calls.at(-1)[3] > time);
});

test('rapid choices keep a continuous surface and end on the latest destination', async () => {
  const s = setup();
  await s.advance(30);
  s.buttons[1].listeners.click();
  await s.advance(400);
  s.buttons[3].listeners.click();
  await s.advance(600);
  s.buttons[2].listeners.click();
  s.buttons[0].listeners.click();
  await s.advance(2500);
  assert.equal(s.role.textContent, 'CTO & builder');
  assert.ok(s.renderers[0].calls.some(([, , p]) => p > .45 && p < .55));
  assert.equal(s.slides.filter(x => !x.hidden).length, 1);
  assert.equal(s.buttons[0].getAttribute('aria-pressed'), 'true');
});

test('GPU failure or context loss keeps the selected logo and controls usable', async () => {
  const fallback = setup({ gpu: false, hash: '' });
  await fallback.advance(1000);
  assert.equal(fallback.intro.hidden, true);
  fallback.buttons[3].listeners.click();
  assert.equal(fallback.role.textContent, 'AI & New Media Intern');
  assert.equal(fallback.stage.classList.contains('has-liquid-metal'), false);
  const s = setup();
  await s.advance(30);
  s.buttons[2].listeners.click();
  await s.advance(300);
  s.renderers[0].onLoss();
  assert.equal(s.stage.classList.contains('has-liquid-metal'), false);
  assert.equal(s.slides[2].hidden, false);
});

test('backgrounding stops rendering and returns without a delayed transition', async () => {
  const s = setup();
  await s.advance(300);
  s.buttons[1].listeners.click();
  await s.advance(300);
  s.document.hidden = true; s.document.listeners.visibilitychange();
  const count = s.renderers[0].calls.length;
  await s.advance(5000);
  assert.equal(s.renderers[0].calls.length, count);
  s.document.hidden = false; s.document.listeners.visibilitychange();
  await s.advance(100);
  assert.ok(s.renderers[0].calls.length > count);
  assert.equal(s.role.textContent, 'AI Agent Engineering Intern');
});

test('user input dismisses the intro without blocking content or resurrecting it', async () => {
  const s = setup({ hash: '' });
  await s.advance(300);
  s.window.listeners.wheel({ type: 'wheel' });
  assert.equal(s.intro.hidden, true);
  await s.advance(2000);
  assert.equal(s.root.classList.contains('intro-active'), false);
  assert.equal(s.intro.dataset.endReason, 'wheel');
});

test('scroll transforms update together and are cleared when motion stops', async () => {
  const s = setup();
  await s.advance(30);
  assert.ok(Number(s.scenes[0].style['--scroll-progress']) > 0);
  s.button.listeners.click();
  assert.equal(s.scenes[0].style['--scroll-progress'], undefined);
  s.window.listeners.scroll();
  await s.advance(30);
  assert.equal(s.scenes[0].style['--scroll-progress'], undefined);
});


const publicPages = [
  'en/blog/makebook', 'zh/blog/makebook',
  'en', 'zh', 'en/research-engineering', 'zh/research-engineering',
  'en/work/section9', 'zh/work/section9',
  'en/work/kanshan', 'zh/work/kanshan',
  'en/work/rag-anything-ingestion', 'zh/work/rag-anything-ingestion',
];

test('every public page has unique metadata, structured data and local targets', () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const path of publicPages) {
    const page = readFileSync(new URL(`${path}/index.html`, import.meta.url), 'utf8');
    const language = path.startsWith('zh/') || path === 'zh' ? 'zh-Hans' : 'en';
    const canonical = `https://er-s-an.github.io/${path}/`;
    const title = page.match(/<title[^>]*>([^<]+)<\/title>/)?.[1];
    const description = page.match(/<meta name="description"[^>]*content="([^"]+)"/)?.[1];
    assert.ok(title?.includes('Jiachen Xie') || title?.includes('谢佳辰'), `${path}: identity in title`);
    assert.ok(description && description.length >= 70, `${path}: substantive description`);
    assert.ok(!titles.has(title), `${path}: unique title`);
    assert.ok(!descriptions.has(description), `${path}: unique description`);
    titles.add(title);
    descriptions.add(description);
    assert.ok(page.includes(`<html lang="${language}">`), `${path}: language`);
    assert.ok(page.includes(`<link rel="canonical" href="${canonical}">`), `${path}: canonical`);
    assert.equal((page.match(/<h1\b/g) || []).length, 1, `${path}: one H1`);
    assert.ok(page.includes('hreflang="en"'), `${path}: English alternate`);
    assert.ok(page.includes('hreflang="zh-Hans"'), `${path}: Chinese alternate`);
    for (const match of page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
      const data = JSON.parse(match[1]);
      assert.equal(data['@context'], 'https://schema.org', `${path}: schema context`);
    }
    for (const match of page.matchAll(/(?:href|src)="([^"?#]+)"/g)) {
      const target = match[1];
      if (!/^(https?:|data:|mailto:|#)/.test(target)) {
        assert.ok(target.startsWith('/'), `${path}: root-relative target ${target}`);
        assert.ok(existsSync(new URL(target.replace(/^\//, ''), import.meta.url)), `${path}: ${target}`);
      }
    }
  }
  const sitemap = readFileSync(new URL('sitemap.xml', import.meta.url), 'utf8');
  for (const path of publicPages) assert.ok(sitemap.includes(`<loc>https://er-s-an.github.io/${path}/</loc>`), `sitemap: ${path}`);
});


test('dated internships and the optional RAG benchmark have context in both languages', () => {
  for (const lang of ['zh', 'en']) {
    const home = readFileSync(new URL(lang + '/index.html', import.meta.url), 'utf8');
    const section = home.split('id="experience"')[1].split('</section>')[0];
    const cn = lang === 'zh';
    assert.ok(section.includes(cn ? '过往实习 · 2024–2026' : 'PAST INTERNSHIPS · 2024–2026'));
    const dates = [...section.matchAll(/data-i18n="experience[.][^"]+">([^<]+)<\/span>/g)];
    assert.deepEqual(dates.map(m => m[1]), cn
      ? ['2026', '2025–2026', '2025.07–09', '2024.06–07']
      : ['2026', '2025–2026', 'JUL–SEP 2025', 'JUN–JUL 2024']);
    const rag = home.split('id="rag-anything"')[1].split('</article>')[0]
      .replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');
    assert.match(rag, cn ? /选项.*合成样例.*向量模型调用次数65 → 21.*文本模型调用次数6 → 4/ : /option.*synthetic document.*Embedding calls65 → 21.*Text model calls6 → 4/);
  }
});

test('both homepages expose featured repositories and the expandable contribution list in HTML', () => {
  const repos = {
    'rag-anything': ['HKUDS/RAG-Anything', 453, 445],
    lightrag: ['HKUDS/LightRAG', 3665, 3869, 3865],
    hermes: ['NousResearch/hermes-agent', 152355],
    docling: ['docling-project/docling', 4670, 4669],
    'cli-anything': ['HKUDS/CLI-Anything', 442],
    nanobot: ['HKUDS/nanobot', 6346],
    'vibe-trading': ['HKUDS/Vibe-Trading', 1129],
    llm: ['simonw/llm', 1761]
  };
  for (const lang of ['en', 'zh']) {
    const home = readFileSync(new URL(lang + '/index.html', import.meta.url), 'utf8');
    const section = home.split('id="open-source"')[1].split('</section>')[0];
    const [features, extra] = section.split('<details class="more-contributions">');
    assert.match(extra, /<summary>/);
    const asOf = section.match(/<time datetime="(\d{4}-\d{2}-\d{2})">/)[1];
    assert.equal(asOf, html.match(/class="oss-snapshot".*?<time datetime="([^"]+)"/)[1]);
    assert.ok(home.includes('src="/github-stars.js?'));
    assert.ok(features.includes('href="/' + lang + '/work/rag-anything-ingestion/"'));
    assert.ok(features.includes('href="https://aclanthology.org/2025.findings-emnlp.568/"'));
    assert.ok(extra.includes('href="https://github.com/er-s-an/recalllayer"'));
    for (const [id, [repo, ...pulls]] of Object.entries(repos)) {
      const group = ['rag-anything', 'lightrag'].includes(id) ? features : extra;
      const article = group.split(`<article id="${id}"`)[1]?.split('</article>')[0];
      assert.ok(article, lang + ' ' + id);
      const stars = article.match(/<data value="(\d+)">([\d,]+) stars<\/data>/);
      assert.equal(stars[2], Number(stars[1]).toLocaleString('en-US'));
      for (const path of ['', '/stargazers', ...pulls.map(n => '/pull/' + n)]) {
        assert.ok(article.includes(`href="https://github.com/${repo}${path}"`), lang + ' ' + repo + path);
      }
    }
  }
});

test('case studies are complete in initial HTML without scripts', () => {
  for (const slug of ['section9', 'kanshan', 'rag-anything-ingestion']) {
    for (const language of ['en', 'zh']) {
      const page = readFileSync(new URL(`${language}/work/${slug}/index.html`, import.meta.url), 'utf8');
      assert.ok(!page.includes('<script src='), `${language}/${slug}: no script dependency`);
      assert.equal((page.match(/class="case-section"/g) || []).length, 3, `${language}/${slug}: three sections`);
      assert.ok(page.includes('class="case-method"'), `${language}/${slug}: method context`);
    }
  }
});


test('research portfolio links the three evidence-backed case studies', () => {
  for (const language of ['en', 'zh']) {
    const page = readFileSync(new URL(`${language}/research-engineering/index.html`, import.meta.url), 'utf8');
    for (const slug of ['section9', 'kanshan', 'rag-anything-ingestion']) {
      assert.ok(page.includes(`/${language}/work/${slug}/`), `${language}: ${slug}`);
    }
    assert.ok(page.includes('application/ld+json'), `${language}: ProfilePage schema`);
    assert.ok(page.includes('Kimi'), `${language}: Kimi preference remains`);
    assert.ok(page.includes('65'), `${language}: RAG fixture evidence`);
  }
});


test('homepage retains engineering evidence and case-study links', () => {
  for (const target of ['/en/work/section9/', '/en/work/kanshan/', '/en/work/rag-anything-ingestion/', '/en/research-engineering/']) {
    assert.ok(html.includes(target), target);
  }
  for (const term of ['Agent evaluation', 'Coding agents', 'knowsAbout', 'fulfilment and settlement infrastructure']) assert.ok(html.includes(term), term);
  const copy = JSON.parse(localization.slice(localization.indexOf('{'), localization.indexOf('\n};') + 2));
  assert.ok(copy['research.profile'].includes('/zh/research-engineering/'));
  assert.ok(copy['oss.ragCase'].includes('/zh/work/rag-anything-ingestion/'));
});

test('both languages lead with the person and keep fundraising in the project and metadata', () => {
  for (const locale of ['en', 'zh']) {
    const home = readFileSync(new URL(locale + '/index.html', import.meta.url), 'utf8');
    const research = readFileSync(new URL(locale + '/research-engineering/index.html', import.meta.url), 'utf8');
    const round = locale === 'en' ? /angel round/i : /天使轮融资/;
    for (const page of [home, research]) {
      assert.match(page.match(/<meta name="description"[^>]+>/)[0], round);
      assert.match(page.match(/<meta property="og:description"[^>]+>/)[0], round);
      assert.match(page, /mailto:3137612974@qq.com\?subject=MAKEBOOK%20angel%20round/);
      assert.doesNotMatch(page, /open to .*?internships|internship contact|I’d like to intern|求职|寻找实习|月之暗面|实习机会|实体商品的预售/i);
      assert.ok(page.includes('https://mp.weixin.qq.com/s/JeJZ6oaS-48gmMdTK-gXzA'));
      const image = page.match(/<meta property="og:image"[^>]+content="([^"]+)"/)[1];
      const png = readFileSync(new URL('.' + new URL(image).pathname, import.meta.url));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
    }
    const profile = JSON.parse(home.match(/id="profile-schema">([\s\S]*?)<\/script>/)[1]);
    assert.match(profile.name, /Jiachen Xie|谢佳辰/);
    assert.match(profile.description, round);
    assert.equal(profile.mainEntity.jobTitle, 'CTO');
    assert.equal(profile.mainEntity.worksFor.name, 'MAKEBOOK');
    assert.ok(research.includes('/' + locale + '/#makebook'));
    assert.ok(home.includes('id="makebook"'));
    const intro = home.split('<section class="hero"')[1].split('</section>')[0];
    assert.ok(intro.includes('class="hero-art') && intro.includes('href="#work"'));
    assert.ok(intro.includes('href="#minimax-m4-review"') && intro.includes('brand-controls'));
    assert.doesNotMatch(intro, /angel round|天使轮融资|测试网|testnet/i);
    for (const page of [home, research]) {
      assert.doesNotMatch(page, /Vault[.]sol|MB-T-|makebook[.]xyz\/o\/|USDC|测试订单/);
    }
    assert.ok(!home.includes('rel="preload" href="/assets/metal/'));
  }
  for (const hash of ['#internships', '#kimi-internship']) {
    const legacy = setup({ hash, query: '?lang=zh&ref=old' });
    assert.equal(new URL(legacy.location.href).hash, '#contact');
    assert.equal(new URL(legacy.location.href).searchParams.get('ref'), 'old');
  }
});

test('the MAKEBOOK essay is readable without scripts, linked, and matches its metadata', () => {
  const feed = readFileSync(new URL('writing.xml', import.meta.url), 'utf8');
  for (const code of ['zh', 'en']) {
    const read = path => readFileSync(new URL(code + '/' + path + 'index.html', import.meta.url), 'utf8');
    const home = read('');
    const essay = read('blog/makebook/');
    const path = '/' + code + '/blog/makebook/';
    const url = 'https://er-s-an.github.io' + path;
    const visible = home.split('<body')[1];
    assert.ok(visible.split('id="makebook"')[1].split('</article>')[0].includes('href="' + path + '"'));
    assert.ok(visible.split('id="writing"')[1].includes('href="' + path + '"'));
    assert.ok(read('research-engineering/').includes('href="' + path + '"'));
    assert.doesNotMatch(home, /AgentM(?:E)?D|新模型一出|make me a game/i);
    assert.doesNotMatch(essay, /<script src=|testnet|测试网|MB-T-|\/o\/[0-9a-f]{8}/i);
    const schema = JSON.parse(essay.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.equal(schema['@type'], 'BlogPosting');
    assert.equal(schema.author['@id'], 'https://er-s-an.github.io/#person');
    assert.equal(schema.about.name, 'MAKEBOOK');
    assert.ok(visible.includes(schema.headline), 'writing index uses the published title');
    assert.ok(schema.citation.includes('https://withbites.com/pos-partners'));
    for (const ref of schema.citation) assert.ok(essay.includes('href="' + ref + '"'));
    const body = essay.split('<article>')[1].split('</article>')[0];
    assert.match(body, /Bites/);
    assert.match(body, code === 'zh' ? /跨境贸易网络/ : /cross-border trade network/);
    assert.match(body, code === 'zh' ? /7,600 港元/ : /HK\$7,600/);
    assert.equal(schema.url, url);
    assert.equal(essay.match(/<h1>(.*?)<\/h1>/)[1].replaceAll('<br>', ''), schema.headline);
    assert.ok(essay.includes('<time datetime="' + schema.datePublished + '"'));
    for (const lang of ['en','zh']) assert.ok(essay.includes('href="https://er-s-an.github.io/' + lang + '/blog/makebook/"'));
    for (const anchor of essay.matchAll(/href="#([^"]+)"/g)) assert.ok(essay.includes('id="' + anchor[1] + '"'), anchor[1]);
    for (const html of [essay, visible]) {
      assert.match(html, code === 'zh' ? /真实资金/ : /real funds/i);
      assert.match(html, code === 'zh' ? /天使轮融资/ : /angel round/i);
    }
    const image = readFileSync(new URL('.' + new URL(schema.image).pathname, import.meta.url));
    assert.deepEqual([image.readUInt32BE(16), image.readUInt32BE(20)], [1200, 630]);
    if (code === 'zh') {
      assert.ok(feed.includes('<link>' + url + '</link>'));
      assert.ok(feed.includes('<title>' + schema.headline + '</title>'));
    }
  }
});

test('article deep links, feed and local QR assets match the archive', () => {
  const feed = readFileSync(new URL('writing.xml', import.meta.url), 'utf8');
  const zh = readFileSync(new URL('zh/index.html', import.meta.url), 'utf8');
  const articles = [...html.matchAll(/<article class="writing-copy" [^>]*id="([^"]+)">([\s\S]*?)<\/article>/g)];
  const urls = [...feed.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>/g)].map(match => match[1]);
  assert.ok(articles.length >= 3);
  const external = urls.filter(url => new URL(url).hostname !== 'er-s-an.github.io');
  assert.equal(articles.length, external.length);
  assert.equal(new Set(urls).size, urls.length);
  assert.ok(html.includes('href="#' + articles[0][1] + '"'));
  for (const [i, [, slug, article]] of articles.entries()) {
    const href = article.match(/href="([^"]+)"/)[1];
    assert.equal(href, external[i]);
    assert.ok(zh.includes('id="' + slug + '"') && zh.includes(href));
    const qr = readFileSync(new URL('assets/qr/' + slug + '.png', import.meta.url));
    assert.equal(qr.toString('ascii', 1, 4), 'PNG');
  }
  assert.ok(feed.includes('实测MiniMax M4：闫俊杰是如何成为短剧男主的'));
  assert.ok(zh.includes('约 10 亿 Token'));
  assert.ok(html.includes('type="application/rss+xml"'));
  assert.equal((css.match(/\(/g) || []).length, (css.match(/\)/g) || []).length);
  assert.equal((css.match(/{/g) || []).length, (css.match(/}/g) || []).length);
});

test('star sync batches repositories, respects the cache and keeps the last complete snapshot on failure', async () => {
  const sync = readFileSync(new URL('github-stars.js', import.meta.url), 'utf8');
  const repos = ['team/first', 'team/second'];
  const data = repos.map(() => ({ value: '9', textContent: '9 stars' }));
  const links = repos.map((repo, i) => ({ pathname: '/' + repo + '/stargazers', querySelector: () => data[i] }));
  let time = { dateTime: '2026-12-16' };
  const section = { querySelectorAll: () => links, querySelector: () => time };
  const events = {};
  const document = {
    documentElement: { lang: 'en' }, getElementById: () => section,
    addEventListener(name, callback) { events[name] = callback; }
  };
  const items = [{ full_name: repos[1], stargazers_count: 0 }, { full_name: repos[0], stargazers_count: 1250 }];
  let now = Date.parse('2026-12-17T07:00:00Z');
  let request, scheduled, cached, calls = 0;
  let response = { ok: true, json: async () => ({ items }) };
  const load = () => runInNewContext(sync, {
    window: {}, document, AbortSignal, URLSearchParams,
    Date: class extends Date { static now() { return now; } },
    localStorage: { getItem: () => cached, setItem: (_, value) => { cached = value; } },
    setTimeout(fn, delay) { scheduled = { fn, delay }; }, clearTimeout() {},
    async fetch(url) { calls++; request = new URL(url); return response; }
  });
  load();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(request.origin, 'https://api.github.com');
  assert.equal(request.searchParams.get('q'), 'repo:team/first repo:team/second');
  assert.deepEqual(data.map(el => el.textContent), ['1,250 stars', '0 stars']);
  const original = time.dateTime;
  time = {};
  document.documentElement.lang = 'zh-Hans';
  events.languagechange();
  assert.equal(time.dateTime, original);
  assert.equal(scheduled.delay, 3600000);
  load();
  assert.equal(calls, 1);
  for (response of [
    { ok: false, status: 403 },
    { ok: true, json: async () => ({ items: [items[0]] }) },
    { ok: true, json: async () => ({ items: [items[0], { ...items[1], stargazers_count: -1 }] }) },
    { ok: true, json: async () => { throw new Error('offline'); } }
  ]) {
    now += scheduled.delay;
    await scheduled.fn();
    assert.equal(scheduled.delay, 600000);
    assert.equal(time.dateTime, original);
    assert.equal(data[0].value, '1250');
  }
  items[1].stargazers_count = 1200;
  response = { ok: true, json: async () => ({ items }) };
  now += scheduled.delay;
  await scheduled.fn();
  assert.equal(data[0].value, '1200');
  assert.notEqual(time.dateTime, original);
  document.hidden = true;
  now += scheduled.delay;
  await events.visibilitychange();
  assert.equal(calls, 6);
});
