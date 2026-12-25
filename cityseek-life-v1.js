/* City Seek city life v1. PURPLE EDIT: loads after art, world and engine.
   Adds movement to the city: TVs with moving pictures, big plaza screens,
   sidewalk walkers with jobs, park joggers, lawn mowers, street workers,
   jugglers, an ambulance that drives by now and then, and an airplane shadow.
   Nothing here is tappable and nothing is drawn over a hidden item. */
'use strict';
(function () {
  var LIFE_L = 2.95, ON_TOP_L = 4.6;

  /* ---------- sound: siren and jet rumble, follows the Sound effects toggle ---------- */
  var soundOn = true, ac = null;
  var origSet = window.CitySeek && window.CitySeek.setSound;
  if (window.CitySeek) window.CitySeek.setSound = function (v) { soundOn = !!v; if (origSet) origSet(v); };
  var tapped = false;
  window.addEventListener('pointerdown', function () { tapped = true; }, true);
  function audio() {
    if (!soundOn || !tapped) return null;
    try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac.state === 'running' ? ac : null; } catch (e) { return null; }
  }
  function siren() {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = 'triangle'; o.connect(g); g.connect(a.destination);
    for (var i = 0; i < 4; i++) { o.frequency.setValueAtTime(700, t + i * 0.7); o.frequency.linearRampToValueAtTime(1150, t + i * 0.7 + 0.35); o.frequency.linearRampToValueAtTime(700, t + i * 0.7 + 0.7); }
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.2); g.gain.setValueAtTime(0.05, t + 2.4); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.8);
    o.start(t); o.stop(t + 2.9);
  }
  function rumble() {
    var a = audio(); if (!a) return;
    var o = a.createOscillator(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(55, t); o.frequency.linearRampToValueAtTime(48, t + 4);
    f.type = 'lowpass'; f.frequency.value = 220; o.connect(f); f.connect(g); g.connect(a.destination);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.04, t + 1.5); g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
    o.start(t); o.stop(t + 4.3);
  }

  /* ---------- TVs: a moving picture on the screen and flickering light on the floor ---------- */
  var TVCOL = ['#7cc4ff', '#ffd23f', '#ff8fd1', '#90be6d', '#ffffff'];
  SP.tv = function (c, o) {
    o = o || {};
    if (o.ph == null) o.ph = Math.random() * 100;
    var t = CS_NOW / 1000 + o.ph, ch = Math.floor(t / 5) % 4, col = TVCOL[(Math.floor(t / 5) + Math.floor(o.ph)) % TVCOL.length];
    var fl = 0.6 + 0.4 * Math.abs(Math.sin(t * 7.3) * Math.sin(t * 2.1 + 1));
    c.save();
    c.globalAlpha = 0.22 * fl; c.fillStyle = col;
    c.beginPath(); c.moveTo(-12, 2); c.lineTo(12, 2); c.lineTo(24, 30); c.lineTo(-24, 30); c.closePath(); c.fill();
    c.globalAlpha = 1;
    rr(c, -13, -3, 26, 6, 1.2); fs(c, '#1b1b1b', 0.5);
    c.beginPath(); c.rect(-11.5, -1.8, 23, 3.6); c.clip();
    c.fillStyle = '#0d1b2a'; c.fillRect(-12, -2, 24, 4);
    if (ch === 0) { var bars = ['#e63946', '#ffd23f', '#2d9a5f', '#1f6fff', '#ff8fd1', '#ffffff']; for (var i = 0; i < 8; i++) { var bx = ((i * 4 + t * 9) % 32) - 14; c.fillStyle = bars[i % bars.length]; c.fillRect(bx, -2, 3.2, 4); } }
    else if (ch === 1) { var px = Math.sin(t * 2.4) * 9, py = Math.sin(t * 6.1) * 1.1; c.fillStyle = '#ffd23f'; c.fillRect(px - 1.2, py - 1.2, 2.4, 2.4); c.fillStyle = '#fff'; c.fillRect(-11, -1.6, 1, 3.2); c.fillRect(10, -1.6, 1, 3.2); }
    else if (ch === 2) { c.fillStyle = col; for (var k = 0; k < 6; k++) { var kx = ((k * 7 - t * 12) % 42 + 42) % 42 - 14; c.fillRect(kx, -0.6, 4.5, 1.2); } }
    else { for (var n = 0; n < 14; n++) { c.fillStyle = Math.random() < 0.5 ? '#ffffff' : '#555'; c.fillRect(Math.random() * 23 - 11.5, Math.random() * 3.6 - 1.8, 1.4, 1); } }
    c.restore();
  };

  /* ---------- helpers ---------- */
  function overlaps(a, b) { return a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0; }
  /* true when a rect is free of hidden items, look alikes and doors, so nothing new can cover them */
  function clearOfFinds(w, r) {
    var C = w.CELL, cx0 = Math.max(0, Math.floor(r.x0 / C)), cx1 = Math.min(w.GW - 1, Math.floor(r.x1 / C)), cy0 = Math.max(0, Math.floor(r.y0 / C)), cy1 = Math.min(w.GH - 1, Math.floor(r.y1 / C));
    for (var cy = cy0; cy <= cy1; cy++) for (var cx = cx0; cx <= cx1; cx++) {
      var cell = w.grid[cy * w.GW + cx];
      for (var i = 0; i < cell.length; i++) { var it = w.items[cell[i]]; if ((it.tgt || it.decoy || it.k === 'door' || it.k === 'tree') && overlaps(it, r)) return false; }
    }
    var all = w.all || w.targets || [];
    for (var j = 0; j < all.length; j++) { var t = all[j]; if (!t.tower && t.x > r.x0 - 20 && t.x < r.x1 + 20 && t.y > r.y0 - 20 && t.y < r.y1 + 20) return false; }
    return true;
  }
  function walkAng(dx, dy) { return Math.atan2(dx, -dy); }
  var SAFE_CAP = ['#e63946', '#1b1b1b', '#ffffff', '#2d9a5f', '#f4a261'];
  function dressFor(h, role) {
    var o = { shirt: h.pick(PAL.shirt), hair: h.pick(PAL.hair), skin: h.pick(PAL.skin) };
    if (role === 'jog') { o.shirt = h.pick(['#ff8fd1', '#90be6d', '#f4a261', '#e63946']); if (h.chance(0.5)) o.bun = true; }
    else if (role === 'delivery') { o.shirt = '#8a5a2b'; o.cap = '#8a5a2b'; }
    else if (role === 'mail') { o.shirt = '#cfd8e3'; o.cap = '#e9e2d0'; }
    else if (role === 'work') { o.hard = true; o.vest = true; o.shirt = '#ff8c1a'; }
    else if (role === 'chef') { o.shirt = '#ffffff'; o.cap = '#ffffff'; }
    else if (h.chance(0.2)) o.cap = h.pick(SAFE_CAP);
    else if (h.chance(0.15)) o.bun = true;
    if (o.shirt === '#ffffff' && role === 'walk' && o.cap === '#ffffff') o.cap = null;
    return o;
  }

  /* props that ride along with a walker, drawn in the walker's own turned frame */
  function prop(c, role, t, m) {
    if (role === 'biz') { rr(c, 6.5, -2, 4, 6, 0.8); fs(c, '#4a3426', 0.6); }
    else if (role === 'delivery') { rr(c, -5, -9, 10, 7, 0.8); fs(c, '#c9925a', 0.7); line(c, -5, -5.5, 5, -5.5, 0.5, 'rgba(0,0,0,.35)'); }
    else if (role === 'mail') { rr(c, 5.5, -1, 5, 7, 1.2); fs(c, '#1f6fff', 0.6); }
    else if (role === 'phone') { rr(c, -2, -8, 4, 3, 0.6); fs(c, '#7cc4ff', 0.5); c.globalAlpha = 0.35 + 0.25 * Math.sin(t * 5); circ(c, 0, -7, 4); fs(c, '#bfe3ff'); c.globalAlpha = 1; }
    else if (role === 'dogwalk') {
      var dx = Math.sin(t * 3 + m.ph) * 4, dy = 18 + Math.sin(t * 5) * 1.5;
      line(c, 6, 0, dx, -dy + 4, 0.5, '#e63946');
      c.save(); c.translate(dx, -dy); c.rotate(Math.sin(t * 3 + m.ph) * 0.3); SP.dog(c, { col: m.dog, collar: '#e63946' }); c.restore();
    }
  }

  /* ---------- the build step: runs once at the end of each new city ---------- */
  function augment(w, seed) {
    if (!w.streets) return;
    var h = rng((seed ^ 0x51f3a9) >>> 0), rnd = h.rnd, ri = h.ri, pick = h.pick, chance = h.chance;
    var D = (w.meta && w.meta.D) || { crowd: 1 }, S = w.streets;
    w.cur = { sh: 0, hd: 0 };

    /* walkers who loop around every block on the sidewalk */
    var ROLES = ['walk', 'walk', 'biz', 'biz', 'delivery', 'mail', 'phone', 'phone', 'dogwalk', 'jog'];
    w.blocks.forEach(function (b) {
      var inset = S.SW / 2, x0 = b[0] + inset, y0 = b[1] + inset, x1 = b[2] - inset, y1 = b[3] - inset;
      var per = 2 * (x1 - x0) + 2 * (y1 - y0), n = Math.round(ri(2, 4) * D.crowd), list = [];
      for (var i = 0; i < n; i++) {
        var role = pick(ROLES);
        list.push({ role: role, o: dressFor(h, role), dog: pick(['#2b2b2b', '#f4f4f4', '#d9b382']), sp: (role === 'jog' ? rnd(60, 80) : role === 'biz' ? rnd(36, 44) : role === 'phone' ? rnd(14, 20) : rnd(22, 32)) * (chance(0.5) ? 1 : -1), off: rnd(0, per), ph: rnd(0, 9) });
      }
      w.cur = { sh: 0.3, hd: 0 };
      w.add(b[0], b[1], b[2], b[3], LIFE_L, function (c) {
        var t = CS_NOW / 1000;
        for (var k = 0; k < list.length; k++) {
          var m = list[k], d = ((m.off + t * m.sp) % per + per) % per, px, py, dx, dy, W = x1 - x0, H = y1 - y0;
          if (d < W) { px = x0 + d; py = y0; dx = 1; dy = 0; }
          else if (d < W + H) { px = x1; py = y0 + d - W; dx = 0; dy = 1; }
          else if (d < 2 * W + H) { px = x1 - (d - W - H); py = y1; dx = -1; dy = 0; }
          else { px = x0; py = y1 - (d - 2 * W - H); dx = 0; dy = -1; }
          if (m.sp < 0) { dx = -dx; dy = -dy; }
          px += -dy * 4; py += dx * 4;
          var sway = Math.sin(t * (m.role === 'jog' ? 16 : 9) + m.ph) * (m.role === 'jog' ? 0.22 : 0.12);
          c.save(); c.translate(px, py); c.rotate(walkAng(dx, dy) + sway);
          prop(c, m.role, t, m); SP.person(c, m.o);
          c.restore();
        }
      });
      w.cur = { sh: 0, hd: 0 };
    });

    /* parks: one lawn mower each where there is open grass, and joggers on the paths */
    w.parks.forEach(function (p) {
      var g = p.PW / 2 + 12, quads = [[p.x0 + 14, p.y0 + 14, p.px - g, p.py - g], [p.px + g, p.y0 + 14, p.x1 - 14, p.py - g], [p.x0 + 14, p.py + g, p.px - g, p.y1 - 14], [p.px + g, p.py + g, p.x1 - 14, p.y1 - 14]];
      for (var a = quads.length - 1; a > 0; a--) { var b = Math.floor(h.R() * (a + 1)), tq = quads[a]; quads[a] = quads[b]; quads[b] = tq; }
      var lawn = null;
      for (var qi = 0; qi < quads.length && !lawn; qi++) {
        var q = quads[qi], r = { x0: q[0], y0: q[1], x1: Math.min(q[2], q[0] + 210), y1: Math.min(q[3], q[1] + 150) };
        if (r.x1 - r.x0 < 70 || r.y1 - r.y0 < 48) continue;
        if (p.pond && overlaps(r, { x0: p.pond.x - p.pond.rx - 8, y0: p.pond.y - p.pond.ry - 8, x1: p.pond.x + p.pond.rx + 8, y1: p.pond.y + p.pond.ry + 8 })) continue;
        var hit = false; p.blocked.forEach(function (bk) { if (overlaps(r, { x0: bk.x - bk.w / 2, y0: bk.y - bk.h / 2, x1: bk.x + bk.w / 2, y1: bk.y + bk.h / 2 })) hit = true; });
        if (!hit) lawn = r;
      }
      if (lawn) addMower(w, lawn, h);
      for (var j = 0; j < ri(1, 2); j++) addJogger(w, p, h);
    });

    /* plazas: a big screen where nothing hidden is, plus a juggler and a sweeper */
    w.plazas.forEach(function (z) {
      var sw = Math.min(130, (z.x1 - z.x0) * 0.45), sh = sw * 0.56;
      for (var tr = 0; tr < 25; tr++) {
        var cx = rnd(z.x0 + sw / 2 + 12, z.x1 - sw / 2 - 12), cy = rnd(z.y0 + sh / 2 + 12, z.y1 - sh / 2 - 12);
        var r = { x0: cx - sw / 2 - 8, y0: cy - sh / 2 - 8, x1: cx + sw / 2 + 8, y1: cy + sh / 2 + 14 };
        if (clearOfFinds(w, r)) { addScreen(w, cx, cy, sw, sh, h); break; }
      }
      addJuggler(w, rnd(z.x0 + 30, z.x1 - 30), rnd(z.y0 + 30, z.y1 - 30), h);
      addSweeper(w, z, h);
    });

    /* street workers with a jackhammer on a few building sidewalks */
    for (var wk = 0; wk < Math.max(2, Math.round(w.bldgs.length * 0.15)); wk++) {
      var bb = pick(w.bldgs), side = ri(0, 3), ins = S.SW / 2;
      var wx = side < 2 ? rnd(bb.x0 + 30, bb.x1 - 30) : (side === 2 ? bb.x0 - ins : bb.x1 + ins);
      var wy = side >= 2 ? rnd(bb.y0 + 30, bb.y1 - 30) : (side === 0 ? bb.y0 - ins : bb.y1 + ins);
      addDigger(w, wx, wy, h);
    }

    /* the overlay layer: ambulance and airplane shadow */
    var life = { seed: seed, lastAmb: -1, lastPlane: -1 };
    w.overlay = function (c, now, s, x0, y0, x1, y1, low) { overlay(w, life, c, now, s, x0, y0, x1, y1, low); };
    w.live = true;
  }

  function addMower(w, r, h) {
    var ROW = 12, rows = Math.floor((r.y1 - r.y0) / ROW), len = r.x1 - r.x0, V = 32, turn = 1.2, rowT = len / V, ph = h.rnd(0, 200);
    var total = rows * (rowT + turn) + 10, o = dressFor(h, 'walk'); o.cap = '#2d9a5f';
    function state(t) {
      var tt = (t + ph) % total, done = Math.floor(tt / (rowT + turn)), rem = tt - done * (rowT + turn);
      if (done >= rows) return { done: rows, part: 0, idle: true };
      return { done: done, part: rem < rowT ? rem / rowT : 1, turning: rem >= rowT };
    }
    w.add(r.x0, r.y0, r.x1, r.y1, 0.5, function (c) {
      var st = state(CS_NOW / 1000);
      for (var i = 0; i < st.done; i++) { c.fillStyle = i % 2 ? 'rgba(255,255,255,.16)' : 'rgba(60,120,40,.12)'; c.fillRect(r.x0, r.y0 + i * ROW, len, ROW); }
      if (!st.idle && st.part > 0) {
        var i2 = st.done, w2 = len * st.part, ltr = i2 % 2 === 0;
        c.fillStyle = i2 % 2 ? 'rgba(255,255,255,.16)' : 'rgba(60,120,40,.12)';
        c.fillRect(ltr ? r.x0 : r.x1 - w2, r.y0 + i2 * ROW, w2, ROW);
      }
    });
    w.cur = { sh: 0.3, hd: 0 };
    w.add(r.x0 - 24, r.y0 - 24, r.x1 + 24, r.y1 + 24, LIFE_L, function (c) {
      var t = CS_NOW / 1000, st = state(t);
      if (st.idle) { c.save(); c.translate(r.x0 - 10, r.y0 + 6); c.rotate(Math.PI / 2); drawMower(c, t, false); c.translate(0, 16); SP.person(c, o); c.restore(); return; }
      var i = st.done, ltr = i % 2 === 0, x = ltr ? r.x0 + len * st.part : r.x1 - len * st.part, y = r.y0 + i * ROW + ROW / 2, ang = ltr ? Math.PI / 2 : -Math.PI / 2;
      if (st.turning) { y += ROW * 0.5; ang = Math.PI; }
      c.save(); c.translate(x, y); c.rotate(ang + Math.sin(t * 9) * 0.04);
      drawMower(c, t, !st.turning);
      c.translate(0, 15); SP.person(c, o);
      c.restore();
    });
    w.cur = { sh: 0, hd: 0 };
  }
  function drawMower(c, t, on) {
    line(c, -4, 2, -3, 13, 0.8); line(c, 4, 2, 3, 13, 0.8);
    rr(c, -6.5, -6, 13, 10, 2); fs(c, '#e63946', 0.9);
    circ(c, 0, -1, 3); fs(c, '#555', 0.5);
    if (on) {
      var a = t * 30; line(c, -Math.cos(a) * 2.6, -1 - Math.sin(a) * 2.6, Math.cos(a) * 2.6, -1 + Math.sin(a) * 2.6, 0.6, '#ddd');
      c.fillStyle = '#6fb550'; for (var k = 0; k < 4; k++) { var ka = t * 13 + k * 1.7, kr = ((t * 22 + k * 3) % 9); c.fillRect(7 + kr, -3 + Math.sin(ka) * 3, 1.4, 1.4); }
    }
  }

  function addJogger(w, p, h) {
    var horiz = h.chance(0.5), a = horiz ? p.x0 + 8 : p.y0 + 8, b = horiz ? p.x1 - 8 : p.y1 - 8, L = b - a, sp = h.rnd(55, 75), ph = h.rnd(0, 99), lane = h.rnd(-5, 5);
    var o = dressFor(h, 'jog');
    w.cur = { sh: 0.3, hd: 0 };
    w.add(p.x0, p.y0, p.x1, p.y1, LIFE_L, function (c) {
      var t = CS_NOW / 1000, d = (t * sp + ph * 10) % (2 * L), back = d > L, pos = a + (back ? 2 * L - d : d);
      var x = horiz ? pos : p.px + lane, y = horiz ? p.py + lane : pos;
      var ang = horiz ? (back ? -Math.PI / 2 : Math.PI / 2) : (back ? 0 : Math.PI);
      c.save(); c.translate(x, y); c.rotate(ang + Math.sin(t * 16 + ph) * 0.22); SP.person(c, o); c.restore();
    });
    w.cur = { sh: 0, hd: 0 };
  }

  function addJuggler(w, x, y, h) {
    var o = dressFor(h, 'walk'); o.cap = '#e63946'; var balls = ['#ffd23f', '#1f6fff', '#2d9a5f'];
    var fans = []; var nf = h.ri(2, 4); for (var i = 0; i < nf; i++) { var a = i / nf * TAU + h.rnd(-0.4, 0.4), fo = dressFor(h, 'walk'); fans.push({ x: Math.cos(a) * 30, y: Math.sin(a) * 30, o: fo, ph: h.rnd(0, 6) }); }
    w.cur = { sh: 0.3, hd: 0 };
    w.add(x - 45, y - 45, x + 45, y + 45, LIFE_L, function (c) {
      var t = CS_NOW / 1000;
      fans.forEach(function (f) { c.save(); c.translate(x + f.x, y + f.y); c.rotate(walkAng(-f.x, -f.y) + Math.sin(t * 3 + f.ph) * 0.06); SP.person(c, f.o); c.restore(); });
      c.save(); c.translate(x, y); SP.person(c, o);
      for (var k = 0; k < 3; k++) { var a = t * 5 + k * TAU / 3; circ(c, Math.cos(a) * 7, -6 + Math.sin(a) * 9, 1.8); fs(c, balls[k], 0.5); }
      c.restore();
    });
    w.cur = { sh: 0, hd: 0 };
  }

  function addSweeper(w, z, h) {
    var o = dressFor(h, 'walk'); o.shirt = '#2a9d8f'; o.cap = '#1b1b1b';
    var y = h.rnd(z.y0 + 20, z.y1 - 20), a = z.x0 + 20, L = z.x1 - z.x0 - 40, ph = h.rnd(0, 99);
    w.cur = { sh: 0.3, hd: 0 };
    w.add(z.x0, y - 30, z.x1, y + 30, LIFE_L, function (c) {
      var t = CS_NOW / 1000, d = (t * 9 + ph * 5) % (2 * L), back = d > L, x = a + (back ? 2 * L - d : d), sw = Math.sin(t * 6) * 0.7;
      c.save(); c.translate(x, y); c.rotate(back ? -Math.PI / 2 : Math.PI / 2);
      c.save(); c.rotate(sw); line(c, 0, 0, 0, -14, 0.9, '#8a5a2b'); rr(c, -5, -17, 10, 3, 1); fs(c, '#e9c46a', 0.5); c.restore();
      c.globalAlpha = 0.35; c.fillStyle = '#b9ad94'; for (var k = 0; k < 4; k++) { var q = (t * 3 + k * 0.3) % 1; circ(c, Math.sin(sw * 3 + k) * 6, -15 - q * 6, 1 + q * 2); c.fill(); }
      c.globalAlpha = 1; SP.person(c, o); c.restore();
    });
    w.cur = { sh: 0, hd: 0 };
  }

  function addDigger(w, x, y, h) {
    var o = dressFor(h, 'work'), o2 = dressFor(h, 'work'), ph = h.rnd(0, 9);
    w.cur = { sh: 0.3, hd: 0 };
    w.add(x - 30, y - 30, x + 30, y + 30, LIFE_L, function (c) {
      var t = CS_NOW / 1000, on = Math.sin(t * 0.9 + ph) > -0.3, j = on ? (Math.random() - 0.5) * 1.6 : 0;
      c.save(); c.translate(x, y);
      rr(c, -10, -6, 20, 12, 2); fs(c, '#6b6358', 0.6);
      if (on) { c.globalAlpha = 0.4; c.fillStyle = '#c9bfae'; for (var k = 0; k < 5; k++) { var q = (t * 2.5 + k * 0.2) % 1; circ(c, Math.cos(k * 1.3) * q * 12, Math.sin(k * 1.3) * q * 10, 1.5 + q * 3); c.fill(); } c.globalAlpha = 1; }
      c.save(); c.translate(j, 9 + j); rr(c, -1.5, -8, 3, 8, 0.8); fs(c, '#333', 0.4); SP.person(c, o); c.restore();
      c.save(); c.translate(17, -4); c.rotate(-Math.PI / 2 + Math.sin(t * 0.7 + ph) * 0.5); SP.person(c, o2); c.restore();
      c.restore();
    });
    w.cur = { sh: 0, hd: 0 };
  }

  /* ---------- big plaza screens: channels with silly headlines, pong, a flying bird ---------- */
  var NEWS = ['PIGEON CLAIMS PARK BENCH, CITY SHRUGS', 'LOCAL DOG WINS STARING CONTEST', 'TRAFFIC CONE PROMOTED TO SUPERVISOR', 'BREAKING: SOMEONE FOUND THE BLUEBIRD', 'LAWN MOWED, GRASS VERY UPSET', 'AMBULANCE LATE TO OWN PARADE', 'MAN MISTAKES TV FOR WINDOW AGAIN', 'DUCK POND REPORTS RECORD QUACKS'];
  function addScreen(w, cx, cy, sw, sh, h) {
    var ph = h.rnd(0, 60), news = NEWS.slice(); for (var i = news.length - 1; i > 0; i--) { var j = Math.floor(h.R() * (i + 1)), tt = news[i]; news[i] = news[j]; news[j] = tt; }
    w.add(cx - sw / 2 - 6, cy - sh / 2 - 6, cx + sw / 2 + 6, cy + sh / 2 + 16, ON_TOP_L, function (c) {
      var t = CS_NOW / 1000 + ph, ch = Math.floor(t / 7) % 4, x0 = cx - sw / 2, y0 = cy - sh / 2;
      c.fillStyle = 'rgba(26,26,46,.18)'; c.fillRect(x0 + 6, y0 + 8, sw, sh);
      line(c, cx - sw * 0.3, cy + sh / 2, cx - sw * 0.3, cy + sh / 2 + 12, 3); line(c, cx + sw * 0.3, cy + sh / 2, cx + sw * 0.3, cy + sh / 2 + 12, 3);
      rr(c, x0 - 4, y0 - 4, sw + 8, sh + 8, 4); fs(c, '#2b2d42', 2);
      c.save(); c.beginPath(); c.rect(x0, y0, sw, sh); c.clip();
      if (ch === 0) {
        c.fillStyle = '#1f6fff'; c.fillRect(x0, y0, sw, sh);
        c.fillStyle = '#dce8ff'; for (var b = 0; b < 9; b++) { var bh = sh * (0.2 + 0.5 * Math.abs(Math.sin(b * 2.3 + 1))); c.fillRect(x0 + b * sw / 9 + 1, y0 + sh - bh, sw / 9 - 2, bh); }
        c.fillStyle = '#ffd23f'; c.font = '900 ' + (sh * 0.24) + 'px Trebuchet MS, sans-serif'; c.textBaseline = 'middle';
        var msg = 'CITY SEEK  *  KEEP LOOKING  *  ', mw = c.measureText(msg).width, mx = x0 - ((t * 40) % mw);
        c.fillText(msg, mx, y0 + sh * 0.3); c.fillText(msg, mx + mw, y0 + sh * 0.3);
      } else if (ch === 1) {
        c.fillStyle = '#0d1b2a'; c.fillRect(x0, y0, sw, sh);
        var bx = x0 + sw / 2 + Math.sin(t * 1.7) * sw * 0.42, by = y0 + sh / 2 + Math.sin(t * 2.9) * sh * 0.38;
        c.fillStyle = '#fff'; c.fillRect(x0 + 5, by - sh * 0.14, 3, sh * 0.28); c.fillRect(x0 + sw - 8, y0 + sh / 2 + Math.sin(t * 2.9 - 0.4) * sh * 0.36 - sh * 0.14, 3, sh * 0.28);
        c.fillRect(bx - 2.5, by - 2.5, 5, 5);
        c.globalAlpha = 0.4; for (var d = 4; d < sh; d += 10) c.fillRect(x0 + sw / 2 - 1, y0 + d, 2, 5); c.globalAlpha = 1;
      } else if (ch === 2) {
        c.fillStyle = '#fbf8f1'; c.fillRect(x0, y0, sw, sh);
        c.fillStyle = '#e63946'; c.fillRect(x0, y0, sw * 0.34, sh * 0.26);
        c.fillStyle = '#fff'; c.font = '900 ' + (sh * 0.16) + 'px Trebuchet MS, sans-serif'; c.textBaseline = 'middle'; c.fillText('NEWS', x0 + 6, y0 + sh * 0.13);
        var hl = news[Math.floor(t / 7) % news.length];
        c.fillStyle = INK; c.font = '900 ' + (sh * 0.15) + 'px Trebuchet MS, sans-serif';
        var hw = c.measureText(hl).width + 40, hx = x0 + sw - ((t * 30) % (hw + sw));
        c.fillText(hl, hx, y0 + sh * 0.6);
        c.fillStyle = '#1f6fff'; c.fillRect(x0, y0 + sh * 0.82, sw, sh * 0.18);
      } else {
        c.fillStyle = '#bfe3ff'; c.fillRect(x0, y0, sw, sh);
        c.fillStyle = '#a8d88f'; c.fillRect(x0, y0 + sh * 0.72, sw, sh * 0.28);
        var fx = x0 + ((t * 35) % (sw + 40)) - 20, fy = y0 + sh * 0.4 + Math.sin(t * 3) * sh * 0.12;
        c.save(); c.translate(fx, fy); c.rotate(Math.PI / 2); c.scale(2, 2); SP.bird(c, { col: '#1f6fff', belly: '#ffd23f', flap: (Math.sin(t * 14) + 1) / 2 }); c.restore();
      }
      c.restore();
      c.globalAlpha = 0.08; c.fillStyle = '#fff'; c.fillRect(x0, y0, sw, sh * 0.35); c.globalAlpha = 1;
    });
  }

  /* ---------- overlay: ambulance driving through, airplane shadow passing over ---------- */
  function hashR(n) { var r = mulberry(n >>> 0); r(); return r; }
  function overlay(w, life, c, now, s, x0, y0, x1, y1, low) {
    var ts = now / 1000, S = w.streets;
    /* ambulance: one trip every 30 seconds, down the middle of a random street */
    var AC = 30, ak = Math.floor(ts / AC), at = ts - ak * AC, r = hashR(life.seed * 31 + ak * 977), vert = r() < 0.5;
    var lines = vert ? S.VX : S.HY, sp = 320, len = vert ? w.H : w.W, dur = (len + 200) / sp;
    if (at < dur) {
      var p = lines[Math.floor(r() * lines.length)] + S.ST / 2, fwd = r() < 0.5, d = -100 + at * sp, along = fwd ? d : len - d;
      var ax = vert ? p : along, ay = vert ? along : p, ang = vert ? (fwd ? Math.PI : 0) : (fwd ? Math.PI / 2 : -Math.PI / 2);
      if (ax > x0 - 80 && ax < x1 + 80 && ay > y0 - 80 && ay < y1 + 80) {
        if (life.lastAmb !== ak) { life.lastAmb = ak; siren(); }
        var flash = Math.floor(ts * 6) % 2;
        c.save(); c.translate(ax, ay); c.rotate(ang);
        var k = low ? Math.max(1, 3 / (s * 20)) : 1; c.scale(k, k);
        c.globalAlpha = 0.28; circ(c, -6, -10, 34); c.fillStyle = flash ? '#e63946' : '#1f6fff'; c.fill(); c.globalAlpha = 1;
        drawAmbulance(c, flash);
        c.restore();
      }
    }
    /* airplane shadow: one pass every 45 seconds, corner to corner */
    var PC = 45, pk = Math.floor((ts + 20) / PC), pt = ts + 20 - pk * PC, pr = hashR(life.seed * 17 + pk * 4441);
    var sx = pr() * w.W * 0.6, sy = -300, ex = w.W * 0.4 + pr() * w.W * 0.6, ey = w.H + 300;
    if (pr() < 0.5) { sx = -300; sy = pr() * w.H; ex = w.W + 300; ey = pr() * w.H; }
    if (pr() < 0.5) { var tx = sx; sx = ex; ex = tx; var ty = sy; sy = ey; ey = ty; }
    var plen = Math.hypot(ex - sx, ey - sy), pdur = plen / 380;
    if (pt < pdur) {
      var f = pt / pdur, qx = sx + (ex - sx) * f, qy = sy + (ey - sy) * f;
      if (qx > x0 - 200 && qx < x1 + 200 && qy > y0 - 200 && qy < y1 + 200) {
        if (life.lastPlane !== pk) { life.lastPlane = pk; rumble(); }
        c.save(); c.translate(qx, qy); c.rotate(Math.atan2(ex - sx, -(ey - sy)));
        c.fillStyle = 'rgba(26,26,46,.17)'; drawPlaneShadow(c); c.restore();
      }
    }
  }
  function drawAmbulance(c, flash) {
    rr(c, -12, -24, 24, 48, 4); fs(c, '#ffffff', 1.4);
    rr(c, -9.5, -20, 19, 7, 2); fs(c, '#bfe3ff', 0.8);
    c.fillStyle = '#e63946'; c.fillRect(-12, 2, 24, 4);
    c.fillRect(-1.6, -8, 3.2, 10); c.fillRect(-5, -4.6, 10, 3.2);
    rr(c, -9, -12.5, 18, 3.4, 1); fs(c, '#2b2d42', 0.4);
    c.fillStyle = flash ? '#e63946' : '#ffb3b8'; c.fillRect(-8.5, -12, 8, 2.4);
    c.fillStyle = flash ? '#a8c8ff' : '#1f6fff'; c.fillRect(0.5, -12, 8, 2.4);
    c.fillStyle = '#fff7b0'; c.fillRect(-10, -24.5, 4, 2); c.fillRect(6, -24.5, 4, 2);
  }
  function drawPlaneShadow(c) {
    c.beginPath(); c.ellipse(0, 0, 16, 120, 0, 0, TAU); c.fill();
    c.beginPath(); c.moveTo(-8, -20); c.lineTo(-130, 25); c.lineTo(-130, 40); c.lineTo(-8, 18); c.lineTo(8, 18); c.lineTo(130, 40); c.lineTo(130, 25); c.lineTo(8, -20); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(-5, 85); c.lineTo(-48, 108); c.lineTo(-48, 118); c.lineTo(0, 108); c.lineTo(48, 118); c.lineTo(48, 108); c.lineTo(5, 85); c.closePath(); c.fill();
    c.beginPath(); c.ellipse(-62, 8, 7, 20, 0, 0, TAU); c.fill(); c.beginPath(); c.ellipse(62, 8, 7, 20, 0, 0, TAU); c.fill();
  }

  window.CitySeekLife = { augment: augment, version: 'v1' };
})();
