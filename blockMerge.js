/* Block Merge — بازی معمولی بازیخانه (پورت‌شده از block-merge.html) */
(function () {
  "use strict";

  /* ---------------- app integration ---------------- */
  var GAME_ID = "blockmerge";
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
    var lv = window.AppSettings && AppSettings.blockmerge ? Number(AppSettings.blockmerge.level) : 2;
    return lv === 1 || lv === 2 || lv === 3 ? lv : 2;
  }

  /* ---------------- helpers ---------------- */
  var FA = "۰۱۲۳۴۵۶۷۸۹";
  function isEn() { return !!(window.I18N && I18N.lang === "en"); }
  function fa(n) { return isEn() ? String(n) : String(n).replace(/\d/g, function (d) { return FA[+d]; }); }
  function fmt(n) {
    var s = String(Math.round(n)), out = "";
    var sep = isEn() ? "," : "٬";
    for (var i = 0; i < s.length; i++) {
      var p = s.length - i;
      out += s[i];
      if (p > 1 && (p - 1) % 3 === 0) out += sep;
    }
    return fa(out);
  }
  function store(key, val) {
    try {
      if (val === undefined) return localStorage.getItem(key);
      localStorage.setItem(key, String(val));
    } catch (e) {}
    return null;
  }

  /* ---------------- audio ---------------- */
  var SFX = (function () {
    var ac = null, master = null, lastT = {};
    var muted = store("blockMerge.muted") === "1";
    function audio() {
      if (muted) return null;
      if (window.AppPrefs && AppPrefs.sound === false) return null;
      if (!ac) {
        var AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        try { ac = new AC(); } catch (e) { return null; }
        master = ac.createGain();
        master.gain.value = 0.42;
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
      if (lastT[name] && now - lastT[name] < ms) return false;
      lastT[name] = now;
      return true;
    }
    return {
      isMuted: function () { return muted; },
      unlock: function () { audio(); },
      toggle: function () {
        muted = !muted;
        store("blockMerge.muted", muted ? "1" : "0");
        if (!muted) { audio(); tone(520, 780, 0.1, "triangle", 0.12); }
        return muted;
      },
      move: function () { if (gate("mv", 40)) tone(300, 230, 0.06, "triangle", 0.1); },
      pick: function () { if (gate("pk", 50)) tone(520, 640, 0.05, "triangle", 0.08); },
      invalid: function () { if (gate("bad", 90)) tone(150, 90, 0.14, "sawtooth", 0.1); },
      merge: function (count, level) {
        var base = 330 * Math.pow(1.18, (level - 1) * 2 + Math.min(count, 5));
        tone(base, base * 1.5, 0.11, "triangle", 0.14);
        tone(base * 2, base * 3, 0.12, "sine", 0.08, 0.05);
        if (count >= 3) tone(base * 1.25, base * 2.2, 0.2, "square", 0.07, 0.09);
      },
      start: function () { tone(392, 784, 0.16, "triangle", 0.13); tone(784, 1176, 0.14, "triangle", 0.09, 0.1); },
      over: function () { tone(440, 440, 0.16, "square", 0.11, 0); tone(330, 330, 0.16, "square", 0.11, 0.16); tone(220, 110, 0.5, "sawtooth", 0.13, 0.32); }
    };
  })();
  /* ---------------- refs & constants ---------------- */
  var SIZE = 6, N = SIZE * SIZE, MAX_LVL = 5, COLOR_COUNT = 6;
  var COLOR_HEX = ["#ff5fa2", "#35dcf2", "#9b7bff", "#ffd166", "#4ade80", "#ff9648"];

  var boardEl = document.getElementById("bmBoard");
  var cellsEl = document.getElementById("bmCells");
  var tilesEl = document.getElementById("bmTiles");
  var fxEl = document.getElementById("bmFx");
  var overlayEl = document.getElementById("bmOverlay");
  var scoreEl = document.getElementById("bmScore");
  var bestEl = document.getElementById("bmBest");
  var countEl = document.getElementById("bmCount");
  var movesEl = document.getElementById("bmMoves");
  var hintEl = document.getElementById("bmHint");
  var restartBtn = document.getElementById("bmRestart");
  var soundBtn = document.getElementById("bmSound");

  var cellEls = [];
  (function buildCells() {
    for (var i = 0; i < N; i++) {
      var c = document.createElement("div");
      c.className = "bm-cell";
      c.style.setProperty("--c", i % SIZE);
      c.style.setProperty("--r", (i / SIZE) | 0);
      cellsEl.appendChild(c);
      cellEls.push(c);
    }
  })();

  var timers = new Set();
  function later(fn, ms) {
    var id = setTimeout(function () { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function clearTimers() {
    timers.forEach(function (id) { clearTimeout(id); });
    timers.clear();
  }

  /* ---------------- state ---------------- */
  var board = new Array(N).fill(null);
  var tileEls = new Map();
  var nextId = 1;
  var state = {
    mode: "menu", score: 0, moves: 0,
    best: parseInt(store("blockMerge.best") || "0", 10) || 0,
    bestAtStart: 0, newRecord: false, selected: -1, startedAt: 0,
    level: levelNow()
  };

  /* ---------------- hud ---------------- */
  function countTiles() {
    var n = 0;
    for (var i = 0; i < N; i++) if (board[i]) n++;
    return n;
  }
  function isFull() { return countTiles() === N; }
  function updateHud() {
    scoreEl.textContent = fmt(state.score);
    bestEl.textContent = fmt(state.best);
    movesEl.textContent = fa(state.moves);
    countEl.textContent = fa(countTiles()) + "/" + fa(N);
  }
  function saveBest() {
    if (state.score > state.best) {
      state.best = state.score;
      store("blockMerge.best", state.best);
    }
  }
  function setHint(text, warn) {
    hintEl.textContent = text;
    hintEl.classList.toggle("warn", !!warn);
  }
  function baseHint() {
    if (isFull()) return "جدول پر شد! با ادغام بلوک‌های هم‌رنگ جا باز کن.";
    return "بلوک را بکش و کنار بلوک هم‌رنگ رها کن تا ادغام شوند";
  }
  function nudge() {
    SFX.invalid();
    boardEl.classList.remove("shake");
    void boardEl.offsetWidth;
    boardEl.classList.add("shake");
    setHint("فقط روی خانهٔ خالی یا بلوک هم‌رنگ می‌شود انداخت", true);
    later(function () {
      boardEl.classList.remove("shake");
      if (state.mode === "play" && isActive()) setHint(baseHint());
    }, 1500);
  }

  /* ---------------- board helpers ---------------- */
  function neighbors(idx) {
    var r = (idx / SIZE) | 0, c = idx % SIZE, out = [];
    if (r > 0) out.push(idx - SIZE);
    if (r < SIZE - 1) out.push(idx + SIZE);
    if (c > 0) out.push(idx - 1);
    if (c < SIZE - 1) out.push(idx + 1);
    return out;
  }
  function component(start) {
    var t = board[start];
    if (!t) return [];
    var seen = {}, stack = [start], out = [];
    seen[start] = 1;
    while (stack.length) {
      var cur = stack.pop();
      out.push(cur);
      var nb = neighbors(cur);
      for (var i = 0; i < nb.length; i++) {
        var n = nb[i];
        if (!seen[n] && board[n] && board[n].color === t.color) {
          seen[n] = 1;
          stack.push(n);
        }
      }
    }
    return out;
  }
  function findEmpty() {
    var out = [];
    for (var i = 0; i < N; i++) if (!board[i]) out.push(i);
    return out;
  }
  function hasMoves() {
    if (findEmpty().length) return true;
    for (var i = 0; i < N; i++) {
      var t = board[i];
      if (!t) continue;
      var c = i % SIZE, r = (i / SIZE) | 0;
      if (c < SIZE - 1 && board[i + 1] && board[i + 1].color === t.color) return true;
      if (r < SIZE - 1 && board[i + SIZE] && board[i + SIZE].color === t.color) return true;
    }
    return false;
  }
  function spawnTile() {
    var empty = findEmpty();
    if (!empty.length) return -1;
    var idx = empty[(Math.random() * empty.length) | 0];
    var colorCount = state.level === 1 ? 5 : COLOR_COUNT;
    var color = (Math.random() * colorCount) | 0;
    var level = 1;
    if (state.score > 250) {
      var twoChance = state.level === 3 ? 0.11 : 0.07;
      if (Math.random() < twoChance) level = 2;
    }
    board[idx] = { id: nextId++, color: color, level: level, pop: false };
    return idx;
  }
  function dealCount() {
    if (state.level === 1) return 10;
    if (state.level === 3) return 12;
    return 11;
  }
  function deal() {
    board = new Array(N).fill(null);
    tileEls.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    tileEls.clear();
    fxEl.innerHTML = "";
    nextId = 1;
    var count = dealCount();
    for (var i = 0; i < count; i++) spawnTile();
  }

  /* ---------------- rendering ---------------- */
  function renderTiles() {
    var alive = {};
    for (var i = 0; i < N; i++) {
      var t = board[i];
      if (!t) continue;
      alive[t.id] = 1;
      var el = tileEls.get(t.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "bm-tile c" + t.color + " l" + t.level + (t.pop ? " merged" : " spawn");
        el.innerHTML = "<div class='bm-body bc" + t.color + "'><span>" + fa(t.level) + "</span></div>";
        el.style.setProperty("--c", i % SIZE);
        el.style.setProperty("--r", (i / SIZE) | 0);
        tilesEl.appendChild(el);
        tileEls.set(t.id, el);
        (function (node) {
          later(function () { node.classList.remove("spawn", "merged"); }, 400);
        })(el);
      } else {
        el.style.setProperty("--c", i % SIZE);
        el.style.setProperty("--r", (i / SIZE) | 0);
        var want = "bm-tile c" + t.color + " l" + t.level + (t.pop ? " merged" : "");
        if (el.className !== want) el.className = want;
        var span = el.firstChild && el.firstChild.firstChild;
        if (span) span.textContent = fa(t.level);
      }
      t.pop = false;
    }
    tileEls.forEach(function (el, id) {
      if (!alive[id]) {
        if (el.parentNode) el.parentNode.removeChild(el);
        tileEls.delete(id);
      }
    });
  }

  /* ---------------- effects ---------------- */
  function cellPct(idx) {
    return { x: ((idx % SIZE) + 0.5) / SIZE * 100, y: (((idx / SIZE) | 0) + 0.5) / SIZE * 100 };
  }
  function fxMerge(m) {
    var p = cellPct(m.idx), color = COLOR_HEX[m.color], big = m.count >= 3;
    var ring = document.createElement("span");
    ring.className = "bm-ring" + (big ? " big" : "");
    ring.style.left = p.x + "%";
    ring.style.top = p.y + "%";
    ring.style.setProperty("--c", color);
    fxEl.appendChild(ring);
    later(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 580);

    var n = Math.min(28, 7 + m.count * 4);
    for (var i = 0; i < n; i++) {
      var s = document.createElement("i");
      s.className = "bm-spark";
      var a = Math.random() * Math.PI * 2;
      var d = 20 + Math.random() * (big ? 66 : 38);
      s.style.left = p.x + "%";
      s.style.top = p.y + "%";
      s.style.setProperty("--c", color);
      s.style.setProperty("--dx", (Math.cos(a) * d).toFixed(1) + "px");
      s.style.setProperty("--dy", (Math.sin(a) * d).toFixed(1) + "px");
      fxEl.appendChild(s);
      (function (node) {
        later(function () { if (node.parentNode) node.parentNode.removeChild(node); }, 660);
      })(s);
    }

    var pop = document.createElement("b");
    pop.className = "bm-pop" + (big ? "" : " small");
    pop.textContent = "+" + fa(m.pts);
    pop.style.left = p.x + "%";
    pop.style.top = (p.y - 4) + "%";
    pop.style.setProperty("--c", color);
    fxEl.appendChild(pop);
    later(function () { if (pop.parentNode) pop.parentNode.removeChild(pop); }, 960);

    if (m.count >= 4) {
      var label = document.createElement("b");
      label.className = "bm-pop small";
      label.textContent = m.count >= 5 ? "ادغام افسانه‌ای!" : "ادغام بزرگ!";
      label.style.direction = isEn() ? "ltr" : "rtl";
      label.style.left = p.x + "%";
      label.style.top = (p.y + 9) + "%";
      label.style.setProperty("--c", "#ffe9a8");
      fxEl.appendChild(label);
      later(function () { if (label.parentNode) label.parentNode.removeChild(label); }, 960);
    }

    if (big) {
      boardEl.classList.remove("shake");
      void boardEl.offsetWidth;
      boardEl.classList.add("shake");
      later(function () { boardEl.classList.remove("shake"); }, 360);
    }
  }
  function fxSpawn(idx, color) {
    var p = cellPct(idx);
    var ring = document.createElement("span");
    ring.className = "bm-ring";
    ring.style.left = p.x + "%";
    ring.style.top = p.y + "%";
    ring.style.width = "13%";
    ring.style.margin = "-6.5% 0 0 -6.5%";
    ring.style.setProperty("--c", COLOR_HEX[color]);
    ring.style.opacity = ".55";
    fxEl.appendChild(ring);
    later(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 580);
  }

  /* ---------------- moves ---------------- */
  function clearHover() {
    for (var i = 0; i < N; i++) cellEls[i].classList.remove("hov", "hgood", "hbad");
  }
  function clearSelectionUI() {
    for (var i = 0; i < N; i++) cellEls[i].classList.remove("sel", "tip", "tgood", "tfree");
  }
  function showSelection(idx) {
    clearSelectionUI();
    var T = board[idx];
    if (!T) return;
    cellEls[idx].classList.add("sel");
    for (var i = 0; i < N; i++) {
      if (i === idx) continue;
      var D = board[i];
      if (D) {
        if (D.color === T.color) cellEls[i].classList.add("tip", "tgood");
      } else {
        var nb = neighbors(i), merge = false;
        for (var k = 0; k < nb.length; k++) {
          var nt = board[nb[k]];
          if (nt && nt.color === T.color) { merge = true; break; }
        }
        cellEls[i].classList.add("tip", merge ? "tgood" : "tfree");
      }
    }
  }

  function tryMove(from, to) {
    if (state.mode !== "play") return false;
    if (from < 0 || to < 0 || from === to || from >= N || to >= N) return false;
    var T = board[from];
    if (!T) return false;
    var D = board[to];
    clearHover();
    clearSelectionUI();
    state.selected = -1;
    if (D && D.color !== T.color) { nudge(); return false; }

    var merged = null, i;
    if (D) {
      // drop straight onto a same-coloured block: merge with its whole group
      var comp = component(to);
      var inComp = comp.indexOf(from) >= 0;
      var cnt = comp.length + (inComp ? 0 : 1);
      var sumL = inComp ? 0 : T.level;
      var maxL = inComp ? 0 : T.level;
      for (i = 0; i < comp.length; i++) {
        var lv = board[comp[i]].level;
        sumL += lv;
        if (lv > maxL) maxL = lv;
      }
      for (i = 0; i < comp.length; i++) board[comp[i]] = null;
      board[from] = null;
      var newLevel = Math.min(MAX_LVL, maxL + 1);
      board[to] = { id: nextId++, color: T.color, level: newLevel, pop: true };
      merged = { count: cnt, level: newLevel, pts: sumL * 10 * cnt, idx: to, color: T.color };
    } else {
      board[from] = null;
      board[to] = T;
      // collect every same-coloured group touching the destination
      var nb = neighbors(to), seen = {}, group = [];
      for (i = 0; i < nb.length; i++) {
        var nt = board[nb[i]];
        if (nt && nt.color === T.color && !seen[nb[i]]) {
          var comp2 = component(nb[i]);
          for (var j = 0; j < comp2.length; j++) {
            if (!seen[comp2[j]]) { seen[comp2[j]] = 1; group.push(comp2[j]); }
          }
        }
      }
      if (group.length) {
        var sumL2 = T.level, maxL2 = T.level;
        for (i = 0; i < group.length; i++) {
          var g = board[group[i]];
          sumL2 += g.level;
          if (g.level > maxL2) maxL2 = g.level;
        }
        var cnt2 = group.length + 1;
        var lvl2 = Math.min(MAX_LVL, maxL2 + 1);
        for (i = 0; i < group.length; i++) board[group[i]] = null;
        board[to] = { id: nextId++, color: T.color, level: lvl2, pop: true };
        merged = { count: cnt2, level: lvl2, pts: sumL2 * 10 * cnt2, idx: to, color: T.color };
      }
    }

    state.moves += 1;
    if (merged) {
      state.score += merged.pts;
      saveBest();
      fxMerge(merged);
      SFX.merge(merged.count, merged.level);
    } else {
      SFX.move();
    }
    renderTiles();

    var sp = spawnTile();
    if (sp >= 0) {
      renderTiles();
      fxSpawn(sp, board[sp].color);
    }
    updateHud();
    setHint(baseHint(), isFull());
    if (!hasMoves()) gameOver();
    return true;
  }

  /* ---------------- flow ---------------- */
  function startGame() {
    clearTimers();
    cancelDrag();
    fxEl.innerHTML = "";
    boardEl.classList.remove("shake");
    state.level = levelNow();
    state.score = 0;
    state.moves = 0;
    state.selected = -1;
    state.bestAtStart = state.best;
    state.newRecord = false;
    state.startedAt = Date.now();
    deal();
    renderTiles();
    hideOverlay();
    state.mode = "play";
    clearHover();
    clearSelectionUI();
    updateHud();
    setHint(baseHint(), isFull());
    SFX.unlock();
    SFX.start();
    if (!hasMoves()) gameOver();
  }
  function gameOver() {
    if (state.mode === "over") return;
    state.mode = "over";
    state.selected = -1;
    clearHover();
    clearSelectionUI();
    saveBest();
    state.newRecord = state.score > state.bestAtStart;
    updateHud();
    SFX.over();
    showOverlay("over");
    setHint("برای بازی دوباره، «بازی مجدد» را بزن");
    if (window.AppStats) {
      window.AppStats.record("blockmerge", "loss", {
        level: state.level,
        duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
        score: state.score,
        scoreLabel: U.fa(state.score) + " امتیاز",
        detail: "امتیاز " + U.fa(state.score)
      });
    }
  }

  /* ---------------- overlay ---------------- */
  function showOverlay(kind) {
    var html = "";
    if (kind === "menu") {
      html =
        '<p class="ov-kicker">بازیخانه</p>' +
        '<h2 class="ov-title">Block Merge</h2>' +
        '<p class="ov-sub">بلوکی را بکش و رها کن؛ اگر کنار بلوک‌های <b>هم‌رنگ</b> بنشیند، همهٔ آن‌ها با هم ادغام می‌شوند و یک بلوک بزرگ‌تر می‌سازند. هر حرکت یک بلوک تازه می‌آورد؛ وقتی جدول پر شود و ادغامی نماند، بازی تمام می‌شود.</p>' +
        '<div class="ov-rules"><span><i>کشیدن</i> به خانهٔ خالی یا بلوک هم‌رنگ</span><span><i>یا</i> بزن روی بلوک، بعد روی مقصد</span><span><i>۳ بلوک یا بیشتر</i> امتیاز ویژه دارد</span></div>' +
        '<div class="ov-score"><div><span>رکورد</span><strong>' + fmt(state.best) + '</strong></div><div><span>جدول</span><strong>۶×۶</strong></div></div>' +
        '<div class="ov-btns"><button class="bm-btn" data-act="start" type="button">شروع بازی</button></div>';
    } else {
      html =
        '<p class="ov-kicker">Game Over</p>' +
        '<h2 class="ov-title">جدول پر شد!</h2>' +
        '<div class="ov-score"><div><span>امتیاز نهایی</span><strong>' + fmt(state.score) + '</strong></div><div><span>رکورد</span><strong>' + fmt(state.best) + '</strong></div></div>' +
        (state.newRecord ? '<p class="ov-record">★ رکورد تازه زدی!</p>' : '') +
        '<p class="ov-sub">' + fa(state.moves) + ' حرکت · ' + fa(countTiles()) + ' بلوک روی جدول</p>' +
        '<div class="ov-btns"><button class="bm-btn" data-act="start" type="button">بازی مجدد</button>' +
        '<button class="bm-btn ghost" data-act="menu" type="button">منوی اصلی</button></div>';
    }
    overlayEl.innerHTML = '<div class="ov-inner">' + html + "</div>";
    overlayEl.classList.add("show");
  }
  function hideOverlay() {
    overlayEl.classList.remove("show");
    overlayEl.innerHTML = "";
  }
  function resetToMenu() {
    clearTimers();
    cancelDrag();
    boardEl.classList.remove("shake");
    state.mode = "menu";
    state.score = 0;
    state.moves = 0;
    state.selected = -1;
    state.startedAt = 0;
    state.newRecord = false;
    state.bestAtStart = state.best;
    state.level = levelNow();
    board = new Array(N).fill(null);
    tileEls.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    tileEls.clear();
    fxEl.innerHTML = "";
    clearHover();
    clearSelectionUI();
    updateHud();
    setHint("برای شروع، دکمهٔ «شروع بازی» را بزن");
    showOverlay("menu");
  }
  overlayEl.addEventListener("click", function (e) {
    if (!isActive()) return;
    var btn = e.target.closest("[data-act]");
    if (!btn) return;
    var act = btn.getAttribute("data-act");
    if (act === "start") startGame();
    else if (act === "menu") resetToMenu();
  });
  /* ---------------- pointer input ---------------- */
  var drag = null;

  function cellAt(x, y) {
    var r = tilesEl.getBoundingClientRect();
    var fx = (x - r.left) / r.width, fy = (y - r.top) / r.height;
    if (fx < 0 || fx >= 1 || fy < 0 || fy >= 1) return -1;
    return Math.floor(fy * SIZE) * SIZE + Math.floor(fx * SIZE);
  }
  function startGhost() {
    var t = board[drag.from];
    if (!t) return;
    var r = tilesEl.getBoundingClientRect();
    var size = r.width / SIZE;
    var g = document.createElement("div");
    g.className = "bm-ghost l" + t.level;
    g.style.width = size + "px";
    g.style.height = size + "px";
    g.style.fontSize = (size * (0.34 + t.level * 0.035)) + "px";
    g.innerHTML = "<div class='bm-body bc" + t.color + "'><span>" + fa(t.level) + "</span></div>";
    document.body.appendChild(g);
    drag.ghost = g;
    drag.size = size;
    var src = tileEls.get(t.id);
    if (src) src.classList.add("dragging");
  }
  function moveGhost(x, y) {
    if (!drag || !drag.ghost) return;
    drag.ghost.style.transform = "translate(" + (x - drag.size / 2) + "px," + (y - drag.size / 2) + "px) scale(1.06)";
  }
  function hoverCell(x, y) {
    if (!drag) return;
    var idx = cellAt(x, y);
    if (idx === drag.hover) return;
    drag.hover = idx;
    clearHover();
    if (idx < 0 || idx === drag.from) return;
    var T = board[drag.from];
    if (!T) return;
    var D = board[idx], cell = cellEls[idx];
    if (D) {
      cell.classList.add("hov", D.color === T.color ? "hgood" : "hbad");
    } else {
      var nb = neighbors(idx), merge = false;
      for (var i = 0; i < nb.length; i++) {
        var nt = board[nb[i]];
        if (nt && nt.color === T.color) { merge = true; break; }
      }
      cell.classList.add("hov");
      if (merge) cell.classList.add("hgood");
    }
  }
  function cancelDrag() {
    if (!drag) return;
    if (drag.ghost && drag.ghost.parentNode) drag.ghost.parentNode.removeChild(drag.ghost);
    tileEls.forEach(function (el) { el.classList.remove("dragging"); });
    clearHover();
    drag = null;
  }

  boardEl.addEventListener("pointerdown", function (e) {
    if (!isActive() || modalOpen() || state.mode !== "play") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    var idx = cellAt(e.clientX, e.clientY);
    if (idx < 0) return;
    e.preventDefault();
    try { boardEl.setPointerCapture(e.pointerId); } catch (err) {}
    if (board[idx]) {
      drag = { pid: e.pointerId, from: idx, x0: e.clientX, y0: e.clientY, moved: false, ghost: null, size: 0, hover: -1 };
    } else {
      drag = null;
      if (state.selected >= 0) {
        var sel = state.selected;
        state.selected = -1;
        clearSelectionUI();
        tryMove(sel, idx);
      }
    }
  });

  boardEl.addEventListener("pointermove", function (e) {
    if (!drag || e.pointerId !== drag.pid) return;
    e.preventDefault();
    var dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved) {
      if (dx * dx + dy * dy < 49) return;
      drag.moved = true;
      state.selected = -1;
      clearSelectionUI();
      startGhost();
      SFX.pick();
    }
    moveGhost(e.clientX, e.clientY);
    hoverCell(e.clientX, e.clientY);
  });

  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.pid) return;
    var d = drag;
    drag = null;
    clearHover();
    if (d.ghost && d.ghost.parentNode) d.ghost.parentNode.removeChild(d.ghost);
    tileEls.forEach(function (el) { el.classList.remove("dragging"); });
    if (cancelled) return;
    if (!d.moved) {
      // tap: select, deselect, or move the previously selected block here
      if (state.selected >= 0 && state.selected !== d.from) {
        var sel = state.selected;
        state.selected = -1;
        clearSelectionUI();
        tryMove(sel, d.from);
      } else if (state.selected === d.from) {
        state.selected = -1;
        clearSelectionUI();
      } else {
        state.selected = d.from;
        showSelection(d.from);
        SFX.pick();
      }
      return;
    }
    var to = cellAt(e.clientX, e.clientY);
    if (to < 0 || to === d.from) return;
    tryMove(d.from, to);
  }
  boardEl.addEventListener("pointerup", function (e) { endDrag(e, false); });
  boardEl.addEventListener("pointercancel", function (e) { endDrag(e, true); });
  boardEl.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  boardEl.addEventListener("dragstart", function (e) { e.preventDefault(); });

  /* ---------------- buttons ---------------- */
  function syncSound() {
    soundBtn.textContent = SFX.isMuted() ? "🔇" : "🔊";
    soundBtn.classList.toggle("off", SFX.isMuted());
  }
  soundBtn.addEventListener("click", function () {
    var m = SFX.toggle();
    soundBtn.textContent = m ? "🔇" : "🔊";
    soundBtn.classList.toggle("off", m);
  });
  restartBtn.addEventListener("click", function () {
    if (!isActive() || modalOpen()) return;
    startGame();
  });
  window.addEventListener("keydown", function (e) {
    if (!isActive() || modalOpen() || isTyping(e)) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === "r" || e.key === "R") {
      if (state.mode === "play" || state.mode === "over") startGame();
    } else if (e.key === "Escape" && state.selected >= 0) {
      state.selected = -1;
      clearSelectionUI();
    }
  });
  window.addEventListener("blur", cancelDrag);
  document.addEventListener("visibilitychange", function () { if (document.hidden) cancelDrag(); });

  /* ---------------- app integration: start / stop / save / resume ---------------- */
  function badSave() {
    return new Error("ذخیرهٔ ادغام بلوک‌ها معتبر نیست");
  }
  function isFiniteNum(v) { return typeof v === "number" && isFinite(v); }
  function isIntIn(v, a, b) { return isFiniteNum(v) && Math.floor(v) === v && v >= a && v <= b; }

  /* اندازهٔ جدول در صفحهٔ بازی: همیشه داخل ارتفاع قابل‌مشاهدهٔ صفحه جا شود */
  var elBmStage = document.querySelector("#game-blockmerge .bm-stage");
  var elBmApp = document.querySelector("#game-blockmerge .bm-app");
  var elBmScreen = document.getElementById("game-blockmerge");
  var BM_STAGE_MIN_W = 140;
  function bmLayoutTop(el) {
    var y = 0;
    while (el) { y += el.offsetTop; el = el.offsetParent; }
    return y;
  }
  function fitStage() {
    if (!elBmStage || !elBmApp) return;
    if (!isActive()) { elBmStage.style.width = ""; return; }
    function measure() {
      var appTop = elBmApp.getBoundingClientRect().top;
      var stageTop = elBmStage.getBoundingClientRect().top;
      var topInApp = Math.max(0, stageTop - appTop);
      var extras = Math.max(0, elBmApp.offsetHeight - topInApp - elBmStage.offsetHeight);
      var maxW = elBmApp.clientWidth || elBmStage.parentNode.clientWidth || 0;
      return { topInApp: topInApp, extras: extras, maxW: maxW, appDocTop: bmLayoutTop(elBmApp) };
    }
    elBmStage.style.width = "";
    var m = measure();
    if (!(m.maxW > 0)) return;
    function widthFor(mm) {
      var avail = window.innerHeight - mm.appDocTop - 8 - mm.topInApp - mm.extras;
      if (!(avail > 0)) return Math.min(BM_STAGE_MIN_W, mm.maxW);
      return Math.max(Math.min(BM_STAGE_MIN_W, mm.maxW), Math.min(mm.maxW, avail, 540));
    }
    elBmStage.style.width = Math.floor(widthFor(m)) + "px";
    /* اگر با باریک‌تر شدن، متن راهنما به خط بعد رفت، یک بار دیگر جبران کن */
    var m2 = measure();
    if (m2.extras > m.extras + 1 || m2.topInApp > m.topInApp + 1) {
      elBmStage.style.width = Math.floor(widthFor(m2)) + "px";
    }
  }
  window.addEventListener("resize", fitStage);
  if (typeof ResizeObserver !== "undefined") {
    try {
      var bmRO = new ResizeObserver(function () { if (isActive()) fitStage(); });
      var bmHeadEl = document.querySelector("#game-blockmerge .game-head");
      var bmHudEl = document.querySelector("#game-blockmerge .bm-hud");
      if (bmHeadEl) bmRO.observe(bmHeadEl);
      if (bmHudEl) bmRO.observe(bmHudEl);
    } catch (err) { /* noop */ }
  }
  if (elBmScreen) {
    elBmScreen.addEventListener("animationend", function (e) {
      if (e.target === elBmScreen && isActive()) fitStage();
    });
  }

  function start() {
    clearTimers();
    cancelDrag();
    fxEl.innerHTML = "";
    boardEl.classList.remove("shake");
    syncSound();
    resetToMenu();
    fitStage();
  }
  function stop() {
    clearTimers();
    cancelDrag();
    boardEl.classList.remove("shake");
    fxEl.innerHTML = "";
  }
  function save() {
    if (state.mode !== "play") return null;
    var cells = [];
    for (var i = 0; i < N; i++) {
      var t = board[i];
      cells.push(t ? { id: t.id, color: t.color, level: t.level } : null);
    }
    return {
      data: {
        board: cells,
        score: state.score,
        moves: state.moves,
        nextId: nextId,
        best: state.best,
        bestAtStart: state.bestAtStart,
        startedAt: state.startedAt,
        level: state.level
      },
      meta: {
        level: state.level,
        summary: "امتیاز " + U.fa(state.score) + " · " + U.fa(state.moves) + " حرکت"
      }
    };
  }
  function resume(data, meta) {
    var d = data && typeof data === "object" ? data : null;
    if (!d) throw badSave();
    meta = meta && typeof meta === "object" ? meta : {};
    var lv = meta.level !== undefined ? Number(meta.level) : Number(d.level);
    if (lv !== 1 && lv !== 2 && lv !== 3) throw badSave();
    if (!Array.isArray(d.board) || d.board.length !== N) throw badSave();
    if (!isIntIn(d.nextId, 1, 100000000)) throw badSave();
    if (!isFiniteNum(d.score) || d.score < 0 || d.score > 99999999) throw badSave();
    if (!isFiniteNum(d.moves) || d.moves < 0 || d.moves > 99999999) throw badSave();
    if (!isFiniteNum(d.best) || d.best < 0 || d.best > 99999999) throw badSave();
    if (!isFiniteNum(d.bestAtStart) || d.bestAtStart < 0 || d.bestAtStart > 99999999) throw badSave();
    if (!isFiniteNum(d.startedAt) || d.startedAt <= 0) throw badSave();
    var seen = {};
    var maxColor = lv === 1 ? COLOR_COUNT - 2 : COLOR_COUNT - 1;
    var cells = new Array(N);
    for (var i = 0; i < N; i++) {
      var raw = d.board[i];
      if (raw === null || raw === undefined) { cells[i] = null; continue; }
      if (typeof raw !== "object") throw badSave();
      if (!isIntIn(raw.id, 1, 100000000) || raw.id >= d.nextId || seen[raw.id]) throw badSave();
      if (!isIntIn(raw.color, 0, maxColor)) throw badSave();
      if (!isIntIn(raw.level, 1, MAX_LVL)) throw badSave();
      seen[raw.id] = 1;
      cells[i] = { id: raw.id, color: raw.color, level: raw.level, pop: false };
    }

    clearTimers();
    cancelDrag();
    boardEl.classList.remove("shake");
    fxEl.innerHTML = "";
    tileEls.forEach(function (el) { if (el.parentNode) el.parentNode.removeChild(el); });
    tileEls.clear();

    board = cells;
    nextId = d.nextId;
    state.level = lv;
    state.mode = "play";
    state.score = d.score;
    state.moves = d.moves;
    state.best = Math.max(d.best, d.score);
    state.bestAtStart = d.bestAtStart;
    state.startedAt = d.startedAt;
    state.newRecord = false;
    state.selected = -1;

    clearHover();
    clearSelectionUI();
    syncSound();
    renderTiles();
    hideOverlay();
    updateHud();
    setHint(baseHint(), isFull());
    fitStage();
    if (!hasMoves()) gameOver();
  }

  window.Games.blockmerge = { start: start, stop: stop, save: save, resume: resume };
})();
