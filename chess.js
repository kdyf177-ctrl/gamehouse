/* ======================= شطرنج ======================= */
(function () {
    "use strict";

    const GLYPH = { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" };
    const FILES = "abcdefgh";
    const PIECE_NAME = { k: "شاه", q: "وزیر", r: "رخ", b: "فیل", n: "اسب", p: "پیاده" };

    const boardEl = document.getElementById("chessBoard");
    const turnEl = document.getElementById("chessTurn");
    const statusEl = document.getElementById("chessStatus");
    const capturedEl = document.getElementById("chessCaptured");
    const movesEl = document.getElementById("chessMoves");
    const newBtn = document.getElementById("chessNew");
    const undoBtn = document.getElementById("chessUndo");

    let state = null;
    let built = false;
    const squares = [];

    /* ---------- کمکی ---------- */
    const rOf = i => i >> 3;
    const cOf = i => i & 7;
    const sq = (r, c) => r * 8 + c;
    const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8;
    const other = c => (c === "w" ? "b" : "w");
    const nameSq = i => FILES[cOf(i)] + (8 - rOf(i));

    function startBoard() {
        const b = new Array(64).fill(null);
        const back = ["r", "n", "b", "q", "k", "b", "n", "r"];
        back.forEach((t, c) => {
            b[sq(0, c)] = { t, c: "b" };
            b[sq(7, c)] = { t, c: "w" };
            b[sq(1, c)] = { t: "p", c: "b" };
            b[sq(6, c)] = { t: "p", c: "w" };
        });
        return b;
    }

    function findKing(board, color) {
        for (let i = 0; i < 64; i++) {
            const p = board[i];
            if (p && p.t === "k" && p.c === color) return i;
        }
        return -1;
    }

    /* آیا خانه هدف توسط مهره‌های رنگ by تهدید می‌شود؟ */
    function attacked(board, target, by) {
        const r = rOf(target), c = cOf(target);

        /* پیاده */
        const pr = by === "w" ? r + 1 : r - 1;
        for (const dc of [-1, 1]) {
            if (inside(pr, c + dc)) {
                const p = board[sq(pr, c + dc)];
                if (p && p.t === "p" && p.c === by) return true;
            }
        }

        /* اسب */
        const kn = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        for (const [dr, dc] of kn) {
            if (!inside(r + dr, c + dc)) continue;
            const p = board[sq(r + dr, c + dc)];
            if (p && p.t === "n" && p.c === by) return true;
        }

        /* شاه */
        for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
            if (!inside(r + dr, c + dc)) continue;
            const p = board[sq(r + dr, c + dc)];
            if (p && p.t === "k" && p.c === by) return true;
        }

        /* رخ/وزیر */
        for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
            let rr = r + dr, cc = c + dc;
            while (inside(rr, cc)) {
                const p = board[sq(rr, cc)];
                if (p) {
                    if (p.c === by && (p.t === "r" || p.t === "q")) return true;
                    break;
                }
                rr += dr; cc += dc;
            }
        }

        /* فیل/وزیر */
        for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
            let rr = r + dr, cc = c + dc;
            while (inside(rr, cc)) {
                const p = board[sq(rr, cc)];
                if (p) {
                    if (p.c === by && (p.t === "b" || p.t === "q")) return true;
                    break;
                }
                rr += dr; cc += dc;
            }
        }

        return false;
    }

    /* حرکت‌های شبه‌قانونی */
    function pseudoMoves(st, color) {
        const b = st.board;
        const moves = [];
        const push = (from, to, extra) => moves.push(Object.assign({ from, to }, extra || {}));

        for (let i = 0; i < 64; i++) {
            const p = b[i];
            if (!p || p.c !== color) continue;
            const r = rOf(i), c = cOf(i);

            if (p.t === "p") {
                const dir = color === "w" ? -1 : 1;
                const startRow = color === "w" ? 6 : 1;
                const lastRow = color === "w" ? 0 : 7;
                const r1 = r + dir;
                if (inside(r1, c) && !b[sq(r1, c)]) {
                    push(i, sq(r1, c), r1 === lastRow ? { promo: "q" } : null);
                    const r2 = r + dir * 2;
                    if (r === startRow && !b[sq(r2, c)]) {
                        push(i, sq(r2, c), { dbl: true });
                    }
                }
                for (const dc of [-1, 1]) {
                    const rr = r + dir, cc = c + dc;
                    if (!inside(rr, cc)) continue;
                    const t = b[sq(rr, cc)];
                    if (t && t.c !== color) {
                        push(i, sq(rr, cc), rr === lastRow ? { promo: "q" } : null);
                    } else if (!t && st.ep === sq(rr, cc)) {
                        push(i, sq(rr, cc), { ep: true });
                    }
                }
            }

            if (p.t === "n") {
                for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
                    const rr = r + dr, cc = c + dc;
                    if (!inside(rr, cc)) continue;
                    const t = b[sq(rr, cc)];
                    if (!t || t.c !== color) push(i, sq(rr, cc));
                }
            }

            if (p.t === "b" || p.t === "r" || p.t === "q") {
                const dirs = [];
                if (p.t === "r" || p.t === "q") dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
                if (p.t === "b" || p.t === "q") dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
                for (const [dr, dc] of dirs) {
                    let rr = r + dr, cc = c + dc;
                    while (inside(rr, cc)) {
                        const t = b[sq(rr, cc)];
                        if (!t) {
                            push(i, sq(rr, cc));
                        } else {
                            if (t.c !== color) push(i, sq(rr, cc));
                            break;
                        }
                        rr += dr; cc += dc;
                    }
                }
            }

            if (p.t === "k") {
                for (const [dr, dc] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]]) {
                    const rr = r + dr, cc = c + dc;
                    if (!inside(rr, cc)) continue;
                    const t = b[sq(rr, cc)];
                    if (!t || t.c !== color) push(i, sq(rr, cc));
                }

                /* قلعه */
                const enemy = other(color);
                const inCheck = attacked(b, i, enemy);
                if (!inCheck) {
                    if (color === "w" && i === 60) {
                        if (st.castling.wK && !b[61] && !b[62] &&
                            b[63] && b[63].t === "r" && b[63].c === "w" &&
                            !attacked(b, 61, enemy) && !attacked(b, 62, enemy)) {
                            push(60, 62, { castle: "K" });
                        }
                        if (st.castling.wQ && !b[59] && !b[58] && !b[57] &&
                            b[56] && b[56].t === "r" && b[56].c === "w" &&
                            !attacked(b, 59, enemy) && !attacked(b, 58, enemy)) {
                            push(60, 58, { castle: "Q" });
                        }
                    }
                    if (color === "b" && i === 4) {
                        if (st.castling.bK && !b[5] && !b[6] &&
                            b[7] && b[7].t === "r" && b[7].c === "b" &&
                            !attacked(b, 5, enemy) && !attacked(b, 6, enemy)) {
                            push(4, 6, { castle: "K" });
                        }
                        if (st.castling.bQ && !b[3] && !b[2] && !b[1] &&
                            b[0] && b[0].t === "r" && b[0].c === "b" &&
                            !attacked(b, 3, enemy) && !attacked(b, 2, enemy)) {
                            push(4, 2, { castle: "Q" });
                        }
                    }
                }
            }
        }

        return moves;
    }

    /* اعمال حرکت روی یک وضعیت (دگرگون‌کننده) */
    function apply(st, m) {
        const b = st.board;
        const piece = b[m.from];
        b[m.from] = null;

        if (m.ep) {
            const capSq = m.to + (piece.c === "w" ? 8 : -8);
            b[capSq] = null;
        }

        b[m.to] = m.promo ? { t: m.promo, c: piece.c } : piece;

        if (m.castle) {
            const rookFrom = m.castle === "K" ? m.to + 1 : m.to - 2;
            const rookTo = m.castle === "K" ? m.to - 1 : m.to + 1;
            b[rookTo] = b[rookFrom];
            b[rookFrom] = null;
        }

        if (piece.t === "k") {
            if (piece.c === "w") { st.castling.wK = false; st.castling.wQ = false; }
            else { st.castling.bK = false; st.castling.bQ = false; }
        }
        if (piece.t === "r") {
            if (m.from === 56) st.castling.wQ = false;
            if (m.from === 63) st.castling.wK = false;
            if (m.from === 0) st.castling.bQ = false;
            if (m.from === 7) st.castling.bK = false;
        }
        if (m.to === 56) st.castling.wQ = false;
        if (m.to === 63) st.castling.wK = false;
        if (m.to === 0) st.castling.bQ = false;
        if (m.to === 7) st.castling.bK = false;

        st.ep = m.dbl ? (m.from + m.to) / 2 : -1;
        st.turn = other(st.turn);
    }

    function legalMoves(st, color) {
        const out = [];
        for (const m of pseudoMoves(st, color)) {
            const copy = {
                board: st.board.map(p => (p ? { t: p.t, c: p.c } : null)),
                castling: Object.assign({}, st.castling),
                ep: st.ep,
                turn: st.turn
            };
            apply(copy, m);
            const k = findKing(copy.board, color);
            if (k === -1 || !attacked(copy.board, k, other(color))) out.push(m);
        }
        return out;
    }

    /* ---------- هوش مصنوعی ---------- */
    const VALUE = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 0 };

    function cloneState(st) {
        return {
            board: st.board.map(p => (p ? { t: p.t, c: p.c } : null)),
            castling: Object.assign({}, st.castling),
            ep: st.ep,
            turn: st.turn
        };
    }

    function evaluate(board) {
        let score = 0;
        for (let i = 0; i < 64; i++) {
            const p = board[i];
            if (!p) continue;

            let v = VALUE[p.t];
            const r = rOf(i), c = cOf(i);
            const center = 3.5 - (Math.abs(r - 3.5) + Math.abs(c - 3.5)) / 2;
            v += center * 4;

            if (p.t === "p") {
                v += p.c === "w" ? (6 - r) * 6 : (r - 1) * 6;
            }
            if (p.t === "n" || p.t === "b") v += center * 2;

            score += p.c === "w" ? v : -v;
        }
        return score;
    }

    function moveOrderScore(st, m) {
        const target = st.board[m.to];
        let s = target ? VALUE[target.t] : 0;
        if (m.promo) s += 800;
        if (m.castle) s += 30;
        return s;
    }

    function search(st, depth, alpha, beta) {
        if (depth === 0) {
            const e = evaluate(st.board);
            return st.turn === "w" ? e : -e;
        }

        const moves = legalMoves(st, st.turn);

        if (!moves.length) {
            const k = findKing(st.board, st.turn);
            if (k !== -1 && attacked(st.board, k, other(st.turn))) {
                return -99000 + (10 - depth);
            }
            return 0;
        }

        moves.sort((a, b) => moveOrderScore(st, b) - moveOrderScore(st, a));

        let best = -Infinity;
        for (const m of moves) {
            const copy = cloneState(st);
            apply(copy, m);
            const v = -search(copy, depth - 1, -beta, -alpha);
            if (v > best) best = v;
            if (best > alpha) alpha = best;
            if (alpha >= beta) break;
        }
        return best;
    }

    function chooseAIMove() {
        const color = "b";
        const moves = legalMoves(state, color);
        if (!moves.length) return null;

        const level = state.level;

        if (level === 1) {
            const captures = moves.filter(m => state.board[m.to] || m.ep);
            if (captures.length && Math.random() < 0.5) return U.pick(captures);
            return U.pick(moves);
        }

        const depth = level === 2 ? 2 : 3;
        const ordered = moves.slice().sort((a, b) => moveOrderScore(state, b) - moveOrderScore(state, a));

        const scored = [];
        let alpha = -Infinity;
        const beta = Infinity;

        for (const m of ordered) {
            const copy = cloneState(state);
            apply(copy, m);
            const v = -search(copy, depth - 1, -beta, -alpha);
            scored.push({ m, v });
            if (v > alpha) alpha = v;
        }

        scored.sort((a, b) => b.v - a.v);

        if (level === 2 && Math.random() < 0.22 && scored.length > 1) {
            return U.pick(scored.slice(0, Math.min(3, scored.length))).m;
        }

        return scored[0].m;
    }

    /* ---------- وضعیت ---------- */
    function freshState() {
        const conf = (window.AppSettings && AppSettings.chess) || { mode: "cpu", level: 2 };
        return {
            board: startBoard(),
            turn: "w",
            mode: conf.mode,
            level: conf.level,
            run: 0,
            thinking: false,
            castling: { wK: true, wQ: true, bK: true, bQ: true },
            ep: -1,
            selected: -1,
            legal: [],
            allLegal: [],
            last: null,
            over: false,
            result: "",
            captured: { w: [], b: [] },
            history: [],
            moves: [],
            startedAt: Date.now()
        };
    }

    function snapshot() {
        return {
            board: state.board.map(p => (p ? { t: p.t, c: p.c } : null)),
            turn: state.turn,
            castling: Object.assign({}, state.castling),
            ep: state.ep,
            last: state.last,
            over: state.over,
            result: state.result,
            captured: { w: state.captured.w.slice(), b: state.captured.b.slice() },
            moves: state.moves.slice()
        };
    }

    function restore(snap) {
        state.board = snap.board;
        state.turn = snap.turn;
        state.castling = snap.castling;
        state.ep = snap.ep;
        state.last = snap.last;
        state.over = snap.over;
        state.result = snap.result;
        state.captured = snap.captured;
        state.moves = snap.moves;
        state.selected = -1;
        state.legal = [];
        state.allLegal = legalMoves(state, state.turn);
    }

    /* ---------- رابط ---------- */
    function buildBoard() {
        if (built) return;
        boardEl.innerHTML = "";
        for (let i = 0; i < 64; i++) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sq " + (((rOf(i) + cOf(i)) % 2 === 0) ? "light" : "dark");
            btn.dataset.sq = String(i);
            btn.addEventListener("click", () => onSquare(i));
            boardEl.appendChild(btn);
            squares.push(btn);
        }
        built = true;
    }

    function isInCheck(color) {
        const k = findKing(state.board, color);
        return k !== -1 && attacked(state.board, k, other(color));
    }

    function onSquare(i) {
        if (!state || state.over || state.thinking) return;
        if (state.mode === "cpu" && state.turn === "b") return;

        if (state.selected !== -1) {
            const target = state.legal.find(m => m.to === i);
            if (target) {
                doMove(target);
                return;
            }
        }

        const p = state.board[i];
        if (p && p.c === state.turn) {
            state.selected = i;
            state.legal = state.allLegal.filter(m => m.from === i);
        } else {
            state.selected = -1;
            state.legal = [];
        }
        render();
    }

    function moveText(m, piece, captured) {
        if (m.castle) return m.castle === "K" ? "0-0" : "0-0-0";
        const sep = captured ? "×" : "→";
        return nameSq(m.from) + sep + nameSq(m.to);
    }

    function doMove(m) {
        const piece = state.board[m.from];
        const capturedPiece = state.board[m.to] || (m.ep ? state.board[m.to + (piece.c === "w" ? 8 : -8)] : null);

        state.history.push(snapshot());

        state.moves.push({
            color: state.turn,
            text: moveText(m, piece, !!capturedPiece)
        });

        if (capturedPiece) state.captured[state.turn].push(capturedPiece.t);

        apply(state, m);
        state.last = { from: m.from, to: m.to };
        state.selected = -1;
        state.legal = [];

        state.allLegal = legalMoves(state, state.turn);

        if (state.allLegal.length === 0) {
            state.over = true;
            if (isInCheck(state.turn)) {
                state.result = "کیش و مات! برنده: " + (state.turn === "w" ? "سیاه" : "سفید");
            } else {
                state.result = "پات! بازی مساوی شد";
            }
            if (window.FX && isInCheck(state.turn)) FX.celebrate();
            if (window.AppStats) {
                const outcome = !isInCheck(state.turn) ? "draw" : (state.turn === "b" ? "win" : "loss");
                window.AppStats.record("chess", outcome, {
                    mode: state.mode,
                    level: state.level,
                    duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                    detail: state.result
                });
            }
        }

        render();
        scheduleAI();
    }

    function isCpuTurn() {
        return state && state.mode === "cpu" && state.turn === "b";
    }

    function scheduleAI() {
        if (!state || state.over || state.mode !== "cpu" || state.turn !== "b" || state.thinking) return;

        state.thinking = true;
        const run = state.run;
        undoBtn.disabled = true;
        render();

        setTimeout(() => {
            if (!state || state.run !== run) return;
            if (state.over || state.turn !== "b") {
                state.thinking = false;
                render();
                return;
            }

            let mv = null;
            try {
                mv = chooseAIMove();
            } catch (err) {
                console.error(err);
            }

            state.thinking = false;

            if (!mv) {
                render();
                return;
            }

            doMove(mv);
        }, 320);
    }

    function statusText() {
        if (state.over) return state.result;
        if (state.thinking) return "کامپیوتر در حال فکر کردن...";
        if (state.selected !== -1) {
            const p = state.board[state.selected];
            const n = state.legal.length;
            return "«" + PIECE_NAME[p.t] + "» انتخاب شد — " + U.fa(n) + " حرکت ممکن";
        }
        if (isInCheck(state.turn)) return "کیش! باید شاه را نجات بدهی";
        if (state.mode === "cpu") {
            return state.turn === "w" ? "نوبت شما (سفید)" : "نوبت کامپیوتر (سیاه)";
        }
        return state.turn === "w" ? "نوبت سفید" : "نوبت سیاه";
    }

    function render() {
        buildBoard();

        const checkColor = state.over ? null : state.turn;
        const kingSq = checkColor && isInCheck(checkColor) ? findKing(state.board, checkColor) : -1;

        for (let i = 0; i < 64; i++) {
            const el = squares[i];
            const p = state.board[i];

            el.className = "sq " + (((rOf(i) + cOf(i)) % 2 === 0) ? "light" : "dark");
            if (i === state.selected) el.classList.add("selected");
            if (state.last && (i === state.last.from || i === state.last.to)) el.classList.add("last");
            if (kingSq === i) el.classList.add("check");

            if (state.selected !== -1) {
                const mv = state.legal.find(m => m.to === i);
                if (mv) {
                    const capture = !!state.board[i] || !!mv.ep;
                    el.classList.add(capture ? "capture" : "move");
                }
            }

            el.innerHTML = p
                ? '<span class="pc ' + p.c + '">' + GLYPH[p.t] + "</span>"
                : "";
        }

        turnEl.textContent = state.over
            ? "بازی تمام شد"
            : (state.turn === "w" ? "نوبت سفید" : "نوبت سیاه");

        if (state.mode === "cpu" && !state.over) {
            turnEl.textContent = state.turn === "w" ? "نوبت شما" : "نوبت کامپیوتر";
        }

        statusEl.textContent = statusText();

        const parts = [];
        if (state.captured.w.length) {
            parts.push('<span class="pc b" style="font-size:1.1rem">' +
                state.captured.w.map(t => GLYPH[t]).join("") + "</span>");
        }
        if (state.captured.b.length) {
            parts.push('<span class="pc w" style="font-size:1.1rem">' +
                state.captured.b.map(t => GLYPH[t]).join("") + "</span>");
        }
        capturedEl.innerHTML = parts.length ? parts.join(" ") : "—";

        movesEl.innerHTML = "";
        const recent = state.moves.slice(-24);
        recent.forEach((mv, index) => {
            const n = state.moves.length - recent.length + index + 1;
            const row = document.createElement("div");
            row.textContent = U.fa(n) + ". " + (mv.color === "w" ? "♔" : "♚") + " " + mv.text;
            movesEl.appendChild(row);
        });
        movesEl.scrollTop = movesEl.scrollHeight;

        undoBtn.disabled = state.history.length === 0 || state.thinking;
    }

    function newGame() {
        const oldRun = state ? state.run : 0;
        state = freshState();
        state.run = oldRun + 1;
        state.allLegal = legalMoves(state, "w");
        render();
        scheduleAI();
    }

    newBtn.addEventListener("click", newGame);

    undoBtn.addEventListener("click", () => {
        if (!state || state.thinking || !state.history.length) return;
        let snap = state.history.pop();
        /* در حالت کامپیوتر، با یک بازگشت هم حرکت کامپیوتر و هم حرکت بازیکن برگردانده می‌شود */
        if (state.mode === "cpu" && snap.turn === "b" && state.history.length) {
            snap = state.history.pop();
        }
        restore(snap);
        render();
        scheduleAI();
    });

    function cleanSnapshot(snap) {
        if (!snap || typeof snap !== "object" || !Array.isArray(snap.board) || snap.board.length !== 64) return null;
        return {
            board: snap.board.map(p => (p && GLYPH[p.t] && (p.c === "w" || p.c === "b") ? { t: p.t, c: p.c } : null)),
            turn: snap.turn === "b" ? "b" : "w",
            castling: {
                wK: !!(snap.castling && snap.castling.wK),
                wQ: !!(snap.castling && snap.castling.wQ),
                bK: !!(snap.castling && snap.castling.bK),
                bQ: !!(snap.castling && snap.castling.bQ)
            },
            ep: Number.isInteger(snap.ep) && snap.ep >= 0 && snap.ep < 64 ? snap.ep : -1,
            last: snap.last && Number.isInteger(snap.last.from) && Number.isInteger(snap.last.to)
                ? { from: snap.last.from, to: snap.last.to }
                : null,
            over: !!snap.over,
            result: typeof snap.result === "string" ? snap.result : "",
            captured: {
                w: Array.isArray(snap.captured && snap.captured.w) ? snap.captured.w.filter(t => GLYPH[t]) : [],
                b: Array.isArray(snap.captured && snap.captured.b) ? snap.captured.b.filter(t => GLYPH[t]) : []
            },
            moves: Array.isArray(snap.moves)
                ? snap.moves.filter(m => m && typeof m.text === "string").map(m => ({ color: m.color === "b" ? "b" : "w", text: m.text }))
                : []
        };
    }

    window.Games.chess = {
        start() {
            newGame();
        },
        stop() {
            if (state) {
                state.run++;
                state.thinking = false;
            }
        },
        save() {
            if (!state || state.over) return null;
            const turn = state.mode === "cpu"
                ? (state.turn === "w" ? "نوبت شما" : "نوبت کامپیوتر")
                : (state.turn === "w" ? "نوبت سفید" : "نوبت سیاه");
            return {
                data: { snap: snapshot(), history: state.history, startedAt: state.startedAt },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: U.fa(state.moves.length) + " حرکت · " + turn
                }
            };
        },
        resume(data, meta) {
            if (!state) state = freshState();
            const d = data && typeof data === "object" ? data : {};
            const snap = cleanSnapshot(d.snap);
            if (!snap) throw new Error("ذخیرهٔ شطرنج معتبر نیست");
            state.run++;
            state.thinking = false;
            meta = meta || {};
            state.mode = meta.mode === "duo" ? "duo" : "cpu";
            state.level = Number.isInteger(meta.level) && meta.level >= 1 && meta.level <= 3 ? meta.level : state.level;
            state.board = snap.board;
            state.turn = snap.turn;
            state.castling = snap.castling;
            state.ep = snap.ep;
            state.last = snap.last;
            state.over = snap.over;
            state.result = snap.result;
            state.captured = snap.captured;
            state.moves = snap.moves;
            state.history = Array.isArray(d.history)
                ? d.history.map(cleanSnapshot).filter(Boolean).slice(-60)
                : [];
            state.selected = -1;
            state.legal = [];
            state.allLegal = state.over ? [] : legalMoves(state, state.turn);
            state.startedAt = Number.isFinite(d.startedAt) ? d.startedAt : Date.now();
            render();
            if (!state.over && state.mode === "cpu" && state.turn === "b") scheduleAI();
        }
    };
})();
