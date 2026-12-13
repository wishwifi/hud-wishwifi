const fs = require('fs');
const vm = require('vm');

const ctx = {
  console,
  TextEncoder,
  setInterval, clearInterval, setTimeout, clearTimeout,
  Promise, fetch, URLSearchParams, Date, Math, Number, JSON, Object, Array,
  location: { search: '' }
};
ctx.window = { navigator: {} };
ctx.navigator = {};
vm.createContext(ctx);

for (const f of ['assets/g1.js', 'assets/route.js']) {
  vm.runInContext(fs.readFileSync(f, 'utf8'), ctx, { filename: f });
}
const G1 = ctx.window.G1;
const Route = ctx.window.Route;

let fail = 0;
function ok(cond, msg) {
  if (!cond) { console.log('FAIL: ' + msg); fail++; } else console.log('ok   ' + msg);
}

/* ---------- G1 packets ---------- */
const client = new G1.G1Client({});
const cap = { left: [], right: [] };
function fakeArm(side) {
  return {
    side, connected: true, name: 'Even G1_' + side.toUpperCase() + '_test',
    device: { gatt: { connected: true } },
    tx: { writeValueWithoutResponse: async (p) => { cap[side].push(Uint8Array.from(p)); } },
    rx: { addEventListener() {}, removeEventListener() {} }
  };
}
client.arms.left = fakeArm('left');
client.arms.right = fakeArm('right');

(async () => {
  // text card
  await client.sendText('안녕', { mode: 'static' });
  const t = cap.left[0];
  ok(t[0] === 0x4e, 'text opcode 0x4E');
  ok(t[2] === 1 && t[3] === 0, 'text chunk count/index');
  ok(t[4] === 0x71, 'text mode static 0x71');
  ok(t[7] === 1 && t[8] === 1, 'text page 1/1');
  ok(Buffer.from(t.slice(9)).toString('utf8') === '안녕', 'text utf8 payload intact');
  ok(cap.right.length === cap.left.length, 'text sent to both arms');

  // navigation
  client.arms.left.ackWaiter = null;
  cap.left.length = 0; cap.right.length = 0;
  await client.startNav({
    direction: 'right', timeRemaining: '오후 3:20', distanceRemaining: '4.2km',
    roadName: '테헤란로', turnDistance: '300m', speed: '42km/h'
  });
  client.stopNavSync();
  const nav = cap.left.filter((p) => p[0] === 0x0a);
  ok(nav.length >= 4, 'nav packets sent (' + nav.length + ')');
  const trip = nav.find((p) => p[3 + 1] === 0x01);
  ok(!!trip, 'trip status sub 0x01 present');
  if (trip) {
    const len = trip[2] * 256 + trip[1];
    ok(len === trip.length, 'nav length field matches (' + len + '/' + trip.length + ')');
    ok(trip[5] === 0x03, 'right turn direction byte 0x03');
    const body = Buffer.from(trip.slice(3));
    const text = body.slice(7).toString('utf8');
    ok(text.includes('오후 3:20') && text.includes('테헤란로') && text.includes('300m'), 'nav fields NUL-joined: ' + JSON.stringify(text));
  }
  const init = nav.find((p) => p[4] === 0x00);
  ok(!!init && init[5] === 0x01, 'nav init packet');
  ok(nav.some((p) => p[4] === 0x04), 'nav sync packet');

  // heartbeat format
  cap.left.length = 0;
  client.ensureHeartbeat();
  await new Promise((r) => setTimeout(r, 60));
  client.stopHeartbeat();
  const hb = cap.left.find((p) => p[0] === 0x25);
  ok(!!hb && hb[1] === 0x06 && hb[4] === 0x04, 'heartbeat 0x25 06 00 seq 04 seq');

  // stop nav
  cap.left.length = 0;
  await client.stopNav();
  ok(cap.left.some((p) => p[0] === 0x0a && p[4] === 0x05), 'nav exit packet on stop');
  ok(cap.left.some((p) => p[0] === 0x18), 'clear screen packet 0x18');

  /* ---------- Route math ---------- */
  // 서울시청 앞 직선 1km 가상 경로
  const route = {
    distance: 1000, duration: 120,
    coords: [[126.9770, 37.5660], [126.9770, 37.5750]],
    steps: [
      { idx: 0, type: 'depart', modifier: '', name: '세종대로', distance: 600, cumStart: 0, cumEnd: 600, dir: { key: 'straight', label: '출발' } },
      { idx: 1, type: 'turn', modifier: 'left', name: '종로', distance: 400, cumStart: 600, cumEnd: 1000, dir: { key: 'left', label: '좌회전' } },
      { idx: 2, type: 'arrive', modifier: '', name: '', distance: 0, cumStart: 1000, cumEnd: 1000, dir: { key: 'arrive', label: '도착' } }
    ]
  };
  const proj = Route.projectOnRoute(route, 37.5705, 126.97701);
  ok(Math.abs(proj.along - 500) < 25, 'projection along ~500m (' + Math.round(proj.along) + ')');
  const st = Route.navStateAt(route, 500, 40);
  ok(st.direction === 'left', 'next maneuver is left at 500m');
  ok(Math.abs(st.turnDistance - 100) < 2, 'turn distance 100m (' + Math.round(st.turnDistance) + ')');
  ok(st.roadName === '세종대로', 'road name kept');
  ok(st.remainingText === '500m', 'remaining formatted ' + st.remainingText);
  const st2 = Route.navStateAt(route, 990, 0);
  ok(st2.arrived === true, 'arrive detection near end');

  ok(Route.fmtDistance(1240) === '1.2km', 'fmt 1240m');
  ok(Route.fmtDistance(300) === '300m', 'fmt 300m');

  /* ---------- live geocode/route ---------- */
  try {
    const items = await Route.geocode('강남역');
    ok(items.length > 0, 'geocode returns results (' + items.length + ')');
    console.log('     first:', items[0] && items[0].name, items[0] && items[0].lat.toFixed(4));
    const r = await Route.fetchRoute(
      { lat: 37.4979, lon: 127.0276 }, { lat: 37.5665, lon: 126.9779, name: '서울시청' }
    );
    ok(r.steps.length > 3 && r.distance > 1000, 'OSRM route steps=' + r.steps.length + ' dist=' + Math.round(r.distance));
    const p2 = Route.projectOnRoute(r, 37.50, 127.02);
    const s3 = Route.navStateAt(r, p2.along, 30);
    console.log('     live state:', s3.direction, s3.turnText, s3.roadName, s3.remainingText, s3.etaText);
    ok(!!s3 && !!s3.direction, 'live nav state computed');
  } catch (e) {
    console.log('FAIL: live network test — ' + e.message);
    fail++;
  }

  console.log(fail === 0 ? '\nALL PASS' : '\n' + fail + ' FAILURES');
  process.exit(fail === 0 ? 0 : 1);
})();
