/* ======================= حافظهٔ تصویری ======================= */
(function () {
    "use strict";

    const EMOJIS = [
        "🦊", "🐼", "🦁", "🐸", "🐵", "🐧", "🦄", "🐙",
        "🐢", "🦋", "🌸", "🍉", "🍕", "🚀", "⚽", "🎸",
        "🌙", "🍀", "🐳", "🎈"
    ];
    const MODE_PLAYERS = { duo: 2, trio: 3, quad: 4 };
    const NAMES = ["بازیکن ۱", "بازیکن ۲", "بازیکن ۳", "بازیکن ۴"];
    const COLORS = ["#38bdf8", "#fb7185", "#fbbf24", "#34d399"];
    const SHAPES = ["●", "◆", "▲", "■"];
    const PAIRS = 8;

    const boardEl = document.getElementById("memoryBoard");
    const turnEl = document.getElementById("memoryTurn");
    const statusEl = document.getElementById("memoryStatus");
    const scoresEl = document.getElementById("memoryScores");
    const logEl = document.getElementById("memoryLog");
    const newBtn = document.getElementById("memoryNew");

    let game = null;
    let cardEls = [];
    let seq = 0;

    function addLog(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 12) logEl.removeChild(logEl.lastChild);
    }

    function shuffle(list) {
        for (let i = list.length - 1; i > 0; i--) {
            const j = U.rnd(i + 1);
            const tmp = list[i];
            list[i] = list[j];
            list[j] = tmp;
        }
        return list;
    }

    function buildCards() {
        boardEl.innerHTML = "";
        cardEls = game.cards.map((card, i) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "memory-card";
            btn.dataset.i = String(i);
            btn.innerHTML =
                '<span class="memory-inner">' +
                    '<span class="memory-face back">✦</span>' +
                    '<span class="memory-face front">' + card.emoji + "</span>" +
                "</span>";
            btn.addEventListener("click", () => onCard(i));
            boardEl.appendChild(btn);
            return btn;
        });
    }

    function checkOver() {
        if (!game.cards.every(c => c.matched)) return;
        game.over = true;
        let max = 0;
        game.scores.forEach(s => { if (s > max) max = s; });
        game.winners = [];
        game.scores.forEach((s, i) => { if (s === max) game.winners.push(i); });
        if (game.winners.length > 1) {
            addLog("🤝 مساوی! " + game.winners.map(i => NAMES[i]).join("، ") + " با " + U.fa(max) + " جفت.");
        } else {
            addLog("🎉 " + NAMES[game.winners[0]] + " با " + U.fa(max) + " جفت برنده شد!");
        }
        if (window.FX) FX.celebrate();
        game.max = max;
        if (window.AppStats) {
            const outcome = game.winners.length > 1 ? "draw" : (game.winners[0] === 0 ? "win" : "loss");
            window.AppStats.record("memory", outcome, {
                mode: game.mode,
                duration: game.startedAt ? (Date.now() - game.startedAt) / 1000 : 0,
                score: max,
                scoreLabel: U.fa(max) + " جفت",
                detail: game.winners.length > 1
                    ? "مساوی با " + U.fa(max) + " جفت"
                    : NAMES[game.winners[0]] + " با " + U.fa(max) + " جفت"
            });
        }
        const run = game.run;
        setTimeout(() => {
            if (!game || game.run !== run || !game.over) return;
            showResult();
        }, 700);
    }

    function showResult() {
        if (!game || !game.over || !window.Result) return;
        const tied = game.winners.length > 1;
        const winner = tied ? -1 : game.winners[0];
        const max = game.max || 0;
        const stats = [];
        for (let i = 0; i < game.players; i++) {
            const inWinners = game.winners.indexOf(i) !== -1;
            const mark = tied && inWinners ? " 🤝" : (!tied && i === winner ? " 🏆" : "");
            stats.push({ label: NAMES[i] + mark, value: U.fa(game.scores[i]) + " جفت" });
        }
        Result.show({
            icon: tied ? "🤝" : "🏆",
            title: tied ? "مساوی!" : NAMES[winner] + " برنده شد!",
            text: tied
                ? game.winners.map(i => NAMES[i]).join("، ") + " هر کدام " + U.fa(max) + " جفت پیدا کردند."
                : "با " + U.fa(max) + " جفت، بیشترین جفت را پیدا کرد.",
            stats,
            actions: [
                { label: "بازی مجدد", onClick: newGame },
                { label: "تغییر حالت", kind: "ghost", onClick: () => App.openSetup("memory") },
                { label: "بازگشت به خانه", kind: "ghost", onClick: () => App.show("home") }
            ]
        });
    }

    function onCard(i) {
        if (!game || game.over || game.busy) return;
        const card = game.cards[i];
        if (!card || card.matched || card.flipped) return;

        card.flipped = true;
        game.picked.push(i);

        if (game.picked.length === 1) {
            render();
            return;
        }

        game.busy = true;
        const a = game.picked[0];
        const b = game.picked[1];
        const run = game.run;

        if (game.cards[a].emoji === game.cards[b].emoji) {
            game.wrong = null;
            render();
            setTimeout(() => {
                if (!game || game.run !== run) return;
                game.cards[a].matched = true;
                game.cards[b].matched = true;
                game.scores[game.turn]++;
                game.picked = [];
                game.busy = false;
                addLog(NAMES[game.turn] + " جفت " + game.cards[a].emoji + " را پیدا کرد.");
                checkOver();
                render();
            }, 480);
        } else {
            game.wrong = [a, b];
            render();
            setTimeout(() => {
                if (!game || game.run !== run) return;
                game.cards[a].flipped = false;
                game.cards[b].flipped = false;
                game.picked = [];
                game.wrong = null;
                game.busy = false;
                if (!game.over) game.turn = (game.turn + 1) % game.players;
                render();
            }, 1000);
        }
    }

    function render() {
        if (!game) return;

        cardEls.forEach((el, i) => {
            const card = game.cards[i];
            const faceUp = card.matched || card.flipped;
            let cls = "memory-card";
            if (faceUp) cls += " flipped";
            if (card.matched) cls += " matched";
            if (game.wrong && game.wrong.indexOf(i) !== -1) cls += " wrong";
            el.className = cls;
            el.disabled = card.matched || game.over;
            el.setAttribute("aria-label", card.matched ? "جفت پیدا شد" : faceUp ? "کارت " + card.emoji : "کارت پشت‌رو " + U.fa(i + 1));
        });

        let html = "";
        for (let i = 0; i < game.players; i++) {
            const current = !game.over && i === game.turn;
            html += '<div class="player-chip' + (current ? " current" : "") + '">' +
                '<span class="chip-dot" style="background:' + COLORS[i] + ';box-shadow:0 0 10px ' + COLORS[i] + '"></span>' +
                '<span class="chip-shape" style="color:' + COLORS[i] + '" aria-hidden="true">' + SHAPES[i] + "</span>" +
                '<span class="grow">' + NAMES[i] + "</span>" +
                '<strong style="color:' + COLORS[i] + '">' + U.fa(game.scores[i]) + "</strong>" +
                '<span class="chip-tag">جفت</span></div>';
        }
        scoresEl.innerHTML = html;

        if (game.over) {
            turnEl.textContent = "پایان بازی";
            if (game.winners.length > 1) {
                statusEl.textContent = "🤝 مساوی! " + game.winners.map(i => NAMES[i]).join("، ") + " هر کدام " + U.fa(game.scores[game.winners[0]]) + " جفت پیدا کردند.";
            } else {
                statusEl.textContent = "🎉 " + NAMES[game.winners[0]] + " با " + U.fa(game.scores[game.winners[0]]) + " جفت برنده شد!";
            }
        } else if (game.busy && game.picked.length === 2) {
            turnEl.textContent = "نوبت " + NAMES[game.turn];
            statusEl.textContent = game.wrong ? "این دو کارت جفت نبودند!" : "جفت شد! آفرین 🎉";
        } else if (game.picked.length === 1) {
            turnEl.textContent = "نوبت " + NAMES[game.turn];
            statusEl.textContent = "یک کارت دیگر انتخاب کن";
        } else {
            turnEl.textContent = "نوبت " + NAMES[game.turn];
            statusEl.textContent = "دو کارت را برگردان و جفت پیدا کن";
        }
    }

    function newGame() {
        if (window.Result) Result.hide();
        const conf = (window.AppSettings && AppSettings.memory) || { mode: "duo" };
        const mode = MODE_PLAYERS[conf.mode] ? conf.mode : "duo";
        const players = MODE_PLAYERS[mode];

        const chosen = shuffle(EMOJIS.slice()).slice(0, PAIRS);
        const deck = shuffle(chosen.concat(chosen)).map(emoji => ({
            emoji,
            flipped: false,
            matched: false
        }));

        game = {
            mode,
            players,
            cards: deck,
            turn: 0,
            scores: new Array(players).fill(0),
            picked: [],
            wrong: null,
            busy: false,
            over: false,
            winners: [],
            startedAt: Date.now(),
            run: ++seq
        };

        logEl.innerHTML = "";
        addLog("بازی حافظه با " + U.fa(players) + " بازیکن شروع شد — " + U.fa(PAIRS) + " جفت کارت.");
        buildCards();
        render();
    }

    newBtn.addEventListener("click", newGame);

    window.Games.memory = {
        start() {
            newGame();
        },
        stop() {
            if (game) {
                game.run = ++seq;
                game = null;
            }
            boardEl.innerHTML = "";
            cardEls = [];
            if (window.Result) Result.hide();
        },
        save() {
            if (!game || game.over) return null;

            /* اگر ذخیره دقیقاً میان دو کارتِ برگشته باشد، نتیجهٔ همان دو کارت را قبل از ذخیره اعمال می‌کنیم */
            const cards = game.cards.map(c => ({ emoji: c.emoji, flipped: !!c.flipped, matched: !!c.matched }));
            const scores = game.scores.slice();
            let turn = game.turn;
            let picked = game.picked.slice();

            if (picked.length === 2) {
                const a = picked[0];
                const b = picked[1];
                if (cards[a] && cards[b] && !cards[a].matched && !cards[b].matched && a !== b) {
                    if (cards[a].emoji === cards[b].emoji) {
                        cards[a].matched = true;
                        cards[b].matched = true;
                        scores[turn] = (scores[turn] || 0) + 1;
                    } else {
                        turn = (turn + 1) % game.players;
                    }
                }
                cards.forEach(c => { if (!c.matched) c.flipped = false; });
                picked = [];
            } else if (picked.length === 1) {
                picked = picked.filter(i => cards[i] && !cards[i].matched && cards[i].flipped).slice(0, 1);
            } else {
                picked = [];
            }
            if (cards.every(c => c.matched)) return null;

            const pairsFound = cards.filter(c => c.matched).length / 2;
            return {
                data: {
                    mode: game.mode,
                    cards: cards,
                    turn: turn,
                    scores: scores,
                    picked: picked,
                    startedAt: game.startedAt
                },
                meta: {
                    mode: game.mode,
                    summary: U.fa(pairsFound) + " از " + U.fa(PAIRS) + " جفت · نوبت " + NAMES[turn]
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.cards) || d.cards.length !== PAIRS * 2) {
                throw new Error("ذخیرهٔ حافظهٔ تصویری معتبر نیست");
            }
            const counts = {};
            const cards = [];
            for (let i = 0; i < d.cards.length; i++) {
                const c = d.cards[i];
                if (!c || typeof c.emoji !== "string" || EMOJIS.indexOf(c.emoji) === -1) {
                    throw new Error("ذخیرهٔ حافظهٔ تصویری معتبر نیست");
                }
                counts[c.emoji] = (counts[c.emoji] || 0) + 1;
                const matched = !!c.matched;
                cards.push({ emoji: c.emoji, matched: matched, flipped: !matched && !!c.flipped });
            }
            const kinds = Object.keys(counts);
            if (kinds.length !== PAIRS || kinds.some(k => counts[k] !== 2 || EMOJIS.indexOf(k) === -1)) {
                throw new Error("ذخیرهٔ حافظهٔ تصویری معتبر نیست");
            }
            meta = meta || {};
            const mode = MODE_PLAYERS[d.mode] ? d.mode : (MODE_PLAYERS[meta.mode] ? meta.mode : "duo");
            const players = MODE_PLAYERS[mode];
            if (cards.every(c => c.matched)) throw new Error("ذخیرهٔ حافظهٔ تصویری معتبر نیست");

            const scores = new Array(players).fill(0);
            if (Array.isArray(d.scores)) {
                for (let i = 0; i < players; i++) {
                    const v = Math.trunc(Number(d.scores[i]));
                    scores[i] = Number.isFinite(v) && v >= 0 ? Math.min(PAIRS, v) : 0;
                }
            }
            let turn = Math.trunc(Number(d.turn));
            if (!Number.isFinite(turn) || turn < 0 || turn >= players) turn = 0;
            const picked = (Array.isArray(d.picked) ? d.picked : [])
                .filter(i => Number.isInteger(i) && i >= 0 && i < cards.length && !cards[i].matched && cards[i].flipped)
                .slice(0, 1);

            if (window.Result) Result.hide();
            game = {
                mode: mode,
                players: players,
                cards: cards,
                turn: turn,
                scores: scores,
                picked: picked,
                wrong: null,
                busy: false,
                over: false,
                winners: [],
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: ++seq
            };
            boardEl.innerHTML = "";
            logEl.innerHTML = "";
            addLog("بازی ذخیره‌شده ادامه یافت — " + U.fa(PAIRS) + " جفت کارت.");
            buildCards();
            render();
        }
    };
})();
