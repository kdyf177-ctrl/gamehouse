/* ======================= یونو ======================= */
(function () {
    "use strict";

    const COLORS = ["red", "yellow", "green", "blue"];
    const COLOR_FA = { red: "قرمز", yellow: "زرد", green: "سبز", blue: "آبی" };
    const COLOR_HEX = { red: "#ef4444", yellow: "#facc15", green: "#22c55e", blue: "#3b82f6" };
    const SEAT_COLORS = ["#8b7bff", "#2fd6e8", "#f472b6", "#fbbf24"];

    const opponentsEl = document.getElementById("unoOpponents");
    const handEl = document.getElementById("unoHand");
    const handTitleEl = document.getElementById("unoHandTitle");
    const handCountEl = document.getElementById("unoHandCount");
    const turnEl = document.getElementById("unoTurn");
    const statusEl = document.getElementById("unoStatus");
    const playersEl = document.getElementById("unoPlayers");
    const logEl = document.getElementById("unoLog");
    const discardEl = document.getElementById("unoDiscard");
    const drawPileBtn = document.getElementById("unoDrawPile");
    const drawCountEl = document.getElementById("unoDrawCount");
    const directionEl = document.getElementById("unoDirection");
    const colorPicker = document.getElementById("unoColorPicker");
    const passBtn = document.getElementById("unoPass");
    const newBtn = document.getElementById("unoNew");

    let state = null;
    let timer = 0;
    let nextCardId = 1;

    function names() {
        if (!state) return [];
        return state.seats.map(seat => {
            if (state.mode === "cpu") return seat === 0 ? "شما" : "کامپیوتر " + U.fa(seat);
            return "بازیکن " + U.fa(seat + 1);
        });
    }

    function isAi(seat) {
        return !!state && state.mode === "cpu" && seat !== 0;
    }

    function currentSeat() {
        return state.seats[state.turn];
    }

    function nextPlayer(fromSeat, steps) {
        const n = state.seats.length;
        const idx = state.seats.indexOf(fromSeat);
        return state.seats[(((idx + state.dir * steps) % n) + n) % n];
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 30) logEl.removeChild(logEl.lastChild);
    }

    function makeDeck() {
        const deck = [];
        const add = (color, kind, value) => {
            deck.push({ id: nextCardId++, color: color, kind: kind, value: value });
        };
        COLORS.forEach(color => {
            add(color, "num", 0);
            for (let v = 1; v <= 9; v++) {
                add(color, "num", v);
                add(color, "num", v);
            }
            ["skip", "reverse", "draw2"].forEach(kind => {
                add(color, kind, null);
                add(color, kind, null);
            });
        });
        for (let i = 0; i < 4; i++) {
            add("wild", "wild", null);
            add("wild", "wild4", null);
        }
        for (let i = deck.length - 1; i > 0; i--) {
            const j = U.rnd(i + 1);
            const tmp = deck[i];
            deck[i] = deck[j];
            deck[j] = tmp;
        }
        return deck;
    }

    function cardSymbol(card) {
        if (card.kind === "num") return U.fa(card.value);
        if (card.kind === "skip") return "⊘";
        if (card.kind === "reverse") return "⇄";
        if (card.kind === "draw2") return "+۲";
        if (card.kind === "wild") return "🃏";
        if (card.kind === "wild4") return "+۴";
        return "?";
    }

    function cardName(card) {
        if (card.kind === "num") return COLOR_FA[card.color] + " " + U.fa(card.value);
        if (card.kind === "skip") return "توقف " + COLOR_FA[card.color];
        if (card.kind === "reverse") return "برگشت " + COLOR_FA[card.color];
        if (card.kind === "draw2") return "دو بردار " + COLOR_FA[card.color];
        if (card.kind === "wild") return "کارت رنگ";
        return "چهار بردار";
    }

    function cardPoints(card) {
        if (card.kind === "num") return card.value;
        if (card.kind === "wild" || card.kind === "wild4") return 50;
        return 20;
    }

    function topCard() {
        return state.discard[state.discard.length - 1];
    }

    function playable(card) {
        if (!card) return false;
        if (card.color === "wild") return true;
        if (card.color === state.currentColor) return true;
        const top = topCard();
        if (!top) return true;
        if (card.kind === "num" && top.kind === "num") return card.value === top.value;
        return card.kind === top.kind && card.kind !== "num";
    }

    function drawFromDeck() {
        if (!state.deck.length) {
            if (state.discard.length <= 1) return null;
            const top = state.discard.pop();
            const rest = state.discard;
            state.discard = [top];
            for (let i = rest.length - 1; i > 0; i--) {
                const j = U.rnd(i + 1);
                const tmp = rest[i];
                rest[i] = rest[j];
                rest[j] = tmp;
            }
            state.deck = rest;
            log("دسته کارت‌ها تمام شد؛ کارت‌های زمین دوباره بُر زده شد.");
        }
        return state.deck.pop() || null;
    }

    function giveCards(seat, count) {
        const hand = state.players[seat].hand;
        for (let i = 0; i < count; i++) {
            const card = drawFromDeck();
            if (card) hand.push(card);
        }
    }

    function chooseColor(seat) {
        const hand = state.players[seat].hand;
        const counts = { red: 0, yellow: 0, green: 0, blue: 0 };
        hand.forEach(c => {
            if (c.color !== "wild") counts[c.color]++;
        });
        let best = COLORS[0];
        COLORS.forEach(c => {
            if (counts[c] > counts[best]) best = c;
        });
        return best;
    }

    /* ---------- رندر ---------- */
    function makeCardEl(card, idx, extraClass, clickable) {
        const btn = document.createElement(clickable ? "button" : "div");
        if (clickable) btn.type = "button";
        btn.className = "uno-card color-" + (card.color === "wild" ? "wild" : card.color) + (extraClass ? " " + extraClass : "");
        if (card.color === "wild" && card.chosen) btn.classList.add("chosen-" + card.chosen);
        if (card.id !== undefined) btn.dataset.idx = String(idx);
        const sym = cardSymbol(card);
        btn.innerHTML =
            '<span class="uno-corner">' + sym + "</span>" +
            '<span class="uno-center">' + sym + "</span>" +
            '<span class="uno-corner bottom">' + sym + "</span>";
        const colorText = card.color === "wild"
            ? (card.chosen ? "رنگ " + COLOR_FA[card.chosen] : "ویژه")
            : COLOR_FA[card.color];
        btn.setAttribute("aria-label", cardName(card) + " — " + colorText);
        return btn;
    }

    function render() {
        if (!state) return;
        const who = names();
        const seat = currentSeat();
        const humanTurn = !state.over && !state.busy && !state.pendingWild && !isAi(seat);
        const activeSeat = humanTurn || state.pendingWild ? seat : 0;
        const activeHuman = !state.over && !isAi(seat) ? seat : 0;

        /* حریف‌ها */
        opponentsEl.innerHTML = "";
        state.seats.forEach(s => {
            if (s === activeSeat && state.seats.length > 1) return;
            const box = document.createElement("div");
            box.className = "uno-opponent" + (seat === s && !state.over ? " current" : "");
            box.innerHTML =
                '<span class="uno-opponent-name"></span>' +
                '<span class="uno-opponent-cards" aria-hidden="true"></span>' +
                '<span class="uno-opponent-count"></span>';
            box.querySelector(".uno-opponent-name").textContent = who[s];
            const cards = box.querySelector(".uno-opponent-cards");
            const count = state.players[s].hand.length;
            for (let i = 0; i < Math.min(count, 8); i++) cards.appendChild(document.createElement("i"));
            box.querySelector(".uno-opponent-count").textContent = U.fa(count) + " کارت";
            opponentsEl.appendChild(box);
        });

        /* زمین */
        discardEl.innerHTML = "";
        const top = topCard();
        if (top) {
            const el = makeCardEl(top, -1, "on-table", false);
            discardEl.appendChild(el);
            discardEl.style.setProperty("--glow", top.color === "wild" ? "#c4b5fd" : COLOR_HEX[top.color]);
        }
        drawCountEl.textContent = U.fa(state.deck.length);
        drawPileBtn.disabled = !humanTurn || state.over;

        /* دست بازیکن فعال */
        handEl.innerHTML = "";
        const hand = state.players[activeHuman].hand;
        if (handTitleEl) {
            handTitleEl.firstChild.textContent = state.mode === "cpu" ? "کارت‌های تو " : "کارت‌های " + who[activeHuman] + " ";
        }
        hand.forEach((card, i) => {
            const ok = humanTurn && activeHuman === seat && playable(card);
            const el = makeCardEl(card, i, "in-hand" + (ok ? " playable" : " dim"), true);
            el.disabled = !ok;
            el.title = ok ? "کلیک برای بازی" : "";
            handEl.appendChild(el);
        });
        handCountEl.textContent = "(" + U.fa(hand.length) + ")";

        /* نوبت و وضعیت */
        if (state.over) {
            turnEl.textContent = "دست تمام شد";
        } else {
            turnEl.textContent = "نوبت " + who[state.turn];
        }
        if (!state.over) {
            if (state.pendingWild && state.pendingWild.seat === state.turn) {
                statusEl.textContent = "رنگ بعدی را از پنل کنار انتخاب کن.";
            } else if (state.busy || isAi(seat)) {
                statusEl.textContent = "منتظر حرکت " + who[seat] + " بمان...";
            } else if (state.drawnPlayable) {
                statusEl.textContent = "کارت برداشتی قابل بازی است؛ بازی‌اش کن یا پاس بده.";
            } else {
                statusEl.textContent = "یک کارت هم‌رنگ یا هم‌عدد بازی کن.";
            }
        }
        directionEl.textContent = "جهت: " + (state.dir === 1 ? "↻" : "↺");

        playersEl.innerHTML = "";
        state.seats.forEach(s => {
            const row = document.createElement("div");
            row.className = "player-chip" + (seat === s && !state.over ? " current" : "");
            row.innerHTML =
                '<span class="chip-dot" style="background:' + SEAT_COLORS[s] + '"></span>' +
                '<span class="grow"></span>' +
                '<span class="chip-tag">' + U.fa(state.players[s].hand.length) + " کارت · " + U.fa(state.players[s].score) + " امتیاز</span>";
            row.querySelector(".grow").textContent = who[s];
            playersEl.appendChild(row);
        });

        const showPicker = !!(state.pendingWild && state.pendingWild.seat === seat && !isAi(seat));
        colorPicker.classList.toggle("hidden", !showPicker);
        passBtn.disabled = !humanTurn || !state.drawnPlayable;
    }

    /* ---------- جریان ---------- */
    function scheduleNext() {
        if (!state || state.over) return;
        render();
        if (isAi(currentSeat())) {
            const run = state.run;
            clearTimeout(timer);
            timer = setTimeout(() => {
                if (!state || state.run !== run || state.over) return;
                aiTurn();
            }, 560);
        }
    }

    function chooseAiPlay(seat, options) {
        if (state.level === 1) return U.pick(options);
        const hand = state.players[seat].hand;
        const next = state.players[nextPlayer(seat, 1)];
        const pressure = next.hand.length <= 2;
        let best = options[0];
        let bestScore = -Infinity;
        options.forEach(opt => {
            const card = opt.card;
            let score = Math.random() * 4;
            if (card.kind === "wild4") score += pressure ? 160 : 24;
            else if (card.kind === "draw2") score += pressure ? 130 : 52;
            else if (card.kind === "skip") score += pressure ? 115 : 44;
            else if (card.kind === "reverse") score += pressure ? 105 : 36 + (state.seats.length === 2 ? 14 : 0);
            else if (card.kind === "wild") score += pressure && hand.length === 1 ? 90 : 14;
            else score += card.value + 6;
            const sameColor = hand.filter(c => c.color === card.color && c.color !== "wild").length;
            score += sameColor * (state.level === 3 ? 4 : 2);
            if (state.level === 3) {
                const top = topCard();
                if (top && top.kind === "num" && card.kind === "num" && card.value === top.value) score += 6;
                if (card.kind === "num" && card.color !== top.color) score -= 3;
            }
            if (score > bestScore) {
                bestScore = score;
                best = opt;
            }
        });
        return best;
    }

    function playCard(seat, idx, chosenColor) {
        if (!state || state.over || seat !== currentSeat()) return;
        if (isAi(seat) && !chosenColor) chosenColor = chooseColor(seat);
        const p = state.players[seat];
        const card = p.hand[idx];
        if (!card || !playable(card)) return;
        if (card.color === "wild" && !chosenColor) return;

        p.hand.splice(idx, 1);
        if (card.color === "wild") card.chosen = chosenColor;
        state.discard.push(card);
        state.currentColor = card.color === "wild" ? chosenColor : card.color;
        state.drawnPlayable = false;
        state.drawnCardId = null;
        state.pendingWild = null;
        if (window.FX && FX.sound) FX.sound("click");
        log(who(seat) + " کارت «" + cardName(card) + "»" +
            (card.color === "wild" ? " را بازی کرد و رنگ " + COLOR_FA[chosenColor] + " را انتخاب کرد." : " را بازی کرد."));

        if (p.hand.length === 0) {
            finishRound(seat);
            return;
        }

        let step = 1;
        if (card.kind === "reverse") {
            state.dir *= -1;
            log("جهت بازی برگشت.");
            if (state.seats.length === 2) step = 2;
        } else if (card.kind === "skip") {
            const skipped = nextPlayer(seat, 1);
            log(who(skipped) + " نوبتش سوخت.");
            step = 2;
        } else if (card.kind === "draw2" || card.kind === "wild4") {
            const n = card.kind === "draw2" ? 2 : 4;
            const target = nextPlayer(seat, 1);
            giveCards(target, n);
            log(who(target) + " " + U.fa(n) + " کارت برداشت و نوبتش سوخت.");
            step = 2;
        }

        state.turn = nextPlayer(seat, step);
        scheduleNext();
    }

    function who(seat) {
        return names()[seat];
    }

    function aiTurn() {
        if (!state || state.over) return;
        const seat = currentSeat();
        if (!isAi(seat)) return;
        state.busy = true;
        render();
        const run = state.run;
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (!state || state.run !== run || state.over) return;
            state.busy = false;
            const p = state.players[seat];
            const options = [];
            p.hand.forEach((card, i) => {
                if (playable(card)) options.push({ card: card, idx: i });
            });
            if (options.length) {
                const pick = chooseAiPlay(seat, options);
                playCard(seat, pick.idx, pick.card.color === "wild" ? chooseColor(seat) : null);
                return;
            }
            const drawn = drawFromDeck();
            if (drawn) {
                p.hand.push(drawn);
                log(who(seat) + " یک کارت از دسته برداشت.");
            }
            const drawnIdx = p.hand.length - 1;
            if (drawn && playable(p.hand[drawnIdx])) {
                const card = p.hand[drawnIdx];
                playCard(seat, drawnIdx, card.color === "wild" ? chooseColor(seat) : null);
            } else {
                log(who(seat) + " کارت قابل بازی نداشت؛ نوبتش گذشت.");
                state.turn = nextPlayer(seat, 1);
                scheduleNext();
            }
        }, 560);
    }

    function passTurn(seat) {
        if (!state || state.over || seat !== currentSeat()) return;
        state.drawnPlayable = false;
        state.drawnCardId = null;
        state.pendingWild = null;
        log(who(seat) + " نوبتش را پاس داد.");
        state.turn = nextPlayer(seat, 1);
        scheduleNext();
    }

    function finishRound(winnerSeat) {
        state.over = true;
        state.busy = false;
        state.pendingWild = null;
        const points = state.seats.reduce((sum, s) => {
            if (s === winnerSeat) return sum;
            return sum + state.players[s].hand.reduce((a, c) => a + cardPoints(c), 0);
        }, 0);
        state.players[winnerSeat].score += points;
        const duration = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
        render();

        const winName = who(winnerSeat);
        const outcome = winnerSeat === 0 ? "win" : "loss";
        const title = winName + " برد!";
        const text = winName + " اول از همه دستش را خالی کرد و " + U.fa(points) + " امتیاز گرفت.";
        log("🏆 " + winName + " دست را برد و " + U.fa(points) + " امتیاز گرفت.");
        if (window.FX) {
            if (winnerSeat === 0 || state.mode !== "cpu") FX.celebrate();
            else if (FX.sound) FX.sound("click");
        }
        if (window.AppStats) {
            const opts = {
                mode: state.mode,
                level: state.level,
                duration: duration,
                detail: "برد با " + U.fa(points) + " امتیاز"
            };
            if (outcome === "win") {
                opts.score = points;
                opts.scoreLabel = "بیشترین امتیاز دست: " + U.fa(points);
            }
            window.AppStats.record("uno", outcome, opts);
        }
        if (window.Result) {
            window.Result.show({
                icon: winnerSeat === 0 || state.mode !== "cpu" ? "🏆" : "🃏",
                title: title,
                text: text,
                stats: [
                    { label: "امتیاز دست", value: U.fa(points) },
                    { label: "زمان دست", value: U.fa(duration) + " ثانیه" },
                    { label: "بردهای این نشست", value: U.fa(state.players[0].score) }
                ],
                actions: [
                    { label: "دست جدید", onClick: newRound },
                    { label: "بازگشت به خانه", kind: "ghost", onClick: () => { if (window.App) window.App.show("home"); } }
                ]
            });
        }
    }

    function newRound() {
        if (window.Result) window.Result.hide();
        if (!state) return;
        clearTimeout(timer);
        state.run++;
        state.round++;
        state.deck = makeDeck();
        state.discard = [];
        state.players.forEach(p => { p.hand = []; });
        state.seats.forEach(s => {
            for (let i = 0; i < 7; i++) state.players[s].hand.push(state.deck.pop());
        });
        /* کارت اول: اگر ویژه بود کنار بگذار تا کارت رو ساده باشد */
        let first = state.deck.pop();
        let guard = 0;
        while (first && first.color === "wild" && guard < 12) {
            state.deck.unshift(first);
            first = state.deck.pop();
            guard++;
        }
        if (!first) first = makeDeck().pop();
        state.discard = [first];
        state.currentColor = first.color === "wild" ? COLORS[U.rnd(COLORS.length)] : first.color;
        if (first.color === "wild") first.chosen = state.currentColor;
        state.dir = 1;
        state.turn = (state.round - 1) % state.seats.length;
        state.over = false;
        state.busy = false;
        state.pendingWild = null;
        state.drawnPlayable = false;
        state.drawnCardId = null;
        state.startedAt = Date.now();
        logEl.innerHTML = "";
        log("دست " + U.fa(state.round) + " شروع شد. کارت رو: " + cardName(first) + ". نوبت " + who(state.turn) + " است.");
        scheduleNext();
    }

    function newGame() {
        if (window.Result) window.Result.hide();
        clearTimeout(timer);
        const conf = (window.AppSettings && AppSettings.uno) || { mode: "cpu", level: 2 };
        const mode = ["cpu", "duo", "trio", "quad"].indexOf(conf.mode) !== -1 ? conf.mode : "cpu";
        const count = mode === "duo" ? 2 : mode === "trio" ? 3 : mode === "quad" ? 4 : 2;
        const seats = [];
        for (let i = 0; i < count; i++) seats.push(i);
        const prevRun = state ? state.run : 0;
        state = {
            mode: mode,
            level: Number(conf.level) || 2,
            seats: seats,
            players: seats.map(() => ({ hand: [], score: 0 })),
            deck: [],
            discard: [],
            currentColor: "red",
            dir: 1,
            turn: 0,
            round: 0,
            drawnPlayable: false,
            drawnCardId: null,
            pendingWild: null,
            over: false,
            busy: false,
            startedAt: Date.now(),
            run: prevRun
        };
        newRound();
    }

    /* ---------- ورودی ---------- */
    handEl.addEventListener("click", e => {
        if (!state || state.over || state.busy || state.pendingWild) return;
        const seat = currentSeat();
        if (isAi(seat)) return;
        const btn = e.target.closest(".uno-card");
        if (!btn || btn.disabled) return;
        const idx = Number(btn.dataset.idx);
        const card = state.players[seat].hand[idx];
        if (!card || !playable(card)) return;
        if (card.color === "wild") {
            state.pendingWild = { seat: seat, idx: idx };
            render();
            if (window.FX && FX.sound) FX.sound("click");
            return;
        }
        playCard(seat, idx, null);
    });

    colorPicker.addEventListener("click", e => {
        const btn = e.target.closest(".uno-color-btn");
        if (!btn || !state || !state.pendingWild) return;
        const color = btn.dataset.color;
        if (COLORS.indexOf(color) === -1) return;
        const pw = state.pendingWild;
        playCard(pw.seat, pw.idx, color);
    });

    drawPileBtn.addEventListener("click", () => {
        if (!state || state.over || state.busy || state.pendingWild) return;
        const seat = currentSeat();
        if (isAi(seat)) return;
        if (state.drawnPlayable) return;
        const card = drawFromDeck();
        if (!card) {
            log(who(seat) + " کارتی برای برداشتن پیدا نکرد؛ نوبتش گذشت.");
            passTurn(seat);
            return;
        }
        state.players[seat].hand.push(card);
        log(who(seat) + " یک کارت از دسته برداشت.");
        if (playable(card)) {
            state.drawnPlayable = true;
            state.drawnCardId = card.id;
            render();
        } else {
            state.drawnPlayable = false;
            render();
            passTurn(seat);
        }
    });

    passBtn.addEventListener("click", () => {
        if (!state || state.over || state.busy || state.pendingWild) return;
        const seat = currentSeat();
        if (isAi(seat)) return;
        if (!state.drawnPlayable) return;
        passTurn(seat);
    });

    newBtn.addEventListener("click", newGame);

    window.Games.uno = {
        start() { newGame(); },
        stop() {
            clearTimeout(timer);
            if (state) state.run++;
            if (window.Result) window.Result.hide();
        },
        save() {
            if (!state || state.over) return null;
            const put = c => {
                const out = { id: c.id, color: c.color, kind: c.kind, value: c.kind === "num" ? c.value : null };
                if (c.color === "wild" && c.chosen) out.chosen = c.chosen;
                return out;
            };
            const turnText = who(state.turn);
            const scores = state.seats.map(s => state.players[s].score);
            return {
                data: {
                    players: state.seats.map(s => ({
                        hand: state.players[s].hand.map(put),
                        score: state.players[s].score
                    })),
                    deck: state.deck.map(put),
                    discard: state.discard.map(put),
                    currentColor: state.currentColor,
                    dir: state.dir,
                    turn: state.turn,
                    round: state.round,
                    drawnPlayable: !!state.drawnPlayable,
                    drawnCardId: state.drawnCardId,
                    pendingWild: state.pendingWild ? { seat: state.pendingWild.seat, idx: state.pendingWild.idx } : null,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "دست " + U.fa(state.round) + " · نوبت " + turnText + " · امتیاز " + scores.map(s => U.fa(s)).join("–")
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d) throw new Error("ذخیرهٔ یونو معتبر نیست");
            meta = meta || {};
            const mode = ["cpu", "duo", "trio", "quad"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const count = mode === "duo" ? 2 : mode === "trio" ? 3 : mode === "quad" ? 4 : 2;
            const seats = Array.from({ length: count }, (_, i) => i);

            const used = new Set();
            let maxId = 0;
            const readCard = raw => {
                if (!raw || typeof raw !== "object") throw new Error("ذخیرهٔ یونو معتبر نیست");
                const id = Math.trunc(Number(raw.id));
                const color = raw.color;
                const kind = raw.kind;
                if (!Number.isInteger(id) || id <= 0 || used.has(id)) throw new Error("ذخیرهٔ یونو معتبر نیست");
                if (["red", "yellow", "green", "blue", "wild"].indexOf(color) === -1) throw new Error("ذخیرهٔ یونو معتبر نیست");
                if (color === "wild") {
                    if (kind !== "wild" && kind !== "wild4") throw new Error("ذخیرهٔ یونو معتبر نیست");
                } else if (["num", "skip", "reverse", "draw2"].indexOf(kind) === -1) {
                    throw new Error("ذخیرهٔ یونو معتبر نیست");
                }
                let value = null;
                if (kind === "num") {
                    value = Math.trunc(Number(raw.value));
                    if (!Number.isFinite(value) || value < 0 || value > 9) throw new Error("ذخیرهٔ یونو معتبر نیست");
                }
                used.add(id);
                if (id > maxId) maxId = id;
                const card = { id: id, color: color, kind: kind, value: value };
                if (color === "wild" && COLORS.indexOf(raw.chosen) !== -1) card.chosen = raw.chosen;
                return card;
            };

            if (!Array.isArray(d.players) || d.players.length !== count) throw new Error("ذخیرهٔ یونو معتبر نیست");
            const players = d.players.map(p => {
                if (!p || typeof p !== "object" || !Array.isArray(p.hand)) throw new Error("ذخیرهٔ یونو معتبر نیست");
                return {
                    hand: p.hand.map(readCard),
                    score: Math.max(0, Math.min(999999, Math.floor(Number(p.score) || 0)))
                };
            });
            if (!Array.isArray(d.deck) || !Array.isArray(d.discard) || d.discard.length === 0) {
                throw new Error("ذخیرهٔ یونو معتبر نیست");
            }
            const deck = d.deck.map(readCard);
            const discard = d.discard.map(readCard);
            if (used.size !== 108) throw new Error("ذخیرهٔ یونو معتبر نیست");

            let turn = Math.trunc(Number(d.turn));
            if (!Number.isFinite(turn) || turn < 0 || turn >= count) turn = 0;
            const round = Math.max(1, Math.floor(Number(d.round) || 1));
            const top = discard[discard.length - 1];
            let currentColor = COLORS.indexOf(d.currentColor) !== -1 ? d.currentColor : top.color;
            if (currentColor === "wild") currentColor = top.chosen || "red";
            const dir = d.dir === -1 ? -1 : 1;
            let drawnCardId = Math.trunc(Number(d.drawnCardId));
            if (!Number.isFinite(drawnCardId) || !used.has(drawnCardId)) drawnCardId = null;
            const drawnPlayable = !!d.drawnPlayable && drawnCardId !== null &&
                players[turn].hand.some(c => c.id === drawnCardId);
            let pendingWild = null;
            if (d.pendingWild && typeof d.pendingWild === "object") {
                const ps = Math.trunc(Number(d.pendingWild.seat));
                const pi = Math.trunc(Number(d.pendingWild.idx));
                if (ps === turn && Number.isInteger(pi) && pi >= 0 && pi < players[turn].hand.length &&
                    players[turn].hand[pi].color === "wild" && !isAiSeat(ps)) {
                    pendingWild = { seat: ps, idx: pi };
                }
            }
            function isAiSeat(seat) { return mode === "cpu" && seat !== 0; }
            if (pendingWild && isAiSeat(pendingWild.seat)) pendingWild = null;

            clearTimeout(timer);
            if (window.Result) window.Result.hide();
            const prevRun = state ? state.run : 0;
            nextCardId = Math.max(nextCardId, maxId + 1);
            state = {
                mode: mode,
                level: level,
                seats: seats,
                players: players,
                deck: deck,
                discard: discard,
                currentColor: currentColor,
                dir: dir,
                turn: turn,
                round: round,
                drawnPlayable: drawnPlayable,
                drawnCardId: drawnCardId,
                pendingWild: pendingWild,
                over: false,
                busy: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };
            logEl.innerHTML = "";
            log("بازی ذخیره‌شده ادامه یافت — دست " + U.fa(round) + " · نوبت " + who(turn) + ".");
            scheduleNext();
        }
    };
})();
