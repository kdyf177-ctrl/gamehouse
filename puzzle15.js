/* ======================= پازل ۱۵ ======================= */
(function () {
    "use strict";

    const LEVEL_SIZE = { 1: 3, 2: 4, 3: 5 };

    const boardEl = document.getElementById("puzzle15Board");
    const slotsEl = document.getElementById("puzzle15Slots");
    const tilesEl = document.getElementById("puzzle15Tiles");
    const turnEl = document.getElementById("puzzle15Turn");
    const statusEl = document.getElementById("puzzle15Status");
    const timeEl = document.getElementById("puzzle15Time");
    const movesEl = document.getElementById("puzzle15Moves");
    const bestTimeEl = document.getElementById("puzzle15BestTime");
    const bestMovesEl = document.getElementById("puzzle15BestMoves");
    const logEl = document.getElementById("puzzle15Log");
    const newBtn = document.getElementById("puzzle15New");

    let game = null;
    let seq = 0;
    let swipe = null;

    /* ---------- ابزار ---------- */
    function readNum(key) {
        try {
            const v = parseInt(localStorage.getItem(key), 10);
            return Number.isFinite(v) && v > 0 ? v : 0;
        } catch (err) {
            return 0;
        }
    }

    function writeNum(key, value) {
        try { localStorage.setItem(key, String(value)); } catch (err) { /* noop */ }
    }

    function bestTimeKey(n) { return "puzzle15.best.time." + n; }
    function bestMovesKey(n) { return "puzzle15.best.moves." + n; }

    function isActive() {
        return !!(window.App && App.current === "puzzle15");
    }

    function modalOpen() {
        const m = document.getElementById("setupModal");
        return !!m && !m.classList.contains("hidden");
    }

    function addLog(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 10) logEl.removeChild(logEl.lastChild);
    }

    function formatTime(sec) {
        const total = Math.max(0, Math.floor(sec));
        const m = Math.floor(total / 60);
        const s = total % 60;
        return U.fa(String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0"));
    }

    /* ---------- منطق پازل ---------- */
    function neighbors(idx, n) {
        const r = Math.floor(idx / n);
        const c = idx % n;
        const out = [];
        if (r > 0) out.push(idx - n);
        if (r < n - 1) out.push(idx + n);
        if (c > 0) out.push(idx - 1);
        if (c < n - 1) out.push(idx + 1);
        return out;
    }

    function isSolved(board) {
        for (let i = 0; i < board.length - 1; i++) {
            if (board[i] !== i + 1) return false;
        }
        return board[board.length - 1] === 0;
    }

    function shuffleBoard(n) {
        const total = n * n;
        const board = Array.from({ length: total }, (v, i) => (i === total - 1 ? 0 : i + 1));
        let blank = total - 1;
        let prev = -1;
        const steps = n === 3 ? 45 : n === 4 ? 160 : 240;
        for (let s = 0; s < steps; s++) {
            const nbrs = neighbors(blank, n);
            const choices = nbrs.filter(x => x !== prev);
            const pick = U.pick(choices.length ? choices : nbrs);
            board[blank] = board[pick];
            board[pick] = 0;
            prev = blank;
            blank = pick;
        }
        if (isSolved(board)) return shuffleBoard(n);
        return board;
    }

    function elapsedSeconds() {
        if (!game || !game.started) return 0;
        if (game.over) return game.elapsed;
        return Math.floor((Date.now() - game.startAt) / 1000);
    }

    function stopTimer() {
        if (game && game.timerId) {
            clearInterval(game.timerId);
            game.timerId = 0;
        }
    }

    function startTimer() {
        if (!game) return;
        game.started = true;
        if (!game.startAt) game.startAt = Date.now();
        stopTimer();
        const run = game.run;
        game.timerId = setInterval(() => {
            if (!game || game.run !== run || game.over || !game.started) return;
            timeEl.textContent = formatTime(elapsedSeconds());
        }, 250);
    }

    function layout(animate) {
        if (!game) return;
        const n = game.n;
        const width = tilesEl.clientWidth;
        if (!width) return;
        const gap = n === 3 ? 10 : n === 4 ? 9 : 7;
        const tile = (width - gap * (n - 1)) / n;

        boardEl.style.setProperty("--p15-gap", gap + "px");

        if (!animate) tilesEl.classList.add("no-anim");
        for (let val = 1; val < n * n; val++) {
            const el = game.tiles[val];
            if (!el) continue;
            const idx = game.board.indexOf(val);
            const r = Math.floor(idx / n);
            const c = idx % n;
            el.style.width = tile + "px";
            el.style.height = tile + "px";
            el.style.fontSize = Math.round(tile * 0.36) + "px";
            el.style.transform = "translate(" + (c * (tile + gap)) + "px," + (r * (tile + gap)) + "px)";
        }
        if (!animate) {
            void tilesEl.offsetWidth;
            tilesEl.classList.remove("no-anim");
        }
    }

    function render() {
        if (!game) return;
        timeEl.textContent = formatTime(elapsedSeconds());
        movesEl.textContent = U.fa(game.moves);

        const n = game.n;
        const puzzleNo = n === 3 ? "۸" : n === 4 ? "۱۵" : "۲۴";
        turnEl.textContent = game.over
            ? "🎉 پازل حل شد!"
            : "پازل " + puzzleNo + " — " + U.fa(n) + "×" + U.fa(n);

        if (game.over) {
            statusEl.textContent = "همهٔ خانه‌ها سر جایشان نشستند!";
        } else if (!game.started) {
            statusEl.textContent = "یک خانهٔ کنار جای خالی را انتخاب کن";
        } else {
            statusEl.textContent = "خانه‌های کنار جای خالی را جابه‌جا کن";
        }

        const bt = readNum(bestTimeKey(n));
        const bm = readNum(bestMovesKey(n));
        bestTimeEl.textContent = bt ? formatTime(bt) : "—";
        bestMovesEl.textContent = bm ? U.fa(bm) : "—";
    }

    function finishGame() {
        const sec = Math.max(1, Math.floor((Date.now() - game.startAt) / 1000));
        game.elapsed = sec;
        game.over = true;
        stopTimer();

        const n = game.n;
        const tKey = bestTimeKey(n);
        const mKey = bestMovesKey(n);
        const oldTime = readNum(tKey);
        const oldMoves = readNum(mKey);
        const newTime = !oldTime || sec < oldTime;
        const newMoves = !oldMoves || game.moves < oldMoves;
        if (newTime) writeNum(tKey, sec);
        if (newMoves) writeNum(mKey, game.moves);

        boardEl.classList.add("solved");
        addLog("🎉 پازل در " + formatTime(sec) + " و " + U.fa(game.moves) + " حرکت حل شد!");
        if (newTime) addLog("⏱ رکورد جدید زمان برای پازل " + U.fa(n) + "×" + U.fa(n) + "!");
        if (newMoves) addLog("🏅 رکورد جدید کمترین حرکت!");
        if (window.FX) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("puzzle15", "win", {
                level: n >= 4 ? 3 : 2,
                duration: sec,
                time: sec,
                score: game.moves,
                scoreMode: "min",
                scoreLabel: U.fa(game.moves) + " حرکت",
                detail: "حل پازل " + U.fa(n) + "×" + U.fa(n) + " در " + formatTime(sec)
            });
        }
        render();

        game.newTime = newTime;
        game.newMoves = newMoves;
        const run = game.run;
        setTimeout(() => {
            if (!game || game.run !== run || !game.over) return;
            showResult();
        }, 650);
    }

    function showResult() {
        if (!game || !game.over || !window.Result) return;
        const n = game.n;
        const bt = readNum(bestTimeKey(n));
        const bm = readNum(bestMovesKey(n));
        const record = game.newTime || game.newMoves;
        Result.show({
            icon: "🧩",
            title: "پازل حل شد!",
            text: "پازل " + U.fa(n) + "×" + U.fa(n) + " را حل کردی" + (record ? " — رکورد جدید زدی!" : "."),
            stats: [
                { label: "زمان", value: formatTime(game.elapsed) },
                { label: "حرکت‌ها", value: U.fa(game.moves) },
                { label: "بهترین زمان", value: bt ? formatTime(bt) : "—" },
                { label: "کمترین حرکت", value: bm ? U.fa(bm) : "—" }
            ],
            actions: [
                { label: "بازی جدید", onClick: newGame },
                { label: "تغییر حالت", kind: "ghost", onClick: () => App.openSetup("puzzle15") },
                { label: "بازگشت به خانه", kind: "ghost", onClick: () => App.show("home") }
            ]
        });
    }

    function areAdjacent(a, b, n) {
        const ar = Math.floor(a / n), ac = a % n;
        const br = Math.floor(b / n), bc = b % n;
        return Math.abs(ar - br) + Math.abs(ac - bc) === 1;
    }

    function slideTile(idx) {
        if (!game || game.over) return false;
        const blank = game.board.indexOf(0);
        if (idx < 0 || blank < 0 || !areAdjacent(idx, blank, game.n)) return false;

        if (!game.started) startTimer();

        game.board[blank] = game.board[idx];
        game.board[idx] = 0;
        game.moves++;

        layout(true);
        if (isSolved(game.board)) {
            finishGame();
            return true;
        }
        render();
        return true;
    }

    function onTileClick(val) {
        if (!game || game.over) return;
        const idx = game.board.indexOf(val);
        slideTile(idx);
    }

    function moveByDelta(dr, dc) {
        if (!game || game.over) return;
        const blank = game.board.indexOf(0);
        if (blank < 0) return;
        const r = Math.floor(blank / game.n);
        const c = blank % game.n;
        const tr = r + dr, tc = c + dc;
        if (tr < 0 || tr >= game.n || tc < 0 || tc >= game.n) return;
        slideTile(tr * game.n + tc);
    }

    function newGame() {
        if (window.Result) Result.hide();
        stopTimer();
        const conf = (window.AppSettings && AppSettings.puzzle15) || { level: 2 };
        const lvl = Number(conf.level);
        const level = [1, 2, 3].indexOf(lvl) !== -1 ? lvl : 2;
        const n = LEVEL_SIZE[level];

        game = {
            n,
            level,
            board: shuffleBoard(n),
            moves: 0,
            started: false,
            over: false,
            elapsed: 0,
            startAt: 0,
            timerId: 0,
            tiles: [],
            run: ++seq
        };

        boardEl.style.setProperty("--n", String(n));
        boardEl.classList.remove("solved");

        slotsEl.innerHTML = "";
        for (let i = 0; i < n * n; i++) {
            const slot = document.createElement("span");
            slot.className = "p15-slot";
            slotsEl.appendChild(slot);
        }

        tilesEl.innerHTML = "";
        tilesEl.classList.remove("no-anim");
        game.tiles = new Array(n * n).fill(null);
        for (let val = 1; val < n * n; val++) {
            const el = document.createElement("button");
            el.type = "button";
            el.className = "p15-tile";
            el.dataset.val = String(val);
            el.textContent = U.fa(val);
            const hue = (val * 47 + 195) % 360;
            el.style.setProperty("--h", String(hue));
            el.addEventListener("click", () => onTileClick(val));
            tilesEl.appendChild(el);
            game.tiles[val] = el;
        }

        logEl.innerHTML = "";
        addLog("پازل " + U.fa(n) + "×" + U.fa(n) + " شروع شد — زمان با اولین حرکت آغاز می‌شود.");
        render();
        layout(false);
        requestAnimationFrame(() => { if (game && isActive()) layout(false); });
    }

    /* ---------- رویدادها ---------- */
    document.addEventListener("keydown", e => {
        if (!game || !isActive() || modalOpen()) return;
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        let dr = 0, dc = 0;
        if (e.code === "ArrowUp") dr = 1;
        else if (e.code === "ArrowDown") dr = -1;
        else if (e.code === "ArrowLeft") dc = 1;
        else if (e.code === "ArrowRight") dc = -1;
        else return;
        e.preventDefault();
        moveByDelta(dr, dc);
    });

    boardEl.addEventListener("pointerdown", e => {
        if (!game || game.over) return;
        swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });

    boardEl.addEventListener("pointerup", e => {
        if (!swipe || e.pointerId !== swipe.id) return;
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        swipe = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) moveByDelta(0, dx < 0 ? 1 : -1);
        else moveByDelta(dy < 0 ? 1 : -1, 0);
    });

    boardEl.addEventListener("pointercancel", () => { swipe = null; });

    if (window.ResizeObserver) {
        const ro = new ResizeObserver(() => {
            if (game && isActive()) layout(false);
        });
        ro.observe(tilesEl);
    } else {
        window.addEventListener("resize", () => {
            if (game && isActive()) layout(false);
        });
    }

    newBtn.addEventListener("click", newGame);

    window.Games.puzzle15 = {
        start() {
            newGame();
        },
        stop() {
            if (game) {
                stopTimer();
                game.run = ++seq;
                game = null;
            }
            boardEl.classList.remove("solved");
            if (window.Result) Result.hide();
        },
        save() {
            if (!game) return null;
            if (game.over) return null;
            const elapsed = game.started ? elapsedSeconds() : 0;
            return {
                data: {
                    level: game.level,
                    n: game.n,
                    board: game.board.slice(),
                    moves: game.moves,
                    started: !!game.started,
                    elapsed: elapsed,
                    startedAt: game.startedAt || 0
                },
                meta: {
                    level: game.level,
                    summary: "پازل " + U.fa(game.n) + "×" + U.fa(game.n) + " · " +
                        U.fa(game.moves) + " حرکت" + (game.started ? " · " + formatTime(elapsed) : "")
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.board)) throw new Error("ذخیرهٔ پازل معتبر نیست");
            meta = meta || {};
            let level = [1, 2, 3].indexOf(Number(d.level)) !== -1 ? Number(d.level)
                : ([1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2);
            let n = LEVEL_SIZE[level];
            const board = d.board.map(v => Number(v));
            const valid = board.length === n * n && (() => {
                const seen = new Set();
                for (const v of board) {
                    if (!Number.isInteger(v) || v < 0 || v >= n * n || seen.has(v)) return false;
                    seen.add(v);
                }
                return seen.size === n * n;
            })();
            if (!valid) throw new Error("ذخیرهٔ پازل معتبر نیست");
            if (isSolved(board)) throw new Error("ذخیرهٔ پازل معتبر نیست");

            if (window.Result) Result.hide();
            stopTimer();
            const prevRun = game ? game.run : 0;

            game = {
                n: n,
                level: level,
                board: board,
                moves: Math.max(0, Math.floor(Number(d.moves) || 0)),
                started: false,
                over: false,
                elapsed: Math.max(0, Math.floor(Number(d.elapsed) || 0)),
                startAt: 0,
                timerId: 0,
                tiles: [],
                run: prevRun + 1
            };

            const started = !!d.started;
            if (started) {
                game.started = true;
                game.startAt = Date.now() - game.elapsed * 1000;
            }

            boardEl.style.setProperty("--n", String(n));
            boardEl.classList.remove("solved");
            slotsEl.innerHTML = "";
            for (let i = 0; i < n * n; i++) {
                const slot = document.createElement("span");
                slot.className = "p15-slot";
                slotsEl.appendChild(slot);
            }
            tilesEl.innerHTML = "";
            tilesEl.classList.remove("no-anim");
            game.tiles = new Array(n * n).fill(null);
            for (let val = 1; val < n * n; val++) {
                const el = document.createElement("button");
                el.type = "button";
                el.className = "p15-tile";
                el.dataset.val = String(val);
                el.textContent = U.fa(val);
                const hue = (val * 47 + 195) % 360;
                el.style.setProperty("--h", String(hue));
                el.addEventListener("click", () => onTileClick(val));
                tilesEl.appendChild(el);
                game.tiles[val] = el;
            }

            logEl.innerHTML = "";
            addLog("بازی ذخیره‌شده ادامه یافت — پازل " + U.fa(n) + "×" + U.fa(n) + " با " + U.fa(game.moves) + " حرکت.");
            render();
            layout(false);
            if (started) {
                /* فقط شمارش زمان ادامه یابد */
                setIntervalStart();
            }
            requestAnimationFrame(() => { if (game && isActive()) layout(false); });
        }
    };

    function setIntervalStart() {
        const run = game.run;
        game.timerId = setInterval(() => {
            if (!game || game.run !== run || game.over || !game.started) return;
            timeEl.textContent = formatTime(elapsedSeconds());
        }, 250);
    }
})();
