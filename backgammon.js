/* ======================= تخته نرد ======================= */
(function () {
    "use strict";

    const boardEl = document.getElementById("bgBoard");
    const turnEl = document.getElementById("bgTurn");
    const statusEl = document.getElementById("bgStatus");
    const diceEl = document.getElementById("bgDice");
    const rollBtn = document.getElementById("bgRoll");
    const offBtn = document.getElementById("bgOffBtn");
    const newBtn = document.getElementById("bgNew");
    const barWEl = document.getElementById("bgBarW");
    const barBEl = document.getElementById("bgBarB");
    const offWEl = document.getElementById("bgOffW");
    const offBEl = document.getElementById("bgOffB");
    const logEl = document.getElementById("bgLog");

    const COLOR_NAME = { w: "سفید", b: "سیاه" };
    const other = c => (c === "w" ? "b" : "w");
    const sign = c => (c === "w" ? 1 : -1);

    let state = null;
    let built = false;
    let turnTimer = 0;
    const points = [];          // عنصر ۲۴ خانه
    let barWhalf, barBhalf;

    function clearTurnTimer() {
        if (turnTimer) {
            clearTimeout(turnTimer);
            turnTimer = 0;
        }
    }

    function scheduleEndTurn(ms) {
        clearTurnTimer();
        const run = state.run;
        turnTimer = setTimeout(() => {
            turnTimer = 0;
            if (state && state.run === run && !state.over) endTurn();
        }, ms);
    }

    /* ---------- منطق ---------- */
    function countAt(st, i, color) {
        const v = st.points[i];
        return v * sign(color) > 0 ? Math.abs(v) : 0;
    }

    function canLand(st, i, color) {
        const v = st.points[i];
        if (v === 0) return true;
        if (v * sign(color) > 0) return true;
        return Math.abs(v) === 1;
    }

    function allInHome(st, color) {
        if (st.bar[color] > 0) return false;
        const [a, b] = color === "w" ? [0, 5] : [18, 23];
        let n = 0;
        for (let i = a; i <= b; i++) n += countAt(st, i, color);
        return n === 15 - st.off[color];
    }

    function hasCheckersAbove(st, color, i) {
        const dir = color === "w" ? 1 : -1;   // جهت حرکت به سمت خانه‌های دورتر از خانهٔ خودی
        for (let j = i + dir; j >= 0 && j < 24; j += dir) {
            if (countAt(st, j, color) > 0) return true;
        }
        return false;
    }

    function movesForDie(st, color, die) {
        const res = [];

        if (st.bar[color] > 0) {
            const to = color === "w" ? 24 - die : die - 1;
            if (canLand(st, to, color)) res.push({ from: "bar", to, die });
            return res;
        }

        const dir = color === "w" ? -1 : 1;
        const canOff = allInHome(st, color);

        for (let i = 0; i < 24; i++) {
            if (countAt(st, i, color) === 0) continue;
            const to = i + dir * die;

            if (to >= 0 && to < 24) {
                if (canLand(st, to, color)) res.push({ from: i, to, die });
                continue;
            }

            if (!canOff) continue;

            if (color === "w") {
                const p = i + 1;
                if (die === p || (die > p && !hasCheckersAbove(st, color, i))) {
                    res.push({ from: i, to: -1, die });
                }
            } else {
                const dist = 24 - i;
                if (die === dist || (die > dist && !hasCheckersAbove(st, color, i))) {
                    res.push({ from: i, to: -1, die });
                }
            }
        }

        return res;
    }

    function legalMovesFor(st, color, from) {
        const dice = [...new Set(st.remaining)];
        const out = [];
        for (const die of dice) {
            for (const m of movesForDie(st, color, die)) {
                const source = m.from === "bar" ? "bar" : m.from;
                if (source === from) out.push(m);
            }
        }
        return out;
    }

    function anyMoveExists(st, color) {
        if (!st.remaining.length) return false;
        return [...new Set(st.remaining)].some(d => movesForDie(st, color, d).length > 0);
    }

    function applyMove(st, mv) {
        const color = st.turn;
        const s = sign(color);
        let hit = false;

        if (mv.from === "bar") {
            st.bar[color]--;
        } else {
            st.points[mv.from] -= s;
        }

        if (mv.to === -1) {
            st.off[color]++;
        } else {
            const v = st.points[mv.to];
            if (v !== 0 && v * s < 0 && Math.abs(v) === 1) {
                st.points[mv.to] = 0;
                st.bar[other(color)]++;
                hit = true;
            }
            st.points[mv.to] += s;
        }

        const k = st.remaining.indexOf(mv.die);
        if (k >= 0) st.remaining.splice(k, 1);

        return hit;
    }

    /* ---------- هوش مصنوعی ---------- */
    function cloneBg(st) {
        return {
            points: st.points.slice(),
            bar: Object.assign({}, st.bar),
            off: Object.assign({}, st.off),
            turn: st.turn,
            dice: st.dice.slice(),
            remaining: st.remaining.slice(),
            rolled: st.rolled,
            selected: null,
            moves: [],
            over: false
        };
    }

    function bgEval(st) {
        let score = 0;

        score += (st.off.b - st.off.w) * 120;
        score += (st.bar.w - st.bar.b) * 70;

        let blackPips = 0;
        let whitePips = 0;

        for (let i = 0; i < 24; i++) {
            const v = st.points[i];
            if (v < 0) {
                blackPips += (-v) * (24 - i);
                if (v === -1) score -= 9;
                if (v <= -2) score += 5;
            } else if (v > 0) {
                whitePips += v * (i + 1);
                if (v === 1) score += 9;
                if (v >= 2) score -= 5;
            }
        }

        score += (whitePips - blackPips) * 0.6;

        for (let i = 18; i < 24; i++) {
            if (st.points[i] <= -2) score += 6;
        }

        return score;
    }

    function cpuChooseMove() {
        const color = "b";
        const dice = [...new Set(state.remaining)];
        const moves = [];

        for (const die of dice) {
            moves.push(...movesForDie(state, color, die));
        }

        if (!moves.length) return null;
        if (state.level === 1) return U.pick(moves);

        const scored = moves.map(m => {
            const copy = cloneBg(state);
            copy.turn = color;
            applyMove(copy, m);
            return { m, score: bgEval(copy) };
        }).sort((a, b) => b.score - a.score);

        if (state.level === 2) {
            if (Math.random() < 0.2 && scored.length > 2) {
                return U.pick(scored.slice(0, 3)).m;
            }
            return scored[0].m;
        }

        let best = scored[0].m;
        let bestScore = -Infinity;

        for (const item of scored) {
            const first = cloneBg(state);
            first.turn = color;
            applyMove(first, item.m);

            let value = bgEval(first);

            if (first.remaining.length) {
                let followBest = -Infinity;
                for (const die of [...new Set(first.remaining)]) {
                    for (const m2 of movesForDie(first, color, die)) {
                        const second = cloneBg(first);
                        second.turn = color;
                        applyMove(second, m2);
                        followBest = Math.max(followBest, bgEval(second));
                    }
                }
                if (followBest > -Infinity) value = followBest;
            }

            if (value > bestScore) {
                bestScore = value;
                best = item.m;
            }
        }

        return best;
    }

    /* ---------- وضعیت ---------- */
    function freshState() {
        const conf = (window.AppSettings && AppSettings.bg) || { mode: "cpu", level: 2 };

        const st = {
            points: new Array(24).fill(0),
            bar: { w: 0, b: 0 },
            off: { w: 0, b: 0 },
            turn: "w",
            mode: conf.mode,
            level: conf.level,
            dice: [],
            remaining: [],
            rolled: false,
            selected: null,
            moves: [],
            over: false,
            busy: false,
            startedAt: Date.now(),
            run: 0
        };

        st.points[23] = 2;   // سفید: خانه ۲۴
        st.points[12] = 5;   // خانه ۱۳
        st.points[7] = 3;    // خانه ۸
        st.points[5] = 5;    // خانه ۶

        st.points[0] = -2;   // سیاه: خانه ۱
        st.points[11] = -5;  // خانه ۱۲
        st.points[16] = -3;  // خانه ۱۷
        st.points[18] = -5;  // خانه ۱۹

        return st;
    }

    /* ---------- ساخت تخته ---------- */
    function makePoint(index, row) {
        const el = document.createElement("div");
        el.className = "point " + (row === 1 ? "top" : "bottom");
        el.dataset.index = String(index);
        el.style.gridRow = String(row);
        el.innerHTML = '<span class="num">' + U.fa(index + 1) + '</span>' +
            '<div class="stack"></div>';
        el.addEventListener("click", () => onPointClick(index));
        points[index] = el;
        return el;
    }

    function buildBoard() {
        if (built) return;
        boardEl.innerHTML = "";

        const topLeft = [12, 13, 14, 15, 16, 17];
        const topRight = [18, 19, 20, 21, 22, 23];
        const bottomLeft = [11, 10, 9, 8, 7, 6];
        const bottomRight = [5, 4, 3, 2, 1, 0];

        topLeft.forEach((idx, k) => {
            const el = makePoint(idx, 1);
            el.style.gridColumn = String(k + 1);
            boardEl.appendChild(el);
        });

        const bar = document.createElement("div");
        bar.className = "bg-bar";
        bar.innerHTML =
            '<div class="bar-half b" data-side="b"><span class="bar-label">سیاه</span></div>' +
            '<div class="bar-half w" data-side="w"><span class="bar-label">سفید</span></div>';
        boardEl.appendChild(bar);
        barBhalf = bar.querySelector(".bar-half.b");
        barWhalf = bar.querySelector(".bar-half.w");
        barBhalf.addEventListener("click", () => onBarClick("b"));
        barWhalf.addEventListener("click", () => onBarClick("w"));

        topRight.forEach((idx, k) => {
            const el = makePoint(idx, 1);
            el.style.gridColumn = String(k + 8);
            boardEl.appendChild(el);
        });

        bottomLeft.forEach((idx, k) => {
            const el = makePoint(idx, 2);
            el.style.gridColumn = String(k + 1);
            boardEl.appendChild(el);
        });

        bottomRight.forEach((idx, k) => {
            const el = makePoint(idx, 2);
            el.style.gridColumn = String(k + 8);
            boardEl.appendChild(el);
        });

        built = true;
    }

    /* ---------- رندر ---------- */
    function checkerEl(color, small) {
        const d = document.createElement("div");
        d.className = "checker " + color + (small ? " small" : "");
        return d;
    }

    function fillStack(stack, color, n, cap) {
        stack.innerHTML = "";
        const max = cap || 5;
        for (let i = 0; i < Math.min(n, max); i++) {
            stack.appendChild(checkerEl(color));
        }
        if (n > max) {
            const badge = document.createElement("span");
            badge.className = "count-badge";
            badge.textContent = U.fa(n);
            stack.parentElement.appendChild(badge);
        }
    }

    function clearBadges() {
        boardEl.querySelectorAll(".count-badge").forEach(b => b.remove());
    }

    function render() {
        buildBoard();
        clearBadges();

        for (let i = 0; i < 24; i++) {
            const el = points[i];
            const stack = el.querySelector(".stack");
            const v = state.points[i];
            const n = Math.abs(v);

            el.classList.remove("legal", "selected");

            if (n === 0) {
                stack.innerHTML = "";
            } else {
                fillStack(stack, v > 0 ? "w" : "b", n);
            }

            if (state.selected === i) el.classList.add("selected");
            if (state.moves.some(m => m.to === i)) el.classList.add("legal");
            if (state.moves.some(m => m.from === i) && state.moves.length) {
                // منبع انتخاب‌شده
            }
        }

        /* میله */
        barWhalf.classList.toggle("legal", state.selected === "bar" && state.turn === "w");
        barBhalf.classList.toggle("legal", state.selected === "bar" && state.turn === "b");
        const wBarStack = barWhalf.querySelectorAll(".checker");
        wBarStack.forEach(c => c.remove());
        for (let i = 0; i < Math.min(state.bar.w, 5); i++) {
            barWhalf.appendChild(checkerEl("w"));
        }
        const bBarStack = barBhalf.querySelectorAll(".checker");
        bBarStack.forEach(c => c.remove());
        for (let i = 0; i < Math.min(state.bar.b, 5); i++) {
            barBhalf.appendChild(checkerEl("b"));
        }

        /* تاس‌ها */
        diceEl.innerHTML = "";
        if (!state.rolled) {
            diceEl.innerHTML = '<span class="muted" style="font-size:.85rem">تاس نریخته</span>';
        } else {
            state.remaining.forEach(d => {
                const die = document.createElement("div");
                die.className = "die";
                die.textContent = U.fa(d);
                diceEl.appendChild(die);
            });
            if (!state.remaining.length) {
                diceEl.innerHTML = '<span class="muted" style="font-size:.85rem">تاس‌ها تمام شد</span>';
            }
        }

        turnEl.textContent = state.over
            ? "بازی تمام شد"
            : (state.turn === "w"
                ? (state.mode === "cpu" ? "نوبت شما (سفید)" : "نوبت سفید")
                : (state.mode === "cpu" ? "نوبت کامپیوتر (سیاه)" : "نوبت سیاه"));

        barWEl.textContent = U.fa(state.bar.w);
        barBEl.textContent = U.fa(state.bar.b);
        offWEl.textContent = U.fa(state.off.w);
        offBEl.textContent = U.fa(state.off.b);

        rollBtn.disabled = state.over || state.rolled || state.busy ||
            (state.mode === "cpu" && state.turn === "b");

        const canBearOff = !state.over && !state.busy && state.selected !== null &&
            state.moves.some(m => m.to === -1) &&
            !(state.mode === "cpu" && state.turn === "b");
        offBtn.disabled = !canBearOff;
        offBtn.textContent = canBearOff ? "خروج مهره از تخته" : "خروج مهره";

        if (!state.over) {
            if (state.busy) {
                statusEl.textContent = "کامپیوتر در حال بازی است...";
            } else if (!state.rolled) {
                statusEl.textContent = state.mode === "cpu" && state.turn === "b"
                    ? "کامپیوتر تاس می‌ریزد..."
                    : "نوبت " + (state.turn === "w" ? (state.mode === "cpu" ? "شما" : "سفید") : "سیاه") + " — تاس بریزید";
            } else if (state.selected === null) {
                statusEl.textContent = state.bar[state.turn] > 0
                    ? "مهره‌های روی میله را وارد کنید"
                    : "یک مهره انتخاب کنید";
            } else {
                statusEl.textContent = "یک خانه سبز را انتخاب کنید";
            }
        }
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 30) logEl.removeChild(logEl.lastChild);
    }

    /* ---------- تعامل ---------- */
    function selectSource(from) {
        const moves = legalMovesFor(state, state.turn, from);
        if (!moves.length) {
            state.selected = null;
            state.moves = [];
            statusEl.textContent = "برای این مهره حرکت قانونی وجود ندارد";
            render();
            return;
        }
        state.selected = from;
        state.moves = moves;
        render();
    }

    function onPointClick(i) {
        if (!state || state.over || !state.rolled || state.busy) return;
        if (state.mode === "cpu" && state.turn === "b") return;

        if (state.selected !== null) {
            const mv = state.moves.find(m => m.to === i);
            if (mv) {
                doMove(mv);
                return;
            }
        }

        if (countAt(state, i, state.turn) > 0 && state.remaining.length) {
            if (state.selected === i) {
                state.selected = null;
                state.moves = [];
                render();
            } else {
                selectSource(i);
            }
        } else {
            state.selected = null;
            state.moves = [];
            render();
        }
    }

    function onBarClick(side) {
        if (!state || state.over || !state.rolled || state.busy) return;
        if (state.mode === "cpu" && state.turn === "b") return;
        if (side !== state.turn || state.bar[state.turn] === 0) return;
        selectSource("bar");
    }

    function doMove(mv, fromCpu) {
        const color = state.turn;
        const hit = applyMove(state, mv);
        state.selected = null;
        state.moves = [];

        const name = COLOR_NAME[color];

        if (mv.to === -1) {
            log(name + " یک مهره را بیرون برد (" + U.fa(state.off[color]) + "/۱۵).");
        } else if (hit) {
            log(name + " مهره حریف را زد و به میله فرستاد!");
        } else if (mv.from === "bar") {
            log(name + " مهره‌اش را از میله وارد کرد.");
        }

        render();

        if (state.off[color] === 15) {
            win(color);
            return "end";
        }

        if (!state.remaining.length) {
            if (fromCpu) return "end";
            scheduleEndTurn(250);
            return "wait";
        }

        if (!anyMoveExists(state, color)) {
            log(name + " حرکت قانونی دیگری ندارد؛ نوبت عوض می‌شود.");
            if (fromCpu) return "end";
            scheduleEndTurn(700);
            return "wait";
        }

        if (!fromCpu) {
            statusEl.textContent = "تاس باقی‌مانده: " + state.remaining.map(U.fa).join(" و ");
        }
        return "continue";
    }

    function endTurn() {
        if (!state || state.over) return;
        state.turn = other(state.turn);
        state.dice = [];
        state.remaining = [];
        state.rolled = false;
        state.selected = null;
        state.moves = [];
        state.busy = false;
        log("نوبت " + COLOR_NAME[state.turn] + " شد.");
        render();

        if (state.mode === "cpu" && state.turn === "b") {
            clearTurnTimer();
            const run = state.run;
            turnTimer = setTimeout(() => {
                turnTimer = 0;
                if (state && state.run === run && state.turn === "b" && !state.over) cpuPlay();
            }, 400);
        }
    }

    function win(color) {
        state.over = true;
        state.busy = false;
        render();
        statusEl.textContent = "🎉 " + COLOR_NAME[color] + " برنده شد!";
        turnEl.textContent = COLOR_NAME[color] + " برنده شد";
        log("🏆 " + COLOR_NAME[color] + " همه مهره‌ها را بیرون برد و برنده شد.");
        if (window.FX) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("bg", color === "w" ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                detail: COLOR_NAME[color] + " برنده شد"
            });
        }
    }

    function doRoll() {
        const d1 = U.rnd(6) + 1;
        const d2 = U.rnd(6) + 1;

        state.dice = [d1, d2];
        state.remaining = d1 === d2 ? [d1, d1, d1, d1] : [d1, d2];
        state.rolled = true;
        state.selected = null;
        state.moves = [];

        log(COLOR_NAME[state.turn] + " تاس ریخت: " + U.fa(d1) + " و " + U.fa(d2) +
            (d1 === d2 ? " (دوتایی!)" : ""));

        render();
        return anyMoveExists(state, state.turn);
    }

    function roll() {
        if (!state || state.over || state.busy || state.rolled) return;
        if (state.mode === "cpu" && state.turn === "b") return;

        if (!doRoll()) {
            log(COLOR_NAME[state.turn] + " هیچ حرکتی ندارد؛ نوبت عوض می‌شود.");
            scheduleEndTurn(900);
        }
    }

    async function cpuPlay() {
        if (!state || state.mode !== "cpu" || state.turn !== "b" || state.over || state.busy) return;

        state.busy = true;
        const run = state.run;
        render();

        /* اگر نوبت کامپیوتر با تاس ریخته‌شده ذخیره شده باشد، دوباره تاس نمی‌ریزد */
        if (!state.rolled) {
            await U.sleep(650);
            if (run !== state.run || state.turn !== "b" || state.over) return;

            if (!doRoll()) {
                log("کامپیوتر حرکتی ندارد؛ نوبت شما می‌شود.");
                state.busy = false;
                endTurn();
                return;
            }

            await U.sleep(500);
        }

        if (run !== state.run || state.over) return;

        while (run === state.run && !state.over && state.rolled && state.turn === "b") {
            const mv = cpuChooseMove();
            if (!mv) break;

            const result = doMove(mv, true);
            if (result === "end") {
                state.busy = false;
                endTurn();
                return;
            }

            await U.sleep(520);
        }

        if (run !== state.run || state.over) return;

        state.busy = false;
        if (state.rolled) endTurn();
    }

    function newGame() {
        clearTurnTimer();
        const oldRun = state ? state.run : 0;
        state = freshState();
        state.run = oldRun + 1;
        logEl.innerHTML = "";
        log("بازی جدید — سفید شروع می‌کند.");
        render();
    }

    rollBtn.addEventListener("click", roll);
    offBtn.addEventListener("click", () => {
        if (!state || state.over || state.busy) return;
        if (state.mode === "cpu" && state.turn === "b") return;
        const mv = state.moves.find(m => m.to === -1);
        if (mv) doMove(mv);
    });
    newBtn.addEventListener("click", newGame);

    window.Games.bg = {
        start() {
            newGame();
        },
        stop() {
            clearTurnTimer();
            if (state) {
                state.run++;
                state.busy = false;
            }
        },
        save() {
            if (!state || state.over) return null;
            const turnText = state.mode === "cpu"
                ? (state.turn === "w" ? "نوبت شما" : "نوبت کامپیوتر")
                : "نوبت " + COLOR_NAME[state.turn];
            return {
                data: {
                    points: state.points.slice(),
                    bar: { w: state.bar.w, b: state.bar.b },
                    off: { w: state.off.w, b: state.off.b },
                    turn: state.turn,
                    dice: state.dice.slice(),
                    remaining: state.remaining.slice(),
                    rolled: !!state.rolled,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: turnText + " · خارج‌شده " + U.fa(state.off.w) + "–" + U.fa(state.off.b)
                }
            };
        },
        resume(data, meta) {
            if (!state) state = freshState();
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.points) || d.points.length !== 24) {
                throw new Error("ذخیرهٔ تخته نرد معتبر نیست");
            }
            clearTurnTimer();
            state.run++;

            const toDie = v => {
                const n = Math.trunc(Number(v));
                return n >= 1 && n <= 6 ? n : 0;
            };
            const count = (v, max) => {
                const n = Math.trunc(Number(v));
                return Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
            };
            meta = meta || {};
            state.points = d.points.map(v => {
                const n = Math.trunc(Number(v));
                return Number.isFinite(n) ? Math.max(-15, Math.min(15, n)) : 0;
            });
            state.bar = { w: count(d.bar && d.bar.w, 15), b: count(d.bar && d.bar.b, 15) };
            state.off = { w: count(d.off && d.off.w, 15), b: count(d.off && d.off.b, 15) };
            state.turn = d.turn === "b" ? "b" : "w";
            state.mode = meta.mode === "duo" ? "duo" : "cpu";
            state.level = Number.isInteger(meta.level) && meta.level >= 1 && meta.level <= 3 ? meta.level : state.level;
            state.dice = (Array.isArray(d.dice) ? d.dice.map(toDie) : []).filter(Boolean).slice(0, 4);
            state.remaining = (Array.isArray(d.remaining) ? d.remaining.map(toDie) : []).filter(Boolean).slice(0, 4);
            state.rolled = !!d.rolled && state.remaining.length > 0;
            if (!state.rolled) {
                state.dice = [];
                state.remaining = [];
            }
            state.selected = null;
            state.moves = [];
            state.busy = false;
            state.over = false;
            state.startedAt = Number.isFinite(d.startedAt) ? d.startedAt : state.startedAt;
            log("بازی ذخیره‌شده ادامه یافت — نوبت " + COLOR_NAME[state.turn] + ".");
            render();

            if (state.mode === "cpu" && state.turn === "b") {
                const run = state.run;
                turnTimer = setTimeout(() => {
                    turnTimer = 0;
                    if (state && state.run === run && state.turn === "b" && !state.over) cpuPlay();
                }, 550);
            } else if (state.rolled && !anyMoveExists(state, state.turn)) {
                scheduleEndTurn(750);
            }
        }
    };
})();
