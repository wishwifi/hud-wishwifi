/*!
 * g1.js — Even Realities G1 Web Bluetooth client (zero dependency)
 * hud.wishwifi.com
 *
 * NUS(UUID) 기반 Even G1 안경 직결 모듈.
 * 참고 오픈소스: kylemontague/even-g1-web, LabbeSimon/G1_Extended (프로토콜 문서)
 * 이 파일은 라이브러리 없이 브라우저 Web Bluetooth만으로 동작합니다.
 */
(function (global) {
  'use strict';

  const NUS_SERVICE = '6e400001-b5a3-f393-e0a9-e50e24dcca9e';
  const NUS_TX = '6e400002-b5a3-f393-e0a9-e50e24dcca9e'; // phone -> glasses
  const NUS_RX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e'; // glasses -> phone

  const OP = {
    CLEAR_EXIT: 0x18,
    HEARTBEAT: 0x25,
    INIT: 0x4d,
    SEND_TEXT: 0x4e,
    NAV: 0x0a,
    BATTERY: 0x2c,
    ACK_OK: 0xc9,
    ACK_FAIL: 0xca
  };

  const SCREEN_MODE = { streaming: 0x31, interactive: 0x51, static: 0x71 };

  const DIR = {
    straightDot: 0x01, straight: 0x02, right: 0x03, left: 0x04,
    slightRight: 0x05, slightLeft: 0x06, sharpRight: 0x07, sharpLeft: 0x08,
    uTurnLeft: 0x09, uTurnRight: 0x0a, merge: 0x0b
  };

  const enc = new TextEncoder();

  function truncateUtf8(str, maxBytes) {
    const bytes = enc.encode(str == null ? '' : String(str));
    if (bytes.length <= maxBytes) return bytes;
    let end = maxBytes;
    while (end > 0 && (bytes[end] & 0xc0) === 0x80) end -= 1;
    return bytes.slice(0, end);
  }

  function chunkUtf8(bytes, maxBytes) {
    if (!bytes.length) return [new Uint8Array(0)];
    const out = [];
    let offset = 0;
    while (offset < bytes.length) {
      let end = Math.min(offset + maxBytes, bytes.length);
      while (end < bytes.length && (bytes[end] & 0xc0) === 0x80) end -= 1;
      if (end <= offset) end = Math.min(offset + maxBytes, bytes.length);
      out.push(bytes.subarray(offset, end));
      offset = end;
    }
    return out;
  }

  function detectSide(name) {
    const n = String(name || '').toUpperCase();
    if (/[_\-\s]L([_\-\s]|$)/.test(n) || n.includes('LEFT')) return 'left';
    if (/[_\-\s]R([_\-\s]|$)/.test(n) || n.includes('RIGHT')) return 'right';
    return null;
  }

  function isG1(name) {
    const n = String(name || '');
    return n.startsWith('Even G1') || n.startsWith('G1_');
  }

  /* ---------- packet builders (protocol 0x4E / 0x0A / 0x25) ---------- */

  function initPacket() { return new Uint8Array([OP.INIT, 0x01]); }
  function clearPacket() { return new Uint8Array([OP.CLEAR_EXIT]); }
  function heartbeatPacket(seq) {
    const s = seq & 0xff;
    return new Uint8Array([OP.HEARTBEAT, 0x06, 0x00, s, 0x04, s]);
  }
  function batteryQueryPacket() { return new Uint8Array([OP.BATTERY, 0x01]); }

  function textPackets(text, seq, mode, page, totalPages) {
    const chunks = chunkUtf8(enc.encode(String(text || '')), 180);
    if (chunks.length > 255) throw new RangeError('텍스트가 너무 깁니다 (최대 255 패킷).');
    const screenByte = SCREEN_MODE[mode] || SCREEN_MODE.static;
    const p = Math.max(1, Math.min(255, page | 0));
    const tp = Math.max(1, Math.min(255, totalPages | 0));
    return chunks.map((chunk, idx) => {
      const pkt = new Uint8Array(9 + chunk.length);
      pkt[0] = OP.SEND_TEXT;
      pkt[1] = seq & 0xff;
      pkt[2] = chunks.length & 0xff;
      pkt[3] = idx & 0xff;
      pkt[4] = screenByte;
      pkt[5] = 0; pkt[6] = 0;
      pkt[7] = p;
      pkt[8] = tp;
      pkt.set(chunk, 9);
      return pkt;
    });
  }

  function navFrame(body) {
    const total = 3 + body.length;
    const pkt = new Uint8Array(total);
    pkt[0] = OP.NAV;
    pkt[1] = total & 0xff;
    pkt[2] = (total >> 8) & 0xff;
    pkt.set(body, 3);
    return pkt;
  }
  function navInit(seq) { return navFrame([seq & 0xff, 0x00, 0x01]); }
  function navSync(seq) { return navFrame([seq & 0xff, 0x04, 0x01]); }
  function navExit(seq) { return navFrame([seq & 0xff, 0x05, 0x01]); }
  function navArrived(seq, prompt) {
    const p = truncateUtf8(prompt || '도착', 63);
    return navFrame([seq & 0xff, 0x06, 0x02, ...p]);
  }
  function dirByte(dir) {
    if (typeof dir === 'number') return dir & 0xff;
    if (DIR[dir] != null) return DIR[dir];
    return DIR.straight;
  }
  function navTrip(seq, info) {
    const x = Number.isFinite(info.x) ? Math.max(0, Math.min(0xffff, info.x | 0)) : 244;
    const y = Number.isFinite(info.y) ? Math.max(0, Math.min(0xffff, info.y | 0)) : 68;
    const time = truncateUtf8(info.timeRemaining, 23);
    const dist = truncateUtf8(info.distanceRemaining, 23);
    const road = truncateUtf8(info.roadName, 63);
    const turn = truncateUtf8(info.turnDistance, 23);
    const speed = truncateUtf8(info.speed, 23);
    return navFrame([
      seq & 0xff, 0x01, dirByte(info.direction),
      x & 0xff, (x >> 8) & 0xff, y & 0xff, (y >> 8) & 0xff,
      ...time, 0x00, ...dist, 0x00, ...road, 0x00, ...turn, 0x00, ...speed, 0x00
    ]);
  }

  /* ---------- client ---------- */

  class G1Client {
    constructor(opts) {
      opts = opts || {};
      this.log = typeof opts.log === 'function' ? opts.log : function () {};
      this.onChange = typeof opts.onChange === 'function' ? opts.onChange : function () {};
      this.arms = { left: null, right: null };
      this.textSeq = 0;
      this.navSeq = 1;
      this.hbSeq = 0;
      this.txQueues = { left: Promise.resolve(), right: Promise.resolve() };
      this.hbTimer = null;
      this.navSyncTimer = null;
      this.navActive = false;
      this.supported = !!(global.navigator && navigator.bluetooth);
      this.battery = { left: null, right: null };
    }

    status() {
      return {
        supported: this.supported,
        left: !!(this.arms.left && this.arms.left.connected),
        right: !!(this.arms.right && this.arms.right.connected),
        names: {
          left: this.arms.left ? this.arms.left.name : null,
          right: this.arms.right ? this.arms.right.name : null
        },
        battery: this.battery
      };
    }

    async pair(side) {
      if (!this.supported) {
        throw new Error('이 브라우저는 Web Bluetooth를 지원하지 않습니다. 안드로이드 Chrome(HTTPS)에서 열어 주세요.');
      }
      const device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: 'Even G1' }, { namePrefix: 'G1_' }],
        optionalServices: [NUS_SERVICE]
      });
      const detected = detectSide(device.name);
      const target = detected || side;
      this.log((target === 'left' ? '왼쪽' : '오른쪽') + ' 렌즈 선택: ' + (device.name || '이름 없음'));
      await this.attach(target, device);
      return target;
    }

    async attach(side, device) {
      if (!device.gatt) throw new Error('GATT 서버를 찾을 수 없습니다.');
      if (this.arms[side]) this.detach(side, true);
      const server = await device.gatt.connect();
      const service = await server.getPrimaryService(NUS_SERVICE).catch((e) => {
        if (device.gatt.connected) device.gatt.disconnect();
        throw new Error('NUS 서비스를 찾지 못했습니다. G1 안경인지 확인해 주세요. (G2는 별도 프로토콜)');
      });
      const tx = await service.getCharacteristic(NUS_TX);
      const rx = await service.getCharacteristic(NUS_RX);

      const arm = { side, device, server, tx, rx, name: device.name, connected: true, ackWaiter: null };
      this.arms[side] = arm;

      const onNotify = (ev) => {
        const v = ev.target.value;
        if (!v) return;
        const bytes = new Uint8Array(v.buffer, v.byteOffset, v.byteLength);
        this.handleInbound(side, bytes);
      };
      const onDisconnect = () => {
        arm.connected = false;
        this.log((side === 'left' ? '왼쪽' : '오른쪽') + ' 연결 끊김');
        this.arms[side] = null;
        if (!this.arms.left && !this.arms.right) this.stopHeartbeat();
        this.onChange(this.status());
      };
      arm.onNotify = onNotify;
      arm.onDisconnect = onDisconnect;
      rx.addEventListener('characteristicvaluechanged', onNotify);
      device.addEventListener('gattserverdisconnected', onDisconnect);

      await rx.startNotifications();
      await this.writeRaw(side, initPacket());
      this.log((side === 'left' ? '왼쪽' : '오른쪽') + ' 초기화 0x4D 전송 완료');
      this.ensureHeartbeat();
      this.onChange(this.status());
      // 배터리 조회(응답이 오면 파싱)
      setTimeout(() => this.writeRaw(side, batteryQueryPacket()).catch(function () {}), 400);
      return side;
    }

    detach(side, disconnectGatt) {
      const arm = this.arms[side];
      if (!arm) return;
      try { arm.rx.removeEventListener('characteristicvaluechanged', arm.onNotify); } catch (e) {}
      try { arm.device.removeEventListener('gattserverdisconnected', arm.onDisconnect); } catch (e) {}
      if (disconnectGatt && arm.device.gatt && arm.device.gatt.connected) {
        try { arm.device.gatt.disconnect(); } catch (e) {}
      }
      this.arms[side] = null;
      this.onChange(this.status());
    }

    disconnect() {
      this.stopHeartbeat();
      this.stopNavSync();
      this.navActive = false;
      this.detach('left', true);
      this.detach('right', true);
      this.log('안경 연결 해제');
    }

    handleInbound(side, bytes) {
      const op = bytes[0];
      if (op === OP.ACK_OK || op === OP.ACK_FAIL) {
        const arm = this.arms[side];
        if (arm && arm.ackWaiter) {
          arm.ackWaiter(op === OP.ACK_OK);
          arm.ackWaiter = null;
        }
        if (op === OP.ACK_FAIL) this.log('안경 응답: 실패(0xCA)', 'warn');
        return;
      }
      if (op === OP.BATTERY) {
        // 2C <sub> ... <pct> 형태. 안전하게 0~100 범위의 값을 하나 찾아 사용.
        for (let i = 2; i < bytes.length; i++) {
          if (bytes[i] <= 100 && bytes[i] > 0) { this.battery[side] = bytes[i]; break; }
        }
        this.onChange(this.status());
        return;
      }
      if (op === 0xf5) {
        const sub = bytes[1];
        if (sub === 0x01) this.log('안경 터치: 한 번 탭');
        else if (sub === 0x00) this.log('안경 터치: 두 번 탭');
        return;
      }
      // 그 밖의 패킷은 조용히 무시
    }

    /* low level */
    writeRaw(side, packet) {
      const arm = this.arms[side];
      if (!arm || !arm.connected || !arm.device.gatt || !arm.device.gatt.connected) {
        return Promise.reject(new Error(side + ' 연결 없음'));
      }
      const run = this.txQueues[side].then(() => arm.tx.writeValueWithoutResponse(packet));
      this.txQueues[side] = run.catch(function () {});
      return run;
    }

    waitAck(side, timeoutMs) {
      const arm = this.arms[side];
      if (!arm) return Promise.resolve(true);
      return new Promise((resolve) => {
        let done = false;
        const t = setTimeout(() => { if (!done) { done = true; arm.ackWaiter = null; resolve(false); } }, timeoutMs || 180);
        arm.ackWaiter = () => { if (!done) { done = true; clearTimeout(t); resolve(true); } };
      });
    }

    async sendBoth(packet, waitLeftAck) {
      if (this.arms.left) {
        const ack = waitLeftAck ? this.waitAck('left', 200) : null;
        await this.writeRaw('left', packet).catch(() => {});
        if (ack) await ack;
      }
      if (this.arms.right) {
        await this.writeRaw('right', packet).catch(() => {});
      }
    }

    /* heartbeat: G1은 약 32초 무응답 시 끊김 → 8초 주기 */
    ensureHeartbeat() {
      if (this.hbTimer) return;
      const tick = () => {
        if (!this.arms.left && !this.arms.right) { this.stopHeartbeat(); return; }
        const pkt = heartbeatPacket(this.hbSeq++);
        this.sendBoth(pkt).catch(function () {});
      };
      tick();
      this.hbTimer = setInterval(tick, 8000);
    }
    stopHeartbeat() {
      if (this.hbTimer) { clearInterval(this.hbTimer); this.hbTimer = null; }
    }

    /* text card */
    async sendText(text, opts) {
      opts = opts || {};
      const mode = opts.mode || 'static';
      const page = opts.page || 1;
      const total = opts.totalPages || 1;
      this.textSeq = (this.textSeq + 1) & 0xff;
      const packets = textPackets(text, this.textSeq, mode, page, total);
      for (const p of packets) {
        await this.sendBoth(p, true);
        await new Promise((r) => setTimeout(r, opts.delayMs || 6));
      }
      this.log('텍스트 카드 전송 (' + packets.length + '패킷)');
    }

    async clearScreen() {
      await this.sendBoth(clearPacket());
    }

    /* navigation */
    async startNav(info) {
      this.stopNavSync();
      this.navActive = true;
      await this.sendBoth(clearPacket());
      await this.sendBoth(navInit(this.nextNavSeq()));
      await this.sendBoth(navSync(this.nextNavSeq()));
      await this.sendBoth(navTrip(this.nextNavSeq(), info));
      await this.sendBoth(navSync(this.nextNavSeq()));
      this.startNavSync();
      this.log('안경 내비게이션 세션 시작');
    }

    async updateNav(info) {
      if (!this.navActive) return this.startNav(info);
      await this.sendBoth(navTrip(this.nextNavSeq(), info));
      await this.sendBoth(navSync(this.nextNavSeq()));
    }

    async navArrive(prompt) {
      if (!this.navActive) return;
      await this.sendBoth(navArrived(this.nextNavSeq(), prompt || '목적지 도착'));
      this.stopNavSync();
      this.navActive = false;
      this.log('목적지 도착 카드 전송');
    }

    async stopNav() {
      if (!this.navActive) { await this.clearScreen(); return; }
      await this.sendBoth(navExit(this.nextNavSeq()));
      await this.sendBoth(clearPacket());
      this.stopNavSync();
      this.navActive = false;
      this.log('안경 내비게이션 종료');
    }

    nextNavSeq() { const s = this.navSeq & 0xff; this.navSeq = (this.navSeq + 1) & 0xff; return s; }
    startNavSync() {
      this.stopNavSync();
      this.navSyncTimer = setInterval(() => {
        if (!this.navActive) return;
        const side = (this.arms.right && this.arms.right.connected) ? 'right' : 'left';
        if (this.arms[side]) this.writeRaw(side, navSync(this.nextNavSeq())).catch(function () {});
      }, 5000);
    }
    stopNavSync() {
      if (this.navSyncTimer) { clearInterval(this.navSyncTimer); this.navSyncTimer = null; }
    }
  }

  global.G1 = { G1Client, detectSide, isG1, DIR, NUS_SERVICE };
})(window);
