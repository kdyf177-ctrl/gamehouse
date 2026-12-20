/* ======================= کانکت ۴ ======================= */
(function () {
    "use strict";

    const ROWS = 6;
    const COLS = 7;
    const CELLS = ROWS * COLS;
    const COL_ORDER = [3, 2, 4, 1, 5, 0, 6];

    const WINDOWS = (function () {
        const list = [];
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                for (const [dr, dc] of dirs) {
                    const r3 = r + dr * 3, c3 = c + dc * 3;
                    if (r3 < 0 || r3 >= ROWS || c3 < 0 || c3 >= COLS) continue;
                    list.push([
                        r * COLS + c,
                        (r + dr) * COLS + (c + dc),
                        (r + dr * 2) * COLS + (c + dc * 2),
                        r3 * COLS + c3
                    ]);
                }
            }
        }
        return list;
    })();

    const boardEl = document.getElementById("connect4Board");
    const turnEl = document.getElementById("connect4Turn");
    const statusEl = document.getElementById("connect4Status");
    const p1El = document.getElementById("connect4P1Name");
    const p2El = document.getElementById("connect4P2Name");
    const score1El = document.getElementById("connect4Score1");
    const score2El = document.getElementById("connect4Score2");
    const logEl = document.getElementById("connect4Log");
    const newBtn = document.getElementById("connect4New");
    const resetBtn = document.getElementById("connect4Reset");

    let game = null;
    let cols = [];
    let built = false;
    let seq = 0;

    function addLog(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 12) logEl.removeChild(logEl.lastChild);
    }

    function humanControls(player) {
        if (!game) return false;
        return game.mode === "duo" || player === 1;
    }

    function displayName(player) {
        if (!game) return "";
        if (game.mode === "cpu") return player === 1 ? "شما" : "کامپیوتر";
        return "بازیکن " + U.fa(player);
    }

    /* ---------- منطق تخته ---------- */
    function dropAt(board, col) {
        for (let r = ROWS - 1; r >= 0; r--) {
            const idx = r * COLS + col;
            if (!board[idx]) return idx;
        }
        return -1;
    }

    function winLineAt(board, idx, player) {
        const r0 = Math.floor(idx / COLS);
        const c0 = idx % COLS;
        const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
        for (const [dr, dc] of dirs) {
            const cells = [idx];
            for (const sign of [1, -1]) {
                let r = r0 + dr * sign;
                let c = c0 + dc * sign;
                while (r >= 0 && r < ROWS && c >= 0 && c < COLS && board[r * COLS + c] === player) {
                    cells.push(r * COLS + c);
                    r += dr * sign;
                    c += dc * sign;
                }
            }
            if (cells.length >= 4) return cells;
        }
        return null;
    }

    function orderedLegal(board) {
        const out = [];
        for (const c of COL_ORDER) if (!board[c]) out.push(c);
        return out;
    }

    function winningMoves(board, player) {
        const out = [];
        for (const c of COL_ORDER) {
            const idx = dropAt(board, c);
            if (idx < 0) continue;
            board[idx] = player;
            if (winLineAt(board, idx, player)) out.push(c);
            board[idx] = 0;
        }
        return out;
    }

    /* ---------- هوش مصنوعی ---------- */
    const W_WIN = [0, 1, 12, 70, 100000];

    function evaluate(board) {
        let score = 0;
        for (const w of WINDOWS) {
            let me = 0, op = 0;
            for (let k = 0; k < 4; k++) {
                const v = board[w[k]];
                if (v === 2) me++;
                else if (v === 1) op++;
            }
            if (me && op) continue;
            if (me) score += W_WIN[me];
            else if (op) score -= W_WIN[op];
        }
        for (let r = 0; r < ROWS; r++) {
            const v = board[r * COLS + 3];
            if (v === 2) score += 4;
            else if (v === 1) score -= 4;
        }
        return score;
    }

    function minimax(board, depth, alpha, beta, maximizing) {
        if (depth === 0) return evaluate(board);
        const legal = orderedLegal(board);
        if (!legal.length) return 0;

        if (maximizing) {
            let best = -Infinity;
            for (const c of legal) {
                const idx = dropAt(board, c);
                board[idx] = 2;
                if (winLineAt(board, idx, 2)) {
                    board[idx] = 0;
                    return 100000 + depth;
                }
                const sc = minimax(board, depth - 1, alpha, beta, false);
                board[idx] = 0;
                if (sc > best) best = sc;
                if (best > alpha) alpha = best;
                if (alpha >= beta) break;
            }
            return best;
        }

        let best = Infinity;
        for (const c of legal) {
            const idx = dropAt(board, c);
            board[idx] = 1;
            if (winLineAt(board, idx, 1)) {
                board[idx] = 0;
                return -100000 - depth;
            }
            const sc = minimax(board, depth - 1, alpha, beta, true);
            board[idx] = 0;
            if (sc < best) best = sc;
            if (best < beta) beta = best;
            if (alpha >= beta) break;
        }
        return best;
    }

    function chooseAICol() {
        if (!game) return -1;
        const board = game.board.slice();
        const legal = orderedLegal(board);
        if (!legal.length) return -1;

        const wins = winningMoves(board, 2);
        if (wins.length) return wins[0];
        const blocks = winningMoves(board, 1);

        if (game.level <= 1) {
            if (blocks.length && Math.random() < 0.4) return U.pick(blocks);
            return U.pick(legal);
        }

        if (blocks.length) return blocks[0];

        if (game.level === 2) {
            const safe = [];
            for (const c of legal) {
                const idx = dropAt(board, c);
                board[idx] = 2;
                if (!winningMoves(board, 1).length) safe.push(c);
                board[idx] = 0;
            }
            const pool = safe.length ? safe : legal;
            if (Math.random() < 0.72) return pool[0];
            return U.pick(pool);
        }

        let bestScore = -Infinity;
        let bestCols = [];
        for (const c of legal) {
            const idx = dropAt(board, c);
            board[idx] = 2;
            const sc = minimax(board, 4, -Infinity, Infinity, false);
            board[idx] = 0;
            if (sc > bestScore) {
                bestScore = sc;
                bestCols = [c];
            } else if (sc === bestScore) {
                bestCols.push(c);
            }
        }
        return bestCols.length ? U.pick(bestCols) : legal[0];
    }

    /* ---------- ساخت و رندر ---------- */
    function build() {
        if (built) return;
        boardEl.innerHTML = "";
        cols = [];
        for (let c = 0; c < COLS; c++) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "c4-col";
            btn.dataset.col = String(c);
            const cellEls = [];
            for (let r = 0; r < ROWS; r++) {
                const cell = document.createElement("span");
                cell.className = "c4-cell";
                cell.innerHTML = '<span class="c4-disc"></span>';
                btn.appendChild(cell);
                cellEls.push(cell);
            }
            btn.addEventListener("click", () => onColumn(c));
            boardEl.appendChild(btn);
            cols.push({ btn, cells: cellEls });
        }
        built = true;
    }

    function render() {
        if (!game) return;
        build();

        const selectable = !game.over && !game.busy && humanControls(game.turn);
        boardEl.dataset.turn = String(game.turn);
        boardEl.classList.toggle("locked", !selectable);

        for (let c = 0; c < COLS; c++) {
            const target = dropAt(game.board, c);
            const targetRow = target < 0 ? -1 : Math.floor(target / COLS);
            cols[c].btn.disabled = !selectable || target < 0;
            cols[c].btn.setAttribute("aria-label", "ستون " + U.fa(c + 1) + (target < 0 ? " — پر" : ""));
            for (let r = 0; r < ROWS; r++) {
                const idx = r * COLS + c;
                const v = game.board[idx];
                let cls = "c4-cell";
                if (v === 1) cls += " p1";
                else if (v === 2) cls += " p2";
                if (game.winCells && game.winCells.indexOf(idx) !== -1) cls += " win";
                if (idx === game.lastDrop) cls += " drop";
                if (!v && r === targetRow) cls += " open";
                cols[c].cells[r].className = cls;
            }
        }

        if (game.mode === "cpu") {
            p1El.textContent = "شما (قرمز)";
            p2El.textContent = "کامپیوتر (زرد)";
        } else {
            p1El.textContent = "بازیکن ۱ (قرمز)";
            p2El.textContent = "بازیکن ۲ (زرد)";
        }
        score1El.textContent = U.fa(game.scores[1]);
        score2El.textContent = U.fa(game.scores[2]);

        if (game.over) {
            turnEl.textContent = "بازی تمام شد";
            statusEl.textContent = game.winner
                ? "🎉 " + displayName(game.winner) + " برنده شد!"
                : "تخته پر شد — مساوی!";
        } else if (game.busy || (game.mode === "cpu" && game.turn === 2)) {
            turnEl.textContent = "نوبت کامپیوتر (زرد)";
            statusEl.textContent = "کامپیوتر در حال فکر کردن...";
        } else {
            const color = game.turn === 1 ? "قرمز" : "زرد";
            turnEl.textContent = "نوبت " + displayName(game.turn) + " (" + color + ")";
            statusEl.textContent = "یک ستون را انتخاب کن";
        }
    }

    /* ---------- جریان بازی ---------- */
    function scheduleResult() {
        if (!game) return;
        const run = game.run;
        setTimeout(() => {
            if (!game || game.run !== run || !game.over) return;
            showResult();
        }, 850);
    }

    function showResult() {
        if (!game || !game.over || !window.Result) return;
        const winner = game.winner;
        const color = winner === 1 ? "قرمز" : "زرد";
        Result.show({
            icon: winner ? "🏆" : "🤝",
            title: winner ? displayName(winner) + " برنده شد!" : "مساوی!",
            text: winner
                ? "چهار مهرهٔ " + color + " در یک ردیف نشستند."
                : "تخته پر شد و جای دیگری برای انداختن مهره نماند.",
            stats: [
                { label: displayName(1) + " (قرمز)", value: U.fa(game.scores[1]) },
                { label: displayName(2) + " (زرد)", value: U.fa(game.scores[2]) }
            ],
            actions: [
                { label: "دور جدید", onClick: () => newRound(true) },
                { label: "تغییر حالت", kind: "ghost", onClick: () => App.openSetup("connect4") },
                { label: "بازگشت به خانه", kind: "ghost", onClick: () => App.show("home") }
            ]
        });
    }

    function recordOutcome(outcome, detail) {
        if (!window.AppStats || !game) return;
        window.AppStats.record("connect4", outcome, {
            mode: game.mode,
            level: game.level,
            duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
            detail: detail
        });
    }

    function applyMove(col, player) {
        const idx = dropAt(game.board, col);
        if (idx < 0) return false;

        game.board[idx] = player;
        game.lastDrop = idx;

        const line = winLineAt(game.board, idx, player);
        if (line) {
            game.over = true;
            game.winner = player;
            game.winCells = line;
            game.scores[player]++;
            const color = player === 1 ? "قرمز" : "زرد";
            addLog("🎉 " + displayName(player) + " (" + color + ") چهارتایی ساخت و برنده شد!");
            recordOutcome(player === 1 ? "win" : "loss", displayName(player) + " برنده شد");
            if (window.FX) FX.celebrate();
            render();
            scheduleResult();
            return true;
        }

        if (game.board.every(v => v)) {
            game.over = true;
            game.winner = 0;
            recordOutcome("draw", "مساوی");
            addLog("تخته پر شد — مساوی!");
            render();
            scheduleResult();
            return true;
        }

        game.turn = player === 1 ? 2 : 1;
        render();

        if (game.mode === "cpu" && game.turn === 2 && !game.over) scheduleAI();
        return true;
    }

    function scheduleAI() {
        if (!game || game.over || game.turn !== 2) return;
        game.busy = true;
        const run = game.run;
        render();
        setTimeout(() => {
            if (!game || game.run !== run || game.over || game.turn !== 2) return;
            const col = chooseAICol();
            game.busy = false;
            if (col >= 0) applyMove(col, 2);
            else render();
        }, 420);
    }

    function onColumn(col) {
        if (!game || game.over || game.busy) return;
        if (!humanControls(game.turn)) return;
        if (game.mode === "cpu" && game.turn === 2) return;
        if (dropAt(game.board, col) < 0) return;
        applyMove(col, game.turn);
    }

    function newRound(keepScores) {
        if (window.Result) Result.hide();
        const conf = (window.AppSettings && AppSettings.connect4) || { mode: "cpu", level: 2 };
        const mode = conf.mode === "duo" ? "duo" : "cpu";
        const lvl = Number(conf.level);
        const level = [1, 2, 3].indexOf(lvl) !== -1 ? lvl : 2;
        const old = game;
        const sameConfig = old && old.mode === mode && old.level === level;
        const scores = keepScores && sameConfig
            ? { 1: old.scores[1], 2: old.scores[2] }
            : { 1: 0, 2: 0 };

        game = {
            board: new Array(CELLS).fill(0),
            turn: 1,
            over: false,
            busy: false,
            lastDrop: -1,
            winCells: [],
            winner: 0,
            scores,
            mode,
            level,
            startedAt: Date.now(),
            run: ++seq
        };

        if (!keepScores || !sameConfig) logEl.innerHTML = "";
        addLog("دور جدید شروع شد — نوبت " + displayName(1) + " (قرمز)");
        render();
    }

    newBtn.addEventListener("click", () => newRound(true));
    resetBtn.addEventListener("click", () => newRound(false));

    window.Games.connect4 = {
        start() {
            newRound(false);
        },
        stop() {
            if (game) {
                game.run = ++seq;
                game.busy = false;
            }
            if (window.Result) Result.hide();
        },
        save() {
            if (!game || game.over) return null;
            return {
                data: {
                    board: game.board.slice(),
                    turn: game.turn,
                    scores: { 1: game.scores[1], 2: game.scores[2] },
                    startedAt: game.startedAt
                },
                meta: {
                    mode: game.mode,
                    level: game.level,
                    summary: "نوبت " + displayName(game.turn) + " · " + U.fa(game.scores[1]) + "–" + U.fa(game.scores[2])
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.board) || d.board.length !== CELLS ||
                !d.board.every(v => v === 0 || v === 1 || v === 2)) {
                throw new Error("ذخیرهٔ کانکت ۴ معتبر نیست");
            }
            const board = d.board.slice();
            let n1 = 0;
            let n2 = 0;
            for (let c = 0; c < COLS; c++) {
                let seenEmpty = false;
                for (let r = ROWS - 1; r >= 0; r--) {
                    const v = board[r * COLS + c];
                    if (!v) {
                        seenEmpty = true;
                        continue;
                    }
                    if (seenEmpty) throw new Error("ذخیرهٔ کانکت ۴ معتبر نیست");
                }
            }
            for (let i = 0; i < CELLS; i++) {
                const v = board[i];
                if (v === 1) n1++;
                else if (v === 2) n2++;
                if (v && winLineAt(board, i, v)) throw new Error("ذخیرهٔ کانکت ۴ معتبر نیست");
            }
            const turn = d.turn === 2 ? 2 : 1;
            if ((turn === 1 && n1 !== n2) || (turn === 2 && n1 !== n2 + 1)) {
                throw new Error("ذخیرهٔ کانکت ۴ معتبر نیست");
            }
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const scores = d.scores && typeof d.scores === "object" ? d.scores : {};
            const scoreOf = v => {
                const n = Math.trunc(Number(v));
                return Number.isFinite(n) && n >= 0 ? Math.min(999, n) : 0;
            };
            if (window.Result) Result.hide();
            game = {
                board: board,
                turn: turn,
                over: false,
                busy: false,
                lastDrop: -1,
                winCells: [],
                winner: 0,
                scores: { 1: scoreOf(scores[1]), 2: scoreOf(scores[2]) },
                mode: mode,
                level: level,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: ++seq
            };
            logEl.innerHTML = "";
            addLog("بازی ذخیره‌شده ادامه یافت — نوبت " + displayName(1) + " (قرمز)");
            render();
            if (game.mode === "cpu" && game.turn === 2) scheduleAI();
        }
    };
})();
