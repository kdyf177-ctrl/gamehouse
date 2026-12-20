/* ======================= آجرشکن ======================= */
(function () {
    "use strict";

    const W = 720;
    const H = 480;
    const COLS = 8;
    const ROWS = 5;
    const GAP = 6;
    const OFFSET_X = 24;
    const OFFSET_Y = 54;
    const BRICK_H = 22;

    const canvas = document.getElementById("brickCanvas");
    const ctx = canvas.getContext("2d");
    const statusEl = document.getElementById("brickStatus");
    const scoreEl = document.getElementById("brickScore");
    const livesEl = document.getElementById("brickLives");
    const leftEl = document.getElementById("brickLeft");
    const startBtn = document.getElementById("brickStart");
    const newBtn = document.getElementById("brickNew");
    const logEl = document.getElementById("brickLog");

    const ROW_COLORS = ["#f87171", "#fb923c", "#fbbf24", "#4ade80", "#38bdf8"];

    let g = null;
    let raf = null;
    const keys = Object.create(null);

    /* ---------- جلوه‌های بصری ---------- */
    const trail = [];
    const sparks = [];
    const stars = Array.from({ length: 46 }, () => ({
        x: Math.random() * W,
        y: Math.random() * H,
        r: 0.4 + Math.random() * 1.4,
        a: 0.05 + Math.random() * 0.28,
        p: Math.random() * Math.PI * 2
    }));

    function hexToRgb(hex) {
        const n = parseInt(hex.slice(1), 16);
        return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
    }

    function spawnSparks(x, y, rgb, n, power) {
        const pw = power || 3.4;
        for (let i = 0; i < (n || 12); i++) {
            const a = Math.random() * Math.PI * 2;
            const s = pw * (0.35 + Math.random());
            sparks.push({
                x, y,
                vx: Math.cos(a) * s,
                vy: Math.sin(a) * s - 0.6,
                life: 1,
                decay: 0.018 + Math.random() * 0.03,
                r: 1 + Math.random() * 2.4,
                rgb
            });
        }
        if (sparks.length > 140) sparks.splice(0, sparks.length - 140);
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 14) logEl.removeChild(logEl.lastChild);
    }

    function syncUI() {
        scoreEl.textContent = U.fa(g.score);
        livesEl.textContent = U.fa(g.lives);
        leftEl.textContent = U.fa(g.bricks.length);
        startBtn.textContent = g.running ? "توقف" : "شروع";

        if (g.over) {
            statusEl.textContent = g.won ? "🎉 همه آجرها شکست!" : "💀 بازی تمام شد";
        } else if (!g.running) {
            statusEl.textContent = "برای شروع دکمه را بزن";
        } else {
            statusEl.textContent = "در جریان بازی";
        }
    }

    function makeBricks() {
        const bricks = [];
        const usable = W - OFFSET_X * 2;
        const bw = (usable - GAP * (COLS - 1)) / COLS;

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                bricks.push({
                    x: OFFSET_X + c * (bw + GAP),
                    y: OFFSET_Y + r * (BRICK_H + GAP),
                    w: bw,
                    h: BRICK_H,
                    color: ROW_COLORS[r % ROW_COLORS.length],
                    row: r
                });
            }
        }
        return bricks;
    }

    function resetBall() {
        g.ball = { x: g.paddle.x + g.paddle.w / 2, y: H - 60, dx: 0, dy: 0, r: 8 };
        g.stuck = true;
    }

    function newGame() {
        const conf = (window.AppSettings && AppSettings.brick) || { level: 2 };
        const oldRun = g ? g.run : 0;

        const paddleW = conf.level === 1 ? 136 : conf.level === 3 ? 92 : 114;
        const speed = conf.level === 1 ? 4.2 : conf.level === 3 ? 6.6 : 5.4;

        g = {
            run: oldRun + 1,
            level: conf.level,
            baseSpeed: speed,
            running: false,
            over: false,
            won: false,
            score: 0,
            lives: 3,
            paddle: { x: W / 2 - paddleW / 2, w: paddleW, h: 14 },
            bricks: makeBricks(),
            ball: null,
            stuck: true,
            startedAt: 0
        };

        resetBall();

        logEl.innerHTML = "";
        log("برای شروع دکمه «شروع» را بزن.");
        trail.length = 0;
        sparks.length = 0;
        cancelAnimationFrame(raf);
        draw();
        syncUI();
    }

    function launch() {
        if (!g || g.over) return;
        if (g.stuck) {
            const angle = (Math.random() * 0.6 - 0.3) - Math.PI / 2;
            g.ball.dx = Math.cos(angle) * g.baseSpeed;
            g.ball.dy = Math.sin(angle) * g.baseSpeed;
            g.stuck = false;
        }
    }

    function startLoop() {
        if (!g) return;
        if (!g.startedAt) g.startedAt = Date.now();
        g.running = true;
        cancelAnimationFrame(raf);
        raf = requestAnimationFrame(frame);
        syncUI();
    }

    function pause() {
        if (!g) return;
        g.running = false;
        cancelAnimationFrame(raf);
        syncUI();
    }

    function loseLife() {
        g.lives--;
        log("توپ افتاد! جان باقی‌مانده: " + U.fa(Math.max(0, g.lives)));
        resetBall();
        syncUI();

        if (g.lives <= 0) {
            g.over = true;
            g.running = false;
            cancelAnimationFrame(raf);
            syncUI();
            log("بازی تمام شد. امتیاز: " + U.fa(g.score));
            if (window.AppStats) {
                window.AppStats.record("brick", "loss", {
                    level: g.level,
                    duration: g.startedAt ? (Date.now() - g.startedAt) / 1000 : 0,
                    score: g.score,
                    scoreLabel: U.fa(g.score) + " امتیاز",
                    detail: "امتیاز " + U.fa(g.score)
                });
            }
        }
    }

    function update() {
        if (!g || !g.running || g.over) return;

        const kSpeed = 9;
        if (keys["ArrowLeft"] || keys["a"] || keys["A"]) g.paddle.x -= kSpeed;
        if (keys["ArrowRight"] || keys["d"] || keys["D"]) g.paddle.x += kSpeed;
        g.paddle.x = U.clamp(g.paddle.x, 0, W - g.paddle.w);

        if (g.stuck) {
            g.ball.x = g.paddle.x + g.paddle.w / 2;
            g.ball.y = H - 60;
            return;
        }

        const ball = g.ball;
        ball.x += ball.dx;
        ball.y += ball.dy;

        trail.push({ x: ball.x, y: ball.y });
        if (trail.length > 14) trail.shift();

        if (ball.x < ball.r) {
            ball.x = ball.r;
            ball.dx = Math.abs(ball.dx);
        }
        if (ball.x > W - ball.r) {
            ball.x = W - ball.r;
            ball.dx = -Math.abs(ball.dx);
        }
        if (ball.y < ball.r) {
            ball.y = ball.r;
            ball.dy = Math.abs(ball.dy);
        }

        /* برخورد با راکت */
        const p = g.paddle;
        const py = H - 40;

        if (ball.dy > 0 &&
            ball.y + ball.r >= py &&
            ball.y - ball.r <= py + p.h &&
            ball.x >= p.x - ball.r &&
            ball.x <= p.x + p.w + ball.r) {

            ball.y = py - ball.r;
            const rel = U.clamp((ball.x - (p.x + p.w / 2)) / (p.w / 2), -1, 1);
            const speed = Math.min(9.5, Math.hypot(ball.dx, ball.dy) + 0.15);
            const angle = rel * 1.0;

            ball.dx = Math.sin(angle) * speed;
            ball.dy = -Math.cos(angle) * speed;
            spawnSparks(ball.x, py, "124,108,255", 8, 2.4);
        }

        /* برخورد با آجرها */
        for (let i = 0; i < g.bricks.length; i++) {
            const b = g.bricks[i];
            const cx = U.clamp(ball.x, b.x, b.x + b.w);
            const cy = U.clamp(ball.y, b.y, b.y + b.h);

            if (Math.pow(ball.x - cx, 2) + Math.pow(ball.y - cy, 2) <= ball.r * ball.r) {
                const overlapX = Math.min(ball.x + ball.r - b.x, b.x + b.w - (ball.x - ball.r));
                const overlapY = Math.min(ball.y + ball.r - b.y, b.y + b.h - (ball.y - ball.r));

                if (overlapX < overlapY) ball.dx = -ball.dx;
                else ball.dy = -ball.dy;

                g.bricks.splice(i, 1);
                g.score += 10 + (ROWS - b.row) * 2;
                spawnSparks(b.x + b.w / 2, b.y + b.h / 2, hexToRgb(b.color), 11, 3.2);
                syncUI();

                if (!g.bricks.length) {
                    g.over = true;
                    g.won = true;
                    g.running = false;
                    cancelAnimationFrame(raf);
                    spawnSparks(W / 2, H / 2, "251,191,36", 26, 5);
                    if (window.FX) FX.celebrate();
                    syncUI();
                    log("🎉 همه آجرها شکست! امتیاز نهایی: " + U.fa(g.score));
                    if (window.AppStats) {
                        window.AppStats.record("brick", "win", {
                            level: g.level,
                            duration: g.startedAt ? (Date.now() - g.startedAt) / 1000 : 0,
                            score: g.score,
                            scoreLabel: U.fa(g.score) + " امتیاز",
                            detail: "همهٔ آجرها — امتیاز " + U.fa(g.score)
                        });
                    }
                }
                break;
            }
        }

        if (ball.y - ball.r > H) loseLife();
    }

    function draw() {
        if (!g) return;

        const now = performance.now();

        /* پس‌زمینه */
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#081226");
        bg.addColorStop(0.55, "#060c19");
        bg.addColorStop(1, "#04070e");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        /* هالهٔ پایین صفحه */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const bottomGlow = ctx.createRadialGradient(W / 2, H + 60, 20, W / 2, H + 60, H * 0.85);
        bottomGlow.addColorStop(0, "rgba(124,108,255,.22)");
        bottomGlow.addColorStop(0.5, "rgba(34,211,238,.06)");
        bottomGlow.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = bottomGlow;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        /* ستاره‌های ریز */
        stars.forEach(s => {
            ctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(now * 0.0011 + s.p));
            ctx.fillStyle = "#dbe4ff";
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fill();
        });
        ctx.globalAlpha = 1;

        /* شبکهٔ محو */
        ctx.strokeStyle = "rgba(255,255,255,.035)";
        ctx.lineWidth = 1;
        for (let x = 0; x < W; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
            ctx.stroke();
        }
        for (let y = 0; y < H; y += 40) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
            ctx.stroke();
        }

        /* آجرها */
        g.bricks.forEach(b => {
            ctx.save();
            ctx.shadowColor = "rgba(" + hexToRgb(b.color) + ",.55)";
            ctx.shadowBlur = 12;
            ctx.shadowOffsetY = 3;

            const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
            grad.addColorStop(0, shade(b.color, 26));
            grad.addColorStop(0.45, b.color);
            grad.addColorStop(1, shade(b.color, -46));
            ctx.fillStyle = grad;
            roundRect(b.x, b.y, b.w, b.h, 5);
            ctx.fill();
            ctx.restore();

            /* براقی بالای آجر */
            const gloss = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h * 0.65);
            gloss.addColorStop(0, "rgba(255,255,255,.36)");
            gloss.addColorStop(1, "rgba(255,255,255,0)");
            ctx.fillStyle = gloss;
            roundRect(b.x + 2, b.y + 1.5, b.w - 4, b.h * 0.55, 3.5);
            ctx.fill();

            ctx.strokeStyle = "rgba(255,255,255,.22)";
            ctx.lineWidth = 1;
            roundRect(b.x, b.y, b.w, b.h, 5);
            ctx.stroke();
        });

        /* دنبالهٔ توپ */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < trail.length; i++) {
            const k = (i + 1) / trail.length;
            const t = trail[i];
            ctx.beginPath();
            ctx.fillStyle = "rgba(160,225,255," + (k * k * 0.3).toFixed(3) + ")";
            ctx.arc(t.x, t.y, (g.ball ? g.ball.r : 8) * (0.25 + k * 0.8), 0, Math.PI * 2);
            ctx.fill();
        }
        ctx.restore();

        /* راکت */
        const p = g.paddle;
        const py = H - 40;
        ctx.save();
        ctx.shadowColor = "rgba(124,108,255,.85)";
        ctx.shadowBlur = 22;
        const pg = ctx.createLinearGradient(p.x, 0, p.x + p.w, 0);
        pg.addColorStop(0, "#6d5bf0");
        pg.addColorStop(0.5, "#22d3ee");
        pg.addColorStop(1, "#6d5bf0");
        ctx.fillStyle = pg;
        roundRect(p.x, py, p.w, p.h, 7);
        ctx.fill();
        ctx.restore();

        const pshine = ctx.createLinearGradient(0, py, 0, py + p.h);
        pshine.addColorStop(0, "rgba(255,255,255,.55)");
        pshine.addColorStop(0.5, "rgba(255,255,255,.05)");
        pshine.addColorStop(1, "rgba(0,0,0,.22)");
        ctx.fillStyle = pshine;
        roundRect(p.x + 1.5, py + 1.5, p.w - 3, p.h - 3, 6);
        ctx.fill();

        /* ذرات */
        for (let i = sparks.length - 1; i >= 0; i--) {
            const s = sparks[i];
            s.life -= s.decay;
            if (s.life <= 0) {
                sparks.splice(i, 1);
                continue;
            }
            s.vx *= 0.965;
            s.vy = s.vy * 0.965 + 0.06;
            s.x += s.vx;
            s.y += s.vy;

            ctx.beginPath();
            ctx.fillStyle = "rgba(" + s.rgb + "," + (s.life * 0.95).toFixed(3) + ")";
            ctx.arc(s.x, s.y, s.r * s.life + 0.35, 0, Math.PI * 2);
            ctx.fill();
        }

        /* توپ */
        if (g.ball) {
            ctx.save();
            ctx.shadowColor = "rgba(255,255,255,.9)";
            ctx.shadowBlur = 24;
            const bgr = ctx.createRadialGradient(
                g.ball.x - 2.5, g.ball.y - 2.5, 1,
                g.ball.x, g.ball.y, g.ball.r
            );
            bgr.addColorStop(0, "#ffffff");
            bgr.addColorStop(0.6, "#eaf4ff");
            bgr.addColorStop(1, "#9fc4ff");
            ctx.beginPath();
            ctx.arc(g.ball.x, g.ball.y, g.ball.r, 0, Math.PI * 2);
            ctx.fillStyle = bgr;
            ctx.fill();
            ctx.restore();
        }

        if (g.stuck && g.running) {
            ctx.fillStyle = "rgba(255,255,255,.6)";
            ctx.font = "bold 20px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText("برای پرتاب کلیک کن", W / 2, H - 90);
        }

        if (g.over) {
            ctx.fillStyle = "rgba(3,5,12,.66)";
            ctx.fillRect(0, 0, W, H);

            ctx.save();
            ctx.globalCompositeOperation = "lighter";
            const oGlow = ctx.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, 240);
            oGlow.addColorStop(0, g.won ? "rgba(251,191,36,.24)" : "rgba(248,113,113,.16)");
            oGlow.addColorStop(1, "rgba(0,0,0,0)");
            ctx.fillStyle = oGlow;
            ctx.fillRect(0, 0, W, H);
            ctx.restore();

            ctx.fillStyle = "#fff";
            ctx.shadowColor = g.won ? "rgba(251,191,36,.6)" : "rgba(248,113,113,.5)";
            ctx.shadowBlur = 26;
            ctx.font = "bold 40px Tahoma, sans-serif";
            ctx.textAlign = "center";
            ctx.textBaseline = "middle";
            ctx.fillText(g.won ? "پیروز شدی! 🏆" : "بازی تمام 💀", W / 2, H / 2 - 10);
            ctx.shadowBlur = 0;
            ctx.font = "20px Tahoma, sans-serif";
            ctx.fillStyle = "rgba(255,255,255,.75)";
            ctx.fillText("امتیاز: " + U.fa(g.score) + " — برای شروع دوباره کلیک کن", W / 2, H / 2 + 45);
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

    function shade(hex, amount) {
        const n = parseInt(hex.slice(1), 16);
        const r = U.clamp((n >> 16) + amount, 0, 255);
        const gg = U.clamp(((n >> 8) & 255) + amount, 0, 255);
        const b = U.clamp((n & 255) + amount, 0, 255);
        return "rgb(" + r + "," + gg + "," + b + ")";
    }

    function frame() {
        if (!g || !g.running) return;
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
        if (!g) return;
        const pos = canvasPos(e);
        g.paddle.x = U.clamp(pos.x - g.paddle.w / 2, 0, W - g.paddle.w);
    });

    canvas.addEventListener("pointerdown", e => {
        if (!g) return;
        const pos = canvasPos(e);
        g.paddle.x = U.clamp(pos.x - g.paddle.w / 2, 0, W - g.paddle.w);

        if (g.over) {
            newGame();
            startLoop();
            return;
        }

        if (!g.running) startLoop();
        else launch();
    });

    document.addEventListener("keydown", e => {
        if (window.App && App.current !== "brick") return;
        keys[e.key] = true;
        if (e.key === " ") {
            e.preventDefault();
            if (!g) return;
            if (g.over) { newGame(); startLoop(); return; }
            if (!g.running) startLoop();
            else launch();
        }
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.preventDefault();
    });

    document.addEventListener("keyup", e => {
        keys[e.key] = false;
    });

    startBtn.addEventListener("click", () => {
        if (!g) return;
        if (g.over) {
            newGame();
            startLoop();
            return;
        }
        if (g.running) pause();
        else startLoop();
    });

    newBtn.addEventListener("click", () => {
        newGame();
        startLoop();
    });

    window.Games.brick = {
        start() {
            newGame();
        },
        stop() {
            if (g) {
                g.running = false;
                cancelAnimationFrame(raf);
            }
        },
        save() {
            if (!g || g.over) return null;
            const all = makeBricks();
            const left = new Set(g.bricks.map(b => b.row * COLS + Math.round((b.x - OFFSET_X) / ((W - OFFSET_X * 2 - GAP * (COLS - 1)) / COLS + GAP))));
            const remain = [];
            for (let i = 0; i < all.length; i++) {
                if (left.has(i)) remain.push(i);
            }
            if (!remain.length) return null;
            const b = g.ball || { x: g.paddle.x + g.paddle.w / 2, y: H - 60, dx: 0, dy: 0, r: 8 };
            return {
                data: {
                    paddleX: g.paddle.x,
                    bricks: remain,
                    ball: { x: b.x, y: b.y, dx: b.dx, dy: b.dy, r: b.r },
                    stuck: !!g.stuck,
                    running: !!g.running,
                    score: g.score,
                    lives: g.lives,
                    startedAt: g.startedAt
                },
                meta: {
                    level: g.level,
                    summary: "امتیاز " + U.fa(g.score) + " · " + U.fa(Math.max(0, g.lives)) + " جان · " + U.fa(g.bricks.length) + " آجر"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d) throw new Error("ذخیرهٔ آجرشکن معتبر نیست");
            meta = meta || {};
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const paddleW = level === 1 ? 136 : level === 3 ? 92 : 114;
            const speed = level === 1 ? 4.2 : level === 3 ? 6.6 : 5.4;
            const all = makeBricks();

            const lives = Math.trunc(Number(d.lives));
            if (!Number.isFinite(lives) || lives < 1 || lives > 3) throw new Error("ذخیرهٔ آجرشکن معتبر نیست");
            const score = Math.max(0, Math.min(9999999, Math.floor(Number(d.score) || 0)));

            if (!Array.isArray(d.bricks) || !d.bricks.length) throw new Error("ذخیرهٔ آجرشکن معتبر نیست");
            const seen = new Set();
            const bricks = [];
            for (const raw of d.bricks) {
                const i = Math.trunc(Number(raw));
                if (!Number.isInteger(i) || i < 0 || i >= all.length || seen.has(i)) {
                    throw new Error("ذخیرهٔ آجرشکن معتبر نیست");
                }
                seen.add(i);
                bricks.push(all[i]);
            }

            const px = Number(d.paddleX);
            const paddleX = Number.isFinite(px) ? U.clamp(px, 0, W - paddleW) : (W - paddleW) / 2;
            const rawBall = d.ball && typeof d.ball === "object" ? d.ball : {};
            const bx = Number(rawBall.x), by = Number(rawBall.y);
            const bdx = Number(rawBall.dx), bdy = Number(rawBall.dy), br = Number(rawBall.r);
            const ballOk = [bx, by, bdx, bdy, br].every(Number.isFinite) &&
                br > 0 && br < 40 && Math.abs(bdx) < 40 && Math.abs(bdy) < 40 &&
                bx >= -20 && bx <= W + 20 && by >= -20 && by <= H + 40;
            const stuck = !!d.stuck;
            let ball;
            if (stuck) {
                ball = { x: paddleX + paddleW / 2, y: H - 60, dx: 0, dy: 0, r: 8 };
            } else if (ballOk) {
                ball = { x: bx, y: by, dx: bdx, dy: bdy, r: br };
            } else {
                throw new Error("ذخیرهٔ آجرشکن معتبر نیست");
            }

            const prevRun = g ? g.run : 0;
            cancelAnimationFrame(raf);
            g = {
                run: prevRun + 1,
                level: level,
                baseSpeed: speed,
                running: false,
                over: false,
                won: false,
                score: score,
                lives: lives,
                paddle: { x: paddleX, w: paddleW, h: 14 },
                bricks: bricks,
                ball: ball,
                stuck: stuck,
                startedAt: Number.isFinite(d.startedAt) && d.startedAt > 0 ? d.startedAt : Date.now()
            };
            trail.length = 0;
            sparks.length = 0;
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — امتیاز " + U.fa(score) + " · " + U.fa(bricks.length) + " آجر.");
            draw();
            if (d.running) startLoop();
            else syncUI();
        }
    };
})();
