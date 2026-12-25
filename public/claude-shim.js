/*
 * Claude dışında çalıştırma katmanı.
 *
 * index.html, Claude'un içinde `claude.use("sample" | "tts" | "dictation")` ile
 * yapay zekâya, sese ve mikrofona erişiyordu. Bu dosya aynı arayüzü kendi
 * sunucumuza bağlar; böylece index.html'in tek satırı bile değişmeden çalışır.
 *
 *   sample    → POST /api/sample  (Anthropic API, sunucuda)
 *   tts       → POST /api/tts     (Azure ya da OpenAI sesi; ayarlı değilse tarayıcı sesi)
 *   dictation → tarayıcının konuşma tanıma özelliği (Chrome / Edge)
 */
(() => {
  "use strict";

  const cfgPromise = fetch("/api/config")
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => ({}));

  const err = (code, message) => Object.assign(new Error(message || code), { code });

  /* ---------------- sample: Claude'a soru sor ---------------- */
  function blobToBase64(blob) {
    return new Promise((resolve, reject) => {
      const fr = new FileReader();
      fr.onload = () => resolve(String(fr.result).split(",")[1]);
      fr.onerror = () => reject(fr.error);
      fr.readAsDataURL(blob);
    });
  }

  function makeSample(cfg) {
    async function sample(input, opts = {}) {
      const images = [];
      for (const b of opts.images || []) {
        images.push({ media_type: b.type || "image/jpeg", data: await blobToBase64(b) });
      }
      let res;
      try {
        res = await fetch("/api/sample", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input, images, modelTier: opts.modelTier || "default", purpose: opts.purpose || "solve", retry: !!opts.retry, topicId: opts.topicId }),
          signal: opts.signal,
        });
      } catch (e) {
        if (opts.signal && opts.signal.aborted) throw e;
        throw err("network", "Sunucuya ulaşılamadı.");
      }
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) { location.href = "/giris?next=/uygulama"; throw err("login_required", "Giriş yapman gerekiyor."); }
      if (!res.ok) throw err(data.code || "error", data.message || "Yapay zekâ isteği başarısız oldu.");
      if (data.access) window.dispatchEvent(new CustomEvent("aio-access", { detail: data.access }));
      if (typeof opts.onText === "function") opts.onText({ text: data.text, delta: data.text });
      return { text: data.text, truncated: !!data.truncated, historyId: data.historyId };
    }
    sample.limits = async () => ({ images: true, webSearch: false });
    sample.json = async (input, opts) => JSON.parse((await sample(input, opts)).text);
    return sample;
  }

  /* ---------------- Hesap değişti mi? ----------------
     Tarayıcı tek oturum çerezi tutar: başka sekmede farklı hesapla giriş yapılırsa bu sekme de o hesapla çalışır.
     Sekmeye dönülünce hesap değişmişse (ya da çıkış yapılmışsa) sayfa yenilenir; yanlış adla soru sorulmaz. */
  let accountId = null, watching = false;
  function watchAccount(id) {
    accountId = id || null;
    if (watching) return;
    watching = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const r = await fetch("/api/me", { cache: "no-store" });
        const me = r.ok ? await r.json() : null;
        if ((me && me.id || null) !== accountId) location.reload();
      } catch {}
    };
    document.addEventListener("visibilitychange", check);
    window.addEventListener("focus", check);
  }

  /* ---------------- Öğrenme kaydı: yoklama sonuçları ve araya girmeler ---------------- */
  // Tahta, ders sırasındaki olayları buradan bildirir (geçmiş ve zayıf konu analizi için). Hata olursa sessizce geçer.
  window.aioTrack = (ev) => {
    try {
      fetch("/api/history/event", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(ev), keepalive: true })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => { if (d && "lesson" in d) window.dispatchEvent(new CustomEvent("aio-access", { detail: { lesson: d.lesson } })); })
        .catch(() => {});
    } catch {}
  };

  /* ---------------- tts: öğretmenin sesi ---------------- */
  function makeTts() {
    let audio = null, rejectCurrent = null, rate = 1;
    const stateCbs = [];
    const emit = (state, reason) => stateCbs.forEach((cb) => { try { cb({ state, reason }); } catch {} });
    const cache = new Map();

    function fetchAudio(text, voice, r) {
      const key = `${voice}|${r}|${text}`;
      if (!cache.has(key)) {
        const p = fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voice, rate: r }),
        }).then(async (res) => {
          if (res.status === 429) throw err("rate_limited");
          if (!res.ok) throw err("tts_failed", await res.text());
          return URL.createObjectURL(await res.blob());
        });
        p.catch(() => cache.delete(key));
        cache.set(key, p);
        if (cache.size > 60) cache.delete(cache.keys().next().value);
      }
      return cache.get(key);
    }

    function stop() {
      if (audio) { audio.pause(); audio = null; }
      if (rejectCurrent) { const r = rejectCurrent; rejectCurrent = null; r(err("viewer_stopped")); }
      emit("idle", "viewer_stopped");
    }

    return {
      async speak(text, opts = {}) {
        stop();
        const r = opts.rate || rate;
        const url = await fetchAudio(String(text).slice(0, 2000), opts.voice || "rounded", r);
        return new Promise((resolve, reject) => {
          const a = new Audio(url);
          audio = a;
          rejectCurrent = reject;
          a.onended = () => { if (audio === a) { audio = null; rejectCurrent = null; emit("idle", "completed"); resolve(); } };
          a.onerror = () => { if (audio === a) { audio = null; rejectCurrent = null; emit("idle", "error"); reject(err("tts_failed")); } };
          a.play().then(() => emit("speaking")).catch(() => {
            if (audio === a) { audio = null; rejectCurrent = null; reject(err("autoplay_blocked")); }
          });
        });
      },
      stop,
      setRate(r) { rate = r; },
      pause() { if (audio) audio.pause(); emit("paused"); },
      resume() { if (audio) audio.play(); emit("speaking"); },
      onState(cb) { stateCbs.push(cb); },
    };
  }

  /* ---------------- dictation: mikrofondan yazıya ---------------- */
  function makeDictation() {
    const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Ctor) return null;
    let rec = null, endResolve = null;
    const cbs = { partial: [], final: [], state: [] };
    const emit = (k, v) => cbs[k].forEach((cb) => { try { cb(v); } catch {} });

    return {
      start() {
        return new Promise((resolve, reject) => {
          rec = new Ctor();
          rec.lang = "tr-TR";
          rec.interimResults = true;
          rec.continuous = false;
          let started = false;
          rec.onstart = () => { started = true; emit("state", { state: "listening" }); resolve(); };
          rec.onresult = (e) => {
            for (let i = e.resultIndex; i < e.results.length; i++) {
              const t = e.results[i][0].transcript;
              if (e.results[i].isFinal) emit("final", { text: t.trim() });
              else emit("partial", { text: t.trim() });
            }
          };
          rec.onerror = (e) => {
            if (!started) reject(err(e.error === "not-allowed" || e.error === "service-not-allowed" ? "not_granted" : "dismissed"));
          };
          rec.onend = () => {
            emit("state", { state: "idle", reason: "stopped" });
            rec = null;
            if (endResolve) { endResolve(); endResolve = null; }
          };
          try { rec.start(); } catch (e) { reject(err("dismissed")); }
        });
      },
      stop() {
        return new Promise((resolve) => {
          if (!rec) return resolve();
          endResolve = resolve;
          rec.stop();
        });
      },
      onPartial(cb) { cbs.partial.push(cb); },
      onFinal(cb) { cbs.final.push(cb); },
      onState(cb) { cbs.state.push(cb); },
    };
  }

  /* ---------------- claude.use ---------------- */
  const made = {};
  window.claude = {
    async use(name) {
      if (name in made) return made[name];
      const cfg = await cfgPromise;
      let v = null;
      if (name === "sample") v = cfg.ai ? makeSample(cfg) : null;
      else if (name === "tts") v = cfg.tts ? makeTts() : null;   // yoksa sayfa tarayıcı sesine geçer
      else if (name === "dictation") v = makeDictation();
      else if (name === "plan") v = {   // üyelik: paket, kalan hak (yalnızca bu sürümde var; Claude içinde null)
        async get() {
          const r = await fetch("/api/me", { cache: "no-store" });
          const me = r.ok ? await r.json() : null;
          watchAccount(me && me.id);
          return me;
        },
        onChange(cb) { window.addEventListener("aio-access", (e) => cb(e.detail)); },
      };
      made[name] = v;
      return v;
    },
  };
})();
