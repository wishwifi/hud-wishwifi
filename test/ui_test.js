const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

const webDir = path.resolve(__dirname, '../web');
let html = fs.readFileSync(path.join(webDir, 'app.html'), 'utf8');
// 외부/광고 스크립트는 테스트 환경에서 제거
html = html.replace(/<script async src="https:\/\/pagead2[^>]*><\/script>/g, '');
html = html.replace(/<script>\(adsbygoogle[\s\S]*?<\/script>/g, '');
html = html.replace(/<script src="assets\/[^"]+"><\/script>/g, '');

const dom = new JSDOM(html, { url: 'https://hud.wishwifi.com/app.html', runScripts: 'outside-only', pretendToBeVisual: true });
const { window } = dom;

let drawCalls = 0;
const mockCtx = new Proxy({}, {
  get(target, prop) {
    if (prop === 'createLinearGradient') return () => ({ addColorStop() {} });
    if (prop === 'fillText' || prop === 'stroke' || prop === 'fill') return () => { drawCalls++; };
    if (prop === 'measureText') return () => ({ width: 10 });
    if (typeof prop === 'string') return () => {};
    return undefined;
  },
  set() { return true; }
});
window.TextEncoder = TextEncoder;
window.TextDecoder = TextDecoder;
window.HTMLCanvasElement.prototype.getContext = () => mockCtx;

// 가짜 브라우저 API
window.navigator.geolocation = {
  getCurrentPosition: (ok) => ok({ coords: { latitude: 37.4979, longitude: 127.0276, accuracy: 10, speed: 8 } }),
  watchPosition: () => 1,
  clearWatch: () => {}
};
class FakeWS {
  constructor() { setTimeout(() => this.onerror && this.onerror({}), 5); }
  close() {}
  send() {}
}
window.WebSocket = FakeWS;
window.fetch = async () => ({ ok: true, json: async () => ({ features: [] }) });
window.scrollTo = () => {};
window.speechSynthesis = { speak() {}, cancel() {} };
window.SpeechSynthesisUtterance = function () {};

const errors = [];
window.addEventListener('error', (e) => errors.push(e.message));
window.onerror = (m) => errors.push(String(m));

for (const f of ['assets/g1.js', 'assets/route.js', 'assets/app.js']) {
  try {
    window.eval(fs.readFileSync(path.join(webDir, f), 'utf8'));
  } catch (e) {
    errors.push(f + ': ' + e.message);
  }
}

const $ = (s) => window.document.querySelector(s);
let fail = 0;
const ok = (c, m) => { if (!c) { console.log('FAIL: ' + m); fail++; } else console.log('ok   ' + m); };

setTimeout(() => {
  ok(errors.length === 0, 'no runtime errors on init' + (errors.length ? ' — ' + errors.join(' | ') : ''));
  ok(drawCalls > 0, 'HUD canvas drawn (' + drawCalls + ' ops)');
  ok($('#chip-glasses').textContent.includes('지원'), 'glasses chip warns without Web Bluetooth: ' + $('#chip-glasses').textContent.trim());
  ok($('#log').textContent.includes('준비 완료'), 'log initialized');

  // 탭 전환
  $('#tab-glasses').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  ok($('#pane-glasses').hidden === false && $('#pane-nav').hidden === true, 'tab switch works');

  // 데모 시작
  $('[data-demo="kakaonavi"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
  setTimeout(() => {
    const dist = $('#nav-dist').textContent.trim();
    ok(dist !== '—' && /m|km/.test(dist), 'demo updates HUD distance: ' + dist);
    ok($('#nav-road').textContent.trim().length > 0, 'demo road name: ' + $('#nav-road').textContent.trim());
    ok($('#nav-arrow').textContent !== '↑', 'demo arrow changes: ' + $('#nav-arrow').textContent);
    ok($('#bridge-last').textContent.includes('kakaonavi'), 'bridge JSON panel filled');

    // 미러 열기
    $('#btn-open-mirror').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    ok($('#mirror').classList.contains('on'), 'mirror overlay opens');
    ok($('#m-dist').textContent.trim() !== '—', 'mirror HUD shows distance: ' + $('#m-dist').textContent.trim());
    $('#mirror-close').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    ok(!$('#mirror').classList.contains('on'), 'mirror closes');

    // HUD 600 토글
    $('[data-hud-size="600"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true }));
    ok($('#hudCanvas').width === 600, 'canvas switches to 600x600');

    ok(errors.length === 0, 'no runtime errors after interactions' + (errors.length ? ' — ' + errors.join(' | ') : ''));
    console.log(fail === 0 ? '\nALL PASS' : '\n' + fail + ' FAILURES');
    window.close();
    process.exit(fail === 0 ? 0 : 1);
  }, 1700);
}, 300);
