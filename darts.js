/* ======================= دارت ۵۰۱ ======================= */
(function () {
    "use strict";

    const SIZE = 640;
    const CX = SIZE / 2;
    const CY = SIZE / 2;

    const R_INNER_BULL = 13;
    const R_OUTER_BULL = 31;
    const R_TRIPLE_IN = 158;
    const R_TRIPLE_OUT = 176;
    const R_DOUBLE_IN = 252;
    const R_DOUBLE_OUT = 270;

    const ORDER = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5];

    const canvas = document.getElementById("dartsCanvas");
    const ctx = canvas.getContext("2d");
    const turnEl = document.getElementById("dartsTurn");
    const s1El = document.getElementById("dartsS1");
    const s2El = document.getElementById("dartsS2");
    const p1NameEl = document.getElementById("dartsP1Name");
    const p2NameEl = document.getElementById("dartsP2Name");
    const statusEl = document.getElementById("dartsStatus");
    const leftEl = document.getElementById("dartsLeft");
    const logEl = document.getElementById("dartsLog");
    const newBtn = document.getElementById("dartsNew");

    let state = null;

    /* ---------- کمکی ---------- */
    function gauss() {
        let u = 0, v = 0;
        while (!u) u = Math.random();
        while (!v) v = Math.random();
        return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
    }

    function sectorCenter(num) {
        const idx = ORDER.indexOf(num);
        return (-90 + idx * 18) * Math.PI / 180;
    }

    function targetPoint(num, ring) {
        const a = sectorCenter(num);
        const r = ring === "T" ? 167 : ring === "D" ? 261 : 120;
        return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r };
    }

    function scoreAt(x, y) {
        const dx = x - CX;
        const dy = y - CY;
        const r = Math.hypot(dx, dy);

        if (r > R_DOUBLE_OUT) return { value: 0, label: "خطا" };
        if (r <= R_INNER_BULL) return { value: 50, label: "۵۰" };
        if (r <= R_OUTER_BULL) return { value: 25, label: "۲۵" };
        if (r < R_OUTER_BULL) return { value: 0, label: "خطا" };

        let angle = Math.atan2(dy, dx) * 180 / Math.PI;
        let shifted = (angle + 90 + 9) % 360;
        if (shifted < 0) shifted += 360;

        const idx = Math.floor(shifted / 18) % 20;
        const num = ORDER[idx];

        if (r >= R_TRIPLE_IN && r <= R_TRIPLE_OUT) return { value: num * 3, label: "×۳ " + U.fa(num) };
        if (r >= R_DOUBLE_IN && r <= R_DOUBLE_OUT) return { value: num * 2, label: "×۲ " + U.fa(num) };
        return { value: num, label: U.fa(num) };
    }

    /* ---------- رسم تخته ---------- */
    function sectorPath(r1, r2, a1, a2) {
        ctx.beginPath();
        ctx.arc(CX, CY, r2, a1, a2);
        ctx.arc(CX, CY, r1, a2, a1, true);
        ctx.closePath();
    }

    function drawBoard() {
        ctx.clearRect(0, 0, SIZE, SIZE);

        /* پس‌زمینه */
        const bg = ctx.createRadialGradient(CX, CY - 60, 40, CX, CY, SIZE * 0.78);
        bg.addColorStop(0, "#18213c");
        bg.addColorStop(0.55, "#0d1427");
        bg.addColorStop(1, "#05080f");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, SIZE, SIZE);

        /* نورافکن ملایم از بالا */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const spot = ctx.createRadialGradient(CX, CY - 170, 10, CX, CY, 330);
        spot.addColorStop(0, "rgba(124,108,255,.22)");
        spot.addColorStop(0.55, "rgba(34,211,238,.05)");
        spot.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = spot;
        ctx.fillRect(0, 0, SIZE, SIZE);
        ctx.restore();

        /* سایهٔ تخته */
        ctx.save();
        ctx.beginPath();
        ctx.arc(CX, CY, R_DOUBLE_OUT + 10, 0, Math.PI * 2);
        ctx.fillStyle = "#080b14";
        ctx.shadowColor = "rgba(0,0,0,.85)";
        ctx.shadowBlur = 46;
        ctx.shadowOffsetY = 16;
        ctx.fill();
        ctx.restore();

        const step = 18 * Math.PI / 180;

        /* بخش‌های تخته */
        for (let i = 0; i < 20; i++) {
            const a1 = (-90 - 9 + i * 18) * Math.PI / 180;
            const a2 = a1 + step;
            const light = i % 2 === 0;

            const base = ctx.createRadialGradient(CX - 60, CY - 60, 30, CX, CY, R_DOUBLE_OUT);
            if (light) {
                base.addColorStop(0, "#fbf0d9");
                base.addColorStop(0.6, "#e8d7b8");
                base.addColorStop(1, "#b9a37f");
            } else {
                base.addColorStop(0, "#2b3450");
                base.addColorStop(0.6, "#20273a");
                base.addColorStop(1, "#131926");
            }
            ctx.fillStyle = base;
            sectorPath(R_OUTER_BULL, R_DOUBLE_IN, a1, a2);
            ctx.fill();

            const ring = ctx.createRadialGradient(CX, CY, R_TRIPLE_IN - 24, CX, CY, R_DOUBLE_OUT);
            if (light) {
                ring.addColorStop(0, "#d94b3a");
                ring.addColorStop(0.55, "#c0392b");
                ring.addColorStop(1, "#8f2418");
            } else {
                ring.addColorStop(0, "#2aa15c");
                ring.addColorStop(0.55, "#1e8449");
                ring.addColorStop(1, "#126134");
            }
            ctx.fillStyle = ring;
            sectorPath(R_TRIPLE_IN, R_TRIPLE_OUT, a1, a2);
            ctx.fill();
            sectorPath(R_DOUBLE_IN, R_DOUBLE_OUT, a1, a2);
            ctx.fill();
        }

        /* درخشش شیشه‌ای روی تخته */
        const sheen = ctx.createRadialGradient(CX - 110, CY - 150, 20, CX, CY, R_DOUBLE_OUT + 10);
        sheen.addColorStop(0, "rgba(255,255,255,.12)");
        sheen.addColorStop(0.45, "rgba(255,255,255,.02)");
        sheen.addColorStop(1, "rgba(0,0,0,.22)");
        ctx.save();
        ctx.beginPath();
        ctx.arc(CX, CY, R_DOUBLE_OUT, 0, Math.PI * 2);
        ctx.fillStyle = sheen;
        ctx.fill();
        ctx.restore();

        /* سیم‌های جداکننده */
        ctx.strokeStyle = "rgba(0,0,0,0.55)";
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 20; i++) {
            const a = (-90 - 9 + i * 18) * Math.PI / 180;
            ctx.beginPath();
            ctx.moveTo(CX + Math.cos(a) * R_OUTER_BULL, CY + Math.sin(a) * R_OUTER_BULL);
            ctx.lineTo(CX + Math.cos(a) * R_DOUBLE_OUT, CY + Math.sin(a) * R_DOUBLE_OUT);
            ctx.stroke();
        }

        /* حلقه‌های فلزی */
        for (const r of [R_OUTER_BULL, R_TRIPLE_IN, R_TRIPLE_OUT, R_DOUBLE_IN, R_DOUBLE_OUT]) {
            ctx.beginPath();
            ctx.arc(CX, CY, r, 0, Math.PI * 2);
            if (r === R_DOUBLE_OUT) {
                ctx.strokeStyle = "rgba(0,0,0,.55)";
                ctx.lineWidth = 4;
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(CX, CY, r + 1.5, 0, Math.PI * 2);
                const rim = ctx.createLinearGradient(CX - r, CY - r, CX + r, CY + r);
                rim.addColorStop(0, "rgba(255,255,255,.55)");
                rim.addColorStop(0.5, "rgba(190,205,235,.18)");
                rim.addColorStop(1, "rgba(120,140,180,.5)");
                ctx.strokeStyle = rim;
                ctx.lineWidth = 2.5;
                ctx.stroke();
            } else {
                ctx.strokeStyle = "rgba(0,0,0,.45)";
                ctx.lineWidth = 1.5;
                ctx.stroke();
                ctx.beginPath();
                ctx.arc(CX, CY, r - 0.8, 0, Math.PI * 2);
                ctx.strokeStyle = "rgba(255,255,255,.09)";
                ctx.lineWidth = 1;
                ctx.stroke();
            }
        }

        /* گاوها */
        const bullOuter = ctx.createRadialGradient(CX - 8, CY - 8, 2, CX, CY, R_OUTER_BULL);
        bullOuter.addColorStop(0, "#41c47c");
        bullOuter.addColorStop(0.6, "#1e8449");
        bullOuter.addColorStop(1, "#0f5c30");
        ctx.beginPath();
        ctx.arc(CX, CY, R_OUTER_BULL, 0, Math.PI * 2);
        ctx.fillStyle = bullOuter;
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.6)";
        ctx.lineWidth = 2;
        ctx.stroke();

        const bullInner = ctx.createRadialGradient(CX - 5, CY - 5, 1, CX, CY, R_INNER_BULL);
        bullInner.addColorStop(0, "#f06a56");
        bullInner.addColorStop(0.6, "#c0392b");
        bullInner.addColorStop(1, "#7e1d14");
        ctx.beginPath();
        ctx.arc(CX, CY, R_INNER_BULL, 0, Math.PI * 2);
        ctx.fillStyle = bullInner;
        ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,.55)";
        ctx.lineWidth = 1.5;
        ctx.stroke();

        /* اعداد */
        ctx.fillStyle = "#e2e8f4";
        ctx.shadowColor = "rgba(0,0,0,.9)";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
        ctx.font = "bold 19px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < 20; i++) {
            const a = (-90 + i * 18) * Math.PI / 180;
            ctx.fillText(String(ORDER[i]), CX + Math.cos(a) * 292, CY + Math.sin(a) * 292);
        }
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        /* نشانه پرتاب‌ها */
        state.marks.forEach(m => {
            const col = m.player === 0 ? "56,189,248" : "251,113,133";

            ctx.beginPath();
            ctx.fillStyle = "rgba(" + col + ",.2)";
            ctx.arc(m.x, m.y, 15, 0, Math.PI * 2);
            ctx.fill();

            ctx.save();
            ctx.shadowColor = "rgba(" + col + ",.95)";
            ctx.shadowBlur = 14;
            ctx.beginPath();
            ctx.arc(m.x, m.y, 6, 0, Math.PI * 2);
            const dot = ctx.createRadialGradient(m.x - 2, m.y - 2, 1, m.x, m.y, 6);
            dot.addColorStop(0, "#ffffff");
            dot.addColorStop(0.5, m.player === 0 ? "#38bdf8" : "#fb7185");
            dot.addColorStop(1, m.player === 0 ? "#0369a1" : "#9f1239");
            ctx.fillStyle = dot;
            ctx.fill();
            ctx.strokeStyle = "rgba(255,255,255,.9)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.restore();

            ctx.fillStyle = "rgba(255,255,255,.95)";
            ctx.shadowColor = "rgba(0,0,0,.9)";
            ctx.shadowBlur = 5;
            ctx.font = "bold 13px Tahoma, sans-serif";
            ctx.fillText(m.label, m.x, m.y - 15);
            ctx.shadowBlur = 0;
        });
    }

    /* ---------- رابط ---------- */
    function names() {
        return state.mode === "cpu" ? ["شما", "کامپیوتر"] : ["بازیکن ۱", "بازیکن ۲"];
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 24) logEl.removeChild(logEl.lastChild);
    }

    function render() {
        drawBoard();

        if (!state) return;

        p1NameEl.textContent = names()[0];
        p2NameEl.textContent = names()[1];
        s1El.textContent = U.fa(state.scores[0]);
        s2El.textContent = U.fa(state.scores[1]);
        leftEl.textContent = "دارت‌های این نوبت: " + U.fa(state.dartsLeft);

        if (state.over) {
            turnEl.textContent = "بازی تمام شد";
            return;
        }

        if (state.busy) {
            turnEl.textContent = "کامپیوتر در حال پرتاب...";
        } else if (state.mode === "duo") {
            turnEl.textContent = "نوبت " + names()[state.turn];
        } else {
            turnEl.textContent = state.turn === 0 ? "نوبت شما" : "نوبت کامپیوتر";
        }
    }

    /* ---------- جریان بازی ---------- */
    function endTurn() {
        if (!state || state.over) return;

        state.turn = 1 - state.turn;
        state.dartsLeft = 3;
        state.marks = [];
        render();

        if (state.mode === "cpu" && state.turn === 1) {
            const run = state.run;
            setTimeout(() => {
                if (run === state.run && state.turn === 1 && !state.over) cpuTurn();
            }, 500);
        } else {
            statusEl.textContent = state.mode === "duo"
                ? "نوبت " + names()[state.turn] + " — روی تخته کلیک کن"
                : "روی تخته کلیک کن";
        }
    }

    function win(player) {
        state.over = true;
        state.busy = false;
        render();
        statusEl.textContent = "🎉 " + names()[player] + " برنده شد!";
        log("🏆 " + names()[player] + " با صفر کردن امتیاز برنده شد.");
        if (window.FX) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("darts", player === 0 ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                detail: names()[player] + " بستن ۵۰۱ را تمام کرد"
            });
        }
    }

    function throwAt(x, y) {
        if (!state || state.over) return "end";

        const player = state.turn;
        const hit = scoreAt(x, y);
        const remaining = state.scores[player] - hit.value;

        state.marks.push({ x, y, label: hit.label, player });

        if (hit.value > 0 && remaining === 0) {
            state.scores[player] = 0;
            render();
            win(player);
            return "end";
        }

        if (remaining < 0) {
            render();
            log(names()[player] + " سوخت! امتیاز " + U.fa(state.scores[player]) + " باقی ماند.");
            statusEl.textContent = "سوخت! نوبت عوض می‌شود.";
            endTurn();
            return "bust";
        }

        state.scores[player] = remaining;
        state.dartsLeft--;

        log(names()[player] + " زد: " + hit.label + " → " + U.fa(remaining) + " باقی.");

        if (state.dartsLeft === 0) {
            render();
            endTurn();
            return "turnEnd";
        }

        render();
        statusEl.textContent = "امتیاز باقی‌مانده: " + U.fa(remaining);
        return "continue";
    }

    function bestFinish(score) {
        if (score === 50) return { x: CX, y: CY };
        if (score === 25) return { x: CX, y: CY - (R_INNER_BULL + R_OUTER_BULL) / 2 };

        if (score >= 1 && score <= 20) return targetPoint(score, "S");
        if (score % 2 === 0 && score <= 40) return targetPoint(score / 2, "D");
        if (score % 3 === 0 && score <= 60) return targetPoint(score / 3, "T");

        return null;
    }

    function cpuAim() {
        const remaining = state.scores[1];

        if (remaining <= 60) {
            const finish = bestFinish(remaining);
            if (finish) return finish;

            /* عددهایی مثل ۴۴ یا ۵۵ که با یک دارت تمام نمی‌شوند: یک سکتور تکی بزن تا عدد قابل‌اتمام بماند */
            for (let s = 20; s >= 1; s--) {
                if (s < remaining && bestFinish(remaining - s)) return targetPoint(s, "S");
            }
        }

        return targetPoint(20, "T");
    }

    async function cpuTurn() {
        if (!state || state.mode !== "cpu" || state.turn !== 1 || state.over || state.busy) return;

        state.busy = true;
        const run = state.run;
        render();

        const sigma = state.level === 1 ? 58 : state.level === 3 ? 9 : 26;

        while (run === state.run && !state.over && state.turn === 1 && state.dartsLeft > 0) {
            await U.sleep(480);
            if (run !== state.run || state.over || state.turn !== 1) return;

            const aim = cpuAim();
            let x = aim.x + gauss() * sigma;
            let y = aim.y + gauss() * sigma;

            const dx = x - CX, dy = y - CY;
            const dist = Math.hypot(dx, dy);
            if (dist > R_DOUBLE_OUT - 4) {
                const k = (R_DOUBLE_OUT - 4) / dist;
                x = CX + dx * k;
                y = CY + dy * k;
            }

            const result = throwAt(x, y);
            if (result === "end") return;

            await U.sleep(260);
            if (run !== state.run) return;
        }

        if (run === state.run) {
            state.busy = false;
            render();
            if (!state.over && state.turn === 0) {
                statusEl.textContent = "نوبت شما — روی تخته کلیک کن";
            }
        }
    }

    function newGame() {
        const conf = (window.AppSettings && AppSettings.darts) || { mode: "cpu", level: 2 };
        const oldRun = state ? state.run : 0;

        state = {
            scores: [501, 501],
            turn: 0,
            dartsLeft: 3,
            marks: [],
            over: false,
            busy: false,
            mode: conf.mode,
            level: conf.level,
            startedAt: Date.now(),
            run: oldRun + 1
        };

        logEl.innerHTML = "";
        statusEl.textContent = "روی تخته کلیک کن";
        log("بازی جدید — هر بازیکن ۳ دارت در هر نوبت.");
        render();
    }

    canvas.addEventListener("click", e => {
        if (!state || state.over || state.busy) return;
        if (state.mode === "cpu" && state.turn === 1) return;

        const rect = canvas.getBoundingClientRect();
        const x = (e.clientX - rect.left) * (SIZE / rect.width);
        const y = (e.clientY - rect.top) * (SIZE / rect.height);
        throwAt(x, y);
    });

    newBtn.addEventListener("click", newGame);

    window.Games.darts = {
        start() {
            newGame();
        },
        stop() {
            if (state) state.run++;
        },
        save() {
            if (!state || state.over) return null;
            const turnText = state.mode === "duo"
                ? names()[state.turn]
                : (state.turn === 0 ? "شما" : "کامپیوتر");
            return {
                data: {
                    scores: state.scores.slice(),
                    turn: state.turn,
                    dartsLeft: state.dartsLeft,
                    marks: state.marks.map(m => ({ x: m.x, y: m.y, label: m.label, player: m.player })),
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "باقی‌مانده " + U.fa(state.scores[0]) + "–" + U.fa(state.scores[1]) + " · نوبت " + turnText
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.scores) || d.scores.length !== 2) {
                throw new Error("ذخیرهٔ دارت معتبر نیست");
            }
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const scores = d.scores.map(v => {
                const n = Math.trunc(Number(v));
                if (!Number.isFinite(n) || n < 0 || n > 501) throw new Error("ذخیرهٔ دارت معتبر نیست");
                return n;
            });
            if (scores[0] === 0 || scores[1] === 0) throw new Error("ذخیرهٔ دارت معتبر نیست");
            const dartsLeft = Math.max(1, Math.min(3, Math.trunc(Number(d.dartsLeft)) || 3));
            const marks = (Array.isArray(d.marks) ? d.marks : []).slice(0, 3).map(m => {
                if (!m || typeof m !== "object") return null;
                const x = Number(m.x), y = Number(m.y);
                if (!Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > SIZE || y < 0 || y > SIZE) return null;
                return { x: x, y: y, label: String(m.label || ""), player: m.player === 1 ? 1 : 0 };
            }).filter(Boolean);
            const prevRun = state ? state.run : 0;
            state = {
                scores: scores,
                turn: d.turn === 1 ? 1 : 0,
                dartsLeft: dartsLeft,
                marks: marks,
                over: false,
                busy: false,
                mode: mode,
                level: level,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — نوبت " + (mode === "duo" ? names()[state.turn] : (state.turn === 0 ? "شما" : "کامپیوتر")) + ".");
            render();
            if (mode === "cpu" && state.turn === 1) {
                statusEl.textContent = "کامپیوتر در حال پرتاب...";
                const run = state.run;
                setTimeout(() => {
                    if (state && state.run === run && state.turn === 1 && !state.over) cpuTurn();
                }, 500);
            } else {
                statusEl.textContent = mode === "duo"
                    ? "نوبت " + names()[state.turn] + " — روی تخته کلیک کن"
                    : "بازی ذخیره‌شده ادامه یافت — روی تخته کلیک کن";
            }
        }
    };
})();
