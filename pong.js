/* ======================= پینگ پونگ ======================= */
(function () {
    "use strict";

    const W = 800;
    const H = 480;
    const PW = 12;
    const PH = 86;
    const MARGIN = 22;
    const BALL_R = 9;
    const WIN_SCORE = 7;

    const canvas = document.getElementById("pongCanvas");
    const ctx = canvas.getContext("2d");
    const statusEl = document.getElementById("pongStatus");
    const s1El = document.getElementById("pongS1");
    const s2El = document.getElementById("pongS2");
    const hintEl = document.getElementById("pongHint");
    const startBtn = document.getElementById("pongStart");
    const newBtn = document.getElementById("pongNew");
    const logEl = document.getElementById("pongLog");

    let game = null;
    let raf = null;
    const keys = Object.create(null);

    /* ---------- جلوه‌های بصری ---------- */
    const trail = [];
    const sparks = [];
    const stars = Array.from({ length: 52 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.5 + Math.random() * 1.5,
        a: 0.06 + Math.random() * 0.3,
        p: Math.random() * Math.PI * 2
    }));

    function spawnSparks(x, y, color, n) {
        for (let i = 0; i < (n || 9); i++) {
            const a = Math.random() * Math.PI * 2;
            const s = 1.1 + Math.random() * 4;
            sparks.push({
                x, y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s,
                life: 1,
                decay: 0.02 + Math.random() * 0.03,
                r: 1 + Math.random() * 2.2,
                color
            });
        }
        if (sparks.length > 90) sparks.splice(0, sparks.length - 90);
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 18) logEl.removeChild(logEl.lastChild);
    }

    function syncUI() {
        s1El.textContent = U.fa(game.scores[0]);
        s2El.textContent = U.fa(game.scores[1]);

        if (game.over) {
            const winner = game.scores[0] > game.scores[1] ? 0 : 1;
            statusEl.textContent = game.mode === "duo"
                ? "🎉 بازیکن " + U.fa(winner + 1) + " برنده شد!"
                : (winner === 0 ? "🎉 شما برنده شدید!" : "کامپیوتر برنده شد");
        } else if (!game.running) {
            statusEl.textContent = "متوقف — برای شروع دکمه را بزن";
        } else {
            statusEl.textContent = "در جریان بازی";
        }

        startBtn.textContent = game.running ? "توقف" : "شروع";
    }

    function newGame() {
        const conf = (window.AppSettings && AppSettings.pong) || { mode: "cpu", level: 2 };
        const oldRun = game ? game.run : 0;

        game = {
            mode: conf.mode,
            level: conf.level,
            running: false,
            over: false,
            scores: [0, 0],
            p1: H / 2,
            p2: H / 2,
            p1Target: H / 2,
            mouseActive: false,
            ball: { x: W / 2, y: H / 2, dx: 0, dy: 0 },
            speed: 6,
            serving: true,
            serveTimer: 60,
            serveDir: -1,
            aiError: 0,
            aiTick: 0,
            startedAt: 0,
            run: oldRun + 1
        };

        hintEl.textContent = conf.mode === "cpu"
            ? "موس یا کلیدهای W و S برای حرکت راکت شما."
            : "بازیکن ۱: W و S — بازیکن ۲: کلیدهای بالا و پایین.";

        logEl.innerHTML = "";
        log("برای شروع دکمه «شروع» یا روی زمین کلیک کن.");
        trail.length = 0;
        sparks.length = 0;
        cancelAnimationFrame(raf);
        draw();
        syncUI();
    }

    function startLoop() {
        if (!game) return;
        if (!game.startedAt) game.startedAt = Date.now();
        game.running = true;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
        syncUI();
    }

    function pause() {
        if (!game) return;
        game.running = false;
        cancelAnimationFrame(raf);
        syncUI();
    }

    function resetBall(dir) {
        game.ball = {
            x: W / 2,
            y: H / 2 + (Math.random() * 80 - 40),
            dx: 0,
            dy: 0
        };
        game.speed = 6;
        game.serving = true;
        game.serveTimer = 55;
        game.serveDir = dir;
    }

    function point(to) {
        game.scores[to]++;
        log(game.mode === "duo"
            ? "امتیاز برای بازیکن " + U.fa(to + 1) + "!"
            : (to === 0 ? "امتیاز برای شما!" : "امتیاز برای حریف!"));

        if (game.scores[to] >= WIN_SCORE) {
            game.over = true;
            game.running = false;
            cancelAnimationFrame(raf);
            spawnSparks(game.ball.x, game.ball.y, "251,191,36", 24);
            if (window.FX && (game.mode === "duo" || to === 0)) FX.celebrate();
            syncUI();
            log(game.mode === "duo"
                ? "🏆 بازیکن " + U.fa(to + 1) + " برنده شد!"
                : (to === 0 ? "🏆 بردی!" : "باختی — دوباره تلاش کن."));
            if (window.AppStats) {
                window.AppStats.record("pong", to === 0 ? "win" : "loss", {
                    mode: game.mode,
                    level: game.level,
                    duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
                    detail: "امتیاز " + U.fa(game.scores[0]) + "–" + U.fa(game.scores[1])
                });
            }
            return;
        }

        resetBall(to === 0 ? 1 : -1);
        syncUI();
    }

    function serve() {
        const angle = (Math.random() * 0.5 - 0.25);
        const dir = game.serveDir;
        game.ball.dx = Math.cos(angle) * game.speed * dir;
        game.ball.dy = Math.sin(angle) * game.speed;
        game.serving = false;
    }

    function paddleHit(paddleY, isLeft) {
        const rel = U.clamp((game.ball.y - paddleY) / (PH / 2), -1, 1);
        game.speed = Math.min(13.5, game.speed + 0.3);

        const angle = rel * 1.05;
        const dir = isLeft ? 1 : -1;

        spawnSparks(isLeft ? MARGIN + PW : W - MARGIN - PW, game.ball.y,
            isLeft ? "124,108,255" : "34,211,238", 12);

        game.ball.dx = Math.cos(angle) * game.speed * dir;
        game.ball.dy = Math.sin(angle) * game.speed;
        game.ball.x = isLeft ? MARGIN + PW + BALL_R + 1 : W - MARGIN - PW - BALL_R - 1;
    }

    function aiMove() {
        const p = game.p2;
        let target = H / 2;

        if (game.ball.dx > 0) {
            game.aiTick++;
            if (game.aiTick % 18 === 0) {
                const spread = game.level === 1 ? 46 : game.level === 2 ? 22 : 6;
                game.aiError = (Math.random() * 2 - 1) * spread;
            }
            target = game.ball.y + game.aiError;

            /* پیش‌بینی برخورد با دیوارهای بالا و پایین */
            if (game.level >= 2) {
                const time = Math.max(0, (W - MARGIN - PW - game.ball.x) / Math.max(1, game.ball.dx));
                const span = H - 2 * BALL_R;
                const period = span * 2;
                let raw = game.ball.y + game.ball.dy * time - BALL_R;
                raw = ((raw % period) + period) % period;
                if (raw > span) raw = period - raw;
                target = BALL_R + raw + game.aiError;
            }
        }

        const speed = game.level === 1 ? 3.6 : game.level === 2 ? 5.6 : 8.4;
        const diff = target - p;
        game.p2 += U.clamp(diff, -speed, speed);
        game.p2 = U.clamp(game.p2, PH / 2, H - PH / 2);
    }

    function movePlayers() {
        const kSpeed = 7.6;
        const p1Up = keys["w"] || keys["W"] || (game.mode === "cpu" && keys["ArrowUp"]);
        const p1Down = keys["s"] || keys["S"] || (game.mode === "cpu" && keys["ArrowDown"]);

        if (p1Up) { game.p1 -= kSpeed; game.mouseActive = false; }
        if (p1Down) { game.p1 += kSpeed; game.mouseActive = false; }

        if (game.mouseActive) {
            const diff = game.p1Target - game.p1;
            game.p1 += U.clamp(diff, -12, 12);
        }

        game.p1 = U.clamp(game.p1, PH / 2, H - PH / 2);

        if (game.mode === "duo") {
            if (keys["ArrowUp"]) game.p2 -= kSpeed;
            if (keys["ArrowDown"]) game.p2 += kSpeed;
            game.p2 = U.clamp(game.p2, PH / 2, H - PH / 2);
        } else {
            aiMove();
        }
    }

    function update() {
        if (!game || !game.running || game.over) return;

        movePlayers();

        if (game.serving) {
            game.serveTimer--;
            if (game.serveTimer <= 0) serve();
            return;
        }

        game.ball.x += game.ball.dx;
        game.ball.y += game.ball.dy;

        trail.push({ x: game.ball.x, y: game.ball.y });
        if (trail.length > 16) trail.shift();

        if (game.ball.y < BALL_R) {
            game.ball.y = BALL_R;
            game.ball.dy = Math.abs(game.ball.dy);
        }
        if (game.ball.y > H - BALL_R) {
            game.ball.y = H - BALL_R;
            game.ball.dy = -Math.abs(game.ball.dy);
        }

        const leftX = MARGIN + PW;
        const rightX = W - MARGIN - PW;

        if (game.ball.dx < 0 &&
            game.ball.x - BALL_R <= leftX &&
            game.ball.x > MARGIN - 10 &&
            Math.abs(game.ball.y - game.p1) <= PH / 2 + BALL_R) {
            paddleHit(game.p1, true);
        }

        if (game.ball.dx > 0 &&
            game.ball.x + BALL_R >= rightX &&
            game.ball.x < W - MARGIN + 10 &&
            Math.abs(game.ball.y - game.p2) <= PH / 2 + BALL_R) {
            paddleHit(game.p2, false);
        }

        if (game.ball.x < -20) point(1);
        else if (game.ball.x > W + 20) point(0);
    }

    function draw() {
        if (!game) return;

        const now = performance.now();

        /* پس‌زمینه */
        const bg = ctx.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, "#0a1226");
        bg.addColorStop(0.5, "#070d1c");
        bg.addColorStop(1, "#05080f");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        /* هالهٔ نور دو طرف */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const glowL = ctx.createRadialGradient(0, H / 2, 0, 0, H / 2, H * 0.95);
        glowL.addColorStop(0, "rgba(124,108,255,.20)");
        glowL.addColorStop(0.55, "rgba(124,108,255,.05)");
        glowL.addColorStop(1, "rgba(124,108,255,0)");
        ctx.fillStyle = glowL;
        ctx.fillRect(0, 0, W / 2, H);

        const glowR = ctx.createRadialGradient(W, H / 2, 0, W, H / 2, H * 0.95);
        glowR.addColorStop(0, "rgba(34,211,238,.18)");
        glowR.addColorStop(0.55, "rgba(34,211,238,.04)");
        glowR.addColorStop(1, "rgba(34,211,238,0)");
        ctx.fillStyle = glowR;
        ctx.fillRect(W / 2, 0, W / 2, H);
        ctx.restore();

        /* غبار ستاره‌ای */
        stars.forEach(s => {
            const tw = 0.6 + 0.4 * Math.sin(now * 0.0012 + s.p);
            ctx.globalAlpha = s.a * tw;
            ctx.fillStyle = "#dbe4ff";
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        /* خط میانی */
        const lineGrad = ctx.createLinearGradient(0, 0, 0, H);
        lineGrad.addColorStop(0, "rgba(255,255,255,0)");
        lineGrad.addColorStop(0.5, "rgba(190,205,255,.35)");
        lineGrad.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = lineGrad;
        ctx.lineWidth = 3;
        ctx.setLineDash([14, 16]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 0);
        ctx.lineTo(W / 2, H);
        ctx.stroke();
        ctx.setLineDash([]);

        /* دایرهٔ میانی */
        ctx.beginPath();
        ctx.arc(W / 2, H / 2, 58, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(140,160,220,.18)";
        ctx.lineWidth = 2;
        ctx.stroke();

        /* امتیاز بزرگ پس‌زمینه */
        const scoreGrad = ctx.createLinearGradient(0, H / 2 - 90, 0, H / 2 + 90);
        scoreGrad.addColorStop(0, "rgba(255,255,255,.14)");
        scoreGrad.addColorStop(1, "rgba(255,255,255,.02)");
        ctx.fillStyle = scoreGrad;
        ctx.font = "bold 150px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText(U.fa(game.scores[0]), W / 2 - 150, H / 2);
        ctx.fillText(U.fa(game.scores[1]), W / 2 + 150, H / 2);

        /* دنبالهٔ توپ */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < trail.length; i++) {
            const k = (i + 1) / trail.length;
            const t = trail[i];
            ctx.beginPath();
            ctx.fillStyle = "rgba(150,220,255," + (k * k * 0.34).toFixed(3) + ")";
            ctx.arc(t.x, t.y, BALL_R * (0.25 + k * 0.85), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        /* راکت‌ها */
        function paddle(x, y, c1, c2, glow) {
            ctx.save();
            ctx.shadowColor = glow;
            ctx.shadowBlur = 24;

            const grad = ctx.createLinearGradient(x, 0, x + PW, 0);
            grad.addColorStop(0, c1);
            grad.addColorStop(0.5, c2);
            grad.addColorStop(1, c1);
            ctx.fillStyle = grad;
            roundRect(x, y - PH / 2, PW, PH, 6);
            ctx.fill();

            ctx.shadowBlur = 0;
            const shine = ctx.createLinearGradient(0, y - PH / 2, 0, y + PH / 2);
            shine.addColorStop(0, "rgba(255,255,255,.5)");
            shine.addColorStop(0.35, "rgba(255,255,255,.06)");
            shine.addColorStop(1, "rgba(0,0,0,.25)");
            ctx.fillStyle = shine;
            roundRect(x + 1, y - PH / 2 + 1, PW - 2, PH - 2, 5);
            ctx.fill();
            ctx.restore();
        }

        paddle(MARGIN, game.p1, "#6a58f0", "#b7adff", "rgba(124,108,255,.85)");
        paddle(W - MARGIN - PW, game.p2, "#12a7bd", "#8ef4ff", "rgba(34,211,238,.85)");

        /* ذرات */
        for (let i = sparks.length - 1; i >= 0; i--) {
            const p = sparks[i];
            p.life -= p.decay;
            if (p.life <= 0) {
                sparks.splice(i, 1);
                continue;
            }
            p.vx *= 0.96;
            p.vy = p.vy * 0.96 + 0.045;
            p.x += p.vx;
            p.y += p.vy;

            ctx.beginPath();
            ctx.fillStyle = "rgba(" + p.color + "," + (p.life * 0.95).toFixed(3) + ")";
            ctx.arc(p.x, p.y, p.r * p.life + 0.4, 0, Math.PI * 2);
            ctx.fill();
        }

        /* توپ */
        if (!game.serving || game.serveTimer > 0) {
            ctx.save();
            ctx.shadowColor = "rgba(255,255,255,.9)";
            ctx.shadowBlur = 26;

            const ballGrad = ctx.createRadialGradient(
                game.ball.x - 3, game.ball.y - 3, 1,
                game.ball.x, game.ball.y, BALL_R
            );
            ballGrad.addColorStop(0, "#ffffff");
            ballGrad.addColorStop(0.55, "#eef5ff");
            ballGrad.addColorStop(1, "#9fc4ff");
            ctx.beginPath();
            ctx.arc(game.ball.x, game.ball.y, BALL_R, 0, Math.PI * 2);
            ctx.fillStyle = ballGrad;
            ctx.fill();
            ctx.restore();
        }

        if (game.serving && game.running) {
            ctx.fillStyle = "rgba(255,255,255,.6)";
            ctx.font = "bold 22px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.fillText("آماده...", W / 2, H / 2 - 90);
        }

        if (game.over) {
            ctx.fillStyle = "rgba(3,5,12,.64)";
            ctx.fillRect(0, 0, W, H);
            ctx.fillStyle = "rgba(251,191,36,.16)";
            ctx.filter = "blur(40px)";
            ctx.beginPath();
            ctx.arc(W / 2, H / 2 - 20, 170, 0, Math.PI * 2);
            ctx.fill();
            ctx.filter = "none";

            ctx.fillStyle = "#fff";
            ctx.shadowColor = "rgba(251,191,36,.55)";
            ctx.shadowBlur = 30;
            ctx.font = "bold 42px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            const pongWin = game.scores[0] > game.scores[1];
            const pongTitle = game.mode === "duo"
                ? "🏆 بازیکن " + U.fa(pongWin ? 1 : 2) + " برنده شد!"
                : (pongWin ? "پیروز شدی! 🏆" : "باختی 💀");
            ctx.fillText(pongTitle, W / 2, H / 2 - 20);
            ctx.shadowBlur = 0;
            ctx.font = "20px Tahoma, sans-serif";
            ctx.fillStyle = "rgba(255,255,255,.72)";
            ctx.fillText("برای بازی دوباره دکمه «بازی جدید» را بزن", W / 2, H / 2 + 40);
        }
    }

    function roundRect(x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    }

    function frame() {
        if (!game || !game.running) return;
        update();
        draw();
        raf = requestAnimationFrame(frame);
    }

    /* ---------- ورودی ---------- */
    function canvasPos(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (W / rect.width),
            y: (e.clientY - rect.top) * (H / rect.height)
        };
    }

    canvas.addEventListener("pointermove", e => {
        if (!game || game.mode !== "cpu") return;
        const pos = canvasPos(e);
        game.p1Target = pos.y;
        game.mouseActive = true;
    });

    canvas.addEventListener("pointerdown", e => {
        if (!game) return;
        if (game.mode === "cpu") {
            const pos = canvasPos(e);
            game.p1Target = pos.y;
            game.mouseActive = true;
        }
        if (game.over) return;
        if (!game.running) startLoop();
    });

    document.addEventListener("keydown", e => {
        if (window.App && App.current !== "pong") return;
        keys[e.key] = true;
        if ([" ", "ArrowUp", "ArrowDown"].includes(e.key)) e.preventDefault();
    });

    document.addEventListener("keyup", e => {
        keys[e.key] = false;
    });

    startBtn.addEventListener("click", () => {
        if (!game) return;
        if (game.over) {
            newGame();
            startLoop();
            return;
        }
        if (game.running) pause();
        else startLoop();
    });

    newBtn.addEventListener("click", () => {
        newGame();
        startLoop();
    });

    window.Games.pong = {
        start() {
            newGame();
            /* بازی با اولین کلیک شروع می‌شود */
        },
        stop() {
            if (game) {
                game.running = false;
                cancelAnimationFrame(raf);
            }
        },
        save() {
            if (!game || game.over || !game.startedAt) return null;
            return {
                data: {
                    scores: game.scores.slice(),
                    p1: game.p1,
                    p2: game.p2,
                    p1Target: game.p1Target,
                    ball: { x: game.ball.x, y: game.ball.y, dx: game.ball.dx, dy: game.ball.dy },
                    speed: game.speed,
                    serving: !!game.serving,
                    serveTimer: game.serveTimer,
                    serveDir: game.serveDir,
                    aiError: game.aiError,
                    aiTick: game.aiTick,
                    running: !!game.running,
                    startedAt: game.startedAt
                },
                meta: {
                    mode: game.mode,
                    level: game.level,
                    summary: "امتیاز " + U.fa(game.scores[0]) + "–" + U.fa(game.scores[1]) + " (تا " + U.fa(WIN_SCORE) + ")"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.scores) || d.scores.length !== 2) {
                throw new Error("ذخیرهٔ پینگ پونگ معتبر نیست");
            }
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const num = (v, lo, hi, fallback) => {
                const n = Number(v);
                return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : fallback;
            };
            const scores = d.scores.map(v => Math.trunc(Number(v)));
            if (scores.some(s => !Number.isFinite(s) || s < 0 || s >= WIN_SCORE)) {
                throw new Error("ذخیرهٔ پینگ پونگ معتبر نیست");
            }
            const rawBall = d.ball && typeof d.ball === "object" ? d.ball : {};
            const startedAt = Number(d.startedAt);
            if (!Number.isFinite(startedAt) || startedAt <= 0) throw new Error("ذخیرهٔ پینگ پونگ معتبر نیست");

            const prevRun = game ? game.run : 0;
            cancelAnimationFrame(raf);
            game = {
                mode: mode,
                level: level,
                running: false,
                over: false,
                scores: scores,
                p1: num(d.p1, 0, H, H / 2),
                p2: num(d.p2, 0, H, H / 2),
                p1Target: num(d.p1Target, 0, H, H / 2),
                mouseActive: false,
                ball: {
                    x: num(rawBall.x, -30, W + 30, W / 2),
                    y: num(rawBall.y, 0, H, H / 2),
                    dx: num(rawBall.dx, -40, 40, 0),
                    dy: num(rawBall.dy, -40, 40, 0)
                },
                speed: num(d.speed, 4, 24, 6),
                serving: !!d.serving,
                serveTimer: Math.max(0, Math.min(180, Math.trunc(Number(d.serveTimer) || 0))),
                serveDir: d.serveDir === 1 ? 1 : -1,
                aiError: num(d.aiError, -120, 120, 0),
                aiTick: Math.max(0, Math.min(100000, Math.floor(Number(d.aiTick) || 0))),
                startedAt: startedAt,
                run: prevRun + 1
            };
            trail.length = 0;
            sparks.length = 0;
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — امتیاز " + U.fa(scores[0]) + "–" + U.fa(scores[1]) + ".");
            hintEl.textContent = mode === "cpu"
                ? "موس یا کلیدهای W و S برای حرکت راکت شما."
                : "بازیکن ۱: W و S — بازیکن ۲: کلیدهای بالا و پایین.";
            if (d.running) {
                startLoop();
            } else {
                draw();
                syncUI();
            }
        }
    };
})();
