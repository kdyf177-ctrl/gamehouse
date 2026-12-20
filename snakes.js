/* ======================= مار و پله ======================= */
(function () {
    "use strict";

    const LADDERS = { 1: 38, 4: 14, 9: 31, 21: 42, 28: 84, 36: 44, 51: 67, 71: 91, 80: 100 };
    const SNAKES = { 16: 6, 47: 26, 49: 11, 56: 53, 62: 18, 64: 60, 87: 24, 93: 73, 95: 75, 98: 78 };
    const FACES = ["۱", "۲", "۳", "۴", "۵", "۶"];

    const boardEl = document.getElementById("snakesBoard");
    const diceEl = document.getElementById("snakesDice");
    const rollBtn = document.getElementById("snakesRoll");
    const turnEl = document.getElementById("snakesTurn");
    const p1Row = document.getElementById("snakesP1");
    const p2Row = document.getElementById("snakesP2");
    const p1Name = document.getElementById("snakesP1Name");
    const p2Name = document.getElementById("snakesP2Name");
    const p1Pos = document.getElementById("snakesP1Pos");
    const p2Pos = document.getElementById("snakesP2Pos");
    const logEl = document.getElementById("snakesLog");
    const newBtn = document.getElementById("snakesNew");

    let state = null;
    let cells = [];
    let built = false;

    function names() {
        return state && state.mode === "cpu" ? ["شما", "کامپیوتر"] : ["بازیکن ۱", "بازیکن ۲"];
    }

    function isHuman(player) {
        return state.mode === "duo" || player === 0;
    }

    function buildBoard() {
        if (built) return;
        boardEl.innerHTML = "";
        cells = new Array(101).fill(null);

        for (let r = 9; r >= 0; r--) {
            for (let i = 0; i < 10; i++) {
                const num = (r % 2 === 0) ? (r * 10 + i + 1) : (r * 10 + (10 - i));
                const cell = document.createElement("div");
                cell.className = "cell " + (num % 2 === 0 ? "even" : "odd");

                if (num === 1) cell.classList.add("start");
                if (num === 100) cell.classList.add("finish");
                if (LADDERS[num]) cell.classList.add("ladder");
                if (SNAKES[num]) cell.classList.add("snake");

                let mark = "";
                if (LADDERS[num]) mark = '<span class="mark">🪜 ' + U.fa(LADDERS[num]) + "</span>";
                else if (SNAKES[num]) mark = '<span class="mark">🐍 ' + U.fa(SNAKES[num]) + "</span>";
                else if (num === 100) mark = '<span class="mark">🏁</span>';

                cell.innerHTML = "<span>" + U.fa(num) + "</span>" +
                    mark + '<div class="tokens"></div>';

                boardEl.appendChild(cell);
                cells[num] = cell;
            }
        }
        built = true;
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 26) logEl.removeChild(logEl.lastChild);
    }

    function posText(p) {
        return p === 0 ? "شروع" : "خانه " + U.fa(p);
    }

    function render() {
        for (let n = 1; n <= 100; n++) {
            cells[n].querySelector(".tokens").innerHTML = "";
            cells[n].classList.remove("active-player");
        }

        for (let p = 0; p < 2; p++) {
            const pos = state.p[p];
            if (pos >= 1 && pos <= 100) {
                const dot = document.createElement("span");
                dot.className = "token p" + (p + 1);
                cells[pos].querySelector(".tokens").appendChild(dot);
            }
        }

        const activePos = state.p[state.turn];
        if (activePos >= 1 && activePos <= 100 && !state.over) {
            cells[activePos].classList.add("active-player");
        }

        p1Pos.textContent = posText(state.p[0]);
        p2Pos.textContent = posText(state.p[1]);
        p1Row.classList.toggle("current", state.turn === 0 && !state.over);
        p2Row.classList.toggle("current", state.turn === 1 && !state.over);

        turnEl.textContent = state.over ? "بازی تمام شد" : "نوبت " + names()[state.turn];
        rollBtn.disabled = state.busy || state.over || !isHuman(state.turn);
    }

    function diceFor(player) {
        if (state.mode === "cpu" && player === 1) {
            if (state.level === 1) return U.rnd(4) + 1;
            if (state.level === 3) return U.rnd(4) + 3;
        }
        return U.rnd(6) + 1;
    }

    async function playTurn(player) {
        if (!state || state.over || state.busy) return;
        if (state.turn !== player) return;

        state.busy = true;
        const run = state.run;
        render();

        for (let k = 0; k < 9; k++) {
            diceEl.innerHTML = U.dieHTML(U.rnd(6) + 1);
            await U.sleep(55);
            if (run !== state.run) return;
        }

        const die = diceFor(player);
        diceEl.innerHTML = U.dieHTML(die);
        log(names()[player] + " تاس " + U.fa(die) + " آورد.");

        const from = state.p[player];
        const target = from + die;

        if (target > 100) {
            log(names()[player] + " برای رسیدن به ۱۰۰ باید دقیقاً " +
                U.fa(100 - from) + " بیاورد؛ نوبتش سوخت.");
            await U.sleep(500);
            if (run !== state.run) return;
            endTurn(player);
            return;
        }

        for (let pos = from + 1; pos <= target; pos++) {
            state.p[player] = pos;
            render();
            await U.sleep(130);
            if (run !== state.run) return;
        }

        const landed = state.p[player];

        if (LADDERS[landed]) {
            await U.sleep(320);
            if (run !== state.run) return;
            state.p[player] = LADDERS[landed];
            log("🪜 پله! " + names()[player] + " از خانه " + U.fa(landed) +
                " به " + U.fa(state.p[player]) + " رفت.");
            render();
            await U.sleep(380);
            if (run !== state.run) return;
        } else if (SNAKES[landed]) {
            await U.sleep(320);
            if (run !== state.run) return;
            state.p[player] = SNAKES[landed];
            log("🐍 مار! " + names()[player] + " از خانه " + U.fa(landed) +
                " به " + U.fa(state.p[player]) + " سقوط کرد.");
            render();
            await U.sleep(380);
            if (run !== state.run) return;
        }

        if (state.p[player] === 100) {
            win(player);
            return;
        }

        endTurn(player);
    }

    function endTurn(player) {
        if (state.over) return;
        state.turn = 1 - player;
        state.busy = false;
        render();

        if (state.mode === "cpu" && state.turn === 1) {
            const run = state.run;
            setTimeout(() => {
                if (run === state.run && state.turn === 1 && !state.over) playTurn(1);
            }, 650);
        }
    }

    function win(player) {
        state.over = true;
        state.busy = false;
        render();
        diceEl.textContent = "🏆";
        log("🎉 " + names()[player] + " برنده شد!");
        turnEl.textContent = names()[player] + " برنده شد";
        if (window.FX) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("snakes", player === 0 ? "win" : "loss", {
                mode: state.mode,
                level: state.level,
                duration: state.startedAt ? (Date.now() - state.startedAt) / 1000 : 0,
                detail: names()[player] + " برنده شد"
            });
        }
    }

    function newGame() {
        const conf = (window.AppSettings && AppSettings.snakes) || { mode: "cpu", level: 2 };
        if (state) state.run++;
        buildBoard();

        state = {
            p: [0, 0],
            turn: 0,
            mode: conf.mode,
            level: conf.level,
            busy: false,
            over: false,
            startedAt: Date.now(),
            run: (state ? state.run : 0) + 1
        };

        p1Name.textContent = names()[0];
        p2Name.textContent = names()[1];

        diceEl.innerHTML = "🎲";
        logEl.innerHTML = "";
        log("بازی جدید شروع شد. نوبت " + names()[0] + " است.");
        render();
    }

    rollBtn.addEventListener("click", () => {
        if (!state || state.over || state.busy) return;
        if (!isHuman(state.turn)) return;
        playTurn(state.turn);
    });

    newBtn.addEventListener("click", newGame);

    window.Games.snakes = {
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
            const turnText = names()[state.turn];
            return {
                data: {
                    p: state.p.slice(),
                    turn: state.turn,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "نوبت " + turnText + " · " + posText(state.p[0]) + " / " + posText(state.p[1])
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.p) || d.p.length !== 2) {
                throw new Error("ذخیرهٔ مار و پله معتبر نیست");
            }
            const p = d.p.map(v => {
                const n = Math.trunc(Number(v));
                return Number.isFinite(n) ? Math.max(0, Math.min(100, n)) : 0;
            });
            if (p[0] >= 100 || p[1] >= 100) throw new Error("ذخیرهٔ مار و پله معتبر نیست");
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            buildBoard();
            const turn = d.turn === 1 ? 1 : 0;
            const prevRun = state ? state.run : 0;
            state = {
                p: p,
                turn: turn,
                mode: mode,
                level: level,
                busy: false,
                over: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };
            p1Name.textContent = names()[0];
            p2Name.textContent = names()[1];
            diceEl.innerHTML = "🎲";
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — نوبت " + names()[turn] + ".");
            render();
            if (state.mode === "cpu" && state.turn === 1) {
                const run = state.run;
                setTimeout(() => {
                    if (state && state.run === run && state.turn === 1 && !state.over) playTurn(1);
                }, 700);
            }
        }
    };
})();
