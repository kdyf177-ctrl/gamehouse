/* ======================= سودوکو ======================= */
(function () {
    "use strict";

    const DIFF = { 1: "آسان", 2: "متوسط", 3: "سخت" };
    const TARGET_GIVENS = { 1: 42, 2: 34, 3: 28 };
    const BEST_KEY = "arena.sudoku.best";

    const boardEl = document.getElementById("sudokuBoard");
    const padEl = document.getElementById("sudokuPad");
    const timeEl = document.getElementById("sudokuTime");
    const mistakesEl = document.getElementById("sudokuMistakes");
    const bestEl = document.getElementById("sudokuBest");
    const turnEl = document.getElementById("sudokuTurn");
    const statusEl = document.getElementById("sudokuStatus");
    const hintBtn = document.getElementById("sudokuHint");
    const checkBtn = document.getElementById("sudokuCheck");
    const solveBtn = document.getElementById("sudokuSolve");
    const newBtn = document.getElementById("sudokuNew");
    const logEl = document.getElementById("sudokuLog");

    let state = null;
    let timerId = 0;
    let cells = [];

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 16) logEl.removeChild(logEl.lastChild);
    }

    function fmtClock(sec) {
        sec = Math.max(0, Math.floor(Number(sec) || 0));
        const m = Math.floor(sec / 60);
        const s = sec % 60;
        return U.fa(String(m).padStart(2, "0")) + ":" + U.fa(String(s).padStart(2, "0"));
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

    /* ---------- تولید و حل ---------- */
    function popcount(x) {
        let c = 0;
        while (x) {
            x &= x - 1;
            c++;
        }
        return c;
    }

    function shuffle(arr) {
        for (let i = arr.length - 1; i > 0; i--) {
            const j = U.rnd(i + 1);
            const t = arr[i];
            arr[i] = arr[j];
            arr[j] = t;
        }
        return arr;
    }

    function boxOf(i) {
        return Math.floor(Math.floor(i / 9) / 3) * 3 + Math.floor((i % 9) / 3);
    }

    function generateSolved() {
        const b = new Array(81).fill(0);
        const rows = new Array(9).fill(0);
        const cols = new Array(9).fill(0);
        const boxes = new Array(9).fill(0);

        function place(idx, val) {
            b[idx] = val;
            const bit = 1 << (val - 1);
            rows[Math.floor(idx / 9)] |= bit;
            cols[idx % 9] |= bit;
            boxes[boxOf(idx)] |= bit;
        }
        function remove(idx, val) {
            b[idx] = 0;
            const bit = 1 << (val - 1);
            rows[Math.floor(idx / 9)] &= ~bit;
            cols[idx % 9] &= ~bit;
            boxes[boxOf(idx)] &= ~bit;
        }

        function fill() {
            let best = -1;
            let bestMask = 0;
            let bestCount = 10;
            for (let i = 0; i < 81; i++) {
                if (b[i] !== 0) continue;
                const r = Math.floor(i / 9);
                const c = i % 9;
                const bx = boxOf(i);
                const mask = ~(rows[r] | cols[c] | boxes[bx]) & 0x1FF;
                const cnt = popcount(mask);
                if (cnt === 0) return false;
                if (cnt < bestCount) {
                    bestCount = cnt;
                    best = i;
                    bestMask = mask;
                    if (cnt === 1) break;
                }
            }
            if (best === -1) return true;
            const vals = [];
            for (let v = 1; v <= 9; v++) if (bestMask & (1 << (v - 1))) vals.push(v);
            shuffle(vals);
            for (let k = 0; k < vals.length; k++) {
                place(best, vals[k]);
                if (fill()) return true;
                remove(best, vals[k]);
            }
            return false;
        }

        fill();
        return b;
    }

    function countSolutions(board, limit) {
        const b = board.slice();
        const rows = new Array(9).fill(0);
        const cols = new Array(9).fill(0);
        const boxes = new Array(9).fill(0);
        for (let i = 0; i < 81; i++) {
            const v = b[i];
            if (!v) continue;
            const bit = 1 << (v - 1);
            const r = Math.floor(i / 9);
            const c = i % 9;
            const bx = boxOf(i);
            if ((rows[r] & bit) || (cols[c] & bit) || (boxes[bx] & bit)) return 0;
            rows[r] |= bit;
            cols[c] |= bit;
            boxes[bx] |= bit;
        }
        let found = 0;

        function bt() {
            if (found >= limit) return;
            let best = -1;
            let bestMask = 0;
            let bestCount = 10;
            for (let i = 0; i < 81; i++) {
                if (b[i] !== 0) continue;
                const r = Math.floor(i / 9);
                const c = i % 9;
                const bx = boxOf(i);
                const mask = ~(rows[r] | cols[c] | boxes[bx]) & 0x1FF;
                const cnt = popcount(mask);
                if (cnt === 0) return;
                if (cnt < bestCount) {
                    bestCount = cnt;
                    best = i;
                    bestMask = mask;
                    if (cnt === 1) break;
                }
            }
            if (best === -1) {
                found++;
                return;
            }
            const r = Math.floor(best / 9);
            const c = best % 9;
            const bx = boxOf(best);
            let m = bestMask;
            while (m) {
                const bit = m & -m;
                m -= bit;
                b[best] = Math.round(Math.log2(bit)) + 1;
                rows[r] |= bit;
                cols[c] |= bit;
                boxes[bx] |= bit;
                bt();
                rows[r] &= ~bit;
                cols[c] &= ~bit;
                boxes[bx] &= ~bit;
                b[best] = 0;
                if (found >= limit) return;
            }
        }

        bt();
        return found;
    }

    function makePuzzle(level) {
        const solution = generateSolved();
        const puzzle = solution.slice();
        const target = TARGET_GIVENS[level] || 34;
        const order = shuffle(Array.from({ length: 81 }, (_, i) => i));
        let givens = 81;
        for (let k = 0; k < order.length && givens > target; k++) {
            const idx = order[k];
            if (puzzle[idx] === 0) continue;
            const backup = puzzle[idx];
            puzzle[idx] = 0;
            if (countSolutions(puzzle, 2) !== 1) {
                puzzle[idx] = backup;
            } else {
                givens--;
            }
        }
        return { puzzle: puzzle, solution: solution };
    }

    /* ---------- نمایش ---------- */
    function buildBoard() {
        boardEl.innerHTML = "";
        cells = [];
        for (let i = 0; i < 81; i++) {
            const r = Math.floor(i / 9);
            const c = i % 9;
            const cell = document.createElement("button");
            cell.type = "button";
            cell.className = "sudoku-cell" + (c % 3 === 2 && c !== 8 ? " box-right" : "") + (r % 3 === 2 && r !== 8 ? " box-bottom" : "");
            cell.dataset.index = String(i);
            cell.setAttribute("role", "gridcell");
            cell.setAttribute("aria-label", "سطر " + U.fa(r + 1) + " ستون " + U.fa(c + 1));
            boardEl.appendChild(cell);
            cells.push(cell);
        }
    }

    function conflictsOf(board) {
        const bad = new Set();
        const checkGroup = list => {
            const seen = {};
            list.forEach(i => {
                const v = board[i];
                if (!v) return;
                if (seen[v] !== undefined) {
                    bad.add(i);
                    bad.add(seen[v]);
                } else {
                    seen[v] = i;
                }
            });
        };
        for (let r = 0; r < 9; r++) {
            const row = [];
            for (let c = 0; c < 9; c++) row.push(r * 9 + c);
            checkGroup(row);
        }
        for (let c = 0; c < 9; c++) {
            const col = [];
            for (let r = 0; r < 9; r++) col.push(r * 9 + c);
            checkGroup(col);
        }
        for (let br = 0; br < 3; br++) {
            for (let bc = 0; bc < 3; bc++) {
                const box = [];
                for (let r = 0; r < 3; r++) {
                    for (let c = 0; c < 3; c++) box.push((br * 3 + r) * 9 + bc * 3 + c);
                }
                checkGroup(box);
            }
        }
        return bad;
    }

    function isLocked(idx) {
        return state.puzzle[idx] !== 0 || state.hints.has(idx);
    }

    function render() {
        if (!state) return;
        const sel = state.selected;
        const selVal = sel >= 0 ? state.board[sel] : 0;
        const selRow = sel >= 0 ? Math.floor(sel / 9) : -1;
        const selCol = sel >= 0 ? sel % 9 : -1;
        const selBox = sel >= 0 ? boxOf(sel) : -1;
        const bad = conflictsOf(state.board);

        for (let i = 0; i < 81; i++) {
            const cell = cells[i];
            const v = state.board[i];
            const locked = isLocked(i);
            const row = Math.floor(i / 9);
            const col = i % 9;
            const cls = ["sudoku-cell"];
            if (col % 3 === 2 && col !== 8) cls.push("box-right");
            if (row % 3 === 2 && row !== 8) cls.push("box-bottom");
            if (state.puzzle[i] !== 0) cls.push("given");
            else if (state.hints.has(i)) cls.push("hint");
            else if (v) cls.push("user");
            if (!locked && v && v !== state.solution[i]) cls.push("wrong");
            else if (bad.has(i) && !locked) cls.push("wrong");
            else if (bad.has(i) && state.puzzle[i] === 0 && !state.hints.has(i)) cls.push("wrong");
            if (sel >= 0) {
                if (i === sel) cls.push("selected");
                else if (row === selRow || col === selCol || boxOf(i) === selBox) cls.push("peer");
                if (selVal && v === selVal && i !== sel) cls.push("same");
            }
            cell.className = cls.join(" ");
            cell.textContent = v ? U.fa(v) : "";
            cell.disabled = false;
            cell.setAttribute("aria-selected", i === sel ? "true" : "false");
            let label = "سطر " + U.fa(row + 1) + " ستون " + U.fa(col + 1);
            if (v) label += "، عدد " + U.fa(v) + (locked ? " (ثابت)" : "");
            else label += "، خالی";
            cell.setAttribute("aria-label", label);
        }

        if (mistakesEl) mistakesEl.textContent = U.fa(state.mistakes);
        if (timeEl) timeEl.textContent = fmtClock(state.elapsed);
        if (bestEl) {
            const best = currentBest(state.level);
            bestEl.textContent = best ? fmtClock(best) : "—";
        }
        turnEl.textContent = "سودوکو — " + (DIFF[state.level] || "متوسط");
    }

    /* ---------- منطق بازی ---------- */
    function selectCell(idx) {
        if (!state || state.over) return;
        state.selected = idx;
        render();
        const v = state.board[idx];
        if (state.puzzle[idx] !== 0) statusEl.textContent = "این خانه از اول پر شده و قابل تغییر نیست.";
        else if (state.hints.has(idx)) statusEl.textContent = "این خانه با راهنما پر شده است.";
        else if (v) statusEl.textContent = "عدد " + U.fa(v) + " را می‌توانی پاک یا عوض کنی.";
        else statusEl.textContent = "عدد مناسب را از پایین یا صفحه‌کلید انتخاب کن.";
    }

    function checkWin() {
        for (let i = 0; i < 81; i++) {
            if (state.board[i] !== state.solution[i]) return false;
        }
        return true;
    }

    function finishWin() {
        if (state.over) return;
        state.over = true;
        state.elapsed = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
        stopTimer();
        render();
        if (window.FX) FX.celebrate();
        statusEl.textContent = "🎉 سودوکو حل شد!";
        log("🎉 جدول در " + fmtClock(state.elapsed) + " حل شد.");

        const prevBest = currentBest(state.level);
        let newRecord = false;
        if (!prevBest || state.elapsed < prevBest) {
            const all = readBestAll();
            all[state.level] = state.elapsed;
            saveBestAll(all);
            newRecord = true;
        }
        const best = currentBest(state.level);
        if (bestEl) bestEl.textContent = best ? fmtClock(best) : "—";

        if (window.AppStats) {
            window.AppStats.record("sudoku", "win", {
                level: state.level,
                duration: state.elapsed,
                time: state.elapsed,
                score: state.elapsed,
                scoreMode: "min",
                scoreLabel: "بهترین زمان: " + fmtClock(state.elapsed),
                detail: "زمان " + fmtClock(state.elapsed) + (newRecord ? " — رکورد جدید!" : "")
            });
        }
        if (window.Result) {
            window.Result.show({
                icon: "🏆",
                title: "سودوکو حل شد!",
                text: "جدول " + (DIFF[state.level] || "") + " را در " + fmtClock(state.elapsed) + " حل کردی" +
                    (state.mistakes ? " با " + U.fa(state.mistakes) + " اشتباه." : " بدون اشتباه!"),
                stats: [
                    { label: "زمان", value: fmtClock(state.elapsed) },
                    { label: "اشتباه‌ها", value: U.fa(state.mistakes) },
                    { label: "راهنماها", value: U.fa(state.hints.size) }
                ],
                actions: [
                    { label: "جدول جدید", onClick: newGame },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => { if (window.App) window.App.show("home"); } }
                ]
            });
        }
    }

    function enterNumber(num) {
        if (!state || state.over) return;
        const idx = state.selected;
        if (idx < 0) {
            statusEl.textContent = "اول یک خانه را انتخاب کن.";
            return;
        }
        if (state.puzzle[idx] !== 0 || state.hints.has(idx)) {
            statusEl.textContent = "این خانه قابل تغییر نیست.";
            return;
        }
        if (num === 0) {
            if (state.board[idx] === 0) return;
            state.board[idx] = 0;
            render();
            statusEl.textContent = "خانه پاک شد.";
            return;
        }
        if (state.board[idx] === num) return;
        state.board[idx] = num;
        if (num !== state.solution[idx]) {
            state.mistakes++;
            statusEl.textContent = "❌ عدد " + U.fa(num) + " در این خانه درست نیست.";
            log("عدد " + U.fa(num) + " در سطر " + U.fa(Math.floor(idx / 9) + 1) + " ستون " + U.fa((idx % 9) + 1) + " اشتباه بود.");
            if (window.FX && FX.vibrate) FX.vibrate(30);
        } else {
            statusEl.textContent = "✅ درست است.";
            if (window.FX && FX.sound) FX.sound("click");
        }
        render();
        if (checkWin()) finishWin();
    }

    function useHint() {
        if (!state || state.over) return;
        let idx = state.selected;
        if (idx < 0 || state.board[idx] !== 0 || isLocked(idx)) {
            const empties = [];
            for (let i = 0; i < 81; i++) {
                if (state.board[i] === 0 && !isLocked(i)) empties.push(i);
            }
            if (!empties.length) {
                statusEl.textContent = "خانهٔ خالی برای راهنما وجود ندارد.";
                return;
            }
            idx = U.pick(empties);
        }
        state.hints.add(idx);
        state.board[idx] = state.solution[idx];
        state.selected = idx;
        log("💡 راهنما: عدد " + U.fa(state.solution[idx]) + " در سطر " + U.fa(Math.floor(idx / 9) + 1) + " ستون " + U.fa((idx % 9) + 1) + ".");
        statusEl.textContent = "💡 راهنما در خانهٔ انتخاب‌شده گذاشته شد.";
        render();
        if (checkWin()) finishWin();
    }

    function validate() {
        if (!state || state.over) return;
        const bad = conflictsOf(state.board);
        let wrong = 0;
        let empty = 0;
        for (let i = 0; i < 81; i++) {
            if (state.board[i] === 0) empty++;
            else if (!isLocked(i) && state.board[i] !== state.solution[i]) wrong++;
        }
        render();
        if (!empty && !wrong && !bad.size) {
            finishWin();
        } else if (wrong || bad.size) {
            statusEl.textContent = "❌ " + U.fa(Math.max(wrong, bad.size)) + " خانه مشکل دارد؛ خانه‌های قرمز را بررسی کن.";
        } else {
            statusEl.textContent = "تا اینجا درست است؛ " + U.fa(empty) + " خانه خالی مانده.";
        }
    }

    function revealSolution() {
        if (!state || state.over) return;
        for (let i = 0; i < 81; i++) state.board[i] = state.solution[i];
        state.over = true;
        state.elapsed = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
        stopTimer();
        render();
        statusEl.textContent = "جواب کامل نمایش داده شد.";
        log("جواب کامل نمایش داده شد.");
        if (window.AppStats) {
            window.AppStats.record("sudoku", "loss", {
                level: state.level,
                duration: state.elapsed,
                detail: "نمایش جواب"
            });
        }
        if (window.Result) {
            window.Result.show({
                icon: "🔎",
                title: "جواب نمایش داده شد",
                text: "این دور به‌عنوان حل‌نشده ثبت شد. می‌توانی دوباره تلاش کنی!",
                actions: [
                    { label: "جدول جدید", onClick: newGame },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => { if (window.App) window.App.show("home"); } }
                ]
            });
        }
    }

    /* ---------- زمان‌سنج ---------- */
    function stopTimer() {
        if (timerId) {
            clearInterval(timerId);
            timerId = 0;
        }
    }

    function startTimer() {
        stopTimer();
        const run = state.run;
        timerId = setInterval(() => {
            if (!state || state.run !== run || state.over) return;
            state.elapsed = Math.max(0, Math.floor((Date.now() - state.startedAt) / 1000));
            if (timeEl) timeEl.textContent = fmtClock(state.elapsed);
        }, 500);
    }

    /* ---------- شروع ---------- */
    function newGame() {
        if (window.Result) window.Result.hide();
        stopTimer();
        const conf = (window.AppSettings && AppSettings.sudoku) || { level: 2 };
        const level = [1, 2, 3].indexOf(Number(conf.level)) !== -1 ? Number(conf.level) : 2;
        const prevRun = state ? state.run : 0;
        statusEl.textContent = "در حال ساخت جدول...";
        render();

        const made = makePuzzle(level);
        state = {
            level: level,
            puzzle: made.puzzle,
            solution: made.solution,
            board: made.puzzle.slice(),
            selected: 40,
            mistakes: 0,
            hints: new Set(),
            elapsed: 0,
            startedAt: Date.now(),
            over: false,
            run: prevRun + 1
        };
        if (!cells.length) buildBoard();
        logEl.innerHTML = "";
        log("جدول " + (DIFF[level] || "") + " ساخته شد. خانه‌ای را انتخاب کن و شروع کن.");
        statusEl.textContent = "یک خانه را انتخاب کن و عدد بگذار.";
        render();
        startTimer();
    }

    /* ---------- ورودی ---------- */
    boardEl.addEventListener("click", e => {
        const cell = e.target.closest(".sudoku-cell");
        if (!cell) return;
        selectCell(Number(cell.dataset.index));
    });

    padEl.addEventListener("click", e => {
        const btn = e.target.closest("button[data-num]");
        if (!btn) return;
        enterNumber(Number(btn.dataset.num));
    });

    document.addEventListener("keydown", e => {
        const sec = document.getElementById("game-sudoku");
        if (!sec || !sec.classList.contains("active")) return;
        const modalOpen = ["setupModal", "settingsModal", "resultOverlay", "tutorialModal"].some(id => {
            const m = document.getElementById(id);
            return m && !m.classList.contains("hidden");
        });
        if (modalOpen) return;
        if (!state || state.over) return;
        const mapFa = "۰۱۲۳۴۵۶۷۸۹";
        const mapAr = "٠١٢٣٤٥٦٧٨٩";
        let num = -1;
        if (e.key >= "1" && e.key <= "9") num = Number(e.key);
        else if (mapFa.indexOf(e.key) !== -1) num = mapFa.indexOf(e.key);
        else if (mapAr.indexOf(e.key) !== -1) num = mapAr.indexOf(e.key);
        else if (e.key === "0" || e.key === "Backspace" || e.key === "Delete") num = 0;

        if (num >= 0) {
            e.preventDefault();
            enterNumber(num);
            return;
        }
        const idx = state.selected;
        if (e.key === "ArrowUp") {
            e.preventDefault();
            selectCell(((Math.floor(idx / 9) + 8) % 9) * 9 + (idx % 9));
        } else if (e.key === "ArrowDown") {
            e.preventDefault();
            selectCell(((Math.floor(idx / 9) + 1) % 9) * 9 + (idx % 9));
        } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            selectCell(Math.floor(idx / 9) * 9 + ((idx % 9) + 8) % 9);
        } else if (e.key === "ArrowRight") {
            e.preventDefault();
            selectCell(Math.floor(idx / 9) * 9 + ((idx % 9) + 1) % 9);
        }
    });

    hintBtn.addEventListener("click", useHint);
    checkBtn.addEventListener("click", validate);
    solveBtn.addEventListener("click", revealSolution);
    newBtn.addEventListener("click", newGame);

    window.Games.sudoku = {
        start() {
            if (!cells.length) buildBoard();
            newGame();
        },
        stop() {
            stopTimer();
            if (state) state.run++;
            if (window.Result) window.Result.hide();
        },
        save() {
            if (!state || state.over) return null;
            return {
                data: {
                    level: state.level,
                    puzzle: state.puzzle.slice(),
                    solution: state.solution.slice(),
                    board: state.board.slice(),
                    selected: state.selected,
                    mistakes: state.mistakes,
                    hints: Array.from(state.hints),
                    elapsed: state.elapsed,
                    startedAt: state.startedAt
                },
                meta: {
                    level: state.level,
                    summary: (DIFF[state.level] || "") + " · " + fmtClock(state.elapsed) + " · " + U.fa(state.mistakes) + " اشتباه"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            const digits = arr => Array.isArray(arr) && arr.length === 81 &&
                arr.every(v => Number.isInteger(v) && v >= 0 && v <= 9);
            if (!d || !digits(d.puzzle) || !digits(d.solution) || !digits(d.board)) {
                throw new Error("ذخیرهٔ سودوکو معتبر نیست");
            }
            const puzzle = d.puzzle.slice();
            const solution = d.solution.slice();
            const board = d.board.slice();
            for (let i = 0; i < 81; i++) {
                if (solution[i] === 0) throw new Error("ذخیرهٔ سودوکو معتبر نیست");
                if (puzzle[i] !== 0) {
                    if (puzzle[i] !== solution[i] || board[i] !== puzzle[i]) {
                        throw new Error("ذخیرهٔ سودوکو معتبر نیست");
                    }
                }
            }
            meta = meta || {};
            const level = [1, 2, 3].indexOf(Number(d.level)) !== -1 ? Number(d.level)
                : ([1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2);
            const hints = new Set(
                (Array.isArray(d.hints) ? d.hints : []).filter(i =>
                    Number.isInteger(i) && i >= 0 && i < 81 && puzzle[i] === 0 && board[i] === solution[i])
            );

            stopTimer();
            if (window.Result) window.Result.hide();
            const prevRun = state ? state.run : 0;
            const elapsed = Math.max(0, Math.floor(Number(d.elapsed) || 0));
            const startedAt = Number.isFinite(d.startedAt) && d.startedAt > 0
                ? d.startedAt
                : Date.now() - elapsed * 1000;
            state = {
                level: level,
                puzzle: puzzle,
                solution: solution,
                board: board,
                selected: Number.isInteger(d.selected) && d.selected >= 0 && d.selected < 81 ? d.selected : 40,
                mistakes: Math.max(0, Math.floor(Number(d.mistakes) || 0)),
                hints: hints,
                elapsed: elapsed,
                startedAt: startedAt,
                over: false,
                run: prevRun + 1
            };
            if (!cells.length) buildBoard();
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — جدول " + (DIFF[level] || "") + ".");
            statusEl.textContent = "ادامهٔ جدول ذخیره‌شده — خانه‌ای را انتخاب کن.";
            render();
            startTimer();
        }
    };
})();
