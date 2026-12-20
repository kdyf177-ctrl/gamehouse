/* ======================= ۲۰۴۸ ======================= */
(function () {
    "use strict";

    const SIZE = 4;
    const GAP = 10;
    const TARGETS = { 1: 1024, 2: 2048, 3: 4096 };
    const BEST_KEY = "game2048.best.score";
    const TILE_KEY = "game2048.best.tile";

    const boardEl = document.getElementById("g2048Board");
    const gridEl = document.getElementById("g2048Grid");
    const tilesEl = document.getElementById("g2048Tiles");
    const gainEl = document.getElementById("g2048Gain");
    const scoreEl = document.getElementById("g2048Score");
    const bestEl = document.getElementById("g2048Best");
    const bestTileEl = document.getElementById("g2048BestTile");
    const movesEl = document.getElementById("g2048Moves");
    const turnEl = document.getElementById("g2048Turn");
    const statusEl = document.getElementById("g2048Status");
    const logEl = document.getElementById("g2048Log");
    const newBtn = document.getElementById("g2048New");
    const undoBtn = document.getElementById("g2048Undo");

    let game = null;
    let built = false;
    let swipe = null;
    let nextId = 1;
    const tileEls = new Map();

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

    function isActive() {
        return !!(window.App && App.current === "g2048");
    }

    function modalOpen() {
        const m = document.getElementById("setupModal");
        return !!m && !m.classList.contains("hidden");
    }

    function addLog(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 12) logEl.removeChild(logEl.lastChild);
    }

    function build() {
        if (built) return;
        gridEl.innerHTML = "";
        for (let i = 0; i < SIZE * SIZE; i++) {
            const cell = document.createElement("div");
            cell.className = "g2048-cell";
            gridEl.appendChild(cell);
        }
        built = true;
    }

    /* ---------- منطق بازی ---------- */
    function addTile() {
        const empty = [];
        for (let i = 0; i < game.board.length; i++) if (!game.board[i]) empty.push(i);
        if (!empty.length) return null;
        const idx = U.pick(empty);
        const id = nextId++;
        game.board[idx] = Math.random() < 0.9 ? 2 : 4;
        game.ids[idx] = id;
        return { idx, id };
    }

    function slideLine(items) {
        const arr = items.filter(Boolean);
        const line = [];
        const mergedOut = [];
        const removed = [];
        let gained = 0;
        for (let i = 0; i < arr.length; i++) {
            if (i + 1 < arr.length && arr[i].v === arr[i + 1].v) {
                const v = arr[i].v * 2;
                line.push({ v, id: arr[i].id, merge: true });
                mergedOut.push(line.length - 1);
                removed.push(arr[i + 1].id);
                gained += v;
                i++;
            } else {
                line.push({ v: arr[i].v, id: arr[i].id, merge: false });
            }
        }
        while (line.length < SIZE) line.push(null);
        return { line, gained, mergedOut, removed };
    }

    function lineIndices(dir, lineNo) {
        if (dir === "left") return [0, 1, 2, 3].map(c => lineNo * SIZE + c);
        if (dir === "right") return [3, 2, 1, 0].map(c => lineNo * SIZE + c);
        if (dir === "up") return [0, 1, 2, 3].map(r => r * SIZE + lineNo);
        return [3, 2, 1, 0].map(r => r * SIZE + lineNo);
    }

    function hasMoves(board) {
        for (let i = 0; i < board.length; i++) {
            if (!board[i]) return true;
            const r = Math.floor(i / SIZE), c = i % SIZE;
            if (c + 1 < SIZE && board[i] === board[i + 1]) return true;
            if (r + 1 < SIZE && board[i] === board[i + SIZE]) return true;
        }
        return false;
    }

    function layoutTiles(animate) {
        if (!game) return;
        const width = tilesEl.clientWidth;
        if (!width) return;
        const tile = (width - GAP * (SIZE - 1)) / SIZE;
        if (animate === false) tilesEl.classList.add("no-anim");
        for (let i = 0; i < SIZE * SIZE; i++) {
            if (!game.board[i]) continue;
            const el = tileEls.get(game.ids[i]);
            if (!el) continue;
            const r = Math.floor(i / SIZE), c = i % SIZE;
            const tx = c * (tile + GAP);
            const ty = r * (tile + GAP);
            el.style.width = tile + "px";
            el.style.height = tile + "px";
            el.style.setProperty("--tx", tx + "px");
            el.style.setProperty("--ty", ty + "px");
            el.style.transform = "translate(" + tx + "px," + ty + "px)";
        }
        if (animate === false) {
            void tilesEl.offsetWidth;
            tilesEl.classList.remove("no-anim");
        }
    }

    function tileVariant(v) {
        return v <= 4096 ? "g2048-v" + v : "g2048-vsuper";
    }

    function tileLenClass(v) {
        if (v >= 1000) return " len4";
        if (v >= 100) return " len3";
        return "";
    }

    function setTileLook(el, v) {
        el.className = "g2048-tile " + tileVariant(v) + tileLenClass(v);
        el.textContent = U.fa(v);
        if (v > 4096) el.style.setProperty("--h", String(Math.round((Math.log2(v) * 29) % 360)));
        else el.style.removeProperty("--h");
    }

    function render(info) {
        if (!game) return;
        info = info || {};
        const mergedIds = info.mergedIds || null;
        const removedIds = info.removedIds || null;
        const animateSpawn = info.animateSpawn !== false;
        const seen = new Set();
        const fresh = [];

        for (let i = 0; i < SIZE * SIZE; i++) {
            const v = game.board[i];
            if (!v) continue;
            const id = game.ids[i];
            seen.add(id);
            let el = tileEls.get(id);
            if (!el) {
                el = document.createElement("div");
                el.dataset.id = String(id);
                tileEls.set(id, el);
                setTileLook(el, v);
                el.classList.add("no-anim");
                tilesEl.appendChild(el);
                fresh.push(el);
            } else {
                setTileLook(el, v);
                if (mergedIds && mergedIds.has(id)) el.classList.add("merged");
            }
        }

        // حذف خانه‌های ادغام‌شده (با محو شدن) یا خانه‌های حذف‌شده در بازگشت
        Array.from(tileEls.keys()).forEach(id => {
            if (seen.has(id)) return;
            const el = tileEls.get(id);
            tileEls.delete(id);
            if (!el || !el.parentNode) return;
            if (removedIds && removedIds.has(id)) {
                el.classList.add("gone");
                setTimeout(() => { if (el.parentNode) el.parentNode.removeChild(el); }, 180);
            } else {
                el.parentNode.removeChild(el);
            }
        });

        layoutTiles(true);

        fresh.forEach(el => {
            void el.offsetWidth;
            el.classList.remove("no-anim");
            if (animateSpawn) el.classList.add("spawn");
        });

        scoreEl.textContent = U.fa(game.score);
        bestEl.textContent = U.fa(Math.max(game.best, game.score));
        bestTileEl.textContent = game.bestTile ? U.fa(game.bestTile) : "—";
        if (movesEl) movesEl.textContent = U.fa(game.moves);
        undoBtn.disabled = !game.history.length || game.over || (game.won && !game.keepPlaying);

        if (game.over) {
            turnEl.textContent = "بازی تمام شد";
            statusEl.textContent = "حرکتی ممکن نیست — امتیاز " + U.fa(game.score);
        } else {
            turnEl.textContent = "هدف: خانهٔ " + U.fa(game.target);
            if (game.won && !game.keepPlaying) {
                statusEl.textContent = "به خانهٔ هدف رسیدی! می‌توانی ادامه بدهی یا بازی جدید شروع کنی.";
            } else {
                statusEl.textContent = "با کلیدهای جهت‌دار، دکمه‌ها یا کشیدن انگشت حرکت بده";
            }
        }

        if (game.won && !game.keepPlaying) {
            if (window.Result) Result.show({
                icon: "🏆",
                title: "به هدف رسیدی!",
                text: "خانهٔ " + U.fa(game.target) + " ساخته شد. می‌توانی ادامه بدهی و رکورد بزنی.",
                stats: [
                    { label: "امتیاز", value: U.fa(game.score) },
                    { label: "بزرگ‌ترین خانه", value: U.fa(game.bestTile || 0) },
                    { label: "رکورد امتیاز", value: U.fa(Math.max(game.best, game.score)) }
                ],
                actions: [
                    { label: "ادامه بده", onClick: keepPlaying },
                    { label: "بازی جدید", kind: "ghost", onClick: newGame },
                    { label: "تغییر حالت", kind: "ghost", onClick: () => App.openSetup("g2048") },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => App.show("home") }
                ]
            });
        } else if (game.over) {
            if (window.Result) Result.show({
                icon: "😅",
                title: "حرکتی نماند!",
                text: "خانه‌ای برای حرکت باقی نماند؛ این دور تمام شد.",
                stats: [
                    { label: "امتیاز نهایی", value: U.fa(game.score) },
                    { label: "بزرگ‌ترین خانه", value: U.fa(game.bestTile || 0) },
                    { label: "رکورد امتیاز", value: U.fa(Math.max(game.best, game.score)) }
                ],
                actions: [
                    { label: "بازی جدید", onClick: newGame },
                    { label: "تغییر حالت", kind: "ghost", onClick: () => App.openSetup("g2048") },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => App.show("home") }
                ]
            });
        } else if (window.Result) {
            Result.hide();
        }

        if (info.gained > 0) {
            gainEl.textContent = "+" + U.fa(info.gained);
            gainEl.classList.remove("show");
            void gainEl.offsetWidth;
            gainEl.classList.add("show");
        }
    }

    function move(dir) {
        if (!game || game.over) return false;
        if (game.won && !game.keepPlaying) return false;

        const beforeBoard = game.board.slice();
        const beforeIds = game.ids.slice();
        const nextBoard = new Array(SIZE * SIZE).fill(0);
        const nextIds = new Array(SIZE * SIZE).fill(0);
        const mergedIds = new Set();
        const removedIds = new Set();
        let moved = false;
        let gained = 0;

        for (let lineNo = 0; lineNo < SIZE; lineNo++) {
            const idxs = lineIndices(dir, lineNo);
            const items = idxs.map(i => (beforeBoard[i] ? { v: beforeBoard[i], id: beforeIds[i] } : null));
            const res = slideLine(items);
            for (let k = 0; k < SIZE; k++) {
                const idx = idxs[k];
                const tile = res.line[k];
                nextBoard[idx] = tile ? tile.v : 0;
                nextIds[idx] = tile ? tile.id : 0;
                if (beforeBoard[idx] !== nextBoard[idx]) moved = true;
            }
            res.mergedOut.forEach(k => mergedIds.add(res.line[k].id));
            res.removed.forEach(id => removedIds.add(id));
            gained += res.gained;
        }

        if (!moved) return false;

        game.history.push({
            board: beforeBoard,
            ids: beforeIds,
            score: game.score,
            moves: game.moves,
            won: game.won,
            keepPlaying: game.keepPlaying
        });
        if (game.history.length > 20) game.history.shift();

        game.board = nextBoard;
        game.ids = nextIds;
        game.score += gained;
        game.moves++;
        const spawned = addTile();

        let maxVal = 0;
        for (let i = 0; i < nextBoard.length; i++) if (nextBoard[i] > maxVal) maxVal = nextBoard[i];
        if (maxVal > game.bestTile) {
            game.bestTile = maxVal;
            writeNum(TILE_KEY, maxVal);
        }
        if (game.score > game.best) {
            game.best = game.score;
            writeNum(BEST_KEY, game.score);
        }
        if (maxVal >= game.target && !game.won) {
            game.won = true;
            if (window.FX) FX.celebrate();
            addLog("🎉 به خانهٔ " + U.fa(game.target) + " رسیدی!");
            if (window.AppStats) {
                window.AppStats.record("g2048", "win", {
                    level: game.level,
                    duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
                    score: game.score,
                    scoreLabel: U.fa(game.score) + " امتیاز",
                    detail: "ساخت خانهٔ " + U.fa(game.target)
                });
            }
        }
        if (!hasMoves(nextBoard)) game.over = true;
        if (game.over) {
            addLog("بازی تمام شد — امتیاز " + U.fa(game.score));
            if (!game.won && !game.recordedLoss && window.AppStats) {
                game.recordedLoss = true;
                window.AppStats.record("g2048", "loss", {
                    level: game.level,
                    duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
                    score: game.score,
                    scoreLabel: U.fa(game.score) + " امتیاز",
                    detail: "امتیاز " + U.fa(game.score)
                });
            }
        }

        render({
            newId: spawned ? spawned.id : 0,
            mergedIds,
            removedIds,
            gained
        });
        return true;
    }

    function undo() {
        if (!game || !game.history.length) return;
        const snap = game.history.pop();
        game.board = snap.board;
        game.ids = snap.ids;
        game.score = snap.score;
        game.moves = snap.moves;
        game.won = snap.won;
        game.keepPlaying = snap.keepPlaying;
        game.over = false;
        if (window.Result) Result.hide();
        addLog("یک حرکت برگشت.");
        render({ animateSpawn: false });
    }

    function keepPlaying() {
        if (!game) return;
        game.keepPlaying = true;
        addLog("ادامهٔ بازی برای رکوردزنی...");
        render();
    }

    function newGame() {
        build();
        const conf = (window.AppSettings && AppSettings.g2048) || { level: 2 };
        const lvl = Number(conf.level);
        const level = [1, 2, 3].indexOf(lvl) !== -1 ? lvl : 2;
        const oldRun = game ? game.run : 0;

        tilesEl.innerHTML = "";
        tileEls.clear();
        tilesEl.classList.remove("no-anim");

        game = {
            board: new Array(SIZE * SIZE).fill(0),
            ids: new Array(SIZE * SIZE).fill(0),
            score: 0,
            best: readNum(BEST_KEY),
            bestTile: readNum(TILE_KEY),
            target: TARGETS[level],
            level,
            won: false,
            keepPlaying: false,
            over: false,
            moves: 0,
            history: [],
            recordedLoss: false,
            startedAt: Date.now(),
            run: oldRun + 1
        };

        addTile();
        addTile();
        if (window.Result) Result.hide();
        gainEl.classList.remove("show");
        logEl.innerHTML = "";
        addLog("بازی ۲۰۴۸ شروع شد — هدف: ساختن خانهٔ " + U.fa(game.target));
        render();
    }

    /* ---------- رویدادها ---------- */
    const KEY_DIRS = {
        ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right",
        KeyW: "up", KeyS: "down", KeyA: "left", KeyD: "right"
    };

    document.addEventListener("keydown", e => {
        if (!game || !isActive() || modalOpen()) return;
        const dir = KEY_DIRS[e.code];
        if (!dir) return;
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA") return;
        e.preventDefault();
        move(dir);
    });

    boardEl.addEventListener("pointerdown", e => {
        if (!game) return;
        swipe = { x: e.clientX, y: e.clientY, id: e.pointerId };
    });

    boardEl.addEventListener("pointerup", e => {
        if (!swipe || e.pointerId !== swipe.id) return;
        const dx = e.clientX - swipe.x;
        const dy = e.clientY - swipe.y;
        swipe = null;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? "right" : "left");
        else move(dy > 0 ? "down" : "up");
    });

    boardEl.addEventListener("pointercancel", () => { swipe = null; });

    document.querySelectorAll(".g2048-pad button").forEach(btn => {
        btn.addEventListener("click", () => {
            if (!isActive()) return;
            move(btn.dataset.dir);
        });
    });

    newBtn.addEventListener("click", newGame);
    undoBtn.addEventListener("click", undo);

    window.addEventListener("resize", () => {
        if (game && isActive()) layoutTiles(false);
    });

    window.Games.g2048 = {
        start() {
            newGame();
        },
        stop() {
            if (game) {
                game.run++;
                game = null;
            }
            if (window.Result) Result.hide();
            swipe = null;
        },
        save() {
            if (!game || game.over) return null;
            return {
                data: {
                    board: game.board.slice(),
                    ids: game.ids.slice(),
                    score: game.score,
                    bestTile: game.bestTile,
                    won: !!game.won,
                    keepPlaying: !!game.keepPlaying,
                    moves: game.moves,
                    history: game.history.map(h => ({
                        board: h.board.slice(),
                        ids: h.ids.slice(),
                        score: h.score,
                        moves: h.moves,
                        won: !!h.won,
                        keepPlaying: !!h.keepPlaying
                    })),
                    startedAt: game.startedAt
                },
                meta: {
                    level: game.level,
                    summary: U.fa(game.score) + " امتیاز · بزرگ‌ترین خانه " + U.fa(game.bestTile || 0)
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            const validBoard = arr => Array.isArray(arr) && arr.length === SIZE * SIZE &&
                arr.every(v => Number.isInteger(v) && (v === 0 || (v >= 2 && v <= 1073741824 && (v & (v - 1)) === 0)));
            if (!d || !validBoard(d.board)) throw new Error("ذخیرهٔ ۲۰۴۸ معتبر نیست");

            const cleanIds = (board, rawIds) => {
                const ids = new Array(SIZE * SIZE).fill(0);
                const used = new Set();
                let maxId = 0;
                for (let i = 0; i < ids.length; i++) {
                    if (!board[i] || !Array.isArray(rawIds)) continue;
                    const id = rawIds[i];
                    if (Number.isInteger(id) && id > 0 && !used.has(id)) {
                        ids[i] = id;
                        used.add(id);
                        if (id > maxId) maxId = id;
                    }
                }
                let gen = maxId + 1;
                for (let i = 0; i < ids.length; i++) {
                    if (board[i] && !ids[i]) ids[i] = gen++;
                }
                return { ids: ids, maxId: gen - 1 };
            };

            build();
            if (!game) newGame();
            meta = meta || {};
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : game.level;
            const board = d.board.slice();
            const cleaned = cleanIds(board, d.ids);
            nextId = Math.max(nextId, cleaned.maxId + 1);

            const history = [];
            (Array.isArray(d.history) ? d.history : []).slice(-20).forEach(h => {
                if (!h || typeof h !== "object" || !validBoard(h.board)) return;
                const hIds = cleanIds(h.board, h.ids);
                nextId = Math.max(nextId, hIds.maxId + 1);
                history.push({
                    board: h.board.slice(),
                    ids: hIds.ids,
                    score: Math.max(0, Math.floor(Number(h.score) || 0)),
                    moves: Math.max(0, Math.floor(Number(h.moves) || 0)),
                    won: !!h.won,
                    keepPlaying: !!h.keepPlaying
                });
            });

            let maxTile = 0;
            board.forEach(v => { if (v > maxTile) maxTile = v; });
            const score = Math.max(0, Math.floor(Number(d.score) || 0));
            const oldRun = game.run;

            tilesEl.innerHTML = "";
            tileEls.clear();
            tilesEl.classList.remove("no-anim");
            game = {
                board: board,
                ids: cleaned.ids,
                score: score,
                best: Math.max(readNum(BEST_KEY), score),
                bestTile: Math.max(maxTile, Math.floor(Number(d.bestTile) || 0)),
                target: TARGETS[level],
                level: level,
                won: !!d.won,
                keepPlaying: !!d.keepPlaying,
                over: false,
                moves: Math.max(0, Math.floor(Number(d.moves) || 0)),
                history: history,
                recordedLoss: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: oldRun + 1
            };

            if (window.Result) Result.hide();
            gainEl.classList.remove("show");
            logEl.innerHTML = "";
            addLog("بازی ذخیره‌شده ادامه یافت — امتیاز " + U.fa(game.score));
            render({ animateSpawn: false });
            layoutTiles(false);
        }
    };
})();
