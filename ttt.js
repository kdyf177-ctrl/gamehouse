/* ======================= دوز ======================= */
(function () {
    "use strict";

    const LINES = [
        [0, 1, 2], [3, 4, 5], [6, 7, 8],
        [0, 3, 6], [1, 4, 7], [2, 5, 8],
        [0, 4, 8], [2, 4, 6]
    ];

    const boardEl = document.getElementById("tttBoard");
    const turnEl = document.getElementById("tttTurn");
    const statusEl = document.getElementById("tttStatus");
    const scoreXEl = document.getElementById("tttScoreX");
    const scoreOEl = document.getElementById("tttScoreO");
    const p1El = document.getElementById("tttP1Name");
    const p2El = document.getElementById("tttP2Name");
    const logEl = document.getElementById("tttLog");
    const newBtn = document.getElementById("tttNew");
    const resetBtn = document.getElementById("tttReset");

    let game = null;
    let cells = [];
    let built = false;

    function build() {
        if (built) return;
        boardEl.innerHTML = "";
        cells = [];
        for (let i = 0; i < 9; i++) {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "ttt-cell";
            el.dataset.i = String(i);
            el.addEventListener("click", () => onCell(i));
            boardEl.appendChild(el);
            cells.push(el);
        }
        built = true;
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 14) logEl.removeChild(logEl.lastChild);
    }

    function winner(b) {
        for (const line of LINES) {
            const [a, c, d] = line;
            if (b[a] && b[a] === b[c] && b[a] === b[d]) {
                return { player: b[a], line };
            }
        }
        return null;
    }

    function humanControls(side) {
        return game.mode === "duo" || side === "X";
    }

    /* ---------- هوش مصنوعی ---------- */
    function available(b) {
        const out = [];
        for (let i = 0; i < 9; i++) if (!b[i]) out.push(i);
        return out;
    }

    function wouldWin(b, i, player) {
        const copy = b.slice();
        copy[i] = player;
        const w = winner(copy);
        return !!w && w.player === player;
    }

    function minimax(b, player, depth) {
        const w = winner(b);
        if (w) return w.player === "O" ? 10 - depth : depth - 10;

        const moves = available(b);
        if (!moves.length) return 0;

        if (player === "O") {
            let best = -Infinity;
            for (const i of moves) {
                b[i] = "O";
                best = Math.max(best, minimax(b, "X", depth + 1));
                b[i] = null;
            }
            return best;
        }

        let best = Infinity;
        for (const i of moves) {
            b[i] = "X";
            best = Math.min(best, minimax(b, "O", depth + 1));
            b[i] = null;
        }
        return best;
    }

    function cpuMove() {
        const b = game.board.slice();
        const moves = available(b);
        if (!moves.length) return null;

        if (game.level === 1) return U.pick(moves);

        /* برد فوری */
        for (const i of moves) if (wouldWin(b, i, "O")) return i;

        /* جلوگیری از برد حریف */
        for (const i of moves) if (wouldWin(b, i, "X")) return i;

        if (game.level === 2) {
            if (b[4] === null && Math.random() < 0.7) return 4;
            const corners = [0, 2, 6, 8].filter(i => !b[i]);
            if (corners.length && Math.random() < 0.5) return U.pick(corners);
            return U.pick(moves);
        }

        let best = null;
        let bestScore = -Infinity;

        for (const i of moves) {
            b[i] = "O";
            const score = minimax(b, "X", 0);
            b[i] = null;
            if (score > bestScore) {
                bestScore = score;
                best = i;
            }
        }

        return best;
    }

    /* ---------- جریان ---------- */
    function recordOutcome(outcome, detail) {
        if (!window.AppStats) return;
        window.AppStats.record("ttt", outcome, {
            mode: game.mode,
            level: game.level,
            duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
            detail: detail
        });
    }

    function place(i, player) {
        game.board[i] = player;

        const w = winner(game.board);

        if (w) {
            game.over = true;
            game.winLine = w.line;
            game.scores[w.player]++;
            log(w.player === "X" ? "🎉 X برنده شد!" : "🎉 O برنده شد!");
            recordOutcome(w.player === "X" ? "win" : "loss", w.player === "X" ? "X برنده شد" : "O برنده شد");
            if (window.FX) FX.celebrate();
            render();
            return;
        }

        if (game.board.every(c => c)) {
            game.over = true;
            log("مساوی شد.");
            recordOutcome("draw", "مساوی");
            render();
            return;
        }

        game.turn = player === "X" ? "O" : "X";
        render();
        scheduleCpu();
    }

    function scheduleCpu() {
        if (!game || game.over || game.mode !== "cpu" || game.turn !== "O" || game.busy) return;
        game.busy = true;
        const run = game.run;
        render();
        setTimeout(() => {
            if (!game || game.run !== run || game.over || game.turn !== "O") return;
            const move = cpuMove();
            game.busy = false;
            if (move === null) {
                render();
                return;
            }
            place(move, "O");
        }, 380);
    }

    function onCell(i) {
        if (!game || game.over || game.busy || game.board[i]) return;
        if (!humanControls(game.turn)) return;
        place(i, game.turn);
    }

    function render() {
        build();

        cells.forEach((el, i) => {
            const v = game.board[i];
            el.textContent = v === "X" ? "×" : v === "O" ? "○" : "";
            el.className = "ttt-cell" + (v === "X" ? " x" : v === "O" ? " o" : "");
            if (game.winLine && game.winLine.includes(i)) el.classList.add("win");
            el.disabled = !!v || game.over || game.busy || !humanControls(game.turn);
        });

        scoreXEl.textContent = U.fa(game.scores.X);
        scoreOEl.textContent = U.fa(game.scores.O);

        if (game.over) {
            const w = winner(game.board);
            turnEl.textContent = "دور تمام شد";
            statusEl.textContent = w
                ? (w.player === "X" ? "برنده: X" : "برنده: O")
                : "مساوی!";
        } else {
            turnEl.textContent = game.mode === "cpu"
                ? (game.turn === "X" ? "نوبت شما (X)" : "نوبت کامپیوتر (O)")
                : "نوبت " + game.turn;
            statusEl.textContent = game.busy ? "کامپیوتر در حال فکر کردن..." : "یک خانه را انتخاب کن";
        }
    }

    function newRound(keepScores) {
        build();
        const conf = (window.AppSettings && AppSettings.ttt) || { mode: "cpu", level: 2 };
        const oldRun = game ? game.run : 0;
        const scores = keepScores && game ? { X: game.scores.X, O: game.scores.O } : { X: 0, O: 0 };

        game = {
            board: new Array(9).fill(null),
            turn: "X",
            mode: conf.mode,
            level: conf.level,
            scores,
            over: false,
            winLine: null,
            busy: false,
            startedAt: Date.now(),
            run: oldRun + 1
        };

        p1El.textContent = conf.mode === "cpu" ? "شما (X)" : "بازیکن ۱ (X)";
        p2El.textContent = conf.mode === "cpu" ? "کامپیوتر (O)" : "بازیکن ۲ (O)";

        if (!keepScores) logEl.innerHTML = "";
        render();
    }

    newBtn.addEventListener("click", () => newRound(true));
    resetBtn.addEventListener("click", () => newRound(false));

    window.Games.ttt = {
        start() {
            newRound(false);
        },
        stop() {
            if (game) {
                game.run++;
                game.busy = false;
            }
        },
        save() {
            if (!game || game.over) return null;
            return {
                data: {
                    board: game.board.slice(),
                    turn: game.turn,
                    scores: { X: game.scores.X, O: game.scores.O },
                    startedAt: game.startedAt
                },
                meta: {
                    mode: game.mode,
                    level: game.level,
                    summary: "نوبت " + game.turn + " · " + U.fa(game.scores.X) + "–" + U.fa(game.scores.O)
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.board) || d.board.length !== 9 ||
                !d.board.every(v => v === null || v === "X" || v === "O")) {
                throw new Error("ذخیرهٔ دوز معتبر نیست");
            }
            if (winner(d.board)) throw new Error("ذخیرهٔ دوز معتبر نیست");
            meta = meta || {};
            const conf = (window.AppSettings && AppSettings.ttt) || { mode: "cpu", level: 2 };
            const mode = meta.mode === "duo" ? "duo" : (meta.mode === "cpu" ? "cpu" : conf.mode);
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : conf.level;
            const oldRun = game ? game.run : 0;
            const scores = d.scores && typeof d.scores === "object" ? d.scores : {};
            const scoreOf = v => {
                const n = Math.trunc(Number(v));
                return Number.isFinite(n) && n >= 0 ? Math.min(999, n) : 0;
            };
            build();
            game = {
                board: d.board.slice(),
                turn: d.turn === "O" ? "O" : "X",
                mode: mode,
                level: level,
                scores: { X: scoreOf(scores.X), O: scoreOf(scores.O) },
                over: false,
                winLine: null,
                busy: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: oldRun + 1
            };
            p1El.textContent = mode === "cpu" ? "شما (X)" : "بازیکن ۱ (X)";
            p2El.textContent = mode === "cpu" ? "کامپیوتر (O)" : "بازیکن ۲ (O)";
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت.");
            render();
            scheduleCpu();
        }
    };
})();
