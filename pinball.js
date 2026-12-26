/* Pinball Rush — بازی معمولی بازیخانه (پورت‌شده از pinball-rush.html) */
(function () {
  "use strict";

  /* ---------------- app integration ---------------- */
  var GAME_ID = "pinball";
  function isActive() { return !!(window.App && App.current === GAME_ID); }
  function modalOpen() {
    var ids = ["setupModal", "settingsModal", "resultOverlay", "tutorialModal"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && !el.classList.contains("hidden")) return true;
    }
    return false;
  }
  function isTyping(e) {
    var t = e && e.target;
    if (!t || !t.tagName) return false;
    var tag = t.tagName.toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || t.isContentEditable;
  }
  function levelNow() {
    var lv = window.AppSettings && AppSettings.pinball ? Number(AppSettings.pinball.level) : 2;
    return lv === 1 || lv === 2 || lv === 3 ? lv : 2;
  }

  /* ---------------- helpers ---------------- */
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function isEn() { return !!(window.I18N && I18N.lang === "en"); }
  function fa(n) { return isEn() ? String(n) : String(n).replace(/\d/g, function (d) { return FA[+d]; }); }
  function fmt(n) {
    var s = String(Math.round(n));
    var sep = isEn() ? "," : "٬";
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var p = s.length - i;
      out += s[i];
      if (p > 1 && (p - 1) % 3 === 0) out += sep;
    }
    return fa(out);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, String(val));
    } catch (e) {}
    return null;
  }

  /* ---------------- audio ---------------- */
  var SFX = (function () {
    var ac = null, master = null, last = {};
    var muted = store("pinballRush.muted") === "1";
    function audio() {
      if (muted) return null;
      if (window.AppPrefs && AppPrefs.sound === false) return null;
      if (!ac) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ac = new AC(); } catch (e) { return null; }
        master = ac.createGain();
        master.gain.value = 0.5;
        master.connect(ac.destination);
      }
      if (ac.state === "suspended") { try { ac.resume(); } catch (e) {} }
      return ac;
    }
    function tone(f0, f1, dur, type, vol, delay) {
      var a = audio();
      if (!a) return;
      var t0 = a.currentTime + (delay || 0);
      var o = a.createOscillator(), g = a.createGain();
      o.type = type || "sine";
      o.frequency.setValueAtTime(Math.max(20, f0), t0);
      if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0003, vol), t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g); g.connect(master);
      o.start(t0); o.stop(t0 + dur + 0.04);
    }
    function gate(name, ms) {
      var now = performance.now();
      if (last[name] && now - last[name] < ms) return false;
      last[name] = now;
      return true;
    }
    return {
      isMuted: function () { return muted; },
      unlock: function () { audio(); },
      toggle: function () {
        muted = !muted;
        store("pinballRush.muted", muted ? "1" : "0");
        if (!muted) { audio(); tone(520, 780, 0.1, "triangle", 0.14); }
        return muted;
      },
      wall: function () { if (gate("wall", 60)) tone(230, 150, 0.05, "triangle", 0.1); },
      flipper: function () { if (gate("flip", 70)) tone(175, 95, 0.06, "square", 0.15); },
      bumper: function () { if (gate("bump", 45)) { tone(600, 880, 0.09, "square", 0.15); tone(1200, 1500, 0.05, "triangle", 0.07, 0.02); } },
      sling: function () { if (gate("sling", 60)) tone(420, 720, 0.07, "sawtooth", 0.1); },
      target: function () { if (gate("tgt", 50)) tone(880, 1180, 0.08, "triangle", 0.13); },
      mult: function () { tone(660, 1320, 0.2, "square", 0.13); },
      launch: function () { tone(160, 760, 0.24, "sawtooth", 0.14); },
      drain: function () { tone(340, 60, 0.5, "sawtooth", 0.16); },
      over: function () { tone(440, 440, 0.16, "square", 0.13, 0); tone(330, 330, 0.16, "square", 0.13, 0.16); tone(220, 110, 0.5, "sawtooth", 0.15, 0.32); },
      start: function () { tone(420, 880, 0.18, "triangle", 0.15); tone(880, 1320, 0.16, "triangle", 0.1, 0.12); }
    };
  })();

  /* ---------------- canvas ---------------- */
  var canvas = document.getElementById("pinballBoard");
  var ctx = canvas.getContext("2d");
  var W = 480, H = 840, DPR = 1;
  function fitCanvas() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  fitCanvas();
  window.addEventListener("resize", function () { fitStage(); });
  /* اندازهٔ تخته در صفحهٔ بازی: همیشه داخل ارتفاع قابل‌مشاهدهٔ صفحه جا شود */
  var elStage = document.querySelector("#game-pinball .pr-stage");
  var elPinballApp = document.querySelector("#game-pinball .pr-app");
  var elPinballScreen = document.getElementById("game-pinball");
  var STAGE_MIN_W = 140;
  function layoutTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }
  function fitStage() {
    fitCanvas();
    if (!elStage || !elPinballApp) return;
    if (!isActive()) { elStage.style.width = ""; return; }
    function measure() {
      var appTop = elPinballApp.getBoundingClientRect().top;
      var stageTop = elStage.getBoundingClientRect().top;
      var topInApp = Math.max(0, stageTop - appTop);
      var extras = Math.max(0, elPinballApp.offsetHeight - topInApp - elStage.offsetHeight);
      var maxW = elPinballApp.clientWidth || elStage.parentNode.clientWidth || 0;
      return { topInApp: topInApp, extras: extras, maxW: maxW, appDocTop: layoutTop(elPinballApp) };
    }
    elStage.style.width = "";
    var m = measure();
    if (!(m.maxW > 0)) return;
    function widthFor(mm) {
      var avail = window.innerHeight - mm.appDocTop - 8 - mm.topInApp - mm.extras;
      if (!(avail > 0)) return Math.min(STAGE_MIN_W, mm.maxW);
      var w = Math.min(mm.maxW, avail * (W / H), 480);
      return Math.max(Math.min(STAGE_MIN_W, mm.maxW), w);
    }
    var w = Math.floor(widthFor(m));
    elStage.style.width = w + "px";
    /* اگر با باریک‌تر شدن، متن راهنما به خط بعد رفت، یک بار دیگر جبران کن */
    var m2 = measure();
    if (m2.extras > m.extras + 1 || m2.topInApp > m.topInApp + 1) {
      w = Math.floor(widthFor(m2));
      elStage.style.width = w + "px";
    }
  }
  if (typeof ResizeObserver !== "undefined") {
    try {
      var pinballRO = new ResizeObserver(function () { if (isActive()) fitStage(); });
      var headEl = document.querySelector("#game-pinball .game-head");
      var hudEl = document.querySelector("#game-pinball .pr-hud");
      if (headEl) pinballRO.observe(headEl);
      if (hudEl) pinballRO.observe(hudEl);
    } catch (err) { /* noop */ }
  }
  if (elPinballScreen) {
    elPinballScreen.addEventListener("animationend", function (e) {
      if (e.target === elPinballScreen && isActive()) fitStage();
    });
  }

  /* ---------------- world ---------------- */
  var GRAVITY = 1480;
  var MAXSPEED = 1720;
  function gravityNow() {
    if (state.level === 1) return 1330;
    if (state.level === 3) return 1640;
    return GRAVITY;
  }
  var BALL_R = 11;

  var ball = { x: 240, y: 690, vx: 0, vy: 0, r: BALL_R, alive: false, trail: [] };

  var walls = [];
  function wall(ax, ay, bx, by, kind, e) {
    walls.push({ ax: ax, ay: ay, bx: bx, by: by, kind: kind || "wall", e: e == null ? 0.74 : e });
  }

  var bumpers = [
    { x: 148, y: 252, r: 27, flash: 0, cool: 0, hue: 190 },
    { x: 332, y: 252, r: 27, flash: 0, cool: 0, hue: 280 },
    { x: 240, y: 368, r: 30, flash: 0, cool: 0, hue: 320 }
  ];
  var bars = [
    { x: 64, y: 466, w: 126, h: 16 },
    { x: 290, y: 466, w: 126, h: 16 }
  ];
  var targets = [
    { x: 76, y: 494, w: 102, h: 12, down: false, flash: 0 },
    { x: 302, y: 494, w: 102, h: 12, down: false, flash: 0 }
  ];
  var slings = [
    { ax: 100, ay: 618, bx: 172, by: 700, flash: 0, side: 1 },
    { ax: 380, ay: 618, bx: 308, by: 700, flash: 0, side: -1 }
  ];
  var flippers = [
    { px: 150, py: 760, len: 76, r: 10, rest: 0.52, up: -0.52, angle: 0.52, omega: 0, active: false, side: -1 },
    { px: 330, py: 760, len: 76, r: 10, rest: Math.PI - 0.52, up: Math.PI + 0.52, angle: Math.PI - 0.52, omega: 0, active: false, side: 1 }
  ];

  var state = {
    mode: "menu", score: 0, best: parseInt(store("pinballRush.best") || "0", 10) || 0,
    balls: 3, mult: 1, bumpCharge: 0, shake: 0, resetTimer: 0, readyTimer: 0,
    stuck: 0, newRecord: false, prevMode: "play", bestAtStart: 0, startedAt: 0, level: 2
  };
  var particles = [];
  var popups = [];

  /* ---------------- geometry ---------------- */
  function buildWalls() {
    walls.length = 0;
    wall(22, 22, 458, 22);
    wall(22, 22, 22, 560);
    wall(458, 22, 458, 560);
    wall(22, 560, 128, 746, "funnel");
    wall(458, 560, 352, 746, "funnel");
    wall(128, 746, 128, 824, "guide");
    wall(352, 746, 352, 824, "guide");
    wall(150, 760, 150, 790, "guide");
    wall(330, 760, 330, 790, "guide");
  }
  buildWalls();

  /* ---------------- hud ---------------- */
  var elScore = document.getElementById("pinballScore");
  var elBest = document.getElementById("pinballBest");
  var elBalls = document.getElementById("pinballBalls");
  var elMult = document.getElementById("pinballMult");
  var elPips = document.getElementById("pinballPips");
  var elHint = document.getElementById("pinballHint");
  var elOverlay = document.getElementById("pinballOverlay");
  var elPause = document.getElementById("pinballPause");
  var elRestart = document.getElementById("pinballRestart");
  var elSound = document.getElementById("pinballSound");

  function updateHud() {
    elScore.textContent = fmt(state.score);
    elBest.textContent = fmt(state.best);
    var s = "";
    for (var i = 0; i < 3; i++) s += i < state.balls ? "●" : "○";
    elBalls.textContent = s;
    elMult.textContent = "×" + fa(state.mult);
    var pips = "";
    for (var i = 0; i < 4; i++) pips += i < state.bumpCharge ? "<i class='on'></i>" : "<i></i>";
    elPips.innerHTML = pips;
  }
  function saveBest() {
    if (state.score > state.best) {
      state.best = state.score;
      store("pinballRush.best", state.best);
    }
  }
  /* ---------------- effects ---------------- */
  function burst(x, y, n, hue, power) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = rnd(40, power || 220);
      particles.push({
        x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: rnd(0.3, 0.72), max: 0.72, hue: hue + rnd(-14, 14), size: rnd(1.5, 3.3)
      });
    }
    if (particles.length > 240) particles.splice(0, particles.length - 240);
  }
  function popup(x, y, text, color) {
    popups.push({ x: x, y: y, text: text, color: color || "#8ef2ff", life: 0.95, max: 0.95 });
    if (popups.length > 12) popups.shift();
  }
  function addScore(base, x, y, color) {
    var pts = base * state.mult;
    state.score += pts;
    saveBest();
    updateHud();
    popup(x, y, "+" + fa(pts), color);
    return pts;
  }
  function updateParticles(dt) {
    for (var i = particles.length - 1; i >= 0; i--) {
      var p = particles[i];
      p.life -= dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      p.vy += 420 * dt;
      p.vx *= 0.985;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
  }
  function updatePopups(dt) {
    for (var i = popups.length - 1; i >= 0; i--) {
      var p = popups[i];
      p.life -= dt;
      p.y -= 42 * dt;
      if (p.life <= 0) popups.splice(i, 1);
    }
  }

  /* ---------------- collisions ---------------- */
  function hitSegment(ax, ay, bx, by, rad, e) {
    var abx = bx - ax, aby = by - ay;
    var l2 = abx * abx + aby * aby || 1;
    var t = ((ball.x - ax) * abx + (ball.y - ay) * aby) / l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var cx = ax + abx * t, cy = ay + aby * t;
    var dx = ball.x - cx, dy = ball.y - cy;
    var d = Math.hypot(dx, dy);
    var min = ball.r + rad;
    if (d >= min) return null;
    if (d < 0.001) { dx = 0; dy = -1; d = 0.001; }
    var nx = dx / d, ny = dy / d;
    ball.x = cx + nx * min;
    ball.y = cy + ny * min;
    var vn = ball.vx * nx + ball.vy * ny;
    var imp = 0;
    if (vn < 0) {
      ball.vx -= (1 + e) * vn * nx;
      ball.vy -= (1 + e) * vn * ny;
      imp = -vn;
    }
    return { imp: imp, nx: nx, ny: ny, cx: cx, cy: cy };
  }
  function hitRect(r, e, rad) {
    var x = r.x, y = r.y, w = r.w, h = r.h, best = null, k;
    k = hitSegment(x, y, x + w, y, rad, e); if (k && (!best || k.imp > best.imp)) best = k;
    k = hitSegment(x + w, y, x + w, y + h, rad, e); if (k && (!best || k.imp > best.imp)) best = k;
    k = hitSegment(x + w, y + h, x, y + h, rad, e); if (k && (!best || k.imp > best.imp)) best = k;
    k = hitSegment(x, y + h, x, y, rad, e); if (k && (!best || k.imp > best.imp)) best = k;
    return best;
  }

  function collideWalls() {
    for (var i = 0; i < walls.length; i++) {
      var w = walls[i];
      var r = hitSegment(w.ax, w.ay, w.bx, w.by, 0, w.e);
      if (r && r.imp > 130) SFX.wall();
    }
  }
  function collideSlings() {
    for (var i = 0; i < slings.length; i++) {
      var s = slings[i];
      var r = hitSegment(s.ax, s.ay, s.bx, s.by, 5, 0.95);
      if (r) {
        ball.vx += r.nx * 235;
        ball.vy += r.ny * 235;
        if (r.imp > 40) {
          s.flash = 1;
          addScore(50, (s.ax + s.bx) / 2, (s.ay + s.by) / 2 - 10, "#ff9ee0");
          burst((s.ax + s.bx) / 2, (s.ay + s.by) / 2, 7, 320, 170);
          SFX.sling();
        }
      }
    }
  }
  function collideBumpers(dt) {
    for (var i = 0; i < bumpers.length; i++) {
      var b = bumpers[i];
      if (b.cool > 0) b.cool -= dt;
      var dx = ball.x - b.x, dy = ball.y - b.y;
      var d = Math.hypot(dx, dy) || 0.001;
      var min = b.r + ball.r;
      if (d >= min) continue;
      var nx = dx / d, ny = dy / d;
      ball.x = b.x + nx * min;
      ball.y = b.y + ny * min;
      var vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 1.55 * vn * nx;
        ball.vy -= 1.55 * vn * ny;
      }
      ball.vx += nx * 330;
      ball.vy += ny * 330;
      b.flash = 1;
      if (b.cool <= 0) {
        b.cool = 0.11;
        addScore(100, b.x, b.y - b.r - 13, "#8ef2ff");
        burst(b.x + nx * b.r * 0.8, b.y + ny * b.r * 0.8, 9, b.hue, 200);
        state.shake = Math.max(state.shake, 3.4);
        SFX.bumper();
        chargeMult(b.x, b.y, b.hue);
      }
    }
  }
  function collideBars() {
    for (var i = 0; i < bars.length; i++) {
      var r = hitRect(bars[i], 0.82, 6);
      if (r && r.imp > 40) {
        addScore(25, bars[i].x + bars[i].w / 2, bars[i].y - 12, "#b9c6ff");
        SFX.wall();
      }
    }
  }
  function collideTargets() {
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      if (t.down) continue;
      var r = hitRect(t, 0.8, 4);
      if (r) {
        t.down = true;
        t.flash = 1;
        addScore(150, t.x + t.w / 2, t.y - 13, "#ffd166");
        burst(t.x + t.w / 2, t.y + t.h / 2, 10, 45, 190);
        SFX.target();
        var all = true;
        for (var j = 0; j < targets.length; j++) if (!targets[j].down) all = false;
        if (all) completeTargets();
      }
    }
  }
  function bumpMult(x, y, hue) {
    if (state.mult >= 5) return false;
    state.mult += 1;
    state.shake = Math.max(state.shake, 5.5);
    popup(x, y - 28, "ضریب ×" + fa(state.mult), "#c9bcff");
    burst(x, y, 20, hue == null ? 275 : hue, 280);
    SFX.mult();
    updateHud();
    return true;
  }
  function chargeMult(x, y, hue) {
    if (state.mult >= 5) {
      addScore(50, x, y - 28, "#c9bcff");
      return;
    }
    state.bumpCharge += 1;
    if (state.bumpCharge >= 4) {
      state.bumpCharge = 0;
      bumpMult(x, y, hue);
    } else {
      updateHud();
    }
  }
  function completeTargets() {
    var bonus = 500 * state.mult;
    state.score += bonus;
    saveBest();
    popup(240, 470, "+" + fmt(bonus), "#ffd166");
    burst(240, 520, 28, 45, 290);
    state.shake = 6.5;
    state.resetTimer = 1.5;
    state.bumpCharge = 0;
    if (!bumpMult(240, 520)) SFX.mult();
    updateHud();
  }
  function resetTargets() {
    for (var i = 0; i < targets.length; i++) { targets[i].down = false; targets[i].flash = 0; }
  }

  function updateFlippers(dt) {
    for (var i = 0; i < flippers.length; i++) {
      var f = flippers[i];
      var goal = f.active ? f.up : f.rest;
      var speed = f.active ? 15.5 : 9.5;
      var prev = f.angle;
      var diff = goal - f.angle;
      var step = speed * dt;
      if (Math.abs(diff) <= step) f.angle = goal;
      else f.angle += (diff > 0 ? 1 : -1) * step;
      f.omega = (f.angle - prev) / dt;
    }
  }
  function collideFlippers() {
    for (var i = 0; i < flippers.length; i++) {
      var f = flippers[i];
      var tipX = f.px + Math.cos(f.angle) * f.len;
      var tipY = f.py + Math.sin(f.angle) * f.len;
      var abx = tipX - f.px, aby = tipY - f.py;
      var l2 = abx * abx + aby * aby || 1;
      var t = ((ball.x - f.px) * abx + (ball.y - f.py) * aby) / l2;
      t = clamp(t, 0, 1);
      var cx = f.px + abx * t, cy = f.py + aby * t;
      var dx = ball.x - cx, dy = ball.y - cy;
      var d = Math.hypot(dx, dy);
      var min = ball.r + f.r;
      if (d >= min) continue;
      if (d < 0.001) { dx = 0; dy = -1; d = 0.001; }
      var nx = dx / d, ny = dy / d;
      ball.x = cx + nx * min;
      ball.y = cy + ny * min;
      var arm = t * f.len;
      var pvx = -Math.sin(f.angle) * f.omega * arm;
      var pvy = Math.cos(f.angle) * f.omega * arm;
      var rvx = ball.vx - pvx, rvy = ball.vy - pvy;
      var vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        var e = f.active ? 0.55 : 0.38;
        ball.vx -= (1 + e) * vn * nx;
        ball.vy -= (1 + e) * vn * ny;
        var push = pvx * nx + pvy * ny;
        if (push > 0) {
          ball.vx += nx * push * 0.6;
          ball.vy += ny * push * 0.6;
        }
        if (-vn > 90) SFX.flipper();
      }
    }
  }

  /* ---------------- ball ---------------- */
  function stepBall(dt) {
    ball.vy += gravityNow() * dt;
    var sp = Math.hypot(ball.vx, ball.vy);
    if (sp > MAXSPEED) { ball.vx = ball.vx / sp * MAXSPEED; ball.vy = ball.vy / sp * MAXSPEED; }
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    collideWalls();
    collideSlings();
    collideBumpers(dt);
    collideBars();
    collideTargets();
    collideFlippers();
    if (ball.x < 8) { ball.x = 8; ball.vx = Math.abs(ball.vx) * 0.6; }
    if (ball.x > W - 8) { ball.x = W - 8; ball.vx = -Math.abs(ball.vx) * 0.6; }
    if (ball.y - ball.r > 812) { drainBall(); return; }
    if (Math.hypot(ball.vx, ball.vy) < 45) {
      state.stuck += dt;
      if (state.stuck > 2.2) { ball.vx += rnd(-170, 170); ball.vy -= 280; state.stuck = 0; }
    } else {
      state.stuck = 0;
    }
  }

  /* ---------------- flow ---------------- */
  function setupReady() {
    ball.x = 240; ball.y = 690; ball.vx = 0; ball.vy = 0;
    ball.alive = false;
    ball.trail.length = 0;
    state.mode = "ready";
    state.readyTimer = 0;
    state.stuck = 0;
    elHint.textContent = "برای پرتاب: Space یا لمس صفحه";
    elPause.disabled = false;
    updateHud();
  }
  function launch() {
    if (state.mode !== "ready" || state.readyTimer > 0) return;
    state.mode = "play";
    ball.alive = true;
    ball.vx = rnd(-80, 80);
    ball.vy = -1330;
    state.stuck = 0;
    elHint.textContent = "با ← → یا لمس، توپ را نگه دار";
    SFX.launch();
    burst(240, 700, 10, 190, 140);
  }
  function drainBall() {
    ball.alive = false;
    ball.trail.length = 0;
    state.balls = Math.max(0, state.balls - 1);
    state.readyTimer = 0.95;
    state.mode = "ready";
    state.shake = 8;
    burst(ball.x, 812, 16, 340, 210);
    SFX.drain();
    updateHud();
    if (state.balls <= 0) {
      state.readyTimer = 0.7;
      elHint.textContent = "توپ آخر هم رفت…";
    } else {
      elHint.textContent = "توپ بعدی آماده می‌شود…";
    }
  }
  function gameOver() {
    if (state.mode === "over") return;
    state.mode = "over";
    saveBest();
    state.newRecord = state.score > state.bestAtStart;
    SFX.over();
    showOverlay("over");
    updateHud();
    elHint.textContent = "برای بازی دوباره، «بازی مجدد» را بزن";
    elPause.textContent = "▶ ادامه";
    elPause.disabled = true;
    if (window.AppStats) {
      window.AppStats.record("pinball", "loss", {
        level: state.level,
        duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
        score: state.score,
        scoreLabel: U.fa(state.score) + " امتیاز",
        detail: "امتیاز " + U.fa(state.score)
      });
    }
  }
  function startGame() {
    state.level = levelNow();
    state.startedAt = Date.now();
    state.score = 0;
    state.balls = 3;
    state.mult = 1;
    state.bumpCharge = 0;
    state.bestAtStart = state.best;
    state.newRecord = false;
    state.shake = 0;
    state.resetTimer = 0;
    state.stuck = 0;
    state.prevMode = "play";
    particles.length = 0;
    popups.length = 0;
    resetTargets();
    for (var i = 0; i < bumpers.length; i++) { bumpers[i].flash = 0; bumpers[i].cool = 0; }
    for (var j = 0; j < slings.length; j++) slings[j].flash = 0;
    for (var k = 0; k < flippers.length; k++) { flippers[k].angle = flippers[k].rest; flippers[k].omega = 0; }
    releaseAll();
    elPause.disabled = false;
    elPause.textContent = "⏸ توقف";
    hideOverlay();
    setupReady();
    SFX.unlock();
    SFX.start();
    updateHud();
    startLoop();
    draw(clock);
  }
  function setPaused(on) {
    if (on) {
      if (state.mode !== "play" && state.mode !== "ready") return;
      state.prevMode = state.mode;
      state.mode = "paused";
      releaseAll();
      showOverlay("paused");
      elPause.textContent = "▶ ادامه";
    } else {
      if (state.mode !== "paused") return;
      state.mode = state.prevMode || "play";
      hideOverlay();
      elPause.textContent = "⏸ توقف";
      elHint.textContent = state.mode === "ready" ? "برای پرتاب: Space یا لمس صفحه" : "با ← → یا لمس، توپ را نگه دار";
    }
  }

  /* ---------------- overlay ---------------- */
  function showOverlay(kind) {
    var html = "";
    if (kind === "menu") {
      html =
        '<p class="ov-kicker">بازیخانه</p>' +
        '<h2 class="ov-title">Pinball Rush</h2>' +
        '<div class="ov-score"><div><span>رکورد</span><strong>' + fmt(state.best) + '</strong></div><div><span>توپ</span><strong>۳</strong></div></div>' +
        '<div class="ov-btns"><button class="pr-btn" data-act="start" type="button">شروع بازی</button></div>' +
        '<p class="ov-sub">توپ فلزی را با دو دستهٔ نئونی نگه دار و به موانع بکوب. هر ۴ برخورد به سپرها یا خواباندن هر دو هدف طلایی، ضریب امتیاز را یکی بالا می‌برد (تا ×۵). سه توپ داری؛ اگر توپ از میان دسته‌ها رد شود، یک توپ کم می‌شود.</p>' +
        '<div class="ov-keys"><span><b>←</b> دستهٔ چپ</span><span><b>→</b> دستهٔ راست</span><span><b>Space</b> پرتاب</span><span><b>P</b> توقف</span><span>لمس صفحه = دسته‌ها</span></div>';
    } else if (kind === "paused") {
      html =
        '<p class="ov-kicker">مکث</p>' +
        '<h2 class="ov-title">بازی متوقف شد</h2>' +
        '<div class="ov-score"><div><span>امتیاز</span><strong>' + fmt(state.score) + '</strong></div><div><span>توپ</span><strong>' + fa(state.balls) + '</strong></div></div>' +
        '<div class="ov-btns"><button class="pr-btn" data-act="resume" type="button">ادامهٔ بازی</button>' +
        '<button class="pr-btn ghost" data-act="start" type="button">شروع دوباره</button>' +
        '<button class="pr-btn ghost" data-act="menu" type="button">منوی اصلی</button></div>';
    } else {
      html =
        '<p class="ov-kicker">Game Over</p>' +
        '<h2 class="ov-title">پایان بازی</h2>' +
        '<div class="ov-score"><div><span>امتیاز نهایی</span><strong>' + fmt(state.score) + '</strong></div><div><span>رکورد</span><strong>' + fmt(state.best) + '</strong></div></div>' +
        (state.newRecord ? '<p class="ov-record">★ رکورد تازه زدی!</p>' : '') +
        '<div class="ov-btns"><button class="pr-btn" data-act="start" type="button">بازی مجدد</button>' +
        '<button class="pr-btn ghost" data-act="menu" type="button">منوی اصلی</button></div>';
    }
    elOverlay.innerHTML = html;
    elOverlay.classList.add("show");
  }
  function hideOverlay() {
    elOverlay.classList.remove("show");
    elOverlay.innerHTML = "";
  }
  function resetToMenu() {
    state.mode = "menu";
    state.score = 0;
    state.balls = 3;
    state.mult = 1;
    state.bumpCharge = 0;
    state.shake = 0;
    state.resetTimer = 0;
    state.readyTimer = 0;
    state.stuck = 0;
    state.prevMode = "play";
    state.newRecord = false;
    state.startedAt = 0;
    state.bestAtStart = state.best;
    ball.x = 240; ball.y = 690; ball.vx = 0; ball.vy = 0;
    ball.alive = false;
    ball.trail.length = 0;
    particles.length = 0;
    popups.length = 0;
    resetTargets();
    for (var i = 0; i < bumpers.length; i++) { bumpers[i].flash = 0; bumpers[i].cool = 0; }
    for (var j = 0; j < slings.length; j++) slings[j].flash = 0;
    for (var k = 0; k < flippers.length; k++) { flippers[k].angle = flippers[k].rest; flippers[k].omega = 0; }
    releaseAll();
    elPause.textContent = "⏸ توقف";
    elPause.disabled = true;
    elHint.textContent = "برای شروع، دکمهٔ «شروع بازی» را بزن";
    updateHud();
    showOverlay("menu");
  }
  elOverlay.addEventListener("click", function (e) {
    if (!isActive()) return;
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act");
    if (act === "start") startGame();
    else if (act === "resume") setPaused(false);
    else if (act === "menu") resetToMenu();
  });

  /* ---------------- input ---------------- */
  var held = { left: false, right: false };
  var ptrMap = new Map();
  var padLeft = document.getElementById("pinballPadLeft");
  var padRight = document.getElementById("pinballPadRight");

  function setFlipper(side, on) {
    var f = flippers[side === "left" ? 0 : 1];
    if (f.active === on) return;
    f.active = on;
    var pad = side === "left" ? padLeft : padRight;
    if (on) {
      SFX.flipper();
      state.shake = Math.max(state.shake, 1.1);
      if (pad) pad.classList.add("active");
      if (state.mode === "ready") launch();
    } else if (pad) {
      pad.classList.remove("active");
    }
  }
  function refreshFlipper(side) {
    var any = held[side];
    if (!any) {
      ptrMap.forEach(function (s) { if (s === side) any = true; });
    }
    setFlipper(side, any);
  }
  function releaseAll() {
    held.left = false;
    held.right = false;
    ptrMap.clear();
    refreshFlipper("left");
    refreshFlipper("right");
  }

  window.addEventListener("keydown", function (e) {
    if (!isActive() || modalOpen() || isTyping(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    var k = e.key;
    if (e.repeat) {
      if (k === " " || k === "Spacebar") e.preventDefault();
      return;
    }
    if (k === "ArrowLeft" || k === "a" || k === "A") {
      e.preventDefault();
      held.left = true;
      refreshFlipper("left");
    } else if (k === "ArrowRight" || k === "d" || k === "D") {
      e.preventDefault();
      held.right = true;
      refreshFlipper("right");
    } else if (k === " " || k === "Spacebar") {
      e.preventDefault();
      if (state.mode === "ready") launch();
      else if (state.mode === "menu" || state.mode === "over") startGame();
      else if (state.mode === "paused") setPaused(false);
    } else if (k === "p" || k === "P" || k === "Escape") {
      e.preventDefault();
      setPaused(state.mode !== "paused");
    }
  });
  window.addEventListener("keyup", function (e) {
    if (!isActive()) return;
    var k = e.key;
    if (k === "ArrowLeft" || k === "a" || k === "A") { held.left = false; refreshFlipper("left"); }
    else if (k === "ArrowRight" || k === "d" || k === "D") { held.right = false; refreshFlipper("right"); }
  });

  canvas.addEventListener("pointerdown", function (e) {
    if (!isActive() || modalOpen()) return;
    if (state.mode !== "play" && state.mode !== "ready") return;
    if (e.button !== undefined && e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    var rect = canvas.getBoundingClientRect();
    var side = (e.clientX - rect.left) / rect.width < 0.5 ? "left" : "right";
    ptrMap.set(e.pointerId, side);
    refreshFlipper(side);
    if (state.mode === "ready") launch();
  });
  function endPointer(e) {
    if (!ptrMap.has(e.pointerId)) return;
    var side = ptrMap.get(e.pointerId);
    ptrMap.delete(e.pointerId);
    refreshFlipper(side);
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  window.addEventListener("pointerup", endPointer);

  function bindPad(el, side) {
    if (!el) return;
    el.addEventListener("pointerdown", function (e) {
      if (!isActive() || modalOpen()) return;
      if (state.mode !== "play" && state.mode !== "ready") return;
      e.preventDefault();
      held[side] = true;
      refreshFlipper(side);
      if (state.mode === "ready") launch();
    });
    function up() { held[side] = false; refreshFlipper(side); }
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
    el.addEventListener("pointerleave", up);
  }
  bindPad(padLeft, "left");
  bindPad(padRight, "right");

  elPause.addEventListener("click", function () {
    if (!isActive() || modalOpen()) return;
    setPaused(state.mode !== "paused");
  });
  elRestart.addEventListener("click", function () {
    if (!isActive() || modalOpen()) return;
    startGame();
  });
  function syncSound() {
    elSound.textContent = SFX.isMuted() ? "🔇" : "🔊";
    elSound.classList.toggle("off", SFX.isMuted());
  }
  elSound.addEventListener("click", function () {
    var m = SFX.toggle();
    elSound.textContent = m ? "🔇" : "🔊";
    elSound.classList.toggle("off", m);
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) {
      if (isActive() && state.mode === "play") setPaused(true);
    }
  });
  window.addEventListener("blur", function () {
    if (isActive() && state.mode === "play") setPaused(true);
  });
  /* ---------------- update ---------------- */
  function update(dt) {
    updateFlippers(dt);
    if (state.mode === "play" && ball.alive) stepBall(dt);
    if (state.mode === "ready" && state.readyTimer > 0) {
      state.readyTimer -= dt;
      if (state.readyTimer <= 0) {
        state.readyTimer = 0;
        if (state.balls <= 0) gameOver();
        else setupReady();
      }
    }
    var i;
    for (i = 0; i < bumpers.length; i++) bumpers[i].flash = Math.max(0, bumpers[i].flash - dt * 2.6);
    for (i = 0; i < targets.length; i++) targets[i].flash = Math.max(0, targets[i].flash - dt * 2.8);
    for (i = 0; i < slings.length; i++) slings[i].flash = Math.max(0, slings[i].flash - dt * 3.2);
    if (state.resetTimer > 0) {
      state.resetTimer -= dt;
      if (state.resetTimer <= 0) resetTargets();
    }
    state.shake = Math.max(0, state.shake - dt * 30);
    updateParticles(dt);
    updatePopups(dt);
  }

  /* ---------------- drawing ---------------- */
  var TAU = Math.PI * 2;

  function roundRect(x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawBackground() {
    var g = ctx.createRadialGradient(240, 300, 30, 240, 420, 660);
    g.addColorStop(0, "#131f48");
    g.addColorStop(0.5, "#0a1024");
    g.addColorStop(1, "#04060f");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.strokeStyle = "rgba(96,128,230,.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (var x = 22; x <= 458; x += 44) { ctx.moveTo(x, 22); ctx.lineTo(x, 820); }
    for (var y = 22; y <= 820; y += 44) { ctx.moveTo(22, y); ctx.lineTo(458, y); }
    ctx.stroke();

    // glowing pools under the neon playfield
    var blobs = [
      [240, 150, 190, "rgba(255,209,102,.07)"],
      [140, 300, 170, "rgba(47,214,232,.09)"],
      [350, 380, 180, "rgba(139,123,255,.1)"],
      [240, 700, 230, "rgba(255,110,199,.07)"]
    ];
    for (var i = 0; i < blobs.length; i++) {
      var b = blobs[i];
      var rg = ctx.createRadialGradient(b[0], b[1], 0, b[0], b[1], b[2]);
      rg.addColorStop(0, b[3]);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(b[0], b[1], b[2], 0, TAU); ctx.fill();
    }

    // drain glow at the bottom centre
    var dg = ctx.createLinearGradient(0, 776, 0, 840);
    dg.addColorStop(0, "rgba(255,60,120,0)");
    dg.addColorStop(1, "rgba(255,60,140,.2)");
    ctx.fillStyle = dg;
    ctx.fillRect(190, 776, 100, 64);
    ctx.restore();
  }

  function drawWalls() {
    var i, w;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // main walls: cyan neon
    ctx.shadowColor = "#2fd6e8";
    ctx.shadowBlur = 22;
    ctx.strokeStyle = "rgba(120,230,255,.9)";
    ctx.lineWidth = 9;
    ctx.beginPath();
    for (i = 0; i < walls.length; i++) {
      w = walls[i];
      if (w.kind === "guide") continue;
      ctx.moveTo(w.ax, w.ay); ctx.lineTo(w.bx, w.by);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(240,252,255,.8)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // guides: purple neon
    ctx.shadowColor = "#8b7bff";
    ctx.shadowBlur = 14;
    ctx.strokeStyle = "rgba(170,155,255,.85)";
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (i = 0; i < walls.length; i++) {
      w = walls[i];
      if (w.kind !== "guide") continue;
      ctx.moveTo(w.ax, w.ay); ctx.lineTo(w.bx, w.by);
    }
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(240,236,255,.55)";
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  function drawSlings() {
    for (var i = 0; i < slings.length; i++) {
      var s = slings[i];
      var cx, cy;
      if (s.side === 1) { cx = 106; cy = 706; } else { cx = 374; cy = 706; }
      ctx.save();
      var fl = s.flash;
      ctx.shadowColor = "#ff6ec7";
      ctx.shadowBlur = 14 + fl * 22;
      var g = ctx.createLinearGradient(s.ax, s.ay, s.bx, s.by);
      g.addColorStop(0, fl > 0.05 ? "rgba(255,220,245,.95)" : "rgba(255,110,199,.62)");
      g.addColorStop(1, "rgba(139,123,255,.34)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(s.ax, s.ay); ctx.lineTo(s.bx, s.by); ctx.lineTo(cx, cy);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(255,170,225,.9)";
      ctx.lineWidth = 2.4;
      ctx.lineJoin = "round";
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawBars() {
    for (var i = 0; i < bars.length; i++) {
      var b = bars[i];
      ctx.save();
      ctx.shadowColor = "#2fd6e8";
      ctx.shadowBlur = 18;
      var g = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      g.addColorStop(0, "#31448c");
      g.addColorStop(0.45, "#6c86ff");
      g.addColorStop(0.55, "#4b5fd6");
      g.addColorStop(1, "#1b2554");
      ctx.fillStyle = g;
      roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(200,235,255,.72)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "rgba(230,245,255,.65)";
      for (var k = 0; k < 2; k++) {
        ctx.beginPath();
        ctx.arc(b.x + 12 + k * (b.w - 24), b.y + b.h / 2, 2.2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawTargets() {
    for (var i = 0; i < targets.length; i++) {
      var t = targets[i];
      ctx.save();
      if (t.down) {
        ctx.strokeStyle = "rgba(255,209,102,.2)";
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 4]);
        roundRect(t.x, t.y + 3, t.w, t.h - 4, 5);
        ctx.stroke();
      } else {
        var fl = t.flash;
        ctx.shadowColor = "#ffd166";
        ctx.shadowBlur = 16 + fl * 24;
        var g = ctx.createLinearGradient(0, t.y, 0, t.y + t.h);
        g.addColorStop(0, fl > 0.05 ? "#fff8e0" : "#ffe29a");
        g.addColorStop(0.5, "#ffc94d");
        g.addColorStop(1, "#b9791a");
        ctx.fillStyle = g;
        roundRect(t.x, t.y, t.w, t.h, 5);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = "rgba(255,246,215,.85)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawBumpers() {
    for (var i = 0; i < bumpers.length; i++) {
      var b = bumpers[i];
      var hue = b.hue, fl = b.flash;
      ctx.save();
      ctx.shadowColor = "hsla(" + hue + ",100%,66%,.95)";
      ctx.shadowBlur = 20 + fl * 28;
      ctx.fillStyle = "hsla(" + hue + ",88%,56%," + (0.22 + fl * 0.4) + ")";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();

      ctx.lineWidth = 4;
      ctx.strokeStyle = "hsla(" + hue + ",100%," + (78 + fl * 16) + "%,.95)";
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.stroke();

      ctx.shadowBlur = 0;
      var g = ctx.createRadialGradient(b.x - b.r * 0.32, b.y - b.r * 0.36, 1, b.x, b.y, b.r * 0.8);
      g.addColorStop(0, "hsla(" + hue + ",100%," + (96 - fl * 8) + "%,.96)");
      g.addColorStop(0.55, "hsla(" + hue + ",90%," + (66 + fl * 14) + "%,.95)");
      g.addColorStop(1, "hsla(" + hue + ",86%,38%,.95)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 7, 0, TAU); ctx.fill();

      ctx.fillStyle = "rgba(255,255,255," + (0.35 + fl * 0.6) + ")";
      ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, TAU); ctx.fill();

      // dashed ring accent
      ctx.strokeStyle = "rgba(255,255,255,.35)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r - 3.5, 0, TAU); ctx.stroke();
      ctx.restore();
    }
  }

  function drawFlippers() {
    for (var i = 0; i < flippers.length; i++) {
      var f = flippers[i];
      ctx.save();
      ctx.translate(f.px, f.py);
      ctx.rotate(f.angle);
      ctx.lineCap = "round";
      ctx.shadowColor = f.active ? "#ff6ec7" : "#7f8cff";
      ctx.shadowBlur = f.active ? 26 : 14;
      var g = ctx.createLinearGradient(0, -f.r, 0, f.r);
      g.addColorStop(0, "#f6f9ff");
      g.addColorStop(0.4, "#b6c4ff");
      g.addColorStop(0.6, "#6274e8");
      g.addColorStop(1, "#222d68");
      ctx.strokeStyle = g;
      ctx.lineWidth = f.r * 2;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(f.len, 0); ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = f.active ? "rgba(255,120,205,.95)" : "rgba(64,220,240,.85)";
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(f.len - 6, 0); ctx.stroke();

      ctx.fillStyle = "rgba(255,255,255,.5)";
      ctx.beginPath(); ctx.arc(f.len - 2, -3.5, 2.2, 0, TAU); ctx.fill();
      ctx.restore();

      // pivot cap
      ctx.save();
      ctx.fillStyle = "#0a1024";
      ctx.strokeStyle = "rgba(190,205,255,.75)";
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(f.px, f.py, 5, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawPad(clock) {
    if (state.mode !== "ready" || state.readyTimer > 0) return;
    var p = 0.5 + 0.5 * Math.sin(clock * 5);
    ctx.save();
    ctx.strokeStyle = "rgba(47,214,232," + (0.3 + p * 0.5) + ")";
    ctx.lineWidth = 2;
    ctx.shadowColor = "#2fd6e8";
    ctx.shadowBlur = 16;
    ctx.beginPath(); ctx.arc(240, 692, 21 + p * 9, 0, TAU); ctx.stroke();
    ctx.fillStyle = "rgba(142,242,255," + (0.45 + p * 0.5) + ")";
    ctx.beginPath();
    ctx.moveTo(240, 660 - p * 4);
    ctx.lineTo(231, 674 - p * 4);
    ctx.lineTo(249, 674 - p * 4);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawBall() {
    if (state.mode === "menu" || state.mode === "over") return;
    var i, t;
    // motion trail
    if (ball.alive) {
      for (i = 0; i < ball.trail.length; i++) {
        t = ball.trail[i];
        var a = (i + 1) / ball.trail.length;
        ctx.fillStyle = "rgba(120,210,255," + (a * 0.16) + ")";
        ctx.beginPath(); ctx.arc(t.x, t.y, ball.r * (0.45 + a * 0.5), 0, TAU); ctx.fill();
      }
    }
    ctx.save();
    ctx.shadowColor = "rgba(150,220,255,.95)";
    ctx.shadowBlur = 18;
    var g = ctx.createRadialGradient(ball.x - 4, ball.y - 4.5, 1, ball.x, ball.y, ball.r + 1);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.3, "#e2ecff");
    g.addColorStop(0.72, "#8f9fc9");
    g.addColorStop(1, "#39456b");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255,.55)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = "rgba(255,255,255,.9)";
    ctx.beginPath(); ctx.arc(ball.x - 3.6, ball.y - 4, 2.5, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawEffects() {
    var i;
    for (i = 0; i < particles.length; i++) {
      var p = particles[i];
      var a = clamp(p.life / p.max, 0, 1);
      ctx.fillStyle = "hsla(" + p.hue + ",100%,72%," + (a * 0.95) + ")";
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 0.4, 0, TAU); ctx.fill();
    }
    if (popups.length) {
      ctx.save();
      ctx.direction = "ltr";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "700 16px Vazirmatn, Tahoma, sans-serif";
      for (i = 0; i < popups.length; i++) {
        var q = popups[i];
        var al = clamp(q.life / q.max, 0, 1);
        ctx.globalAlpha = al;
        ctx.lineWidth = 4;
        ctx.strokeStyle = "rgba(4,7,16,.85)";
        ctx.strokeText(q.text, q.x, q.y);
        ctx.fillStyle = q.color;
        ctx.fillText(q.text, q.x, q.y);
      }
      ctx.restore();
    }
  }

  function draw(clock) {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawBackground();
    var sh = state.shake;
    var ox = sh > 0.05 ? rnd(-sh, sh) : 0;
    var oy = sh > 0.05 ? rnd(-sh, sh) : 0;
    ctx.save();
    ctx.translate(ox, oy);
    drawWalls();
    drawSlings();
    drawBars();
    drawTargets();
    drawBumpers();
    drawFlippers();
    drawPad(clock);
    drawBall();
    drawEffects();
    ctx.restore();
  }

  /* ---------------- main loop ---------------- */
  var lastT = performance.now(), acc = 0, clock = 0;
  var STEP = 1 / 240, MAX_ACC = STEP * 16;
  var rafId = 0, running = false;

  function loop(now) {
    if (!running) return;
    if (!isActive()) { running = false; rafId = 0; return; }
    rafId = requestAnimationFrame(loop);
    var dt = (now - lastT) / 1000;
    lastT = now;
    if (dt < 0 || dt > 0.1) dt = 0.016;
    clock += dt;
    if (state.mode === "play" || state.mode === "ready") {
      acc += dt;
      if (acc > MAX_ACC) acc = MAX_ACC;
      var n = 0;
      while (acc >= STEP && n < 24) {
        update(STEP);
        acc -= STEP;
        n++;
      }
      if (state.mode === "play" && ball.alive) {
        ball.trail.push({ x: ball.x, y: ball.y });
        if (ball.trail.length > 10) ball.trail.shift();
      }
    } else {
      acc = 0;
    }
    draw(clock);
  }
  function startLoop() {
    if (running) return;
    running = true;
    lastT = performance.now();
    acc = 0;
    rafId = requestAnimationFrame(loop);
  }
  function stopLoop() {
    running = false;
    if (rafId) { try { cancelAnimationFrame(rafId); } catch (e) {} }
    rafId = 0;
  }

  /* ---------------- app integration: start / stop / save / resume ---------------- */
  function badSave() {
    return new Error("ذخیرهٔ پین‌بال راش معتبر نیست");
  }
  function isFiniteNum(v) { return typeof v === "number" && isFinite(v); }
  function isSmallInt(v, a, b) { return isFiniteNum(v) && Math.floor(v) === v && v >= a && v <= b; }
  function syncHintForMode() {
    if (state.mode === "paused") {
      var m = state.prevMode || "play";
      elHint.textContent = m === "ready" ? "برای پرتاب: Space یا لمس صفحه" : "با ← → یا لمس، توپ را نگه دار";
    } else if (state.mode === "ready") {
      if (state.readyTimer > 0) elHint.textContent = state.balls <= 0 ? "توپ آخر هم رفت…" : "توپ بعدی آماده می‌شود…";
      else elHint.textContent = "برای پرتاب: Space یا لمس صفحه";
    } else if (state.mode === "play") {
      elHint.textContent = "با ← → یا لمس، توپ را نگه دار";
    }
  }
  function start() {
    stopLoop();
    state.level = levelNow();
    syncSound();
    resetToMenu();
    fitStage();
    startLoop();
    draw(clock);
  }
  function stop() {
    stopLoop();
    releaseAll();
  }
  function save() {
    if (state.mode !== "play" && state.mode !== "ready" && state.mode !== "paused") return null;
    var trail = [];
    for (var i = 0; i < ball.trail.length && i < 10; i++) trail.push({ x: ball.trail[i].x, y: ball.trail[i].y });
    return {
      data: {
        score: state.score,
        best: state.best,
        balls: state.balls,
        mult: state.mult,
        bumpCharge: state.bumpCharge,
        mode: state.mode,
        prevMode: state.prevMode,
        readyTimer: state.readyTimer,
        resetTimer: state.resetTimer,
        stuck: state.stuck,
        ball: { x: ball.x, y: ball.y, vx: ball.vx, vy: ball.vy, alive: !!ball.alive },
        trail: trail,
        targetsDown: [!!targets[0].down, !!targets[1].down],
        bestAtStart: state.bestAtStart,
        startedAt: state.startedAt,
        level: state.level
      },
      meta: {
        level: state.level,
        summary: "امتیاز " + U.fa(state.score) + " · " + U.fa(state.balls) + " توپ"
      }
    };
  }
  function resume(data, meta) {
    var d = data && typeof data === "object" ? data : null;
    if (!d) throw badSave();
    meta = meta && typeof meta === "object" ? meta : {};
    var lv = meta.level !== undefined ? Number(meta.level) : Number(d.level);
    if (lv !== 1 && lv !== 2 && lv !== 3) throw badSave();
    if (d.mode !== "play" && d.mode !== "ready" && d.mode !== "paused") throw badSave();
    var prevMode = d.prevMode === "ready" ? "ready" : "play";
    if (!isFiniteNum(d.score) || d.score < 0 || d.score > 99999999) throw badSave();
    if (!isFiniteNum(d.best) || d.best < 0 || d.best > 99999999) throw badSave();
    if (!isSmallInt(d.balls, 0, 3)) throw badSave();
    if (!isSmallInt(d.mult, 1, 5)) throw badSave();
    if (!isSmallInt(d.bumpCharge, 0, 3)) throw badSave();
    if (!isFiniteNum(d.readyTimer) || d.readyTimer < 0 || d.readyTimer > 5) throw badSave();
    if (!isFiniteNum(d.resetTimer) || d.resetTimer < 0 || d.resetTimer > 5) throw badSave();
    if (!isFiniteNum(d.stuck) || d.stuck < 0 || d.stuck > 5) throw badSave();
    if (!isFiniteNum(d.bestAtStart) || d.bestAtStart < 0 || d.bestAtStart > 99999999) throw badSave();
    if (!isFiniteNum(d.startedAt) || d.startedAt <= 0) throw badSave();
    var rawBall = d.ball && typeof d.ball === "object" ? d.ball : null;
    if (!rawBall) throw badSave();
    if (!isFiniteNum(rawBall.x) || !isFiniteNum(rawBall.y) ||
        rawBall.x < -40 || rawBall.x > W + 40 || rawBall.y < -40 || rawBall.y > H + 40) throw badSave();
    if (!isFiniteNum(rawBall.vx) || !isFiniteNum(rawBall.vy) ||
        Math.abs(rawBall.vx) > 6000 || Math.abs(rawBall.vy) > 6000) throw badSave();
    if (typeof rawBall.alive !== "boolean") throw badSave();
    if (!Array.isArray(d.targetsDown) || d.targetsDown.length !== targets.length) throw badSave();
    for (var t = 0; t < targets.length; t++) if (typeof d.targetsDown[t] !== "boolean") throw badSave();
    var trail = [];
    if (d.trail !== undefined) {
      if (!Array.isArray(d.trail) || d.trail.length > 20) throw badSave();
      for (var i = 0; i < d.trail.length; i++) {
        var pt = d.trail[i];
        if (!pt || !isFiniteNum(pt.x) || !isFiniteNum(pt.y)) throw badSave();
        trail.push({ x: pt.x, y: pt.y });
      }
    }

    stopLoop();
    releaseAll();
    state.level = lv;
    state.mode = d.mode;
    state.prevMode = prevMode;
    state.score = d.score;
    state.best = Math.max(d.best, d.score);
    state.balls = d.balls;
    state.mult = d.mult;
    state.bumpCharge = d.bumpCharge;
    state.readyTimer = d.readyTimer;
    state.resetTimer = d.resetTimer;
    state.stuck = d.stuck;
    state.shake = 0;
    state.newRecord = false;
    state.bestAtStart = d.bestAtStart;
    state.startedAt = d.startedAt;
    ball.x = rawBall.x; ball.y = rawBall.y;
    ball.vx = rawBall.vx; ball.vy = rawBall.vy;
    ball.alive = rawBall.alive;
    ball.trail.length = 0;
    for (var j = 0; j < trail.length; j++) ball.trail.push(trail[j]);
    particles.length = 0;
    popups.length = 0;
    for (var k = 0; k < targets.length; k++) { targets[k].down = d.targetsDown[k]; targets[k].flash = 0; }
    for (var b = 0; b < bumpers.length; b++) { bumpers[b].flash = 0; bumpers[b].cool = 0; }
    for (var s = 0; s < slings.length; s++) slings[s].flash = 0;
    for (var f = 0; f < flippers.length; f++) {
      flippers[f].angle = flippers[f].rest;
      flippers[f].omega = 0;
      flippers[f].active = false;
      var pad = f.side === -1 ? padLeft : padRight;
      if (pad) pad.classList.remove("active");
    }
    fitStage();
    syncSound();
    updateHud();
    if (state.mode === "paused") {
      elPause.textContent = "▶ ادامه";
      elPause.disabled = false;
      syncHintForMode();
      showOverlay("paused");
    } else {
      hideOverlay();
      elPause.textContent = "⏸ توقف";
      elPause.disabled = false;
      syncHintForMode();
    }
    startLoop();
    draw(clock);
  }

  window.Games.pinball = { start: start, stop: stop, save: save, resume: resume };
})();
