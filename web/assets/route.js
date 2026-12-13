/*!
 * route.js — 무료 지도/길찾기 엔진 (API 키·토큰 0원)
 *  · 검색: Photon (komoot) → 실패 시 Nominatim(OpenStreetMap)
 *  · 경로: OSRM 공개 데모 서버 (OpenStreetMap 데이터)
 *  · 위치: 브라우저 navigator.geolocation
 * hud.wishwifi.com
 */
(function (global) {
  'use strict';

  // Photon은 한국어(lang=ko)를 지원하지 않습니다. 기본값이 현지 표기(한글)를 돌려줍니다.
  const PHOTON = 'https://photon.komoot.io/api/?limit=8&q=';
  const NOMINATIM = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&accept-language=ko&q=';
  const OSRM = 'https://router.project-osrm.org/route/v1/driving/';

  const R = 6371000;
  function rad(d) { return d * Math.PI / 180; }

  function haversine(aLon, aLat, bLon, bLat) {
    const dLat = rad(bLat - aLat);
    const dLon = rad(bLon - aLon);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(aLat)) * Math.cos(rad(bLat)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  }

  function bearing(aLon, aLat, bLon, bLat) {
    const y = Math.sin(rad(bLon - aLon)) * Math.cos(rad(bLat));
    const x = Math.cos(rad(aLat)) * Math.sin(rad(bLat)) - Math.sin(rad(aLat)) * Math.cos(rad(bLat)) * Math.cos(rad(bLon - aLon));
    return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
  }

  function fmtDistance(m) {
    if (!Number.isFinite(m)) return '—';
    if (m < 950) return Math.max(0, Math.round(m / 10) * 10) + 'm';
    return (m / 1000).toFixed(m < 10000 ? 1 : 0) + 'km';
  }

  function fmtDuration(sec) {
    if (!Number.isFinite(sec)) return '—';
    const m = Math.max(1, Math.round(sec / 60));
    if (m < 60) return m + '분';
    return Math.floor(m / 60) + '시간 ' + (m % 60) + '분';
  }

  function fmtClock(date) {
    const h = date.getHours();
    const m = String(date.getMinutes()).padStart(2, '0');
    const ampm = h < 12 ? '오전' : '오후';
    const hh = h % 12 === 0 ? 12 : h % 12;
    return ampm + ' ' + hh + ':' + m;
  }

  /* ---------- 검색 ---------- */
  async function geocode(query, near) {
    const q = String(query || '').trim();
    if (!q) return [];
    const results = [];
    const seen = [];
    const pushUnique = (item) => {
      // 같은 이름이 수백 m 안에서 반복되는 경우(우체국 번지 차이 등)를 걸러 봅니다.
      const dup = seen.some((s) => s.name === item.name && haversine(s.lon, s.lat, item.lon, item.lat) < 250);
      if (dup) return;
      seen.push(item);
      results.push(item);
    };
    try {
      let url = PHOTON + encodeURIComponent(q);
      if (near && Number.isFinite(near.lat) && Number.isFinite(near.lon)) {
        url += '&lat=' + near.lat + '&lon=' + near.lon;
      }
      const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
      if (res.ok) {
        const data = await res.json();
        for (const f of (data.features || [])) {
          const p = f.properties || {};
          const c = f.geometry && f.geometry.coordinates;
          if (!c) continue;
          const parts = [p.name, p.street, p.district, p.city, p.state, p.country].filter(Boolean);
          pushUnique({
            name: p.name || p.street || q,
            detail: parts.slice(1).join(' '),
            lon: c[0], lat: c[1],
            kind: p.osm_value || p.type || ''
          });
          if (results.length >= 6) break;
        }
      }
    } catch (e) { /* 다음 소스로 */ }

    if (!results.length) {
      try {
        const res = await fetch(NOMINATIM + encodeURIComponent(q), { headers: { 'Accept': 'application/json' } });
        if (res.ok) {
          const data = await res.json();
          for (const d of data.slice(0, 6)) {
            pushUnique({
              name: (d.name || d.display_name.split(',')[0] || q),
              detail: d.display_name,
              lon: parseFloat(d.lon), lat: parseFloat(d.lat),
              kind: d.type || ''
            });
          }
        }
      } catch (e) { /* 검색 실패 */ }
    }
    return results;
  }

  async function reverse(lat, lon) {
    try {
      const res = await fetch('https://photon.komoot.io/reverse?lat=' + lat + '&lon=' + lon + '&limit=1');
      if (!res.ok) return null;
      const data = await res.json();
      const f = (data.features || [])[0];
      if (!f) return null;
      const p = f.properties || {};
      return [p.name, p.street, p.district, p.city].filter(Boolean).join(' ') || null;
    } catch (e) { return null; }
  }

  /* ---------- 경로 ---------- */
  function maneuverToDir(step) {
    if (!step) return { key: 'straight', label: '직진' };
    const m = step.maneuver || {};
    const type = m.type || 'turn';
    const mod = m.modifier || '';
    if (type === 'arrive') return { key: 'arrive', label: '도착' };
    if (type === 'depart') return { key: 'straight', label: '출발' };
    if (type === 'uturn' || mod === 'uturn') return { key: 'uTurnLeft', label: '유턴' };
    if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn') {
      return { key: mod === 'left' ? 'left' : mod === 'right' ? 'right' : 'straight', label: '회전교차로' };
    }
    if (mod === 'sharp left') return { key: 'sharpLeft', label: '급좌회전' };
    if (mod === 'sharp right') return { key: 'sharpRight', label: '급우회전' };
    if (mod === 'slight left') return { key: 'slightLeft', label: '좌측 방향' };
    if (mod === 'slight right') return { key: 'slightRight', label: '우측 방향' };
    if (mod === 'left') return { key: 'left', label: '좌회전' };
    if (mod === 'right') return { key: 'right', label: '우회전' };
    if (mod === 'merge') return { key: 'merge', label: '합류' };
    if (mod === 'straight' || !mod) return { key: 'straight', label: '직진' };
    return { key: 'straight', label: mod };
  }

  async function fetchRoute(origin, dest) {
    if (!origin || !dest) throw new Error('출발지와 목적지가 필요합니다.');
    const coords = origin.lon + ',' + origin.lat + ';' + dest.lon + ',' + dest.lat;
    const url = OSRM + coords + '?overview=full&geometries=geojson&steps=true&alternatives=false&annotations=false';
    const res = await fetch(url, { headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error('길찾기 서버 응답 오류 (' + res.status + ')');
    const data = await res.json();
    if (!data.routes || !data.routes.length) throw new Error('경로를 찾지 못했습니다. 출발지/목적지를 확인해 주세요.');
    const route = data.routes[0];

    const steps = [];
    const poly = [];
    let cum = 0;
    let stepIdx = 0;
    for (const leg of route.legs) {
      for (const s of leg.steps) {
        const geom = (s.geometry && s.geometry.coordinates) || [];
        const stepCoords = geom.length ? geom : [];
        let dist = 0;
        const localPoly = [];
        for (let i = 0; i < stepCoords.length; i++) {
          const c = stepCoords[i];
          localPoly.push(c);
          if (i > 0) dist += haversine(stepCoords[i - 1][0], stepCoords[i - 1][1], c[0], c[1]);
          // 중복 접점 제거
          if (poly.length && poly[poly.length - 1][0] === c[0] && poly[poly.length - 1][1] === c[1]) continue;
          poly.push(c);
        }
        const useDist = Number.isFinite(s.distance) && s.distance > 0 ? s.distance : dist;
        const step = {
          idx: stepIdx++,
          type: (s.maneuver && s.maneuver.type) || 'turn',
          modifier: (s.maneuver && s.maneuver.modifier) || '',
          name: s.name || '',
          distance: useDist,
          cumStart: cum,
          cumEnd: cum + useDist,
          coords: localPoly,
          dir: maneuverToDir(s),
          ref: s.ref || ''
        };
        cum += useDist;
        steps.push(step);
      }
    }
    if (!poly.length) throw new Error('경로 좌표가 비어 있습니다.');

    return {
      origin: { lat: route.legs[0].steps[0].maneuver.location[1], lon: route.legs[0].steps[0].maneuver.location[0] },
      destination: { lat: dest.lat, lon: dest.lon, name: dest.name || '' },
      distance: route.distance,
      duration: route.duration,
      coords: poly,
      steps: steps,
      createdAt: Date.now()
    };
  }

  /* ---------- 현재 위치 → 경로 위 투영 ---------- */
  function projectOnRoute(route, lat, lon) {
    const poly = route.coords;
    let best = { along: 0, dist: Infinity, seg: 0, point: poly[0] };
    let along = 0;
    const latScale = 111320;
    const lonScale = 111320 * Math.cos(rad(lat));
    for (let i = 0; i < poly.length - 1; i++) {
      const ax = poly[i][0], ay = poly[i][1], bx = poly[i + 1][0], by = poly[i + 1][1];
      const axm = (ax - lon) * lonScale, aym = (ay - lat) * latScale;
      const bxm = (bx - lon) * lonScale, bym = (by - lat) * latScale;
      const dx = bxm - axm, dy = bym - aym;
      const segLen2 = dx * dx + dy * dy;
      let t = segLen2 > 0 ? -(axm * dx + aym * dy) / segLen2 : 0;
      t = Math.max(0, Math.min(1, t));
      const px = axm + dx * t, py = aym + dy * t;
      const d = Math.hypot(px, py);
      if (d < best.dist) {
        best = {
          along: along + Math.sqrt(segLen2) * t,
          dist: d,
          seg: i,
          point: [ax + (bx - ax) * t, ay + (by - ay) * t],
          heading: bearing(ax, ay, bx, by)
        };
      }
      along += Math.sqrt(segLen2);
    }
    return best;
  }

  function stepAt(route, along) {
    const steps = route.steps;
    if (!steps.length) return null;
    for (let i = 0; i < steps.length; i++) {
      if (along <= steps[i].cumEnd + 0.5) return steps[i];
    }
    return steps[steps.length - 1];
  }

  function navStateAt(route, along, speedKmh) {
    const step = stepAt(route, along);
    if (!step) return null;
    let next = route.steps[step.idx + 1] || null;
    // 마지막 step(도착)이면 도착 처리
    const remaining = Math.max(0, route.distance - along);
    const ratio = route.distance > 0 ? remaining / route.distance : 0;
    const remainSec = route.duration * ratio;
    const eta = new Date(Date.now() + remainSec * 1000);
    const turnDistance = Math.max(0, step.cumEnd - along);
    const dir = next ? next.dir : { key: 'arrive', label: '도착' };
    return {
      step: step,
      next: next,
      direction: dir.key,
      directionLabel: dir.label,
      turnDistance: turnDistance,
      turnText: turnDistance < 25 ? '지금' : fmtDistance(turnDistance),
      remaining: remaining,
      remainingText: fmtDistance(remaining),
      roadName: step.name || (next && next.name) || '경로 안내',
      nextRoadName: next ? next.name : '',
      eta: eta,
      etaText: fmtClock(eta),
      remainSec: remainSec,
      speed: speedKmh,
      progress: Math.max(0, Math.min(1, along / (route.distance || 1))),
      arrived: remaining < 20
    };
  }

  /* ---------- 안내 문장 ---------- */
  function instruction(state) {
    if (!state) return '경로를 준비 중입니다';
    if (state.arrived) return '목적지에 도착했습니다';
    const d = state.turnDistance < 25 ? '' : fmtDistance(state.turnDistance) + ' 앞';
    const label = state.directionLabel || '직진';
    const road = state.nextRoadName ? ' 후 ' + state.nextRoadName : '';
    return (d ? d + ' ' : '') + label + road;
  }

  global.Route = {
    geocode, reverse, fetchRoute, projectOnRoute, navStateAt, stepAt,
    fmtDistance, fmtDuration, fmtClock, instruction, haversine, bearing,
    maneuverToDir
  };
})(window);
