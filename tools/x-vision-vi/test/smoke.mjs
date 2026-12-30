// Kiểm tra nhanh (smoke test) bằng jsdom: chạy bản upstream và bản đã dựng trên 3 domain mẫu,
// so sánh lỗi runtime, kiểm tra modal & tương tác mở video, và xác nhận không còn ký tự CJK trên UI.
//   node test/smoke.mjs              # so X-Vision-vi.js với upstream (theo config.json)
//   node test/smoke.mjs a.js b.js    # so 2 file bất kỳ (a = gốc, b = bản dựng)
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JSDOM, VirtualConsole } from '../../laosiji-vi/node_modules/jsdom/lib/api.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REPO = path.resolve(ROOT, '../..');
const config = JSON.parse(fs.readFileSync(path.join(ROOT, 'config.json'), 'utf8'));
const [aPath, bPath] = process.argv.slice(2);
const upstreamCode = aPath
  ? fs.readFileSync(aPath, 'utf8')
  : execFileSync('git', ['-C', REPO, 'show', `${config.upstream.remote}/${config.upstream.branch}:${config.upstream.file}`], { encoding: 'utf8', maxBuffer: 64 << 20 });
const builtCode = fs.readFileSync(bPath || path.resolve(ROOT, config.output), 'utf8');

const CJK = /[\u3040-\u30ff\u3400-\u4dbf\u4e00-\u9fff]/;
const EXPECTED_LABELS = [
  'Tiết kiệm pin',
  'Ẩn video đã xem',
  'Phát lặp lại',
  'Thích',
  'Tải về',
  'Chia sẻ',
  'Đang tải...',
];

const FIXTURES = [
  {
    name: 'twitter-ero-video-ranking',
    url: 'https://twitter-ero-video-ranking.com/',
    html: `<!doctype html><html><head><title>Ranking</title></head><body><div class="container mx-auto mt-3 mb-3 px-2 relative"><div class="block"><a href="https://twitter-ero-video-ranking.com/movie/abc123"><img src="https://pbs.twimg.com/thumb.jpg" alt=""></a></div></div></body></html>`,
  },
  {
    name: 'x-ero-anime',
    url: 'https://x-ero-anime.com/',
    html: `<!doctype html><html><head><title>Anime</title></head><body><div class="block"><a href="https://x-ero-anime.com/movie/xyz456"><img src="https://pbs.twimg.com/thumb2.jpg" alt="Sample"></a></div></body></html>`,
  },
  {
    name: 'truvaze',
    url: 'https://truvaze.com/',
    html: `<!doctype html><html><head><title>Truvaze</title></head><body><div class="block"><a href="https://truvaze.com/movie/t789"><img src="https://pbs.twimg.com/thumb3.jpg" alt="Sample 3"></a></div></body></html>`,
  },
];

async function run(code, checkVi) {
  const results = {};
  for (const fx of FIXTURES) {
    const errors = [];
    const vc = new VirtualConsole();
    vc.on('jsdomError', e => errors.push('jsdomError: ' + String(e.message || e).split('\n')[0]));
    vc.on('error', (...a) => {
      const s = a.map(String).join(' ');
      if (!/Not implemented/.test(s)) errors.push('console.error: ' + s.slice(0, 200));
    });
    const dom = new JSDOM(fx.html, { url: fx.url, runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc });
    const w = dom.window;

    w.HTMLMediaElement.prototype.play = () => Promise.resolve();
    w.HTMLMediaElement.prototype.pause = () => {};
    w.HTMLMediaElement.prototype.load = () => {};

    Object.assign(w, {
      GM_addStyle: css => {
        const st = w.document.createElement('style');
        st.textContent = css;
        (w.document.head || w.document.documentElement).appendChild(st);
        return st;
      },
      GM_xmlhttpRequest: opts => {
        setTimeout(() => opts.onerror?.({ status: 0, error: 'offline' }), 5);
        return { abort() {} };
      },
      GM_openInTab: () => {},
      GM_info: { script: { version: 'test' } },
      IntersectionObserver: class { observe() {} unobserve() {} disconnect() {} },
      matchMedia: q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }),
      scrollTo: () => {},
      fetch: () => Promise.reject(new Error('offline')),
    });
    w.unsafeWindow = w;
    w.addEventListener('error', e => errors.push('window.error: ' + (e.error?.stack || e.message || '').split('\n').slice(0, 2).join(' | ')));
    w.addEventListener('unhandledrejection', e => errors.push('unhandledrejection: ' + String(e.reason?.stack || e.reason).split('\n').slice(0, 2).join(' | ')));

    try {
      w.eval(code.replace(/^\uFEFF/, ''));
    } catch (e) {
      errors.push('eval: ' + String(e.stack || e).split('\n').slice(0, 3).join(' | '));
    }

    await new Promise(r => setTimeout(r, 800));

    const modal = w.document.getElementById('tiktok-modal');
    const settingsPanel = w.document.getElementById('tiktok-settings-panel');
    const actions = w.document.getElementById('tiktok-actions');
    const debugBtn = w.document.querySelector('.tiktok-debug-btn');
    const mounted = Boolean(modal && settingsPanel && actions && debugBtn);

    const movieLink = w.document.querySelector('a[href*="/movie/"]');
    let opened = false;
    if (movieLink) {
      movieLink.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true }));
      await new Promise(r => setTimeout(r, 200));
      opened = Boolean(modal?.classList.contains('active'));
    }

    const uiStrings = [];
    if (modal) {
      uiStrings.push(modal.textContent || '');
      modal.querySelectorAll('[title]').forEach(el => uiStrings.push(el.getAttribute('title') || ''));
      modal.querySelectorAll('[aria-label]').forEach(el => uiStrings.push(el.getAttribute('aria-label') || ''));
    }
    w.document.querySelectorAll('a[href*="/movie/"][title]').forEach(el => uiStrings.push(el.getAttribute('title') || ''));

    const cjkLeft = uiStrings
      .map(s => s.match(new RegExp(CJK.source + '[^\\n"]{0,20}', 'g')) || [])
      .flat();
    const modalText = modal?.textContent || '';
    const missingLabels = checkVi ? EXPECTED_LABELS.filter(lbl => !modalText.includes(lbl)) : [];

    results[fx.name] = {
      errors: [...new Set(errors)],
      mounted,
      opened,
      cjkLeft: [...new Set(cjkLeft)],
      missingLabels,
    };
  }
  return results;
}

const up = await run(upstreamCode, false);
const vi = await run(builtCode, true);
let fail = 0;

for (const name of Object.keys(vi)) {
  const a = up[name];
  const b = vi[name];
  const newErrors = b.errors.filter(e => !a.errors.includes(e));
  const ok = !newErrors.length && b.mounted && b.opened && !b.cjkLeft.length && !b.missingLabels.length;
  if (!ok) fail += 1;
  console.log(`${ok ? '✓' : '✗'} ${name}: lỗi ${a.errors.length}→${b.errors.length}, mounted=${b.mounted}, opened=${b.opened}, CJK còn lại=${b.cjkLeft.length}`);
  newErrors.forEach(e => console.log('    lỗi mới:', e.slice(0, 300)));
  if (b.cjkLeft.length) console.log('    CJK còn sót:', b.cjkLeft.join(' | '));
  if (b.missingLabels.length) console.log('    thiếu nhãn Việt:', b.missingLabels.join(', '));
}

console.log(fail ? `\n${fail} kiểm tra thất bại` : '\nTất cả kiểm tra đạt');
process.exit(fail ? 1 : 0);
