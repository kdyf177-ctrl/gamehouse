/* ======================= حدس عدد ======================= */
(function () {
    "use strict";

    const form = document.getElementById("guessForm");
    const input = document.getElementById("guessInput");
    const submitBtn = document.getElementById("guessSubmit");
    const msgEl = document.getElementById("guessMsg");
    const metaEl = document.getElementById("guessMeta");
    const triesEl = document.getElementById("guessTries");
    const cpuEl = document.getElementById("guessCpu");
    const bestEl = document.getElementById("guessBest");
    const introEl = document.getElementById("guessIntro");
    const newBtn = document.getElementById("guessNew");

    const BEST_KEY = "panjgane.guess.best";

    let game = null;

    function readBest() {
        try {
            const v = parseInt(localStorage.getItem(BEST_KEY) || "", 10);
            return Number.isFinite(v) ? v : null;
        } catch (e) {
            return null;
        }
    }

    function writeBest(v) {
        try { localStorage.setItem(BEST_KEY, String(v)); } catch (e) { /* ignore */ }
    }

    function showBest() {
        const best = readBest();
        bestEl.textContent = best ? U.fa(best) : "—";
    }

    function names() {
        return game.mode === "cpu" ? ["شما", "کامپیوتر"] : ["بازیکن ۱", "بازیکن ۲"];
    }

    function newGame() {
        const conf = (window.AppSettings && AppSettings.guess) || { mode: "cpu", level: 2 };
        const oldRun = game ? game.run : 0;

        game = {
            target: U.rnd(100) + 1,
            mode: conf.mode,
            level: conf.level,
            turn: 0,
            attempts: [0, 0],
            lo: 1,
            hi: 100,
            over: false,
            startedAt: Date.now(),
            run: oldRun + 1
        };

        introEl.textContent = game.mode === "cpu"
            ? "عدد مخفی را زودتر از کامپیوتر پیدا کن! هر کدام به نوبت حدس می‌زنید."
            : "دو بازیکن به نوبت حدس می‌زنند؛ هر کس عدد را زودتر پیدا کند برنده است.";

        input.value = "";
        input.disabled = false;
        submitBtn.disabled = false;
        msgEl.className = "guess-msg";
        msgEl.textContent = "نوبت " + names()[0] + " — اولین حدست را بزن.";
        metaEl.textContent = "";
        triesEl.textContent = "۰";
        cpuEl.textContent = "۰";
        showBest();
        input.focus();
    }

    function temperature(diff) {
        if (diff <= 3) return "🔥 خیلی داغ!";
        if (diff <= 8) return "♨️ نزدیک شدی";
        if (diff <= 18) return "🌤️ نه خیلی دور";
        if (diff <= 35) return "❄️ سرد";
        return "🧊 خیلی سرد";
    }

    function narrow(guess, target) {
        if (guess < target) game.lo = Math.max(game.lo, guess + 1);
        else game.hi = Math.min(game.hi, guess - 1);
    }

    function win(by) {
        game.over = true;
        input.disabled = true;
        submitBtn.disabled = true;

        const who = names()[by];
        if (window.FX && (by === 0 || game.mode === "duo")) FX.celebrate();
        msgEl.textContent = "🎉 " + who + " برنده شد!";
        msgEl.className = "guess-msg good";
        metaEl.textContent = "عدد مخفی " + U.fa(game.target) + " بود — " +
            who + " در " + U.fa(game.attempts[by]) + " تلاش پیدا کرد.";

        if (by === 0) {
            const best = readBest();
            if (!best || game.attempts[0] < best) {
                writeBest(game.attempts[0]);
                metaEl.textContent += " رکورد جدید! 🏆";
            }
            showBest();
        }

        if (window.AppStats) {
            window.AppStats.record("guess", by === 0 ? "win" : "loss", {
                mode: game.mode,
                level: game.level,
                duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
                score: game.attempts[by],
                scoreLabel: U.fa(game.attempts[by]) + " تلاش",
                detail: who + " در " + U.fa(game.attempts[by]) + " تلاش"
            });
        }
    }

    function humanGuess(e) {
        e.preventDefault();
        if (!game || game.over) return;
        if (game.mode !== "duo" && game.turn !== 0) return;

        const player = game.mode === "duo" ? game.turn : 0;
        const guess = parseInt(input.value, 10);
        if (!Number.isFinite(guess) || guess < 1 || guess > 100) {
            msgEl.textContent = "لطفاً یک عدد صحیح بین ۱ تا ۱۰۰ وارد کن!";
            msgEl.className = "guess-msg bad";
            return;
        }

        game.attempts[player]++;
        if (player === 0) triesEl.textContent = U.fa(game.attempts[0]);
        else cpuEl.textContent = U.fa(game.attempts[1]);

        if (guess === game.target) {
            win(player);
            return;
        }

        narrow(guess, game.target);
        msgEl.className = "guess-msg warn";
        metaEl.textContent = temperature(Math.abs(guess - game.target));
        input.value = "";

        if (game.mode === "duo") {
            game.turn = 1 - player;
            msgEl.textContent = "نوبت " + names()[game.turn] + " — یک عدد حدس بزن.";
            input.focus();
            return;
        }

        msgEl.textContent = guess < game.target ? "عدد من بزرگ‌تر است ⬆️" : "عدد من کوچک‌تر است ⬇️";
        game.turn = 1;

        input.disabled = true;
        submitBtn.disabled = true;
        msgEl.classList.add("bad");
        metaEl.textContent += " — کامپیوتر در حال فکر کردن...";
        const run = game.run;
        setTimeout(() => cpuTurn(run), 700);
    }

    function cpuPick() {
        if (game.lo > game.hi) game.lo = Math.min(game.lo, game.hi);

        const mid = Math.floor((game.lo + game.hi) / 2);

        if (game.level === 3) return mid;

        if (game.level === 2) {
            return Math.random() < 0.7 ? mid : game.lo + U.rnd(game.hi - game.lo + 1);
        }

        return game.lo + U.rnd(game.hi - game.lo + 1);
    }

    function cpuTurn(run) {
        if (!game || game.run !== run || game.over || game.turn !== 1) return;

        const guess = cpuPick();
        game.attempts[1]++;
        cpuEl.textContent = U.fa(game.attempts[1]);

        if (guess === game.target) {
            win(1);
            return;
        }

        narrow(guess, game.target);

        msgEl.className = "guess-msg warn";
        msgEl.textContent = "کامپیوتر حدس زد: " + U.fa(guess) + " — " +
            (guess < game.target ? "عدد بزرگ‌تر است ⬆️" : "عدد کوچک‌تر است ⬇️");
        metaEl.textContent = "حدس کامپیوتر: " + U.fa(guess) + " — " +
            temperature(Math.abs(guess - game.target));

        game.turn = 0;
        input.disabled = false;
        submitBtn.disabled = false;

        setTimeout(() => {
            if (!game || game.run !== run || game.over) return;
            msgEl.textContent = "نوبت شما — حدس بعدی‌ات را بزن.";
            msgEl.className = "guess-msg";
            input.value = "";
            input.focus();
        }, 350);
    }

    form.addEventListener("submit", humanGuess);
    newBtn.addEventListener("click", newGame);

    window.Games.guess = {
        start() {
            newGame();
        },
        stop() {
            if (game) game.run++;
        },
        save() {
            if (!game || game.over) return null;
            const turnName = game.mode === "cpu"
                ? (game.turn === 0 ? "شما" : "کامپیوتر")
                : names()[game.turn];
            return {
                data: {
                    target: game.target,
                    turn: game.turn,
                    attempts: game.attempts.slice(),
                    lo: game.lo,
                    hi: game.hi,
                    startedAt: game.startedAt
                },
                meta: {
                    mode: game.mode,
                    level: game.level,
                    summary: "نوبت " + turnName + " · " + U.fa(game.attempts[0]) + "–" + U.fa(game.attempts[1]) + " حدس"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d) throw new Error("ذخیرهٔ حدس عدد معتبر نیست");
            const intIn = (v, lo, hi, fallback) => {
                const n = Math.trunc(Number(v));
                return Number.isFinite(n) && n >= lo && n <= hi ? n : fallback;
            };
            const target = intIn(d.target, 1, 100, 0);
            if (!target) throw new Error("ذخیرهٔ حدس عدد معتبر نیست");
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const attempts = [0, 0];
            if (Array.isArray(d.attempts)) {
                attempts[0] = intIn(d.attempts[0], 0, 999, 0);
                attempts[1] = intIn(d.attempts[1], 0, 999, 0);
            }
            let lo = intIn(d.lo, 1, 100, 1);
            let hi = intIn(d.hi, 1, 100, 100);
            if (lo > hi) { lo = 1; hi = 100; }
            if (target < lo || target > hi) {
                /* بازهٔ ذخیره‌شده با عدد مخفی نمی‌خواند؛ بازه را بازسازی می‌کنیم */
                lo = 1;
                hi = 100;
            }
            const turn = d.turn === 1 ? 1 : 0;
            const prevRun = game ? game.run : 0;
            game = {
                target: target,
                mode: mode,
                level: level,
                turn: turn,
                attempts: attempts,
                lo: lo,
                hi: hi,
                over: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };

            introEl.textContent = game.mode === "cpu"
                ? "عدد مخفی را زودتر از کامپیوتر پیدا کن! هر کدام به نوبت حدس می‌زنید."
                : "دو بازیکن به نوبت حدس می‌زنند؛ هر کس عدد را زودتر پیدا کند برنده است.";

            triesEl.textContent = U.fa(game.attempts[0]);
            cpuEl.textContent = U.fa(game.attempts[1]);
            showBest();

            const cpuTurnNow = game.mode === "cpu" && game.turn === 1;
            input.value = "";
            input.disabled = cpuTurnNow;
            submitBtn.disabled = cpuTurnNow;
            if (cpuTurnNow) {
                msgEl.className = "guess-msg warn";
                msgEl.textContent = "بازی ذخیره‌شده ادامه یافت — کامپیوتر در حال فکر کردن...";
                metaEl.textContent = "";
                const run = game.run;
                setTimeout(() => cpuTurn(run), 700);
            } else {
                msgEl.className = "guess-msg";
                msgEl.textContent = "بازی ذخیره‌شده ادامه یافت — نوبت " + names()[game.turn] + " — حدست را بزن.";
                metaEl.textContent = "";
                input.focus();
            }
        }
    };
})();
