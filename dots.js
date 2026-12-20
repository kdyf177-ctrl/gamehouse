/* ======================= دوز خط و خانه ======================= */
(function () {
    "use strict";

    const BOXES = 5;
    const N = BOXES * 2 + 1;

    const PLAYER_COLORS = ["#38bdf8", "#fb7185", "#facc15", "#4ade80"];

    const boardEl = document.getElementById("dotsBoard");
    const turnEl = document.getElementById("dotsTurn");
    const statusEl = document.getElementById("dotsStatus");
    const scoresEl = document.getElementById("dotsScores");
    const logEl = document.getElementById("dotsLog");
    const newBtn = document.getElementById("dotsNew");

    let state = null;
    let hEls = [];
    let vEls = [];
    let boxEls = [];

    function playerCount(mode) {
        if (mode === "duo") return 2;
        if (mode === "trio") return 3;
        if (mode === "quad") return 4;
        return 1;
    }

    function isAi(turn) {
        return state.mode === "cpu" && turn === 1;
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 18) logEl.removeChild(logEl.lastChild);
    }

    /* ---------- ساخت تخته ---------- */
    function buildBoard() {
        boardEl.innerHTML = "";
        hEls = [];
        vEls = [];
        boxEls = [];

        for (let r = 0; r <= BOXES; r++) {
            hEls[r] = [];
            vEls[r] = [];
            boxEls[r] = [];
            for (let c = 0; c <= BOXES; c++) {
                hEls[r][c] = null;
                vEls[r][c] = null;
                boxEls[r][c] = null;
            }
        }

        for (let r = 0; r < N; r++) {
            for (let c = 0; c < N; c++) {
                if (r % 2 === 0 && c % 2 === 0) {
                    const dot = document.createElement("span");
                    dot.className = "dot";
                    boardEl.appendChild(dot);
                } else if (r % 2 === 0) {
                    const hr = r / 2;
                    const hc = (c - 1) / 2;
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = "dot-edge h";
                    btn.addEventListener("click", () => onEdge("h", hr, hc));
                    boardEl.appendChild(btn);
                    hEls[hr][hc] = btn;
                } else if (c % 2 === 0) {
                    const vr = (r - 1) / 2;
                    const vc = c / 2;
                    const btn = document.createElement("button");
                    btn.type = "button";
                    btn.className = "dot-edge v";
                    btn.addEventListener("click", () => onEdge("v", vr, vc));
                    boardEl.appendChild(btn);
                    vEls[vr][vc] = btn;
                } else {
                    const br = (r - 1) / 2;
                    const bc = (c - 1) / 2;
                    const box = document.createElement("div");
                    box.className = "dot-box";
                    boardEl.appendChild(box);
                    boxEls[br][bc] = box;
                }
            }
        }
    }

    /* ---------- منطق ---------- */
    function claimed(type, r, c) {
        return type === "h" ? state.h[r][c] : state.v[r][c];
    }

    function setClaimed(type, r, c, value) {
        if (type === "h") state.h[r][c] = value;
        else state.v[r][c] = value;
    }

    function edgeEl(type, r, c) {
        return type === "h" ? hEls[r][c] : vEls[r][c];
    }

    function adjacentBoxes(type, r, c) {
        const out = [];
        if (type === "h") {
            if (r - 1 >= 0) out.push([r - 1, c]);
            if (r <= BOXES - 1) out.push([r, c]);
        } else {
            if (c - 1 >= 0) out.push([r, c - 1]);
            if (c <= BOXES - 1) out.push([r, c]);
        }
        return out;
    }

    function sidesOf(br, bc) {
        let n = 0;
        if (state.h[br][bc]) n++;
        if (state.h[br + 1][bc]) n++;
        if (state.v[br][bc]) n++;
        if (state.v[br][bc + 1]) n++;
        return n;
    }

    function boxesCompletedBy(type, r, c) {
        return adjacentBoxes(type, r, c).filter(([br, bc]) =>
            state.boxes[br * BOXES + bc] === null && sidesOf(br, bc) === 4
        );
    }

    function allEdges() {
        const out = [];
        for (let r = 0; r <= BOXES; r++) {
            for (let c = 0; c < BOXES; c++) {
                if (!state.h[r][c]) out.push({ type: "h", r, c });
            }
        }
        for (let r = 0; r < BOXES; r++) {
            for (let c = 0; c <= BOXES; c++) {
                if (!state.v[r][c]) out.push({ type: "v", r, c });
            }
        }
        return out;
    }

    function withEdge(edge, fn) {
        setClaimed(edge.type, edge.r, edge.c, true);
        const value = fn();
        setClaimed(edge.type, edge.r, edge.c, false);
        return value;
    }

    /* ---------- هوش مصنوعی ---------- */
    function aiChoose() {
        const edges = allEdges();
        if (!edges.length) return null;

        if (state.level === 1) return U.pick(edges);

        const completions = edges
            .map(e => ({ e, n: withEdge(e, () => boxesCompletedBy(e.type, e.r, e.c).length) }))
            .filter(x => x.n > 0)
            .sort((a, b) => b.n - a.n);

        if (completions.length) return completions[0].e;

        if (state.level === 2) {
            let best = [];
            let bestDanger = Infinity;

            edges.forEach(e => {
                const danger = withEdge(e, () => {
                    let count = 0;
                    const touched = adjacentBoxes(e.type, e.r, e.c);
                    touched.forEach(([br, bc]) => {
                        if (state.boxes[br * BOXES + bc] === null && sidesOf(br, bc) === 3) count++;
                    });
                    return count;
                });
                if (danger < bestDanger) {
                    bestDanger = danger;
                    best = [e];
                } else if (danger === bestDanger) {
                    best.push(e);
                }
            });

            return U.pick(best);
        }

        /* سطح ۳: امتیازدهی به کل تخته */
        let best = null;
        let bestScore = -Infinity;

        edges.forEach(e => {
            const score = withEdge(e, () => {
                let value = 0;
                for (let br = 0; br < BOXES; br++) {
                    for (let bc = 0; bc < BOXES; bc++) {
                        if (state.boxes[br * BOXES + bc] !== null) continue;
                        const s = sidesOf(br, bc);
                        if (s === 3) value -= 7;
                        else if (s === 2) value += 2;
                    }
                }
                return value;
            });

            const jitter = Math.random() * 0.6;
            if (score + jitter > bestScore) {
                bestScore = score + jitter;
                best = e;
            }
        });

        return best || U.pick(edges);
    }

    /* ---------- حرکت ---------- */
    function makeMove(edge) {
        if (!state || state.over || claimed(edge.type, edge.r, edge.c)) return;

        const player = state.turn;
        const color = PLAYER_COLORS[player];

        setClaimed(edge.type, edge.r, edge.c, true);
        if (state.owners && state.owners[edge.type] && state.owners[edge.type][edge.r]) {
            state.owners[edge.type][edge.r][edge.c] = player;
        }

        const el = edgeEl(edge.type, edge.r, edge.c);
        el.classList.add("claimed");
        el.style.setProperty("--edge-color", color);
        el.disabled = true;

        const done = adjacentBoxes(edge.type, edge.r, edge.c).filter(([br, bc]) =>
            state.boxes[br * BOXES + bc] === null && sidesOf(br, bc) === 4
        );

        done.forEach(([br, bc]) => {
            const bi = br * BOXES + bc;
            state.boxes[bi] = player;
            state.scores[player]++;

            const box = boxEls[br][bc];
            box.classList.add("claimed");
            box.style.background = color + "44";
            box.style.color = color;
            box.style.boxShadow = "inset 0 0 0 2px " + color + "55";
            box.textContent = ["●", "▲", "■", "★"][player % 4];
        });

        if (done.length) {
            log(names()[player] + " " + U.fa(done.length) + " خانه ساخت و دوباره بازی می‌کند.");
        } else {
            log(names()[player] + " یک خط کشید.");
        }

        if (!allEdges().length) {
            finish();
            return;
        }

        if (!done.length) {
            state.turn = (state.turn + 1) % names().length;
        }

        render();
        scheduleAi();
    }

    function scheduleAi() {
        if (!state || state.over) return;
        if (!isAi(state.turn)) return;

        state.busy = true;
        render();

        const run = state.run;
        setTimeout(() => {
            if (!state || state.run !== run || state.over) return;
            if (!isAi(state.turn)) return;

            const edge = aiChoose();
            state.busy = false;

            if (edge) makeMove(edge);
            else render();
        }, 620);
    }

    function finish() {
        state.over = true;
        state.busy = false;
        render();

        let best = -1;
        let winners = [];
        state.scores.forEach((s, i) => {
            if (s > best) {
                best = s;
                winners = [i];
            } else if (s === best) {
                winners.push(i);
            }
        });

        if (winners.length === 1) {
            const name = names()[winners[0]];
            statusEl.textContent = "🎉 " + name + " برنده شد با " + U.fa(best) + " خانه!";
            log("🏆 " + name + " برنده شد.");
            if (window.FX && winners[0] === 0) FX.celebrate();
        } else {
            statusEl.textContent = "مساوی! " + winners.map(i => names()[i]).join(" و ");
            log("بازی مساوی شد.");
        }

        turnEl.textContent = "بازی تمام شد";

        if (window.AppStats) {
            const outcome = winners.length > 1 ? "draw" : (winners[0] === 0 ? "win" : "loss");
            window.AppStats.record("dots", outcome, {
                mode: state.mode,
                level: state.level,
                duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                score: best,
                scoreLabel: U.fa(best) + " خانه",
                detail: winners.map(i => names()[i]).join(" و ") + " — " + U.fa(best) + " خانه"
            });
        }
    }

    /* ---------- رندر ---------- */
    function names() {
        return state ? state.playerNames : [];
    }

    function render() {
        if (!state) return;

        if (state.over) {
            turnEl.textContent = "بازی تمام شد";
        } else if (state.mode === "cpu") {
            turnEl.textContent = state.turn === 0 ? "نوبت شما" : "نوبت کامپیوتر";
        } else {
            turnEl.textContent = "نوبت " + names()[state.turn];
        }

        if (!state.over) {
            if (state.busy) statusEl.textContent = "کامپیوتر در حال فکر کردن...";
            else if (isAi(state.turn)) statusEl.textContent = "منتظر حرکت کامپیوتر بمان...";
            else statusEl.textContent = "یک خط بین دو نقطه بکش";
        }

        scoresEl.innerHTML = "";
        names().forEach((name, i) => {
            const row = document.createElement("div");
            row.className = "player-chip" + (state.turn === i && !state.over ? " current" : "");
            row.innerHTML =
                '<span class="chip-dot" style="background:' + PLAYER_COLORS[i] + '"></span>' +
                '<span class="grow">' + name + "</span>" +
                '<span class="chip-tag">خانه‌ها: ' + U.fa(state.scores[i]) + "</span>";
            scoresEl.appendChild(row);
        });

        boardEl.classList.toggle("locked", state.over || state.busy || isAi(state.turn));
    }

    function onEdge(type, r, c) {
        if (!state || state.over || state.busy) return;
        if (claimed(type, r, c)) return;
        if (isAi(state.turn)) return;

        makeMove({ type, r, c });
    }

    /* ---------- شروع ---------- */
    function newGame() {
        const conf = (window.AppSettings && AppSettings.dots) || { mode: "cpu", level: 2 };
        const count = playerCount(conf.mode);

        const playerNames = conf.mode === "cpu"
            ? ["شما", "کامپیوتر"]
            : Array.from({ length: count }, (_, i) => "بازیکن " + U.fa(i + 1));

        const oldRun = state ? state.run : 0;

        state = {
            h: Array.from({ length: BOXES + 1 }, () => new Array(BOXES).fill(false)),
            v: Array.from({ length: BOXES }, () => new Array(BOXES + 1).fill(false)),
            owners: {
                h: Array.from({ length: BOXES + 1 }, () => new Array(BOXES).fill(-1)),
                v: Array.from({ length: BOXES }, () => new Array(BOXES + 1).fill(-1))
            },
            boxes: new Array(BOXES * BOXES).fill(null),
            scores: new Array(playerNames.length).fill(0),
            playerNames,
            mode: conf.mode,
            level: conf.level,
            turn: 0,
            over: false,
            busy: false,
            startedAt: Date.now(),
            run: oldRun + 1
        };

        buildBoard();
        logEl.innerHTML = "";
        log("بازی جدید — یک خط بکشید.");
        render();
        scheduleAi();
    }

    newBtn.addEventListener("click", newGame);

    window.Games.dots = {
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
            const turnText = names()[state.turn] ? "نوبت " + names()[state.turn] : "";
            return {
                data: {
                    h: state.h.map(row => row.map(Boolean)),
                    v: state.v.map(row => row.map(Boolean)),
                    owners: {
                        h: state.owners.h.map(row => row.slice()),
                        v: state.owners.v.map(row => row.slice())
                    },
                    boxes: state.boxes.slice(),
                    scores: state.scores.slice(),
                    turn: state.turn,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: turnText + " · خانه‌ها " + state.scores.map(s => U.fa(s)).join("–")
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            const okGrid = (grid, rows, cols) => Array.isArray(grid) && grid.length === rows &&
                grid.every(row => Array.isArray(row) && row.length === cols && row.every(v => typeof v === "boolean"));
            if (!d || !okGrid(d.h, BOXES + 1, BOXES) || !okGrid(d.v, BOXES, BOXES + 1)) {
                throw new Error("ذخیرهٔ بازی نقطه‌ها معتبر نیست");
            }
            meta = meta || {};
            const mode = ["cpu", "duo", "trio", "quad"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const count = playerCount(mode);
            const playerNames = mode === "cpu"
                ? ["شما", "کامپیوتر"]
                : Array.from({ length: count }, (_, i) => "بازیکن " + U.fa(i + 1));

            const boxes = new Array(BOXES * BOXES).fill(null);
            if (Array.isArray(d.boxes)) {
                for (let i = 0; i < boxes.length; i++) {
                    const v = d.boxes[i];
                    if (Number.isInteger(v) && v >= 0 && v < count) boxes[i] = v;
                }
            }
            const scores = new Array(count).fill(0);
            if (Array.isArray(d.scores)) {
                for (let i = 0; i < count; i++) {
                    const v = Math.trunc(Number(d.scores[i]));
                    scores[i] = Number.isFinite(v) && v >= 0 ? Math.min(BOXES * BOXES, v) : 0;
                }
            }
            const ownerOf = (type, r, c) => {
                const grid = d.owners && d.owners[type];
                const v = grid && grid[r] ? grid[r][c] : -1;
                return Number.isInteger(v) && v >= 0 && v < count ? v : -1;
            };
            const owners = {
                h: Array.from({ length: BOXES + 1 }, (_, r) => Array.from({ length: BOXES }, (_, c) => (d.h[r][c] ? ownerOf("h", r, c) : -1))),
                v: Array.from({ length: BOXES }, (_, r) => Array.from({ length: BOXES + 1 }, (_, c) => (d.v[r][c] ? ownerOf("v", r, c) : -1)))
            };
            let turn = Math.trunc(Number(d.turn));
            if (!Number.isFinite(turn) || turn < 0 || turn >= count) turn = 0;
            const oldRun = state ? state.run : 0;

            state = {
                h: d.h.map(row => row.slice()),
                v: d.v.map(row => row.slice()),
                owners: owners,
                boxes: boxes,
                scores: scores,
                playerNames: playerNames,
                mode: mode,
                level: level,
                turn: turn,
                over: false,
                busy: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: oldRun + 1
            };

            buildBoard();
            /* بازسازی خط‌ها و خانه‌های کشیده‌شده روی تخته */
            for (let r = 0; r <= BOXES; r++) {
                for (let c = 0; c < BOXES; c++) {
                    if (!state.h[r][c]) continue;
                    const el = hEls[r][c];
                    const owner = owners.h[r][c];
                    el.classList.add("claimed");
                    el.style.setProperty("--edge-color", owner >= 0 ? PLAYER_COLORS[owner] : "rgba(255,255,255,.7)");
                    el.disabled = true;
                }
            }
            for (let r = 0; r < BOXES; r++) {
                for (let c = 0; c <= BOXES; c++) {
                    if (!state.v[r][c]) continue;
                    const el = vEls[r][c];
                    const owner = owners.v[r][c];
                    el.classList.add("claimed");
                    el.style.setProperty("--edge-color", owner >= 0 ? PLAYER_COLORS[owner] : "rgba(255,255,255,.7)");
                    el.disabled = true;
                }
            }
            state.boxes.forEach((owner, i) => {
                if (owner === null) return;
                const br = Math.floor(i / BOXES);
                const bc = i % BOXES;
                const color = PLAYER_COLORS[owner];
                const box = boxEls[br][bc];
                box.classList.add("claimed");
                box.style.background = color + "44";
                box.style.color = color;
                box.style.boxShadow = "inset 0 0 0 2px " + color + "55";
                box.textContent = ["●", "▲", "■", "★"][owner % 4];
            });

            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت.");
            render();
            scheduleAi();
        }
    };
})();
