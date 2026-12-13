/*!
 * app.js — HUD 콘솔 동작
 * hud.wishwifi.com
 */
(function () {
  'use strict';

  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));

  const ARROW = {
    straight: '↑', straightDot: '•', right: '↱', left: '↰',
    slightRight: '↗', slightLeft: '↖', sharpRight: '↳', sharpLeft: '↲',
    uTurnLeft: '⟲', uTurnRight: '⟳', merge: '⤴', arrive: '⚑'
  };
  const DIR_KO = {
    straight: '직진', straightDot: '직진', right: '우회전', left: '좌회전',
    slightRight: '우측 방향', slightLeft: '좌측 방향', sharpRight: '급우회전', sharpLeft: '급좌회전',
    uTurnLeft: '유턴', uTurnRight: '유턴', merge: '합류', arrive: '도착'
  };

  const STATUS_APP = {
    kakaonavi: '카카오내비', navermap: '네이버 지도', googlemaps: '구글 맵', tmap: '티맵', demo: '시뮬레이터', web: '웹 길찾기'
  };

  const S = {
    glassesOn: true,
    voiceOn: false,
    hudSend: true,
    hudSize: '576',
    route: null,
    navState: null,
    navActive: false,
    watchId: null,
    position: null,
    origin: null,
    dest: null,
    lastFix: 0,
    offRouteHits: 0,
    lastGlasses: 0,
    lastAnnounce: 0,
    lastInstruction: '',
    view: null,           // 화면에 그릴 현재 HUD 상태
    demo: null,
    wakeLock: null,
    bridge: { ws: null, on: true, retry: null, last: null, status: 'off' }
  };

  const glasses = new G1.G1Client({
    log: (msg, kind) => log(msg, kind),
    onChange: (st) => renderGlasses(st)
  });

  /* ---------------- log ---------------- */
  function log(msg, kind) {
    const el = $('#log');
    if (!el) return;
    const t = new Date();
    const hh = String(t.getHours()).padStart(2, '0');
    const mm = String(t.getMinutes()).padStart(2, '0');
    const ss = String(t.getSeconds()).padStart(2, '0');
    const line = document.createElement('div');
    line.className = kind === 'warn' ? 'a' : kind === 'error' ? 'r' : kind === 'ok' ? 'g' : '';
    line.textContent = '[' + hh + ':' + mm + ':' + ss + '] ' + msg;
    el.appendChild(line);
    el.scrollTop = el.scrollHeight;
    while (el.childNodes.length > 120) el.removeChild(el.firstChild);
  }

  /* ---------------- chips ---------------- */
  function setChip(id, text, cls) {
    const el = $('#' + id);
    if (!el) return;
    el.className = 'chip' + (cls ? ' ' + cls : '');
    el.innerHTML = '<i></i>' + text;
  }

  function renderGlasses(st) {
    st = st || glasses.status();
    if (!st.supported) {
      setChip('chip-glasses', 'Web Bluetooth 미지원', 'warn');
      return;
    }
    const parts = [];
    if (st.left) parts.push('L' + (st.battery.left != null ? ' ' + st.battery.left + '%' : ''));
    if (st.right) parts.push('R' + (st.battery.right != null ? ' ' + st.battery.right + '%' : ''));
    if (parts.length) setChip('chip-glasses', 'G1 ' + parts.join(' · '), 'on');
    else setChip('chip-glasses', '안경 미연결', '');
    const l = $('#gl-left'), r = $('#gl-right');
    if (l) l.textContent = st.left ? '연결됨' : '미연결';
    if (r) r.textContent = st.right ? '연결됨' : '미연결';
  }

  /* ---------------- HUD canvas ---------------- */
  const canvas = $('#hudCanvas');
  const ctx = canvas.getContext('2d');

  function drawArrow(c, cx, cy, size, key) {
    c.save();
    c.translate(cx, cy);
    const angle = {
      straight: 0, straightDot: 0, slightRight: 32, right: 78, sharpRight: 120,
      slightLeft: -32, left: -78, sharpLeft: -120, merge: 45, uTurnLeft: 180, uTurnRight: 180, arrive: 0
    }[key] || 0;
    c.rotate(angle * Math.PI / 180);
    c.strokeStyle = '#8dffc4';
    c.fillStyle = '#8dffc4';
    c.lineWidth = size * 0.11;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.shadowColor = 'rgba(61,255,158,.55)';
    c.shadowBlur = size * 0.18;
    const top = -size * 0.38;
    if (key === 'arrive') {
      c.beginPath();
      c.arc(0, 0, size * 0.24, 0, Math.PI * 2);
      c.stroke();
      c.beginPath();
      c.moveTo(-size * 0.1, 0);
      c.lineTo(-size * 0.02, size * 0.1);
      c.lineTo(size * 0.12, -size * 0.1);
      c.stroke();
    } else if (key === 'uTurnLeft' || key === 'uTurnRight') {
      c.beginPath();
      c.arc(0, -size * 0.04, size * 0.2, Math.PI * 0.9, Math.PI * 2.1, false);
      c.stroke();
      c.beginPath();
      c.moveTo(-size * 0.2, -size * 0.04);
      c.lineTo(-size * 0.2, size * 0.28);
      c.stroke();
      c.beginPath();
      c.moveTo(-size * 0.2, size * 0.34);
      c.lineTo(-size * 0.31, size * 0.18);
      c.lineTo(-size * 0.09, size * 0.18);
      c.closePath();
      c.fill();
    } else {
      c.beginPath();
      c.moveTo(0, size * 0.34);
      c.lineTo(0, top);
      c.stroke();
      c.beginPath();
      c.moveTo(0, top - size * 0.02);
      c.lineTo(-size * 0.15, top + size * 0.16);
      c.lineTo(size * 0.15, top + size * 0.16);
      c.closePath();
      c.fill();
    }
    c.restore();
  }

  function drawHud() {
    if (!canvas) return;
    const v = S.view || { direction: 'straight', turnText: '—', road: '목적지를 입력하세요', etaText: '--:--', remainingText: '—', speed: 0, app: '' };
    const big = S.hudSize === '600';
    const W = big ? 600 : 576;
    const H = big ? 600 : 136;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.aspectRatio = W + ' / ' + H;
    ctx.clearRect(0, 0, W, H);

    // 배경
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#02150c');
    bg.addColorStop(1, '#001008');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.shadowColor = 'rgba(61,255,158,.35)';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#8dffc4';
    ctx.strokeStyle = '#8dffc4';

    if (!big) {
      // 576 x 136 — Even G1 한쪽 렌즈 비율
      drawArrow(ctx, 66, H / 2, 96, v.direction);

      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#c9ffe1';
      ctx.font = '700 46px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText(v.turnText || '—', 126, 50);
      ctx.font = '600 18px -apple-system,"Apple SD Gothic Neo",sans-serif';
      ctx.fillStyle = '#7dffb2';
      const road = (v.road || '').slice(0, 18);
      ctx.fillText(road, 128, 96);

      ctx.textAlign = 'right';
      ctx.fillStyle = '#8dffc4';
      ctx.font = '700 16px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText(v.etaText || '--:--', W - 20, 40);
      ctx.fillStyle = '#4fdc95';
      ctx.font = '600 13px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText((v.remainingText || '') + ' 남음', W - 20, 64);
      if (v.speed) ctx.fillText(Math.round(v.speed) + ' km/h', W - 20, 92);
      if (v.app) {
        ctx.fillStyle = '#2f7d5b';
        ctx.font = '600 11px ui-monospace,Menlo,Consolas,monospace';
        ctx.fillText(v.app, W - 20, 116);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = '#2f7d5b';
      ctx.font = '600 10px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText('HUD 576×136', 14, 14);
    } else {
      // 600 x 600 — G2/정방형 미러 미리보기
      drawArrow(ctx, W / 2, 190, 210, v.direction);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#c9ffe1';
      ctx.font = '800 104px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText(v.turnText || '—', W / 2, 370);
      ctx.fillStyle = '#7dffb2';
      ctx.font = '700 34px -apple-system,"Apple SD Gothic Neo",sans-serif';
      ctx.fillText((v.road || '').slice(0, 14), W / 2, 440);
      ctx.fillStyle = '#4fdc95';
      ctx.font = '600 22px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText((v.remainingText || '') + ' 남음 · ' + (v.etaText || '--:--') + ' 도착', W / 2, 492);
      if (v.speed) {
        ctx.fillStyle = '#2f7d5b';
        ctx.font = '700 20px ui-monospace,Menlo,Consolas,monospace';
        ctx.fillText(Math.round(v.speed) + ' km/h', W / 2, 530);
      }
      ctx.fillStyle = '#2f7d5b';
      ctx.font = '600 12px ui-monospace,Menlo,Consolas,monospace';
      ctx.fillText(v.app || 'HUD 600×600', W / 2, 568);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    // 스캔라인
    ctx.globalAlpha = 0.06;
    ctx.fillStyle = '#9dffc8';
    for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
    ctx.globalAlpha = 1;
  }

  function compass(deg) {
    const names = ['북', '북동', '동', '남동', '남', '남서', '서', '북서'];
    const i = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
    return names[i] + ' ' + Math.round(deg) + '°';
  }

  /* ---------------- 화면 반영 ---------------- */
  function render() {
    const v = S.view;
    drawHud();
    if (!v) return;

    const arrowEl = $('#nav-arrow');
    if (arrowEl) arrowEl.textContent = ARROW[v.direction] || '↑';
    const setText = (id, text) => { const el = $('#' + id); if (el) el.textContent = text; };
    setText('nav-dist', v.turnText || '—');
    setText('nav-road', v.road || '');
    setText('nav-meta', [v.etaText ? v.etaText + ' 도착' : '', v.remainingText ? v.remainingText + ' 남음' : '', v.speed ? Math.round(v.speed) + ' km/h' : '', v.bearing != null ? compass(v.bearing) : ''].filter(Boolean).join(' · '));
    setText('nav-app', v.app || '');

    // 미러 오버레이
    const m = $('#mirror');
    if (m && m.classList.contains('on')) {
      setText('m-dist', v.turnText || '—');
      setText('m-arrow', ARROW[v.direction] || '↑');
      setText('m-road', v.road || '');
      setText('m-eta', (v.etaText || '--:--') + ' 도착 · ' + (v.remainingText || '') + ' 남음');
      setText('m-speed', String(Math.round(v.speed || 0)));
      setText('m-bearing', v.bearing != null ? compass(v.bearing) : '—');
      setText('m-app', v.app || '');
    }

    // 안경 전송
    maybeSendGlasses(v);
  }

  function glassesPayload(v) {
    let timeBytes = v.etaText || '';
    return {
      direction: v.direction || 'straight',
      timeRemaining: timeBytes,
      distanceRemaining: v.remainingText || '',
      roadName: v.road || '',
      turnDistance: v.turnText || '',
      speed: v.speed ? Math.round(v.speed) + 'km/h' : ''
    };
  }

  function maybeSendGlasses(v) {
    if (!S.hudSend) return;
    if (!glasses.arms.left && !glasses.arms.right) return;
    // 길찾기·데모·브릿지 값이 있을 때만 안경 세션을 엽니다(빈 '—' 화면 전송 방지).
    if (!S.navActive && !v.app) return;
    const now = Date.now();
    if (now - S.lastGlasses < 1200) return;
    S.lastGlasses = now;
    const payload = glassesPayload(v);
    const p = glassNavActive ? glasses.updateNav(payload) : glasses.startNav(payload);
    glassNavActive = true;
    p.catch(() => {});
  }
  let glassNavActive = false;

  /* ---------------- 검색 UI ---------------- */
  let searchSeq = 0;

  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  /**
   * 검색 입력 하나를 붙입니다. 출발지·목적지가 같은 동작을 씁니다.
   * onPick(item) 이 선택 결과를 처리합니다.
   */
  function bindSearch(opts) {
    const input = $('#' + opts.input);
    const results = $('#' + opts.results);
    if (!input || !results) return;
    let timer = null;

    const run = async (q) => {
      if (!q || q.trim().length < 2) { results.innerHTML = ''; return; }
      const seq = ++searchSeq;
      results.innerHTML = '<li>검색 중…</li>';
      const items = await Route.geocode(q, S.position);
      if (seq !== searchSeq) return;
      results.innerHTML = '';
      if (!items.length) {
        const li = document.createElement('li');
        li.innerHTML = '검색 결과가 없습니다. <small>다른 이름이나 주소로 시도해 보세요.</small>';
        results.appendChild(li);
        return;
      }
      for (const it of items) {
        const li = document.createElement('li');
        li.innerHTML = '<b>' + escapeHtml(it.name) + '</b><small>' + escapeHtml(it.detail || (it.lat.toFixed(5) + ', ' + it.lon.toFixed(5))) + '</small>';
        li.addEventListener('click', () => {
          opts.onPick(it);
          input.value = it.name;
          results.innerHTML = '';
          const box = opts.picked ? $('#' + opts.picked) : null;
          if (box) {
            box.classList.remove('hidden');
            box.innerHTML = opts.label + ': <b>' + escapeHtml(it.name) + '</b> <small>' + escapeHtml(it.detail || '') + '</small>';
          }
          log(opts.label + ' 선택: ' + it.name);
        });
        results.appendChild(li);
      }
    };

    input.addEventListener('input', () => {
      clearTimeout(timer);
      const q = input.value;
      timer = setTimeout(() => run(q), 450);
    });
    const form = $('#' + opts.form);
    if (form) form.addEventListener('submit', (e) => {
      e.preventDefault();
      clearTimeout(timer);
      run(input.value);
    });
  }

  /* ---------------- 위치 ---------------- */
  function getPositionOnce() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) return reject(new Error('이 브라우저에서는 위치를 쓸 수 없습니다.'));
      navigator.geolocation.getCurrentPosition(
        (p) => { S.position = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy }; resolve(S.position); },
        (err) => reject(new Error(geoErrorText(err))),
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 3000 }
      );
    });
  }

  function geoErrorText(err) {
    if (!err) return '위치를 가져오지 못했습니다.';
    if (err.code === 1) return '위치 권한이 거부되었습니다. 브라우저 설정에서 위치를 허용해 주세요.';
    if (err.code === 2) return '위치 정보를 사용할 수 없습니다. 실외로 이동해 보세요.';
    if (err.code === 3) return '위치 확인 시간이 초과되었습니다.';
    return err.message || '위치 오류';
  }

  function setGpsChip(ok) {
    setChip('chip-gps', ok ? 'GPS 켜짐' : 'GPS 대기', ok ? 'on' : 'warn');
  }

  function watchStart() {
    if (S.watchId != null) return;
    S.watchId = navigator.geolocation.watchPosition(
      (p) => {
        S.position = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy, speed: p.coords.speed };
        S.lastFix = Date.now();
        setGpsChip(true);
        onFix();
      },
      (err) => { log(geoErrorText(err), 'error'); },
      { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }
    );
  }

  function watchStop() {
    if (S.watchId != null) { navigator.geolocation.clearWatch(S.watchId); S.watchId = null; }
    setGpsChip(!!S.position);
  }

  /* ---------------- 내비게이션 ---------------- */
  async function startNav() {
    try {
      if (!S.dest) { toast('목적지를 먼저 검색해 선택해 주세요.'); const di = $('#dest-input'); if (di) di.focus(); return; }
      setChip('chip-gps', '위치 확인 중', 'warn');
      const pos = S.position || await getPositionOnce();
      setGpsChip(true);
      const from = S.origin ? { lat: S.origin.lat, lon: S.origin.lon, name: S.origin.name } : { lat: pos.lat, lon: pos.lon };
      log('경로 요청: ' + (S.origin ? S.origin.name : '현재 위치') + ' → ' + S.dest.name);
      const route = await Route.fetchRoute({ lat: from.lat, lon: from.lon }, S.dest);
      S.route = route;
      S.navActive = true;
      S.offRouteHits = 0;
      renderRouteSummary(route);
      renderSteps(route, 0);
      stopDemo();
      watchStart();
      onFix(true);
      if (glassesOn() && S.hudSend) {
        await glasses.startNav(glassesPayload(S.view || {})).catch((e) => log('안경 전송 실패: ' + e.message, 'warn'));
        glassNavActive = true;
      }
      $('#btn-nav-start') && ($('#btn-nav-start').disabled = true);
      $('#btn-nav-stop') && ($('#btn-nav-stop').disabled = false);
      log('길찾기 시작 · ' + Route.fmtDistance(route.distance) + Approx(route.duration), 'ok');
      if (S.voiceOn) speak('경로 안내를 시작합니다');
    } catch (e) {
      log(e.message, 'error');
      toast(e.message);
      setGpsChip(!!S.position);
    }
  }

  function Approx(sec) { return ' · 약 ' + Route.fmtDuration(sec); }

  function stopNav() {
    watchStop();
    S.navActive = false;
    $('#btn-nav-start') && ($('#btn-nav-start').disabled = false);
    $('#btn-nav-stop') && ($('#btn-nav-stop').disabled = true);
    if (glassNavActive) { glasses.stopNav().catch(() => {}); glassNavActive = false; }
    S.navState = null;
    S.view = null;
    render();
    log('길찾기 종료');
  }

  function onFix(force) {
    if (!S.navActive || !S.route || !S.position) return;
    const pos = S.position;
    const proj = Route.projectOnRoute(S.route, pos.lat, pos.lon);
    if (proj.dist > 50) {
      S.offRouteHits += 1;
      if (S.offRouteHits >= 3) {
        S.offRouteHits = 0;
        log('경로를 벗어났습니다. 경로를 다시 계산합니다.');
        recalc();
        return;
      }
    } else {
      S.offRouteHits = 0;
    }
    const speed = pos.speed != null && pos.speed >= 0 ? pos.speed * 3.6 : (S.navState && S.navState.speed) || 0;
    const st = Route.navStateAt(S.route, Math.max(0, proj.along), speed);
    if (!st) return;
    const heading = (pos.heading != null && !Number.isNaN(pos.heading)) ? pos.heading : proj.heading;
    S.navState = st;
    const v = {
      direction: st.direction,
      turnText: st.turnText,
      road: st.roadName,
      etaText: st.etaText,
      remainingText: st.remainingText,
      speed: Math.round(speed),
      bearing: Number.isFinite(heading) ? Math.round(heading) : null,
      app: '웹 길찾기'
    };
    S.view = v;
    renderSteps(S.route, st.step.idx);
    render();
    const instr = Route.instruction(st);
    if (force || instr !== S.lastInstruction) {
      S.lastInstruction = instr;
      if (S.voiceOn) speak(instructionSpeech(st));
    }
    if (st.arrived) {
      log('목적지에 도착했습니다', 'ok');
      if (glassNavActive) { glasses.navArrive('목적지 도착').catch(() => {}); glassNavActive = false; }
      stopNav();
      toast('목적지에 도착했습니다');
    }
  }

  let recalcTimer = 0;
  function recalc() {
    if (Date.now() - recalcTimer < 8000) return;
    recalcTimer = Date.now();
    if (!S.dest || !S.position) return;
    Route.fetchRoute({ lat: S.position.lat, lon: S.position.lon }, S.dest)
      .then((r) => { S.route = r; renderRouteSummary(r); log('경로 재계산 완료', 'ok'); })
      .catch((e) => log('재계산 실패: ' + e.message, 'warn'));
  }

  function instructionSpeech(st) {
    if (!st) return '';
    if (st.arrived) return '목적지에 도착했습니다';
    if (st.turnDistance < 30) return st.directionLabel + ' 하세요';
    const d = st.turnDistance >= 1000
      ? (st.turnDistance / 1000).toFixed(1) + '킬로미터'
      : Math.round(st.turnDistance / 10) * 10 + '미터';
    return d + ' 앞 ' + st.directionLabel;
  }

  function speak(text) {
    if (!('speechSynthesis' in window) || !text) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR';
      u.rate = 1.02;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { /* 무시 */ }
  }

  function renderRouteSummary(route) {
    const el = $('#route-summary');
    if (!el) return;
    el.classList.remove('hidden');
    el.innerHTML =
      '<div class="row" style="justify-content:space-between;align-items:center">' +
      '<div><b style="font-size:15px">' + escapeHtml(route.destination.name || '목적지') + '</b>' +
      '<div class="help">' + Route.fmtDistance(route.distance) + ' · 약 ' + Route.fmtDuration(route.duration) + ' · 회전 ' + route.steps.length + '회</div></div>' +
      '<span class="badge">OSRM 무료 경로</span></div>';
  }

  function renderSteps(route, curIdx) {
    const el = $('#steps');
    if (!el) return;
    el.innerHTML = '';
    route.steps.forEach((s, i) => {
      if (s.type === 'depart' && i === 0) {
        // 출발지는 생략하지 않고 작게 표시
      }
      const li = document.createElement('li');
      if (i === curIdx) li.className = 'cur';
      const dir = s.idx + 1 < route.steps.length ? route.steps[s.idx + 1].dir : { key: 'arrive', label: '도착' };
      li.innerHTML = '<span class="si">' + (ARROW[dir.key] || '↑') + '</span>' +
        '<span style="flex:1">' + escapeHtml(s.name || (s.type === 'arrive' ? '목적지' : dir.label)) +
        (s.type === 'arrive' ? '' : ' <span class="sd">' + Route.fmtDistance(s.distance) + '</span>') + '</span>';
      el.appendChild(li);
    });
    const cur = el.querySelector('li.cur');
    if (cur) cur.scrollIntoView({ block: 'nearest' });
  }

  /* ---------------- 안경 ---------------- */
  function glassesOn() { return !!(glasses.arms.left || glasses.arms.right); }

  async function pair(side) {
    if (!G1 || !navigator.bluetooth) {
      toast('이 브라우저는 Web Bluetooth를 지원하지 않습니다. 안드로이드 크롬에서 HTTPS로 열어 주세요.');
      return;
    }
    try {
      log('안경 검색 창을 엽니다 (' + (side === 'left' ? '왼쪽' : '오른쪽') + ')');
      const got = await glasses.pair(side);
      log('연결 완료: ' + got, 'ok');
      toast((got === 'left' ? '왼쪽' : '오른쪽') + ' 렌즈 연결됨');
    } catch (e) {
      if (e && e.name === 'NotFoundError') log('기기 선택이 취소되었습니다.');
      else log('연결 실패: ' + (e.message || e), 'error');
    }
  }

  /* ---------------- 미러 HUD ---------------- */
  async function openMirror() {
    const m = $('#mirror');
    if (!m) return;
    m.classList.add('on');
    m.classList.toggle('flip-off', !$('#mirror-flip') ? false : !$('#mirror-flip').checked);
    render();
    try {
      if ('wakeLock' in navigator) S.wakeLock = await navigator.wakeLock.request('screen');
    } catch (e) { /* 무시 */ }
  }
  function closeMirror() {
    const m = $('#mirror');
    if (m) m.classList.remove('on');
    if (S.wakeLock) { try { S.wakeLock.release(); } catch (e) {} S.wakeLock = null; }
  }

  /* ---------------- 브릿지 수신 ---------------- */
  const BRIDGE_APPS = {
    'com.locnall.KimGiSa': 'kakaonavi',
    'com.nhn.android.nmap': 'navermap',
    'com.google.android.apps.maps': 'googlemaps',
    'com.skt.tmap.ku': 'tmap'
  };

  function normalizeBridge(msg) {
    if (!msg || typeof msg !== 'object') return null;
    const pkg = msg.app || msg.packageName || '';
    const app = BRIDGE_APPS[pkg] || msg.source || 'bridge';
    let dir = msg.direction || msg.dir || msg.turn || 'straight';
    dir = normDir(dir, msg.raw || msg.text || '');
    let distance = msg.distance;
    if (distance == null) distance = msg.distanceRemaining;
    if (typeof distance === 'string') distance = parseDistance(distance);
    const road = msg.road || msg.roadName || msg.nextRoad || '';
    return {
      direction: dir,
      turnText: msg.turnText || (Number.isFinite(distance) ? Route.fmtDistance(distance) : ''),
      distance: distance,
      road: road,
      etaText: msg.eta || msg.etaText || '',
      remainingText: msg.remainingText || (Number.isFinite(msg.remaining) ? Route.fmtDistance(msg.remaining) : ''),
      speed: Number.isFinite(msg.speed) ? msg.speed : 0,
      app: STATUS_APP[app] || STATUS_APP[msg.source] || app || '브릿지',
      raw: msg.raw || msg.text || ''
    };
  }

  function normDir(d, raw) {
    const s = String(d || '').toLowerCase();
    if (ARROW[s]) return s;
    const t = String(raw || '');
    if (/유턴|u.?turn/.test(t)) return 'uTurnLeft';
    if (/좌회전|왼쪽|left/.test(t) && !/우/.test(t)) return /급/.test(t) ? 'sharpLeft' : 'left';
    if (/우회전|오른쪽|right/.test(t) && !/좌/.test(t)) return /급/.test(t) ? 'sharpRight' : 'right';
    if (/진입|합류|merge|ramp/.test(t)) return 'merge';
    if (/직진|straight/.test(t)) return 'straight';
    if (/도착|arrive/.test(t)) return 'arrive';
    return 'straight';
  }

  function parseDistance(s) {
    const m = String(s).replace(/\s/g, '').match(/([\d.]+)\s*(km|m|미터|킬로)/i);
    if (!m) return NaN;
    const n = parseFloat(m[1]);
    return /km|킬로/i.test(m[2]) ? n * 1000 : n;
  }

  function handleBridge(msg) {
    const v = normalizeBridge(msg);
    if (!v) return;
    if (msg.type === 'clear' || msg.event === 'clear') {
      S.view = null; render(); return;
    }
    S.view = v;
    S.bridge.last = msg;
    render();
    const el = $('#bridge-last');
    if (el) el.textContent = JSON.stringify(msg, null, 2);
    setChip('chip-bridge', '브릿지 수신 · ' + v.app, 'on');
    log('브릿지 수신(' + v.app + '): ' + (v.turnText || '') + ' ' + (DIR_KO[v.direction] || '') + ' ' + (v.road || ''));
  }

  function connectWs() {
    if (!S.bridge.on) return;
    if (!('WebSocket' in window)) { setChip('chip-bridge', 'WebSocket 미지원', 'warn'); return; }
    let ws;
    try { ws = new WebSocket('ws://127.0.0.1:8765'); } catch (e) { scheduleWs(); return; }
    S.bridge.ws = ws;
    ws.onopen = () => {
      S.bridge.status = 'on';
      setChip('chip-bridge', '브릿지 연결됨', 'on');
      log('로컬 브릿지(ws://127.0.0.1:8765) 연결됨', 'ok');
    };
    ws.onmessage = (ev) => {
      let data;
      try { data = JSON.parse(ev.data); } catch (e) { return; }
      handleBridge(data);
    };
    let failures = 0;
    ws.onclose = () => {
      S.bridge.status = 'off';
      failures += 1;
      if (S.bridge.on) setChip('chip-bridge', '브릿지 대기', failures > 2 ? 'warn' : '');
      if (failures === 3) log('로컬 브릿지(ws://127.0.0.1:8765)에 연결하지 못했습니다. 브릿지 앱의 내장 화면에서 열면 확실히 연결됩니다.', 'warn');
      scheduleWs();
    };
    ws.onerror = () => { try { ws.close(); } catch (e) {} };
  }

  function scheduleWs() {
    clearTimeout(S.bridge.retry);
    S.bridge.retry = setTimeout(connectWs, 4000);
  }

  // WebView / 부모 창에서 오는 postMessage
  window.addEventListener('message', (ev) => {
    const d = ev.data;
    if (!d) return;
    if (typeof d === 'string') {
      try { d = JSON.parse(d); } catch (e) { return; }
    }
    if (d.type === 'hud-bridge' || d.type === 'nav' || d.type === 'hud-nav' || d.kind === 'nav') {
      handleBridge(d.payload || d.data || d);
    }
  });

  // 안드로이드 브릿지 WebView가 직접 호출하는 훅
  window.hudBridgePush = function (json) {
    let d = json;
    if (typeof d === 'string') { try { d = JSON.parse(d); } catch (e) { return; } }
    handleBridge(d);
  };
  window.hudBridgeStatus = function (text) {
    setChip('chip-bridge', text || '브릿지 연결됨', 'on');
    log('브릿지: ' + text);
  };

  /* ---------------- 데모 시뮬레이터 ---------------- */
  const DEMO_SCRIPTS = {
    kakaonavi: {
      app: '카카오내비', start: '테헤란로',
      steps: [
        { d: 'slightRight', dist: 320, road: '테헤란로', eta: '오후 3:24' },
        { d: 'right', dist: 180, road: '강남대로', eta: '오후 3:26' },
        { d: 'straight', dist: 640, road: '강남대로', eta: '오후 3:30' },
        { d: 'left', dist: 120, road: '봉은사로', eta: '오후 3:33' },
        { d: 'arrive', dist: 0, road: '목적지', eta: '오후 3:35' }
      ]
    },
    navermap: {
      app: '네이버 지도', start: '올림픽대로',
      steps: [
        { d: 'straight', dist: 800, road: '올림픽대로', eta: '오후 4:02' },
        { d: 'sharpLeft', dist: 250, road: '한강대교', eta: '오후 4:06' },
        { d: 'uTurnLeft', dist: 90, road: '한강대교 북단', eta: '오후 4:08' },
        { d: 'right', dist: 300, road: '이태원로', eta: '오후 4:12' },
        { d: 'arrive', dist: 0, road: '목적지', eta: '오후 4:14' }
      ]
    },
    googlemaps: {
      app: '구글 맵', start: '세종대로',
      steps: [
        { d: 'right', dist: 350, road: '세종대로', eta: '오후 2:41' },
        { d: 'slightLeft', dist: 150, road: '종로', eta: '오후 2:44' },
        { d: 'left', dist: 420, road: '삼일대로', eta: '오후 2:48' },
        { d: 'arrive', dist: 0, road: '목적지', eta: '오후 2:50' }
      ]
    },
    tmap: {
      app: '티맵', start: '경부고속도로',
      steps: [
        { d: 'merge', dist: 1200, road: '경부고속도로', eta: '오후 5:11' },
        { d: 'straight', dist: 2400, road: '경부고속도로', eta: '오후 5:18' },
        { d: 'slightRight', dist: 400, road: '서초 IC', eta: '오후 5:21' },
        { d: 'left', dist: 200, road: '서초대로', eta: '오후 5:24' },
        { d: 'arrive', dist: 0, road: '목적지', eta: '오후 5:26' }
      ]
    }
  };

  function startDemo(key) {
    stopDemo();
    const script = DEMO_SCRIPTS[key] || DEMO_SCRIPTS.kakaonavi;
    let idx = 0;
    let dist = script.steps[0].dist;
    let remaining = script.steps.reduce((a, s) => a + s.dist, 0);
    const tick = () => {
      const step = script.steps[idx];
      if (!step) { stopDemo(); return; }
      if (step.d === 'arrive') {
        S.view = { direction: 'arrive', turnText: '도착', road: '목적지', etaText: step.eta, remainingText: '0m', speed: 0, app: script.app };
        render();
        log('데모: 목적지 도착');
        stopDemo();
        return;
      }
      S.view = {
        direction: step.d,
        turnText: Route.fmtDistance(Math.max(0, dist)),
        road: step.road,
        etaText: step.eta,
        remainingText: Route.fmtDistance(Math.max(0, remaining)),
        speed: 28 + Math.round(Math.random() * 25),
        app: script.app
      };
      S.bridge.last = { type: 'nav', app: key, direction: step.d, distance: Math.round(dist), road: step.road, eta: step.eta, remaining: Math.round(remaining) };
      const el = $('#bridge-last');
      if (el) el.textContent = JSON.stringify(S.bridge.last, null, 2);
      render();
      dist -= 70;
      remaining = Math.max(0, remaining - 70);
      if (dist < 25) { idx += 1; dist = script.steps[idx] ? script.steps[idx].dist : 0; }
    };
    tick();
    S.demo = setInterval(tick, 1400);
    setChip('chip-bridge', script.app + ' 데모', 'on');
    log('데모 시뮬레이션 시작: ' + script.app);
  }

  function stopDemo() {
    if (S.demo) { clearInterval(S.demo); S.demo = null; }
    const b = $('#btn-demo-stop2');
    if (b) b.disabled = false;
  }

  /* ---------------- toast ---------------- */
  let toastTimer = null;
  function toast(msg) {
    let el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:#0f2b1f;border:1px solid #2cb97a;color:#c9ffe1;padding:11px 16px;border-radius:11px;font-size:13px;z-index:120;box-shadow:0 10px 30px rgba(0,0,0,.5);max-width:88vw;text-align:center';
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.style.display = 'block';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.style.display = 'none'; }, 3200);
  }

  /* ---------------- 초기화 ---------------- */
  function init() {
    drawHud();
    setGpsChip(false);
    renderGlasses();
    if (!navigator.bluetooth) {
      setChip('chip-glasses', 'Web Bluetooth 미지원', 'warn');
    }
    connectWs();

    // 탭
    $$('.tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        $$('.tab').forEach((t) => t.setAttribute('aria-selected', String(t === tab)));
        $$('.tabpane').forEach((p) => { p.hidden = p.id !== tab.getAttribute('aria-controls'); });
      });
    });

    // HUD 크기 토글
    $$('[data-hud-size]').forEach((b) => {
      b.addEventListener('click', () => {
        S.hudSize = b.getAttribute('data-hud-size');
        $$('[data-hud-size]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
        drawHud();
      });
    });

    bindSearch({
      input: 'dest-input', form: 'dest-form', results: 'dest-results', picked: 'dest-picked', label: '목적지',
      onPick: (it) => { S.dest = it; }
    });
    bindSearch({
      input: 'origin-input', form: 'origin-form', results: 'origin-results', picked: 'origin-picked', label: '출발지',
      onPick: (it) => {
        S.origin = it;
        const note = $('#origin-note');
        if (note) note.textContent = '출발지: ' + it.name;
      }
    });
    $('#btn-origin-clear') && $('#btn-origin-clear').addEventListener('click', () => {
      S.origin = null;
      const oi = $('#origin-input');
      const op = $('#origin-picked');
      const note = $('#origin-note');
      if (oi) oi.value = '';
      if (op) { op.classList.add('hidden'); op.innerHTML = ''; }
      if (note) note.textContent = '출발지: 현재 위치(GPS)';
      log('출발지를 현재 위치로 되돌렸습니다');
    });

    $('#btn-nav-start') && $('#btn-nav-start').addEventListener('click', startNav);
    $('#btn-nav-stop') && $('#btn-nav-stop').addEventListener('click', stopNav);
    $('#btn-locate') && $('#btn-locate').addEventListener('click', async () => {
      try {
        const pos = await getPositionOnce();
        setGpsChip(true);
        const name = await Route.reverse(pos.lat, pos.lon);
        const el = $('#origin-note');
        if (el) el.textContent = name || (pos.lat.toFixed(5) + ', ' + pos.lon.toFixed(5));
        log('현재 위치 확인: ' + (name || '좌표 ' + pos.lat.toFixed(4) + ',' + pos.lon.toFixed(4)), 'ok');
      } catch (e) { log(e.message, 'error'); toast(e.message); }
    });
    $('#btn-voice') && $('#btn-voice').addEventListener('change', (e) => { S.voiceOn = e.target.checked; });
    $('#btn-hudsend') && $('#btn-hudsend').addEventListener('change', (e) => { S.hudSend = e.target.checked; });
    $('#btn-pair-left') && $('#btn-pair-left').addEventListener('click', () => pair('left'));
    $('#btn-pair-right') && $('#btn-pair-right').addEventListener('click', () => pair('right'));
    $('#btn-gl-disconnect') && $('#btn-gl-disconnect').addEventListener('click', () => { glasses.disconnect(); glassNavActive = false; });
    $('#btn-gl-clear') && $('#btn-gl-clear').addEventListener('click', () => { glasses.clearScreen().then(() => log('안경 화면 지움')).catch((e) => log(e.message, 'warn')); });
    $('#btn-gl-text') && $('#btn-gl-text').addEventListener('click', () => {
      const t = $('#gl-text-input');
      if (!t || !t.value.trim()) { toast('보낼 문구를 입력해 주세요.'); return; }
      glasses.sendText(t.value.trim()).then(() => toast('안경으로 전송했습니다')).catch((e) => toast(e.message));
    });
    $('#btn-gl-text-now') && $('#btn-gl-text-now').addEventListener('click', () => {
      const now = new Date();
      const t = 'hud.wishwifi.com\n' + Route.fmtClock(now) + '\n\nHUD 연결 정상';
      glasses.sendText(t).then(() => log('시각 카드 전송')).catch((e) => log(e.message, 'warn'));
    });
    $$('[data-demo]').forEach((b) => b.addEventListener('click', () => startDemo(b.getAttribute('data-demo'))));
    $$('#btn-demo-stop, #btn-demo-stop2').forEach((b) => b.addEventListener('click', () => { stopDemo(); log('데모 정지'); }));
    $('#btn-open-mirror') && $('#btn-open-mirror').addEventListener('click', openMirror);
    $('#mirror-close') && $('#mirror-close').addEventListener('click', closeMirror);
    $('#mirror-flip') && $('#mirror-flip').addEventListener('change', (e) => {
      const m = $('#mirror');
      if (m) m.classList.toggle('flip-off', !e.target.checked);
    });
    $('#btn-bridge-toggle') && $('#btn-bridge-toggle').addEventListener('click', (e) => {
      S.bridge.on = !S.bridge.on;
      e.target.textContent = S.bridge.on ? '브릿지 수신 끄기' : '브릿지 수신 켜기';
      if (S.bridge.on) connectWs();
      else {
        clearTimeout(S.bridge.retry);
        if (S.bridge.ws) { try { S.bridge.ws.close(); } catch (er) {} }
        setChip('chip-bridge', '브릿지 꺼짐', '');
      }
    });

    // 문서 복귀 시 위치/연결 상태 갱신
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) renderGlasses();
    });

    // 시작 시 현재 위치가 있으면 표시
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          S.position = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy };
          setGpsChip(true);
        },
        () => setGpsChip(false),
        { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }
      );
    }

    // 첫 화면 기본 HUD
    S.view = { direction: 'straight', turnText: '—', road: '목적지를 검색하고 길찾기를 시작하세요', etaText: '--:--', remainingText: '', speed: 0, app: '' };
    render();
    log('HUD 콘솔 준비 완료');

    // #pane-mirror 같은 해시로 탭 열기
    try {
      const hash = (location.hash || '').replace('#', '');
      if (hash) {
        const tab = document.querySelector('.tab[aria-controls="' + hash + '"]');
        if (tab) tab.click();
      }
    } catch (e) { /* 무시 */ }

    // ?demo=kakaonavi 같은 링크로 바로 데모 시작
    try {
      const demo = new URLSearchParams(location.search).get('demo');
      if (demo) setTimeout(() => startDemo(demo), 500);
    } catch (e) { /* 무시 */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
