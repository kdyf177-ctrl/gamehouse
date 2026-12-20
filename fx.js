/* ======================= جلوه‌های محیطی و ذرات ======================= */
(function () {
    "use strict";

    const reduceMotion = window.matchMedia &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const finePointer = window.matchMedia &&
        window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    /* ---------- بوم پس‌زمینه: غبار نورانی ---------- */
    const bg = document.getElementById("bgFx");
    const bctx = bg ? bg.getContext("2d") : null;

    let W = 0, H = 0, DPR = 1;
    let motes = [];
    let starts = [];
    let hidden = false;
    let ambientIdle = false;

    const PALETTE = [
        "124,108,255",
        "34,211,238",
        "244,114,182",
        "251,191,36",
        "167,139,250"
    ];

    const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };

    function sizeCanvas(canvas, ctx2d) {
        DPR = Math.min(window.devicePixelRatio || 1, 1.75);
        W = window.innerWidth;
        H = window.innerHeight;
        canvas.width = Math.round(W * DPR);
        canvas.height = Math.round(H * DPR);
        canvas.style.width = W + "px";
        canvas.style.height = H + "px";
        if (ctx2d) ctx2d.setTransform(DPR, 0, 0, DPR, 0, 0);
    }

    function buildMotes() {
        const count = Math.round(Math.min(66, Math.max(24, (W * H) / 26000)));
        motes = [];
        for (let i = 0; i < count; i++) {
            motes.push({
                x: Math.random() * W,
                y: Math.random() * H,
                r: 0.7 + Math.random() * 2.4,
                depth: 0.25 + Math.random() * 0.9,
                vx: (Math.random() - 0.5) * 0.055,
                vy: -0.05 - Math.random() * 0.12,
                amp: 14 + Math.random() * 42,
                speed: 0.25 + Math.random() * 0.7,
                phase: Math.random() * Math.PI * 2,
                alpha: 0.1 + Math.random() * 0.35,
                color: PALETTE[Math.floor(Math.random() * PALETTE.length)]
            });
        }
        starts = [];
        for (let i = 0; i < Math.round(count / 3); i++) {
            starts.push({
                x: Math.random() * W,
                y: Math.random() * H,
                a: 0.05 + Math.random() * 0.12,
                s: 0.5 + Math.random() * 1.1
            });
        }
    }

    function drawAmbient(t) {
        if (!bctx) return;
        bctx.clearRect(0, 0, W, H);

        /* ستاره‌های ریز ثابت */
        bctx.save();
        starts.forEach(s => {
            bctx.globalAlpha = s.a * (0.6 + 0.4 * Math.sin(t * 0.001 * s.s + s.x));
            bctx.fillStyle = "#dbe4ff";
            bctx.beginPath();
            bctx.arc(s.x, s.y, s.s, 0, Math.PI * 2);
            bctx.fill();
        });
        bctx.restore();

        const px = (pointer.x - 0.5);
        const py = (pointer.y - 0.5);

        for (let i = 0; i < motes.length; i++) {
            const m = motes[i];
            m.x += m.vx;
            m.y += m.vy;
            if (m.y < -20) { m.y = H + 20; m.x = Math.random() * W; }
            if (m.x < -20) m.x = W + 20;
            if (m.x > W + 20) m.x = -20;

            const drift = Math.sin(t * 0.0004 * m.speed + m.phase) * m.amp;
            const x = m.x + drift + px * 34 * m.depth;
            const y = m.y + Math.cos(t * 0.0003 * m.speed + m.phase) * m.amp * 0.4 + py * 20 * m.depth;

            const twinkle = 0.65 + 0.35 * Math.sin(t * 0.0013 * m.speed + m.phase);

            bctx.globalCompositeOperation = "lighter";
            bctx.beginPath();
            bctx.fillStyle = "rgba(" + m.color + "," + (m.alpha * 0.28 * twinkle).toFixed(3) + ")";
            bctx.arc(x, y, m.r * 3.4, 0, Math.PI * 2);
            bctx.fill();

            bctx.beginPath();
            bctx.fillStyle = "rgba(" + m.color + "," + (m.alpha * twinkle).toFixed(3) + ")";
            bctx.arc(x, y, m.r, 0, Math.PI * 2);
            bctx.fill();
            bctx.globalCompositeOperation = "source-over";
        }
    }

    /* ---------- بوم ذرات روی صفحه ---------- */
    let layer = null, lctx = null;
    let fxParts = [];
    let fxRaf = 0;
    let lastT = 0;

    function ensureLayer() {
        if (layer) return;
        layer = document.createElement("canvas");
        layer.className = "fx-layer";
        layer.setAttribute("aria-hidden", "true");
        document.body.appendChild(layer);
        lctx = layer.getContext("2d");
        sizeCanvas(layer, lctx);

        window.addEventListener("resize", () => {
            sizeCanvas(bg, bctx);
            sizeCanvas(layer, lctx);
            buildMotes();
        }, { passive: true });

        window.addEventListener("pointermove", e => {
            pointer.tx = e.clientX / Math.max(1, W);
            pointer.ty = e.clientY / Math.max(1, H);
        }, { passive: true });
    }

    function loop() {
        const now = performance.now();
        const dt = Math.min(2.5, (now - lastT) / 16.7);
        lastT = now;

        pointer.x += (pointer.tx - pointer.x) * 0.06;
        pointer.y += (pointer.ty - pointer.y) * 0.06;

        const onHome = !window.App || App.current === "home";

        if (!hidden) {
            if (onHome) {
                drawAmbient(now);
            } else if (!ambientIdle && bctx) {
                bctx.clearRect(0, 0, W, H);
            }
        }
        ambientIdle = !onHome;

        if (lctx) {
            lctx.clearRect(0, 0, W, H);
            lctx.globalCompositeOperation = "lighter";

            for (let i = fxParts.length - 1; i >= 0; i--) {
                const p = fxParts[i];
                p.life -= dt;
                if (p.life <= 0) {
                    fxParts.splice(i, 1);
                    continue;
                }

                p.vy += (p.gravity || 0.12) * dt;
                p.vx *= Math.pow(p.drag || 0.985, dt);
                p.vy *= Math.pow(p.drag || 0.985, dt);
                p.x += p.vx * dt;
                p.y += p.vy * dt;

                const k = Math.max(0, p.life / p.max);

                if (p.shape === "spark") {
                    lctx.beginPath();
                    lctx.fillStyle = "rgba(" + p.rgb + "," + (0.18 * k).toFixed(3) + ")";
                    lctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2);
                    lctx.fill();

                    lctx.beginPath();
                    lctx.fillStyle = "rgba(" + p.rgb + "," + (0.95 * k).toFixed(3) + ")";
                    lctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                    lctx.fill();
                } else {
                    lctx.save();
                    lctx.translate(p.x, p.y);
                    lctx.rotate(p.rot + p.vr * (1 - k));
                    lctx.fillStyle = "rgba(" + p.rgb + "," + Math.min(1, 1.4 * k).toFixed(3) + ")";
                    lctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
                    lctx.restore();
                }
            }

            lctx.globalCompositeOperation = "source-over";
        }

        raf = requestAnimationFrame(loop);
    }

    let raf = 0;

    function start() {
        if (raf) return;
        lastT = performance.now();
        raf = requestAnimationFrame(loop);
    }

    if (bg) {
        ensureLayer();
        sizeCanvas(bg, bctx);
        buildMotes();

        document.addEventListener("visibilitychange", () => {
            hidden = document.hidden;
            if (!hidden) { lastT = performance.now(); if (!reduceMotion) start(); }
            else if (raf) { cancelAnimationFrame(raf); raf = 0; }
        });

        if (reduceMotion) {
            drawAmbient(0);
        } else {
            start();
        }
    }

    /* ---------- API ---------- */
    const RGB = {
        violet: "139,124,255",
        cyan: "34,211,238",
        pink: "244,114,182",
        gold: "251,191,36",
        green: "52,211,153",
        red: "248,113,113",
        white: "255,255,255"
    };

    function asRgb(color) {
        if (!color) return RGB.gold;
        if (color.charAt(0) === "#") {
            const n = parseInt(color.slice(1), 16);
            return ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255);
        }
        return color;
    }

    function burst(x, y, opts) {
        sound("pop");
        if (reduceMotion) return;
        ensureLayer();
        opts = opts || {};

        const count = opts.count || 16;
        const colors = opts.colors || [RGB.gold, RGB.cyan, RGB.pink];
        const power = opts.power || 4.4;

        for (let i = 0; i < count; i++) {
            const a = Math.random() * Math.PI * 2;
            const sp = power * (0.35 + Math.random() * 0.9);
            fxParts.push({
                shape: "spark",
                x,
                y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp - (opts.lift || 0.6),
                r: 1.4 + Math.random() * 2.4,
                rgb: asRgb(colors[Math.floor(Math.random() * colors.length)]),
                life: 34 + Math.random() * 32,
                max: 66,
                gravity: opts.gravity == null ? 0.1 : opts.gravity,
                drag: 0.985
            });
        }

        if (fxParts.length > 360) fxParts.splice(0, fxParts.length - 360);
        start();
    }

    function burstEl(el, opts) {
        if (!el || !el.getBoundingClientRect) return;
        const r = el.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top + r.height / 2, opts);
    }

    function celebrate() {
        sound("win");
        vibrate([25, 40, 55]);
        if (reduceMotion) return;
        ensureLayer();

        const colors = [RGB.gold, RGB.cyan, RGB.pink, RGB.green, RGB.violet, RGB.white];
        for (let i = 0; i < 90; i++) {
            fxParts.push({
                shape: "confetti",
                x: W * (0.5 + (Math.random() - 0.5) * 0.9),
                y: H * 0.22 + Math.random() * 40,
                vx: (Math.random() - 0.5) * 6,
                vy: -3 - Math.random() * 6,
                w: 5 + Math.random() * 6,
                h: 3 + Math.random() * 4,
                rot: Math.random() * Math.PI,
                vr: (Math.random() - 0.5) * 0.4,
                rgb: asRgb(colors[Math.floor(Math.random() * colors.length)]),
                life: 90 + Math.random() * 60,
                max: 150,
                gravity: 0.16,
                drag: 0.99
            });
        }

        if (fxParts.length > 420) fxParts.splice(0, fxParts.length - 420);
        start();
    }

    /* ---------- درخشش نشانگر و تیلت کارت‌ها ---------- */
    function setupCursorGlow() {
        if (!finePointer || reduceMotion) return;

        const glow = document.createElement("div");
        glow.className = "cursor-glow";
        document.body.appendChild(glow);

        let tx = -500, ty = -500, cx = -500, cy = -500, active = false;

        window.addEventListener("pointermove", e => {
            tx = e.clientX;
            ty = e.clientY;
            if (!active) { active = true; glow.classList.add("on"); }
        }, { passive: true });

        document.addEventListener("pointerleave", () => {
            active = false;
            glow.classList.remove("on");
        });

        (function follow() {
            cx += (tx - cx) * 0.16;
            cy += (ty - cy) * 0.16;
            glow.style.transform = "translate3d(" + cx + "px," + cy + "px,0)";
            requestAnimationFrame(follow);
        })();
    }

    function setupCardTilt() {
        if (!finePointer || reduceMotion) return;

        const grid = document.querySelector(".game-grid");
        if (!grid) return;

        grid.querySelectorAll(".game-card").forEach(card => {
            card.addEventListener("pointermove", e => {
                const r = card.getBoundingClientRect();
                const nx = (e.clientX - r.left) / r.width;
                const ny = (e.clientY - r.top) / r.height;

                card.style.setProperty("--mx", (nx * 100).toFixed(1) + "%");
                card.style.setProperty("--my", (ny * 100).toFixed(1) + "%");
                card.style.setProperty("--rx", ((0.5 - ny) * 7).toFixed(2) + "deg");
                card.style.setProperty("--ry", ((nx - 0.5) * 9).toFixed(2) + "deg");
                card.style.setProperty("--ty", "-5px");
            }, { passive: true });

            card.addEventListener("pointerleave", () => {
                card.style.setProperty("--rx", "0deg");
                card.style.setProperty("--ry", "0deg");
                card.style.setProperty("--ty", "0px");
                card.style.setProperty("--mx", "50%");
                card.style.setProperty("--my", "50%");
            });
        });
    }

    window.addEventListener("load", () => {
        setupCursorGlow();
        setupCardTilt();
    });

    if (document.readyState === "complete") {
        setupCursorGlow();
        setupCardTilt();
    }

    /* ---------- صدا و لرزش سراسری (فاز ۳) ---------- */
    function readPref(name, fallback) {
        const live = window.AppPrefs;
        if (live && typeof live[name] === "boolean") return live[name];
        try {
            const saved = JSON.parse(localStorage.getItem("arena.prefs") || "{}");
            if (saved && typeof saved[name] === "boolean") return saved[name];
        } catch (err) { /* noop */ }
        return fallback;
    }

    function readVolume(name, fallback) {
        const live = window.AppPrefs;
        let value;
        if (live && typeof live[name] === "number" && Number.isFinite(live[name])) {
            value = live[name];
        } else {
            try {
                const saved = JSON.parse(localStorage.getItem("arena.prefs") || "{}");
                if (saved && typeof saved[name] === "number" && Number.isFinite(saved[name])) {
                    value = saved[name];
                }
            } catch (err) { /* noop */ }
        }
        return Math.max(0, Math.min(1, typeof value === "number" ? value : fallback));
    }

    let audioCtx = null;

    function getAudio() {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        if (!audioCtx) {
            try { audioCtx = new AC(); } catch (err) { return null; }
        }
        if (audioCtx.state === "suspended") {
            try { audioCtx.resume(); } catch (err) { /* noop */ }
        }
        return audioCtx;
    }

    function playTone(freq, delay, duration, type, volume, endFreq) {
        const master = readVolume("sfxVolume", 0.7);
        if (master <= 0) return;
        const ac = getAudio();
        if (!ac) return;
        try {
            const t0 = ac.currentTime + Math.max(0, delay || 0);
            const osc = ac.createOscillator();
            const gain = ac.createGain();
            const vol = Math.max(0.0002, (volume || 0.04) * master);
            osc.type = type || "sine";
            osc.frequency.setValueAtTime(freq, t0);
            if (endFreq) osc.frequency.exponentialRampToValueAtTime(endFreq, t0 + duration);
            gain.gain.setValueAtTime(0.0001, t0);
            gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
            gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
            osc.connect(gain);
            gain.connect(ac.destination);
            osc.start(t0);
            osc.stop(t0 + duration + 0.03);
        } catch (err) { /* noop */ }
    }

    /* ---------- موسیقی ملایم پس‌زمینه (پد آرام و بدون‌پایان) ---------- */
    let musicAllowed = false;
    let musicStarted = false;
    let musicGain = null;
    let musicTimer = 0;
    let musicChordAt = 0;
    let musicChordIdx = 0;

    const MUSIC_CHORDS = [
        [146.83, 185.00, 220.00],  /* D3 F#3 A3 */
        [123.47, 146.83, 185.00],  /* B2 D3 F#3 */
        [98.00, 123.47, 146.83],   /* G2 B2 D3 */
        [110.00, 138.59, 164.81]   /* A2 C#3 E3 */
    ];

    function ensureMusicGain(ac) {
        if (!musicGain) {
            musicGain = ac.createGain();
            musicGain.gain.value = 0;
            musicGain.connect(ac.destination);
        }
        return musicGain;
    }

    function scheduleMusicChord(ac, freqs, at, dur) {
        const target = ensureMusicGain(ac);
        freqs.forEach((freq, i) => {
            try {
                const osc = ac.createOscillator();
                const gain = ac.createGain();
                const peak = [0.07, 0.034, 0.022][i] || 0.02;
                osc.type = i === 0 ? "sine" : "triangle";
                osc.frequency.setValueAtTime(freq, at);
                osc.detune.setValueAtTime(i === 2 ? 4 : i === 1 ? -3 : 0, at);
                gain.gain.setValueAtTime(0.0001, at);
                gain.gain.exponentialRampToValueAtTime(peak, at + 2.6);
                gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
                osc.connect(gain);
                gain.connect(target);
                osc.start(at);
                osc.stop(at + dur + 0.25);
            } catch (err) { /* noop */ }
        });
    }

    function musicTick() {
        if (!musicStarted || document.hidden) return;
        const ac = getAudio();
        if (!ac) return;
        const now = ac.currentTime;
        if (musicChordAt < now + 0.2) musicChordAt = now + 0.8;
        while (musicChordAt < now + 5) {
            const chord = MUSIC_CHORDS[musicChordIdx % MUSIC_CHORDS.length];
            scheduleMusicChord(ac, chord, musicChordAt, 8.6);
            musicChordAt += 7.5;
            musicChordIdx++;
        }
    }

    function updateMusicGain() {
        const ac = audioCtx;
        if (!ac) return;
        const gain = ensureMusicGain(ac);
        const on = musicStarted && readPref("music", true);
        const target = readVolume("musicVolume", 0.3) * 0.9 * (on ? 1 : 0);
        try {
            gain.gain.cancelScheduledValues(ac.currentTime);
            gain.gain.setTargetAtTime(target, ac.currentTime, 0.35);
        } catch (err) {
            try { gain.gain.value = target; } catch (err2) { /* noop */ }
        }
    }

    function startMusic() {
        if (musicStarted) return;
        if (!readPref("music", true) || !musicAllowed || document.hidden) return;
        const ac = getAudio();
        if (!ac) return;
        musicStarted = true;
        musicChordAt = ac.currentTime + 0.6;
        updateMusicGain();
        musicTick();
        if (!musicTimer) musicTimer = setInterval(musicTick, 2400);
    }

    function stopMusic() {
        if (musicTimer) {
            clearInterval(musicTimer);
            musicTimer = 0;
        }
        musicStarted = false;
        updateMusicGain();
    }

    function syncMusic() {
        const want = readPref("music", true) && musicAllowed && !document.hidden;
        if (want) startMusic();
        else if (musicStarted) stopMusic();
        updateMusicGain();
    }

    function unlockAudio() {
        musicAllowed = true;
        getAudio();
        syncMusic();
    }

    window.addEventListener("pointerdown", unlockAudio, { capture: true, passive: true });
    window.addEventListener("keydown", unlockAudio, { capture: true });
    window.addEventListener("touchstart", unlockAudio, { capture: true, passive: true });

    document.addEventListener("visibilitychange", () => {
        if (document.hidden) {
            if (musicStarted) stopMusic();
        } else if (musicAllowed) {
            syncMusic();
        }
    });

    const SOUND_PATTERNS = {
        click: [[660, 0, 0.055, "triangle", 0.035, 880]],
        move: [[360, 0, 0.075, "sine", 0.03, 470]],
        pop: [[520, 0, 0.07, "sine", 0.032, 840]],
        win: [
            [523.25, 0, 0.16, "triangle", 0.045],
            [659.25, 0.11, 0.16, "triangle", 0.045],
            [783.99, 0.22, 0.18, "triangle", 0.045],
            [1046.5, 0.34, 0.34, "triangle", 0.05]
        ],
        lose: [
            [330, 0, 0.2, "sine", 0.04, 247],
            [220, 0.16, 0.3, "sine", 0.038, 165]
        ]
    };

    let lastPopAt = 0;

    function sound(name) {
        if (!readPref("sound", true)) return;
        const list = SOUND_PATTERNS[name] || SOUND_PATTERNS.click;
        if (name === "pop") {
            const now = performance.now();
            if (now - lastPopAt < 45) return;
            lastPopAt = now;
        }
        list.forEach(n => playTone(n[0], n[1], n[2], n[3], n[4], n[5]));
    }

    function vibrate(pattern) {
        if (!readPref("vibrate", true)) return;
        if (navigator.vibrate) {
            try { navigator.vibrate(pattern); } catch (err) { /* noop */ }
        }
    }

    document.addEventListener("pointerdown", e => {
        if (e.button && e.button !== 0) return;
        const target = e.target instanceof Element ? e.target : null;
        if (!target) return;
        if (target.closest("button, [role='button'], .filter-chip, .memory-card, .game-card")) {
            sound("click");
        } else if (target.closest(".screen:not(#home), .modal, .overlay")) {
            sound("move");
        }
        vibrate(6);
    }, true);

    document.addEventListener("click", e => {
        if (e.detail !== 0) return;
        const target = e.target instanceof Element ? e.target : null;
        if (target && target.closest("button, [role='button'], .filter-chip, .memory-card, .game-card")) {
            sound("click");
            vibrate(6);
        }
    }, true);

    window.FX = {
        burst,
        burstEl,
        celebrate,
        colors: RGB,
        sound,
        vibrate,
        setVolumes() { syncMusic(); },
        syncMusic,
        get musicPlaying() { return musicStarted; },
        get reduced() { return reduceMotion; }
    };
})();
