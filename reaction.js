/* ======================= واکنش برقی ======================= */
(function () {
    "use strict";

    const TARGET = 5;
    const SEAT_KEYS = ["KeyQ", "KeyP", "KeyZ", "KeyM"];
    const SEAT_KEY_LABELS = ["Q", "P", "Z", "M"];
    const SEAT_COLORS = ["#8b7bff", "#2fd6e8", "#f472b6", "#fbbf24"];
    const AI_DELAY = {
        1: { min: 420, max: 820, foul: 0.18 },
        2: { min: 270, max: 470, foul: 0.06 },
        3: { min: 170, max: 320, foul: 0.02 }
    };
    const GO_TIMEOUT = 2800;

    const arenaEl = document.getElementById("reactionArena");
    const promptTitleEl = document.getElementById("reactionPromptTitle");
    const promptSubEl = document.getElementById("reactionPromptSub");
    const turnEl = document.getElementById("reactionTurn");
    const statusEl = document.getElementById("reactionStatus");
    const keysEl = document.getElementById("reactionKeys");
    const logEl = document.getElementById("reactionLog");
    const startBtn = document.getElementById("reactionStart");
    const newBtn = document.getElementById("reactionNew");
    const pads = Array.from(arenaEl.querySelectorAll(".reaction-pad"));

    let state = null;
    let timers = [];

    function setTimer(fn, ms) {
        const id = setTimeout(() => {
            const idx = timers.indexOf(id);
            if (idx !== -1) timers.splice(idx, 1);
            fn();
        }, ms);
        timers.push(id);
        return id;
    }

    function clearTimers() {
        timers.forEach(id => clearTimeout(id));
        timers = [];
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 24) logEl.removeChild(logEl.lastChild);
    }

    function isAi(seat) {
        return !!state && state.mode === "cpu" && seat === 1;
    }

    function seatName(seat) {
        if (!state) return "";
        if (state.mode === "cpu") return seat === 0 ? "شما" : "کامپیوتر";
        return "بازیکن " + U.fa(seat + 1);
    }

    function activeSeats() {
        return state ? state.seats : [];
    }

    function fmtMs(ms) {
        return U.fa(Math.max(0, Math.round(ms))) + " میلی‌ثانیه";
    }

    function modalOpen() {
        return ["setupModal", "settingsModal", "resultOverlay", "tutorialModal"].some(id => {
            const m = document.getElementById(id);
            return m && !m.classList.contains("hidden");
        });
    }

    /* ---------- رندر ---------- */
    function render() {
        if (!state) return;
        const active = activeSeats();
        pads.forEach((pad, seat) => {
            const nameEl = pad.querySelector("[data-name]");
            const keyEl = pad.querySelector("[data-key]");
            const scoreEl = pad.querySelector("[data-score]");
            const on = active.indexOf(seat) !== -1;
            pad.classList.toggle("off", !on);
            pad.classList.toggle("ai", on && isAi(seat));
            pad.classList.toggle("go", on && state.phase === "go" && !state.fouls[seat] && state.winner !== seat);
            pad.classList.toggle("foul", on && !!state.fouls[seat]);
            pad.classList.toggle("winner", on && state.winner === seat);
            if (nameEl) nameEl.textContent = on ? seatName(seat) : "—";
            if (keyEl) keyEl.textContent = SEAT_KEY_LABELS[seat];
            if (scoreEl) scoreEl.textContent = U.fa(state.scores[seat] || 0);
            pad.style.setProperty("--seat-color", SEAT_COLORS[seat]);
            pad.setAttribute("aria-hidden", on ? "false" : "true");
            /* کاشیِ بازیکن انسان روی لمس/کلیک هم کار می‌کند؛ کاشی کامپیوتر فقط نمایشی است */
            if (on && !isAi(seat)) {
                pad.setAttribute("role", "button");
                pad.setAttribute("tabindex", "0");
                pad.setAttribute("aria-label", seatName(seat) + " — کلید " + SEAT_KEY_LABELS[seat] + " یا لمس کاشی");
            } else {
                pad.removeAttribute("role");
                pad.removeAttribute("tabindex");
                pad.removeAttribute("aria-label");
            }
        });

        keysEl.innerHTML = "";
        active.forEach(seat => {
            const row = document.createElement("div");
            row.className = "reaction-key-row" + (state.winner === seat ? " winner" : "");
            row.innerHTML =
                '<span class="rk-dot" style="background:' + SEAT_COLORS[seat] + '"></span>' +
                '<span class="rk-name"></span>' +
                '<kbd>' + SEAT_KEY_LABELS[seat] + "</kbd>" +
                '<span class="rk-score">' + U.fa(state.scores[seat] || 0) + "</span>";
            row.querySelector(".rk-name").textContent = seatName(seat) + (isAi(seat) ? " (AI)" : "");
            keysEl.appendChild(row);
        });

        let title = "آماده‌ای؟";
        let sub = "وقتی کاشی‌ها روشن شد، کلیدت را بزن یا کاشی‌ات را لمس کن!";
        let turn = "بازی شروع نشده";
        let status = "برای شروع، «شروع دور» را بزن";

        if (state.phase === "countdown") {
            title = "هنوز نه...";
            sub = "صبر کن! زود زدن = یک امتیاز منفی";
            turn = "دور " + U.fa(state.round) + " — آماده باش";
            status = "دکمه‌ها هنوز روشن نشده‌اند؛ دستت را روی کلیدت نگه دار.";
        } else if (state.phase === "go") {
            title = "⚡ روشن شد!";
            sub = "سریع‌ترین نفر امتیاز می‌گیرد!";
            turn = "دور " + U.fa(state.round) + " — حالا!";
            status = "کلیدت را بزن!";
        } else if (state.phase === "result") {
            const w = state.winner;
            title = w >= 0 ? "🎯 " + seatName(w) + " زد!" : "این دور بی‌نتیجه ماند";
            sub = w >= 0
                ? "زمان واکنش: " + fmtMs(state.lastReaction)
                : "این دور را دوباره شروع می‌کنیم...";
            turn = "دور " + U.fa(state.round) + " تمام شد";
            status = w >= 0 ? seatName(w) + " یک امتیاز گرفت." : "کسی به‌موقع نبرد.";
        } else if (state.phase === "over") {
            const w = state.winner;
            title = w >= 0 ? "🏆 " + seatName(w) + " قهرمان شد!" : "بازی تمام شد";
            sub = "برای بازی دوباره «بازی جدید» را بزن";
            turn = "پایان بازی";
            status = w >= 0 ? seatName(w) + " اول به " + U.fa(TARGET) + " امتیاز رسید." : "";
        }
        if (promptTitleEl) promptTitleEl.textContent = title;
        if (promptSubEl) promptSubEl.textContent = sub;
        if (turnEl) turnEl.textContent = turn;
        if (statusEl) statusEl.textContent = status;
    }

    /* ---------- جریان دور ---------- */
    function startNextRound() {
        if (!state || state.over) return;
        clearTimers();
        state.round++;
        state.phase = "countdown";
        state.fouls = {};
        state.winner = -1;
        state.lastReaction = 0;
        state.goAt = 0;
        render();

        const delay = 1300 + U.rnd(2200);
        const aiCfg = AI_DELAY[state.level] || AI_DELAY[2];

        /* احتمال زود زدن کامپیوتر */
        activeSeats().forEach(seat => {
            if (!isAi(seat)) return;
            if (Math.random() < aiCfg.foul) {
                const foulAt = 260 + U.rnd(Math.max(200, delay - 400));
                setTimer(() => {
                    if (!state || state.phase !== "countdown" || state.fouls[seat]) return;
                    foul(seat);
                }, foulAt);
            }
        });

        setTimer(() => {
            if (!state || state.phase !== "countdown" || state.over) return;
            goRound(aiCfg);
        }, delay);
    }

    function goRound(aiCfg) {
        state.phase = "go";
        state.goAt = (window.performance && performance.now) ? performance.now() : Date.now();
        render();
        if (window.FX && FX.sound) FX.sound("click");

        /* وقتی بازیکن یک امتیاز تا برد فاصله دارد، کامپیوتر در سطوح متوسط و سخت
           با تمرکز بیشتری واکنش نشان می‌دهد تا مسابقه تا آخر نفس‌گیر بماند. */
        const clutch = state.level >= 2 && state.mode === "cpu" && state.scores[0] >= TARGET - 1 ? 0.88 : 1;
        const aiMin = Math.max(150, Math.round(aiCfg.min * clutch));
        const aiMax = Math.max(aiMin + 40, Math.round(aiCfg.max * clutch));

        activeSeats().forEach(seat => {
            if (!isAi(seat) || state.fouls[seat]) return;
            const delay = aiMin + U.rnd(aiMax - aiMin + 1);
            setTimer(() => {
                if (!state || state.phase !== "go" || state.winner !== -1) return;
                success(seat, delay);
            }, delay);
        });

        setTimer(() => {
            if (!state || state.phase !== "go" || state.winner !== -1) return;
            endRound(-1, 0);
        }, GO_TIMEOUT);
    }

    function foul(seat) {
        if (!state || state.fouls[seat]) return;
        state.fouls[seat] = true;
        state.scores[seat] = Math.max(0, (state.scores[seat] || 0) - 1);
        log("❌ " + seatName(seat) + " زود زد؛ یک امتیاز از دست داد.");
        if (window.FX && FX.vibrate) FX.vibrate(35);
        render();
        if (activeSeats().every(s => state.fouls[s])) {
            /* همه زود زدند: دور بی‌نتیجه */
            if (state.phase === "countdown") {
                clearTimers();
                state.phase = "result";
                state.winner = -1;
                state.lastReaction = 0;
                render();
                setTimer(() => { if (state && state.phase === "result") startNextRound(); }, 1300);
            } else if (state.phase === "go") {
                endRound(-1, 0);
            }
        }
    }

    function now() {
        return (window.performance && performance.now) ? performance.now() : Date.now();
    }

    function success(seat, reactionMs) {
        if (!state || state.winner !== -1 || state.fouls[seat]) return;
        const reaction = reactionMs !== undefined ? reactionMs : Math.max(0, now() - state.goAt);
        state.winner = seat;
        state.lastReaction = reaction;
        state.scores[seat] = (state.scores[seat] || 0) + 1;
        if (!state.fastest || reaction < state.fastest.ms) state.fastest = { seat: seat, ms: reaction };
        clearTimers();
        log("⚡ " + seatName(seat) + " در " + fmtMs(reaction) + " زد و یک امتیاز گرفت.");
        if (state.scores[seat] >= TARGET) {
            finish(seat);
            return;
        }
        endRound(seat, reaction);
    }

    function endRound(winnerSeat, reaction) {
        state.phase = "result";
        state.winner = winnerSeat;
        state.lastReaction = reaction;
        if (winnerSeat >= 0 && window.FX && FX.sound) FX.sound("win");
        render();
        setTimer(() => {
            if (!state || state.over || state.phase !== "result") return;
            startNextRound();
        }, 1450);
    }

    function finish(winnerSeat) {
        if (!state || state.over) return;
        clearTimers();
        state.over = true;
        state.phase = "over";
        state.winner = winnerSeat;
        state.elapsed = Math.max(1, Math.round((now() - state.startedAt) / 1000));
        render();

        const local = state.mode !== "cpu";
        const winName = seatName(winnerSeat);
        const outcome = winnerSeat === 0 ? "win" : "loss";
        const scoreLine = state.seats.map(s => U.fa(state.scores[s] || 0)).join(" – ");
        if (window.FX) {
            if (winnerSeat === 0 || local) FX.celebrate();
            else if (FX.sound) FX.sound("click");
        }
        if (window.AppStats) {
            window.AppStats.record("reaction", outcome, {
                mode: state.mode,
                level: state.level,
                duration: state.elapsed,
                detail: winName + " برد — امتیاز " + scoreLine
            });
        }
        if (window.Result) {
            window.Result.show({
                icon: winnerSeat === 0 || local ? "🏆" : "⚡",
                title: winName + " قهرمان شد!",
                text: winName + " اول به " + U.fa(TARGET) + " امتیاز رسید" +
                    (state.fastest ? "؛ سریع‌ترین واکنش: " + fmtMs(state.fastest.ms) + " از " + seatName(state.fastest.seat) : "") + ".",
                stats: state.seats.map(s => ({ label: seatName(s), value: U.fa(state.scores[s] || 0) + " امتیاز" })).concat([
                    { label: "زمان بازی", value: U.fa(state.elapsed) + " ثانیه" }
                ]),
                actions: [
                    { label: "بازی جدید", onClick: () => newGame(true) },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => { if (window.App) window.App.show("home"); } }
                ]
            });
        }
    }

    /* ---------- شروع ---------- */
    function newGame(autoStart) {
        if (window.Result) window.Result.hide();
        clearTimers();
        const conf = (window.AppSettings && AppSettings.reaction) || { mode: "cpu", level: 2 };
        const mode = ["cpu", "duo", "trio", "quad"].indexOf(conf.mode) !== -1 ? conf.mode : "cpu";
        const level = [1, 2, 3].indexOf(Number(conf.level)) !== -1 ? Number(conf.level) : 2;
        const count = mode === "cpu" ? 2 : mode === "duo" ? 2 : mode === "trio" ? 3 : 4;
        const seats = [];
        for (let i = 0; i < count; i++) seats.push(i);
        const prevRun = state ? state.run : 0;
        state = {
            mode: mode,
            level: level,
            seats: seats,
            scores: [0, 0, 0, 0],
            fouls: {},
            round: 0,
            phase: "idle",
            winner: -1,
            lastReaction: 0,
            fastest: null,
            goAt: 0,
            over: false,
            startedAt: now(),
            elapsed: 0,
            run: prevRun + 1
        };
        log("بازی جدید شروع شد (" + (mode === "cpu" ? "تو در برابر کامپیوتر" : U.fa(count) + " بازیکن") + ").");
        render();
        if (autoStart) startNextRound();
    }

    function pressSeat(seat) {
        if (!state) return false;
        if (seat < 0 || seat >= pads.length) return false;
        const sec = document.getElementById("game-reaction");
        if (!sec || !sec.classList.contains("active")) return false;
        if (modalOpen()) return false;
        if (activeSeats().indexOf(seat) === -1) return false;
        if (isAi(seat)) return false;
        if (state.over) return false;
        if (state.phase === "idle") return false;
        if (state.winner !== -1) return true;
        if (state.fouls[seat]) return true;
        if (state.phase === "countdown") {
            foul(seat);
            return true;
        }
        if (state.phase === "go") {
            success(seat);
            return true;
        }
        return true;
    }

    function pressKey(code) {
        const seat = SEAT_KEYS.indexOf(code);
        if (seat === -1) return false;
        return pressSeat(seat);
    }

    /* لمس/کلیک روی کاشی هر بازیکن (برای موبایل و تبلت) */
    pads.forEach((pad, seat) => {
        pad.addEventListener("pointerdown", e => {
            if (e.button !== undefined && e.pointerType === "mouse" && e.button !== 0) return;
            if (pad.classList.contains("off") || pad.classList.contains("ai")) return;
            if (!pressSeat(seat)) return;
            e.preventDefault();
            pad.classList.add("tapped");
            setTimeout(() => pad.classList.remove("tapped"), 130);
        });
        pad.addEventListener("keydown", e => {
            if (e.key !== "Enter" && e.key !== " ") return;
            if (pad.classList.contains("off") || pad.classList.contains("ai")) return;
            e.preventDefault();
            if (!e.repeat) pressSeat(seat);
        });
    });

    document.addEventListener("keydown", e => {
        if (e.repeat) return;
        if (SEAT_KEYS.indexOf(e.code) === -1) return;
        const handled = pressKey(e.code);
        if (handled) e.preventDefault();
    });

    startBtn.addEventListener("click", () => {
        if (!state) {
            newGame(true);
            return;
        }
        if (state.over) {
            newGame(true);
            return;
        }
        if (state.phase === "idle") startNextRound();
    });

    newBtn.addEventListener("click", () => newGame(false));

    window.Games.reaction = {
        start() {
            newGame(false);
        },
        stop() {
            clearTimers();
            if (state) state.run++;
            if (window.Result) window.Result.hide();
        },
        save() {
            if (!state || state.over || state.phase === "idle") return null;
            const fastest = state.fastest ? { seat: state.fastest.seat, ms: state.fastest.ms } : null;
            return {
                data: {
                    scores: state.scores.slice(),
                    fouls: Object.assign({}, state.fouls),
                    round: state.round,
                    phase: state.phase,
                    winner: state.winner,
                    lastReaction: state.lastReaction,
                    fastest: fastest,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "امتیاز " + state.seats.map(s => U.fa(state.scores[s] || 0)).join("–") +
                        " · دور " + U.fa(state.round)
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.scores) || d.scores.length !== 4) {
                throw new Error("ذخیرهٔ واکنش برقی معتبر نیست");
            }
            meta = meta || {};
            const mode = ["cpu", "duo", "trio", "quad"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const count = mode === "cpu" ? 2 : mode === "duo" ? 2 : mode === "trio" ? 3 : 4;
            const seats = [];
            for (let i = 0; i < count; i++) seats.push(i);
            const phase = ["countdown", "go", "result"].indexOf(d.phase) !== -1 ? d.phase : null;
            if (!phase) throw new Error("ذخیرهٔ واکنش برقی معتبر نیست");
            const scores = [0, 0, 0, 0];
            for (let i = 0; i < 4; i++) {
                const n = Math.trunc(Number(d.scores[i]));
                if (!Number.isFinite(n) || n < 0 || n >= TARGET) throw new Error("ذخیرهٔ واکنش برقی معتبر نیست");
                scores[i] = n;
            }
            const round = Math.max(1, Math.min(9999, Math.floor(Number(d.round) || 1)));
            let winner = Math.trunc(Number(d.winner));
            if (phase === "result") {
                if (!(winner >= 0 && winner < count || winner === -1)) throw new Error("ذخیرهٔ واکنش برقی معتبر نیست");
            } else {
                winner = -1;
            }
            const lastReaction = Math.max(0, Math.min(60000, Number(d.lastReaction) || 0));
            let fastest = null;
            if (d.fastest && typeof d.fastest === "object") {
                const fs = Math.trunc(Number(d.fastest.seat));
                const fms = Number(d.fastest.ms);
                if (Number.isInteger(fs) && fs >= 0 && fs < count && Number.isFinite(fms) && fms >= 0) {
                    fastest = { seat: fs, ms: fms };
                }
            }
            const fouls = {};
            if (d.fouls && typeof d.fouls === "object") {
                seats.forEach(s => { if (d.fouls[s]) fouls[s] = true; });
            }
            const startedAt = Number(d.startedAt);
            const prevRun = state ? state.run : 0;
            clearTimers();
            if (window.Result) window.Result.hide();
            state = {
                mode: mode,
                level: level,
                seats: seats,
                scores: scores,
                fouls: fouls,
                round: round,
                phase: phase,
                winner: winner,
                lastReaction: lastReaction,
                fastest: fastest,
                goAt: 0,
                over: false,
                startedAt: Number.isFinite(startedAt) && startedAt > 0 ? startedAt : now(),
                elapsed: 0,
                run: prevRun + 1
            };
            log("بازی ذخیره‌شده ادامه یافت — دور " + U.fa(round) + ".");
            const savedRound = round;
            if (phase === "countdown") {
                /* شمارش معکوس همین دور از نو شروع می‌شود */
                startNextRound();
                if (state) {
                    state.round = savedRound;
                    render();
                }
            } else if (phase === "go") {
                state.phase = "countdown";
                goRound(AI_DELAY[level] || AI_DELAY[2]);
            } else {
                render();
                const run = state.run;
                setTimer(() => {
                    if (!state || state.run !== run || state.over || state.phase !== "result") return;
                    startNextRound();
                }, 1450);
            }
        }
    };
})();
