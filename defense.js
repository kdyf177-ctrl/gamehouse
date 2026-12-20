/* ======================= برج بومرنگ ======================= */
(function () {
    "use strict";

    const W = 960;
    const H = 540;
    const CELL = 60;

    const LEVEL_NAMES = { 1: "آسان", 2: "متوسط", 3: "سخت" };
    const WAVES = { 1: 3, 2: 5, 3: 7 };
    const START_COINS = { 1: 130, 2: 110, 3: 95 };
    const MAX_LIVES = 20;

    const TOWER_TYPES = {
        swift: { id: "swift", name: "بومرنگ تیز", icon: "🪃", cost: 45, dmg: 13, cd: 0.95, range: 150, speedOut: 430, speedBack: 390, radius: 14, color: "#5eead4" },
        heavy: { id: "heavy", name: "بومرنگ سنگین", icon: "🌀", cost: 80, dmg: 30, cd: 1.7, range: 175, speedOut: 330, speedBack: 300, radius: 21, color: "#fbbf24" }
    };

    const WAYPOINTS = [
        { x: -40, y: 90 },
        { x: 810, y: 90 },
        { x: 810, y: 210 },
        { x: 150, y: 210 },
        { x: 150, y: 330 },
        { x: 750, y: 330 },
        { x: 750, y: 450 },
        { x: -20, y: 450 }
    ];

    const PADS = [
        [2, 0], [5, 0], [8, 0], [11, 0],
        [4, 2], [7, 2], [10, 2], [12, 2],
        [4, 4], [7, 4], [10, 4],
        [4, 6], [7, 6], [10, 6],
        [2, 8], [5, 8], [8, 8], [11, 8]
    ].map((p, i) => ({ index: i, x: p[0] * CELL + CELL / 2, y: p[1] * CELL + CELL / 2 }));

    const PATH_CELLS = (function () {
        const set = new Set();
        const add = (c, r) => set.add(c + "," + r);
        for (let c = 0; c <= 13; c++) add(c, 1);
        for (let r = 1; r <= 3; r++) add(13, r);
        for (let c = 2; c <= 13; c++) add(c, 3);
        for (let r = 3; r <= 5; r++) add(2, r);
        for (let c = 2; c <= 12; c++) add(c, 5);
        for (let r = 5; r <= 7; r++) add(12, r);
        for (let c = 0; c <= 12; c++) add(c, 7);
        return set;
    })();

    const SEGMENTS = (function () {
        const segs = [];
        let total = 0;
        for (let i = 0; i < WAYPOINTS.length - 1; i++) {
            const a = WAYPOINTS[i];
            const b = WAYPOINTS[i + 1];
            const len = Math.hypot(b.x - a.x, b.y - a.y);
            segs.push({ ax: a.x, ay: a.y, bx: b.x, by: b.y, len: len, start: total });
            total += len;
        }
        return { segs: segs, total: total };
    })();

    const canvas = document.getElementById("defenseCanvas");
    const ctx = canvas.getContext("2d");
    const turnEl = document.getElementById("defenseTurn");
    const statusEl = document.getElementById("defenseStatus");
    const livesEl = document.getElementById("defenseLives");
    const coinsEl = document.getElementById("defenseCoins");
    const waveEl = document.getElementById("defenseWave");
    const shopEl = document.getElementById("defenseShop");
    const startBtn = document.getElementById("defenseStart");
    const pauseBtn = document.getElementById("defensePause");
    const newBtn = document.getElementById("defenseNew");

    let state = null;
    let raf = 0;
    let nextEnemyId = 1;

    function log(text) {
        if (!state) return;
        state.log.push(text);
        if (state.log.length > 6) state.log.shift();
    }

    function pathPos(d) {
        const segs = SEGMENTS.segs;
        const total = SEGMENTS.total;
        if (d <= 0) return { x: segs[0].ax, y: segs[0].ay, angle: 0 };
        if (d >= total) {
            const last = segs[segs.length - 1];
            return { x: last.bx, y: last.by, angle: Math.atan2(last.by - last.ay, last.bx - last.ax) };
        }
        for (let i = 0; i < segs.length; i++) {
            const s = segs[i];
            if (d <= s.start + s.len) {
                const t = s.len ? (d - s.start) / s.len : 0;
                return {
                    x: s.ax + (s.bx - s.ax) * t,
                    y: s.ay + (s.by - s.ay) * t,
                    angle: Math.atan2(s.by - s.ay, s.bx - s.ax)
                };
            }
        }
        const last = segs[segs.length - 1];
        return { x: last.bx, y: last.by, angle: 0 };
    }

    function towerStats(tower) {
        const def = TOWER_TYPES[tower.type];
        const lvl = tower.level;
        return {
            dmg: def.dmg * (1 + 0.5 * (lvl - 1)),
            cd: def.cd * (1 - 0.12 * (lvl - 1)),
            range: def.range + 20 * (lvl - 1),
            speedOut: def.speedOut,
            speedBack: def.speedBack,
            radius: def.radius,
            color: def.color
        };
    }

    function upgradeCost(tower) {
        const def = TOWER_TYPES[tower.type];
        return Math.round(def.cost * (tower.level === 1 ? 0.85 : 1.2));
    }

    function waveComposition(wave) {
        const level = state.level;
        const total = 6 + wave * 2 + (level === 3 ? 1 : 0);
        const queue = [];
        for (let i = 0; i < total; i++) {
            let kind = "normal";
            if (i > 0 && i % 5 === 4) kind = "tank";
            else if (i % 3 === 2) kind = "fast";
            const hpMul = level === 1 ? 0.85 : level === 2 ? 1.1 : 1.4;
            let hp = (30 + wave * 22) * hpMul;
            let speed = 42 + wave * 3.5 + level * 5;
            let radius = 13;
            let reward = 6 + wave * 1.5 + level;
            let leak = 1;
            if (kind === "fast") {
                hp *= 0.72;
                speed *= 1.35;
                radius = 11;
                reward *= 1.1;
            } else if (kind === "tank") {
                hp *= 1.95;
                speed *= 0.78;
                radius = 17;
                reward *= 1.9;
                leak = 2;
            }
            queue.push({ kind: kind, hp: Math.round(hp), speed: speed, radius: radius, reward: Math.round(reward), leak: leak });
        }
        return queue;
    }

    /* ---------- چرخهٔ بازی ---------- */
    function newGame(autoStart) {
        if (window.Result) window.Result.hide();
        if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
        const conf = (window.AppSettings && AppSettings.defense) || { level: 2 };
        const level = [1, 2, 3].indexOf(Number(conf.level)) !== -1 ? Number(conf.level) : 2;
        const prevRun = state ? state.run : 0;
        state = {
            level: level,
            coins: START_COINS[level],
            lives: MAX_LIVES,
            totalWaves: WAVES[level],
            wave: 0,
            towers: [],
            enemies: [],
            boomerangs: [],
            queue: [],
            spawnTimer: 0,
            betweenTimer: 0,
            elapsed: 0,
            kills: 0,
            buildType: "swift",
            selectedPad: -1,
            phase: "idle",
            over: false,
            log: [],
            run: prevRun + 1,
            lastTs: 0
        };
        if (turnEl) turnEl.textContent = "آمادهٔ دفاع — " + LEVEL_NAMES[level];
        if (statusEl) statusEl.textContent = "یک نوع برج انتخاب کن و روی جایگاه خالی کنار مسیر کلیک کن";
        renderShop();
        syncHud();
        draw();
        if (autoStart) startWaves();
    }

    function startWaves() {
        if (!state) return;
        if (state.phase === "over") {
            newGame(true);
            return;
        }
        if (state.phase === "paused") {
            state.phase = "running";
            state.lastTs = 0;
            if (statusEl) statusEl.textContent = "ادامه بده!";
            runLoop();
            return;
        }
        if (state.phase !== "idle") return;
        state.phase = "running";
        state.lastTs = 0;
        if (turnEl) turnEl.textContent = "دفاع آغاز شد!";
        beginWave(1);
        if (window.FX && FX.sound) FX.sound("click");
        runLoop();
    }

    function togglePause() {
        if (!state || state.over) return;
        if (state.phase === "running") {
            state.phase = "paused";
            if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
            if (turnEl) turnEl.textContent = "توقف";
            if (statusEl) statusEl.textContent = "برای ادامه دوباره P یا «شروع موج‌ها» را بزن.";
            draw();
        } else if (state.phase === "paused") {
            state.phase = "running";
            state.lastTs = 0;
            if (turnEl) turnEl.textContent = "موج " + U.fa(state.wave) + " از " + U.fa(state.totalWaves);
            if (statusEl) statusEl.textContent = "ادامه بده!";
            runLoop();
        }
    }

    function beginWave(n) {
        state.wave = n;
        state.queue = waveComposition(n);
        state.spawnTimer = 0.4;
        state.betweenTimer = 0;
        if (turnEl) turnEl.textContent = "موج " + U.fa(n) + " از " + U.fa(state.totalWaves);
        if (statusEl) statusEl.textContent = n === state.totalWaves
            ? "آخرین موج! نگذار به دروازه برسند."
            : "دشمن‌ها در راه‌اند؛ برج‌ها را ارتقا بده یا برج جدید بساز.";
        log("موج " + U.fa(n) + " شروع شد (" + U.fa(state.queue.length) + " دشمن).");
    }

    function runLoop() {
        if (!state || state.phase !== "running") return;
        if (raf) cancelAnimationFrame(raf);
        const run = state.run;
        const loop = ts => {
            if (!state || state.run !== run || state.phase !== "running") return;
            const dt = state.lastTs ? Math.min(0.04, (ts - state.lastTs) / 1000) : 0.016;
            state.lastTs = ts;
            update(dt);
            if (!state || state.run !== run) return;
            draw();
            if (state.phase === "running") raf = requestAnimationFrame(loop);
        };
        raf = requestAnimationFrame(loop);
    }

    function spawnEnemy(spec) {
        const e = {
            id: nextEnemyId++,
            kind: spec.kind,
            hp: spec.hp,
            maxHp: spec.hp,
            speed: spec.speed,
            radius: spec.radius,
            reward: spec.reward,
            leak: spec.leak,
            d: 0 + Math.random() * 6,
            x: 0,
            y: 90
        };
        const p = pathPos(e.d);
        e.x = p.x;
        e.y = p.y;
        state.enemies.push(e);
    }

    function fireTower(tower, target) {
        const def = TOWER_TYPES[tower.type];
        const st = towerStats(tower);
        const dx = target.x - tower.x;
        const dy = target.y - tower.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const reach = Math.min(st.range, Math.max(95, dist + 45));
        state.boomerangs.push({
            sx: tower.x,
            sy: tower.y,
            x: tower.x,
            y: tower.y,
            dirX: dx / dist,
            dirY: dy / dist,
            reach: reach,
            s: 0,
            phase: "out",
            speedOut: st.speedOut,
            speedBack: st.speedBack,
            radius: st.radius,
            dmg: st.dmg,
            color: st.color,
            spin: Math.random() * Math.PI * 2,
            hit: {}
        });
    }

    function update(dt) {
        state.elapsed += dt;
        if (state.betweenTimer > 0) {
            state.betweenTimer -= dt;
            const sec = Math.max(0, Math.ceil(state.betweenTimer));
            if (statusEl) statusEl.textContent = "موج بعدی تا " + U.fa(sec) + " ثانیهٔ دیگر... الان وقت ساختن و ارتقاست.";
            if (state.betweenTimer <= 0) beginWave(state.wave + 1);
        }

        /* تولید دشمن */
        if (state.queue.length) {
            state.spawnTimer -= dt;
            if (state.spawnTimer <= 0) {
                spawnEnemy(state.queue.shift());
                state.spawnTimer = Math.max(0.45, 0.95 - state.wave * 0.05);
            }
        }

        /* دشمن‌ها */
        for (let i = state.enemies.length - 1; i >= 0; i--) {
            const e = state.enemies[i];
            e.d += e.speed * dt;
            const p = pathPos(e.d);
            e.x = p.x;
            e.y = p.y;
            e.angle = p.angle;
            if (e.d >= SEGMENTS.total) {
                state.enemies.splice(i, 1);
                state.lives = Math.max(0, state.lives - e.leak);
                if (window.FX && FX.vibrate) FX.vibrate(30);
                log("دشمن به دروازه رسید! " + U.fa(e.leak) + " جان کم شد.");
                if (state.lives <= 0) {
                    finish(false);
                    return;
                }
            }
        }

        /* برج‌ها */
        state.towers.forEach(tower => {
            if (!tower) return;
            const st = towerStats(tower);
            tower.cd -= dt;
            if (tower.cd > 0) return;
            let target = null;
            for (let i = 0; i < state.enemies.length; i++) {
                const e = state.enemies[i];
                if (Math.hypot(e.x - tower.x, e.y - tower.y) <= st.range + e.radius) {
                    if (!target || e.d > target.d) target = e;
                }
            }
            if (target) {
                tower.cd = st.cd;
                tower.angle = Math.atan2(target.y - tower.y, target.x - tower.x);
                fireTower(tower, target);
            }
        });

        /* بومرنگ‌ها */
        for (let i = state.boomerangs.length - 1; i >= 0; i--) {
            const b = state.boomerangs[i];
            if (b.phase === "out") {
                b.s += b.speedOut * dt;
                if (b.s >= b.reach) {
                    b.s = b.reach;
                    b.phase = "back";
                }
            } else {
                b.s -= b.speedBack * dt;
                if (b.s <= 0) {
                    state.boomerangs.splice(i, 1);
                    continue;
                }
            }
            const t = b.s / b.reach;
            const curve = Math.sin(Math.PI * Math.max(0, Math.min(1, t))) * 34 * (b.phase === "out" ? 1 : -1);
            const nx = -b.dirY;
            const ny = b.dirX;
            b.x = b.sx + b.dirX * b.s + nx * curve;
            b.y = b.sy + b.dirY * b.s + ny * curve;
            b.spin += dt * 17;

            for (let j = state.enemies.length - 1; j >= 0; j--) {
                const e = state.enemies[j];
                const hitRadius = b.radius + e.radius;
                const dx = e.x - b.x;
                const dy = e.y - b.y;
                if (dx * dx + dy * dy > hitRadius * hitRadius) continue;
                const last = b.hit[e.id];
                if (last !== undefined && state.elapsed - last < 0.42) continue;
                b.hit[e.id] = state.elapsed;
                e.hp -= b.dmg;
                if (e.hp <= 0) {
                    state.enemies.splice(j, 1);
                    state.coins += e.reward;
                    state.kills++;
                    if (window.FX && FX.sound) FX.sound("click");
                }
            }
        }

        /* پایان موج */
        if (state.phase === "running" && !state.queue.length && !state.enemies.length && state.betweenTimer <= 0) {
            if (state.wave >= state.totalWaves) {
                finish(true);
                return;
            }
            if (state.wave > 0) {
                const bonus = 20 + state.wave * 8;
                state.coins += bonus;
                log("موج " + U.fa(state.wave) + " پاک شد؛ " + U.fa(bonus) + " سکه جایزه گرفتی.");
                state.betweenTimer = 3;
            }
        }

        syncHud();
    }

    function finish(win) {
        if (!state || state.over) return;
        state.over = true;
        state.phase = "over";
        if (raf) {
            cancelAnimationFrame(raf);
            raf = 0;
        }
        draw();
        syncHud();
        const duration = Math.max(1, Math.round(state.elapsed));
        if (turnEl) turnEl.textContent = win ? "🏆 همهٔ موج‌ها دفع شد!" : "💔 دروازه سقوط کرد";
        if (statusEl) statusEl.textContent = win
            ? "با " + U.fa(state.lives) + " جان باقی‌مانده از دروازه محافظت کردی."
            : "در موج " + U.fa(state.wave) + " از " + U.fa(state.totalWaves) + " شکست خوردی.";
        if (window.FX) {
            if (win) FX.celebrate();
            else if (FX.sound) FX.sound("click");
        }
        if (window.AppStats) {
            window.AppStats.record("defense", win ? "win" : "loss", {
                level: state.level,
                duration: duration,
                score: state.lives,
                scoreLabel: "بیشترین جان باقی‌مانده: " + U.fa(state.lives),
                detail: win ? "دفاع تا موج " + state.wave + " با " + state.lives + " جان" : "سقوط در موج " + state.wave
            });
        }
        if (window.Result) {
            window.Result.show({
                icon: win ? "🏆" : "🪃",
                title: win ? "دروازه امن ماند!" : "دروازه سقوط کرد",
                text: win
                    ? "هر " + U.fa(state.totalWaves) + " موج را دفع کردی و " + U.fa(state.lives) + " جان برایت ماند."
                    : "دشمن‌ها در موج " + U.fa(state.wave) + " از " + U.fa(state.totalWaves) + " به دروازه رسیدند؛ با برج‌های بیشتری دوباره امتحان کن.",
                stats: [
                    { label: "جان باقی‌مانده", value: U.fa(state.lives) },
                    { label: "دشمن‌های نابودشده", value: U.fa(state.kills) },
                    { label: "زمان", value: U.fa(duration) + " ثانیه" }
                ],
                actions: [
                    { label: "بازی جدید", onClick: () => newGame(true) },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => { if (window.App) window.App.show("home"); } }
                ]
            });
        }
    }

    function syncHud() {
        if (!state) return;
        if (livesEl) livesEl.textContent = U.fa(state.lives);
        if (coinsEl) coinsEl.textContent = U.fa(state.coins);
        if (waveEl) waveEl.textContent = U.fa(state.wave) + " / " + U.fa(state.totalWaves);
        if (!state.over) {
            if (state.phase === "idle") {
                if (turnEl) turnEl.textContent = "آمادهٔ دفاع — " + LEVEL_NAMES[state.level];
            } else if (state.phase === "running" && turnEl && state.betweenTimer <= 0) {
                turnEl.textContent = state.wave ? "موج " + U.fa(state.wave) + " از " + U.fa(state.totalWaves) : "آماده";
            }
        }
        updateShop();
    }

    /* ---------- فروشگاه ---------- */
    function renderShop() {
        if (!shopEl) return;
        shopEl.innerHTML = "";
        Object.keys(TOWER_TYPES).forEach(id => {
            const def = TOWER_TYPES[id];
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "defense-shop-item" + (state && state.buildType === id && state.selectedPad < 0 ? " active" : "");
            btn.dataset.type = id;
            btn.innerHTML =
                '<span class="dsi-icon">' + def.icon + "</span>" +
                '<span class="dsi-copy"><strong>' + def.name + "</strong><small>آسیب " + U.fa(Math.round(def.dmg)) +
                " · برد " + U.fa(Math.round(def.range)) + "</small></span>" +
                '<span class="dsi-cost">' + U.fa(def.cost) + " 🪙</span>";
            btn.disabled = !state || state.coins < def.cost || state.phase === "over";
            btn.setAttribute("aria-pressed", state && state.buildType === id && state.selectedPad < 0 ? "true" : "false");
            shopEl.appendChild(btn);
        });
        const info = document.createElement("div");
        info.className = "defense-shop-note";
        info.id = "defenseShopNote";
        shopEl.appendChild(info);
        updateShop();
    }

    function updateShop() {
        if (!state || !shopEl) return;
        shopEl.querySelectorAll(".defense-shop-item").forEach(btn => {
            const def = TOWER_TYPES[btn.dataset.type];
            if (!def) return;
            const active = state.buildType === btn.dataset.type && state.selectedPad < 0;
            btn.classList.toggle("active", active);
            btn.setAttribute("aria-pressed", active ? "true" : "false");
            btn.disabled = state.coins < def.cost || state.phase === "over";
        });
        const note = document.getElementById("defenseShopNote");
        if (!note) return;
        if (state.selectedPad >= 0 && state.towers[state.selectedPad]) {
            const tower = state.towers[state.selectedPad];
            const def = TOWER_TYPES[tower.type];
            const cost = upgradeCost(tower);
            const maxed = tower.level >= 3;
            note.innerHTML = "";
            const text = document.createElement("div");
            text.className = "dsn-info";
            text.textContent = def.icon + " " + def.name + " — سطح " + U.fa(tower.level) + (maxed ? " (حداکثر)" : "");
            note.appendChild(text);
            if (!maxed) {
                const up = document.createElement("button");
                up.type = "button";
                up.className = "btn small";
                up.id = "defenseUpgrade";
                up.textContent = "ارتقا — " + U.fa(cost) + " 🪙";
                up.disabled = state.coins < cost || state.phase === "over";
                up.addEventListener("click", () => upgradeSelected());
                note.appendChild(up);
            }
        } else {
            note.textContent = "بومرنگ‌ها به دشمن‌ها آسیب می‌زنند و برمی‌گردند؛ هر برج را تا سطح ۳ می‌توانی ارتقا بدهی.";
        }
    }

    function upgradeSelected() {
        if (!state || state.selectedPad < 0) return;
        const tower = state.towers[state.selectedPad];
        if (!tower || tower.level >= 3) return;
        const cost = upgradeCost(tower);
        if (state.coins < cost) return;
        state.coins -= cost;
        tower.level++;
        if (window.FX && FX.sound) FX.sound("click");
        log(TOWER_TYPES[tower.type].name + " به سطح " + U.fa(tower.level) + " ارتقا یافت.");
        syncHud();
        draw();
    }

    function buildOnPad(padIndex) {
        if (!state || state.over) return;
        if (state.towers[padIndex]) {
            state.selectedPad = padIndex;
            updateShop();
            draw();
            return;
        }
        const def = TOWER_TYPES[state.buildType];
        if (!def) return;
        if (state.coins < def.cost) {
            if (statusEl) statusEl.textContent = "سکه کافی نداری؛ با نابود کردن دشمن‌ها سکه جمع کن.";
            return;
        }
        const pad = PADS[padIndex];
        state.coins -= def.cost;
        state.towers[padIndex] = {
            type: def.id,
            pad: padIndex,
            x: pad.x,
            y: pad.y,
            level: 1,
            cd: 0.2,
            angle: -Math.PI / 2
        };
        state.selectedPad = padIndex;
        if (window.FX && FX.sound) FX.sound("click");
        log(def.name + " روی جایگاه ساخته شد.");
        syncHud();
        draw();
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

    function draw() {
        if (!state) return;
        /* پس‌زمینه */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#0d1528");
        bg.addColorStop(1, "#080d18");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        /* شبکه */
        ctx.strokeStyle = "rgba(139, 123, 255, 0.07)";
        ctx.lineWidth = 1;
        for (let c = 0; c <= 16; c++) {
            ctx.beginPath();
            ctx.moveTo(c * CELL + 0.5, 0);
            ctx.lineTo(c * CELL + 0.5, H);
            ctx.stroke();
        }
        for (let r = 0; r <= 9; r++) {
            ctx.beginPath();
            ctx.moveTo(0, r * CELL + 0.5);
            ctx.lineTo(W, r * CELL + 0.5);
            ctx.stroke();
        }

        /* زمین‌های ساخت‌پذیر */
        PADS.forEach(pad => {
            const tower = state.towers[pad.index];
            if (tower) return;
            const can = state.coins >= TOWER_TYPES[state.buildType].cost && state.phase !== "over";
            ctx.save();
            ctx.translate(pad.x, pad.y);
            ctx.fillStyle = can ? "rgba(139, 123, 255, 0.13)" : "rgba(148, 163, 184, 0.07)";
            roundRect(-23, -23, 46, 46, 12);
            ctx.fill();
            ctx.strokeStyle = can ? "rgba(179, 164, 255, 0.55)" : "rgba(148, 163, 184, 0.25)";
            ctx.lineWidth = 2;
            ctx.setLineDash([5, 5]);
            roundRect(-23, -23, 46, 46, 12);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.fillStyle = can ? "rgba(199, 210, 254, 0.6)" : "rgba(148, 163, 184, 0.35)";
            ctx.font = "700 18px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("+", 0, 0);
            ctx.restore();
        });

        /* مسیر */
        ctx.save();
        ctx.lineJoin = "round";
        ctx.lineCap = "round";
        ctx.strokeStyle = "rgba(6, 10, 20, 0.85)";
        ctx.lineWidth = 58;
        ctx.beginPath();
        ctx.moveTo(WAYPOINTS[0].x, WAYPOINTS[0].y);
        for (let i = 1; i < WAYPOINTS.length; i++) ctx.lineTo(WAYPOINTS[i].x, WAYPOINTS[i].y);
        ctx.stroke();
        ctx.strokeStyle = "#1a2540";
        ctx.lineWidth = 50;
        ctx.beginPath();
        ctx.moveTo(WAYPOINTS[0].x, WAYPOINTS[0].y);
        for (let i = 1; i < WAYPOINTS.length; i++) ctx.lineTo(WAYPOINTS[i].x, WAYPOINTS[i].y);
        ctx.stroke();
        ctx.strokeStyle = "rgba(125, 211, 252, 0.32)";
        ctx.lineWidth = 3;
        ctx.setLineDash([12, 16]);
        ctx.beginPath();
        ctx.moveTo(WAYPOINTS[0].x, WAYPOINTS[0].y);
        for (let i = 1; i < WAYPOINTS.length; i++) ctx.lineTo(WAYPOINTS[i].x, WAYPOINTS[i].y);
        ctx.stroke();
        ctx.restore();

        /* دروازه */
        ctx.save();
        ctx.translate(30, 450);
        ctx.fillStyle = "rgba(251, 113, 133, 0.16)";
        roundRect(-18, -34, 36, 68, 12);
        ctx.fill();
        ctx.strokeStyle = "rgba(251, 113, 133, 0.75)";
        ctx.lineWidth = 2.5;
        roundRect(-18, -34, 36, 68, 12);
        ctx.stroke();
        ctx.font = "22px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("🏰", 0, 0);
        ctx.restore();

        /* جای شروع دشمن */
        ctx.save();
        ctx.fillStyle = "rgba(251, 191, 36, 0.75)";
        ctx.font = "700 13px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("ورود دشمن ←", 120, 66);
        ctx.restore();

        /* برج‌ها */
        state.towers.forEach(tower => {
            if (!tower) return;
            const def = TOWER_TYPES[tower.type];
            const st = towerStats(tower);
            const selected = state.selectedPad === tower.pad;
            if (selected) {
                ctx.save();
                ctx.fillStyle = "rgba(179, 164, 255, 0.07)";
                ctx.strokeStyle = "rgba(179, 164, 255, 0.45)";
                ctx.lineWidth = 1.5;
                ctx.setLineDash([6, 6]);
                ctx.beginPath();
                ctx.arc(tower.x, tower.y, st.range, 0, Math.PI * 2);
                ctx.fill();
                ctx.stroke();
                ctx.restore();
            }
            ctx.save();
            ctx.translate(tower.x, tower.y);
            /* پایه */
            ctx.fillStyle = "rgba(10, 16, 32, 0.9)";
            ctx.beginPath();
            ctx.arc(0, 4, 25, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = "rgba(30, 41, 70, 0.95)";
            ctx.beginPath();
            ctx.arc(0, 0, 23, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = selected ? "#ffffff" : def.color;
            ctx.lineWidth = selected ? 3 : 2;
            ctx.beginPath();
            ctx.arc(0, 0, 23, 0, Math.PI * 2);
            ctx.stroke();
            /* نشانگرها */
            for (let i = 0; i < tower.level; i++) {
                ctx.fillStyle = "#fde68a";
                ctx.beginPath();
                ctx.arc(-7 + i * 7, 19, 3, 0, Math.PI * 2);
                ctx.fill();
            }
            /* آیکون */
            ctx.font = "21px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(def.icon, 0, -1);
            ctx.restore();
        });

        /* دشمن‌ها */
        state.enemies.forEach(e => {
            ctx.save();
            ctx.translate(e.x, e.y);
            let color = "#fb7185";
            if (e.kind === "fast") color = "#fbbf24";
            else if (e.kind === "tank") color = "#a78bfa";
            ctx.fillStyle = "rgba(0,0,0,.35)";
            ctx.beginPath();
            ctx.arc(2, 4, e.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = color;
            ctx.beginPath();
            ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,.45)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            /* چشم */
            ctx.fillStyle = "#0b1020";
            ctx.beginPath();
            ctx.arc(-e.radius * 0.32, -e.radius * 0.15, Math.max(1.8, e.radius * 0.16), 0, Math.PI * 2);
            ctx.arc(e.radius * 0.32, -e.radius * 0.15, Math.max(1.8, e.radius * 0.16), 0, Math.PI * 2);
            ctx.fill();
            /* نوار جان */
            const pct = Math.max(0, Math.min(1, e.hp / e.maxHp));
            const bw = 32;
            ctx.fillStyle = "rgba(4, 8, 18, 0.75)";
            roundRect(-bw / 2, -e.radius - 13, bw, 5, 2.5);
            ctx.fill();
            ctx.fillStyle = pct > 0.5 ? "#34d399" : pct > 0.25 ? "#fbbf24" : "#fb7185";
            roundRect(-bw / 2, -e.radius - 13, Math.max(2, bw * pct), 5, 2.5);
            ctx.fill();
            ctx.restore();
        });

        /* بومرنگ‌ها */
        state.boomerangs.forEach(b => {
            ctx.save();
            ctx.translate(b.x, b.y);
            ctx.rotate(b.spin);
            const size = b.radius + 4;
            ctx.strokeStyle = b.color;
            ctx.lineWidth = 5;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.shadowColor = b.color;
            ctx.shadowBlur = 12;
            ctx.beginPath();
            ctx.moveTo(-size, -size * 0.35);
            ctx.lineTo(0, 0);
            ctx.lineTo(size, -size * 0.35);
            ctx.stroke();
            ctx.restore();
        });

        /* حالت‌های ویژه */
        if (state.phase === "idle") {
            ctx.fillStyle = "rgba(4, 8, 18, 0.5)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#eef2ff";
            ctx.font = "800 38px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("آماده‌ای از دروازه دفاع کنی؟", W / 2, H / 2 - 14);
            ctx.font = "600 19px Tahoma, sans-serif";
            ctx.fillStyle = "#c7d2fe";
            ctx.fillText("برج بساز و بعد «شروع موج‌ها» را بزن", W / 2, H / 2 + 30);
        } else if (state.phase === "paused") {
            ctx.fillStyle = "rgba(4, 8, 18, 0.55)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "#eef2ff";
            ctx.font = "800 40px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("توقف", W / 2, H / 2 + 10);
        } else if (state.phase === "running" && state.betweenTimer > 0) {
            ctx.fillStyle = "rgba(4, 8, 18, 0.28)";
            ctx.fillRect(0, 0, W, 50);
            ctx.fillStyle = "#fde68a";
            ctx.font = "700 18px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("موج بعدی: " + U.fa(Math.ceil(state.betweenTimer)) + " ثانیه", W / 2, 32);
        }
    }

    /* ---------- ورودی ---------- */
    function canvasPoint(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (W / rect.width),
            y: (e.clientY - rect.top) * (H / rect.height)
        };
    }

    canvas.addEventListener("click", e => {
        if (!state) return;
        const pt = canvasPoint(e);
        let clickedTower = -1;
        state.towers.forEach(tower => {
            if (!tower) return;
            if (Math.hypot(pt.x - tower.x, pt.y - tower.y) <= 30) clickedTower = tower.pad;
        });
        if (clickedTower !== -1) {
            state.selectedPad = clickedTower;
            updateShop();
            draw();
            return;
        }
        let clickedPad = -1;
        for (let i = 0; i < PADS.length; i++) {
            const pad = PADS[i];
            if (Math.abs(pt.x - pad.x) <= 28 && Math.abs(pt.y - pad.y) <= 28) {
                clickedPad = i;
                break;
            }
        }
        if (clickedPad !== -1) buildOnPad(clickedPad);
        else {
            state.selectedPad = -1;
            updateShop();
            draw();
        }
    });

    shopEl.addEventListener("click", e => {
        const btn = e.target.closest(".defense-shop-item");
        if (!btn || !state || btn.disabled) return;
        state.buildType = btn.dataset.type;
        state.selectedPad = -1;
        if (statusEl) statusEl.textContent = "نوع برج انتخاب شد؛ روی یک جایگاه خالی کلیک کن.";
        updateShop();
        draw();
    });

    document.addEventListener("keydown", e => {
        const sec = document.getElementById("game-defense");
        if (!sec || !sec.classList.contains("active")) return;
        if (e.code !== "KeyP") return;
        const modalOpen = ["setupModal", "settingsModal", "resultOverlay", "tutorialModal"].some(id => {
            const m = document.getElementById(id);
            return m && !m.classList.contains("hidden");
        });
        if (modalOpen) return;
        e.preventDefault();
        togglePause();
    });

    startBtn.addEventListener("click", startWaves);
    pauseBtn.addEventListener("click", togglePause);
    newBtn.addEventListener("click", () => newGame(false));

    window.Games.defense = {
        start() {
            newGame(false);
        },
        stop() {
            if (raf) {
                cancelAnimationFrame(raf);
                raf = 0;
            }
            if (state) state.run++;
            if (window.Result) window.Result.hide();
        },
        save() {
            if (!state || state.over) return null;
            const kindOk = k => k === "normal" || k === "fast" || k === "tank";
            const packSpec = e => ({
                kind: e.kind, hp: e.hp, speed: e.speed,
                radius: e.radius, reward: e.reward, leak: e.leak
            });
            return {
                data: {
                    coins: state.coins,
                    lives: state.lives,
                    wave: state.wave,
                    phase: state.phase,
                    elapsed: state.elapsed,
                    kills: state.kills,
                    spawnTimer: state.spawnTimer,
                    betweenTimer: state.betweenTimer,
                    buildType: state.buildType,
                    towers: state.towers.filter(Boolean).map(t => ({
                        pad: t.pad, type: t.type, level: t.level, cd: t.cd, angle: t.angle
                    })),
                    enemies: state.enemies.map(e => ({
                        id: e.id, kind: e.kind, hp: e.hp, maxHp: e.maxHp, speed: e.speed,
                        radius: e.radius, reward: e.reward, leak: e.leak, d: e.d
                    })),
                    queue: state.queue.map(packSpec),
                    log: state.log.slice(-6)
                },
                meta: {
                    level: state.level,
                    summary: "موج " + U.fa(state.wave) + " از " + U.fa(state.totalWaves) +
                        " · " + U.fa(state.lives) + " جان · " + U.fa(state.coins) + " سکه"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.towers) || !Array.isArray(d.enemies) || !Array.isArray(d.queue)) {
                throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
            }
            meta = meta || {};
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const totalWaves = WAVES[level];
            const numIn = (v, lo, hi, fallback) => {
                const n = Number(v);
                return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
            };
            const intIn = (v, lo, hi, fallback) => Math.floor(numIn(v, lo, hi, fallback));

            const phase = d.phase === "idle" || d.phase === "running" || d.phase === "paused" ? d.phase : null;
            if (!phase) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
            const wave = intIn(d.wave, 0, totalWaves, 0);
            if (phase === "idle" && wave !== 0) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
            if (phase !== "idle" && wave < 1) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");

            const lives = intIn(d.lives, 1, MAX_LIVES, MAX_LIVES);
            const coins = intIn(d.coins, 0, 9999999, 0);
            const elapsed = numIn(d.elapsed, 0, 86400, 0);
            const kills = intIn(d.kills, 0, 1000000, 0);
            const spawnTimer = numIn(d.spawnTimer, 0, 10, 0);
            const betweenTimer = numIn(d.betweenTimer, 0, 10, 0);
            const buildType = Object.prototype.hasOwnProperty.call(TOWER_TYPES, d.buildType) ? d.buildType : "swift";

            if (d.towers.length > PADS.length) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
            const towers = [];
            d.towers.forEach(raw => {
                if (!raw || typeof raw !== "object") throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                const pad = Math.trunc(Number(raw.pad));
                if (!Number.isInteger(pad) || pad < 0 || pad >= PADS.length || towers[pad]) {
                    throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                }
                if (!Object.prototype.hasOwnProperty.call(TOWER_TYPES, raw.type)) {
                    throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                }
                const padPos = PADS[pad];
                towers[pad] = {
                    type: raw.type,
                    pad: pad,
                    x: padPos.x,
                    y: padPos.y,
                    level: intIn(raw.level, 1, 3, 1),
                    cd: numIn(raw.cd, 0, 30, 0),
                    angle: numIn(raw.angle, -10, 10, -Math.PI / 2)
                };
            });

            const kindOk = k => k === "normal" || k === "fast" || k === "tank";
            if (d.enemies.length > 200) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
            const usedIds = new Set();
            let maxId = nextEnemyId;
            const enemies = d.enemies.map(raw => {
                if (!raw || typeof raw !== "object" || !kindOk(raw.kind)) {
                    throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                }
                const id = Math.trunc(Number(raw.id));
                if (!Number.isInteger(id) || id <= 0 || usedIds.has(id)) {
                    throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                }
                const maxHp = numIn(raw.maxHp, 1, 1000000, 0);
                const hp = numIn(raw.hp, 0.1, maxHp, 0);
                if (!(hp > 0) || !(maxHp > 0)) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                const dd = Number(raw.d);
                if (!Number.isFinite(dd) || dd < 0 || dd >= SEGMENTS.total) {
                    throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                }
                usedIds.add(id);
                if (id > maxId) maxId = id;
                const p = pathPos(dd);
                return {
                    id: id,
                    kind: raw.kind,
                    hp: hp,
                    maxHp: maxHp,
                    speed: numIn(raw.speed, 5, 400, 50),
                    radius: numIn(raw.radius, 5, 40, 13),
                    reward: intIn(raw.reward, 0, 1000, 0),
                    leak: intIn(raw.leak, 1, 5, 1),
                    d: dd,
                    x: p.x,
                    y: p.y,
                    angle: p.angle
                };
            });

            if (d.queue.length > 120) throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
            const queue = d.queue.map(raw => {
                if (!raw || typeof raw !== "object" || !kindOk(raw.kind)) {
                    throw new Error("ذخیرهٔ برج بومرنگ معتبر نیست");
                }
                return {
                    kind: raw.kind,
                    hp: intIn(raw.hp, 1, 1000000, 0),
                    speed: numIn(raw.speed, 5, 400, 50),
                    radius: numIn(raw.radius, 5, 40, 13),
                    reward: intIn(raw.reward, 0, 1000, 0),
                    leak: intIn(raw.leak, 1, 5, 1)
                };
            }).filter(p => p.hp > 0);

            const prevRun = state ? state.run : 0;
            cancelAnimationFrame(raf);
            raf = 0;
            nextEnemyId = maxId + 1;
            if (window.Result) window.Result.hide();
            state = {
                level: level,
                coins: coins,
                lives: lives,
                totalWaves: totalWaves,
                wave: wave,
                towers: towers,
                enemies: enemies,
                boomerangs: [],
                queue: queue,
                spawnTimer: spawnTimer,
                betweenTimer: betweenTimer,
                elapsed: elapsed,
                kills: kills,
                buildType: buildType,
                selectedPad: -1,
                phase: phase,
                over: false,
                log: [],
                run: prevRun + 1,
                lastTs: 0
            };
            (Array.isArray(d.log) ? d.log : []).slice(-6).forEach(line => {
                if (typeof line === "string") log(line.slice(0, 200));
            });
            log("بازی ذخیره‌شده ادامه یافت — موج " + U.fa(wave) + " از " + U.fa(totalWaves) + ".");

            if (phase === "idle") {
                if (turnEl) turnEl.textContent = "آمادهٔ دفاع — " + LEVEL_NAMES[level];
                if (statusEl) statusEl.textContent = "بازی ذخیره‌شده ادامه یافت؛ برج بساز و «شروع موج‌ها» را بزن.";
            } else if (phase === "paused") {
                if (turnEl) turnEl.textContent = "توقف";
                if (statusEl) statusEl.textContent = "برای ادامه دوباره P یا «شروع موج‌ها» را بزن.";
            } else {
                if (statusEl) {
                    statusEl.textContent = betweenTimer > 0
                        ? "بین موج‌ها؛ برج‌ها را ارتقا بده یا برج جدید بساز."
                        : "بازی ذخیره‌شده ادامه یافت — دشمن‌ها در راه‌اند.";
                }
            }
            renderShop();
            syncHud();
            draw();
            if (phase === "running") runLoop();
        }
    };
})();
