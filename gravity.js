/* ======================= گریویتی ران ======================= */
(function () {
    "use strict";

    const W = 960;
    const H = 540;
    const START_X = 218;
    const R = 15;
    const FINISH = 2400;
    const BASE_SPEED = 178;
    const GRAV = 1980;
    const FLIP_PUSH = 260;
    const LANE_PAD = 12;
    const STUN_TIME = 0.9;
    const INVULN_TIME = 1.5;

    const canvas = document.getElementById("gravityCanvas");
    const ctx = canvas.getContext("2d");
    const statusEl = document.getElementById("gravityStatus");
    const turnEl = document.getElementById("gravityTurn");
    const startBtn = document.getElementById("gravityStart");
    const newBtn = document.getElementById("gravityNew");
    const playersEl = document.getElementById("gravityPlayers");
    const keysEl = document.getElementById("gravityKeys");
    const bestEl = document.getElementById("gravityBest");

    const PALETTE = [
        { hex: "#22d3ee", rgb: "34,211,238", deep: "#0e7490" },
        { hex: "#f472b6", rgb: "244,114,182", deep: "#9d174d" },
        { hex: "#a3e635", rgb: "163,230,53", deep: "#3f6212" },
        { hex: "#fbbf24", rgb: "251,191,36", deep: "#b45309" }
    ];

    const MODE_COUNT = { solo: 1, cpu: 2, duo: 2, trio: 3, quad: 4 };

    const KEYS_BY_MODE = {
        solo: [["Space", "ArrowUp", "ArrowDown", "KeyW", "KeyS"]],
        cpu: [["Space", "ArrowUp", "ArrowDown", "KeyW", "KeyS"], []],
        duo: [["Space"], ["ArrowUp"]],
        trio: [["Space"], ["ArrowUp"], ["KeyA"]],
        quad: [["Space"], ["ArrowUp"], ["KeyA"], ["KeyL"]]
    };

    const KEY_LABELS = ["Space", "↑", "A", "L"];

    const stars = Array.from({ length: 90 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 1.7,
        a: 0.06 + Math.random() * 0.34,
        p: Math.random() * Math.PI * 2
    }));

    const streaks = Array.from({ length: 34 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        len: 24 + Math.random() * 110,
        a: 0.025 + Math.random() * 0.09,
        s: 0.4 + Math.random() * 1.2
    }));

    let state = null;
    let raf = 0;
    let lastT = 0;

    /* ---------- ابزار ---------- */
    function roundRect(c, x, y, w, h, r) {
        c.beginPath();
        c.moveTo(x + r, y);
        c.arcTo(x + w, y, x + w, y + h, r);
        c.arcTo(x + w, y + h, x, y + h, r);
        c.arcTo(x, y + h, x, y, r);
        c.arcTo(x, y, x + w, y, r);
        c.closePath();
    }

    function faTime(t) {
        return U.fa(t.toFixed(1)).replace(".", "٫");
    }

    function meters(px) {
        return U.fa(Math.min(FINISH, Math.max(0, Math.floor(px / 12))));
    }

    function totalMeters() {
        return U.fa(Math.floor(FINISH / 12));
    }

    function readBest() {
        try {
            const v = parseFloat(localStorage.getItem("gravity.best.time"));
            return isNaN(v) ? null : v;
        } catch (err) {
            return null;
        }
    }

    function writeBest(t) {
        try { localStorage.setItem("gravity.best.time", String(t)); } catch (err) { /* noop */ }
    }

    function namesFor(mode) {
        if (mode === "solo") return ["شما"];
        if (mode === "cpu") return ["شما", "کامپیوتر"];
        const n = MODE_COUNT[mode] || 2;
        return Array.from({ length: n }, (v, i) => "بازیکن " + U.fa(i + 1));
    }

    /* ---------- ساخت مسیر ---------- */
    function makeCourse() {
        const list = [];
        let x = 650;
        let side = Math.random() < 0.5 ? 1 : -1;

        while (x < FINISH - 300) {
            list.push({
                x,
                w: 26 + Math.random() * 22,
                side,
                hFrac: 0.28 + Math.random() * 0.16,
                hitAt: -9
            });
            x += 212 + Math.random() * 134;
            if (Math.random() < 0.64) side = -side;
        }

        return list;
    }

    function floorY(p) {
        return p.laneH - LANE_PAD - R;
    }

    function ceilY() {
        return LANE_PAD + R;
    }

    function obstacleRect(o, laneH) {
        const h = o.hFrac * (laneH - LANE_PAD * 2);
        return {
            x: o.x,
            y: o.side === 1 ? laneH - LANE_PAD - h : LANE_PAD,
            w: o.w,
            h
        };
    }

    function circleRect(cx, cy, r, rx, ry, rw, rh) {
        const nx = U.clamp(cx, rx, rx + rw);
        const ny = U.clamp(cy, ry, ry + rh);
        const dx = cx - nx;
        const dy = cy - ny;
        return dx * dx + dy * dy <= r * r;
    }

    /* ---------- ساخت بازیکن‌ها ---------- */
    function buildPlayers(mode, level) {
        const n = MODE_COUNT[mode] || 2;
        const laneH = H / n;
        const names = namesFor(mode);
        const keySets = KEYS_BY_MODE[mode] || KEYS_BY_MODE.duo;
        const players = [];

        for (let i = 0; i < n; i++) {
            const ai = mode === "cpu" && i === 1;
            const keys = ai ? [] : (keySets[i] || []);
            const p = {
                seat: i,
                name: names[i],
                ai,
                level: level || 2,
                keys,
                keyLabel: ai ? "AI" : (KEY_LABELS[i] || ""),
                color: PALETTE[i],
                laneTop: i * laneH,
                laneH,
                dist: 0,
                y: laneH - LANE_PAD - R,
                vy: 0,
                gy: 1,
                surface: 1,
                rot: 0,
                stun: 0,
                invuln: 0,
                hits: 0,
                trail: [],
                finished: false,
                aiTimer: 0.5 + Math.random() * 0.5,
                lastPct: -1,
                lastMeter: "",
                fillEl: null,
                meterEl: null
            };
            players.push(p);
        }

        return players;
    }

    function renderPlayerRows() {
        playersEl.innerHTML = "";
        keysEl.innerHTML = "";

        state.players.forEach(p => {
            const row = document.createElement("div");
            row.className = "gravity-p-row";
            row.style.setProperty("--pc", p.color.hex);
            row.innerHTML =
                '<span class="gravity-p-dot"></span>' +
                '<span class="gravity-p-name">' + p.name + "</span>" +
                '<span class="gravity-p-tag">' + (p.ai ? "هوش مصنوعی" : p.keyLabel) + "</span>" +
                '<span class="gravity-p-meters">۰ م</span>' +
                '<span class="gravity-p-fill"></span>';
            playersEl.appendChild(row);
            p.fillEl = row.querySelector(".gravity-p-fill");
            p.meterEl = row.querySelector(".gravity-p-meters");
            p.rowEl = row;

            if (!p.ai) {
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "gravity-key-btn";
                btn.innerHTML = "<kbd>" + p.keyLabel + "</kbd><span>وارونگی گرانش</span>";
                btn.addEventListener("click", () => {
                    flipPlayer(p);
                    btn.blur();
                });
                keysEl.appendChild(btn);
            }
        });

        if (state.mode === "cpu") {
            const chip = document.createElement("span");
            chip.className = "gravity-ai-chip";
            chip.textContent = "کامپیوتر خودکار بازی می‌کند";
            keysEl.appendChild(chip);
        }

        if (!keysEl.children.length) {
            const chip = document.createElement("span");
            chip.className = "gravity-ai-chip";
            chip.textContent = "روی زمین بازی کلیک کن";
            keysEl.appendChild(chip);
        }
    }

    /* ---------- شروع و پایان ---------- */
    function newGame() {
        const conf = (window.AppSettings && AppSettings.gravity) || { mode: "solo", level: 2 };
        const mode = MODE_COUNT[conf.mode] ? conf.mode : "solo";
        const level = conf.level || 2;

        cancelAnimationFrame(raf);
        raf = 0;

        state = {
            mode,
            level,
            phase: "ready",
            players: buildPlayers(mode, level),
            course: makeCourse(),
            parts: [],
            elapsed: 0,
            countdown: 0,
            shake: 0,
            over: false,
            resultText: "",
            newBest: false,
            best: readBest(),
            lastStatus: "",
            lastTurn: "",
            lastBest: null
        };

        renderPlayerRows();
        updateHud();
        draw();
    }

    function beginRace() {
        if (!state) newGame();

        state.players.forEach(p => {
            p.dist = 0;
            p.y = floorY(p);
            p.vy = 0;
            p.gy = 1;
            p.surface = 1;
            p.rot = 0;
            p.stun = 0;
            p.invuln = 0;
            p.hits = 0;
            p.trail = [];
            p.finished = false;
            p.aiTimer = 0.5 + Math.random() * 0.5;
            p.lastPct = -1;
            p.lastMeter = "";
        });

        state.course = makeCourse();
        state.parts = [];
        state.elapsed = 0;
        state.countdown = 2.4;
        state.shake = 0;
        state.over = false;
        state.phase = "countdown";
        state.resultText = "";

        cancelAnimationFrame(raf);
        lastT = performance.now();
        raf = requestAnimationFrame(loop);
        startBtn.blur();
        updateHud();
    }

    function finishRace(p) {
        if (!state || state.over) return;

        state.over = true;
        state.phase = "over";
        p.finished = true;

        if (state.mode === "solo") {
            const best = state.best;
            state.newBest = !best || state.elapsed < best;
            if (state.newBest) {
                writeBest(state.elapsed);
                state.best = state.elapsed;
            }
            state.resultText = "پایان! زمان شما " + faTime(state.elapsed) + " ثانیه" +
                (state.newBest ? " — رکورد تازه!" : "");
        } else {
            state.resultText = p.name + " برنده شد!";
            state.players.forEach(q => { q.finished = true; });
        }

        if (window.FX && (state.mode !== "cpu" || p.seat === 0)) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("gravity", state.mode === "solo" || p.seat === 0 ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: state.elapsed,
                time: state.elapsed,
                detail: state.resultText
            });
        }

        updateHud();
    }

    function togglePlay() {
        if (!state) return;

        if (state.phase === "ready" || state.phase === "over") {
            beginRace();
            return;
        }

        if (state.phase === "paused") {
            state.phase = "running";
            lastT = performance.now();
            updateHud();
            return;
        }

        if (state.phase === "running" || state.phase === "countdown") {
            state.phase = "paused";
            updateHud();
        }
    }

    /* ---------- ورودی ---------- */
    function doFlip(p) {
        if (!state || !p || p.finished) return;

        p.gy *= -1;
        p.vy = FLIP_PUSH * p.gy;
        p.surface = 0;

        spawnBurst(START_X, p.laneTop + p.y, p.color.rgb, 14, 2.6);
    }

    function flipPlayer(p) {
        if (!state || !p || p.ai || p.finished) return;
        if (state.phase !== "running" || state.countdown > 0) return;

        doFlip(p);
    }

    function aiThink(p, dt) {
        p.aiTimer -= dt;
        if (p.aiTimer > 0) return;

        /* فقط روی سطح تصمیم بگیر؛ وسط پرش تصمیمی لازم نیست */
        if (p.surface !== p.gy) return;

        const look = p.level === 1 ? 105 : p.level === 2 ? 180 : 265;
        const FLIGHT_X = 64;      /* مسافت افقی تقریبی تا فرود روی سطح مقابل */
        const MARGIN = R + 4;

        /* اولین مانع روی سمتی که گرانش به آن سمت است */
        let target = null;
        for (let i = 0; i < state.course.length; i++) {
            const o = state.course[i];
            if (o.x + o.w + MARGIN < p.dist) continue;
            if (o.x > p.dist + look) break;
            if (o.side === p.gy) {
                target = o;
                break;
            }
        }
        if (!target) return;

        /* تا وقتی مانع قبلی (در مسیر پرش) رد نشده، پرش نکن */
        for (let i = 0; i < state.course.length; i++) {
            const o = state.course[i];
            if (o.x > target.x) break;
            if (o.x + o.w + MARGIN > p.dist && o.x < target.x) {
                p.aiTimer = 0.03;
                return;
            }
        }

        /* اگر برای رد کردن مانع دیر شده، پرش بی‌فایده است */
        if (target.x - p.dist < FLIGHT_X + MARGIN) return;

        if (p.level === 1 && Math.random() < 0.3) {
            p.aiTimer = 0.2;
            return;
        }
        doFlip(p);
        p.aiTimer = 0.24 + Math.random() * 0.16;
    }

    document.addEventListener("keydown", e => {
        if (!window.App || App.current !== "gravity") return;

        if (e.code === "KeyP") {
            e.preventDefault();
            togglePlay();
            return;
        }

        if (!state || !state.players || e.repeat) return;

        const p = state.players.find(pl => pl.keys.indexOf(e.code) !== -1);
        if (p) {
            e.preventDefault();
            flipPlayer(p);
        }
    });

    canvas.addEventListener("pointerdown", e => {
        if (!state) return;
        const rect = canvas.getBoundingClientRect();
        const y = (e.clientY - rect.top) * (H / rect.height);

        if (state.players.length === 1 || state.mode === "cpu") {
            flipPlayer(state.players[0]);
            return;
        }

        const lane = U.clamp(Math.floor(y / (H / state.players.length)), 0, state.players.length - 1);
        const p = state.players[lane];
        if (p && !p.ai) flipPlayer(p);
    });

    startBtn.addEventListener("click", () => {
        if (!state) newGame();
        togglePlay();
        startBtn.blur();
    });

    newBtn.addEventListener("click", () => {
        newGame();
        beginRace();
    });

    /* ---------- به‌روزرسانی ---------- */
    function spawnBurst(x, y, rgb, count, power) {
        if (!state) return;
        const n = count || 12;
        const pw = power || 2.6;

        for (let i = 0; i < n; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = pw * (0.35 + Math.random());
            state.parts.push({
                x,
                y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 0.4 + Math.random() * 0.4,
                max: 0.8,
                size: 1.2 + Math.random() * 2.2,
                rgb
            });
        }

        if (state.parts.length > 220) state.parts.splice(0, state.parts.length - 220);
    }

    function landingDust(p, surfaceY) {
        for (let i = 0; i < 7; i++) {
            state.parts.push({
                x: START_X + (Math.random() * 26 - 8),
                y: p.laneTop + surfaceY,
                vx: -0.8 - Math.random() * 2.4,
                vy: (p.gy === 1 ? -1 : 1) * Math.random() * 1.4,
                life: 0.25 + Math.random() * 0.3,
                max: 0.55,
                size: 1 + Math.random() * 2,
                rgb: p.color.rgb
            });
        }
    }

    function checkCollisions(p) {
        for (let i = 0; i < state.course.length; i++) {
            const o = state.course[i];
            if (o.x + o.w < p.dist - R * 2) continue;
            if (o.x > p.dist + R * 2) break;

            const r = obstacleRect(o, p.laneH);
            if (circleRect(p.dist, p.y, R * 0.92, r.x, r.y, r.w, r.h)) {
                p.stun = STUN_TIME;
                p.invuln = INVULN_TIME;
                p.hits++;
                p.dist = Math.max(0, p.dist - 16);
                o.hitAt = state.elapsed;
                state.shake = 10;
                spawnBurst(START_X, p.laneTop + p.y, "255,77,109", 18, 3.4);
                return;
            }
        }
    }

    function update(dt) {
        if (!state) return;

        if (state.phase === "countdown") {
            state.countdown -= dt;

            if (state.countdown <= 0) {
                state.countdown = 0;
                state.phase = "running";
            }

            updateHud();
            return;
        }

        if (state.phase !== "running" || state.over) return;

        state.elapsed += dt;
        state.shake = Math.max(0, state.shake - dt * 34);

        state.players.forEach(p => {
            if (p.finished) return;

            if (p.stun > 0) p.stun = Math.max(0, p.stun - dt);
            if (p.invuln > 0) p.invuln = Math.max(0, p.invuln - dt);

            const speedMul = p.stun > 0 ? 0.28 : 1;
            p.dist += BASE_SPEED * speedMul * dt;

            if (p.ai) aiThink(p, dt);

            p.vy += GRAV * p.gy * dt;
            p.vy = U.clamp(p.vy, -980, 980);
            p.y += p.vy * dt;

            const fy = floorY(p);
            const cy = ceilY();

            if (p.y >= fy) {
                const wasAir = p.surface !== 1;
                const impact = p.vy;
                p.y = fy;
                p.vy = 0;
                p.surface = 1;
                if (wasAir && impact > 180) landingDust(p, fy);
            } else if (p.y <= cy) {
                const wasAir = p.surface !== -1;
                const impact = p.vy;
                p.y = cy;
                p.vy = 0;
                p.surface = -1;
                if (wasAir && impact < -180) landingDust(p, cy);
            } else {
                p.surface = 0;
            }

            const targetRot = p.gy === 1 ? 0 : Math.PI;
            p.rot += (targetRot - p.rot) * Math.min(1, dt * 14);

            p.trail.push({ y: p.y });
            if (p.trail.length > 12) p.trail.shift();

            if (p.invuln <= 0) checkCollisions(p);

            if (p.dist >= FINISH) finishRace(p);
        });

        for (let i = state.parts.length - 1; i >= 0; i--) {
            const part = state.parts[i];
            part.life -= dt;
            if (part.life <= 0) {
                state.parts.splice(i, 1);
                continue;
            }
            part.vx *= 0.97;
            part.vy *= 0.97;
            part.x += part.vx;
            part.y += part.vy;
        }

        updateHud();
    }

    function updateHud() {
        if (!state) return;

        let text;

        if (state.phase === "ready") {
            text = "برای شروع، «شروع مسابقه» را بزن";
        } else if (state.phase === "countdown") {
            text = "آماده باش...";
        } else if (state.phase === "paused") {
            text = "توقف — P یا دکمهٔ ادامه";
        } else if (state.phase === "over") {
            text = state.resultText;
        } else {
            let leader = state.players[0];
            state.players.forEach(p => { if (p.dist > leader.dist) leader = p; });

            if (state.mode === "solo") {
                text = "زمان " + faTime(state.elapsed) + " ثانیه · " +
                    meters(leader.dist) + " از " + totalMeters() + " متر";
            } else {
                text = "صدر: " + leader.name + " · " + meters(leader.dist) + " از " + totalMeters() + " متر";
            }
        }

        if (text !== state.lastStatus) {
            state.lastStatus = text;
            statusEl.textContent = text;
        }

        const turnText = state.phase === "ready" ? "آمادهٔ شروع"
            : state.phase === "countdown" ? "شمارش معکوس"
            : state.phase === "paused" ? "توقف"
            : state.phase === "over" ? (state.mode === "solo" ? "پایان مسابقه" : "برندهٔ مسابقه")
            : state.mode === "cpu" ? "شما در برابر کامپیوتر"
            : state.mode === "solo" ? "مسابقهٔ تک‌نفره"
            : "مسابقهٔ " + U.fa(state.players.length) + " نفره";

        if (turnText !== state.lastTurn) {
            state.lastTurn = turnText;
            turnEl.textContent = turnText;
        }

        startBtn.textContent = state.phase === "running" ? "توقف (P)" :
            state.phase === "paused" ? "ادامه (P)" : "شروع مسابقه";

        if (state.lastBest !== state.best) {
            state.lastBest = state.best;
            bestEl.textContent = state.best ? faTime(state.best) + " ثانیه" : "—";
        }

        state.players.forEach(p => {
            const pct = Math.round((p.dist / FINISH) * 100);
            if (p.fillEl && pct !== p.lastPct) {
                p.lastPct = pct;
                p.fillEl.style.width = pct + "%";
            }
            const m = meters(p.dist) + " م";
            if (p.meterEl && m !== p.lastMeter) {
                p.lastMeter = m;
                p.meterEl.textContent = m;
            }
        });
    }

    /* ---------- رسم ---------- */
    function drawBackground(now) {
        const avg = state.players.reduce((s, p) => s + p.dist, 0) / state.players.length;

        const sky = ctx.createLinearGradient(0, 0, 0, H);
        sky.addColorStop(0, "#060a18");
        sky.addColorStop(0.45, "#0a1028");
        sky.addColorStop(1, "#04060f");
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, W, H);

        ctx.save();
        ctx.globalCompositeOperation = "lighter";

        const nebula = ctx.createRadialGradient(W * 0.72, H * 0.18, 20, W * 0.72, H * 0.18, W * 0.55);
        nebula.addColorStop(0, "rgba(124,108,255,.20)");
        nebula.addColorStop(0.5, "rgba(34,211,238,.06)");
        nebula.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = nebula;
        ctx.fillRect(0, 0, W, H);

        const nebula2 = ctx.createRadialGradient(W * 0.2, H * 0.9, 10, W * 0.2, H * 0.9, W * 0.42);
        nebula2.addColorStop(0, "rgba(244,114,182,.12)");
        nebula2.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = nebula2;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        stars.forEach(s => {
            const sx = ((s.x - avg * 0.025) % W + W) % W;
            ctx.globalAlpha = s.a * (0.55 + 0.45 * Math.sin(now * 0.0011 + s.p));
            ctx.fillStyle = "#dbe4ff";
            ctx.beginPath();
            ctx.arc(sx, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        streaks.forEach(s => {
            const sx = ((s.x - avg * 0.55 * s.s) % (W + 240) + W + 240) % (W + 240) - 120;
            const grad = ctx.createLinearGradient(sx, s.y, sx + s.len, s.y);
            grad.addColorStop(0, "rgba(120,200,255,0)");
            grad.addColorStop(0.5, "rgba(120,200,255," + s.a + ")");
            grad.addColorStop(1, "rgba(120,200,255,0)");
            ctx.strokeStyle = grad;
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(sx, s.y);
            ctx.lineTo(sx + s.len, s.y);
            ctx.stroke();
        });
        ctx.restore();
    }

    function drawLane(p, now) {
        const top = p.laneTop;
        const lh = p.laneH;
        const camera = p.dist - START_X;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, top, W, lh);
        ctx.clip();

        /* پنل شیشه‌ای */
        const panel = ctx.createLinearGradient(0, top, 0, top + lh);
        panel.addColorStop(0, "rgba(10,17,36,.82)");
        panel.addColorStop(0.5, "rgba(6,10,24,.72)");
        panel.addColorStop(1, "rgba(10,17,36,.82)");
        ctx.fillStyle = panel;
        ctx.fillRect(0, top, W, lh);

        const tint = ctx.createRadialGradient(70, top + lh / 2, 10, 70, top + lh / 2, W * 0.5);
        tint.addColorStop(0, "rgba(" + p.color.rgb + ",.09)");
        tint.addColorStop(1, "rgba(" + p.color.rgb + ",0)");
        ctx.fillStyle = tint;
        ctx.fillRect(0, top, W, lh);

        /* شبکهٔ متحرک */
        const off = -((camera * 0.7) % 92);
        ctx.strokeStyle = "rgba(255,255,255,.035)";
        ctx.lineWidth = 1;
        for (let x = off; x < W + 92; x += 92) {
            ctx.beginPath();
            ctx.moveTo(x, top);
            ctx.lineTo(x, top + lh);
            ctx.stroke();
        }

        ctx.setLineDash([4, 12]);
        ctx.strokeStyle = "rgba(255,255,255,.04)";
        ctx.beginPath();
        ctx.moveTo(0, top + lh / 2);
        ctx.lineTo(W, top + lh / 2);
        ctx.stroke();
        ctx.setLineDash([]);

        /* ریل‌های بالا و پایین */
        const activeTop = p.gy === -1;
        function rail(y, active) {
            ctx.strokeStyle = "rgba(" + p.color.rgb + "," + (active ? 0.95 : 0.2) + ")";
            ctx.lineWidth = active ? 3 : 1.5;
            ctx.shadowColor = "rgba(" + p.color.rgb + "," + (active ? 0.9 : 0.25) + ")";
            ctx.shadowBlur = active ? 18 : 4;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
            ctx.stroke();
            ctx.shadowBlur = 0;
        }
        rail(top + 2, activeTop);
        rail(top + lh - 2, !activeTop);

        /* موانع */
        for (let i = 0; i < state.course.length; i++) {
            const o = state.course[i];
            if (o.x + o.w < camera - 20) continue;
            if (o.x > camera + W + 40) break;

            const sx = o.x - camera;
            const r = obstacleRect(o, lh);
            const h = r.h;
            const baseY = top + (o.side === 1 ? r.y + h : r.y);
            const tipY = top + (o.side === 1 ? r.y : r.y + h);
            const flash = state.elapsed - o.hitAt < 0.28;
            const spikes = Math.max(2, Math.round(o.w / 13));
            const sw = o.w / spikes;

            ctx.save();
            ctx.shadowColor = flash ? "rgba(255,255,255,.95)" : "rgba(255,77,109,.85)";
            ctx.shadowBlur = flash ? 20 : 12;

            for (let s = 0; s < spikes; s++) {
                const x0 = sx + s * sw;
                const grad = ctx.createLinearGradient(x0, baseY, x0, tipY);
                if (flash) {
                    grad.addColorStop(0, "rgba(255,255,255,.95)");
                    grad.addColorStop(1, "rgba(255,180,190,.9)");
                } else {
                    grad.addColorStop(0, "#ff4d6d");
                    grad.addColorStop(1, "#8f1230");
                }
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(x0, baseY);
                ctx.lineTo(x0 + sw, baseY);
                ctx.lineTo(x0 + sw / 2, tipY);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = "rgba(255,255,255,.45)";
                ctx.lineWidth = 1;
                ctx.stroke();
            }

            ctx.restore();

            ctx.strokeStyle = "rgba(255,255,255,.4)";
            ctx.lineWidth = 1.4;
            ctx.beginPath();
            ctx.moveTo(sx, baseY);
            ctx.lineTo(sx + o.w, baseY);
            ctx.stroke();
        }

        /* خط پایان */
        const finishX = FINISH - camera;
        if (finishX > -40 && finishX < W + 40) {
            ctx.save();
            ctx.shadowColor = "rgba(255,255,255,.9)";
            ctx.shadowBlur = 22;
            for (let y = top; y < top + lh; y += 14) {
                const idx = Math.floor((y - top) / 14);
                for (let c = 0; c < 2; c++) {
                    ctx.fillStyle = (idx + c) % 2 === 0 ? "rgba(255,255,255,.9)" : "rgba(8,12,24,.9)";
                    ctx.fillRect(finishX + c * 9, y, 9, Math.min(14, top + lh - y));
                }
            }
            ctx.restore();
        }

        /* دنبالهٔ بازیکن */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < p.trail.length; i++) {
            const k = (i + 1) / p.trail.length;
            const t = p.trail[i];
            const tx = START_X - (p.trail.length - i) * 7;
            ctx.globalAlpha = k * 0.18;
            ctx.fillStyle = p.color.hex;
            ctx.beginPath();
            ctx.arc(tx, top + t.y, R * (0.25 + k * 0.55), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();

        /* بازیکن */
        const px = START_X;
        const py = top + p.y;
        const fy = top + floorY(p) + R + 4;
        const cy = top + ceilY() - R - 4;
        const shadowY = p.gy === 1 ? fy : cy;

        ctx.save();
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.ellipse(px, shadowY, 20, 5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        const flicker = p.invuln > 0 && p.stun <= 0 ? 0.55 + 0.35 * Math.sin(now * 0.045) : 1;
        ctx.globalAlpha = flicker;

        const aura = ctx.createRadialGradient(px, py, 2, px, py, R * 3.4);
        aura.addColorStop(0, "rgba(" + p.color.rgb + ",.4)");
        aura.addColorStop(0.55, "rgba(" + p.color.rgb + ",.08)");
        aura.addColorStop(1, "rgba(" + p.color.rgb + ",0)");
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(px, py, R * 3.4, 0, Math.PI * 2);
        ctx.fill();

        ctx.translate(px, py);
        ctx.rotate(p.rot);

        /* پاها */
        const runPhase = Math.sin(state.elapsed * 20 + p.seat);
        ctx.strokeStyle = p.color.deep;
        ctx.lineWidth = 3.4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(-4, R * 0.55);
        ctx.lineTo(-7 + runPhase * 2.5, R + 4);
        ctx.moveTo(5, R * 0.55);
        ctx.lineTo(7 - runPhase * 2.5, R + 4);
        ctx.stroke();

        /* بدن */
        ctx.shadowColor = "rgba(" + p.color.rgb + ",.95)";
        ctx.shadowBlur = 20;
        const body = ctx.createRadialGradient(-R * 0.35, -R * 0.4, 1, 0, 0, R * 1.2);
        body.addColorStop(0, "#ffffff");
        body.addColorStop(0.28, p.color.hex);
        body.addColorStop(1, p.color.deep);
        ctx.fillStyle = body;
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.08, R, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.shadowBlur = 0;

        ctx.strokeStyle = "rgba(255,255,255,.85)";
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(0, 0, R * 1.08, R, 0, 0, Math.PI * 2);
        ctx.stroke();

        /* چشم‌ها */
        ctx.fillStyle = "rgba(5,10,20,.88)";
        ctx.beginPath();
        ctx.arc(R * 0.34, -R * 0.26, 2.6, 0, Math.PI * 2);
        ctx.arc(R * 0.34, R * 0.22, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(R * 0.4, -R * 0.3, 1.1, 0, Math.PI * 2);
        ctx.arc(R * 0.4, R * 0.18, 1.1, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        /* شتاب/گیجی */
        if (p.stun > 0) {
            ctx.save();
            ctx.fillStyle = "rgba(255,255,255,.9)";
            ctx.font = "bold 13px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("✦ ✧ ✦", px, py - R - 12);
            ctx.restore();
        }

        /* ذرات این بازی */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < state.parts.length; i++) {
            const part = state.parts[i];
            if (part.y < top - 30 || part.y > top + lh + 30) continue;

            const k = Math.max(0, part.life / part.max);
            ctx.fillStyle = "rgba(" + part.rgb + "," + (0.9 * k).toFixed(3) + ")";
            ctx.beginPath();
            ctx.arc(part.x, part.y, part.size * k + 0.4, 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        ctx.restore();

        /* برچسب و نوار پیشرفت */
        const bx = 14;
        const by = top + 5;
        ctx.fillStyle = "rgba(255,255,255,.08)";
        roundRect(ctx, bx, by, W - 28, 3, 2);
        ctx.fill();

        ctx.save();
        ctx.shadowColor = "rgba(" + p.color.rgb + ",.9)";
        ctx.shadowBlur = 10;
        ctx.fillStyle = p.color.hex;
        roundRect(ctx, bx, by, Math.max(2, (W - 28) * (p.dist / FINISH)), 3, 2);
        ctx.fill();
        ctx.restore();

        ctx.save();
        ctx.fillStyle = "rgba(6,10,22,.78)";
        ctx.beginPath();
        ctx.arc(24, top + 20, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = p.color.hex;
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.fillStyle = p.color.hex;
        ctx.font = "bold 11px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(p.ai ? "AI" : U.fa(p.seat + 1), 24, top + 20);

        const arrow = p.gy === 1 ? "↓" : "↑";
        ctx.fillStyle = "rgba(" + p.color.rgb + ",.9)";
        ctx.font = "bold 13px Tahoma, sans-serif";
        ctx.textAlign = "left";
        ctx.fillText(arrow, 39, top + 20);
        ctx.restore();
    }

    function drawOverlay(now) {
        if (!state) return;

        const midX = W / 2;
        const midY = H / 2;

        if (state.phase === "ready" || state.phase === "paused" || state.phase === "over") {
            ctx.fillStyle = state.phase === "over" ? "rgba(3,5,12,.72)" : "rgba(3,5,12,.6)";
            ctx.fillRect(0, 0, W, H);

            ctx.save();
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";

            if (state.phase === "ready") {
                ctx.fillStyle = "#fff";
                ctx.shadowColor = "rgba(34,211,238,.65)";
                ctx.shadowBlur = 30;
                ctx.font = "bold 46px Tahoma, sans-serif";
                ctx.fillText("گریویتی ران", midX, midY - 58);
                ctx.shadowBlur = 0;

                ctx.fillStyle = "rgba(220,230,255,.8)";
                ctx.font = "bold 20px Tahoma, sans-serif";
                ctx.fillText("با تغییر گرانش، از سقف و کف عبور کن", midX, midY - 8);

                ctx.fillStyle = "rgba(150,163,196,.9)";
                ctx.font = "16px Tahoma, sans-serif";
                ctx.fillText("Space / ↑ / ↓  برای وارونه کردن گرانش", midX, midY + 34);
                ctx.fillText("روی زمین بازی هم می‌توانی کلیک کنی", midX, midY + 62);
            } else if (state.phase === "paused") {
                ctx.fillStyle = "#fff";
                ctx.shadowColor = "rgba(251,191,36,.6)";
                ctx.shadowBlur = 24;
                ctx.font = "bold 54px Tahoma, sans-serif";
                ctx.fillText("توقف", midX, midY - 14);
                ctx.shadowBlur = 0;

                ctx.fillStyle = "rgba(210,220,245,.8)";
                ctx.font = "18px Tahoma, sans-serif";
                ctx.fillText("برای ادامه، دکمهٔ شروع یا کلید P را بزن", midX, midY + 46);
            } else {
                ctx.fillStyle = "#fff";
                ctx.shadowColor = "rgba(251,191,36,.7)";
                ctx.shadowBlur = 30;
                ctx.font = "bold 44px Tahoma, sans-serif";
                ctx.fillText("🏆 " + state.resultText, midX, midY - 44);
                ctx.shadowBlur = 0;

                ctx.fillStyle = "rgba(210,220,245,.82)";
                ctx.font = "18px Tahoma, sans-serif";
                ctx.fillText("برای بازی دوباره «بازی جدید» را بزن", midX, midY + 18);
                ctx.fillStyle = "rgba(150,163,196,.8)";
                ctx.font = "15px Tahoma, sans-serif";
                ctx.fillText("تحمل برخورد: " + U.fa(state.players.map(p => p.hits).reduce((a, b) => a + b, 0)) + " برخورد", midX, midY + 52);
            }

            ctx.restore();
            return;
        }

        if (state.phase === "countdown") {
            ctx.fillStyle = "rgba(3,5,12,.45)";
            ctx.fillRect(0, 0, W, H);

            const n = Math.ceil(state.countdown);
            const label = n > 0 ? U.fa(n) : "برو!";
            const pulse = 1 + 0.06 * Math.sin(now * 0.012);

            ctx.save();
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.translate(midX, midY);
            ctx.scale(pulse, pulse);
            ctx.fillStyle = "#fff";
            ctx.shadowColor = "rgba(34,211,238,.8)";
            ctx.shadowBlur = 40;
            ctx.font = "bold 120px Tahoma, sans-serif";
            ctx.fillText(label, 0, 0);
            ctx.restore();

            ctx.save();
            ctx.textAlign = "center";
            ctx.fillStyle = "rgba(210,220,245,.75)";
            ctx.font = "18px Tahoma, sans-serif";
            ctx.fillText("آماده باش...", midX, midY + 100);
            ctx.restore();
        }
    }

    function draw() {
        if (!state) return;

        const now = performance.now();
        const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;
        const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake : 0;

        ctx.fillStyle = "#05080f";
        ctx.fillRect(0, 0, W, H);

        ctx.save();
        ctx.translate(shakeX, shakeY);

        drawBackground(now);
        state.players.forEach(p => drawLane(p, now));

        /* جداکننده‌های درخشان */
        state.players.forEach((p, i) => {
            if (i === 0) return;
            ctx.strokeStyle = "rgba(255,255,255,.08)";
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.moveTo(0, p.laneTop);
            ctx.lineTo(W, p.laneTop);
            ctx.stroke();
        });

        drawOverlay(now);

        /* وینیت */
        const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, W * 0.72);
        vig.addColorStop(0, "rgba(0,0,0,0)");
        vig.addColorStop(1, "rgba(0,0,0,.42)");
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, W, H);

        ctx.restore();
    }

    /* ---------- حلقه ---------- */
    function loop(ts) {
        if (!state) return;

        const dt = Math.min(0.034, Math.max(0.0005, (ts - lastT) / 1000 || 0.016));
        lastT = ts;

        if (state.phase !== "paused") update(dt);
        draw();

        if (state.phase === "running" || state.phase === "countdown" || state.phase === "paused") {
            raf = requestAnimationFrame(loop);
        } else {
            raf = 0;
        }
    }

    /* ---------- اتصال به اپ ---------- */
    window.Games.gravity = {
        start() {
            newGame();
        },
        stop() {
            cancelAnimationFrame(raf);
            raf = 0;
            state = null;
        },
        save() {
            if (!state || state.over || state.phase === "ready") return null;
            const players = state.players.map(p => ({
                dist: p.dist,
                y: p.y,
                vy: p.vy,
                gy: p.gy,
                surface: p.surface,
                rot: p.rot,
                stun: p.stun,
                invuln: p.invuln,
                hits: p.hits,
                finished: !!p.finished,
                aiTimer: p.aiTimer
            }));
            const course = state.course.map(o => ({
                x: o.x, w: o.w, side: o.side, hFrac: o.hFrac, hitAt: o.hitAt
            }));
            const secs = faTime(state.elapsed);
            let summary;
            if (state.mode === "solo") {
                summary = "زمان " + secs + " ثانیه · " + meters(state.players[0].dist) + " از " + totalMeters() + " متر";
            } else {
                let leader = state.players[0];
                state.players.forEach(p => { if (p.dist > leader.dist) leader = p; });
                summary = "صدر: " + leader.name + " · " + meters(leader.dist) + " از " + totalMeters() + " متر";
            }
            return {
                data: {
                    phase: state.phase,
                    players: players,
                    course: course,
                    elapsed: state.elapsed,
                    countdown: state.countdown
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: summary
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.players) || !Array.isArray(d.course)) {
                throw new Error("ذخیرهٔ گریویتی ران معتبر نیست");
            }
            meta = meta || {};
            const mode = MODE_COUNT[meta.mode] ? meta.mode : "duo";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const count = MODE_COUNT[mode];
            if (d.players.length !== count) throw new Error("ذخیرهٔ گریویتی ران معتبر نیست");

            const numIn = (v, lo, hi, fallback) => {
                const n = Number(v);
                return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
            };
            const savedPhase = d.phase === "countdown" || d.phase === "running" || d.phase === "paused" ? d.phase : null;
            if (!savedPhase) throw new Error("ذخیرهٔ گریویتی ران معتبر نیست");

            const players = buildPlayers(mode, level);
            d.players.forEach((raw, i) => {
                if (!raw || typeof raw !== "object") throw new Error("ذخیرهٔ گریویتی ران معتبر نیست");
                const p = players[i];
                p.dist = numIn(raw.dist, 0, FINISH - 0.01, 0);
                p.y = numIn(raw.y, 0, p.laneH, floorY(p));
                p.vy = numIn(raw.vy, -1000, 1000, 0);
                p.gy = raw.gy === -1 ? -1 : 1;
                p.surface = raw.surface === -1 || raw.surface === 1 ? raw.surface : 0;
                p.rot = numIn(raw.rot, -10, 10, 0);
                p.stun = numIn(raw.stun, 0, STUN_TIME, 0);
                p.invuln = numIn(raw.invuln, 0, INVULN_TIME, 0);
                p.hits = Math.max(0, Math.min(9999, Math.floor(Number(raw.hits) || 0)));
                p.finished = !!raw.finished;
                p.aiTimer = numIn(raw.aiTimer, 0, 10, 0.6);
                p.trail = [];
                p.lastPct = -1;
                p.lastMeter = "";
            });

            const course = d.course.slice(0, 80).map(o => {
                if (!o || typeof o !== "object") throw new Error("ذخیرهٔ گریویتی ران معتبر نیست");
                const x = Number(o.x), w = Number(o.w), hFrac = Number(o.hFrac);
                const side = o.side === -1 ? -1 : 1;
                if (!Number.isFinite(x) || !Number.isFinite(w) || !Number.isFinite(hFrac)) {
                    throw new Error("ذخیرهٔ گریویتی ران معتبر نیست");
                }
                return {
                    x: Math.max(0, Math.min(FINISH + 400, x)),
                    w: Math.max(8, Math.min(90, w)),
                    side: side,
                    hFrac: Math.max(0.08, Math.min(0.7, hFrac)),
                    hitAt: Number.isFinite(Number(o.hitAt)) ? Number(o.hitAt) : -9
                };
            }).sort((a, b) => a.x - b.x);

            cancelAnimationFrame(raf);
            const elapsed = numIn(d.elapsed, 0, 36000, 0);
            let countdown = numIn(d.countdown, 0, 3, 0);
            let phase = savedPhase;
            if (phase === "countdown" && countdown <= 0.02) phase = "running";

            state = {
                mode: mode,
                level: level,
                phase: phase,
                players: players,
                course: course,
                parts: [],
                elapsed: elapsed,
                countdown: countdown,
                shake: 0,
                over: false,
                resultText: "",
                newBest: false,
                best: readBest(),
                lastStatus: "",
                lastTurn: "",
                lastBest: null
            };
            renderPlayerRows();
            updateHud();
            draw();
            if (phase === "running" || phase === "countdown" || phase === "paused") {
                lastT = performance.now();
                raf = requestAnimationFrame(loop);
            }
        }
    };
})();
