/* ==========================================================================
   i18n.js — موتور دو‌زبانهٔ بازیخانه (فارسی پیش‌فرض + انگلیسی)
   --------------------------------------------------------------------------
   روش کار (gettext-style):
   • متن فارسیِ موجود در HTML و JS «زبان مبدأ» و کلید ترجمه است.
   • دیکشنری انگلیسی در i18n-en.js ثبت می‌شود:
         I18N.register("en", { strings: { "فارسی": "English" }, patterns: [[/regex/, fn] ] });
   • در حالت انگلیسی، همهٔ متن‌های DOM و attributeهای مهم به‌صورت خودکار
     ترجمه می‌شوند و تغییرات بعدی (رندر دوبارهٔ بازی‌ها) با MutationObserver
     پوشش داده می‌شود. متن‌های canvas هم با wrap کردن fillText/measureText.
   • تغییر زبان با ذخیره در arena.prefs و reload انجام می‌شود تا همهٔ صفحه‌ها
     (خانه، پروفایل، بازی‌های در جریان و دو بازی تک‌فایلی) از نو رندر شوند.
   -------------------------------------------------------------------------- */
(function () {
    "use strict";

    const PREF_KEY = "arena.prefs";
    const FA_RE = /[\u0600-\u06FF]/;
    /* حروف فارسی/عربی (بدون ارقام و علائم) — برای تشخیص متن ترجمه‌نشده */
    const LETTER_RE = /[\u0621-\u063A\u0641-\u064A\u066E-\u06D3\u06FA-\u06FF]/;
    const DIGIT_MAP = {
        "\u06F0": "0", "\u06F1": "1", "\u06F2": "2", "\u06F3": "3", "\u06F4": "4",
        "\u06F5": "5", "\u06F6": "6", "\u06F7": "7", "\u06F8": "8", "\u06F9": "9",
        "\u0660": "0", "\u0661": "1", "\u0662": "2", "\u0663": "3", "\u0664": "4",
        "\u0665": "5", "\u0666": "6", "\u0667": "7", "\u0668": "8", "\u0669": "9",
        "\u066B": ".", "\u066C": ",",
        "\u066A": "%", "\u060C": ",", "\u061B": ";", "\u061F": "?", "\u06D4": "."
    };
    const TRIM_RE = /^(\s*)([\s\S]*?)(\s*)$/;
    const SKIP_TAGS = new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEXTAREA", "CODE", "PRE"]);
    const ATTRS = ["placeholder", "title", "aria-label", "alt", "value", "content"];
    const MAX_DEPTH = 6;

    const catalogs = Object.create(null);
    const missing = new Set();
    let observer = null;

    /* ---------- خواندن/نوشتن زبان از تنظیمات مشترک ---------- */
    function readPrefs() {
        try {
            const raw = JSON.parse(localStorage.getItem(PREF_KEY) || "null");
            return raw && typeof raw === "object" ? raw : {};
        } catch (err) {
            return {};
        }
    }

    function readSavedLang() {
        return readPrefs().lang === "en" ? "en" : "fa";
    }

    function saveLang(next) {
        try {
            const prefs = readPrefs();
            prefs.lang = next;
            localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
        } catch (err) { /* storage در دسترس نیست */ }
    }

    const lang = readSavedLang();

    /* ---------- ثبت دیکشنری ---------- */
    function register(code, catalog) {
        if (!code || !catalog) return;
        const strings = catalog.strings && typeof catalog.strings === "object" ? catalog.strings : {};
        const patterns = Array.isArray(catalog.patterns) ? catalog.patterns : [];
        catalogs[code] = { strings, patterns };
    }

    /* ---------- هستهٔ ترجمه ---------- */
    function collapse(text) {
        return String(text).replace(/\s+/g, " ").trim();
    }

    function lookup(core, depth) {
        const catalog = catalogs[lang];
        if (!catalog) return null;

        const direct = catalog.strings[core];
        if (direct !== undefined) {
            return typeof direct === "function" ? direct(core) : direct;
        }

        for (let i = 0; i < catalog.patterns.length; i++) {
            const rule = catalog.patterns[i];
            const pattern = rule[0];
            const replace = rule[1];
            const match = pattern.exec(core);
            if (!match) continue;
            return typeof replace === "function"
                ? replace(match, value => nested(value, depth + 1))
                : core.replace(pattern, replace);
        }
        return null;
    }

    /** تبدیل ارقام و علائم فارسی به لاتین (برای اعداد و درصدهای بدون معادل در دیکشنری) */
    function latinizeDigits(text) {
        return String(text).replace(/[\u0660-\u066F\u06F0-\u06F9\u060C\u061B\u061F\u06D4]/g, ch => DIGIT_MAP[ch] || ch);
    }

    function nested(value, depth) {
        if (depth > MAX_DEPTH) return String(value);
        const raw = String(value);
        if (!FA_RE.test(raw)) return raw;
        const core = collapse(raw);
        const out = lookup(core, depth);
        if (out !== null) return out;
        const latin = latinizeDigits(core);
        if (!LETTER_RE.test(latin)) return latin;
        missing.add(core);
        return raw;
    }

    /** ترجمهٔ یک رشته؛ در حالت فارسی یا برای متن بدون حروف فارسی، همان ورودی برمی‌گردد. */
    function t(raw) {
        if (lang !== "en" || raw === null || raw === undefined) return raw;
        const text = String(raw);
        if (!FA_RE.test(text)) return text;
        const parts = TRIM_RE.exec(text);
        if (!parts) return text;
        const out = nested(parts[2], 0);
        return out === parts[2] ? text : parts[1] + out + parts[3];
    }

    /* ---------- ترجمهٔ DOM ---------- */
    function isSkipped(el) {
        if (!el || el.nodeType !== 1) return false;
        if (SKIP_TAGS.has(el.tagName)) return true;
        if (el.hasAttribute("data-i18n-ignore")) return true;
        return el.getAttribute("translate") === "no";
    }

    function isInsideSkipped(node) {
        let cur = node;
        while (cur) {
            if (cur.nodeType === 1 && isSkipped(cur)) return true;
            cur = cur.parentNode;
        }
        return false;
    }

    function shouldTranslateAttr(el, name) {
        if (name === "value") {
            return el.tagName === "INPUT" && /^(button|submit|reset)$/i.test(el.type || "");
        }
        if (name === "content") return el.tagName === "META";
        return ATTRS.indexOf(name) !== -1;
    }

    function translateAttr(el, name) {
        if (!el || el.nodeType !== 1 || !shouldTranslateAttr(el, name)) return;
        const value = el.getAttribute(name);
        if (value === null || !FA_RE.test(value)) return;
        const next = t(value);
        if (next !== value) el.setAttribute(name, next);
    }

    function translateText(node) {
        if (!node || node.nodeType !== 3) return;
        const value = node.nodeValue;
        if (!value || !FA_RE.test(value)) return;
        const next = t(value);
        if (next !== value) node.nodeValue = next;
    }

    function applyRoot(root) {
        if (lang !== "en" || !root) return;
        if (root.nodeType === 3) {
            translateText(root);
            return;
        }
        if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
        if (root.nodeType === 1) {
            if (isSkipped(root)) return;
            for (const name of ATTRS) translateAttr(root, name);
        }

        const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
            acceptNode(node) {
                if (node.nodeType === 1 && isSkipped(node)) return NodeFilter.FILTER_REJECT;
                return NodeFilter.FILTER_ACCEPT;
            }
        });
        let node = walker.nextNode();
        while (node) {
            if (node.nodeType === 3) {
                translateText(node);
            } else {
                for (const name of ATTRS) translateAttr(node, name);
            }
            node = walker.nextNode();
        }
    }

    function startObserver() {
        if (observer || lang !== "en" || typeof MutationObserver === "undefined") return;
        observer = new MutationObserver(records => {
            for (const rec of records) {
                if (rec.type === "childList") {
                    if (isInsideSkipped(rec.target)) continue;
                    for (const node of rec.addedNodes) {
                        if (node.nodeType === 3) translateText(node);
                        else if (node.nodeType === 1) applyRoot(node);
                    }
                } else if (rec.type === "characterData") {
                    if (!isInsideSkipped(rec.target.parentNode)) translateText(rec.target);
                } else if (rec.type === "attributes") {
                    translateAttr(rec.target, rec.attributeName);
                }
            }
        });
        observer.observe(document.documentElement, {
            childList: true,
            subtree: true,
            characterData: true,
            attributes: true,
            attributeFilter: ATTRS
        });
    }

    /* ---------- متن‌های canvas ---------- */
    function patchCanvas() {
        if (typeof CanvasRenderingContext2D === "undefined") return;
        const proto = CanvasRenderingContext2D.prototype;
        ["fillText", "strokeText"].forEach(method => {
            const original = proto[method];
            if (typeof original !== "function" || original.__i18n) return;
            const wrapped = function (text, ...rest) {
                return original.call(this, t(String(text)), ...rest);
            };
            wrapped.__i18n = true;
            proto[method] = wrapped;
        });
        const originalMeasure = proto.measureText;
        if (typeof originalMeasure === "function" && !originalMeasure.__i18n) {
            const wrappedMeasure = function (text) {
                return originalMeasure.call(this, t(String(text)));
            };
            wrappedMeasure.__i18n = true;
            proto.measureText = wrappedMeasure;
        }
    }

    /* ---------- تغییر زبان ---------- */
    function setLang(next) {
        const code = next === "en" ? "en" : "fa";
        saveLang(code);
        if (code !== lang) location.reload();
    }

    /* ---------- راه‌اندازی ---------- */
    const root = document.documentElement;
    root.lang = lang;
    root.dir = lang === "en" ? "ltr" : "rtl";

    if (lang === "en") {
        patchCanvas();
        startObserver();
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", () => applyRoot(document.documentElement), { once: true });
        } else {
            applyRoot(document.documentElement);
        }
    }

    window.I18N = {
        register,
        t,
        apply: applyRoot,
        setLang,
        get lang() { return lang; },
        get dir() { return lang === "en" ? "ltr" : "rtl"; },
        get isEn() { return lang === "en"; },
        get missing() { return Array.from(missing); },
        clearMissing() { missing.clear(); },
        /** انتخاب رشته بر اساس زبان فعلی (برای متن‌های پویا در کد) */
        pick(fa, en) { return lang === "en" ? en : fa; }
    };
})();
