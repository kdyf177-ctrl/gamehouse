/* ======================= ترافیک ======================= */
(function () {
    "use strict";

    const SIZE = 6;

    /* چیدمان‌های تأییدشده با حل‌کننده (همه قابل‌حل) */
    const LAYOUTS = [
        [
            { r: 2, c: 1, len: 2, dir: "h", target: true },
            { r: 0, c: 3, len: 3, dir: "v" },
            { r: 1, c: 4, len: 2, dir: "v" },
            { r: 2, c: 5, len: 2, dir: "v" },
            { r: 3, c: 3, len: 2, dir: "h" },
            { r: 4, c: 0, len: 3, dir: "h" }
        ],
        [
            { r: 2, c: 1, len: 2, dir: "h", target: true },
            { r: 0, c: 3, len: 3, dir: "v" },
            { r: 0, c: 0, len: 2, dir: "v" },
            { r: 3, c: 2, len: 2, dir: "h" },
            { r: 2, c: 4, len: 2, dir: "v" },
            { r: 1, c: 5, len: 2, dir: "v" }
        ],
        [
            { r: 2, c: 0, len: 2, dir: "h", target: true },
            { r: 0, c: 2, len: 3, dir: "v" },
            { r: 2, c: 3, len: 3, dir: "v" },
            { r: 0, c: 4, len: 2, dir: "h" },
            { r: 1, c: 5, len: 2, dir: "v" },
            { r: 4, c: 1, len: 2, dir: "h" },
            { r: 3, c: 0, len: 3, dir: "v" },
            { r: 5, c: 2, len: 2, dir: "h" }
        ],
        [
            { r: 2, c: 0, len: 2, dir: "h", target: true },
            { r: 0, c: 2, len: 2, dir: "v" },
            { r: 0, c: 3, len: 2, dir: "h" },
            { r: 1, c: 3, len: 2, dir: "v" },
            { r: 0, c: 5, len: 3, dir: "v" },
            { r: 3, c: 4, len: 2, dir: "h" },
            { r: 4, c: 2, len: 2, dir: "v" },
            { r: 3, c: 1, len: 2, dir: "h" },
            { r: 4, c: 0, len: 2, dir: "v" },
            { r: 1, c: 4, len: 2, dir: "v" }
        ]
    ];

    const boardEl = document.getElementById("trafficBoard");
    const turnEl = document.getElementById("trafficTurn");
    const statusEl = document.getElementById("trafficStatus");
    const playersEl = document.getElementById("trafficPlayers");
    const logEl = document.getElementById("trafficLog");
    const newBtn = document.getElementById("trafficNew");

    const PLAYER_COLORS = ["#38bdf8", "#fb7185", "#facc15", "#4ade80"];
    const VEHICLE_COLORS = ["#38bdf8", "#f59e0b", "#a78bfa", "#22c55e", "#f472b6", "#94a3b8", "#eab308", "#14b8a6", "#60a5fa"];

    let state = null;
    let built = false;
    let layoutCursor = 0;
    let cells = [];

    function playerCount(mode) {
        if (mode === "duo") return 2;
        if (mode === "trio") return 3;
        if (mode === "quad") return 4;
        return 2;
    }

    function names() {
        return state.players;
    }

    function isHuman(turn) {
        return state.mode !== "cpu" || turn === 0;
    }

    function buildBoard() {
        if (built) return;
        boardEl.innerHTML = "";
        cells = [];
        for (let r = 0; r < SIZE; r++) {
            for (let c = 0; c < SIZE; c++) {
                const cell = document.createElement("div");
                cell.className = "tcell" + ((r + c) % 2 === 0 ? " even" : " odd");
                boardEl.appendChild(cell);
                cells.push(cell);
            }
        }
        boardEl.addEventListener("click", e => {
            if (e.target.closest(".traffic-vehicle") || e.target.closest(".traffic-move")) return;
            if (!state || state.over) return;
            state.selected = null;
            render();
        });
        built = true;
    }

    /* ---------- منطق ---------- */
    function occupySet(vehicles, skip) {
        const occ = new Set();
        vehicles.forEach((v, i) => {
            if (i === skip) return;
            for (let k = 0; k < v.len; k++) {
                const r = v.dir === "h" ? v.r : v.r + k;
                const c = v.dir === "h" ? v.c + k : v.c;
                occ.add(r + "," + c);
            }
        });
        return occ;
    }

    function movesFor(vehicles, i) {
        const v = vehicles[i];
        const occ = occupySet(vehicles, i);
        const out = [];
        if (v.dir === "h") {
            if (v.c > 0 && !occ.has(v.r + "," + (v.c - 1))) out.push({ i, dest: { r: v.r, c: v.c - 1 } });
            if (v.c + v.len < SIZE && !occ.has(v.r + "," + (v.c + v.len))) out.push({ i, dest: { r: v.r, c: v.c + 1 } });
        } else {
            if (v.r > 0 && !occ.has((v.r - 1) + "," + v.c)) out.push({ i, dest: { r: v.r - 1, c: v.c } });
            if (v.r + v.len < SIZE && !occ.has((v.r + v.len) + "," + v.c)) out.push({ i, dest: { r: v.r + 1, c: v.c } });
        }
        return out;
    }

    function allMoves(vehicles) {
        let out = [];
        vehicles.forEach((v, i) => { out = out.concat(movesFor(vehicles, i)); });
        return out;
    }

    /* ---------- حل‌کننده (برای هوش مصنوعی) ---------- */
    function positionKey(pos) {
        return pos.map(v => v.r + "," + v.c).join("|");
    }

    function clonePos(vehicles) {
        return vehicles.map(v => ({ r: v.r, c: v.c, len: v.len, dir: v.dir, target: v.target }));
    }

    function distanceToGoal(vehicles) {
        const start = clonePos(vehicles);
        if (start[0].c === SIZE - 2) return 0;

        const queue = [start];
        const seen = new Set([positionKey(start)]);
        let depth = 0;
        let guard = 0;

        while (queue.length && guard < 35000) {
            const count = queue.length;
            for (let q = 0; q < count; q++) {
                const pos = queue.shift();
                guard++;
                const moves = allMoves(pos);

                for (const mv of moves) {
                    const next = pos.map(v => ({ r: v.r, c: v.c, len: v.len, dir: v.dir, target: v.target }));
                    next[mv.i].r = mv.dest.r;
                    next[mv.i].c = mv.dest.c;

                    const key = positionKey(next);
                    if (seen.has(key)) continue;

                    if (next[0].c === SIZE - 2) return depth + 1;

                    seen.add(key);
                    queue.push(next);
                }
            }
            depth++;
            if (depth > 40) break;
        }

        return null;
    }

    function chooseAiMove() {
        const moves = allMoves(state.vehicles);
        if (!moves.length) return null;

        if (state.level === 1) {
            return Math.random() < 0.5 ? U.pick(moves) : moves[Math.floor(Math.random() * moves.length)];
        }

        let best = [];
        let bestScore = Infinity;

        for (const mv of moves) {
            const copy = clonePos(state.vehicles);
            copy[mv.i].r = mv.dest.r;
            copy[mv.i].c = mv.dest.c;

            let score;
            if (copy[0].c === SIZE - 2) score = 0;
            else {
                const d = distanceToGoal(copy);
                score = d === null ? 999 : d;
            }

            if (score < bestScore - 0.001) {
                bestScore = score;
                best = [mv];
            } else if (Math.abs(score - bestScore) < 0.001) {
                best.push(mv);
            }
        }

        const noise = state.level === 2 ? 0.3 : 0.08;
        if (Math.random() < noise) return U.pick(moves);
        return U.pick(best);
    }

    /* ---------- پایان نوبت ---------- */
    function nextTurn() {
        if (!state || state.over) return;
        state.turn = (state.turn + 1) % state.players.length;
        state.selected = null;
        render();

        if (state.mode === "cpu" && state.turn === 1) {
            scheduleAi();
        }
    }

    function scheduleAi() {
        const run = state.run;
        setTimeout(() => {
            if (!state || state.run !== run || state.over) return;
            if (state.mode !== "cpu" || state.turn !== 1) return;
            aiPlay();
        }, 620);
    }

    function aiPlay() {
        if (!state || state.over || state.busy || state.mode !== "cpu" || state.turn !== 1) return;

        state.busy = true;
        statusEl.textContent = "کامپیوتر در حال فکر کردن...";
        render();

        const run = state.run;
        setTimeout(() => {
            if (!state || state.run !== run || state.over) return;

            const move = chooseAiMove();
            state.busy = false;

            if (!move) {
                nextTurn();
                return;
            }

            applyMove(move.i, move.dest);
        }, 420);
    }

    function applyMove(i, dest) {
        if (!state || state.over) return;

        const v = state.vehicles[i];
        const player = state.turn;
        v.r = dest.r;
        v.c = dest.c;
        state.selected = null;

        log(names()[player] + " یک خودرو را جابه‌جا کرد.");

        if (v.target && v.c === SIZE - v.len) {
            endGame(player);
            return;
        }

        render();
        nextTurn();
    }

    function endGame(player) {
        state.over = true;
        state.busy = false;
        state.selected = null;
        render();

        const title = names()[player] + " برنده شد!";
        turnEl.textContent = "بازی تمام شد";
        statusEl.textContent = "🎉 " + title;
        log("🏆 " + title + " خودروی قرمز را به خروجی رساند.");
        if (window.FX && player === 0) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("traffic", player === 0 ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                detail: title
            });
        }
    }

    /* ---------- رندر ---------- */
    function render() {
        buildBoard();
        if (!state) return;

        boardEl.querySelectorAll(".traffic-vehicle, .traffic-move").forEach(el => el.remove());

        const selMoves = state.selected !== null ? movesFor(state.vehicles, state.selected) : [];
        const moveCells = new Set(selMoves.map(m => m.dest.r + "," + m.dest.c));

        state.vehicles.forEach((v, i) => {
            const el = document.createElement("div");
            el.className = "traffic-vehicle" +
                (v.target ? " target" : "") +
                (state.selected === i ? " selected" : "");
            el.dataset.i = String(i);

            const wCells = v.dir === "h" ? v.len : 1;
            const hCells = v.dir === "h" ? 1 : v.len;

            el.style.left = "calc(" + (v.c / SIZE * 100) + "% + 3px)";
            el.style.top = "calc(" + (v.r / SIZE * 100) + "% + 3px)";
            el.style.width = "calc(" + (wCells / SIZE * 100) + "% - 6px)";
            el.style.height = "calc(" + (hCells / SIZE * 100) + "% - 6px)";

            if (v.target) {
                el.style.background = "linear-gradient(135deg,#ef4444,#b91c1c)";
            } else {
                const color = VEHICLE_COLORS[i % VEHICLE_COLORS.length];
                el.style.background = "linear-gradient(135deg," + color + "," + shade(color, -38) + ")";
            }

            el.innerHTML = '<span class="veh-face">' +
                (v.target ? "🚗" : (v.dir === "v" ? "🚐" : (v.len === 3 ? "🚚" : "🚙"))) +
                "</span>";

            el.addEventListener("click", e => {
                e.stopPropagation();
                onVehicleClick(i);
            });

            boardEl.appendChild(el);
        });

        selMoves.forEach(mv => {
            const v = state.vehicles[mv.i];
            const el = document.createElement("button");
            el.type = "button";
            el.className = "traffic-move";
            el.style.left = "calc(" + (mv.dest.c / SIZE * 100) + "% + 3px)";
            el.style.top = "calc(" + (mv.dest.r / SIZE * 100) + "% + 3px)";
            el.style.width = "calc(" + (1 / SIZE * 100) + "% - 6px)";
            el.style.height = "calc(" + (1 / SIZE * 100) + "% - 6px)";

            let arrow = "•";
            if (mv.dest.r < v.r) arrow = "↑";
            else if (mv.dest.r > v.r) arrow = "↓";
            else if (mv.dest.c < v.c) arrow = "←";
            else if (mv.dest.c > v.c) arrow = "→";

            el.textContent = arrow;
            el.addEventListener("click", ev => {
                ev.stopPropagation();
                if (!state || state.over || state.busy) return;
                if (!isHuman(state.turn)) return;
                applyMove(mv.i, mv.dest);
            });
            boardEl.appendChild(el);
        });

        if (state.over) {
            turnEl.textContent = "بازی تمام شد";
        } else if (state.mode === "cpu") {
            turnEl.textContent = state.turn === 0 ? "نوبت شما" : "نوبت کامپیوتر";
        } else {
            turnEl.textContent = "نوبت " + names()[state.turn];
        }

        if (!state.over) {
            if (state.busy) {
                statusEl.textContent = "کامپیوتر در حال فکر کردن...";
            } else if (!isHuman(state.turn)) {
                statusEl.textContent = "منتظر حرکت حریف بمان...";
            } else if (state.selected !== null) {
                statusEl.textContent = "روی یکی از خانه‌های سبز کلیک کن";
            } else {
                statusEl.textContent = "یک خودرو را انتخاب کن";
            }
        }

        playersEl.innerHTML = "";
        state.players.forEach((name, i) => {
            const row = document.createElement("div");
            row.className = "player-chip" + (state.turn === i && !state.over ? " current" : "");
            row.innerHTML =
                '<span class="chip-dot" style="background:' + PLAYER_COLORS[i] + '"></span>' +
                '<span class="grow">' + name + "</span>" +
                (i === 0 ? '<span class="chip-tag">قرمز</span>' : "");
            playersEl.appendChild(row);
        });

        boardEl.classList.toggle("over", state.over);
    }

    function onVehicleClick(i) {
        if (!state || state.over || state.busy) return;
        if (!isHuman(state.turn)) {
            statusEl.textContent = "الان نوبت حریف است";
            return;
        }

        state.selected = state.selected === i ? null : i;
        render();
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 20) logEl.removeChild(logEl.lastChild);
    }

    function shade(hex, amount) {
        const n = parseInt(hex.slice(1), 16);
        const r = U.clamp((n >> 16) + amount, 0, 255);
        const g = U.clamp(((n >> 8) & 255) + amount, 0, 255);
        const b = U.clamp((n & 255) + amount, 0, 255);
        return "rgb(" + r + "," + g + "," + b + ")";
    }

    /* ---------- شروع ---------- */
    function newGame() {
        const conf = (window.AppSettings && AppSettings.traffic) || { mode: "cpu", level: 2 };
        const count = playerCount(conf.mode);

        const players = conf.mode === "cpu"
            ? ["شما", "کامپیوتر"]
            : Array.from({ length: count }, (_, i) => "بازیکن " + U.fa(i + 1));

        const layout = LAYOUTS[layoutCursor % LAYOUTS.length];
        layoutCursor++;

        const oldRun = state ? state.run : 0;

        state = {
            vehicles: layout.map(v => Object.assign({}, v)),
            players,
            mode: conf.mode,
            level: conf.level,
            turn: 0,
            selected: null,
            busy: false,
            over: false,
            startedAt: Date.now(),
            run: oldRun + 1
        };

        logEl.innerHTML = "";
        log("بازی جدید — خودروی قرمز باید به خروجی برسد.");
        statusEl.textContent = "یک خودرو را انتخاب کن";
        render();
    }

    newBtn.addEventListener("click", newGame);

    window.Games.traffic = {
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
            const turnText = state.mode === "cpu"
                ? (state.turn === 0 ? "شما" : "کامپیوتر")
                : names()[state.turn];
            return {
                data: {
                    vehicles: state.vehicles.map(v => ({ r: v.r, c: v.c, len: v.len, dir: v.dir, target: !!v.target })),
                    turn: state.turn,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "نوبت " + turnText + " · " + U.fa(state.vehicles.length) + " خودرو"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.vehicles) || d.vehicles.length < 2) {
                throw new Error("ذخیرهٔ ترافیک معتبر نیست");
            }
            meta = meta || {};
            const mode = ["cpu", "duo", "trio", "quad"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const count = playerCount(mode);
            const occupied = new Set();
            let targetSeen = 0;
            const vehicles = d.vehicles.map((raw, i) => {
                if (!raw || typeof raw !== "object") throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                const r = Math.trunc(Number(raw.r));
                const c = Math.trunc(Number(raw.c));
                const len = Math.trunc(Number(raw.len));
                const dir = raw.dir === "h" || raw.dir === "v" ? raw.dir : null;
                if (!dir || !(len >= 2 && len <= 3)) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                if (!(r >= 0 && r < SIZE && c >= 0 && c < SIZE)) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                if (dir === "h" ? c + len > SIZE : r + len > SIZE) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                const target = !!raw.target;
                if (target && i !== 0) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                if (i === 0 && !target) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                if (target) {
                    targetSeen++;
                    if (c === SIZE - len) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                }
                for (let k = 0; k < len; k++) {
                    const rr = dir === "h" ? r : r + k;
                    const cc = dir === "h" ? c + k : c;
                    const key = rr + "," + cc;
                    if (occupied.has(key)) throw new Error("ذخیرهٔ ترافیک معتبر نیست");
                    occupied.add(key);
                }
                const v = { r: r, c: c, len: len, dir: dir };
                if (target) v.target = true;
                return v;
            });
            if (targetSeen !== 1) throw new Error("ذخیرهٔ ترافیک معتبر نیست");

            const players = mode === "cpu"
                ? ["شما", "کامپیوتر"]
                : Array.from({ length: count }, (_, i) => "بازیکن " + U.fa(i + 1));
            let turn = Math.trunc(Number(d.turn));
            if (!Number.isFinite(turn) || turn < 0 || turn >= players.length) turn = 0;
            const prevRun = state ? state.run : 0;
            state = {
                vehicles: vehicles,
                players: players,
                mode: mode,
                level: level,
                turn: turn,
                selected: null,
                busy: false,
                over: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — نوبت " + (mode === "cpu" ? (turn === 0 ? "شما" : "کامپیوتر") : players[turn]) + ".");
            render();
            if (mode === "cpu" && turn === 1) scheduleAi();
        }
    };
})();
