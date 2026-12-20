/* ======================= نبرد پادشاهان ======================= */
(function () {
    "use strict";

    const COLS = 8;
    const ROWS = 5;

    const TYPES = {
        warrior: { name: "جنگجو", face: "⚔️", hp: 34, atk: 9, range: 1, move: 2 },
        archer: { name: "کماندار", face: "🏹", hp: 22, atk: 7, range: 3, move: 2 },
        mage: { name: "جادوگر", face: "🧙", hp: 20, atk: 12, range: 2, move: 2 }
    };

    const ROCKS = new Set([10, 13, 26, 29]);
    const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

    const gridEl = document.getElementById("warGrid");
    const turnEl = document.getElementById("warTurn");
    const statusEl = document.getElementById("warStatus");
    const unitsEl = document.getElementById("warUnits");
    const unitsTitle = document.getElementById("warUnitsTitle");
    const logEl = document.getElementById("warLog");
    const endBtn = document.getElementById("warEnd");
    const newBtn = document.getElementById("warNew");
    const overlay = document.getElementById("warOverlay");
    const overIcon = document.getElementById("warOverIcon");
    const overTitle = document.getElementById("warOverTitle");
    const overText = document.getElementById("warOverText");
    const againBtn = document.getElementById("warAgain");

    let war = null;
    let cells = [];
    let built = false;
    let uid = 0;

    const cheb = (r1, c1, r2, c2) => Math.max(Math.abs(r1 - r2), Math.abs(c1 - c2));
    const cellIndex = (r, c) => r * COLS + c;
    const otherSide = s => (s === "p" ? "e" : "p");

    /* ---------- ساخت شبکه ---------- */
    function buildGrid() {
        if (built) return;
        gridEl.innerHTML = "";
        cells = [];

        for (let r = 0; r < ROWS; r++) {
            for (let c = 0; c < COLS; c++) {
                const el = document.createElement("div");
                const idx = cellIndex(r, c);
                el.className = "wcell" + (ROCKS.has(idx) ? " rock" : "");
                el.dataset.idx = String(idx);
                if (ROCKS.has(idx)) el.innerHTML = '<span class="rock-icon">🪨</span>';
                el.addEventListener("click", () => onCellClick(idx));
                gridEl.appendChild(el);
                cells[idx] = el;
            }
        }
        built = true;
    }

    /* ---------- وضعیت ---------- */
    function makeUnit(side, type, r, c) {
        const t = TYPES[type];
        return { id: ++uid, side, type, r, c, hp: t.hp, maxHp: t.hp, done: false, moved: false };
    }

    function freshState() {
        const conf = (window.AppSettings && AppSettings.war) || { mode: "cpu", level: 2 };
        const units = [];
        const layout = [[1, "warrior"], [4, "mage"], [6, "archer"]];

        layout.forEach(([c, type]) => {
            units.push(makeUnit("p", type, 4, c));
            units.push(makeUnit("e", type, 0, c));
        });

        return {
            units,
            mode: conf.mode,
            level: conf.level,
            turn: "p",
            busy: false,
            over: false,
            selectedId: null,
            reach: new Set(),
            targets: new Set(),
            startedAt: Date.now(),
            run: 0
        };
    }

    function unitAt(r, c) {
        return war.units.find(u => u.r === r && u.c === c);
    }

    const unitLevel = u => TYPES[u.type];

    function humanControls(side) {
        return war.mode === "duo" || side === "p";
    }

    /* ---------- محاسبات ---------- */
    function reachableCells(u) {
        const blocked = new Set(ROCKS);
        war.units.forEach(x => {
            if (x.id !== u.id) blocked.add(cellIndex(x.r, x.c));
        });

        const start = cellIndex(u.r, u.c);
        const dist = new Map([[start, 0]]);
        const queue = [start];
        const maxMove = unitLevel(u).move;

        while (queue.length) {
            const cur = queue.shift();
            const d = dist.get(cur);
            if (d >= maxMove) continue;

            const r = Math.floor(cur / COLS);
            const c = cur % COLS;

            for (const [dr, dc] of DIRS) {
                const nr = r + dr, nc = c + dc;
                if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
                const idx = cellIndex(nr, nc);
                if (blocked.has(idx) || dist.has(idx)) continue;
                dist.set(idx, d + 1);
                queue.push(idx);
            }
        }

        dist.delete(start);
        return dist;
    }

    function targetsFor(u) {
        const range = unitLevel(u).range;
        return war.units.filter(x => x.side !== u.side && cheb(u.r, u.c, x.r, x.c) <= range);
    }

    function selectedUnit() {
        return war.units.find(x => x.id === war.selectedId) || null;
    }

    function selectUnit(u) {
        war.selectedId = u.id;
        const reach = u.moved ? new Map() : reachableCells(u);
        war.reach = new Set(reach.keys());
        war.targets = new Set(targetsFor(u).map(x => x.id));
        statusEl.textContent = "حرکت کن یا دشمن را بزن";
        render();
    }

    function clearSelection() {
        war.selectedId = null;
        war.reach = new Set();
        war.targets = new Set();
        render();
    }

    /* ---------- رندر ---------- */
    function unitHTML(u) {
        const pct = U.clamp((u.hp / u.maxHp) * 100, 0, 100);
        return '<div class="unit ' + u.side + (u.done ? " done" : "") + '">' +
            '<span class="face">' + unitLevel(u).face + "</span>" +
            '<div class="hpbar"><div class="hpfill" style="width:' + pct + '%"></div></div>' +
            "</div>";
    }

    function render() {
        buildGrid();
        const sel = selectedUnit();

        for (let i = 0; i < COLS * ROWS; i++) {
            const el = cells[i];
            const r = Math.floor(i / COLS), c = i % COLS;
            const u = unitAt(r, c);

            el.className = "wcell";
            if (ROCKS.has(i)) el.classList.add("rock");
            if (sel && war.reach.has(i)) el.classList.add("move");
            if (sel && u && war.targets.has(u.id)) el.classList.add("attack");
            if (sel && u && u.id === sel.id) el.classList.add("selected");

            if (u) {
                el.innerHTML = unitHTML(u);
            } else if (ROCKS.has(i)) {
                el.innerHTML = '<span class="rock-icon">🪨</span>';
            } else {
                el.innerHTML = "";
            }
        }

        if (war.over) {
            turnEl.textContent = "نبرد تمام شد";
        } else if (war.mode === "duo") {
            turnEl.textContent = war.turn === "p" ? "نوبت بازیکن ۱" : "نوبت بازیکن ۲";
        } else {
            turnEl.textContent = war.turn === "p" ? "نوبت شما" : "نوبت دشمن";
        }

        endBtn.disabled = war.over || war.busy || !humanControls(war.turn);

        unitsTitle.textContent = war.mode === "duo"
            ? (war.turn === "p" ? "یگان‌های بازیکن ۱" : "یگان‌های بازیکن ۲")
            : (war.turn === "p" ? "یگان‌های شما" : "ارتش دشمن");

        unitsEl.innerHTML = "";
        war.units.filter(u => u.side === war.turn).forEach(u => {
            const row = document.createElement("div");
            row.className = "unit-row" + (u.done ? " dead" : "");
            row.innerHTML =
                '<span class="face">' + unitLevel(u).face + "</span>" +
                '<span class="grow">' + unitLevel(u).name + "</span>" +
                "<span>" + U.fa(Math.max(0, u.hp)) + "/" + U.fa(u.maxHp) + "</span>";
            unitsEl.appendChild(row);
        });

        if (!war.over && humanControls(war.turn) && !war.selectedId) {
            statusEl.textContent = "یک یگان خودت را انتخاب کن";
        }
    }

    function log(text) {
        const row = document.createElement("div");
        row.textContent = text;
        logEl.prepend(row);
        while (logEl.children.length > 24) logEl.removeChild(logEl.lastChild);
    }

    function floatDamage(u, amount) {
        const el = cells[cellIndex(u.r, u.c)];
        const span = document.createElement("span");
        span.className = "dmg-float";
        span.textContent = "−" + U.fa(amount);
        el.appendChild(span);
        setTimeout(() => span.remove(), 900);
    }

    /* ---------- حمله ---------- */
    function attack(attacker, target) {
        const dmg = unitLevel(attacker).atk;
        target.hp -= dmg;
        floatDamage(target, dmg);

        const who = attacker.side === "p"
            ? (war.mode === "duo" ? "بازیکن ۱" : "شما")
            : (war.mode === "duo" ? "بازیکن ۲" : "دشمن");

        log(who + ": " + unitLevel(attacker).name + " به " + unitLevel(target).name +
            " " + U.fa(dmg) + " آسیب زد.");

        if (target.hp <= 0) {
            war.units = war.units.filter(x => x.id !== target.id);
            log("💀 " + unitLevel(target).name + " از میدان حذف شد.");
        }
    }

    function checkEnd() {
        const pAlive = war.units.some(u => u.side === "p");
        const eAlive = war.units.some(u => u.side === "e");

        if (!eAlive || !pAlive) {
            war.over = true;
            war.busy = false;
            war.selectedId = null;
            render();
            showOverlay(!eAlive, pAlive);
            return true;
        }

        return false;
    }

    function showOverlay(playerOneWon, pAlive) {
        if (war.recorded) return;
        war.recorded = true;

        const win = war.mode === "duo"
            ? (playerOneWon ? "بازیکن ۱ برنده شد!" : "بازیکن ۲ برنده شد!")
            : (playerOneWon ? "پیروز شدی!" : "شکست خوردی");

        overIcon.textContent = playerOneWon ? "🏆" : "💀";
        overTitle.textContent = win;
        overText.textContent = war.mode === "duo"
            ? "ارتش حریف نابود شد."
            : (playerOneWon
                ? "ارتش دشمن نابود شد و میدان نبرد از آنِ توست."
                : "ارتش تو نابود شد. دوباره تلاش کن و تاکتیک بهتری بساز.");

        if (war.mode === "duo" && !playerOneWon) overIcon.textContent = "🏆";
        overlay.classList.remove("hidden");
        if (window.FX && (war.mode === "duo" || playerOneWon)) FX.celebrate();
        if (window.AppStats) {
            window.AppStats.record("war", playerOneWon ? "win" : "loss", {
                mode: war.mode,
                level: war.level,
                duration: war.startedAt ? (Date.now() - war.startedAt) / 1000 : 0,
                detail: win
            });
        }
    }

    /* ---------- تعامل ---------- */
    function onCellClick(idx) {
        if (!war || war.over || war.busy) return;
        if (!humanControls(war.turn)) return;

        const r = Math.floor(idx / COLS);
        const c = idx % COLS;
        const u = unitAt(r, c);
        const sel = selectedUnit();

        if (sel) {
            if (u && u.side !== sel.side && war.targets.has(u.id)) {
                attack(sel, u);
                sel.done = true;
                sel.moved = true;
                war.selectedId = null;
                war.reach = new Set();
                war.targets = new Set();
                render();
                checkEnd();
                return;
            }

            if (war.reach.has(idx)) {
                sel.r = r;
                sel.c = c;
                sel.moved = true;
                war.reach = new Set();
                war.targets = new Set(targetsFor(sel).map(x => x.id));
                render();
                return;
            }
        }

        if (u && u.side === war.turn) {
            if (u.done) {
                statusEl.textContent = "این یگان نوبتش را انجام داده است";
                return;
            }
            if (war.selectedId === u.id) clearSelection();
            else selectUnit(u);
            return;
        }

        clearSelection();
    }

    /* ---------- هوش مصنوعی ---------- */
    function chooseAiCell(u, level) {
        const enemies = war.units.filter(x => x.side === "p");
        if (!enemies.length) return null;

        const reach = reachableCells(u);
        const candidates = [[u.r, u.c]];
        reach.forEach((d, idx) => {
            candidates.push([Math.floor(idx / COLS), idx % COLS]);
        });

        if (level === 1) {
            if (Math.random() < 0.5) return [u.r, u.c];
            const options = candidates.slice(1);
            return options.length ? U.pick(options) : [u.r, u.c];
        }

        let best = [u.r, u.c];
        let bestValue = -Infinity;

        for (const [r, c] of candidates) {
            let value = 0;

            for (const enemy of enemies) {
                const dist = cheb(r, c, enemy.r, enemy.c);
                const inRange = dist <= unitLevel(u).range;
                const targetValue = unitLevel(enemy).range >= 2 ? 22 : 12;

                let v = inRange ? (180 - dist * 8 + (level === 3 ? targetValue : 0)) : -dist * 9;
                if (level === 3 && inRange) v -= enemy.hp * 0.4;

                value = Math.max(value, v);
            }

            value += Math.random() * (level === 3 ? 1 : 8);

            if (value > bestValue) {
                bestValue = value;
                best = [r, c];
            }
        }

        return best;
    }

    async function aiTurn() {
        if (!war || war.over || war.mode !== "cpu" || war.turn !== "e") return;

        war.busy = true;
        war.selectedId = null;
        war.reach = new Set();
        war.targets = new Set();
        statusEl.textContent = "دشمن در حال فکر کردن...";
        war.units.forEach(u => {
            if (u.side === "e") { u.done = false; u.moved = false; }
        });
        render();
        log("نوبت دشمن...");

        const run = war.run;

        for (const u of [...war.units.filter(x => x.side === "e")]) {
            if (run !== war.run || war.over) return;
            if (!war.units.includes(u)) continue;

            await U.sleep(400);
            if (run !== war.run || war.over) return;

            if (!war.units.some(x => x.side === "p")) break;

            if (war.level === 1 && Math.random() < 0.45) {
                u.done = true;
                render();
                continue;
            }

            const cell = chooseAiCell(u, war.level);
            if (cell && (cell[0] !== u.r || cell[1] !== u.c)) {
                u.r = cell[0];
                u.c = cell[1];
                u.moved = true;
                render();
                await U.sleep(280);
                if (run !== war.run || war.over) return;
            }

            const targets = targetsFor(u);
            if (targets.length) {
                let target;

                if (war.level === 1) {
                    target = U.pick(targets);
                } else if (war.level === 2) {
                    target = targets.slice().sort((a, b) => a.hp - b.hp)[0];
                } else {
                    const priority = t =>
                        (unitLevel(t).range >= 2 ? 0 : 10) +
                        (t.type === "mage" ? -18 : 0) +
                        t.hp * 0.5;
                    target = targets.slice().sort((a, b) => priority(a) - priority(b))[0];
                }

                attack(u, target);
                render();
                await U.sleep(300);
                if (run !== war.run || war.over) return;
                if (checkEnd()) return;
            }

            u.done = true;
            render();
        }

        if (run !== war.run || war.over) return;
        beginTurn("p");
    }

    /* ---------- نوبت‌ها ---------- */
    function beginTurn(side) {
        if (!war || war.over) return;

        war.turn = side;
        war.busy = false;
        war.selectedId = null;
        war.reach = new Set();
        war.targets = new Set();

        war.units.forEach(u => {
            if (u.side === side) { u.done = false; u.moved = false; }
        });

        if (war.mode === "cpu" && side === "e") {
            war.busy = true;
            render();
            aiTurn();
            return;
        }

        render();
    }

    function endTurn() {
        if (!war || war.over || war.busy) return;
        if (!humanControls(war.turn)) return;

        const next = otherSide(war.turn);
        log(war.mode === "duo"
            ? "نوبت " + (next === "p" ? "بازیکن ۱" : "بازیکن ۲") + " شد."
            : "نوبت دشمن شد.");

        beginTurn(next);
    }

    function newGame() {
        const oldRun = war ? war.run : 0;
        overlay.classList.add("hidden");
        war = freshState();
        war.run = oldRun + 1;
        logEl.innerHTML = "";
        log("نبرد شروع شد. یگان‌ها را حرکت بده و دشمن را نابود کن.");
        render();
    }

    endBtn.addEventListener("click", endTurn);
    newBtn.addEventListener("click", newGame);
    againBtn.addEventListener("click", newGame);

    window.Games.war = {
        start() {
            newGame();
        },
        stop() {
            if (war) {
                war.run++;
                war.busy = false;
            }
        },
        save() {
            if (!war || war.over) return null;
            const turnText = war.mode === "duo"
                ? (war.turn === "p" ? "بازیکن ۱" : "بازیکن ۲")
                : (war.turn === "p" ? "شما" : "دشمن");
            const count = side => war.units.filter(u => u.side === side).length;
            return {
                data: {
                    units: war.units.map(u => ({
                        id: u.id, side: u.side, type: u.type,
                        r: u.r, c: u.c, hp: u.hp, maxHp: u.maxHp,
                        done: !!u.done, moved: !!u.moved
                    })),
                    turn: war.turn,
                    startedAt: war.startedAt
                },
                meta: {
                    mode: war.mode,
                    level: war.level,
                    summary: "نوبت " + turnText + " · " + U.fa(count("p")) + " در برابر " + U.fa(count("e")) + " یگان"
                }
            };
        },
        resume(data, meta) {
            const d = data && typeof data === "object" ? data : null;
            if (!d || !Array.isArray(d.units) || !d.units.length) {
                throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
            }
            meta = meta || {};
            const mode = meta.mode === "duo" ? "duo" : "cpu";
            const level = [1, 2, 3].indexOf(Number(meta.level)) !== -1 ? Number(meta.level) : 2;
            const ids = new Set();
            const occupied = new Set();
            let maxId = uid;
            const units = d.units.map(raw => {
                if (!raw || typeof raw !== "object") throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
                const type = raw.type;
                if (!Object.prototype.hasOwnProperty.call(TYPES, type)) throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
                const side = raw.side === "e" ? "e" : (raw.side === "p" ? "p" : null);
                if (!side) throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
                const id = Math.trunc(Number(raw.id));
                if (!Number.isInteger(id) || id <= 0 || ids.has(id)) throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
                const r = Math.trunc(Number(raw.r));
                const c = Math.trunc(Number(raw.c));
                if (!(r >= 0 && r < ROWS && c >= 0 && c < COLS)) throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
                const idx = cellIndex(r, c);
                if (ROCKS.has(idx) || occupied.has(idx)) throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
                const maxHp = TYPES[type].hp;
                let hp = Math.trunc(Number(raw.hp));
                if (!Number.isFinite(hp)) hp = maxHp;
                hp = Math.max(1, Math.min(maxHp, hp));
                ids.add(id);
                occupied.add(idx);
                if (id > maxId) maxId = id;
                return {
                    id: id, side: side, type: type, r: r, c: c,
                    hp: hp, maxHp: maxHp, done: !!raw.done, moved: !!raw.moved
                };
            });
            if (!units.some(u => u.side === "p") || !units.some(u => u.side === "e")) {
                throw new Error("ذخیرهٔ نبرد پادشاهان معتبر نیست");
            }
            uid = maxId;
            const prevRun = war ? war.run : 0;
            overlay.classList.add("hidden");
            war = {
                units: units,
                mode: mode,
                level: level,
                turn: d.turn === "e" ? "e" : "p",
                busy: false,
                over: false,
                recorded: false,
                selectedId: null,
                reach: new Set(),
                targets: new Set(),
                startedAt: Number.isFinite(d.startedAt) ? d.startedAt : Date.now(),
                run: prevRun + 1
            };
            logEl.innerHTML = "";
            const who = war.mode === "duo"
                ? (war.turn === "e" ? "بازیکن ۲" : "بازیکن ۱")
                : (war.turn === "e" ? "دشمن" : "شما");
            log("بازی ذخیره‌شده ادامه یافت — نوبت " + who + ".");
            if (war.turn === "e" && war.mode === "cpu") {
                beginTurn("e");
            } else {
                render();
            }
        }
    };
})();
