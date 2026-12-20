/* ======================= دومینو ======================= */
(function () {
    "use strict";

    const HAND_2P = 7;
    const HAND_4P = 5;
    const PIPS = { 0: [], 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

    const opponentsEl = document.getElementById("dominoOpponents");
    const chainEl = document.getElementById("dominoChain");
    const handEl = document.getElementById("dominoHand");
    const handCountEl = document.getElementById("dominoHandCount");
    const handTitleEl = document.getElementById("dominoHandTitle");
    const turnEl = document.getElementById("dominoTurn");
    const statusEl = document.getElementById("dominoStatus");
    const scoresEl = document.getElementById("dominoScores");
    const logEl = document.getElementById("dominoLog");
    const boneyardEl = document.getElementById("dominoBoneyard");
    const drawBtn = document.getElementById("dominoDraw");
    const passBtn = document.getElementById("dominoPass");
    const newBtn = document.getElementById("dominoNew");

    let state = null;
    let aiTimer = 0;

    function names() {
        if (!state) return [];
        return state.seats.map(seat => {
            if (seat === 0) return state.mode === "cpu" ? "شما" : "بازیکن ۱";
            return state.mode === "cpu" ? "کامپیوتر " + U.fa(seat) : "بازیکن " + U.fa(seat + 1);
        });
    }

    function isAi(seat) {
        return !!state && state.mode === "cpu" && seat !== 0;
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 28) logEl.removeChild(logEl.lastChild);
    }

    function pipGrid(n) {
        let html = '<span class="pip-grid" aria-hidden="true">';
        for (let i = 0; i < 9; i++) html += "<i" + (PIPS[n].indexOf(i) !== -1 ? ' class="on"' : "") + "></i>";
        return html + "</span>";
    }

    function tileLabel(t) {
        return U.fa(t.a) + "–" + U.fa(t.b);
    }

    function makeSet() {
        const tiles = [];
        for (let a = 0; a <= 6; a++) {
            for (let b = a; b <= 6; b++) tiles.push({ a: a, b: b, id: a * 7 + b });
        }
        for (let i = tiles.length - 1; i > 0; i--) {
            const j = U.rnd(i + 1);
            const tmp = tiles[i];
            tiles[i] = tiles[j];
            tiles[j] = tmp;
        }
        return tiles;
    }

    function handPips(seat) {
        return state.players[seat].hand.reduce((sum, t) => sum + t.a + t.b, 0);
    }

    function legalMovesFor(seat) {
        const hand = state.players[seat].hand;
        const moves = [];
        if (!state.chain.length) {
            hand.forEach((t, i) => moves.push({ tile: i, side: "only", orient: [t.a, t.b] }));
            return moves;
        }
        hand.forEach((t, i) => {
            const matchL = t.a === state.leftEnd || t.b === state.leftEnd;
            const matchR = t.a === state.rightEnd || t.b === state.rightEnd;
            if (matchL) {
                const orient = t.a === state.leftEnd ? [t.b, t.a] : [t.a, t.b];
                moves.push({ tile: i, side: "left", orient: orient });
            }
            if (matchR) {
                const orient = t.a === state.rightEnd ? [t.a, t.b] : [t.b, t.a];
                moves.push({ tile: i, side: "right", orient: orient });
            }
        });
        return moves;
    }

    function currentSeat() {
        return state.seats[state.turn];
    }

    function updateEnds() {
        if (!state.chain.length) {
            state.leftEnd = null;
            state.rightEnd = null;
            return;
        }
        state.leftEnd = state.chain[0].a;
        state.rightEnd = state.chain[state.chain.length - 1].b;
    }

    /* ---------- رندر ---------- */
    function render() {
        if (!state) return;
        const who = names();
        const seat = currentSeat();
        const moves = state.over ? [] : legalMovesFor(seat);
        const humanTurn = !state.over && !state.busy && !isAi(seat);
        const activeSeat = humanTurn ? seat : 0;
        const handMoves = humanTurn ? moves : [];
        const playableTiles = new Set(handMoves.map(m => m.tile));

        /* حریف‌ها / بازیکنان */
        opponentsEl.innerHTML = "";
        state.seats.forEach(s => {
            if (s === 0) return;
            const box = document.createElement("div");
            box.className = "domino-opponent" + (seat === s && !state.over ? " current" : "");
            box.innerHTML =
                '<span class="domino-opponent-name"></span>' +
                '<span class="domino-opponent-cards" aria-hidden="true">' +
                    new Array(state.players[s].hand.length + 1).join("<i></i>") +
                "</span>" +
                '<span class="domino-opponent-count">' + U.fa(state.players[s].hand.length) + " سنگ</span>";
            box.querySelector(".domino-opponent-name").textContent = who[s];
            opponentsEl.appendChild(box);
        });

        /* زنجیره */
        chainEl.innerHTML = "";
        if (!state.chain.length) {
            const empty = document.createElement("div");
            empty.className = "domino-empty";
            empty.textContent = "هنوز سنگی روی زمین نیست؛ اولین سنگ را بگذار.";
            chainEl.appendChild(empty);
        } else {
            state.chain.forEach((t, idx) => {
                const tile = document.createElement("div");
                tile.className = "domino-tile placed" + (idx === 0 ? " left-end" : "") + (idx === state.chain.length - 1 ? " right-end" : "");
                tile.innerHTML = '<span class="domino-half">' + pipGrid(t.a) + '<b>' + U.fa(t.a) + "</b></span>" +
                    '<span class="domino-half">' + pipGrid(t.b) + '<b>' + U.fa(t.b) + "</b></span>";
                tile.setAttribute("aria-label", "سنگ " + tileLabel(t));
                chainEl.appendChild(tile);
            });
        }

        /* دست بازیکن فعال */
        handEl.innerHTML = "";
        const hand = state.players[activeSeat].hand;
        if (handTitleEl) {
            handTitleEl.firstChild.textContent = state.mode === "cpu" ? "سنگ‌های تو " : "سنگ‌های " + who[activeSeat] + " ";
        }
        if (!hand.length) {
            const done = document.createElement("div");
            done.className = "domino-empty";
            done.textContent = "دستی باقی نمانده است.";
            handEl.appendChild(done);
        }
        hand.forEach((t, i) => {
            const movesForTile = handMoves.filter(m => m.tile === i && m.side !== "only");
            const leftOK = humanTurn && handMoves.some(m => m.tile === i && (m.side === "left" || m.side === "only"));
            const rightOK = humanTurn && handMoves.some(m => m.tile === i && (m.side === "right" || m.side === "only"));
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "domino-tile hand" +
                (humanTurn && playableTiles.has(i) ? " playable" : "") +
                (humanTurn && playableTiles.has(i) ? " dim" : "");
            btn.dataset.tile = String(i);
            btn.setAttribute("aria-label", "سنگ " + tileLabel(t) + (humanTurn && playableTiles.has(i) ? " — قابل بازی" : ""));
            const both = movesForTile.length > 1 && state.leftEnd !== state.rightEnd;
            btn.innerHTML =
                '<span class="domino-half' + (leftOK && both ? " side-ok" : "") + '"' + (both && leftOK ? ' data-side="left"' : "") + ">" +
                    pipGrid(t.a) + "<b>" + U.fa(t.a) + "</b></span>" +
                '<span class="domino-half' + (rightOK && both ? " side-ok" : "") + '"' + (both && rightOK ? ' data-side="right"' : "") + ">" +
                    pipGrid(t.b) + "<b>" + U.fa(t.b) + "</b></span>";
            if (humanTurn && playableTiles.has(i) && both) btn.title = "برای بازی از سمت چپ یا راست سنگ کلیک کن";
            else if (humanTurn && playableTiles.has(i)) btn.title = "کلیک برای بازی";
            btn.disabled = !humanTurn || !playableTiles.has(i);
            handEl.appendChild(btn);
        });
        handCountEl.textContent = "(" + U.fa(hand.length) + ")";

        /* نوبت و وضعیت */
        if (state.over) {
            turnEl.textContent = "دست تمام شد";
        } else {
            turnEl.textContent = "نوبت " + who[state.turn];
        }
        if (!state.over) {
            if (state.busy || isAi(seat)) {
                statusEl.textContent = "منتظر حرکت " + who[seat] + " بمان...";
            } else if (!moves.length) {
                statusEl.textContent = state.boneyard.length
                    ? "سنگ قابل بازی نداری؛ از انبار بردار."
                    : "سنگ قابل بازی نداری؛ پاس بده.";
            } else {
                statusEl.textContent = "یکی از سنگ‌های روشن را بازی کن.";
            }
        }
        drawBtn.disabled = !humanTurn || moves.length > 0 || state.boneyard.length === 0;
        passBtn.disabled = !humanTurn || moves.length > 0 || state.boneyard.length > 0;
        boneyardEl.textContent = U.fa(state.boneyard.length);

        /* امتیازها */
        scoresEl.innerHTML = "";
        state.seats.forEach(s => {
            const row = document.createElement("div");
            row.className = "player-chip" + (seat === s && !state.over ? " current" : "");
            row.innerHTML =
                '<span class="chip-dot" style="background:' + ["#8b7bff", "#2fd6e8", "#f472b6", "#fbbf24"][s] + '"></span>' +
                '<span class="grow"></span>' +
                '<span class="chip-tag">' + U.fa(state.players[s].score) + " برد</span>";
            row.querySelector(".grow").textContent = who[s];
            scoresEl.appendChild(row);
        });
    }

    /* ---------- جریان بازی ---------- */
    function scheduleNext() {
        if (!state || state.over) return;
        render();
        if (isAi(currentSeat())) {
            const run = state.run;
            clearTimeout(aiTimer);
            aiTimer = setTimeout(() => {
                if (!state || state.run !== run || state.over) return;
                aiTurn();
            }, 620);
        }
    }

    function chooseAiMove(seat, moves) {
        if (state.level === 1) return U.pick(moves);
        let best = moves[0];
        let bestScore = -Infinity;
        moves.forEach(mv => {
            const tile = state.players[seat].hand[mv.tile];
            let score = tile.a + tile.b;
            if (tile.a === tile.b) score += 14;
            const newLeft = mv.side === "left" ? mv.orient[0] : state.leftEnd;
            const newRight = mv.side === "right" ? mv.orient[1] : state.rightEnd;
            if (newLeft === newRight && state.chain.length) score += 16;
            if (state.level === 3) {
                let follow = 0;
                state.players[seat].hand.forEach((t, i) => {
                    if (i === mv.tile) return;
                    if (t.a === newLeft || t.b === newLeft || t.a === newRight || t.b === newRight) follow++;
                });
                score += follow * 22;
                if (state.players[seat].hand.length === 1) score += 5000;
                if (state.level === 3 && state.players[seat].hand.length <= 2) {
                    score += tile.a + tile.b + 6;
                }
            }
            if (score > bestScore) {
                bestScore = score;
                best = mv;
            }
        });
        return best;
    }

    function playMove(seat, move) {
        if (!state || state.over || seat !== currentSeat()) return;
        const p = state.players[seat];
        const tile = p.hand.splice(move.tile, 1)[0];
        const entry = { a: move.orient[0], b: move.orient[1], seat: seat };
        if (move.side === "left") state.chain.unshift(entry);
        else state.chain.push(entry);
        updateEnds();
        state.passCount = 0;

        log((names()[seat]) + " سنگ " + tileLabel(tile) + " را " +
            (move.side === "left" ? "سمت چپ" : move.side === "right" ? "سمت راست" : "وسط زمین") + " گذاشت.");

        if (p.hand.length === 0) {
            endRound(seat, false);
            return;
        }

        state.turn = (state.turn + 1) % state.seats.length;
        scheduleNext();
    }

    function drawFor(seat) {
        if (!state || state.over || seat !== currentSeat()) return false;
        if (!state.boneyard.length) return false;
        const tile = state.boneyard.pop();
        state.players[seat].hand.push(tile);
        log(names()[seat] + " سنگ " + tileLabel(tile) + " را از انبار برداشت.");
        render();
        return true;
    }

    function passTurn(seat) {
        if (!state || state.over || seat !== currentSeat()) return;
        if (legalMovesFor(seat).length) return;
        state.passCount++;
        log(names()[seat] + " پاس داد.");
        if (state.passCount >= state.seats.length) {
            endBlocked();
            return;
        }
        state.turn = (state.turn + 1) % state.seats.length;
        scheduleNext();
    }

    function aiTurn() {
        if (!state || state.over) return;
        const seat = currentSeat();
        if (!isAi(seat)) return;
        state.busy = true;
        render();
        const run = state.run;
        aiTimer = setTimeout(() => {
            if (!state || state.run !== run || state.over) return;
            state.busy = false;
            let moves = legalMovesFor(seat);
            let guard = 0;
            while (!moves.length && state.boneyard.length && guard < 40) {
                drawFor(seat);
                moves = legalMovesFor(seat);
                guard++;
            }
            if (moves.length) {
                playMove(seat, chooseAiMove(seat, moves));
            } else {
                passTurn(seat);
            }
        }, 420);
    }

    function endBlocked() {
        const who = names();
        const totals = state.seats.map(s => handPips(s));
        const min = Math.min.apply(null, totals);
        const winners = state.seats.filter(s => handPips(s) === min);
        state.over = true;
        state.busy = false;
        if (winners.length === 1) {
            state.players[winners[0]].score++;
            finishRound(winners[0], true, false);
        } else {
            finishRound(-1, true, true);
        }
    }

    function endRound(winner, blocked) {
        state.over = true;
        state.busy = false;
        state.players[winner].score++;
        finishRound(winner, blocked, false);
    }

    function finishRound(winnerSeat, blocked, tied) {
        const who = names();
        const duration = Math.max(1, Math.round((Date.now() - state.startedAt) / 1000));
        render();

        let title, text, outcome, icon = "🏆";
        if (tied) {
            outcome = "draw";
            title = "مساوی!";
            text = "همه بازیکنان سنگ‌هایشان را بازی کردند و امتیازها برابر شد.";
            icon = "🤝";
        } else if (winnerSeat === 0) {
            outcome = "win";
            title = state.mode === "cpu" ? "تو بردی!" : "بازیکن ۱ برد!";
            text = blocked
                ? "همه پاس دادند و تو کمترین سنگ باقی‌مانده را داشتی."
                : "اول از همه دستت را خالی کردی!";
        } else {
            outcome = "loss";
            title = who[winnerSeat] + " برد";
            text = blocked
                ? who[winnerSeat] + " کمترین سنگ باقی‌مانده را داشت."
                : who[winnerSeat] + " اول از همه دستش را خالی کرد.";
            icon = "🎴";
        }
        log("🏁 " + title);
        if (window.FX) {
            if (outcome === "win" || (state.mode !== "cpu" && winnerSeat === 0)) FX.celebrate();
            else if (window.FX.sound) FX.sound("click");
        }
        if (window.AppStats) {
            window.AppStats.record("domino", outcome, {
                mode: state.mode,
                level: state.level,
                duration: duration,
                detail: blocked ? "دست بسته" : "خالی کردن دست"
            });
        }
        if (window.Result) {
            window.Result.show({
                icon: icon,
                title: title,
                text: text,
                stats: [
                    { label: "بردهای این نشست", value: U.fa(state.players[0].score) },
                    { label: "زمان دست", value: U.fa(duration) + " ثانیه" }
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
        state.run++;
        clearTimeout(aiTimer);
        const tiles = makeSet();
        const count = state.seats.length === 2 ? HAND_2P : HAND_4P;
        state.players.forEach(p => { p.hand = []; });
        state.seats.forEach(s => {
            for (let i = 0; i < count; i++) state.players[s].hand.push(tiles.pop());
        });
        state.boneyard = tiles;
        state.chain = [];
        state.leftEnd = null;
        state.rightEnd = null;
        state.passCount = 0;
        state.over = false;
        state.busy = false;
        state.round++;
        state.startedAt = Date.now();
        state.starter = (state.round - 1) % state.seats.length;
        state.turn = state.starter;
        logEl.innerHTML = "";
        log("دست " + U.fa(state.round) + " شروع شد. نوبت " + names()[state.turn] + " است.");
        scheduleNext();
    }

    function newGame() {
        if (window.Result) window.Result.hide();
        clearTimeout(aiTimer);
        const conf = (window.AppSettings && AppSettings.domino) || { mode: "cpu", level: 2 };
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
            boneyard: [],
            chain: [],
            leftEnd: null,
            rightEnd: null,
            turn: 0,
            passCount: 0,
            round: 0,
            starter: 0,
            over: false,
            busy: false,
            startedAt: Date.now(),
            run: prevRun
        };
        newRound();
    }

    /* ---------- ورودی ---------- */
    handEl.addEventListener("click", e => {
        if (!state || state.over || state.busy || isAi(currentSeat())) return;
        const btn = e.target.closest(".domino-tile.hand");
        if (!btn || btn.disabled) return;
        const seat = currentSeat();
        const idx = Number(btn.dataset.tile);
        const moves = legalMovesFor(seat).filter(m => m.tile === idx);
        if (!moves.length) return;
        let move = moves[0];
        if (moves.length > 1) {
            const sideEl = e.target.closest("[data-side]");
            if (sideEl) {
                const want = sideEl.dataset.side;
                move = moves.find(m => m.side === want) || move;
            } else {
                /* کلیک روی نیمهٔ دیگر: نزدیک‌ترین سمت */
                const rect = btn.getBoundingClientRect();
                const rel = (e.clientX - rect.left) / rect.width;
                move = moves.find(m => m.side === (rel < 0.5 ? "left" : "right")) || move;
            }
        }
        playMove(seat, move);
    });

    drawBtn.addEventListener("click", () => {
        if (!state || state.over || state.busy) return;
        if (isAi(currentSeat())) return;
        if (legalMovesFor(currentSeat()).length) return;
        if (drawFor(currentSeat())) {
            const moves = legalMovesFor(currentSeat());
            if (moves.length) statusEl.textContent = "سنگ برداشتی قابل بازی است!";
        }
    });

    passBtn.addEventListener("click", () => {
        if (!state || state.over || state.busy) return;
        if (isAi(currentSeat())) return;
        passTurn(currentSeat());
    });

    newBtn.addEventListener("click", newGame);

    window.Games.domino = {
        start() { newGame(); },
        stop() {
            clearTimeout(aiTimer);
            if (state) state.run++;
            if (window.Result) window.Result.hide();
        },
        save() {
            if (!state || state.over) return null;
            const turnText = names()[state.turn];
            const scores = state.seats.map(s => state.players[s].score);
            return {
                data: {
                    players: state.seats.map(s => ({
                        hand: state.players[s].hand.map(t => t.id),
                        score: state.players[s].score
                    })),
                    boneyard: state.boneyard.map(t => t.id),
                    chain: state.chain.map(e => [e.a, e.b, e.seat]),
                    turn: state.turn,
                    passCount: state.passCount,
                    round: state.round,
                    starter: state.starter,
                    startedAt: state.startedAt
                },
                meta: {
                    mode: state.mode,
                    level: state.level,
                    summary: "دست " + U.fa(state.round) + " · نوبت " + turnText + " · بردها " + scores.map(s => U.fa(s)).join("–")
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d) throw new Error("ذخیرهٔ دومینو معتبر نیست");
            meta = meta || {};
            const mode = ["cpu", "duo", "trio", "quad"].indexOf(meta.mode) !== -1 ? meta.mode : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const count = mode === "duo" ? 2 : mode === "trio" ? 3 : mode === "quad" ? 4 : 2;
            const seats = Array.from({ length: count }, (_, i) => i);

            const tileFromId = id => {
                if (!Number.isInteger(id) || id < 0 || id >= 49) return null;
                const a = Math.floor(id / 7);
                const b = id % 7;
                if (a > b) return null;
                return { a: a, b: b, id: id };
            };
            const used = new Set();
            const takeTile = id => {
                const t = tileFromId(id);
                if (!t || used.has(t.id)) throw new Error("ذخیرهٔ دومینو معتبر نیست");
                used.add(t.id);
                return t;
            };

            if (!Array.isArray(d.players) || d.players.length !== count) {
                throw new Error("ذخیرهٔ دومینو معتبر نیست");
            }
            const players = d.players.map(p => {
                if (!p || typeof p !== "object" || !Array.isArray(p.hand)) {
                    throw new Error("ذخیرهٔ دومینو معتبر نیست");
                }
                const score = Math.max(0, Math.min(9999, Math.floor(Number(p.score) || 0)));
                return { hand: p.hand.map(takeTile), score: score };
            });
            if (!Array.isArray(d.boneyard)) throw new Error("ذخیرهٔ دومینو معتبر نیست");
            const boneyard = d.boneyard.map(takeTile);
            if (!Array.isArray(d.chain)) throw new Error("ذخیرهٔ دومینو معتبر نیست");
            const chain = d.chain.map(e => {
                if (!Array.isArray(e) || e.length !== 3) throw new Error("ذخیرهٔ دومینو معتبر نیست");
                const a = Math.trunc(Number(e[0]));
                const b = Math.trunc(Number(e[1]));
                const seat = Math.trunc(Number(e[2]));
                if (!(a >= 0 && a <= 6) || !(b >= 0 && b <= 6)) throw new Error("ذخیرهٔ دومینو معتبر نیست");
                if (!(seat >= 0 && seat < count)) throw new Error("ذخیرهٔ دومینو معتبر نیست");
                const t = takeTile(Math.min(a, b) * 7 + Math.max(a, b));
                return { a: t.a === a ? a : a, b: b, seat: seat };
            });
            /* همهٔ ۲۸ سنگ باید دقیقاً یک بار در دست‌ها، انبار یا زنجیره باشند */
            if (used.size !== 28) throw new Error("ذخیرهٔ دومینو معتبر نیست");

            let turn = Math.trunc(Number(d.turn));
            if (!Number.isFinite(turn) || turn < 0 || turn >= count) turn = 0;
            const round = Math.max(1, Math.floor(Number(d.round) || 1));
            const passCount = Math.max(0, Math.min(count, Math.floor(Number(d.passCount) || 0)));
            const prevRun = state ? state.run : 0;
            clearTimeout(aiTimer);

            state = {
                mode: mode,
                level: level,
                seats: seats,
                players: players,
                boneyard: boneyard,
                chain: chain,
                leftEnd: null,
                rightEnd: null,
                turn: turn,
                passCount: passCount,
                round: round,
                starter: (round - 1) % count,
                over: false,
                busy: false,
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };
            updateEnds();

            /* اگر هیچ سنگی در دست‌ها و انبار نمانده باشد، دست تمام است */
            if (state.chain.length + players.reduce((n, p) => n + p.hand.length, 0) + boneyard.length !== 28) {
                throw new Error("ذخیرهٔ دومینو معتبر نیست");
            }
            logEl.innerHTML = "";
            clearTimeout(aiTimer);
            aiTimer = 0;
            if (window.Result) window.Result.hide();
            log("بازی ذخیره‌شده ادامه یافت — دست " + U.fa(round) + " · نوبت " + names()[turn] + ".");
            scheduleNext();
        }
    };
})();
