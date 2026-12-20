/* ======================= لودو ======================= */
(function () {
    "use strict";

    const CANVAS_SIZE = 760;
    const GRID = 15;
    const S = CANVAS_SIZE / GRID;

    /* مسیر ۵۲ خانه‌ای دور تخته (ساعتگرد) */
    const PATH = [
        [6, 1], [6, 2], [6, 3], [6, 4], [6, 5],
        [5, 6], [4, 6], [3, 6], [2, 6], [1, 6], [0, 6],
        [0, 7], [0, 8],
        [1, 8], [2, 8], [3, 8], [4, 8], [5, 8],
        [6, 9], [6, 10], [6, 11], [6, 12], [6, 13], [6, 14],
        [7, 14],
        [8, 14], [8, 13], [8, 12], [8, 11], [8, 10], [8, 9],
        [9, 8], [10, 8], [11, 8], [12, 8], [13, 8], [14, 8],
        [14, 7],
        [14, 6], [13, 6], [12, 6], [11, 6], [10, 6], [9, 6],
        [8, 5], [8, 4], [8, 3], [8, 2], [8, 1], [8, 0],
        [7, 0], [6, 0]
    ];

    const SAFE_HOME = [0, 8, 13, 21, 26, 34, 39, 47];

    const PLAYERS = [
        {
            name: "قرمز", hex: "#ef4444", soft: "rgba(239,68,68,.22)",
            start: 0,
            base: [[1, 1], [1, 4], [4, 1], [4, 4]],
            home: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5], [7, 6]]
        },
        {
            name: "سبز", hex: "#22c55e", soft: "rgba(34,197,94,.22)",
            start: 13,
            base: [[1, 10], [1, 13], [4, 10], [4, 13]],
            home: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7], [6, 7]]
        },
        {
            name: "زرد", hex: "#eab308", soft: "rgba(234,179,8,.22)",
            start: 26,
            base: [[10, 10], [10, 13], [13, 10], [13, 13]],
            home: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9], [7, 8]]
        },
        {
            name: "آبی", hex: "#3b82f6", soft: "rgba(59,130,246,.22)",
            start: 39,
            base: [[10, 1], [10, 4], [13, 1], [13, 4]],
            home: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7], [8, 7]]
        }
    ];

    const canvas = document.getElementById("ludoCanvas");
    const ctx = canvas.getContext("2d");
    const turnEl = document.getElementById("ludoTurn");
    const statusEl = document.getElementById("ludoStatus");
    const diceEl = document.getElementById("ludoDice");
    const rollBtn = document.getElementById("ludoRoll");
    const playersEl = document.getElementById("ludoPlayers");
    const logEl = document.getElementById("ludoLog");
    const newBtn = document.getElementById("ludoNew");

    const DICE_FACES = ["۱", "۲", "۳", "۴", "۵", "۶"];

    let state = null;

    /* ---------- کمک‌ها ---------- */
    const cellCenter = (r, c) => ({ x: (c + 0.5) * S, y: (r + 0.5) * S });
    const centerPoint = { x: 7.5 * S, y: 7.5 * S };

    function seatsFor(mode) {
        if (mode === "duo") return [0, 2];
        if (mode === "trio") return [0, 1, 2];
        if (mode === "quad") return [0, 1, 2, 3];
        return [0, 2];
    }

    function currentSeat() {
        return state.seats[state.turnIdx];
    }

    function isAi(seat) {
        return state.mode === "cpu" && seat !== 0;
    }

    function globalIndex(seat, pos) {
        return (PLAYERS[seat].start + pos) % 52;
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 22) logEl.removeChild(logEl.lastChild);
    }

    /* ---------- قوانین ---------- */
    function legalMoves(seat, dice) {
        const out = [];
        state.tokens[seat].forEach((pos, i) => {
            if (pos === -1) {
                if (dice === 6) out.push({ token: i, from: -1, to: 0 });
            } else if (pos < 56) {
                if (pos + dice <= 56) out.push({ token: i, from: pos, to: pos + dice });
            }
        });
        return out;
    }

    function capturableTokens(seat, pos) {
        if (pos < 0 || pos > 50) return [];
        const gi = globalIndex(seat, pos);
        if (SAFE_HOME.indexOf(gi) !== -1) return [];

        const hits = [];
        state.seats.forEach(s => {
            if (s === seat) return;
            state.tokens[s].forEach((p2, i) => {
                if (p2 >= 0 && p2 <= 50 && globalIndex(s, p2) === gi) {
                    hits.push({ seat: s, token: i });
                }
            });
        });
        return hits;
    }

    function allFinished(seat) {
        return state.tokens[seat].every(p => p === 56);
    }

    function finishedCount(seat) {
        return state.tokens[seat].filter(p => p === 56).length;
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

    function shadeHex(hex, amount) {
        const n = parseInt(hex.slice(1), 16);
        const r = U.clamp(((n >> 16) & 255) + amount, 0, 255);
        const g = U.clamp(((n >> 8) & 255) + amount, 0, 255);
        const b = U.clamp((n & 255) + amount, 0, 255);
        return "rgb(" + r + "," + g + "," + b + ")";
    }

    function drawBoard() {
        ctx.clearRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        const bg = ctx.createRadialGradient(centerPoint.x, centerPoint.y, 60, centerPoint.x, centerPoint.y, CANVAS_SIZE * 0.72);
        bg.addColorStop(0, "#151f3c");
        bg.addColorStop(0.55, "#0c1327");
        bg.addColorStop(1, "#05080f");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        /* هالهٔ مرکزی */
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const halo = ctx.createRadialGradient(centerPoint.x, centerPoint.y, 20, centerPoint.x, centerPoint.y, CANVAS_SIZE * 0.5);
        halo.addColorStop(0, "rgba(255,215,94,.10)");
        halo.addColorStop(0.55, "rgba(124,108,255,.05)");
        halo.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
        ctx.restore();

        /* پایگاه‌ها */
        PLAYERS.forEach((pl, seat) => {
            const corners = [[0, 0], [0, 9], [9, 9], [9, 0]][seat];
            const x = corners[1] * S;
            const y = corners[0] * S;

            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,.55)";
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 6;
            ctx.fillStyle = pl.soft;
            roundRect(x + 4, y + 4, 6 * S - 8, 6 * S - 8, 18);
            ctx.fill();
            ctx.restore();

            ctx.strokeStyle = pl.hex;
            ctx.lineWidth = 2;
            roundRect(x + 4, y + 4, 6 * S - 8, 6 * S - 8, 18);
            ctx.stroke();

            const baseShade = ctx.createRadialGradient(x + 3 * S, y + 3 * S, 10, x + 3 * S, y + 3 * S, 3.4 * S);
            baseShade.addColorStop(0, "rgba(10,16,30,.42)");
            baseShade.addColorStop(1, "rgba(6,9,18,.7)");
            ctx.fillStyle = baseShade;
            roundRect(x + 1.2 * S, y + 1.2 * S, 3.6 * S, 3.6 * S, 14);
            ctx.fill();

            pl.base.forEach(([br, bc]) => {
                const pt = cellCenter(br, bc);
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, S * 0.3, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(255,255,255,.04)";
                ctx.fill();
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, S * 0.28, 0, Math.PI * 2);
                ctx.strokeStyle = pl.hex;
                ctx.lineWidth = 2;
                ctx.stroke();
            });
        });

        /* خانه‌های مسیر */
        PATH.forEach(([r, c], gi) => {
            const x = c * S, y = r * S;
            let fill = "#e9eef7";

            const owner = PLAYERS.findIndex(pl => pl.start === gi);
            if (owner !== -1) fill = PLAYERS[owner].hex;

            ctx.save();
            ctx.shadowColor = "rgba(0,0,0,.35)";
            ctx.shadowBlur = 5;
            ctx.shadowOffsetY = 1.5;
            ctx.fillStyle = fill;
            roundRect(x + 2.5, y + 2.5, S - 5, S - 5, 6);
            ctx.fill();
            ctx.restore();

            /* براقی بالا */
            const cs = ctx.createLinearGradient(x, y, x, y + S);
            cs.addColorStop(0, "rgba(255,255,255,.22)");
            cs.addColorStop(0.45, "rgba(255,255,255,.02)");
            cs.addColorStop(1, "rgba(0,0,0,.14)");
            ctx.fillStyle = cs;
            roundRect(x + 2.5, y + 2.5, S - 5, S - 5, 6);
            ctx.fill();

            ctx.strokeStyle = "rgba(8,13,24,.55)";
            ctx.lineWidth = 1.4;
            roundRect(x + 2.5, y + 2.5, S - 5, S - 5, 6);
            ctx.stroke();

            if (SAFE_HOME.indexOf(gi) !== -1) {
                ctx.fillStyle = owner !== -1 ? "rgba(255,255,255,.95)" : "#7c8798";
                ctx.shadowColor = "rgba(0,0,0,.4)";
                ctx.shadowBlur = 4;
                ctx.font = "bold " + Math.round(S * 0.55) + "px Tahoma, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.fillText("★", x + S / 2, y + S / 2 + 1);
                ctx.shadowBlur = 0;
            }
        });

        /* ستون‌های خانه */
        PLAYERS.forEach(pl => {
            pl.home.forEach(([r, c]) => {
                const x = c * S, y = r * S;
                const hg = ctx.createLinearGradient(x, y, x + S, y + S);
                hg.addColorStop(0, pl.hex);
                hg.addColorStop(1, "rgba(8,13,24,.85)");
                ctx.fillStyle = hg;
                ctx.save();
                ctx.shadowColor = "rgba(0,0,0,.35)";
                ctx.shadowBlur = 5;
                ctx.shadowOffsetY = 1.5;
                roundRect(x + 2.5, y + 2.5, S - 5, S - 5, 6);
                ctx.fill();
                ctx.restore();

                ctx.strokeStyle = "rgba(255,255,255,.32)";
                ctx.lineWidth = 1;
                roundRect(x + 2.5, y + 2.5, S - 5, S - 5, 6);
                ctx.stroke();
            });
        });

        /* مثلث‌های مرکز */
        const x0 = 6 * S, y0 = 6 * S, x1 = 9 * S, y1 = 9 * S;
        const quads = [
            { color: PLAYERS[0].hex, tri: [[x0, y0], [x1, y0], [centerPoint.x, centerPoint.y]] },
            { color: PLAYERS[1].hex, tri: [[x1, y0], [x1, y1], [centerPoint.x, centerPoint.y]] },
            { color: PLAYERS[2].hex, tri: [[x1, y1], [x0, y1], [centerPoint.x, centerPoint.y]] },
            { color: PLAYERS[3].hex, tri: [[x0, y1], [x0, y0], [centerPoint.x, centerPoint.y]] }
        ];

        ctx.save();
        ctx.shadowColor = "rgba(255,215,94,.4)";
        ctx.shadowBlur = 26;
        quads.forEach(q => {
            ctx.beginPath();
            ctx.moveTo(q.tri[0][0], q.tri[0][1]);
            ctx.lineTo(q.tri[1][0], q.tri[1][1]);
            ctx.lineTo(q.tri[2][0], q.tri[2][1]);
            ctx.closePath();
            ctx.fillStyle = q.color;
            ctx.globalAlpha = 0.9;
            ctx.fill();
            ctx.globalAlpha = 1;
            ctx.strokeStyle = "rgba(8,13,24,.6)";
            ctx.lineWidth = 2;
            ctx.stroke();
        });
        ctx.restore();

        /* برچسب خانه در مرکز */
        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,.7)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = "rgba(255,255,255,.92)";
        ctx.font = "bold " + Math.round(S * 0.5) + "px Tahoma, sans-serif";
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("خانه", centerPoint.x, centerPoint.y - S * 0.1);
        ctx.restore();
    }

    function tokenPoint(seat, tokenIdx, pos) {
        if (pos === -1) {
            const [r, c] = PLAYERS[seat].base[tokenIdx];
            return cellCenter(r, c);
        }
        if (pos === 56) {
            const spread = (tokenIdx - 1.5) * 20;
            const finish = [
                { x: centerPoint.x, y: centerPoint.y - S, axis: "x" },
                { x: centerPoint.x + S, y: centerPoint.y, axis: "y" },
                { x: centerPoint.x, y: centerPoint.y + S, axis: "x" },
                { x: centerPoint.x - S, y: centerPoint.y, axis: "y" }
            ][seat];

            return {
                x: finish.x + (finish.axis === "x" ? spread : 0),
                y: finish.y + (finish.axis === "y" ? spread : 0)
            };
        }
        const cell = pos <= 50
            ? PATH[globalIndex(seat, pos)]
            : PLAYERS[seat].home[pos - 51];
        return cellCenter(cell[0], cell[1]);
    }

    function drawTokens(hits) {
        const movable = new Set();
        if (state.rolled && !state.over && !state.busy && !isAi(currentSeat())) {
            legalMoves(currentSeat(), state.dice).forEach(mv => movable.add(mv.token));
        }

        const groups = {};

        state.seats.forEach(seat => {
            state.tokens[seat].forEach((pos, tokenIdx) => {
                const pt = tokenPoint(seat, tokenIdx, pos);
                const key = Math.round(pt.x) + ":" + Math.round(pt.y);
                (groups[key] = groups[key] || []).push({ seat, tokenIdx, pos, pt });
            });
        });

        Object.keys(groups).forEach(key => {
            const group = groups[key];
            group.forEach((item, idx) => {
                const off = group.length > 1 ? (idx - (group.length - 1) / 2) * 8 : 0;
                const x = item.pt.x + off;
                const y = item.pt.y - (group.length > 1 ? Math.abs(off) * 0.35 : 0);
                const rad = S * 0.3;

                if (item.seat === currentSeat() && movable.has(item.tokenIdx) &&
                    !state.over && !isAi(currentSeat())) {
                    ctx.save();
                    ctx.shadowColor = "rgba(255,255,255,.8)";
                    ctx.shadowBlur = 10;
                    ctx.beginPath();
                    ctx.arc(x, y, rad + 6, 0, Math.PI * 2);
                    ctx.strokeStyle = "rgba(255,255,255,.95)";
                    ctx.lineWidth = 3;
                    ctx.setLineDash([4, 4]);
                    ctx.stroke();
                    ctx.setLineDash([]);
                    ctx.restore();
                }

                const base = PLAYERS[item.seat];
                ctx.save();
                ctx.shadowColor = base.hex;
                ctx.shadowBlur = item.pos === 56 ? 22 : 12;
                ctx.shadowOffsetY = 3;

                const tg = ctx.createRadialGradient(x - rad * 0.35, y - rad * 0.4, rad * 0.15, x, y, rad);
                tg.addColorStop(0, "rgba(255,255,255,.95)");
                tg.addColorStop(0.32, base.hex);
                tg.addColorStop(1, shadeHex(base.hex, -52));
                ctx.beginPath();
                ctx.arc(x, y, rad, 0, Math.PI * 2);
                ctx.fillStyle = tg;
                ctx.fill();
                ctx.restore();

                ctx.lineWidth = 2.4;
                ctx.strokeStyle = "rgba(255,255,255,.92)";
                ctx.beginPath();
                ctx.arc(x, y, rad, 0, Math.PI * 2);
                ctx.stroke();

                ctx.beginPath();
                ctx.arc(x - rad * 0.28, y - rad * 0.32, rad * 0.26, 0, Math.PI * 2);
                ctx.fillStyle = "rgba(255,255,255,.75)";
                ctx.fill();

                /* شمارهٔ بازیکن روی مهره: نشانهٔ غیررنگی برای تشخیص راحت‌تر */
                ctx.font = "800 " + Math.max(9, Math.round(rad * 1.02)) + "px Tahoma, sans-serif";
                ctx.textAlign = "center";
                ctx.textBaseline = "middle";
                ctx.lineWidth = Math.max(2, rad * 0.2);
                ctx.strokeStyle = "rgba(8,10,22,.62)";
                ctx.strokeText(U.fa(item.seat + 1), x, y + 1);
                ctx.fillStyle = "#fff";
                ctx.fillText(U.fa(item.seat + 1), x, y + 1);

                hits.push({ seat: item.seat, tokenIdx: item.tokenIdx, x, y, r: rad + 7 });
            });
        });
    }

    function render() {
        drawBoard();
        if (!state) return;

        state.hits = [];
        drawTokens(state.hits);

        if (state.over) {
            turnEl.textContent = "بازی تمام شد";
        } else if (state.mode === "cpu") {
            turnEl.textContent = currentSeat() === 0 ? "نوبت شما (قرمز)" : "نوبت کامپیوتر (" + PLAYERS[currentSeat()].name + ")";
        } else {
            turnEl.textContent = "نوبت " + PLAYERS[currentSeat()].name;
        }

        diceEl.innerHTML = state.dice ? U.dieHTML(state.dice) : "🎲";

        const human = !state.over && !isAi(currentSeat());
        rollBtn.disabled = state.over || state.busy || state.rolled || !human;

        if (!state.over) {
            if (state.busy) {
                statusEl.textContent = "کامپیوتر در حال تاس ریختن...";
            } else if (isAi(currentSeat())) {
                statusEl.textContent = "منتظر حرکت کامپیوتر بمان...";
            } else if (!state.rolled) {
                statusEl.textContent = "تاس بریز";
            } else {
                const moves = legalMoves(currentSeat(), state.dice);
                if (!moves.length) statusEl.textContent = "حرکتی نداری؛ نوبت عوض می‌شود";
                else statusEl.textContent = "یکی از مهره‌های چشمک‌زن را انتخاب کن";
            }
        }

        playersEl.innerHTML = "";
        state.seats.forEach(seat => {
            const row = document.createElement("div");
            row.className = "player-chip" + (currentSeat() === seat && !state.over ? " current" : "");
            row.innerHTML =
                '<span class="chip-dot" style="background:' + PLAYERS[seat].hex + '"></span>' +
                '<span class="grow">' + (seat === 0 && state.mode === "cpu" ? "شما" : PLAYERS[seat].name) + "</span>" +
                '<span class="chip-tag">خانه‌ها: ' + U.fa(finishedCount(seat)) + "</span>";
            playersEl.appendChild(row);
        });
    }

    /* ---------- جریان ---------- */
    function rollDice() {
        if (!state || state.over || state.busy || state.rolled) return;

        const seat = currentSeat();
        state.dice = U.rnd(6) + 1;
        state.lastRoll = state.dice;
        state.rolled = true;

        log(PLAYERS[seat].name + " تاس " + U.fa(state.dice) + " آورد.");
        render();

        const moves = legalMoves(seat, state.dice);

        if (!moves.length) {
            const run = state.run;
            statusEl.textContent = "حرکتی نیست؛ نوبت عوض می‌شود";
            setTimeout(() => {
                if (!state || state.run !== run || state.over) return;
                log(PLAYERS[seat].name + " حرکت قانونی نداشت.");
                endTurn();
            }, 900);
            return;
        }

        if (isAi(seat)) {
            scheduleAiMove();
        } else if (moves.length === 1) {
            const run = state.run;
            setTimeout(() => {
                if (!state || state.run !== run || state.over || !state.rolled) return;
                if (currentSeat() !== seat) return;
                applyMove(moves[0]);
            }, 260);
        }
    }

    function scheduleAiMove() {
        const run = state.run;
        setTimeout(() => {
            if (!state || state.run !== run || state.over || !state.rolled) return;
            if (!isAi(currentSeat())) return;
            const moves = legalMoves(currentSeat(), state.dice);
            if (!moves.length) return;
            applyMove(chooseAiMove(moves));
        }, 620);
    }

    function chooseAiMove(moves) {
        if (state.level === 1) return U.pick(moves);

        const seat = currentSeat();
        let best = moves[0];
        let bestScore = -Infinity;

        moves.forEach(mv => {
            let score = 0;

            if (mv.to === 56) score += 1200;
            score += mv.to * 1.4;

            const caps = capturableTokens(seat, mv.to);
            score += caps.length * 750;

            if (mv.from === -1) score += 220;
            if (mv.to >= 0 && mv.to <= 50 && SAFE_HOME.indexOf(globalIndex(seat, mv.to)) !== -1) score += 100;

            if (state.level === 3 && mv.to >= 0 && mv.to <= 50) {
                const gi = globalIndex(seat, mv.to);
                let danger = 0;

                state.seats.forEach(s => {
                    if (s === seat) return;
                    state.tokens[s].forEach(p2 => {
                        if (p2 >= 0 && p2 <= 50) {
                            const ogi = globalIndex(s, p2);
                            const dist = (gi - ogi + 52) % 52;
                            if (dist >= 1 && dist <= 6) danger++;
                        }
                    });
                });

                score -= danger * 160;
                if (caps.length) score += 200;
            }

            if (score > bestScore) {
                bestScore = score;
                best = mv;
            }
        });

        return best;
    }

    function applyMove(mv) {
        if (!state || state.over) return;

        const seat = currentSeat();
        const dice = state.lastRoll;
        const tk = state.tokens[seat];

        const fromBase = mv.from === -1;
        tk[mv.token] = mv.to;

        let captured = false;
        if (mv.to >= 0 && mv.to <= 50) {
            const hits = capturableTokens(seat, mv.to);
            hits.forEach(h => {
                state.tokens[h.seat][h.token] = -1;
                captured = true;
                log("💥 " + PLAYERS[seat].name + " مهرهٔ " + PLAYERS[h.seat].name + " را زد!");
            });
        }

        if (fromBase) log(PLAYERS[seat].name + " یک مهره را وارد بازی کرد.");
        if (mv.to === 56) log("🏠 مهرهٔ " + PLAYERS[seat].name + " به خانه رسید.");

        state.rolled = false;
        state.dice = 0;

        render();

        if (allFinished(seat)) {
            win(seat);
            return;
        }

        const extra = dice === 6 || captured || mv.to === 56;

        if (extra) {
            log(PLAYERS[seat].name + " دوباره بازی می‌کند.");
            if (isAi(seat)) {
                const run = state.run;
                setTimeout(() => {
                    if (!state || state.run !== run || state.over) return;
                    aiTurn();
                }, 620);
            }
            return;
        }

        endTurn();
    }

    function endTurn() {
        if (!state || state.over) return;

        state.turnIdx = (state.turnIdx + 1) % state.seats.length;
        state.dice = 0;
        state.rolled = false;
        state.lastRoll = 0;
        render();

        if (isAi(currentSeat())) {
            const run = state.run;
            setTimeout(() => {
                if (!state || state.run !== run || state.over) return;
                aiTurn();
            }, 620);
        }
    }

    function aiTurn() {
        if (!state || state.over || state.busy) return;
        if (!isAi(currentSeat())) return;

        state.busy = true;
        render();

        const run = state.run;
        setTimeout(() => {
            if (!state || state.run !== run || state.over) return;
            state.busy = false;
            rollDice();
        }, 520);
    }

    function win(seat) {
        state.over = true;
        state.busy = false;
        render();

        const name = seat === 0 && state.mode === "cpu" ? "شما" : PLAYERS[seat].name;
        turnEl.textContent = "بازی تمام شد";
        statusEl.textContent = "🎉 " + name + " برنده شد!";
        log("🏆 " + name + " هر چهار مهره را به خانه رساند.");
        if (window.FX) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("ludo", seat === 0 ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                detail: name + " برنده شد"
            });
        }
    }

    /* ---------- ورودی ---------- */
    function canvasPoint(e) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (e.clientX - rect.left) * (CANVAS_SIZE / rect.width),
            y: (e.clientY - rect.top) * (CANVAS_SIZE / rect.height)
        };
    }

    canvas.addEventListener("click", e => {
        if (!state || state.over || state.busy) return;
        if (!state.rolled || isAi(currentSeat())) return;

        const pt = canvasPoint(e);
        let picked = null;
        let bestDist = Infinity;

        state.hits.forEach(h => {
            const d = Math.hypot(h.x - pt.x, h.y - pt.y);
            if (d <= h.r && d < bestDist && h.seat === currentSeat()) {
                bestDist = d;
                picked = h;
            }
        });

        if (!picked) return;

        const moves = legalMoves(currentSeat(), state.dice);
        const mv = moves.find(m => m.token === picked.tokenIdx);

        if (!mv) {
            statusEl.textContent = "این مهره با تاس فعلی حرکت نمی‌کند";
            return;
        }

        applyMove(mv);
    });

    /* ---------- شروع ---------- */
    function newGame() {
        const conf = (window.AppSettings && AppSettings.ludo) || { mode: "cpu", level: 2 };
        const seats = seatsFor(conf.mode);
        const oldRun = state ? state.run : 0;

        state = {
            seats,
            tokens: [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]],
            mode: conf.mode,
            level: conf.level,
            turnIdx: 0,
            dice: 0,
            lastRoll: 0,
            rolled: false,
            busy: false,
            over: false,
            hits: [],
            startedAt: Date.now(),
            run: oldRun + 1
        };

        logEl.innerHTML = "";
        log("بازی جدید — " + state.seats.map(s => PLAYERS[s].name).join("، ") + ".");
        render();

        if (isAi(currentSeat())) {
            const run = state.run;
            setTimeout(() => {
                if (!state || state.run !== run || state.over) return;
                aiTurn();
            }, 700);
        }
    }

    rollBtn.addEventListener("click", () => {
        if (!state || state.over) return;
        if (isAi(currentSeat())) return;
        rollDice();
    });

    newBtn.addEventListener("click", newGame);

    function scheduleResume() {
        if (!state || state.over) return;
        const run = state.run;
        if (!isAi(currentSeat())) return;
        setTimeout(() => {
            if (!state || state.run !== run || state.over) return;
            if (state.rolled) scheduleAiMove();
            else aiTurn();
        }, 700);
    }

    window.Games.ludo = {
        start() {
            newGame();
        },
        stop() {
            if (state) {
                state.run++;
                state.busy = false;
            }
        },
        save() {
            if (!state || state.over) return null;
            const rolled = !!state.rolled && !!state.dice && legalMoves(currentSeat(), state.dice).length > 0;
            const turnText = state.mode === "cpu"
                ? (currentSeat() === 0 ? "نوبت شما" : "نوبت کامپیوتر")
                : "نوبت " + PLAYERS[currentSeat()].name;
            return {
                data: {
                    tokens: state.tokens.map(t => t.slice()),
                    turnIdx: state.turnIdx,
                    dice: rolled ? state.dice : 0,
                    rolled: rolled,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: turnText + " · خانه‌ها " + state.seats.map(s => U.fa(finishedCount(s))).join("–")
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.tokens) || d.tokens.length !== 4) {
                throw new Error("ذخیرهٔ لودو معتبر نیست");
            }
            meta = meta || {};
            const mode = ["cpu", "duo", "trio", "quad"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = Number.isInteger(meta.level) && meta.level >= 1 && meta.level <= 3 ? meta.level : 2;
            const seats = seatsFor(mode);
            const tokens = [[-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1], [-1, -1, -1, -1]];
            d.tokens.forEach((row, s) => {
                if (!Array.isArray(row) || !tokens[s]) return;
                for (let i = 0; i < 4; i++) {
                    const v = Math.trunc(Number(row[i]));
                    tokens[s][i] = Number.isFinite(v) && v >= -1 && v <= 56 ? v : -1;
                }
            });
            let turnIdx = Math.trunc(Number(d.turnIdx));
            if (!Number.isFinite(turnIdx) || turnIdx < 0 || turnIdx >= seats.length) turnIdx = 0;
            let dice = Math.trunc(Number(d.dice));
            if (!(dice >= 1 && dice <= 6)) dice = 0;
            const oldRun = state ? state.run : 0;

            state = {
                seats: seats,
                tokens: tokens,
                mode: mode,
                level: level,
                turnIdx: turnIdx,
                dice: dice,
                lastRoll: dice,
                rolled: !!d.rolled && dice > 0,
                busy: false,
                over: false,
                hits: [],
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: oldRun + 1
            };

            /* اگر با تاس ذخیره‌شده حرکتی ممکن نیست، دوباره باید تاس ریخت */
            if (state.rolled && !legalMoves(currentSeat(), state.dice).length) {
                state.rolled = false;
                state.dice = 0;
                state.lastRoll = 0;
            }

            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — " + state.seats.map(s => PLAYERS[s].name).join("، ") + ".");
            render();
            scheduleResume();
        }
    };

    /* بررسی سلامت مسیر */
    if (PATH.length !== 52) console.error("Ludo path must have 52 cells, got", PATH.length);
})();
