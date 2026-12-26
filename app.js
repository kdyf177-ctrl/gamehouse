/* ابزارهای مشترک، مسیریابی و انتخاب حالت/سختی */
(function () {
    "use strict";

    const U = {
        sleep(ms) {
            return new Promise(resolve => setTimeout(resolve, ms));
        },
        rnd(n) {
            return Math.floor(Math.random() * n);
        },
        pick(arr) {
            return arr[Math.floor(Math.random() * arr.length)];
        },
        fa(value) {
            const text = String(value);
            if (window.I18N && I18N.lang === "en") return text;
            return text.replace(/[0-9]/g, d => "۰۱۲۳۴۵۶۷۸۹"[d]);
        },
        clamp(v, min, max) {
            return Math.max(min, Math.min(max, v));
        },
        el(tag, className, html) {
            const node = document.createElement(tag);
            if (className) node.className = className;
            if (html !== undefined) node.innerHTML = html;
            return node;
        },
        dieHTML(n) {
            const pips = {
                1: [4], 2: [0, 8], 3: [0, 4, 8],
                4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8],
                6: [0, 2, 3, 5, 6, 8]
            }[n] || [];
            let html = '<span class="die-visual" role="img" aria-label="' + U.fa(n) + '">';
            for (let i = 0; i < 9; i++) {
                html += '<i' + (pips.indexOf(i) !== -1 ? ' class="on"' : '') + '></i>';
            }
            return html + "</span>";
        }
    };

    const isEnglish = () => !!(window.I18N && I18N.lang === "en");
    const tr = value => (window.I18N ? I18N.t(value) : value);

    window.U = U;

    /* ---------- ذخیره‌سازی محلی: علاقه‌مندی‌ها، اخیراً بازی‌شده و آخرین تنظیمات ---------- */
    const STORE_KEYS = {
        favorites: "arena.favorites",
        recent: "arena.recent",
        settings: "arena.settings",
        prefs: "arena.prefs",
        profile: "arena.profile",
        saves: "arena.saves",
        players: "arena.players"
    };

    function readStore(key, fallback) {
        try {
            const raw = localStorage.getItem(key);
            if (raw === null) return fallback;
            const parsed = JSON.parse(raw);
            return parsed === null || parsed === undefined ? fallback : parsed;
        } catch (err) {
            return fallback;
        }
    }

    function writeStore(key, value) {
        try { localStorage.setItem(key, JSON.stringify(value)); } catch (err) { /* noop */ }
    }

    const SCREENS = {
        players: "playerSelect",
        home: "home",
        profile: "profile",
        chess: "game-chess",
        guess: "game-guess",
        snakes: "game-snakes",
        bg: "game-bg",
        war: "game-war",
        darts: "game-darts",
        pong: "game-pong",
        ttt: "game-ttt",
        brick: "game-brick",
        traffic: "game-traffic",
        ludo: "game-ludo",
        dots: "game-dots",
        gravity: "game-gravity",
        g2048: "game-g2048",
        memory: "game-memory",
        connect4: "game-connect4",
        puzzle15: "game-puzzle15",
        rps: "game-rps",
        domino: "game-domino",
        uno: "game-uno",
        sudoku: "game-sudoku",
        racing: "game-racing",
        defense: "game-defense",
        reaction: "game-reaction",
        pinball: "game-pinball",
        blockmerge: "game-blockmerge"
    };

    const INFO = {
        chess: {
            name: "شطرنج", emoji: "♟️", modes: ["cpu", "duo"],
            desc: "سفید شروع می‌کند. کامپیوتر سیاه است.",
            levels: {
                1: "کامپیوتر حرکت تصادفی می‌کند.",
                2: "کامپیوتر دو نیم‌حرکت جلوتر را می‌بیند.",
                3: "کامپیوتر سه حرکت جلوتر را حساب می‌کند."
            }
        },
        guess: {
            name: "حدس عدد", emoji: "🎯", modes: ["cpu", "duo"],
            desc: "نوبتی حدس بزنید؛ هر کس عدد مخفی را زودتر پیدا کند برنده است.",
            levels: {
                1: "حریف کاملاً تصادفی حدس می‌زند.",
                2: "حریف بیشتر مواقع باهوش حدس می‌زند.",
                3: "حریف با جست‌وجوی دودویی تقریباً همیشه سریع است."
            }
        },
        snakes: {
            name: "مار و پله", emoji: "🐍", modes: ["cpu", "duo"],
            desc: "تاس بریزید و به خانه ۱۰۰ برسید.",
            levels: {
                1: "تاس کامپیوتر ضعیف‌تر است (۱ تا ۴).",
                2: "تاس کامپیوتر معمولی است (۱ تا ۶).",
                3: "تاس کامپیوتر قوی‌تر است (۳ تا ۶)."
            }
        },
        bg: {
            name: "تخته نرد", emoji: "🎲", modes: ["cpu", "duo"],
            desc: "سفید شروع می‌کند. کامپیوتر سیاه است.",
            levels: {
                1: "کامپیوتر حرکات تصادفی انجام می‌دهد.",
                2: "کامپیوتر حرکات منطقی انجام می‌دهد.",
                3: "کامپیوتر چند حرکت را از قبل بررسی می‌کند."
            }
        },
        war: {
            name: "نبرد پادشاهان", emoji: "⚔️", modes: ["cpu", "duo"],
            desc: "یگان‌های خود را حرکت بده و ارتش دشمن را نابود کن.",
            levels: {
                1: "دشمن گاهی هیچ کاری نمی‌کند.",
                2: "دشمن به نزدیک‌ترین یگان حمله می‌کند.",
                3: "دشمن ضعیف‌ترین و خطرناک‌ترین یگان را هدف می‌گیرد."
            }
        },
        darts: {
            name: "دارت ۵۰۱", emoji: "🎯", modes: ["cpu", "duo"],
            desc: "با سه دارت امتیاز ۵۰۱ را دقیقاً به صفر برسان.",
            levels: {
                1: "دقت کامپیوتر پایین است.",
                2: "دقت کامپیوتر متوسط است.",
                3: "کامپیوتر تقریباً همیشه مرکز را می‌زند."
            }
        },
        pong: {
            name: "پینگ پونگ", emoji: "🏓", modes: ["cpu", "duo"],
            desc: "اولین نفر به ۷ امتیاز برنده است.",
            levels: {
                1: "راکت کامپیوتر کند و کم‌دقت است.",
                2: "راکت کامپیوتر معمولی است.",
                3: "راکت کامپیوتر سریع و دقیق است."
            }
        },
        ttt: {
            name: "دوز", emoji: "❌", modes: ["cpu", "duo"],
            desc: "سه تا در یک ردیف بچین و برنده شو.",
            levels: {
                1: "کامپیوتر تصادفی بازی می‌کند.",
                2: "کامپیوتر برد و باخت را می‌بیند.",
                3: "کامپیوتر کامل بازی می‌کند؛ مساوی بهترین نتیجه است."
            }
        },
        brick: {
            name: "آجرشکن", emoji: "🧱", modes: [],
            desc: "همه آجرها را بشکن و توپ را از دست نده.",
            levels: {
                1: "توپ آرام و راکت بزرگ‌تر.",
                2: "تعادل معمولی سرعت و اندازه.",
                3: "توپ سریع و راکت کوچک‌تر."
            }
        },
        traffic: {
            name: "ترافیک", emoji: "🚗", modes: ["cpu", "duo", "trio", "quad"],
            desc: "راه خودروی قرمز را به خروجی باز کنید؛ هر کس آخرین حرکت را بزند برنده است.",
            levels: {
                1: "کامپیوتر حرکات تصادفی انجام می‌دهد.",
                2: "کامپیوتر بیشتر اوقات راه درست را می‌رود.",
                3: "کامپیوتر تقریباً همیشه کوتاه‌ترین راه را پیدا می‌کند."
            }
        },
        ludo: {
            name: "لودو", emoji: "🎲", modes: ["cpu", "duo", "trio", "quad"],
            desc: "با تاس مهره‌ها را به خانه برسان و مهره‌های حریف را بزن.",
            levels: {
                1: "کامپیوتر حرکات تصادفی انجام می‌دهد.",
                2: "کامپیوتر زدن و ساختن را ترجیح می‌دهد.",
                3: "کامپیوتر خطر را می‌بیند و بهترین حرکت را انتخاب می‌کند."
            }
        },
        dots: {
            name: "دوز خط و خانه", emoji: "🔲", modes: ["cpu", "duo", "trio", "quad"],
            desc: "خط بکشید، خانه بسازید و بیشترین خانه را بگیرید.",
            levels: {
                1: "کامپیوتر خط‌های تصادفی می‌کشد.",
                2: "کامپیوتر خانه‌ها را می‌سازد و از دادن امتیاز فرار می‌کند.",
                3: "کامپیوتر زنجیره‌ها را می‌بیند و کمتر اشتباه می‌کند."
            }
        },
        gravity: {
            name: "گریویتی ران", emoji: "🚀", modes: ["solo", "cpu", "duo", "trio", "quad"],
            desc: "با وارونه کردن گرانش از میان موانع بدو و اول به خط پایان برس.",
            levels: {
                1: "کامپیوتر دیر واکنش نشان می‌دهد و گاهی به مانع می‌خورد.",
                2: "کامپیوتر به‌موقع گرانش را عوض می‌کند.",
                3: "کامپیوتر از دور موانع را می‌بیند و تقریباً بی‌خطا می‌دود."
            }
        },
        g2048: {
            name: "۲۰۴۸", emoji: "🔢", modes: [],
            desc: "خانه‌های هم‌عدد را با کلیدهای جهت‌دار یا کشیدن انگشت ادغام کن و به خانهٔ هدف برس.",
            levels: {
                1: "هدف: ساختن خانهٔ ۱۰۲۴",
                2: "هدف: ساختن خانهٔ ۲۰۴۸",
                3: "هدف: ساختن خانهٔ ۴۰۹۶"
            }
        },
        memory: {
            name: "حافظهٔ تصویری", emoji: "🧠", modes: ["duo", "trio", "quad"],
            desc: "کارت‌ها را برگردان و جفت‌های یکسان را پیدا کن؛ هر کس جفت بیشتری پیدا کند برنده است.",
            levels: {}
        },
        connect4: {
            name: "کانکت ۴", emoji: "🔴", modes: ["cpu", "duo"],
            desc: "مهره‌ها را در ستون‌ها بینداز و اولین نفری باش که چهار مهره را در یک ردیف می‌چیند.",
            levels: {
                1: "کامپیوتر ساده بازی می‌کند؛ بردهای فوری را می‌بیند اما اشتباه هم دارد.",
                2: "کامپیوتر بردها را می‌بیند، جلوی برد حریف را می‌گیرد و مرکز را ترجیح می‌دهد.",
                3: "کامپیوتر چند حرکت جلوتر را حساب می‌کند و سخت شکست می‌خورد."
            }
        },
        puzzle15: {
            name: "پازل ۱۵", emoji: "🧩", modes: [],
            desc: "خانه‌های کنار جای خالی را جابه‌جا کن تا همه سر جایشان بنشینند؛ زمان و حرکت‌ها را کم کن.",
            levels: {
                1: "پازل ۸ — تختهٔ ۳×۳",
                2: "پازل ۱۵ — تختهٔ ۴×۴",
                3: "پازل ۲۴ — تختهٔ ۵×۵"
            }
        },
        rps: {
            name: "سنگ کاغذ قیچی", emoji: "✊", modes: ["cpu", "duo"],
            desc: "بهترین از ۵؛ اولین نفری که ۳ دور ببرد قهرمان است.",
            levels: {
                1: "کامپیوتر تصادفی انتخاب می‌کند.",
                2: "کامپیوتر معمولاً حرکت قبلی تو را خنثی می‌کند.",
                3: "کامپیوتر الگوی حرکت‌های تو را حدس می‌زند و جواب می‌دهد."
            }
        },
        domino: {
            name: "دومینو", emoji: "🎴", modes: ["cpu", "duo", "trio", "quad"],
            desc: "سنگ‌های دومینو را به هم وصل کن و قبل از همه دستت را خالی کن.",
            levels: {
                1: "کامپیوتر سنگ‌های تصادفی بازی می‌کند.",
                2: "کامپیوتر سنگ‌های سنگین‌تر و مناسب‌تر را ترجیح می‌دهد.",
                3: "کامپیوتر انتهای بازی و سنگ‌های حریف را حساب می‌کند."
            }
        },
        uno: {
            name: "یونو", emoji: "🃏", modes: ["cpu", "duo", "trio", "quad"],
            desc: "کارت‌ها را بر اساس رنگ یا عدد روی هم بچین و اولین نفری باش که دستش خالی می‌شود.",
            levels: {
                1: "کامپیوتر کارت تصادفی بازی می‌کند.",
                2: "کامپیوتر کارت‌های اقدام را به‌موقع استفاده می‌کند.",
                3: "کامپیوتر رنگ‌ها و کارت‌های حریف را حساب می‌کند."
            }
        },
        sudoku: {
            name: "سودوکو", emoji: "🔢", modes: [],
            desc: "جدول ۹×۹ را طوری پر کن که هر عدد از ۱ تا ۹ در هر سطر، ستون و مربع فقط یک بار بیاید.",
            levels: {
                1: "سودوکوی آسان — خانه‌های بیشتری از قبل پر شده‌اند.",
                2: "سودوکوی متوسط — تعادل منطق و چالش.",
                3: "سودوکوی سخت — خانه‌های کمی پر شده‌اند و باید زنجیره‌ای استدلال کنی."
            }
        },
        racing: {
            name: "مسابقهٔ سرعت", emoji: "🏎️", modes: ["solo", "cpu", "duo"],
            desc: "در جادهٔ بی‌پایان ۷۵ ثانیه‌ای دورتر از همه بران؛ تراکم ترافیک و سرعت رقیب‌ها هرچه دورتر می‌روی بیشتر می‌شود.",
            levels: {
                1: "ترافیک خلوت و رقیب‌های آرام‌تر؛ برای گرم کردن.",
                2: "ترافیک متوسط و رقیب‌های نزدیک که تا آخر مسابقه تعقیبت می‌کنند.",
                3: "ترافیک سنگین و رقیب‌های تندرو و دقیق؛ برای راننده‌های حرفه‌ای."
            }
        },
        defense: {
            name: "برج بومرنگ", emoji: "🪃", modes: [],
            desc: "برج‌های بومرنگ را روی مسیر بچین و نگذار موج‌های دشمن به دروازه برسند.",
            levels: {
                1: "۳ موج سبک — سکهٔ بیشتر برای شروع.",
                2: "۵ موج متوسط — دشمن‌ها جان بیشتری دارند.",
                3: "۷ موج سنگین — دشمن‌های سریع و مقاوم."
            }
        },
        reaction: {
            name: "واکنش برقی", emoji: "⚡", modes: ["cpu", "duo", "trio", "quad"],
            desc: "بازیکن‌ها با کلید خودشان یا لمس کاشی، سریع‌تر از بقیه به هدف می‌زنند؛ اولین نفر به ۵ امتیاز برنده است.",
            levels: {
                1: "کامپیوتر آهسته واکنش نشان می‌دهد و گاهی زود می‌زند.",
                2: "کامپیوتر با سرعت متوسط واکنش نشان می‌دهد و نزدیک برد سخت‌تر می‌شود.",
                3: "کامپیوتر خیلی سریع واکنش نشان می‌دهد؛ باید کاملاً تمرکز کنی."
            }
        },
        pinball: {
            name: "پین‌بال راش", emoji: "🕹️", modes: [],
            desc: "پین‌بال نئونی با دو فلیپر، ضربه‌های فلزی و ضریب امتیاز تا ×۵.",
            levels: {
                1: "جاذبهٔ آرام‌تر؛ برای کنترل توپ فرصت بیشتری داری.",
                2: "جاذبهٔ معمولی؛ تعادل استاندارد بازی.",
                3: "جاذبهٔ سنگین‌تر؛ توپ سریع‌تر می‌افتد و کنترل سخت‌تر است."
            }
        },
        blockmerge: {
            name: "ادغام بلوک‌ها", emoji: "🧩", modes: [],
            desc: "بلوک‌های هم‌رنگ را بکش و ادغام کن تا جدول ۶×۶ پر نشده، رکورد بزنی.",
            levels: {
                1: "۵ رنگ و ۱۰ بلوک آغازین؛ برای شروع آسان‌تر.",
                2: "۶ رنگ و ۱۱ بلوک آغازین؛ حالت استاندارد.",
                3: "۶ رنگ و ۱۲ بلوک آغازین؛ جای کمتر و بلوک‌های سطح ۲ زودتر."
            }
        }
    };

    const Games = {};
    window.Games = Games;
    const settings = {};
    Object.keys(INFO).forEach(id => {
        settings[id] = { mode: INFO[id].modes[0] || "cpu", level: 2 };
    });

    /* آخرین تنظیمات انتخاب‌شدهٔ هر بازی را از حافظه برگردان (شروع سریع با همان تنظیمات) */
    (function loadSavedSettings() {
        const saved = readStore(STORE_KEYS.settings, null);
        if (!saved || typeof saved !== "object") return;
        Object.keys(INFO).forEach(id => {
            const item = saved[id];
            if (!item || typeof item !== "object") return;
            const info = INFO[id];
            if (typeof item.mode === "string" && info.modes.indexOf(item.mode) !== -1) {
                settings[id].mode = item.mode;
            }
            const lv = Number(item.level);
            if (Number.isInteger(lv) && lv >= 1 && lv <= 3) settings[id].level = lv;
        });
    })();

    function saveSettings() {
        writeStore(STORE_KEYS.settings, settings);
    }

    window.AppSettings = settings;

    /* ---------- ذخیره و ادامهٔ خودکار بازی‌ها ---------- */
    const saves = (function loadSaves() {
        const raw = readStore(STORE_KEYS.saves, null);
        const out = {};
        if (!raw || typeof raw !== "object") return out;
        Object.keys(raw).forEach(id => {
            if (!INFO[id]) return;
            const entry = raw[id];
            if (!entry || typeof entry !== "object" || !entry.data || typeof entry.data !== "object") return;
            const meta = entry.meta && typeof entry.meta === "object" ? entry.meta : {};
            out[id] = {
                data: entry.data,
                meta: {
                    mode: typeof meta.mode === "string" ? meta.mode : settings[id].mode,
                    level: Number.isInteger(meta.level) && meta.level >= 1 && meta.level <= 3 ? meta.level : settings[id].level,
                    summary: typeof meta.summary === "string" ? meta.summary : "",
                    at: Number(meta.at) || Date.now()
                }
            };
        });
        return out;
    })();

    const saveSignatures = {};

    function persistSaves() {
        writeStore(STORE_KEYS.saves, saves);
    }

    function syncSaveBadges() {
        document.querySelectorAll("#gameGrid .game-card[data-game]").forEach(card => {
            const id = card.dataset.game;
            const on = !!saves[id];
            card.classList.toggle("has-save", on);
            const main = card.querySelector(".card-main");
            if (main) {
                const info = INFO[id];
                main.setAttribute("aria-label", (on ? "ادامهٔ " : "شروع ") + (info ? info.name : id) + (on ? " (بازی ذخیره‌شده)" : " با آخرین تنظیمات"));
            }
        });
        if (typeof refreshModal === "function") {
            const m = document.getElementById("setupModal");
            if (m && !m.classList.contains("hidden")) refreshModal();
        }
    }

    function summarizeSave(id, meta) {
        if (meta && typeof meta.summary === "string" && meta.summary) return meta.summary;
        return settingText(id);
    }

    window.AppSaves = {
        read(id) {
            if (!INFO[id] || !saves[id]) return null;
            return saves[id];
        },
        has(id) {
            return !!saves[id];
        },
        save(id, data, meta) {
            if (!INFO[id] || !data || typeof data !== "object") return false;
            meta = meta || {};
            const info = INFO[id];
            let mode = typeof meta.mode === "string" ? meta.mode : settings[id].mode;
            if (info.modes.length && info.modes.indexOf(mode) === -1) mode = settings[id].mode;
            const lvl = Number(meta.level);
            const level = Number.isInteger(lvl) && lvl >= 1 && lvl <= 3 ? lvl : settings[id].level;
            const summary = summarizeSave(id, meta);
            let sig;
            try { sig = JSON.stringify([data, mode, level, summary]); } catch (err) { return false; }
            const prev = saves[id];
            if (prev && saveSignatures[id] === sig) {
                prev.meta.at = Date.now();
                return true;
            }
            let raw;
            try {
                raw = JSON.stringify({ data: data, meta: { mode: mode, level: level, summary: summary, at: Date.now() } });
            } catch (err) {
                return false;
            }
            if (raw.length > 240000) return false;
            saves[id] = {
                data: data,
                meta: { mode: mode, level: level, summary: summary, at: Date.now() }
            };
            saveSignatures[id] = sig;
            persistSaves();
            syncSaveBadges();
            return true;
        },
        clear(id) {
            if (!saves[id]) return;
            delete saves[id];
            delete saveSignatures[id];
            persistSaves();
            syncSaveBadges();
        },
        clearAll() {
            Object.keys(saves).forEach(id => { delete saves[id]; });
            Object.keys(saveSignatures).forEach(id => { delete saveSignatures[id]; });
            persistSaves();
            syncSaveBadges();
        },
        get count() { return Object.keys(saves).length; }
    };

    function saveActiveGame() {
        if (!current || current === "home" || current === "profile" || current === "players") return;
        const g = Games[current];
        if (!g || typeof g.save !== "function") return;
        let res = undefined;
        try { res = g.save(); } catch (err) { console.warn(err); res = undefined; }
        if (res === null) {
            window.AppSaves.clear(current);
            return;
        }
        if (res && res.data) window.AppSaves.save(current, res.data, res.meta || {});
    }

    window.setInterval(() => {
        if (!document.hidden) saveActiveGame();
    }, 4000);

    window.addEventListener("pagehide", saveActiveGame);
    window.addEventListener("beforeunload", saveActiveGame);
    document.addEventListener("visibilitychange", () => {
        if (document.hidden) saveActiveGame();
    });

    /* ---------- تنظیمات سراسری (تم، صدا، لرزش، کوررنگی و آموزش) ---------- */
    const DEFAULT_PREFS = {
        theme: "dark",
        lang: "fa",
        sound: true,
        sfxVolume: 0.7,
        music: true,
        musicVolume: 0.3,
        vibrate: true,
        colorblind: false,
        tutorialSeen: false
    };

    function clampVol(v, fallback) {
        const n = Number(v);
        if (!Number.isFinite(n)) return fallback;
        return Math.max(0, Math.min(1, n));
    }

    const prefs = (function loadPrefs() {
        const saved = readStore(STORE_KEYS.prefs, null);
        const out = Object.assign({}, DEFAULT_PREFS);
        if (saved && typeof saved === "object") {
            if (saved.theme === "light" || saved.theme === "dark") out.theme = saved.theme;
            if (saved.lang === "en" || saved.lang === "fa") out.lang = saved.lang;
            if (typeof saved.sound === "boolean") out.sound = saved.sound;
            if (saved.sfxVolume !== undefined) out.sfxVolume = clampVol(saved.sfxVolume, out.sfxVolume);
            if (typeof saved.music === "boolean") out.music = saved.music;
            if (saved.musicVolume !== undefined) out.musicVolume = clampVol(saved.musicVolume, out.musicVolume);
            if (typeof saved.vibrate === "boolean") out.vibrate = saved.vibrate;
            if (typeof saved.colorblind === "boolean") out.colorblind = saved.colorblind;
            if (typeof saved.tutorialSeen === "boolean") out.tutorialSeen = saved.tutorialSeen;
        }
        return out;
    })();

    window.AppPrefs = prefs;

    function savePrefs() {
        writeStore(STORE_KEYS.prefs, prefs);
    }

    function applyPrefs() {
        const root = document.documentElement;
        root.dataset.theme = prefs.theme === "light" ? "light" : "dark";
        root.lang = prefs.lang === "en" ? "en" : "fa";
        root.dir = prefs.lang === "en" ? "ltr" : "rtl";
        if (prefs.colorblind) root.dataset.cb = "on";
        else root.removeAttribute("data-cb");

        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute("content", prefs.theme === "light" ? "#eef2fb" : "#05070f");

        if (typeof syncPrefsUI === "function") syncPrefsUI();
        if (window.FX && typeof FX.setVolumes === "function") FX.setVolumes();
    }

    const screens = {};
    Object.keys(SCREENS).forEach(id => {
        screens[id] = document.getElementById(SCREENS[id]);
    });

    let current = "home";

    const backBtn = document.getElementById("backBtn");
    const topStatus = document.getElementById("topStatus");

    /* ---------- مودال ---------- */
    const modal = document.getElementById("setupModal");
    const setupEmoji = document.getElementById("setupEmoji");
    const setupTitle = document.getElementById("setupTitle");
    const setupDesc = document.getElementById("setupDesc");
    const modeWrap = document.getElementById("setupModeWrap");
    const modeSeg = document.getElementById("setupMode");
    const levelWrap = document.getElementById("setupLevelWrap");
    const levelSeg = document.getElementById("setupLevel");
    const levelNote = document.getElementById("setupLevelNote");
    const startBtn = document.getElementById("setupStart");
    const cancelBtn = document.getElementById("setupCancel");
    const resumeBtn = document.getElementById("setupResume");

    let pending = null;
    let pendingId = null;
    let setupReturnFocus = null;

    function refreshModal() {
        const info = INFO[pendingId];
        if (!info) return;

        modeSeg.querySelectorAll("button").forEach(b => {
            const allowed = info.modes.indexOf(b.dataset.mode) !== -1;
            const active = allowed && b.dataset.mode === pending.mode;
            b.classList.toggle("hidden", !allowed);
            b.classList.toggle("active", active);
            b.setAttribute("aria-pressed", active ? "true" : "false");
        });

        levelSeg.querySelectorAll("button").forEach(b => {
            const active = Number(b.dataset.level) === pending.level;
            b.classList.toggle("active", active);
            b.setAttribute("aria-pressed", active ? "true" : "false");
        });

        modeWrap.classList.toggle("hidden", info.modes.length === 0);
        const showLevel = info.modes.length === 0 || pending.mode === "cpu" || pendingId === "racing";
        levelWrap.classList.toggle("hidden", !showLevel);
        levelNote.textContent = info.levels[pending.level] || "";

        if (resumeBtn) {
            const entry = window.AppSaves && AppSaves.has(pendingId) ? AppSaves.read(pendingId) : null;
            resumeBtn.classList.toggle("hidden", !entry);
            if (entry) {
                resumeBtn.textContent = "▶ ادامهٔ بازی ذخیره‌شده" + (entry.meta.summary ? " — " + entry.meta.summary : "");
                resumeBtn.title = "ادامهٔ همان بازی نیمه‌کاره با همان حالت و سطح";
            }
        }
    }

    function openSetup(id, trigger) {
        const info = INFO[id];
        if (!info) return;

        pendingId = id;
        pending = Object.assign({}, settings[id]);
        setupReturnFocus = trigger || document.activeElement;

        if (info.modes.length && info.modes.indexOf(pending.mode) === -1) {
            pending.mode = info.modes[0];
        }

        setupEmoji.textContent = info.emoji;
        setupTitle.textContent = info.name;
        setupDesc.textContent = info.desc;
        modal.dataset.game = id;

        refreshModal();
        modal.classList.remove("hidden");

        const target = modeSeg.querySelector("button.active:not(.hidden)") ||
            levelSeg.querySelector("button.active") ||
            startBtn;
        if (target) {
            try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
        }
    }

    function closeSetup(keepFocus) {
        modal.classList.add("hidden");
        delete modal.dataset.game;
        pending = null;
        pendingId = null;
        const back = setupReturnFocus;
        setupReturnFocus = null;
        if (!keepFocus && back && typeof back.focus === "function" && back.isConnected) {
            try { back.focus({ preventScroll: true }); } catch (err) { /* noop */ }
        }
    }

    modeSeg.addEventListener("click", e => {
        const btn = e.target.closest("button");
        if (!btn) return;
        pending.mode = btn.dataset.mode;
        refreshModal();
    });

    levelSeg.addEventListener("click", e => {
        const btn = e.target.closest("button");
        if (!btn) return;
        pending.level = Number(btn.dataset.level);
        refreshModal();
    });

    startBtn.addEventListener("click", () => {
        if (!pendingId) return;
        settings[pendingId] = Object.assign({}, pending);
        saveSettings();
        if (window.AppSaves) AppSaves.clear(pendingId);
        const id = pendingId;
        closeSetup(true);
        show(id, { resume: false });
    });

    if (resumeBtn) {
        resumeBtn.addEventListener("click", () => {
            if (!pendingId || !window.AppSaves) return;
            const id = pendingId;
            const entry = AppSaves.read(id);
            if (!entry) return;
            const info = INFO[id];
            if (info.modes.length && info.modes.indexOf(entry.meta.mode) !== -1) settings[id].mode = entry.meta.mode;
            if (entry.meta.level >= 1 && entry.meta.level <= 3) settings[id].level = entry.meta.level;
            saveSettings();
            closeSetup(true);
            show(id, { resume: entry });
        });
    }

    cancelBtn.addEventListener("click", () => closeSetup(false));

    modal.addEventListener("click", e => {
        if (e.target === modal) closeSetup(false);
    });

    modal.addEventListener("keydown", e => {
        if (e.key !== "Tab") return;
        const items = Array.from(modal.querySelectorAll("button"))
            .filter(b => !b.disabled && b.offsetParent !== null);
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (e.shiftKey) {
            if (idx <= 0) {
                e.preventDefault();
                items[items.length - 1].focus();
            }
        } else if (idx === items.length - 1 || idx === -1) {
            e.preventDefault();
            items[0].focus();
        }
    });

    document.addEventListener("keydown", e => {
        if (e.key === "Escape" && !modal.classList.contains("hidden")) closeSetup(false);
    });

    /* ---------- مودال نتیجهٔ مشترک ---------- */
    const resultOverlay = document.getElementById("resultOverlay");
    const resultIcon = document.getElementById("resultIcon");
    const resultTitle = document.getElementById("resultTitle");
    const resultText = document.getElementById("resultText");
    const resultStats = document.getElementById("resultStats");
    const resultActions = document.getElementById("resultActions");

    function hideResult() {
        if (!resultOverlay) return;
        resultOverlay.classList.add("hidden");
        if (resultActions) resultActions.innerHTML = "";
        if (resultStats) {
            resultStats.innerHTML = "";
            resultStats.classList.add("hidden");
        }
    }

    function showResult(opts) {
        if (!opts || !resultOverlay) return;

        resultIcon.textContent = opts.icon || "🏆";
        resultTitle.textContent = opts.title || "";
        resultText.textContent = opts.text || "";
        resultText.classList.toggle("hidden", !opts.text);

        resultStats.innerHTML = "";
        const stats = Array.isArray(opts.stats) ? opts.stats : [];
        stats.forEach(item => {
            const box = document.createElement("div");
            box.className = "result-stat";
            const label = document.createElement("span");
            label.textContent = item.label || "";
            const value = document.createElement("strong");
            value.textContent = item.value || "";
            box.appendChild(label);
            box.appendChild(value);
            resultStats.appendChild(box);
        });
        resultStats.classList.toggle("hidden", stats.length === 0);

        resultActions.innerHTML = "";
        (opts.actions || []).forEach(action => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "btn" + (action.kind === "ghost" ? " ghost" : "");
            btn.textContent = action.label || "";
            btn.addEventListener("click", () => {
                hideResult();
                if (typeof action.onClick === "function") {
                    try { action.onClick(); } catch (err) { console.error(err); }
                }
            });
            resultActions.appendChild(btn);
        });

        resultOverlay.classList.remove("hidden");
        const firstBtn = resultActions.querySelector("button");
        if (firstBtn) {
            try { firstBtn.focus({ preventScroll: true }); } catch (err) { firstBtn.focus(); }
        }
    }

    window.Result = { show: showResult, hide: hideResult };

    if (resultOverlay) {
        resultOverlay.addEventListener("keydown", e => {
            if (e.key !== "Tab") return;
            const items = Array.from(resultActions.querySelectorAll("button"));
            if (!items.length) return;
            const idx = items.indexOf(document.activeElement);
            if (e.shiftKey) {
                if (idx <= 0) {
                    e.preventDefault();
                    items[items.length - 1].focus();
                }
            } else if (idx === items.length - 1 || idx === -1) {
                e.preventDefault();
                items[0].focus();
            }
        });
    }

    /* ---------- تنظیمات سراسری: مودال، کلیدها و آموزش اولین‌بار ---------- */
    const settingsBtn = document.getElementById("settingsBtn");
    const settingsModal = document.getElementById("settingsModal");
    const settingsDone = document.getElementById("settingsDone");
    const themeSeg = document.getElementById("themeSeg");
    const langSeg = document.getElementById("langSeg");
    const setSound = document.getElementById("setSound");
    const setMusic = document.getElementById("setMusic");
    const setSfxVolume = document.getElementById("setSfxVolume");
    const setSfxVolumeValue = document.getElementById("setSfxVolumeValue");
    const setMusicVolume = document.getElementById("setMusicVolume");
    const setMusicVolumeValue = document.getElementById("setMusicVolumeValue");
    const sfxVolumeRow = document.getElementById("sfxVolumeRow");
    const musicVolumeRow = document.getElementById("musicVolumeRow");
    const setVibrate = document.getElementById("setVibrate");
    const setColorblind = document.getElementById("setColorblind");
    const settingsTutorial = document.getElementById("settingsTutorial");
    const settingsNote = document.getElementById("settingsNote");

    const tutorialModal = document.getElementById("tutorialModal");
    const tutorialStepLabel = document.getElementById("tutorialStepLabel");
    const tutorialIcon = document.getElementById("tutorialIcon");
    const tutorialTitle = document.getElementById("tutorialTitle");
    const tutorialText = document.getElementById("tutorialText");
    const tutorialDots = document.getElementById("tutorialDots");
    const tutorialSkip = document.getElementById("tutorialSkip");
    const tutorialNext = document.getElementById("tutorialNext");

    let settingsReturnFocus = null;
    let settingsNoteTimer = 0;
    let tutorialReturnFocus = null;
    let tutorialIndex = 0;

    const PREF_SWITCHES = [
        ["setSound", "sound", "جلوه‌های صوتی"],
        ["setMusic", "music", "موسیقی پس‌زمینه"],
        ["setVibrate", "vibrate", "لرزش دستگاه"],
        ["setColorblind", "colorblind", "حالت کوررنگی"]
    ];

    function formatPercent(v) {
        const pct = Math.round(Math.max(0, Math.min(1, v)) * 100);
        return isEnglish() ? pct + "%" : U.fa(pct) + "٪";
    }

    function syncVolumeUI() {
        if (setSfxVolume) setSfxVolume.value = String(Math.round(prefs.sfxVolume * 100));
        if (setSfxVolumeValue) setSfxVolumeValue.textContent = formatPercent(prefs.sfxVolume);
        if (setMusicVolume) setMusicVolume.value = String(Math.round(prefs.musicVolume * 100));
        if (setMusicVolumeValue) setMusicVolumeValue.textContent = formatPercent(prefs.musicVolume);
        if (sfxVolumeRow) sfxVolumeRow.classList.toggle("off", !prefs.sound || prefs.sfxVolume === 0);
        if (musicVolumeRow) musicVolumeRow.classList.toggle("off", !prefs.music || prefs.musicVolume === 0);
    }

    function syncPrefsUI() {
        if (!settingsModal) return;

        if (themeSeg) {
            themeSeg.querySelectorAll("button[data-theme-choice]").forEach(btn => {
                const on = btn.dataset.themeChoice === prefs.theme;
                btn.classList.toggle("active", on);
                btn.setAttribute("aria-pressed", on ? "true" : "false");
            });
        }

        if (langSeg) {
            langSeg.querySelectorAll("button[data-lang-choice]").forEach(btn => {
                const on = btn.dataset.langChoice === prefs.lang;
                btn.classList.toggle("active", on);
                btn.setAttribute("aria-pressed", on ? "true" : "false");
            });
        }

        PREF_SWITCHES.forEach(item => {
            const el = document.getElementById(item[0]);
            if (!el) return;
            const on = !!prefs[item[1]];
            el.classList.toggle("on", on);
            el.setAttribute("aria-checked", on ? "true" : "false");
        });

        syncVolumeUI();
    }

    function announcePref(text) {
        if (!settingsNote) return;
        settingsNote.textContent = text;
        clearTimeout(settingsNoteTimer);
        settingsNoteTimer = setTimeout(() => {
            if (settingsNote) settingsNote.textContent = "";
        }, 2400);
    }

    function setPref(key, value) {
        prefs[key] = value;
        savePrefs();
        applyPrefs();
    }

    function trapFocus(container, e) {
        if (e.key !== "Tab") return;
        const items = Array.from(container.querySelectorAll("button, [href], input, select, textarea"))
            .filter(el => !el.disabled && el.offsetParent !== null);
        if (!items.length) return;
        const idx = items.indexOf(document.activeElement);
        if (e.shiftKey) {
            if (idx <= 0) {
                e.preventDefault();
                items[items.length - 1].focus();
            }
        } else if (idx === items.length - 1 || idx === -1) {
            e.preventDefault();
            items[0].focus();
        }
    }

    function openSettings(trigger) {
        if (!settingsModal) return;
        settingsReturnFocus = trigger || document.activeElement || settingsBtn;
        if (settingsNote) settingsNote.textContent = "";
        if (typeof refreshInstallUI === "function") refreshInstallUI();
        syncPrefsUI();
        settingsModal.classList.remove("hidden");
        if (settingsBtn) settingsBtn.setAttribute("aria-expanded", "true");
        const target = (themeSeg && themeSeg.querySelector("button.active")) ||
            (setSound) || settingsDone;
        if (target) {
            try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
        }
    }

    function closeSettings(keepFocus) {
        if (!settingsModal) return;
        settingsModal.classList.add("hidden");
        if (settingsBtn) settingsBtn.setAttribute("aria-expanded", "false");
        const back = settingsReturnFocus;
        settingsReturnFocus = null;
        if (!keepFocus && back && typeof back.focus === "function" && back.isConnected) {
            try { back.focus({ preventScroll: true }); } catch (err) { /* noop */ }
        }
    }

    if (settingsBtn) {
        settingsBtn.setAttribute("aria-expanded", "false");
        settingsBtn.addEventListener("click", () => openSettings(settingsBtn));
    }

    if (settingsDone) {
        settingsDone.addEventListener("click", () => closeSettings(false));
    }

    if (settingsModal) {
        settingsModal.addEventListener("click", e => {
            if (e.target === settingsModal) closeSettings(false);
        });
        settingsModal.addEventListener("keydown", e => trapFocus(settingsModal, e));
    }

    if (themeSeg) {
        themeSeg.addEventListener("click", e => {
            const btn = e.target.closest("button[data-theme-choice]");
            if (!btn) return;
            setPref("theme", btn.dataset.themeChoice === "light" ? "light" : "dark");
            announcePref(prefs.theme === "light" ? "تم روشن فعال شد." : "تم تیره فعال شد.");
        });
    }

    if (langSeg) {
        langSeg.addEventListener("click", e => {
            const btn = e.target.closest("button[data-lang-choice]");
            if (!btn) return;
            const next = btn.dataset.langChoice === "en" ? "en" : "fa";
            if (next === prefs.lang) return;
            prefs.lang = next;
            savePrefs();
            /* صفحه با زبان تازه از نو رندر می‌شود تا همهٔ متن‌های پویا هم به‌روز شوند */
            if (window.I18N) I18N.setLang(next);
            else location.reload();
        });
    }

    PREF_SWITCHES.forEach(item => {
        const el = document.getElementById(item[0]);
        if (!el) return;
        el.addEventListener("click", () => {
            const key = item[1];
            const next = !prefs[key];
            setPref(key, next);
            if (key === "sound" && next && window.FX && FX.sound) FX.sound("click");
            if (key === "music" && next && window.FX && FX.setVolumes) FX.setVolumes();
            if (key === "vibrate" && next && window.FX && FX.vibrate) FX.vibrate(18);
            announcePref(item[2] + (next ? " روشن شد." : " خاموش شد."));
        });
    });

    function bindVolumeSlider(input, key, output, label) {
        if (!input) return;
        input.addEventListener("input", () => {
            const value = clampVol(Number(input.value) / 100, prefs[key]);
            prefs[key] = value;
            savePrefs();
            if (output) output.textContent = formatPercent(value);
            if (input === setSfxVolume && sfxVolumeRow) {
                sfxVolumeRow.classList.toggle("off", !prefs.sound || value === 0);
            }
            if (input === setMusicVolume && musicVolumeRow) {
                musicVolumeRow.classList.toggle("off", !prefs.music || value === 0);
            }
            if (window.FX && FX.setVolumes) FX.setVolumes();
            if (key === "sfxVolume") {
                if (prefs.sound && value > 0 && window.FX && FX.sound) FX.sound("click");
            }
            if (label && output) output.setAttribute("aria-label", label + " " + formatPercent(value));
        });
        input.addEventListener("change", () => {
            savePrefs();
            if (output) output.textContent = formatPercent(prefs[key]);
            if (prefs[key] > 0) announcePref((label || "") + ": " + formatPercent(prefs[key]));
        });
    }

    bindVolumeSlider(setSfxVolume, "sfxVolume", setSfxVolumeValue, "بلندی جلوه‌های صوتی");
    bindVolumeSlider(setMusicVolume, "musicVolume", setMusicVolumeValue, "بلندی موسیقی پس‌زمینه");

    /* ---------- آموزش اولین‌بار ---------- */
    const TUTORIAL_STEPS = [
        {
            icon: "🎲",
            title: "به بازیخانه خوش آمدی!",
            text: "اینجا ۲۶ بازی کلاسیک و مدرن جمع شده‌اند؛ از شطرنج و تخته‌نرد تا گریویتی ران، دومینو، یونو، سودوکو و مسابقهٔ سرعت. تک‌نفره بازی کن یا با کامپیوتر و دوستانت رقابت کن."
        },
        {
            icon: "⚡",
            title: "سریع شروع کن",
            text: "روی هر کارت بزن تا بازی با آخرین تنظیماتت شروع شود. با دکمهٔ ⚙ روی کارت می‌توانی حالت بازی و سطح سختی را عوض کنی و با ♡ آن را به علاقه‌مندی‌ها اضافه کنی."
        },
        {
            icon: "⚙",
            title: "بازی را خودت بساز",
            text: "از دکمهٔ ⚙ بالای صفحه، تم روشن یا تیره، صدا، لرزش و حالت کوررنگی را تنظیم کن. هر وقت خواستی هم می‌توانی همین آموزش را دوباره ببینی."
        }
    ];

    function renderTutorial() {
        if (!tutorialModal) return;
        const step = TUTORIAL_STEPS[tutorialIndex] || TUTORIAL_STEPS[0];
        const last = tutorialIndex === TUTORIAL_STEPS.length - 1;

        if (tutorialStepLabel) {
            tutorialStepLabel.textContent = "قدم " + U.fa(tutorialIndex + 1) + " از " + U.fa(TUTORIAL_STEPS.length);
        }
        if (tutorialIcon) tutorialIcon.textContent = step.icon;
        if (tutorialTitle) tutorialTitle.textContent = step.title;
        if (tutorialText) tutorialText.textContent = step.text;
        if (tutorialNext) tutorialNext.textContent = last ? "شروع کن!" : "بعدی";
        if (tutorialSkip) tutorialSkip.classList.toggle("hidden", last);

        if (tutorialDots) {
            tutorialDots.innerHTML = "";
            TUTORIAL_STEPS.forEach((_, i) => {
                const dot = document.createElement("i");
                if (i === tutorialIndex) dot.className = "on";
                tutorialDots.appendChild(dot);
            });
        }
    }

    function openTutorial(trigger) {
        if (!tutorialModal) return;
        tutorialReturnFocus = trigger || document.activeElement || settingsBtn;
        tutorialIndex = 0;
        renderTutorial();
        tutorialModal.classList.remove("hidden");
        if (tutorialNext) {
            try { tutorialNext.focus({ preventScroll: true }); } catch (err) { tutorialNext.focus(); }
        }
    }

    function closeTutorial(keepFocus) {
        if (!tutorialModal) return;
        tutorialModal.classList.add("hidden");
        if (!prefs.tutorialSeen) {
            prefs.tutorialSeen = true;
            savePrefs();
        }
        const back = tutorialReturnFocus;
        tutorialReturnFocus = null;
        if (!keepFocus && back && typeof back.focus === "function" && back.isConnected) {
            try { back.focus({ preventScroll: true }); } catch (err) { /* noop */ }
        }
    }

    if (tutorialNext) {
        tutorialNext.addEventListener("click", () => {
            if (tutorialIndex >= TUTORIAL_STEPS.length - 1) {
                closeTutorial(false);
                return;
            }
            tutorialIndex++;
            renderTutorial();
        });
    }

    if (tutorialSkip) {
        tutorialSkip.addEventListener("click", () => closeTutorial(false));
    }

    if (tutorialModal) {
        tutorialModal.addEventListener("click", e => {
            if (e.target === tutorialModal) closeTutorial(false);
        });
        tutorialModal.addEventListener("keydown", e => trapFocus(tutorialModal, e));
    }

    if (settingsTutorial) {
        settingsTutorial.addEventListener("click", () => {
            closeSettings(true);
            openTutorial(settingsBtn);
        });
    }

    document.addEventListener("keydown", e => {
        if (e.key !== "Escape") return;
        if (tutorialModal && !tutorialModal.classList.contains("hidden")) {
            closeTutorial(false);
        } else if (settingsModal && !settingsModal.classList.contains("hidden")) {
            closeSettings(false);
        }
    });

    applyPrefs();

    /* ---------- پروفایل، آمار، رکوردها و مدال‌ها ---------- */
    function freshGameStats() {
        return { played: 0, wins: 0, losses: 0, draws: 0, best: null, bestTime: null };
    }

    function dateKey(ts) {
        const d = new Date(ts);
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    }

    const profile = (function loadProfile() {
        const raw = readStore(STORE_KEYS.profile, null);
        const out = {
            totalGames: 0,
            totalWins: 0,
            totalLosses: 0,
            totalDraws: 0,
            streak: 0,
            bestStreak: 0,
            totalSeconds: 0,
            games: {},
            recent: [],
            medals: {},
            daily: {}
        };
        if (!raw || typeof raw !== "object") return out;

        ["totalGames", "totalWins", "totalLosses", "totalDraws", "streak", "bestStreak", "totalSeconds"]
            .forEach(key => {
                if (Number.isFinite(raw[key]) && raw[key] >= 0) out[key] = raw[key];
            });

        if (raw.games && typeof raw.games === "object") {
            Object.keys(raw.games).forEach(id => {
                if (!INFO[id]) return;
                const src = raw.games[id];
                if (!src || typeof src !== "object") return;
                const g = freshGameStats();
                ["played", "wins", "losses", "draws"].forEach(key => {
                    if (Number.isFinite(src[key]) && src[key] >= 0) g[key] = src[key];
                });
                if (src.best && typeof src.best === "object" && Number.isFinite(src.best.value)) {
                    g.best = { value: src.best.value, label: String(src.best.label || src.best.value), date: Number(src.best.date) || Date.now() };
                }
                if (src.bestTime && typeof src.bestTime === "object" && Number.isFinite(src.bestTime.value)) {
                    g.bestTime = { value: src.bestTime.value, date: Number(src.bestTime.date) || Date.now() };
                }
                out.games[id] = g;
            });
        }

        if (Array.isArray(raw.recent)) {
            raw.recent.slice(0, 40).forEach(item => {
                if (!item || typeof item !== "object" || !INFO[item.game]) return;
                if (["win", "loss", "draw"].indexOf(item.outcome) === -1) return;
                out.recent.push({
                    game: item.game,
                    outcome: item.outcome,
                    mode: typeof item.mode === "string" ? item.mode : "",
                    level: Number.isFinite(item.level) ? item.level : null,
                    detail: typeof item.detail === "string" ? item.detail : "",
                    time: Number.isFinite(item.time) ? item.time : null,
                    date: Number(item.date) || Date.now()
                });
            });
        }

        if (raw.medals && typeof raw.medals === "object") {
            Object.keys(raw.medals).forEach(id => {
                if (typeof raw.medals[id] === "number" || raw.medals[id] === true) {
                    out.medals[id] = Number(raw.medals[id]) || Date.now();
                }
            });
        }

        if (raw.daily && typeof raw.daily === "object") {
            Object.keys(raw.daily).forEach(key => {
                if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
                const d = raw.daily[key];
                if (!d || typeof d !== "object") return;
                const games = Number(d.games);
                const wins = Number(d.wins);
                if (Number.isFinite(games) && games >= 0) {
                    out.daily[key] = {
                        games: Math.floor(games),
                        wins: Number.isFinite(wins) && wins >= 0 ? Math.floor(wins) : 0
                    };
                }
            });
        } else {
            /* ساخت آمار روزانه از تاریخچهٔ موجود برای کاربران قدیمی */
            out.recent.forEach(entry => {
                const key = dateKey(entry.date);
                const d = out.daily[key] || (out.daily[key] = { games: 0, wins: 0 });
                d.games++;
                if (entry.outcome === "win") d.wins++;
            });
        }

        /* فقط ۹۰ روز اخیر نگه داشته می‌شود تا حافظه بی‌دلیل پر نشود */
        const cutoff = dateKey(Date.now() - 90 * 86400000);
        Object.keys(out.daily).forEach(key => {
            if (key < cutoff) delete out.daily[key];
        });

        return out;
    })();

    function saveProfile() {
        writeStore(STORE_KEYS.profile, profile);
    }

    function fmtDuration(sec) {
        sec = Math.max(0, Math.round(Number(sec) || 0));
        const h = Math.floor(sec / 3600);
        const m = Math.floor((sec % 3600) / 60);
        const s = sec % 60;
        const pad = n => String(n).padStart(2, "0");
        if (h > 0) return U.fa(h) + ":" + U.fa(pad(m)) + ":" + U.fa(pad(s));
        return U.fa(pad(m)) + ":" + U.fa(pad(s));
    }

    function fmtDateTime(ts) {
        try {
            return new Date(ts).toLocaleString(isEnglish() ? "en-US" : "fa-IR", {
                month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
            });
        } catch (err) {
            return "";
        }
    }

    function playedGameIds() {
        return Object.keys(profile.games).filter(id => INFO[id] && profile.games[id].played > 0);
    }

    const CAT_IDS = ["think", "board", "speed", "puzzle", "party"];

    function playedCatIds() {
        const cats = new Set();
        playedGameIds().forEach(id => {
            const card = document.querySelector('#gameGrid .game-card[data-game="' + id + '"]');
            if (card && card.dataset.cat) cats.add(card.dataset.cat);
        });
        return CAT_IDS.filter(c => cats.has(c));
    }

    const MEDALS = [
        { id: "first_win", icon: "🥇", title: "اولین پیروزی", desc: "اولین بردت را در هر بازی ثبت کن.", check: c => c.outcome === "win" },
        { id: "five_wins", icon: "🎖️", title: "پنج‌تایی", desc: "۵ برد در کل بازی‌ها کسب کن.", check: c => c.p.totalWins >= 5, progress: p => ({ value: p.totalWins, target: 5 }) },
        { id: "twenty_wins", icon: "🏆", title: "قهرمان", desc: "۲۰ برد در کل بازی‌ها کسب کن.", check: c => c.p.totalWins >= 20, progress: p => ({ value: p.totalWins, target: 20 }) },
        { id: "ten_games", icon: "🎮", title: "گرم‌کردن", desc: "۱۰ بازی انجام بده.", check: c => c.p.totalGames >= 10, progress: p => ({ value: p.totalGames, target: 10 }) },
        { id: "fifty_games", icon: "🎯", title: "حرفه‌ای", desc: "۵۰ بازی انجام بده.", check: c => c.p.totalGames >= 50, progress: p => ({ value: p.totalGames, target: 50 }) },
        { id: "streak_3", icon: "🔥", title: "آتشین", desc: "۳ برد پیاپی به دست بیاور.", check: c => c.p.bestStreak >= 3, progress: p => ({ value: p.bestStreak, target: 3 }) },
        { id: "streak_5", icon: "⚡", title: "شکست‌ناپذیر", desc: "۵ برد پیاپی به دست بیاور.", check: c => c.p.bestStreak >= 5, progress: p => ({ value: p.bestStreak, target: 5 }) },
        { id: "explorer", icon: "🧭", title: "کاوشگر", desc: "۱۰ بازی مختلف را امتحان کن.", check: () => playedGameIds().length >= 10, progress: () => ({ value: playedGameIds().length, target: 10 }) },
        { id: "collector", icon: "🗺️", title: "همه‌چیزدان", desc: "همهٔ بازی‌های بازیخانه را حداقل یک بار بازی کن.", check: () => playedGameIds().length >= Object.keys(INFO).length, progress: () => ({ value: playedGameIds().length, target: Object.keys(INFO).length }) },
        {
            id: "all_cats", icon: "🎨", title: "همه‌سلیقه", desc: "از هر پنج دستهٔ بازی حداقل یک بازی انجام بده.",
            check: () => playedCatIds().length >= 5,
            progress: () => ({ value: playedCatIds().length, target: 5 })
        },
        { id: "chess_master", icon: "♟️", title: "استاد شطرنج", desc: "شطرنج را در سطح سخت از کامپیوتر ببر.", check: c => c.game === "chess" && c.outcome === "win" && c.level === 3 && c.mode === "cpu" },
        { id: "ttt_legend", icon: "❌", title: "افسانهٔ دوز", desc: "دوز را در سطح سخت از کامپیوتر ببر.", check: c => c.game === "ttt" && c.outcome === "win" && c.level === 3 && c.mode === "cpu" },
        { id: "connect4_ace", icon: "🔴", title: "استاد کانکت ۴", desc: "کانکت ۴ را در سطح سخت از کامپیوتر ببر.", check: c => c.game === "connect4" && c.outcome === "win" && c.level === 3 && c.mode === "cpu" },
        { id: "bg_master", icon: "🎲", title: "استاد تخته نرد", desc: "تخته نرد را در سطح سخت از کامپیوتر ببر.", check: c => c.game === "bg" && c.outcome === "win" && c.level === 3 && c.mode === "cpu" },
        { id: "ludo_champion", icon: "🏁", title: "قهرمان لودو", desc: "یک بازی لودو را ببر.", check: c => c.game === "ludo" && c.outcome === "win" },
        { id: "domino_king", icon: "🎴", title: "پادشاه دومینو", desc: "یک دور دومینو را ببر.", check: c => c.game === "domino" && c.outcome === "win" },
        { id: "uno_master", icon: "🃏", title: "استاد یونو", desc: "یک دست یونو را ببر.", check: c => c.game === "uno" && c.outcome === "win" },
        { id: "sudoku_genius", icon: "🔢", title: "نابغهٔ سودوکو", desc: "سودوکوی سخت را بدون تسلیم حل کن.", check: c => c.game === "sudoku" && c.outcome === "win" && c.level === 3 },
        { id: "brick_breaker", icon: "🧱", title: "آجرشکن", desc: "همهٔ آجرهای یک مرحله را بشکن.", check: c => c.game === "brick" && c.outcome === "win" },
        { id: "g2048_expert", icon: "🧮", title: "مهندس ۲۰۴۸", desc: "در بازی ۲۰۴۸ خانهٔ ۲۰۴۸ را بساز.", check: c => c.game === "g2048" && (c.outcome === "win" || (c.opts.meta && Number(c.opts.meta.tile) >= 2048)) },
        { id: "puzzle_master", icon: "🧩", title: "استاد پازل", desc: "پازل ۱۵ یا ۲۴ را کامل کن.", check: c => c.game === "puzzle15" && c.outcome === "win" && (c.level || 2) >= 2 },
        { id: "memory_gold", icon: "🧠", title: "حافظهٔ طلایی", desc: "یک بازی حافظهٔ تصویری را ببر.", check: c => c.game === "memory" && c.outcome === "win" },
        { id: "gravity_runner", icon: "🚀", title: "دوندهٔ گرانش", desc: "یک مسابقهٔ گریویتی ران را ببر.", check: c => c.game === "gravity" && c.outcome === "win" },
        { id: "pong_champion", icon: "🏓", title: "قهرمان پینگ‌پونگ", desc: "پینگ‌پونگ را در سطح سخت از کامپیوتر ببر.", check: c => c.game === "pong" && c.outcome === "win" && c.level === 3 && c.mode === "cpu" },
        { id: "darts_finisher", icon: "🎯", title: "تیرانداز", desc: "بازی دارت ۵۰۱ را با بستن امتیاز به صفر ببر.", check: c => c.game === "darts" && c.outcome === "win" },
        { id: "snakes_champion", icon: "🐍", title: "فاتح مار و پله", desc: "یک بازی مار و پله را ببر.", check: c => c.game === "snakes" && c.outcome === "win" },
        { id: "rps_champion", icon: "✊", title: "پیش‌بین", desc: "یک بازی سنگ کاغذ قیچی را ببر.", check: c => c.game === "rps" && c.outcome === "win" },
        { id: "war_king", icon: "⚔️", title: "پادشاه میدان", desc: "یک بازی نبرد پادشاهان را ببر.", check: c => c.game === "war" && c.outcome === "win" },
        { id: "guess_master", icon: "🔍", title: "حدس طلایی", desc: "حدس عدد را با ۵ تلاش یا کمتر ببر.", check: c => c.game === "guess" && c.outcome === "win" && Number(c.opts.score) > 0 && Number(c.opts.score) <= 5 },
        { id: "traffic_master", icon: "🚗", title: "بازکنندهٔ ترافیک", desc: "یک معمای ترافیک را حل کن.", check: c => c.game === "traffic" && c.outcome === "win" },
        { id: "racing_champion", icon: "🏎️", title: "رانندهٔ سرعت", desc: "یک مسابقهٔ سرعت را ببر.", check: c => c.game === "racing" && c.outcome === "win" },
        { id: "defense_hero", icon: "🪃", title: "نگهبان برج", desc: "همهٔ موج‌های برج بومرنگ را دفع کن.", check: c => c.game === "defense" && c.outcome === "win" },
        { id: "lightning_reflex", icon: "⚡", title: "واکنش برقی", desc: "یک دست واکنش برقی را ببر.", check: c => c.game === "reaction" && c.outcome === "win" },
        { id: "pinball_wizard", icon: "🕹️", title: "استاد پین‌بال", desc: "در پین‌بال راش ۲٬۵۰۰ امتیاز بگیر.", check: c => c.game === "pinball" && Number(c.opts.score) >= 2500 },
        { id: "blockmerge_master", icon: "🧩", title: "استاد ادغام", desc: "در ادغام بلوک‌ها ۱٬۵۰۰ امتیاز بگیر.", check: c => c.game === "blockmerge" && Number(c.opts.score) >= 1500 }
    ];

    /* ---------- اعلان مدال ---------- */
    function showMedalToasts(newMedals) {
        if (!newMedals || !newMedals.length) return;
        let host = document.getElementById("toastHost");
        if (!host) {
            host = document.createElement("div");
            host.id = "toastHost";
            host.className = "toast-host";
            host.setAttribute("aria-live", "polite");
            document.body.appendChild(host);
        }
        newMedals.forEach((m, i) => {
            const toast = document.createElement("div");
            toast.className = "toast";
            toast.setAttribute("role", "status");
            toast.innerHTML =
                '<span class="toast-icon" aria-hidden="true"></span>' +
                '<span class="toast-copy"><small>مدال جدید</small><strong></strong></span>';
            toast.querySelector(".toast-icon").textContent = m.icon;
            toast.querySelector("strong").textContent = m.title;
            host.appendChild(toast);
            setTimeout(() => {
                toast.classList.add("leaving");
                setTimeout(() => { if (toast.parentNode) toast.parentNode.removeChild(toast); }, 260);
            }, 3200 + i * 500);
        });
    }

    function recordStat(gameId, outcome, opts) {
        opts = opts || {};
        if (!INFO[gameId]) return [];
        if (["win", "loss", "draw"].indexOf(outcome) === -1) return [];

        const p = profile;
        const g = p.games[gameId] || (p.games[gameId] = freshGameStats());

        p.totalGames++;
        g.played++;

        if (outcome === "win") {
            p.totalWins++;
            g.wins++;
            p.streak++;
            if (p.streak > p.bestStreak) p.bestStreak = p.streak;
        } else if (outcome === "loss") {
            p.totalLosses++;
            g.losses++;
            p.streak = 0;
        } else {
            p.totalDraws++;
            g.draws++;
        }

        const dur = Number(opts.duration);
        if (Number.isFinite(dur) && dur > 0 && dur < 36000) p.totalSeconds += dur;

        let detail = typeof opts.detail === "string" ? opts.detail : "";

        if (opts.score !== undefined && opts.score !== null && Number.isFinite(Number(opts.score))) {
            const score = Number(opts.score);
            const better = !g.best || (opts.scoreMode === "min" ? score < g.best.value : score > g.best.value);
            const label = opts.scoreLabel || String(score);
            if (better) g.best = { value: score, label: label, date: Date.now() };
            if (!detail) detail = label;
        }

        if (opts.time !== undefined && opts.time !== null && Number.isFinite(Number(opts.time))) {
            const time = Number(opts.time);
            if (time > 0 && (!g.bestTime || time < g.bestTime.value)) {
                g.bestTime = { value: time, date: Date.now() };
            }
        }

        const mode = typeof opts.mode === "string" ? opts.mode : "";
        const level = Number.isFinite(opts.level) ? Number(opts.level) : null;

        p.recent.unshift({
            game: gameId,
            outcome: outcome,
            mode: mode,
            level: level,
            detail: detail,
            time: opts.time !== undefined && Number.isFinite(Number(opts.time)) ? Number(opts.time) : null,
            date: Date.now()
        });
        p.recent = p.recent.slice(0, 40);

        /* شمارش روزانه برای نمودار ۷ روز اخیر */
        const todayKey = dateKey(Date.now());
        const today = p.daily[todayKey] || (p.daily[todayKey] = { games: 0, wins: 0 });
        today.games++;
        if (outcome === "win") today.wins++;
        const dailyCutoff = dateKey(Date.now() - 90 * 86400000);
        Object.keys(p.daily).forEach(key => {
            if (key < dailyCutoff) delete p.daily[key];
        });

        const ctx = { game: gameId, outcome: outcome, opts: opts, gp: g, p: p, mode: mode, level: level };
        const newly = [];
        MEDALS.forEach(m => {
            if (p.medals[m.id]) return;
            let ok = false;
            try { ok = !!m.check(ctx); } catch (err) { ok = false; }
            if (ok) {
                p.medals[m.id] = Date.now();
                newly.push(m);
            }
        });

        saveProfile();
        if (newly.length) showMedalToasts(newly);
        if (profileScreen && profileScreen.classList.contains("active")) renderProfile();
        return newly;
    }

    window.AppStats = {
        record: recordStat,
        medals: MEDALS,
        get profile() { return profile; },
        get level() { return profileLevelInfo().level; },
        save: saveProfile,
        reset() {
            profile.totalGames = 0;
            profile.totalWins = 0;
            profile.totalLosses = 0;
            profile.totalDraws = 0;
            profile.streak = 0;
            profile.bestStreak = 0;
            profile.totalSeconds = 0;
            profile.games = {};
            profile.recent = [];
            profile.medals = {};
            profile.daily = {};
            disarmHistoryFilter();
            saveProfile();
            renderProfile();
        }
    };

    /* ---------- صفحهٔ پروفایل ---------- */
    const profileBtn = document.getElementById("profileBtn");
    const profileScreen = document.getElementById("profile");
    const profileSummary = document.getElementById("profileSummary");
    const profileGames = document.getElementById("profileGames");
    const profileHistory = document.getElementById("profileHistory");
    const medalGrid = document.getElementById("medalGrid");
    const profileMedalCount = document.getElementById("profileMedalCount");
    const profileLevel = document.getElementById("profileLevel");
    const profileXp = document.getElementById("profileXp");
    const profileXpBar = document.getElementById("profileXpBar");
    const profileXpFill = document.getElementById("profileXpFill");
    const profileLevelNote = document.getElementById("profileLevelNote");
    const profileResetBtn = document.getElementById("profileReset");
    const profileWeek = document.getElementById("profileWeek");
    const profileWeekTotal = document.getElementById("profileWeekTotal");
    const profileNear = document.getElementById("profileNear");
    const profileHistoryCount = document.getElementById("profileHistoryCount");
    const historyOutcome = document.getElementById("historyOutcome");
    const historyGame = document.getElementById("historyGame");
    let profileResetArmed = false;
    let profileResetTimer = 0;

    const WEEKDAY_FA = isEnglish()
        ? ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
        : ["یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه", "شنبه"];
    const WEEKDAY_SHORT = isEnglish()
        ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]
        : ["ی", "د", "س", "چ", "پ", "ج", "ش"];
    const historyFilter = { outcome: "all", game: "all" };

    function disarmHistoryFilter() {
        historyFilter.outcome = "all";
        historyFilter.game = "all";
    }

    function fmtDayLong(date) {
        try {
            return date.toLocaleDateString(isEnglish() ? "en-US" : "fa-IR", { month: "long", day: "numeric" });
        } catch (err) {
            return dateKey(date.getTime());
        }
    }

    function renderWeekChart() {
        if (!profileWeek) return;
        const now = new Date();
        const days = [];
        let total = 0;
        let totalWins = 0;
        for (let i = 6; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
            const key = dateKey(date.getTime());
            const rec = profile.daily[key] || { games: 0, wins: 0 };
            const games = Math.max(0, Math.floor(Number(rec.games) || 0));
            const wins = Math.max(0, Math.min(games, Math.floor(Number(rec.wins) || 0)));
            total += games;
            totalWins += wins;
            days.push({ date: date, games: games, wins: wins, today: i === 0 });
        }
        const max = Math.max(1, ...days.map(d => d.games));

        profileWeek.innerHTML = "";
        const spoken = [];
        days.forEach(d => {
            const day = document.createElement("div");
            day.className = "pw-day" + (d.today ? " today" : "") + (d.games === 0 ? " zero" : "");
            day.title = WEEKDAY_FA[d.date.getDay()] + " " + fmtDayLong(d.date) + " — " + U.fa(d.games) + " بازی، " + U.fa(d.wins) + " برد";
            day.setAttribute("aria-hidden", "true");

            const count = document.createElement("span");
            count.className = "pw-count";
            count.textContent = U.fa(d.games);

            const track = document.createElement("div");
            track.className = "pw-track";
            const col = document.createElement("div");
            col.className = "pw-col";
            col.style.height = (d.games > 0 ? Math.max(12, Math.round((d.games / max) * 86)) : 5) + "px";
            if (d.games > 0) {
                if (d.wins > 0) {
                    const win = document.createElement("span");
                    win.className = "pw-seg win";
                    win.style.height = ((d.wins / d.games) * 100) + "%";
                    col.appendChild(win);
                }
                if (d.games - d.wins > 0) {
                    const rest = document.createElement("span");
                    rest.className = "pw-seg rest";
                    rest.style.height = (((d.games - d.wins) / d.games) * 100) + "%";
                    col.appendChild(rest);
                }
            }
            track.appendChild(col);

            const label = document.createElement("span");
            label.className = "pw-label";
            label.textContent = d.today ? "امروز" : WEEKDAY_SHORT[d.date.getDay()];

            day.appendChild(count);
            day.appendChild(track);
            day.appendChild(label);
            profileWeek.appendChild(day);
            spoken.push(WEEKDAY_FA[d.date.getDay()] + " " + U.fa(d.games) + " بازی");
        });
        profileWeek.setAttribute("aria-label", "نمودار بازی‌های هفت روز اخیر — " + spoken.join("، "));
        if (profileWeekTotal) {
            profileWeekTotal.textContent = total > 0
                ? U.fa(total) + " بازی · " + U.fa(totalWins) + " برد"
                : "هنوز بازی‌ای در این هفته ثبت نشده";
        }
    }

    function renderNearMedals() {
        if (!profileNear) return;
        profileNear.innerHTML = "";
        const items = [];
        MEDALS.forEach(m => {
            if (profile.medals[m.id] || typeof m.progress !== "function") return;
            let pr = null;
            try { pr = m.progress(profile); } catch (err) { pr = null; }
            if (!pr) return;
            const target = Number(pr.target);
            if (!Number.isFinite(target) || target <= 0) return;
            const value = Math.max(0, Math.min(target, Math.floor(Number(pr.value) || 0)));
            const pct = Math.round((value / target) * 100);
            if (pct <= 0 || pct >= 100) return;
            items.push({ medal: m, value: value, target: target, pct: pct });
        });
        if (!items.length) return;
        items.sort((a, b) => (b.pct - a.pct) || ((a.target - a.value) - (b.target - b.value)));

        const title = document.createElement("p");
        title.className = "near-title";
        title.textContent = "🎯 نزدیک به باز شدن";
        profileNear.appendChild(title);

        items.slice(0, 3).forEach(item => {
            const row = document.createElement("div");
            row.className = "near-medal";
            row.title = item.medal.desc;
            row.innerHTML =
                '<span class="near-medal-icon" aria-hidden="true"></span>' +
                '<div class="near-medal-main">' +
                    '<div class="near-medal-top"><strong></strong><span></span></div>' +
                    '<div class="near-medal-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100"><i></i></div>' +
                "</div>";
            row.querySelector(".near-medal-icon").textContent = item.medal.icon;
            row.querySelector("strong").textContent = item.medal.title;
            row.querySelector(".near-medal-top span").textContent = U.fa(item.value) + " / " + U.fa(item.target);
            const bar = row.querySelector(".near-medal-bar");
            bar.setAttribute("aria-valuenow", String(item.pct));
            bar.setAttribute("aria-label", "پیشرفت مدال " + item.medal.title + ": " + U.fa(item.pct) + "٪");
            bar.querySelector("i").style.width = item.pct + "%";
            profileNear.appendChild(row);
        });
    }

    function syncHistoryGameOptions() {
        if (!historyGame) return;
        const ids = [];
        profile.recent.forEach(entry => {
            if (INFO[entry.game] && ids.indexOf(entry.game) === -1) ids.push(entry.game);
        });
        playedGameIds()
            .sort((a, b) => profile.games[b].played - profile.games[a].played)
            .forEach(id => {
                if (ids.indexOf(id) === -1) ids.push(id);
            });
        if (historyFilter.game !== "all" && ids.indexOf(historyFilter.game) === -1) {
            historyFilter.game = "all";
        }
        historyGame.innerHTML = "";
        const allOpt = document.createElement("option");
        allOpt.value = "all";
        allOpt.textContent = "همهٔ بازی‌ها";
        historyGame.appendChild(allOpt);
        ids.forEach(id => {
            const opt = document.createElement("option");
            opt.value = id;
            opt.textContent = INFO[id].emoji + " " + INFO[id].name;
            historyGame.appendChild(opt);
        });
        historyGame.value = historyFilter.game;
    }

    function syncHistoryFilterUI() {
        if (historyOutcome) {
            historyOutcome.querySelectorAll("button[data-outcome]").forEach(btn => {
                const on = btn.dataset.outcome === historyFilter.outcome;
                btn.classList.toggle("active", on);
                btn.setAttribute("aria-pressed", on ? "true" : "false");
            });
        }
        if (historyGame && historyGame.value !== historyFilter.game) historyGame.value = historyFilter.game;
    }

    function filteredHistory() {
        return profile.recent.filter(entry =>
            (historyFilter.outcome === "all" || entry.outcome === historyFilter.outcome) &&
            (historyFilter.game === "all" || entry.game === historyFilter.game)
        );
    }

    function profileLevelInfo() {
        const xp = profile.totalGames * 5 + profile.totalWins * 25 + Object.keys(profile.medals).length * 20;
        const level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (4 * xp) / 30)) / 2));
        const prev = 30 * (level - 1) * level;
        const next = 30 * level * (level + 1);
        const span = Math.max(1, next - prev);
        const pct = Math.max(0, Math.min(100, Math.round(((xp - prev) / span) * 100)));
        return { xp: xp, level: level, pct: pct, remaining: Math.max(0, next - xp) };
    }

    function statLine(text, cls) {
        const span = document.createElement("span");
        if (cls) span.className = cls;
        span.textContent = text;
        return span;
    }

    function renderProfile() {
        if (!profileScreen) return;
        const p = profile;
        const lvl = profileLevelInfo();
        const unlocked = MEDALS.filter(m => p.medals[m.id]).length;
        const winRate = p.totalGames > 0 ? Math.round((p.totalWins / p.totalGames) * 100) : 0;

        if (profileLevel) profileLevel.textContent = isEnglish() ? "Level " + U.fa(lvl.level) : "سطح " + U.fa(lvl.level);
        if (profileXp) profileXp.textContent = isEnglish() ? U.fa(lvl.xp) + " XP" : U.fa(lvl.xp) + " امتیاز";
        if (profileXpFill) profileXpFill.style.width = lvl.pct + "%";
        if (profileXpBar) profileXpBar.setAttribute("aria-valuenow", String(lvl.pct));
        if (profileLevelNote) {
            profileLevelNote.textContent = "با بردها، بازی‌ها و مدال‌ها امتیاز بگیر و سطحت را بالا ببر — " +
                U.fa(lvl.remaining) + " امتیاز تا سطح " + U.fa(lvl.level + 1);
        }

        if (profileSummary) {
            profileSummary.innerHTML = "";
            const cards = [
                { icon: "🎮", label: "بازی‌ها", value: U.fa(p.totalGames), sub: "در کل" },
                { icon: "🏆", label: "بردها", value: U.fa(p.totalWins), sub: "نرخ برد: " + U.fa(winRate) + "٪" },
                { icon: "🔥", label: "بهترین برد پیاپی", value: U.fa(p.bestStreak), sub: "رکورد فعلی: " + U.fa(p.streak) },
                { icon: "🏅", label: "مدال‌ها", value: U.fa(unlocked) + " / " + U.fa(MEDALS.length), sub: "کسب‌شده" },
                { icon: "⏱️", label: "زمان بازی", value: fmtDuration(p.totalSeconds), sub: "مجموع" }
            ];
            cards.forEach(c => {
                const box = document.createElement("div");
                box.className = "profile-stat";
                box.innerHTML =
                    '<span class="profile-stat-icon" aria-hidden="true"></span>' +
                    '<span class="profile-stat-label"></span>' +
                    '<strong class="profile-stat-value"></strong>' +
                    '<span class="profile-stat-sub"></span>';
                box.querySelector(".profile-stat-icon").textContent = c.icon;
                box.querySelector(".profile-stat-label").textContent = c.label;
                box.querySelector(".profile-stat-value").textContent = c.value;
                box.querySelector(".profile-stat-sub").textContent = c.sub;
                profileSummary.appendChild(box);
            });
        }

        renderWeekChart();

        if (profileMedalCount) profileMedalCount.textContent = "(" + U.fa(unlocked) + " از " + U.fa(MEDALS.length) + ")";

        if (medalGrid) {
            medalGrid.innerHTML = "";
            MEDALS.forEach(m => {
                const has = !!p.medals[m.id];
                const box = document.createElement("div");
                box.className = "medal" + (has ? " unlocked" : " locked");
                box.title = m.desc;
                box.innerHTML =
                    '<span class="medal-icon" aria-hidden="true"></span>' +
                    '<span class="medal-copy"><strong></strong><small></small></span>' +
                    '<span class="medal-state"></span>';
                box.querySelector(".medal-icon").textContent = has ? m.icon : "🔒";
                box.querySelector("strong").textContent = m.title;
                box.querySelector("small").textContent = m.desc;
                box.querySelector(".medal-state").textContent = has ? "✓ " + fmtDateTime(p.medals[m.id]) : "";
                medalGrid.appendChild(box);
            });
        }

        renderNearMedals();

        if (profileGames) {
            profileGames.innerHTML = "";
            const ids = playedGameIds().sort((a, b) => p.games[b].played - p.games[a].played);
            if (!ids.length) {
                const empty = document.createElement("p");
                empty.className = "profile-empty";
                empty.textContent = "هنوز بازی‌ای انجام نداده‌ای؛ اولین بازیت را شروع کن تا آمار و رکوردهایت اینجا ظاهر شود.";
                profileGames.appendChild(empty);
            } else {
                ids.forEach(id => {
                    const info = INFO[id];
                    const g = p.games[id];
                    const row = document.createElement("div");
                    row.className = "profile-game";
                    row.innerHTML =
                        '<span class="profile-game-emoji" aria-hidden="true"></span>' +
                        '<div class="profile-game-main">' +
                            '<strong class="profile-game-name"></strong>' +
                            '<span class="profile-game-counts"></span>' +
                        '</div>' +
                        '<div class="profile-game-best"></div>';
                    row.querySelector(".profile-game-emoji").textContent = info.emoji;
                    row.querySelector(".profile-game-name").textContent = info.name;
                    const counts = row.querySelector(".profile-game-counts");
                    counts.appendChild(statLine("🎮 " + U.fa(g.played) + " بازی", "pg-chip"));
                    counts.appendChild(statLine("🏆 " + U.fa(g.wins) + " برد", "pg-chip pg-win"));
                    counts.appendChild(statLine("💔 " + U.fa(g.losses) + " باخت", "pg-chip pg-loss"));
                    if (g.draws) counts.appendChild(statLine("🤝 " + U.fa(g.draws) + " مساوی", "pg-chip"));
                    const best = row.querySelector(".profile-game-best");
                    if (g.best) best.appendChild(statLine("🥇 " + g.best.label, "pg-best"));
                    if (g.bestTime) best.appendChild(statLine("⏱️ " + fmtDuration(g.bestTime.value), "pg-best pg-time"));
                    profileGames.appendChild(row);
                });
            }
        }

        if (profileHistory) {
            syncHistoryGameOptions();
            syncHistoryFilterUI();
            const filtered = filteredHistory();
            const filtering = historyFilter.outcome !== "all" || historyFilter.game !== "all";
            profileHistory.innerHTML = "";
            if (profileHistoryCount) {
                profileHistoryCount.textContent = p.recent.length
                    ? (filtering ? U.fa(filtered.length) + " از " + U.fa(p.recent.length) : U.fa(p.recent.length) + " مورد")
                    : "";
            }
            if (!p.recent.length) {
                const empty = document.createElement("p");
                empty.className = "profile-empty";
                empty.textContent = "تاریخچه‌ای موجود نیست.";
                profileHistory.appendChild(empty);
            } else if (!filtered.length) {
                const empty = document.createElement("p");
                empty.className = "profile-empty";
                empty.textContent = "با این فیلتر بازی‌ای پیدا نشد؛ فیلتر را عوض کن یا «همه» را انتخاب کن.";
                profileHistory.appendChild(empty);
            } else {
                const outcomeText = { win: "برد", loss: "باخت", draw: "مساوی" };
                filtered.slice(0, 20).forEach(entry => {
                    const info = INFO[entry.game];
                    const row = document.createElement("div");
                    row.className = "history-row " + entry.outcome;
                    row.innerHTML =
                        '<span class="history-emoji" aria-hidden="true"></span>' +
                        '<div class="history-main"><strong class="history-name"></strong><small class="history-meta"></small></div>' +
                        '<span class="history-badge"></span>' +
                        '<time class="history-date"></time>';
                    row.querySelector(".history-emoji").textContent = info.emoji;
                    row.querySelector(".history-name").textContent = info.name;
                    const meta = [];
                    if (entry.mode) {
                        meta.push(tr(MODE_LABEL[entry.mode] || entry.mode));
                        if (entry.level) meta.push(tr("سطح " + U.fa(entry.level)));
                    } else if (entry.level) {
                        meta.push(tr("سطح " + U.fa(entry.level)));
                    }
                    if (entry.detail) meta.push(tr(entry.detail));
                    row.querySelector(".history-meta").textContent = meta.join(" · ");
                    row.querySelector(".history-badge").textContent = outcomeText[entry.outcome] || "";
                    const timeEl = row.querySelector(".history-date");
                    timeEl.textContent = fmtDateTime(entry.date);
                    try { timeEl.dateTime = new Date(entry.date).toISOString(); } catch (err) { /* noop */ }
                    profileHistory.appendChild(row);
                });
            }
        }
    }

    if (historyOutcome) {
        historyOutcome.addEventListener("click", e => {
            const btn = e.target.closest("button[data-outcome]");
            if (!btn) return;
            historyFilter.outcome = btn.dataset.outcome || "all";
            syncHistoryFilterUI();
            renderProfile();
        });
    }

    if (historyGame) {
        historyGame.addEventListener("change", () => {
            const value = historyGame.value || "all";
            historyFilter.game = INFO[value] ? value : "all";
            renderProfile();
        });
    }

    function disarmProfileReset() {
        profileResetArmed = false;
        clearTimeout(profileResetTimer);
        if (profileResetBtn) {
            profileResetBtn.classList.remove("armed");
            profileResetBtn.textContent = "پاک کردن آمار";
        }
    }

    if (profileResetBtn) {
        profileResetBtn.addEventListener("click", () => {
            if (!profileResetArmed) {
                profileResetArmed = true;
                profileResetBtn.classList.add("armed");
                profileResetBtn.textContent = "مطمئنی؟ برای پاک کردن دوباره بزن";
                clearTimeout(profileResetTimer);
                profileResetTimer = setTimeout(disarmProfileReset, 3500);
                return;
            }
            disarmProfileReset();
            window.AppStats.reset();
            if (window.FX && FX.sound) FX.sound("click");
        });
    }

    if (profileBtn) {
        profileBtn.addEventListener("click", () => {
            disarmProfileReset();
            show("profile");
        });
    }

    /* ---------- خانه: جست‌وجو، دسته‌بندی، علاقه‌مندی‌ها و اخیراً بازی‌شده ---------- */
    const CAT_LABELS = {
        think: "فکری",
        board: "تخته‌ای",
        speed: "سرعتی",
        puzzle: "معمایی",
        party: "دورهمی"
    };
    const HOME_RECENT_LIMIT = 6;

    const MODE_LABEL = {
        solo: "تک‌نفره",
        cpu: "با کامپیوتر",
        duo: "۲ نفره",
        trio: "۳ نفره",
        quad: "۴ نفره"
    };

    function settingText(id) {
        const info = INFO[id];
        const setting = settings[id] || { mode: "cpu", level: 2 };
        if (!info || info.modes.length === 0) {
            return "تک‌نفره (سطح " + U.fa(setting.level) + ")";
        }
        if (setting.mode === "cpu") {
            return "با کامپیوتر (سطح " + U.fa(setting.level) + ")";
        }
        return MODE_LABEL[setting.mode] || "۲ نفره";
    }

    const homeSection = screens.home;
    const playerSelectSection = screens.players;
    const playerSwitch = document.getElementById("playerSwitch");
    const playerSwitchBadge = document.getElementById("playerSwitchBadge");
    const gameGrid = document.getElementById("gameGrid");
    const gameSearch = document.getElementById("gameSearch");
    const gameSearchClear = document.getElementById("gameSearchClear");
    const homeFilters = document.getElementById("homeFilters");
    const recentSection = document.getElementById("recentSection");
    const recentStrip = document.getElementById("recentStrip");
    const recentClear = document.getElementById("recentClear");
    const favSection = document.getElementById("favSection");
    const favStrip = document.getElementById("favStrip");
    const favEmpty = document.getElementById("favEmpty");
    const favCount = document.getElementById("favCount");
    const gridTitle = document.getElementById("gridTitle");
    const homeResultCount = document.getElementById("homeResultCount");
    const searchEmpty = document.getElementById("searchEmpty");
    const searchReset = document.getElementById("searchReset");

    const masterCards = gameGrid ? Array.from(gameGrid.querySelectorAll(".game-card")) : [];
    const masterById = {};
    const cardSearch = new Map();

    /* گزینه‌های انتخاب تعداد بازیکن؛ کلیدها همان مقدار ذخیره‌شده در arena.players هستند */
    const PLAYER_CHOICES = {
        "1": { short: "۱ نفره", gridTitle: "بازی‌های تک‌نفره" },
        "2": { short: "۲ نفره", gridTitle: "بازی‌های ۲ نفره" },
        "3": { short: "۳ نفره", gridTitle: "بازی‌های ۳ نفره" },
        "4": { short: "۴ نفره", gridTitle: "بازی‌های ۴ نفره" }
    };

    function readPlayerChoice() {
        const saved = readStore(STORE_KEYS.players, "");
        return typeof saved === "string" && PLAYER_CHOICES[saved] ? saved : "";
    }

    let playerChoice = readPlayerChoice();

    function hasPlayerChoice() {
        return !!PLAYER_CHOICES[playerChoice];
    }

    /* سازگاری هر بازی با تعداد بازیکن از حالت‌های واقعی همان بازی در INFO گرفته می‌شود:
       - بازی بدون حالت (تک‌نفرهٔ خالص): فقط ۱ نفره
       - cpu یا solo: ۱ نفره (تنهایی یا برابر کامپیوتر)
       - duo: ۲ نفره
       - trio: ۳ نفره (بازی‌های دورهمی سه‌نفره)
       - quad: ۴ نفره (بازی‌های دورهمی چهارنفره؛ حالت تیمی جداگانه‌ای در بازی‌ها وجود ندارد) */
    function gameFitsPlayers(id, choice) {
        if (!choice) return true;
        const info = INFO[id];
        if (!info) return false;
        const modes = Array.isArray(info.modes) ? info.modes : [];
        if (modes.length === 0) return choice === "1";
        if (choice === "1") return modes.indexOf("solo") !== -1 || modes.indexOf("cpu") !== -1;
        if (choice === "2") return modes.indexOf("duo") !== -1;
        if (choice === "3") return modes.indexOf("trio") !== -1 || modes.indexOf("quad") !== -1;
        if (choice === "4") return modes.indexOf("quad") !== -1;
        return false;
    }

    function syncPlayerSelect() {
        if (playerSelectSection) {
            playerSelectSection.querySelectorAll(".player-card[data-players]").forEach(card => {
                const on = card.dataset.players === playerChoice;
                card.classList.toggle("is-current", on);
                card.setAttribute("aria-pressed", on ? "true" : "false");
            });
        }
        if (playerSwitchBadge) {
            const entry = PLAYER_CHOICES[playerChoice];
            playerSwitchBadge.textContent = entry ? tr(entry.short) : "";
        }
    }

    function normText(value) {
        return String(value || "")
            .replace(/[\u200c\u200e\u200f]/g, " ")
            .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
            .replace(/[يى]/g, "ی")
            .replace(/ك/g, "ک")
            .replace(/[أإآ]/g, "ا")
            .replace(/ۀ/g, "ه")
            .replace(/[۰-۹]/g, d => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
            .replace(/[٠-٩]/g, d => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
            .toLowerCase()
            .replace(/\s+/g, " ")
            .trim();
    }

    masterCards.forEach(card => {
        const id = card.dataset.game;
        if (!id) return;
        masterById[id] = card;
        const pick = sel => {
            const node = card.querySelector(sel);
            return node ? node.textContent : "";
        };
        const text = [
            pick(".card-title"),
            pick(".card-desc"),
            pick(".card-meta"),
            CAT_LABELS[card.dataset.cat] || ""
        ].join(" ");
        cardSearch.set(card, normText(text));
    });

    const homeState = {
        filter: "all",
        query: "",
        favorites: [],
        recent: []
    };

    (function loadHomeState() {
        const savedFavs = readStore(STORE_KEYS.favorites, []);
        if (Array.isArray(savedFavs)) {
            savedFavs.forEach(id => {
                if (typeof id === "string" && INFO[id] && homeState.favorites.indexOf(id) === -1) {
                    homeState.favorites.push(id);
                }
            });
        }
        const savedRecent = readStore(STORE_KEYS.recent, []);
        if (Array.isArray(savedRecent)) {
            savedRecent.forEach(id => {
                if (typeof id === "string" && INFO[id] &&
                    homeState.recent.indexOf(id) === -1 &&
                    homeState.recent.length < HOME_RECENT_LIMIT) {
                    homeState.recent.push(id);
                }
            });
        }
    })();

    function isFilterActive() {
        return homeState.filter !== "all" || homeState.query.trim() !== "";
    }

    function updateChipCounts() {
        if (!homeFilters) return;
        const counts = { all: 0 };
        masterCards.forEach(card => {
            if (!gameFitsPlayers(card.dataset.game, playerChoice)) return;
            counts.all++;
            const cat = card.dataset.cat || "";
            counts[cat] = (counts[cat] || 0) + 1;
        });
        homeFilters.querySelectorAll(".filter-chip").forEach(chip => {
            const badge = chip.querySelector(".chip-count");
            if (badge) badge.textContent = U.fa(counts[chip.dataset.filter] || 0);
        });
    }

    function applyHomeView() {
        if (!gameGrid) return;
        const active = isFilterActive();
        const query = normText(homeState.query);
        const compactQuery = query.replace(/\s+/g, "");
        let shown = 0;

        masterCards.forEach(card => {
            const playerOk = gameFitsPlayers(card.dataset.game, playerChoice);
            const catOk = homeState.filter === "all" || card.dataset.cat === homeState.filter;
            const hay = cardSearch.get(card) || "";
            const searchOk = !query ||
                hay.indexOf(query) !== -1 ||
                hay.replace(/\s+/g, "").indexOf(compactQuery) !== -1;
            const visible = playerOk && catOk && searchOk;
            card.classList.toggle("hidden", !visible);
            if (visible) shown++;
        });

        if (gridTitle) {
            if (query) gridTitle.textContent = "نتایج جست‌وجو";
            else if (homeState.filter !== "all") gridTitle.textContent = "بازی‌های " + (CAT_LABELS[homeState.filter] || "");
            else if (PLAYER_CHOICES[playerChoice]) gridTitle.textContent = tr(PLAYER_CHOICES[playerChoice].gridTitle);
            else gridTitle.textContent = "همهٔ بازی‌ها";
        }
        if (homeResultCount) homeResultCount.textContent = U.fa(shown) + " بازی";
        if (searchEmpty) searchEmpty.classList.toggle("hidden", shown !== 0);
        if (gameSearchClear) gameSearchClear.classList.toggle("hidden", !homeState.query);

        if (homeFilters) {
            homeFilters.querySelectorAll(".filter-chip").forEach(chip => {
                const on = chip.dataset.filter === homeState.filter;
                chip.classList.toggle("active", on);
                chip.setAttribute("aria-pressed", on ? "true" : "false");
            });
        }

        /* بخش‌های میان‌بر فقط در نمای پیش‌فرض و فقط با بازی‌های سازگار با تعداد بازیکن نمایش داده می‌شوند */
        if (recentSection) {
            recentSection.classList.toggle("hidden", active || homeState.recent.filter(id => masterById[id] && gameFitsPlayers(id, playerChoice)).length === 0);
        }
        if (favSection) {
            /* اگر کاربر علاقه‌مندی دارد ولی هیچ‌کدام با تعداد بازیکن فعلی سازگار نیستند،
               بخش علاقه‌مندی پنهان می‌شود تا پیام «هنوز بازی‌ای را ستاره نکرده‌ای» گمراه‌کننده نباشد. */
            const allFavs = homeState.favorites.filter(id => masterById[id]);
            const anyFits = allFavs.some(id => gameFitsPlayers(id, playerChoice));
            favSection.classList.toggle("hidden", active || (allFavs.length > 0 && !anyFits));
        }
    }

    function syncFavoriteButtons() {
        if (!homeSection) return;
        homeSection.querySelectorAll(".game-card[data-game]").forEach(card => {
            const id = card.dataset.game;
            const info = INFO[id];
            const on = homeState.favorites.indexOf(id) !== -1;
            card.classList.toggle("is-fav", on);
            const btn = card.querySelector('.card-tool[data-action="fav"]');
            if (!btn || !info) return;
            btn.setAttribute("aria-pressed", on ? "true" : "false");
            btn.textContent = on ? "♥" : "♡";
            btn.setAttribute("aria-label", (on ? "حذف " : "افزودن ") + info.name +
                (on ? " از علاقه‌مندی‌ها" : " به علاقه‌مندی‌ها"));
            btn.title = on ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها";
        });
    }

    function cloneCardForStrip(card, kind) {
        const clone = card.cloneNode(true);
        clone.classList.add("compact");
        clone.removeAttribute("style");
        if (kind === "recent") {
            const main = clone.querySelector(".card-main");
            const last = document.createElement("span");
            last.className = "card-last";
            last.textContent = settingText(clone.dataset.game);
            if (main) main.appendChild(last);
        }
        return clone;
    }

    function renderStrips() {
        const active = isFilterActive();

        const recents = homeState.recent.filter(id => masterById[id] && gameFitsPlayers(id, playerChoice));
        if (recentSection && recentStrip) {
            recentSection.classList.toggle("hidden", active || recents.length === 0);
            recentStrip.innerHTML = "";
            recents.forEach(id => recentStrip.appendChild(cloneCardForStrip(masterById[id], "recent")));
        }

        const allFavs = homeState.favorites.filter(id => masterById[id]);
        const favs = allFavs.filter(id => gameFitsPlayers(id, playerChoice));
        if (favSection && favStrip) {
            favSection.classList.toggle("hidden", active || (allFavs.length > 0 && favs.length === 0));
            favStrip.innerHTML = "";
            favs.forEach(id => favStrip.appendChild(cloneCardForStrip(masterById[id], "fav")));
            favStrip.classList.toggle("hidden", favs.length === 0);
        }
        if (favEmpty) favEmpty.classList.toggle("hidden", favs.length !== 0);
        if (favCount) favCount.textContent = favs.length ? "(" + U.fa(favs.length) + ")" : "";

        syncFavoriteButtons();
    }

    function refreshHomeView() {
        updateChipCounts();
        applyHomeView();
        renderStrips();
        syncPlayerSelect();
    }

    function choosePlayers(next) {
        if (!PLAYER_CHOICES[next]) return;
        playerChoice = next;
        writeStore(STORE_KEYS.players, next);
        homeState.filter = "all";
        homeState.query = "";
        if (gameSearch) gameSearch.value = "";
        syncPlayerSelect();
        show("home");
    }

    function pushRecent(id) {
        if (!INFO[id] || !screens[id]) return;
        homeState.recent = [id].concat(homeState.recent.filter(x => x !== id)).slice(0, HOME_RECENT_LIMIT);
        writeStore(STORE_KEYS.recent, homeState.recent);
    }

    function toggleFavorite(id, trigger) {
        if (!INFO[id]) return;
        const idx = homeState.favorites.indexOf(id);
        const removing = idx !== -1;
        if (removing) homeState.favorites.splice(idx, 1);
        else homeState.favorites.unshift(id);
        writeStore(STORE_KEYS.favorites, homeState.favorites);

        const inStrip = !!(trigger && trigger.closest(".home-strip"));
        renderStrips();

        /* اگر دکمهٔ کلیک‌شده در نوار میان‌بر با رندر مجدد حذف شد، فوکوس را جای مناسبی برگردان */
        if (trigger && !trigger.isConnected) {
            let target = null;
            if (inStrip && removing && favStrip) {
                target = favStrip.querySelector('.card-tool[data-action="fav"]');
            }
            if (!target && masterById[id]) {
                target = masterById[id].querySelector('.card-tool[data-action="fav"]');
            }
            if (!target) target = gameSearch;
            if (target) {
                try { target.focus({ preventScroll: true }); } catch (err) { target.focus(); }
            }
        }
    }

    function playGame(id) {
        if (!INFO[id] || !screens[id]) return;
        show(id);
    }

    function clearSearch(focusInput) {
        homeState.query = "";
        if (gameSearch) {
            gameSearch.value = "";
            if (focusInput) {
                try { gameSearch.focus({ preventScroll: true }); } catch (err) { /* noop */ }
            }
        }
        applyHomeView();
    }

    function resetHomeFilters(focusSearch) {
        homeState.filter = "all";
        clearSearch(!!focusSearch);
    }

    if (playerSelectSection) {
        playerSelectSection.addEventListener("click", e => {
            const card = e.target.closest(".player-card[data-players]");
            if (!card || !playerSelectSection.contains(card)) return;
            choosePlayers(card.dataset.players);
        });
    }

    if (playerSwitch) {
        playerSwitch.addEventListener("click", () => show("players"));
    }

    if (homeSection) {
        homeSection.addEventListener("click", e => {
            const actionEl = e.target.closest("[data-action]");
            if (!actionEl) return;
            const card = actionEl.closest(".game-card[data-game]");
            if (!card) return;
            const id = card.dataset.game;
            const action = actionEl.dataset.action;
            if (action === "play") playGame(id);
            else if (action === "setup") openSetup(id, actionEl);
            else if (action === "fav") toggleFavorite(id, actionEl);
        });
    }

    if (gameSearch) {
        gameSearch.addEventListener("input", () => {
            homeState.query = gameSearch.value;
            applyHomeView();
        });
        gameSearch.addEventListener("keydown", e => {
            if (e.key === "Escape" && (gameSearch.value || homeState.query)) {
                e.preventDefault();
                clearSearch(true);
            }
        });
    }

    if (gameSearchClear) {
        gameSearchClear.addEventListener("click", () => clearSearch(true));
    }

    if (homeFilters) {
        homeFilters.addEventListener("click", e => {
            const chip = e.target.closest(".filter-chip");
            if (!chip || !chip.dataset.filter) return;
            homeState.filter = chip.dataset.filter;
            applyHomeView();
        });
    }

    if (recentClear) {
        recentClear.addEventListener("click", () => {
            homeState.recent = [];
            writeStore(STORE_KEYS.recent, homeState.recent);
            applyHomeView();
            renderStrips();
            const target = gameSearch || (masterCards[0] && masterCards[0].querySelector(".card-main"));
            if (target) {
                try { target.focus({ preventScroll: true }); } catch (err) { /* noop */ }
            }
        });
    }

    if (searchReset) {
        searchReset.addEventListener("click", () => resetHomeFilters(true));
    }

    /* ---------- مسیریابی ---------- */
    function show(id, options) {
        options = options || {};
        if (!screens[id]) id = "home";
        /* تا وقتی تعداد بازیکن انتخاب نشده، خانه بدون عبور از صفحهٔ انتخاب باز نمی‌شود */
        if (id === "home" && !hasPlayerChoice() && screens.players) id = "players";

        hideResult();

        if (current !== id) {
            saveActiveGame();
            if (Games[current] && typeof Games[current].stop === "function") {
                try { Games[current].stop(); } catch (err) { console.warn(err); }
            }
        }

        const resumeEntry = id !== "home" && id !== "profile" && id !== "players" && options.resume !== false
            ? (options.resume && typeof options.resume === "object" ? options.resume : AppSaves.read(id))
            : null;

        Object.values(screens).forEach(s => { if (s) s.classList.remove("active"); });
        screens[id].classList.add("active");
        current = id;

        /* هویت رنگی بازی روی کل صفحه (نوار بالا، هاله، HUD، دکمه‌ها و مودال نتیجه) */
        if (id === "home" || id === "profile" || id === "players") {
            delete document.body.dataset.game;
        } else {
            document.body.dataset.game = id;
            pushRecent(id);
        }

        try { window.scrollTo(0, 0); } catch (err) { /* noop */ }

        /* در انتخاب اولین بازیکن هنوز جایی برای بازگشت نیست؛ بعد از انتخاب، دکمه به خانه برمی‌گردد */
        backBtn.classList.toggle("hidden", id === "home" || (id === "players" && !hasPlayerChoice()));
        if (profileBtn) profileBtn.setAttribute("aria-current", id === "profile" ? "page" : "false");

        if (id === "home") {
            document.title = "بازیخانه";
            topStatus.textContent = U.fa(Object.keys(INFO).length) + " بازی، یک اپلیکیشن";
            refreshHomeView();
            /* آموزش اولین‌بار بعد از انتخاب بازیکن و ورود به خانه نمایش داده می‌شود */
            if (!prefs.tutorialSeen) setTimeout(maybeOpenTutorial, 650);
        } else if (id === "profile") {
            document.title = "پروفایل من | بازیخانه";
            topStatus.textContent = "آمار، رکوردها و مدال‌های تو";
            renderProfile();
        } else if (id === "players") {
            document.title = "انتخاب بازیکن | بازیخانه";
            topStatus.textContent = "چند نفره بازی می‌کنید؟";
            syncPlayerSelect();
        } else {
            const info = INFO[id];
            document.title = (info ? info.name : "بازی") + " | بازیخانه";
            topStatus.textContent = tr((info ? info.name : "بازی") + " — " + settingText(id));
        }

        window.scrollTo({ top: 0, behavior: "smooth" });

        if (Games[id] && typeof Games[id].start === "function") {
            let started = true;
            try { Games[id].start(); } catch (err) {
                started = false;
                console.error(err);
            }
            if (resumeEntry && started) {
                if (typeof Games[id].resume === "function") {
                    try { Games[id].resume(resumeEntry.data, resumeEntry.meta || {}); } catch (err) {
                        console.error(err);
                        AppSaves.clear(id);
                    }
                } else {
                    AppSaves.clear(id);
                }
            }
        }
    }

    window.App = { show, openSetup, get current() { return current; } };

    backBtn.addEventListener("click", () => show("home"));

    /* دکمه تغییر حالت داخل هر بازی */
    Object.keys(INFO).forEach(id => {
        if (id === "home" || !screens[id]) return;
        const actions = screens[id].querySelector(".game-actions");
        if (!actions) return;
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn ghost";
        btn.textContent = "⚙ تنظیمات";
        btn.setAttribute("aria-haspopup", "dialog");
        btn.addEventListener("click", () => openSetup(id, btn));
        actions.appendChild(btn);
    });

    /* دسترس‌پذیری: کادرهای نوبت و وضعیت برای صفحه‌خوان‌ها اعلام شوند */
    document.querySelectorAll(".turn-box, .status-box").forEach(el => {
        if (!el.hasAttribute("aria-live")) el.setAttribute("aria-live", "polite");
    });

    updateChipCounts();
    syncSaveBadges();
    syncPlayerSelect();
    show(hasPlayerChoice() ? "home" : "players");

    /* پیوندهای قدیمی صفحه‌های تک‌فایلی با ?game= به همین برنامه می‌آیند */
    (function openRequestedGame() {
        function run() {
            try {
                const wanted = new URLSearchParams(location.search).get("game");
                if (!wanted || !INFO[wanted] || !screens[wanted] || wanted === "home" || wanted === "profile") return;
                show(wanted);
                try { history.replaceState(null, "", location.pathname + location.hash); } catch (err) { /* noop */ }
            } catch (err) { /* noop */ }
        }
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run, { once: true });
        else setTimeout(run, 0);
    })();

    /* ---------- PWA: نصب روی دستگاه، اجرای آفلاین و ذخیره‌سازی پایدار ---------- */
    const installBtn = document.getElementById("installBtn");
    const settingsInstall = document.getElementById("settingsInstall");
    const settingsInstallSub = document.getElementById("settingsInstallSub");
    const installNote = document.getElementById("installNote");
    const offlineSub = document.getElementById("offlineSub");
    const offlineBadge = document.getElementById("offlineBadge");
    const offlineToast = document.getElementById("offlineToast");
    const persistSub = document.getElementById("persistSub");
    const persistBadge = document.getElementById("persistBadge");

    let installPrompt = null;
    let offlineReady = false;
    let offlineToastTimer = 0;

    function isStandaloneMode() {
        return (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) ||
            window.navigator.standalone === true;
    }

    function isIOSDevice() {
        const ua = navigator.userAgent || "";
        return /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    }

    function refreshInstallUI() {
        const installed = isStandaloneMode();
        if (installBtn) installBtn.classList.toggle("hidden", installed || !installPrompt);
        if (settingsInstall) {
            settingsInstall.disabled = installed;
            settingsInstall.textContent = installed ? "نصب شد ✓" : (installPrompt ? "📲 نصب برنامه" : "راهنمای نصب");
        }
        if (settingsInstallSub) {
            settingsInstallSub.textContent = installed
                ? "برنامه روی دستگاه نصب است و تمام‌صفحه اجرا می‌شود"
                : "بدون نوار مرورگر باز شود و روی صفحهٔ اصلی گوشی یا دسکتاپ قرار بگیرد";
        }
    }

    function setInstallNote(text) {
        if (!installNote) return;
        const msg = text || "";
        installNote.textContent = msg;
        installNote.classList.toggle("hidden", !msg);
    }

    function manualInstallHint() {
        if (isIOSDevice()) {
            return "در سافاری روی دکمهٔ اشتراک‌گذاری (⬆️) بزن و «افزودن به صفحهٔ اصلی» را انتخاب کن.";
        }
        if (location.protocol === "file:") {
            return "برای نصب و کار آفلاین، فایل start.bat را اجرا کن تا بازیخانه روی http://localhost:8080 باز شود؛ سپس از منوی مرورگر «نصب برنامه» را بزن.";
        }
        return "از منوی مرورگر گزینهٔ «نصب برنامه» یا «افزودن به صفحهٔ اصلی» را انتخاب کن.";
    }

    async function promptInstall() {
        if (isStandaloneMode()) {
            refreshInstallUI();
            return;
        }
        if (!installPrompt) {
            setInstallNote(manualInstallHint());
            return;
        }
        const ev = installPrompt;
        installPrompt = null;
        refreshInstallUI();
        try {
            ev.prompt();
            const choice = await ev.userChoice;
            if (choice && choice.outcome === "accepted") {
                setInstallNote("");
                announcePref("برنامه در حال نصب است…");
            } else {
                setInstallNote("هر زمان خواستی از همین دکمه یا منوی مرورگر نصب را انجام بده.");
            }
        } catch (err) {
            setInstallNote(manualInstallHint());
        }
        refreshInstallUI();
    }

    window.addEventListener("beforeinstallprompt", e => {
        e.preventDefault();
        installPrompt = e;
        refreshInstallUI();
    });

    window.addEventListener("appinstalled", () => {
        installPrompt = null;
        setInstallNote("");
        refreshInstallUI();
        announcePref("برنامه نصب شد ✓");
    });

    if (installBtn) installBtn.addEventListener("click", promptInstall);
    if (settingsInstall) settingsInstall.addEventListener("click", promptInstall);
    refreshInstallUI();

    /* وضعیت آفلاین */
    function setOfflineState(state, text) {
        if (state === "ready") offlineReady = true;
        if (offlineSub) offlineSub.textContent = text;
        if (offlineBadge) {
            offlineBadge.classList.toggle("ready", state === "ready");
            offlineBadge.classList.toggle("off", state === "off");
        }
    }

    function showOfflineToastOnce() {
        if (!offlineToast || !offlineReady) return;
        try {
            if (localStorage.getItem("arena.pwa.offlineNotified") === "1") return;
            localStorage.setItem("arena.pwa.offlineNotified", "1");
        } catch (err) { return; }
        offlineToast.textContent = "✓ بازیخانه آمادهٔ استفادهٔ آفلاین است";
        offlineToast.classList.remove("hidden");
        requestAnimationFrame(() => offlineToast.classList.add("show"));
        clearTimeout(offlineToastTimer);
        offlineToastTimer = setTimeout(() => {
            offlineToast.classList.remove("show");
            setTimeout(() => offlineToast.classList.add("hidden"), 340);
        }, 4200);
    }

    function initServiceWorker() {
        if (!("serviceWorker" in navigator)) {
            setOfflineState("off", "مرورگر شما از حالت آفلاین پشتیبانی نمی‌کند");
            return;
        }
        const localhost = location.hostname === "localhost" || location.hostname === "127.0.0.1";
        const secure = location.protocol === "https:" || localhost;
        if (!secure) {
            if (location.protocol === "http:") {
                setOfflineState("off", "نصب و آفلاین فقط روی HTTPS یا localhost فعال می‌شود");
            } else {
                setOfflineState("off", "برای نصب و آفلاین، بازیخانه را با start.bat باز کن (http://localhost:8080)");
            }
            return;
        }

        const markReady = () => {
            if (offlineReady) return;
            setOfflineState("ready", "آماده — همهٔ ۲۶ بازی بدون اینترنت کار می‌کنند");
            showOfflineToastOnce();
        };

        navigator.serviceWorker.addEventListener("controllerchange", markReady);
        navigator.serviceWorker.register("./sw.js", { scope: "./" }).then(reg => {
            if (navigator.serviceWorker.controller) markReady();
            reg.addEventListener("updatefound", () => {
                const worker = reg.installing;
                if (!worker) return;
                worker.addEventListener("statechange", () => {
                    if (worker.state === "activated" && navigator.serviceWorker.controller) markReady();
                });
            });
            return navigator.serviceWorker.ready;
        }).then(() => {
            if (navigator.serviceWorker.controller) markReady();
        }).catch(() => {
            if (!offlineReady) setOfflineState("off", "راه‌اندازی حالت آفلاین ناموفق بود؛ صفحه را دوباره باز کن");
        });
    }

    /* ذخیره‌سازی پایدار: مرورگر داده‌های بازی را خودکار پاک نکند */
    function refreshPersistUI(persisted) {
        if (persistSub) {
            persistSub.textContent = persisted
                ? "فعال — مرورگر داده‌های بازی را خودکار پاک نمی‌کند"
                : "داده‌ها در همین مرورگر ذخیره می‌شوند؛ با پشتیبان‌گیری امن‌تر می‌شود";
        }
        if (persistBadge) {
            persistBadge.classList.toggle("ready", !!persisted);
            persistBadge.classList.toggle("off", !persisted);
        }
    }

    let persistRequested = false;
    function askPersistentStorage() {
        if (persistRequested) return;
        persistRequested = true;
        if (!navigator.storage || typeof navigator.storage.persist !== "function") {
            refreshPersistUI(false);
            return;
        }
        navigator.storage.persist()
            .then(() => navigator.storage.persisted())
            .then(refreshPersistUI)
            .catch(() => {});
    }

    if (navigator.storage && typeof navigator.storage.persisted === "function") {
        navigator.storage.persisted().then(refreshPersistUI).catch(() => {});
    }
    window.addEventListener("pointerdown", askPersistentStorage, { once: true, passive: true });
    window.addEventListener("keydown", askPersistentStorage, { once: true });

    initServiceWorker();

    /* آموزش اولین‌بار: فقط اگر کاربر قبلاً ندیده باشد و در صفحهٔ خانه باشد */
    let tutorialAutoOpened = false;
    function maybeOpenTutorial() {
        if (prefs.tutorialSeen || tutorialAutoOpened) return false;
        const homeReady = current === "home" &&
            modal.classList.contains("hidden") &&
            (!settingsModal || settingsModal.classList.contains("hidden")) &&
            (!resultOverlay || resultOverlay.classList.contains("hidden")) &&
            tutorialModal && tutorialModal.classList.contains("hidden");
        if (!homeReady) return false;
        tutorialAutoOpened = true;
        openTutorial(settingsBtn);
        return true;
    }
    if (!prefs.tutorialSeen) {
        setTimeout(maybeOpenTutorial, 650);
    }
})();
