/* ======================= سنگ کاغذ قیچی ======================= */
(function () {
    "use strict";

    const MOVES = {
        rock: { label: "سنگ", emoji: "🪨" },
        paper: { label: "کاغذ", emoji: "📄" },
        scissors: { label: "قیچی", emoji: "✂️" }
    };
    const ORDER = ["rock", "paper", "scissors"];
    const BEATS = { rock: "scissors", paper: "rock", scissors: "paper" };
    const COUNTER = { rock: "paper", paper: "scissors", scissors: "rock" };
    const TARGET = 3;

    const arenaEl = document.getElementById("rpsArena");
    const card1El = document.getElementById("rpsCard1");
    const card2El = document.getElementById("rpsCard2");
    const name1El = document.getElementById("rpsName1");
    const name2El = document.getElementById("rpsName2");
    const choice1El = document.getElementById("rpsChoice1");
    const choice2El = document.getElementById("rpsChoice2");
    const dots1El = document.getElementById("rpsDots1");
    const dots2El = document.getElementById("rpsDots2");
    const wins1El = document.getElementById("rpsWins1");
    const wins2El = document.getElementById("rpsWins2");
    const turnEl = document.getElementById("rpsTurn");
    const statusEl = document.getElementById("rpsStatus");
    const metaEl = document.getElementById("rpsMeta");
    const logEl = document.getElementById("rpsLog");
    const newBtn = document.getElementById("rpsNew");
    const moveBtns = Array.from(document.querySelectorAll(".rps-btn"));

    let game = null;
    let names = ["شما", "کامپیوتر"];
    let seq = 0;

    function addLog(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 10) logEl.removeChild(logEl.lastChild);
    }

    /* ---------- هوش مصنوعی ---------- */
    function cpuPick() {
        if (!game) return U.pick(ORDER);
        const hist = game.history;
        if (game.level <= 1 || !hist.length) return U.pick(ORDER);

        const last = hist[hist.length - 1];
        if (game.level === 2) {
            return Math.random() < 0.55 ? COUNTER[last] : U.pick(ORDER);
        }

        const weights = { rock: 0, paper: 0, scissors: 0 };
        hist.forEach((m, i) => {
            weights[m] += i === hist.length - 1 ? 2 : 1;
        });
        let max = 0;
        ORDER.forEach(m => { if (weights[m] > max) max = weights[m]; });
        const top = ORDER.filter(m => weights[m] === max);
        const predicted = U.pick(top);
        return Math.random() < 0.8 ? COUNTER[predicted] : U.pick(ORDER);
    }

    /* ---------- جریان بازی ---------- */
    function render() {
        if (!game) return;

        const reveal = game.phase === "reveal" || game.phase === "over";

        let c1 = "❔", c2 = "❔";
        let cls1 = "rps-choice", cls2 = "rps-choice";

        if (game.mode === "cpu") {
            if (game.picks[0]) c1 = MOVES[game.picks[0]].emoji;
            if (reveal) {
                c2 = MOVES[game.picks[1]].emoji;
            } else if (game.phase === "cpu") {
                c2 = "🤔";
                cls2 += " thinking";
            }
        } else if (reveal) {
            c1 = MOVES[game.picks[0]].emoji;
            c2 = MOVES[game.picks[1]].emoji;
        } else if (game.phase === "pick2") {
            c1 = "✔";
            cls1 += " picked";
        }

        if (reveal) {
            cls1 += " pop";
            cls2 += " pop";
        }

        choice1El.textContent = c1;
        choice1El.className = cls1;
        choice2El.textContent = c2;
        choice2El.className = cls2;

        const active1 = (game.mode === "cpu" && game.phase === "pick") ||
            (game.mode === "duo" && game.phase === "pick1");
        const active2 = game.phase === "cpu" ||
            (game.mode === "duo" && game.phase === "pick2");
        card1El.classList.toggle("active", active1);
        card2El.classList.toggle("active", active2);

        const shownWinner = game.phase === "over" ? game.champion : (game.phase === "reveal" ? game.winner : -1);
        card1El.classList.toggle("winner", shownWinner === 0);
        card2El.classList.toggle("winner", shownWinner === 1);

        const dots = [dots1El, dots2El];
        const winLabels = [wins1El, wins2El];
        for (let i = 0; i < 2; i++) {
            let html = "";
            for (let k = 0; k < TARGET; k++) {
                html += "<i" + (k < game.wins[i] ? ' class="on"' : "") + "></i>";
            }
            dots[i].innerHTML = html;
            winLabels[i].textContent = U.fa(game.wins[i]) + " برد";
        }

        const selectable = !game.over && (
            (game.mode === "cpu" && game.phase === "pick") ||
            (game.mode === "duo" && (game.phase === "pick1" || game.phase === "pick2"))
        );
        moveBtns.forEach(btn => { btn.disabled = !selectable; });

        arenaEl.dataset.phase = game.phase;

        if (game.over) {
            turnEl.textContent = "پایان بازی";
            statusEl.textContent = "🏆 " + names[game.champion] + " با " + U.fa(game.wins[game.champion]) + " برد قهرمان شد!";
            metaEl.textContent = "پایان مسابقه";
        } else if (game.phase === "reveal") {
            turnEl.textContent = "نتیجهٔ دور " + U.fa(game.round);
            statusEl.textContent = game.resultText;
            metaEl.textContent = "دور " + U.fa(game.round);
        } else if (game.phase === "cpu") {
            turnEl.textContent = "نوبت کامپیوتر";
            statusEl.textContent = "کامپیوتر دارد فکر می‌کند...";
            metaEl.textContent = "دور " + U.fa(game.round);
        } else if (game.phase === "pick2") {
            turnEl.textContent = "نوبت بازیکن ۲";
            statusEl.textContent = "بازیکن ۱ انتخاب کرد ✔ — حالا بازیکن ۲ انتخاب کند (انتخاب او مخفی می‌ماند).";
            metaEl.textContent = "دور " + U.fa(game.round);
        } else {
            turnEl.textContent = "نوبت " + names[0];
            statusEl.textContent = "یکی از سنگ، کاغذ یا قیچی را انتخاب کن!";
            metaEl.textContent = "دور " + U.fa(game.round);
        }
    }

    function resolveRound() {
        if (!game || !game.picks[0] || !game.picks[1]) return;
        const a = game.picks[0];
        const b = game.picks[1];
        if (game.mode === "cpu") game.history.push(a);

        const A = MOVES[a];
        const B = MOVES[b];
        let winner = -1;
        let text;

        if (a === b) {
            text = "مساوی! هر دو " + A.label + " را انتخاب کردند.";
        } else if (BEATS[a] === b) {
            winner = 0;
            game.wins[0]++;
            text = A.emoji + " " + A.label + " " + B.label + " را می‌برد — " + names[0] + " برندهٔ دور شد!";
        } else {
            winner = 1;
            game.wins[1]++;
            text = B.emoji + " " + B.label + " " + A.label + " را می‌برد — " + names[1] + " برندهٔ دور شد!";
        }

        game.winner = winner;
        game.resultText = text;
        game.phase = "reveal";
        addLog(text);
        render();

        if (window.FX) {
            if (winner === 0) FX.burstEl(card1El, { count: 18, colors: [FX.colors.cyan, FX.colors.violet, FX.colors.white] });
            else if (winner === 1) FX.burstEl(card2El, { count: 18, colors: [FX.colors.gold, FX.colors.pink, FX.colors.white] });
        }

        const run = game.run;
        settleReveal(run);
    }

    function settleReveal(run) {
        if (!game) return;
        const matchOver = game.wins[0] >= TARGET || game.wins[1] >= TARGET;

        if (matchOver) {
            setTimeout(() => {
                if (!game || game.run !== run) return;
                game.over = true;
                game.phase = "over";
                game.champion = game.wins[0] > game.wins[1] ? 0 : 1;
                addLog("🏆 " + names[game.champion] + " قهرمان مسابقه شد!");
                if (window.AppStats) {
                    window.AppStats.record("rps", game.champion === 0 ? "win" : "loss", {
                        mode: game.mode,
                        level: game.level,
                        duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
                        score: game.wins[0],
                        scoreLabel: U.fa(game.wins[0]) + "–" + U.fa(game.wins[1]),
                        detail: U.fa(game.wins[0]) + "–" + U.fa(game.wins[1])
                    });
                }
                if (window.FX) FX.celebrate();
                render();
                const showRun = game.run;
                setTimeout(() => {
                    if (!game || game.run !== showRun || !game.over) return;
                    showResult();
                }, 420);
            }, 950);
        } else {
            setTimeout(() => {
                if (!game || game.run !== run || game.phase !== "reveal") return;
                game.round++;
                game.picks = [null, null];
                game.winner = -1;
                game.resultText = "";
                game.phase = game.mode === "duo" ? "pick1" : "pick";
                render();
            }, 1500);
        }
    }

    function humanPick(move) {
        if (!game || game.over || !MOVES[move]) return;

        if (game.mode === "cpu") {
            if (game.phase !== "pick") return;
            game.picks[0] = move;
            game.phase = "cpu";
            render();
            const run = game.run;
            setTimeout(() => {
                if (!game || game.run !== run || game.phase !== "cpu") return;
                game.picks[1] = cpuPick();
                resolveRound();
            }, 520);
        } else if (game.phase === "pick1") {
            game.picks[0] = move;
            game.phase = "pick2";
            render();
        } else if (game.phase === "pick2") {
            game.picks[1] = move;
            resolveRound();
        }
    }

    function showResult() {
        if (!game || !game.over || !window.Result) return;
        const w = game.champion;
        Result.show({
            icon: "🏆",
            title: names[w] + " قهرمان شد!",
            text: "نتیجهٔ نهایی: " + U.fa(game.wins[0]) + " برد برای " + names[0] + " و " + U.fa(game.wins[1]) + " برد برای " + names[1] + ".",
            stats: [
                { label: names[0], value: U.fa(game.wins[0]) + " برد" },
                { label: names[1], value: U.fa(game.wins[1]) + " برد" }
            ],
            actions: [
                { label: "بازی مجدد", onClick: newGame },
                { label: "تغییر حالت", kind: "ghost", onClick: () => App.openSetup("rps") },
                { label: "بازگشت به خانه", kind: "ghost", onClick: () => App.show("home") }
            ]
        });
    }

    function newGame() {
        if (window.Result) Result.hide();
        const conf = (window.AppSettings && AppSettings.rps) || { mode: "cpu", level: 2 };
        const mode = conf.mode === "duo" ? "duo" : "cpu";
        const lvl = Number(conf.level);
        const level = [1, 2, 3].indexOf(lvl) !== -1 ? lvl : 2;

        names = mode === "cpu" ? ["شما", "کامپیوتر"] : ["بازیکن ۱", "بازیکن ۲"];

        game = {
            mode,
            level,
            wins: [0, 0],
            picks: [null, null],
            phase: mode === "cpu" ? "pick" : "pick1",
            over: false,
            round: 1,
            history: [],
            winner: -1,
            champion: -1,
            resultText: "",
            startedAt: Date.now(),
            run: ++seq
        };

        name1El.textContent = names[0];
        name2El.textContent = names[1];
        logEl.innerHTML = "";
        addLog("بازی شروع شد — بهترین از ۵ (اولین نفر به ۳ برد).");
        render();
    }

    moveBtns.forEach(btn => {
        btn.addEventListener("click", () => humanPick(btn.dataset.move));
    });
    newBtn.addEventListener("click", newGame);

    window.Games.rps = {
        start() {
            newGame();
        },
        stop() {
            if (game) {
                game.run = ++seq;
                game = null;
            }
            if (window.Result) Result.hide();
        },
        save() {
            if (!game || game.over) return null;
            return {
                data: {
                    wins: game.wins.slice(),
                    picks: game.picks.slice(),
                    phase: game.phase,
                    round: game.round,
                    history: game.history.slice(-60),
                    winner: game.winner,
                    resultText: game.resultText,
                    startedAt: game.startedAt
                },
                meta: {
                    mode: game.mode,
                    level: game.level,
                    summary: "دور " + U.fa(game.round) + " · بردها " + U.fa(game.wins[0]) + "–" + U.fa(game.wins[1])
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.wins) || d.wins.length !== 2 || !Array.isArray(d.picks) || d.picks.length !== 2) {
                throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            }
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const wins = d.wins.map(v => Math.trunc(Number(v)));
            if (wins.some(w => !Number.isFinite(w) || w < 0 || w > TARGET)) {
                throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            }
            const phase = ["pick", "pick1", "pick2", "cpu", "reveal"].indexOf(d.phase) !== -1 ? d.phase : null;
            if (!phase) throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            if ((phase === "pick" || phase === "cpu") && mode !== "cpu") throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            if ((phase === "pick1" || phase === "pick2") && mode !== "duo") throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");

            const pickOk = v => v === null || Object.prototype.hasOwnProperty.call(MOVES, v);
            if (!pickOk(d.picks[0]) || !pickOk(d.picks[1])) throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            const [p0, p1] = d.picks;
            if (phase === "pick" || phase === "pick1") {
                if (p0 !== null || p1 !== null) throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            } else if (phase === "pick2" || phase === "cpu") {
                if (p0 === null || p1 !== null) throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            } else if (phase === "reveal") {
                if (p0 === null || p1 === null) throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            }
            const matchingOver = wins[0] >= TARGET || wins[1] >= TARGET;
            if (matchingOver && phase !== "reveal") throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            const round = Math.max(1, Math.min(999, Math.floor(Number(d.round) || 1)));
            const history = (Array.isArray(d.history) ? d.history : [])
                .filter(m => Object.prototype.hasOwnProperty.call(MOVES, m)).slice(-60);
            const winner = d.winner === 0 || d.winner === 1 ? d.winner : -1;
            if (phase === "reveal") {
                const expect = p0 === p1 ? -1 : (BEATS[p0] === p1 ? 0 : 1);
                if (winner !== expect) throw new Error("ذخیرهٔ سنگ کاغذ قیچی معتبر نیست");
            }
            names = mode === "cpu" ? ["شما", "کامپیوتر"] : ["بازیکن ۱", "بازیکن ۲"];
            const prevRun = seq;
            game = {
                mode: mode,
                level: level,
                wins: wins,
                picks: [p0, p1],
                phase: phase,
                over: false,
                round: round,
                history: history,
                winner: phase === "reveal" ? winner : -1,
                champion: -1,
                resultText: phase === "reveal" ? String(d.resultText || "") : "",
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: ++seq
            };
            name1El.textContent = names[0];
            name2El.textContent = names[1];
            logEl.innerHTML = "";
            addLog("بازی ذخیره‌شده ادامه یافت — دور " + U.fa(round) + ".");
            render();
            if (phase === "reveal") {
                settleReveal(game.run);
            } else if (phase === "cpu") {
                const run = game.run;
                setTimeout(() => {
                    if (!game || game.run !== run || game.phase !== "cpu") return;
                    game.picks[1] = cpuPick();
                    resolveRound();
                }, 520);
            }
        }
    };
})();
