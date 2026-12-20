/* ======================= مسابقهٔ سرعت — جادهٔ بی‌پایان ======================= */
(function () {
    "use strict";

    const W = 960;
    const H = 540;
    const ROAD_LEFT = 170;
    const ROAD_RIGHT = 790;
    const ROAD_W = ROAD_RIGHT - ROAD_LEFT;
    const ROAD_CENTER = (ROAD_LEFT + ROAD_RIGHT) / 2;
    const INNER_LEFT = ROAD_LEFT + 38;
    const INNER_RIGHT = ROAD_RIGHT - 38;
    const LANE_XS = [0, 1, 2, 3].map(k => ROAD_LEFT + ROAD_W * ((k + 0.5) / 4));
    const PLAYER_Y = 430;
    const PPM = 1.8;
    const RACE_TIME = 75;
    const CHECKPOINT = 500;
    const CAR_W = 64;
    const CAR_H = 104;
    const SAVE_VERSION = 2;
    const BEST_KEY = "arena.racing.bestDistance";
    const LEVEL_NAMES = { 1: "آسان", 2: "متوسط", 3: "سخت" };
    const PLAYER_SPEED = { 1: 64, 2: 68, 3: 72 };
    const AI_SPEED = {
        1: { base: 60.8, spread: 2.0 },
        2: { base: 66.2, spread: 2.6 },
        3: { base: 70.6, spread: 3.0 }
    };
    /* رقابت نزدیک: کامپیوترِ عقب‌مانده کمی گاز بیشتری می‌دهد و کامپیوترِ جلوتر کمی ملایم‌تر می‌راند */
    const RUBBER = {
        1: { up: 0.035, down: 0.02 },
        2: { up: 0.07, down: 0.045 },
        3: { up: 0.10, down: 0.07 }
    };
    const AI_SKILL = {
        1: { react: 0.22, look: 0.82, lat: 370 },
        2: { react: 0.13, look: 1.0, lat: 420 },
        3: { react: 0.07, look: 1.2, lat: 470 }
    };

    const canvas = document.getElementById("racingCanvas");
    const ctx = canvas.getContext("2d");
    const turnEl = document.getElementById("racingTurn");
    const statusEl = document.getElementById("racingStatus");
    const timeEl = document.getElementById("racingTime");
    const distanceEl = document.getElementById("racingDistance");
    const speedEl = document.getElementById("racingSpeed");
    const placeEl = document.getElementById("racingPlace");
    const bestEl = document.getElementById("racingBest");
    const standingsEl = document.getElementById("racingStandings");
    const startBtn = document.getElementById("racingStart");
    const newBtn = document.getElementById("racingNew");
    const leftBtn = document.getElementById("racingLeft");
    const rightBtn = document.getElementById("racingRight");
    const viewEl = document.querySelector(".racing-view");

    const RACER_COLORS = ["#8b7bff", "#f472b6", "#fbbf24", "#34d399"];
    const TRAFFIC_COLORS = ["#94a3b8", "#60a5fa", "#fb923c", "#a78bfa", "#2dd4bf", "#f87171"];

    let state = null;
    let raf = 0;
    let keys = new Set();
    let hudTick = 0;

    function fmtTime(sec) {
        if (!Number.isFinite(sec)) return "—";
        const v = Math.max(0, sec);
        const m = Math.floor(v / 60);
        const s = Math.floor(v % 60);
        const tenth = Math.floor((v * 10) % 10);
        return U.fa(m) + ":" + U.fa(String(s).padStart(2, "0")) + "." + U.fa(tenth);
    }

    function readBestAll() {
        try {
            const raw = JSON.parse(localStorage.getItem(BEST_KEY) || "{}");
            return raw && typeof raw === "object" ? raw : {};
        } catch (err) {
            return {};
        }
    }

    function saveBestAll(obj) {
        try { localStorage.setItem(BEST_KEY, JSON.stringify(obj)); } catch (err) { /* noop */ }
    }

    function currentBest(level) {
        const all = readBestAll();
        return Number.isFinite(all[level]) && all[level] > 0 ? all[level] : null;
    }

    function bestLabel(level) {
        const best = currentBest(level);
        return best ? U.fa(Math.round(best)) + " متر" : "—";
    }

    function screenY(dist, camera) {
        return PLAYER_Y - (dist - camera) * PPM;
    }

    function computeCamera() {
        const humans = state.racers.filter(r => !r.isAi);
        if (humans.length <= 1) return humans[0] ? humans[0].dist : 0;
        return humans.reduce((sum, r) => sum + r.dist, 0) / humans.length;
    }

    function standings() {
        return state.racers.slice().sort((a, b) => (b.dist - a.dist) || (a.seat - b.seat));
    }

    /* ---------- ترافیک بی‌پایان ---------- */
    function spawnProgress(dist) {
        return Math.max(0, Math.min(1, dist / 5000));
    }

    function blockLenFor(level) {
        return level === 1 ? 5 : level === 2 ? 4 : 3;
    }

    function spacingFor(level, dist) {
        const base = level === 1 ? 120 : level === 2 ? 108 : 94;
        /* هرچه دورتر می‌رویم ترافیک فشرده‌تر و مسابقه پرهیجان‌تر می‌شود */
        return base * (1 - 0.22 * spawnProgress(dist));
    }

    function spawnTraffic() {
        if (!state) return;
        let front = 0;
        state.racers.forEach(r => { if (r.dist > front) front = r.dist; });
        const horizon = front + 520;
        let guard = 0;
        while (state.nextSpawn < horizon && guard++ < 120) {
            const d = state.nextSpawn;
            const p = spawnProgress(d);
            const spacing = spacingFor(state.level, d) * (0.88 + Math.random() * 0.24);

            /* ترافیک در قالب «دسته‌های» هم‌سرعت ساخته می‌شود: هر دسته یک خط باز دارد
               و ماشین‌هایش تقریباً با هم حرکت می‌کنند تا جلوی بازیکن دیوار چهارتایی ساخته نشود.
               خط بازِ دستهٔ تازه در ایستگاه‌های قبلی هم خالی بوده است. */
            if (state.blockLeft <= 0) {
                const old = state.openLane;
                const last = state.lastLanes || [];
                const prev = (state.prevLanes || []).concat(last);
                let pool = [0, 1, 2, 3].filter(l => l !== old && prev.indexOf(l) === -1);
                if (!pool.length) pool = [0, 1, 2, 3].filter(l => l !== old && last.indexOf(l) === -1);
                if (!pool.length) pool = [0, 1, 2, 3].filter(l => l !== old);
                state.openLane = U.pick(pool);
                state.blockLeft = blockLenFor(state.level);
                state.blockSpeed = 21 + Math.random() * 6 + (state.level - 1) * 1.5 + p * 2.5;
            }
            const free = [0, 1, 2, 3].filter(l => l !== state.openLane);
            const laneIdx = U.pick(free);
            const jitter = Math.random() * 24 - 12;
            const blockSpeed = state.blockSpeed;

            const addCar = (lane, extra) => {
                state.traffic.push({
                    dist: d + extra + (Math.random() * 16 - 8),
                    x: U.clamp(LANE_XS[lane] + jitter + (Math.random() * 14 - 7), INNER_LEFT, INNER_RIGHT),
                    speed: blockSpeed + (Math.random() * 1.0 - 0.5),
                    color: U.pick(TRAFFIC_COLORS)
                });
            };
            addCar(laneIdx, 0);
            const pairChance = state.level === 1 ? 0.02 + 0.05 * p : state.level === 2 ? 0.08 + 0.08 * p : 0.16 + 0.10 * p;
            let usedPair = -1;
            if (Math.random() < pairChance) {
                usedPair = U.pick(free.filter(l => l !== laneIdx));
                addCar(usedPair, 10);
            }
            state.prevLanes = (state.lastLanes || []).slice();
            state.lastLanes = usedPair >= 0 ? [laneIdx, usedPair] : [laneIdx];
            state.blockLeft--;
            state.nextSpawn = d + spacing;
        }
    }

    function pruneTraffic() {
        if (!state || !state.traffic.length) return;
        let minHuman = Infinity;
        state.racers.forEach(r => { if (!r.isAi && r.dist < minHuman) minHuman = r.dist; });
        if (!Number.isFinite(minHuman)) return;
        const cut = minHuman - 150;
        if (state.traffic[0].dist < cut) {
            state.traffic = state.traffic.filter(t => t.dist >= cut);
        }
    }

    /* ---------- ساخت راننده‌ها ---------- */
    function buildRacers(mode, level) {
        const n = mode === "solo" ? 1 : mode === "duo" ? 2 : 4;
        const basePlayer = PLAYER_SPEED[level];
        const ai = AI_SPEED[level];
        const racers = [];
        for (let i = 0; i < n; i++) {
            const isAi = mode === "cpu" && i > 0;
            const laneX = ROAD_LEFT + ROAD_W * ((i + 0.5) / n);
            let name;
            if (i === 0) name = mode === "duo" ? "بازیکن ۱" : "شما";
            else if (mode === "duo") name = "بازیکن ۲";
            else name = "رقیب " + U.fa(i);
            const maxSpeed = isAi ? ai.base + Math.random() * ai.spread : basePlayer;
            racers.push({
                seat: i,
                name: name,
                isAi: isAi,
                x: laneX,
                laneX: laneX,
                dist: 0,
                speed: 0,
                maxSpeed: maxSpeed,
                pace: maxSpeed,
                invuln: 0,
                targetX: laneX,
                think: 0,
                color: RACER_COLORS[i % RACER_COLORS.length]
            });
        }
        return racers;
    }

    function releaseHolds() {
        [leftBtn, rightBtn].forEach(btn => { if (btn) btn.classList.remove("held"); });
    }

    function syncStartBtn() {
        if (!startBtn || !state) return;
        const phase = state.phase;
        startBtn.disabled = phase === "running";
        startBtn.textContent = phase === "paused" ? "ادامهٔ مسابقه"
            : phase === "over" ? "مسابقهٔ دوباره"
            : phase === "running" ? "در حال مسابقه…"
            : "شروع مسابقه";
        if (viewEl) viewEl.classList.toggle("live", phase === "running");
    }

    function newRace(autoStart) {
        if (window.Result) window.Result.hide();
        if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
        keys.clear();
        releaseHolds();
        const conf = (window.AppSettings && AppSettings.racing) || { mode: "cpu", level: 2 };
        const mode = ["solo", "cpu", "duo"].indexOf(conf.mode) !== -1 ? conf.mode : "cpu";
        const level = [1, 2, 3].indexOf(Number(conf.level)) !== -1 ? Number(conf.level) : 2;
        const prevRun = state ? state.run : 0;
        state = {
            mode: mode,
            level: level,
            racers: buildRacers(mode, level),
            traffic: [],
            camera: 0,
            elapsed: 0,
            duration: RACE_TIME,
            phase: "idle",
            shake: 0,
            sparks: [],
            nextSpawn: 170,
            nextCheckpoint: CHECKPOINT,
            openLane: U.rnd(4),
            blockLeft: 0,
            blockSpeed: 24,
            lastLanes: [],
            prevLanes: [],
            flash: null,
            run: prevRun + 1,
            lastTs: 0
        };
        spawnTraffic();
        if (bestEl) bestEl.textContent = bestLabel(level);
        if (turnEl) turnEl.textContent = "آمادهٔ شروع — " + LEVEL_NAMES[level] + " · " + U.fa(RACE_TIME) + " ثانیه";
        if (statusEl) statusEl.textContent = "برای شروع، «شروع مسابقه» را بزن؛ هر کس در " + U.fa(RACE_TIME) + " ثانیه دورتر برود برنده است";
        syncStartBtn();
        draw();
        syncHUD(true);
        if (autoStart) startRace();
    }

    function tick(ts) {
        if (!state || state.phase !== "running") return;
        const run = state.run;
        const dt = state.lastTs ? Math.min(0.035, (ts - state.lastTs) / 1000) : 0.016;
        state.lastTs = ts;
        update(dt);
        if (!state || state.run !== run || state.phase !== "running") return;
        draw();
        hudTick += dt;
        if (hudTick >= 0.1) {
            hudTick = 0;
            syncHUD(false);
        }
        raf = requestAnimationFrame(tick);
    }

    function startRace() {
        if (!state) return;
        if (state.phase === "over") {
            newRace(true);
            return;
        }
        if (state.phase === "running") return;
        state.phase = "running";
        state.lastTs = 0;
        if (raf) cancelAnimationFrame(raf);
        if (turnEl) turnEl.textContent = "مسابقه در جریان است!";
        if (statusEl) statusEl.textContent = "با کلیدهای چپ و راست یا دکمه‌های لمسی فرمان بده و از ترافیک جا خالی بده";
        if (window.FX && FX.sound) FX.sound("click");
        syncStartBtn();
        raf = requestAnimationFrame(tick);
    }

    function togglePause() {
        if (!state) return;
        if (state.phase === "running") {
            state.phase = "paused";
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
            keys.clear();
            releaseHolds();
            if (statusEl) statusEl.textContent = "مسابقه متوقف شد؛ برای ادامه دوباره P را بزن یا «ادامهٔ مسابقه» را لمس کن.";
            syncStartBtn();
            draw();
        } else if (state.phase === "paused") {
            state.phase = "running";
            state.lastTs = 0;
            if (statusEl) statusEl.textContent = "ادامه بده!";
            syncStartBtn();
            raf = requestAnimationFrame(tick);
        }
    }

    /* ---------- برخوردها ---------- */
    function spark(x, y, color, count) {
        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = 40 + Math.random() * 180;
            state.sparks.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0.4 + Math.random() * 0.3, max: 0.7, color: color });
        }
    }

    function collide(racer, other, camera, isHuman) {
        if (racer.invuln > 0) return false;
        const ry = screenY(racer.dist, camera);
        const oy = screenY(other.dist, camera);
        if (Math.abs(ry - oy) < CAR_H * 0.86 && Math.abs(racer.x - other.x) < CAR_W * 0.78) {
            racer.speed = Math.max(16, racer.speed * (isHuman ? 0.46 : 0.58));
            racer.invuln = 1.15;
            /* کمی به بیرونِ مانع پرت شو تا برخورد پشت‌سرهم با همان ماشین تکرار نشود */
            const push = racer.x >= other.x ? 18 : -18;
            racer.x = U.clamp(racer.x + push, INNER_LEFT, INNER_RIGHT);
            if (racer.isAi) racer.think = 0;
            if (isHuman) {
                state.shake = Math.max(state.shake, 11);
                if (window.FX && FX.vibrate) FX.vibrate(25);
            }
            spark((racer.x + other.x) / 2, (ry + oy) / 2, isHuman ? "#fbbf24" : "#94a3b8", isHuman ? 14 : 6);
            return true;
        }
        return false;
    }

    /* ---------- هوش کامپیوتر: انتخاب خط و فرمان ---------- */
    function aiChooseLane(r) {
        const skill = AI_SKILL[state.level] || AI_SKILL[2];
        const speedNow = Math.max(r.pace || r.maxSpeed, 24);
        const look = (104 + speedNow * 2.2) * skill.look;
        const clearance = CAR_W * 1.32;
        const stayX = r.targetX;
        let bestX = r.x;
        let bestScore = Infinity;

        for (let c = 0; c < LANE_XS.length; c++) {
            const cx = LANE_XS[c];
            /* زمان لازم برای رسیدن به مرکز این خط؛ خطرِ ماشین‌ها در همان لحظه سنجیده می‌شود */
            const tMove = Math.abs(cx - r.x) / Math.max(220, skill.lat);
            let risk = 0;
            const consider = o => {
                const gap = o.dist - r.dist + (speedNow - (o.speed || 0)) * tMove;
                if (gap < -78 || gap > look) return;
                const lat = Math.abs(o.x - cx);
                if (lat > clearance) return;
                const laneFactor = 1 - lat / clearance;
                if (gap < 0) {
                    /* ماشینِ عقب‌تر: هرچه نزدیک‌تر خطرناک‌تر؛ ماشین‌های خیلی عقب‌تر بی‌خطرند */
                    const near = 1 + gap / 78;
                    risk += 3.2 * laneFactor * near * near;
                } else {
                    const closing = Math.max(6, speedNow - (o.speed || 0));
                    const ttc = gap / closing;
                    /* هرچه زمان برخورد کمتر و هم‌خط‌تر باشد، خطر بیشتر است */
                    risk += (laneFactor * laneFactor) * 16 / (0.30 + ttc);
                }
            };
            for (let i = 0; i < state.traffic.length; i++) consider(state.traffic[i]);
            for (let i = 0; i < state.racers.length; i++) {
                if (state.racers[i] !== r) consider(state.racers[i]);
            }
            const move = Math.abs(cx - r.x) * 0.0105 + tMove * 0.9;
            const stayBonus = Math.abs(cx - stayX) < 1 ? -0.45 : 0;
            const score = risk + move + stayBonus;
            if (score < bestScore - 0.001) {
                bestScore = score;
                bestX = cx;
            }
        }
        return bestX;
    }

    function aiSteer(r, dt) {
        const skill = AI_SKILL[state.level] || AI_SKILL[2];
        r.think = (r.think || 0) - dt;
        if (r.think <= 0) {
            r.think = skill.react * (0.85 + Math.random() * 0.3);
            r.targetX = aiChooseLane(r);
        }
        const maxStep = skill.lat * dt;
        r.x += U.clamp(r.targetX - r.x, -maxStep, maxStep);
        r.x = U.clamp(r.x, INNER_LEFT, INNER_RIGHT);
    }

    /* ---------- به‌روزرسانی بازی ---------- */
    function update(dt) {
        state.elapsed += dt;
        state.shake = Math.max(0, state.shake - dt * 30);
        state.sparks = state.sparks.filter(s => {
            s.life -= dt;
            s.x += s.vx * dt;
            s.y += s.vy * dt;
            s.vy += 220 * dt;
            return s.life > 0;
        });
        if (state.flash) {
            state.flash.life -= dt;
            if (state.flash.life <= 0) state.flash = null;
        }

        state.traffic.forEach(t => { t.dist += t.speed * dt; });

        let humanLead = 0;
        state.racers.forEach(r => { if (!r.isAi && r.dist > humanLead) humanLead = r.dist; });
        const rubber = RUBBER[state.level] || RUBBER[2];

        state.racers.forEach(r => {
            if (r.invuln > 0) r.invuln = Math.max(0, r.invuln - dt);
            let targetSpeed = r.maxSpeed;
            if (r.isAi) {
                /* رقابت نزدیک: عقب‌مانده کمی سریع‌تر، جلوتر کمی آرام‌تر */
                const gap = humanLead - r.dist;
                const adj = gap >= 0
                    ? 1 + rubber.up * Math.min(1, gap / 350)
                    : 1 - rubber.down * Math.min(1, -gap / 350);
                r.pace = r.maxSpeed * adj;
                targetSpeed = r.pace;
            }
            if (r.speed < targetSpeed) r.speed = Math.min(targetSpeed, r.speed + 18 * dt);
            else if (r.speed > targetSpeed) r.speed = Math.max(targetSpeed, r.speed - 16 * dt);

            if (!r.isAi) {
                const single = state.mode !== "duo";
                const left = keys.has(r.seat === 0 ? "ArrowLeft" : "KeyA") || (single && r.seat === 0 && keys.has("KeyA"));
                const right = keys.has(r.seat === 0 ? "ArrowRight" : "KeyD") || (single && r.seat === 0 && keys.has("KeyD"));
                const steer = 330 + r.speed * 1.7;
                if (left) r.x -= steer * dt;
                if (right) r.x += steer * dt;
                r.x = U.clamp(r.x, INNER_LEFT, INNER_RIGHT);
            }
            r.dist += r.speed * dt;
        });

        const camera = computeCamera();
        state.camera = camera;

        if (state.mode === "cpu") {
            state.racers.forEach(r => { if (r.isAi) aiSteer(r, dt); });
        }

        /* برخوردها */
        state.racers.forEach(r => {
            if (r.invuln > 0) return;
            for (let i = 0; i < state.traffic.length; i++) {
                if (collide(r, state.traffic[i], camera, !r.isAi)) break;
            }
            if (r.invuln > 0) return;
            for (let i = 0; i < state.racers.length; i++) {
                const o = state.racers[i];
                if (o === r) continue;
                if (collide(r, o, camera, !r.isAi)) break;
            }
        });

        /* ایستگاه‌های ۵۰۰ متری برای بازیکن اصلی */
        const me = state.racers.find(r => r.seat === 0);
        if (me) {
            while (me.dist >= state.nextCheckpoint) {
                const cp = state.nextCheckpoint;
                state.nextCheckpoint += CHECKPOINT;
                state.flash = { text: "ایستگاه " + U.fa(cp) + " متر!", life: 1.7, max: 1.7 };
                if (window.FX && FX.sound) FX.sound("pop");
            }
        }

        spawnTraffic();
        pruneTraffic();

        if (state.elapsed >= state.duration) finishRace();
    }

    /* ---------- پایان مسابقه (زمان تمام شد) ---------- */
    function finishRace() {
        if (!state || state.phase === "over") return;
        state.phase = "over";
        state.elapsed = state.duration;
        state.camera = computeCamera();
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        keys.clear();
        releaseHolds();

        const order = standings();
        const me = state.racers.find(r => r.seat === 0) || state.racers[0];
        const myPlace = order.indexOf(me) + 1;
        const winner = order[0];
        const solo = state.mode === "solo";
        const win = solo || myPlace === 1;
        const distance = Math.round(me.dist);
        const prevBest = currentBest(state.level);
        const newRecord = distance > (prevBest || 0);
        if (newRecord) {
            const all = readBestAll();
            all[state.level] = distance;
            saveBestAll(all);
        }
        if (bestEl) bestEl.textContent = bestLabel(state.level);
        syncStartBtn();
        syncHUD(true);
        draw();

        if (turnEl) turnEl.textContent = "⏱ وقت تمام شد — " + (win ? (solo ? "پایان مسابقه!" : "اول شدی!") : "رتبهٔ " + U.fa(myPlace));
        if (statusEl) {
            statusEl.textContent = "مسافت تو: " + U.fa(distance) + " متر" + (solo ? "" : " · " + winner.name + " با " + U.fa(Math.round(winner.dist)) + " متر اول شد.");
        }

        if (window.FX) {
            if (win) FX.celebrate();
            else if (FX.sound) FX.sound("click");
        }
        if (window.AppStats) {
            window.AppStats.record("racing", win ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: Math.round(state.elapsed),
                detail: (solo ? "مسافت " : win ? "اول شدن با مسافت " : "رتبهٔ " + U.fa(myPlace) + " با مسافت ") + U.fa(distance) + " متر",
                score: distance,
                scoreMode: "max",
                scoreLabel: "مسافت: " + U.fa(distance) + " متر"
            });
        }
        if (window.Result) {
            let text;
            if (solo) text = "در " + U.fa(RACE_TIME) + " ثانیه، " + U.fa(distance) + " متر رفتی.";
            else if (win) text = "در " + U.fa(RACE_TIME) + " ثانیه، " + U.fa(distance) + " متر رفتی و از همه دورتر رفتی!";
            else text = winner.name + " با " + U.fa(Math.round(winner.dist)) + " متر دورتر رفت؛ تو " + U.fa(distance) + " متر رفتی. دفعهٔ بعد جبران کن!";
            if (newRecord) text += " رکورد تازه زدی!";
            window.Result.show({
                icon: win ? "🏆" : "🏁",
                title: solo ? "پایان مسابقه!" : win ? "قهرمان مسیر بی‌پایان!" : "رتبهٔ " + U.fa(myPlace) + " در مسیر بی‌پایان",
                text: text,
                stats: [
                    { label: "مسافت تو", value: U.fa(distance) + " متر" },
                    { label: "رتبه", value: U.fa(myPlace) + " از " + U.fa(order.length) },
                    { label: "بهترین مسافت", value: bestLabel(state.level) },
                    { label: "سطح", value: LEVEL_NAMES[state.level] }
                ],
                actions: [
                    { label: "مسابقهٔ دوباره", onClick: () => newRace(true) },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => { if (window.App) window.App.show("home"); } }
                ]
            });
        }
    }

    function syncHUD(force) {
        if (!state) return;
        const me = state.racers.find(r => r.seat === 0) || state.racers[0];
        const order = standings();
        const place = order.indexOf(me) + 1;
        const remain = Math.max(0, state.duration - state.elapsed);
        if (timeEl) timeEl.textContent = fmtTime(remain);
        if (distanceEl) distanceEl.textContent = U.fa(Math.round(me.dist)) + " متر";
        if (speedEl) speedEl.textContent = U.fa(Math.round(me.speed * 3.6)) + " km/h";
        if (placeEl) placeEl.textContent = U.fa(place) + " از " + U.fa(state.racers.length);
        if (standingsEl) {
            const leaderDist = Math.max(1, order[0].dist);
            standingsEl.innerHTML = "";
            order.forEach((r, i) => {
                const row = document.createElement("div");
                row.className = "racing-standing" + (r.seat === 0 ? " me" : "") + (r.isAi ? " ai" : "");
                const pct = Math.max(0, Math.min(100, Math.round((r.dist / leaderDist) * 100)));
                row.innerHTML =
                    '<span class="rs-place">' + U.fa(i + 1) + "</span>" +
                    '<span class="rs-dot" style="background:' + r.color + '"></span>' +
                    '<span class="rs-name"></span>' +
                    '<span class="rs-bar"><i style="width:' + pct + '%"></i></span>' +
                    '<span class="rs-pct">' + U.fa(Math.round(r.dist)) + "</span>";
                row.querySelector(".rs-name").textContent = r.name;
                standingsEl.appendChild(row);
            });
        }
        if (force && bestEl) bestEl.textContent = bestLabel(state.level);
    }

    /* ---------- رسم ---------- */
    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function drawCar(x, y, w, h, body, isPlayer, label, isTraffic, flashing) {
        ctx.save();
        ctx.translate(x, y);
        /* سایه */
        ctx.fillStyle = "rgba(0,0,0,.35)";
        roundRect(-w / 2 + 4, -h / 2 + 8, w, h, 16);
        ctx.fill();

        if (flashing) {
            ctx.strokeStyle = "rgba(255,255,255,.85)";
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 20);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        /* چرخ‌ها */
        ctx.fillStyle = "#0b0f1a";
        roundRect(-w / 2 - 5, -h * 0.32, 8, 24, 4);
        ctx.fill();
        roundRect(w / 2 - 3, -h * 0.32, 8, 24, 4);
        ctx.fill();
        roundRect(-w / 2 - 5, h * 0.18, 8, 24, 4);
        ctx.fill();
        roundRect(w / 2 - 3, h * 0.18, 8, 24, 4);
        ctx.fill();

        /* بدنه */
        const grad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
        grad.addColorStop(0, "rgba(0,0,0,.28)");
        grad.addColorStop(0.35, body);
        grad.addColorStop(0.65, body);
        grad.addColorStop(1, "rgba(0,0,0,.3)");
        ctx.fillStyle = grad;
        roundRect(-w / 2, -h / 2, w, h, isTraffic ? 14 : 17);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.32)";
        ctx.lineWidth = 1.5;
        roundRect(-w / 2, -h / 2, w, h, isTraffic ? 14 : 17);
        ctx.stroke();

        /* شیشه جلو و عقب */
        ctx.fillStyle = "rgba(14,24,44,.82)";
        roundRect(-w * 0.35, -h * 0.3, w * 0.7, h * 0.23, 7);
        ctx.fill();
        roundRect(-w * 0.33, h * 0.14, w * 0.66, h * 0.18, 7);
        ctx.fill();

        /* چراغ‌ها */
        if (isTraffic) {
            ctx.fillStyle = "#ef4444";
            roundRect(-w * 0.36, h * 0.4, w * 0.2, 7, 3);
            ctx.fill();
            roundRect(w * 0.16, h * 0.4, w * 0.2, 7, 3);
            ctx.fill();
        } else {
            ctx.fillStyle = "rgba(255,255,255,.88)";
            roundRect(-w * 0.36, -h * 0.47, w * 0.2, 6, 3);
            ctx.fill();
            roundRect(w * 0.16, -h * 0.47, w * 0.2, 6, 3);
            ctx.fill();
            /* نوار مسابقه */
            ctx.fillStyle = "rgba(255,255,255,.22)";
            roundRect(-w * 0.08, -h * 0.46, w * 0.16, h * 0.9, 4);
            ctx.fill();
            ctx.fillStyle = "rgba(255,255,255,.92)";
            ctx.font = "800 20px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(label || "", 0, h * 0.4);
        }
        ctx.restore();

        if (isPlayer) {
            ctx.save();
            ctx.fillStyle = "rgba(255,255,255,.9)";
            ctx.beginPath();
            ctx.moveTo(x, y - h / 2 - 14);
            ctx.lineTo(x - 9, y - h / 2 - 28);
            ctx.lineTo(x + 9, y - h / 2 - 28);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }
    }

    function draw() {
        if (!state) return;
        const camera = state.camera;
        ctx.save();
        if (state.shake > 0) {
            ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
        }

        /* پس‌زمینه */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#0b1b20");
        bg.addColorStop(1, "#081014");
        ctx.fillStyle = bg;
        ctx.fillRect(-20, -20, W + 40, H + 40);

        /* نوارهای سرعت در حاشیهٔ جاده (هرچه سریع‌تر، پررنگ‌تر) */
        const meCar = state.racers[0];
        const rush = U.clamp(((meCar ? meCar.speed : 0) - 28) / 38, 0, 1);
        if (rush > 0.02) {
            for (let i = 0; i < 14; i++) {
                const leftSide = i % 2 === 0;
                const x = leftSide ? 14 + ((i * 53) % 128) : ROAD_RIGHT + 30 + ((i * 43) % 128);
                const len = 46 + (i % 4) * 18;
                const y = ((camera * (1.7 + (i % 3) * 0.35) + i * 97) % (H + 160)) - 80;
                const sg = ctx.createLinearGradient(0, y, 0, y + len);
                sg.addColorStop(0, "rgba(255,255,255,0)");
                sg.addColorStop(leftSide ? 0.6 : 0.4, leftSide
                    ? "rgba(139,123,255," + (0.5 * rush).toFixed(3) + ")"
                    : "rgba(47,214,232," + (0.5 * rush).toFixed(3) + ")");
                sg.addColorStop(1, "rgba(255,255,255,0)");
                ctx.fillStyle = sg;
                ctx.fillRect(x, y, 3, len);
            }
        }

        /* نوارهای کنار جاده */
        const worldStart = Math.floor((camera - 60) / 12) * 12;
        for (let d = worldStart; d < camera + 370; d += 24) {
            const y = screenY(d, camera);
            if (y < -30 || y > H + 30) continue;
            const side = (Math.round(d / 24) % 2 === 0);
            ctx.fillStyle = side ? "rgba(139,123,255,.28)" : "rgba(47,214,232,.22)";
            ctx.fillRect(ROAD_LEFT - 34, y, 10, 22);
            ctx.fillRect(ROAD_RIGHT + 24, y, 10, 22);
        }

        /* جاده */
        const roadGrad = ctx.createLinearGradient(ROAD_LEFT, 0, ROAD_RIGHT, 0);
        roadGrad.addColorStop(0, "#161d2f");
        roadGrad.addColorStop(0.5, "#1d2740");
        roadGrad.addColorStop(1, "#161d2f");
        ctx.fillStyle = roadGrad;
        ctx.fillRect(ROAD_LEFT, 0, ROAD_W, H);

        /* لبه‌های جاده */
        ctx.fillStyle = "rgba(255,255,255,.55)";
        ctx.fillRect(ROAD_LEFT + 6, 0, 5, H);
        ctx.fillRect(ROAD_RIGHT - 11, 0, 5, H);
        ctx.fillStyle = "rgba(251,191,36,.35)";
        ctx.fillRect(ROAD_LEFT, 0, 4, H);
        ctx.fillRect(ROAD_RIGHT - 4, 0, 4, H);

        /* خط‌چین خطوط */
        ctx.fillStyle = "rgba(255,255,255,.38)";
        for (let lane = 1; lane < 4; lane++) {
            const lx = ROAD_LEFT + (ROAD_W / 4) * lane;
            for (let d = worldStart; d < camera + 370; d += 24) {
                const y = screenY(d, camera);
                if (y < -40 || y > H + 40) continue;
                ctx.fillRect(lx - 3, y, 6, 34);
            }
        }

        /* ایستگاه‌های ۵۰۰ متری (جادهٔ بی‌پایان) */
        const cpStart = Math.max(CHECKPOINT, Math.ceil((camera - 60) / CHECKPOINT) * CHECKPOINT);
        for (let d = cpStart; d < camera + 300; d += CHECKPOINT) {
            const y = screenY(d, camera);
            if (y < -50 || y > H + 50) continue;
            ctx.fillStyle = "rgba(47,214,232,.16)";
            ctx.fillRect(ROAD_LEFT, y - 9, ROAD_W, 18);
            ctx.fillStyle = "rgba(125,249,255,.9)";
            ctx.fillRect(ROAD_LEFT, y - 2, ROAD_W, 4);
            ctx.fillStyle = "#2fd6e8";
            ctx.fillRect(ROAD_LEFT - 8, y - 18, 8, 36);
            ctx.fillRect(ROAD_RIGHT, y - 18, 8, 36);
            const cpLabel = "ایستگاه " + U.fa(d) + " متر";
            ctx.font = "800 16px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            const tw = ctx.measureText(cpLabel).width + 20;
            ctx.fillStyle = "rgba(8,14,26,.82)";
            roundRect(ROAD_CENTER - tw / 2, y - 42, tw, 25, 8);
            ctx.fill();
            ctx.fillStyle = "#9ff3ff";
            ctx.fillText(cpLabel, ROAD_CENTER, y - 23);
        }

        /* ترافیک و ماشین‌ها بر اساس عمق */
        const drawables = [];
        state.traffic.forEach(t => {
            const y = screenY(t.dist, camera);
            if (y > -120 && y < H + 130) drawables.push({ y: y, type: "traffic", obj: t });
        });
        state.racers.forEach(r => {
            const y = screenY(r.dist, camera);
            if (y > -120 && y < H + 130) drawables.push({ y: y, type: "racer", obj: r });
        });
        drawables.sort((a, b) => a.y - b.y);
        drawables.forEach(item => {
            if (item.type === "traffic") {
                drawCar(item.obj.x, item.y, CAR_W * 0.94, CAR_H * 0.94, item.obj.color, false, "", true, false);
            } else {
                const r = item.obj;
                const flash = r.seat === 0 && (state.phase === "running" || state.phase === "paused");
                drawCar(r.x, item.y, CAR_W, CAR_H, r.color, r.seat === 0, U.fa(r.seat + 1), false, flash && r.invuln > 0);
            }
        });

        /* جرقه‌ها */
        state.sparks.forEach(s => {
            ctx.globalAlpha = Math.max(0, s.life / s.max);
            ctx.fillStyle = s.color;
            ctx.beginPath();
            ctx.arc(s.x, s.y, 3.5, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        /* نوار زمان باقی‌مانده */
        const remain = Math.max(0, state.duration - state.elapsed);
        const bw = 220, bh = 10, bx = ROAD_CENTER - bw / 2, by = 18;
        ctx.fillStyle = "rgba(6,10,22,.72)";
        roundRect(bx - 16, by - 10, bw + 32, 42, 14);
        ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.14)";
        ctx.lineWidth = 1;
        roundRect(bx - 16, by - 10, bw + 32, 42, 14);
        ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.12)";
        roundRect(bx, by, bw, bh, 5);
        ctx.fill();
        const frac = U.clamp(remain / state.duration, 0, 1);
        ctx.fillStyle = remain <= 10 ? "#fb7185" : remain <= 25 ? "#fbbf24" : "#2fd6e8";
        if (frac > 0) {
            roundRect(bx, by, Math.max(bh, bw * frac), bh, 5);
            ctx.fill();
        }
        ctx.fillStyle = "#e8eefc";
        ctx.font = "700 12px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "alphabetic";
        ctx.fillText("زمان " + fmtTime(remain), ROAD_CENTER, by + 27);

        /* پیام عبور از ایستگاه */
        if (state.flash && state.phase === "running") {
            const fa2 = U.clamp(state.flash.life / 0.4, 0, 1);
            ctx.save();
            ctx.globalAlpha = fa2;
            ctx.font = "800 22px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const ftw = ctx.measureText(state.flash.text).width + 44;
            ctx.fillStyle = "rgba(8,14,26,.82)";
            roundRect(ROAD_CENTER - ftw / 2, 74, ftw, 42, 14);
            ctx.fill();
            ctx.strokeStyle = "rgba(47,214,232,.65)";
            ctx.lineWidth = 1.5;
            roundRect(ROAD_CENTER - ftw / 2, 74, ftw, 42, 14);
            ctx.stroke();
            ctx.fillStyle = "#bdf7ff";
            ctx.fillText(state.flash.text, ROAD_CENTER, 96);
            ctx.restore();
        }

        /* شروع، توقف و پایان */
        if (state.phase === "idle") {
            ctx.fillStyle = "rgba(4,8,18,.55)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#eef2ff";
            ctx.font = "800 42px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillText("آماده‌ای؟", W / 2, H / 2 - 12);
            ctx.font = "600 20px Tahoma, sans-serif";
            ctx.fillStyle = "#c7d2fe";
            ctx.fillText("جادهٔ بی‌پایان — " + U.fa(RACE_TIME) + " ثانیه فرصت داری!", W / 2, H / 2 + 34);
        } else if (state.phase === "paused") {
            ctx.fillStyle = "rgba(4,8,18,.55)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#eef2ff";
            ctx.font = "800 40px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillText("توقف", W / 2, H / 2 + 10);
        } else if (state.phase === "over") {
            ctx.fillStyle = "rgba(4,8,18,.55)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#eef2ff";
            ctx.font = "800 42px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillText("وقت تمام شد!", W / 2, H / 2 + 10);
        } else if (state.elapsed < 0.9 && state.phase === "running") {
            ctx.globalAlpha = Math.max(0, 1 - state.elapsed / 0.9);
            ctx.fillStyle = "#fde68a";
            ctx.font = "900 64px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "alphabetic";
            ctx.fillText("برو!", W / 2, 190);
            ctx.globalAlpha = 1;
        }

        ctx.restore();
    }

    /* ---------- ورودی ---------- */
    function inputBlocked() {
        return !!document.querySelector("#setupModal:not(.hidden), #settingsModal:not(.hidden), #tutorialModal:not(.hidden), #resultOverlay:not(.hidden)");
    }

    document.addEventListener("keydown", e => {
        const sec = document.getElementById("game-racing");
        if (!sec || !sec.classList.contains("active")) return;
        if (inputBlocked()) return;
        if (e.code === "KeyP") {
            if (state && (state.phase === "running" || state.phase === "paused")) {
                e.preventDefault();
                togglePause();
            }
            return;
        }
        if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "KeyA", "KeyD"].indexOf(e.code) !== -1) {
            if (!state) return;
            e.preventDefault();
            keys.add(e.code);
        }
    });

    document.addEventListener("keyup", e => {
        keys.delete(e.code);
    });

    window.addEventListener("blur", () => {
        keys.clear();
        releaseHolds();
    });

    function bindHold(btn, code) {
        if (!btn) return;
        const press = e => {
            e.preventDefault();
            btn.classList.add("held");
            const sid = e.pointerId;
            if (sid !== undefined && btn.setPointerCapture) {
                try { btn.setPointerCapture(sid); } catch (err) { /* noop */ }
            }
            if (!state || state.phase !== "running") return;
            keys.add(code);
        };
        const release = () => {
            btn.classList.remove("held");
            keys.delete(code);
        };
        btn.addEventListener("pointerdown", press);
        btn.addEventListener("pointerup", release);
        btn.addEventListener("pointercancel", release);
        btn.addEventListener("lostpointercapture", release);
        btn.addEventListener("contextmenu", e => e.preventDefault());
    }
    bindHold(leftBtn, "ArrowLeft");
    bindHold(rightBtn, "ArrowRight");

    startBtn.addEventListener("click", () => {
        if (!state) newRace(true);
        else if (state.phase === "paused") togglePause();
        else if (state.phase === "idle") startRace();
        else if (state.phase === "over") newRace(true);
    });

    newBtn.addEventListener("click", () => newRace(false));

    window.Games.racing = {
        start() {
            newRace(false);
        },
        stop() {
            if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
            keys.clear();
            releaseHolds();
            if (state) {
                if (state.phase === "running") state.phase = "paused";
                state.run++;
            }
            syncStartBtn();
            if (window.Result) window.Result.hide();
        },
        save() {
            if (!state || (state.phase !== "running" && state.phase !== "paused")) return null;
            const order = standings();
            const me = state.racers.find(r => r.seat === 0) || state.racers[0];
            const place = order.indexOf(me) + 1;
            const remain = Math.max(0, state.duration - state.elapsed);
            return {
                data: {
                    v: SAVE_VERSION,
                    racers: state.racers.map(r => ({
                        x: r.x, dist: r.dist, speed: r.speed, maxSpeed: r.maxSpeed, invuln: r.invuln,
                        targetX: r.targetX, think: r.think
                    })),
                    traffic: state.traffic.map(t => ({ dist: t.dist, x: t.x, speed: t.speed, color: t.color })),
                    elapsed: state.elapsed,
                    phase: state.phase,
                    nextSpawn: state.nextSpawn,
                    nextCheckpoint: state.nextCheckpoint,
                    openLane: state.openLane,
                    blockLeft: state.blockLeft,
                    blockSpeed: state.blockSpeed,
                    lastLanes: (state.lastLanes || []).slice(),
                    prevLanes: (state.prevLanes || []).slice()
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "مسافت " + U.fa(Math.round(me.dist)) + " متر · رتبهٔ " + U.fa(place) + " از " + U.fa(state.racers.length) + " · " + fmtTime(remain) + " مانده"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || d.v !== SAVE_VERSION || !Array.isArray(d.racers) || !Array.isArray(d.traffic)) {
                throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
            }
            meta = meta || {};
            const mode = ["solo", "cpu", "duo"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const savedPhase = d.phase === "running" || d.phase === "paused" ? d.phase : null;
            if (!savedPhase) throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
            const elapsed = Number(d.elapsed);
            if (!Number.isFinite(elapsed) || elapsed < 0 || elapsed >= RACE_TIME) {
                throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
            }
            const racers = buildRacers(mode, level);
            if (d.racers.length !== racers.length) throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
            const num = (v, lo, hi, fallback) => {
                const n = Number(v);
                return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
            };
            d.racers.forEach((raw, i) => {
                if (!raw || typeof raw !== "object") throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
                const r = racers[i];
                const dist = Number(raw.dist);
                if (!Number.isFinite(dist) || dist < 0 || dist > RACE_TIME * 140) {
                    throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
                }
                r.dist = dist;
                r.x = num(raw.x, INNER_LEFT, INNER_RIGHT, r.laneX);
                r.speed = num(raw.speed, 0, 160, 0);
                r.maxSpeed = num(raw.maxSpeed, 40, 110, r.maxSpeed);
                r.pace = r.maxSpeed;
                r.invuln = num(raw.invuln, 0, 2, 0);
                r.targetX = num(raw.targetX, INNER_LEFT, INNER_RIGHT, r.laneX);
                r.think = num(raw.think, 0, 1, 0);
            });
            const traffic = d.traffic.slice(0, 320).map(t => {
                if (!t || typeof t !== "object") throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
                const dist = Number(t.dist), x = Number(t.x), speed = Number(t.speed);
                if (!Number.isFinite(dist) || !Number.isFinite(x) || !Number.isFinite(speed)) {
                    throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
                }
                return {
                    dist: Math.max(0, Math.min(RACE_TIME * 140 + 800, dist)),
                    x: Math.max(INNER_LEFT, Math.min(INNER_RIGHT, x)),
                    speed: Math.max(5, Math.min(120, speed)),
                    color: TRAFFIC_COLORS.indexOf(t.color) !== -1 ? t.color : TRAFFIC_COLORS[0]
                };
            });
            let nextSpawn = Number(d.nextSpawn);
            if (!Number.isFinite(nextSpawn)) throw new Error("ذخیرهٔ مسابقهٔ سرعت معتبر نیست");
            nextSpawn = Math.max(120, Math.min(RACE_TIME * 140 + 800, nextSpawn));
            let nextCheckpoint = Number(d.nextCheckpoint);
            if (!Number.isFinite(nextCheckpoint) || nextCheckpoint <= 0) {
                nextCheckpoint = (Math.floor(racers[0].dist / CHECKPOINT) + 1) * CHECKPOINT;
            }
            const openLaneRaw = Number(d.openLane);
            const openLane = Number.isInteger(openLaneRaw) && openLaneRaw >= 0 && openLaneRaw < 4 ? openLaneRaw : 0;
            const blockLeftRaw = Number(d.blockLeft);
            const blockLeft = Number.isFinite(blockLeftRaw) && blockLeftRaw > 0
                ? Math.max(1, Math.min(blockLenFor(level), Math.floor(blockLeftRaw)))
                : 0;
            const lanesOf = raw => Array.isArray(raw)
                ? raw.map(Number).filter(l => Number.isInteger(l) && l >= 0 && l < 4).slice(-2)
                : [];
            const lastLanes = lanesOf(d.lastLanes);
            const prevLanes = lanesOf(d.prevLanes);
            const blockSpeedRaw = Number(d.blockSpeed);
            const blockSpeed = Number.isFinite(blockSpeedRaw) && blockSpeedRaw > 0
                ? Math.max(18, Math.min(40, blockSpeedRaw))
                : 24;

            if (window.Result) window.Result.hide();
            if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
            keys.clear();
            releaseHolds();
            const prevRun = state ? state.run : 0;
            state = {
                mode: mode,
                level: level,
                racers: racers,
                traffic: traffic,
                camera: 0,
                elapsed: elapsed,
                duration: RACE_TIME,
                phase: "paused",
                shake: 0,
                sparks: [],
                nextSpawn: nextSpawn,
                nextCheckpoint: Math.max(CHECKPOINT, nextCheckpoint),
                openLane: openLane,
                blockLeft: blockLeft,
                blockSpeed: blockSpeed,
                lastLanes: lastLanes,
                prevLanes: prevLanes,
                flash: null,
                run: prevRun + 1,
                lastTs: 0
            };
            state.camera = computeCamera();
            spawnTraffic();
            pruneTraffic();
            if (bestEl) bestEl.textContent = bestLabel(level);
            if (turnEl) turnEl.textContent = "ادامهٔ مسیر بی‌پایان — " + LEVEL_NAMES[level];
            if (statusEl) statusEl.textContent = "بازی ذخیره‌شده ادامه یافت؛ با کلیدهای چپ و راست یا دکمه‌های لمسی فرمان بده";
            syncStartBtn();
            syncHUD(true);
            draw();
            if (savedPhase === "running") {
                togglePause();
                if (turnEl) turnEl.textContent = "مسابقه در جریان است!";
            }
        }
    };
})();
