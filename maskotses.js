/* ============================================================
   MASKOT KONUŞMA SESİ (kullanıcı kararı 2026-12-11: "ölçülü hafif" tarzı)
   Öğretici, ipucu ve okey ilanı balonlarında maskot konuşur. Gerçek kelime
   söylenmez: metnin heceleri ve ünlüleri ritmi ve rengi verir, ses formant
   sentezidir (gırtlak titreşimi → ünlü süzgeçleri), tarayıcıda anında üretilir.
   Tarz: maskot sesi önde (boğuk, orta perde), altında aynı sözü söyleyen kalın
   gövde, arkada kısık "başka söz" katmanları, yumuşak hız düzensizliği, az yankı.
   Tarayıcıda window.MaskotSes, Node'da require (tools/ses/maskot_konusma.js
   örnek üretir; Unity karşılığı aynı algoritma).
   ============================================================ */
(function (root) {
let SR = 44100;
/* tekrarlanabilir rastgele */
function rng(seed) { let x = seed >>> 0; return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }

/* Türkçe ünlülerin formantları (Hz) — F1, F2, F3 */
const VOWEL = {
  a: [800, 1250, 2600], e: [520, 1850, 2550], ı: [420, 1450, 2450], i: [320, 2250, 2950],
  o: [520, 880, 2500], ö: [460, 1550, 2400], u: [340, 820, 2350], ü: [320, 1650, 2300],
};
const VOWELS = 'aeıioöuü';

/* metni hecelere böl: her hece bir ünlü + önündeki ünsüz(ler) */
function syllables(text) {
  const out = [];
  for (const word of text.toLocaleLowerCase('tr').split(/\s+/).filter(Boolean)) {
    const end = /[.!?]$/.test(word) ? 'son' : /[,;:]$/.test(word) ? 'virgul' : null;
    const w = word.replace(/[^a-zçğıöşü]/g, '');
    let cons = '';
    const syl = [];
    for (const ch of w) {
      if (VOWELS.includes(ch)) { syl.push({ c: cons, v: ch }); cons = ''; }
      else cons += ch;
    }
    if (cons && syl.length) syl[syl.length - 1].tail = cons;
    syl.forEach((s, i) => out.push({ ...s, wordEnd: i === syl.length - 1, end: i === syl.length - 1 ? end : null }));
  }
  return out;
}

/* ikinci dereceden bant geçiren süzgeç (RBJ) */
function bandpass(f, q) {
  const w = 2 * Math.PI * f / SR, a = Math.sin(w) / (2 * q), c = Math.cos(w);
  const b0 = a, b2 = -a, a0 = 1 + a, a1 = -2 * c, a2 = 1 - a;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => { const y = (b0 * x + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
function onePole(f, high) {
  const k = Math.exp(-2 * Math.PI * f / SR); let y = 0, xp = 0;
  return high ? (x) => { y = k * (y + x - xp); xp = x; return y; } : (x) => { y = (1 - k) * x + k * y; return y; };
}

/* Schroeder yankısı: 4 tarak + 2 tüm geçiren */
function reverb(buf, mix, size) {
  const combs = [1557, 1617, 1491, 1422].map((d) => ({ d: Math.round(d * size), b: new Float32Array(Math.round(d * size)), i: 0 }));
  const alls = [225, 556].map((d) => ({ d, b: new Float32Array(d), i: 0 }));
  const out = new Float32Array(buf.length);
  for (let n = 0; n < buf.length; n++) {
    let s = 0;
    for (const c of combs) { const y = c.b[c.i]; c.b[c.i] = buf[n] + y * 0.78; c.i = (c.i + 1) % c.d; s += y; }
    s /= combs.length;
    for (const a of alls) { const y = a.b[a.i]; const v = -s + y; a.b[a.i] = s + y * 0.5; a.i = (a.i + 1) % a.d; s = v; }
    out[n] = buf[n] * (1 - mix) + s * mix;
  }
  return out;
}

/* bir hece: ünsüz gürültüsü + perdeli ünlü (formant süzgeçli testere) */
function renderSyllable(syl, o, r) {
  /* düzensiz hız (tempoVar): bazı heceler uzar ve perdesi kayar, bazıları aceleyle geçer */
  let tempo = 0.8 + r() * 0.4, glide = 1;
  if (o.tempoVar) {
    const q = r(), k = o.tempoVar === true ? 1 : o.tempoVar;   // k: 0-1 doz
    if (q < 0.17 * k) { tempo = 1 + (0.8 + r() * 0.9) * k; glide = 1 + (r() < 0.5 ? -0.28 : 0.3) * k; }
    else if (q < 0.45 * k) tempo = 1 - (0.5 - r() * 0.15) * k;
  }
  const wob = o.wobble ? 1 + (r() - 0.5) * 0.3 * (o.wobble === true ? 1 : o.wobble) : 1;   // hece hece değişen ses rengi
  const fm = VOWEL[syl.v].map((f) => f * o.formant * wob);
  const durV = o.vowelMs * tempo / 1000;
  const durC = syl.c ? o.consMs / 1000 : 0;
  const n = Math.round((durC + durV) * SR);
  const buf = new Float32Array(n);
  const filt = fm.map((f, i) => bandpass(f, [5, 9, 12][i]));
  const gains = [1, 0.7, 0.35];
  const noiseF = bandpass(/[sşzcç]/.test(syl.c) ? 5200 : /[fvh]/.test(syl.c) ? 2500 : 1600, 1.2);
  /* perde: hece başında hafif yükselip düşer; cümle sonunda iner, soru sonunda çıkar */
  const f0a = o.f0 * Math.pow(2, (r() - 0.5) * o.spread / 12);
  const f0b = f0a * glide * (syl.end === 'son' ? 0.82 : syl.end === 'virgul' ? 0.95 : 1 - r() * 0.04);
  let ph = 0;
  for (let k = 0; k < n; k++) {
    const t = k / SR;
    let s = 0;
    if (t < durC) {
      const e = Math.sin(Math.PI * t / durC);
      s = noiseF(r() * 2 - 1) * e * o.consAmp * (/[pbtdkg]/.test(syl.c) ? (t < 0.012 ? 1.6 : 0.3) : 1);
    } else {
      const tv = t - durC, u = tv / durV;
      const f0 = f0a + (f0b - f0a) * u + Math.sin(2 * Math.PI * 5.5 * tv) * f0a * o.vibrato;
      ph += f0 / SR; if (ph >= 1) ph -= 1;
      const src = (2 * ph - 1) + (r() * 2 - 1) * o.breath;   // gırtlak (testere) + nefes
      let v = 0;
      for (let i = 0; i < 3; i++) v += filt[i](src) * gains[i];
      const att = Math.min(1, tv / 0.008), rel = Math.min(1, (durV - tv) / o.releaseS);
      s = v * att * Math.max(0, rel);
    }
    buf[k] = s;
  }
  return buf;
}

/* bir katmanı (tek ses) üret */
function renderVoice(text, o, seed, marks) {
  const r = rng(seed);
  const parts = [];
  let at0 = 0, word = 0;
  for (const syl of syllables(text)) {
    if (marks) marks.push({ at: at0, word });
    const sb = renderSyllable(syl, o, r);
    parts.push(sb); at0 += sb.length;
    if (syl.wordEnd) word++;
    const gap = syl.end === 'son' ? o.sentenceGapMs : syl.end === 'virgul' ? o.commaGapMs : syl.wordEnd ? o.wordGapMs : o.sylGapMs;
    const gb = new Float32Array(Math.round(gap / 1000 * SR));
    parts.push(gb); at0 += gb.length;
  }
  const len = parts.reduce((a, p) => a + p.length, 0);
  const out = new Float32Array(len);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

function mixLayers(layers) {
  const len = Math.max(...layers.map((l) => l.buf.length));
  const out = new Float32Array(len);
  for (const l of layers) for (let i = 0; i < l.buf.length; i++) out[i] += l.buf[i] * l.gain;
  return out;
}

function normalize(buf, peak = 0.89) {
  let m = 0; for (const x of buf) m = Math.max(m, Math.abs(x));
  const k = m ? peak / m : 1;
  for (let i = 0; i < buf.length; i++) buf[i] *= k;
  return buf;
}

const BASE = { formant: 1, vibrato: 0.01, breath: 0.08, spread: 2, consMs: 35, consAmp: 0.35, vowelMs: 110, releaseS: 0.03,
  sylGapMs: 10, wordGapMs: 55, commaGapMs: 160, sentenceGapMs: 320 };

function altText(text, r) {
  /* her kelimenin heceleri karışır, ünlülerin bir kısmı değişir: uzunluk benzer, söylenen başka */
  const V = 'aeıioöuü';
  return text.split(/\s+/).map((w) => {
    const tail = (w.match(/[.,!?;:]+$/) || [''])[0];
    const body = w.slice(0, w.length - tail.length);
    const sy = body.match(/[^aeıioöuüAEIİOÖUÜ]*[aeıioöuüAEIİOÖUÜ]+[^aeıioöuüAEIİOÖUÜ]*?(?=[^aeıioöuüAEIİOÖUÜ]?[aeıioöuüAEIİOÖUÜ]|$)/g) || [body];
    for (let i = sy.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [sy[i], sy[j]] = [sy[j], sy[i]]; }
    return sy.join('').replace(/[aeıioöuü]/g, (c) => (r() < 0.4 ? V[Math.floor(r() * V.length)] : c)) + tail;
  }).join(' ');
}
function olculu(text, seed, d) {
  const r = rng(seed * 13 + 1);
  const lag = (ms, buf) => { const pad = new Float32Array(Math.round(ms / 1000 * SR)); const out = new Float32Array(pad.length + buf.length); out.set(buf, pad.length); return out; };
  const o = { ...BASE, f0: 150, formant: 1.02, spread: 5, vowelMs: 95, consMs: 28, consAmp: 0.28, wordGapMs: 60, tempoVar: d };
  let buf = mixLayers([
    { buf: renderVoice(text, o, seed), gain: 1 },
    { buf: lag(34, renderVoice(text, { ...o, f0: o.f0 / 2, formant: 0.78, spread: 2 }, seed)), gain: 0.45 },   // kalın gövde (aynı söz)
    { buf: lag(55, renderVoice(altText(text, r), { ...o, f0: o.f0 * 0.75, formant: 0.88, wobble: d }, seed + 11)), gain: 0.22 * d },   // başka söz, kısık
    { buf: lag(20, renderVoice(altText(text, r), { ...o, breath: 1.4, formant: 1.12, wobble: d }, seed + 13)), gain: 0.22 * d },      // fısıltı, başka söz
  ]);
  const hp = onePole(110, true), lp = onePole(1600, false), lp2 = onePole(2000, false);
  const body = bandpass(380, 1.1);
  const len = buf.length;
  for (let i = 0; i < len; i++) {
    let x = buf[i] + body(buf[i]) * 1.4;
    x = Math.tanh(lp2(lp(hp(x))) * 1.7);
    const fade = Math.min(1, i / (0.3 * SR), (len - i) / (0.5 * SR));
    x += Math.sin(2 * Math.PI * 55 * i / SR) * 0.05 * fade;
    buf[i] = x;
  }
  return reverb(buf, 0.2, 0.9);
}

/* uzun metin yorucu olmasın: en çok maxSyl hece (kelime sınırında kesilir, sonu cümle sonu tonlamasıyla) */
function limitText(text, maxSyl) {
  const words = String(text || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/gi, ' ').split(/\s+/).filter(Boolean);
  const out = [];
  let n = 0;
  for (const w of words) {
    const k = (w.toLocaleLowerCase('tr').match(/[aeıioöuü]/g) || []).length;
    if (!k) continue;
    if (n && n + k > maxSyl) break;
    out.push(w); n += k;
  }
  if (out.length && !/[.!?]$/.test(out[out.length - 1])) out[out.length - 1] = out[out.length - 1].replace(/[,;:]+$/, '') + '.';
  return out.join(' ');
}
/* metnin sesi: Float32Array (tepe 0.89). opts: seed, dose (0.45 = ölçülü hafif), sr, maxSyl */
function render(text, opts = {}) {
  SR = opts.sr || 44100;
  const t = limitText(text, opts.maxSyl || 15);
  if (!t) return new Float32Array(0);
  let seed = opts.seed;
  if (seed == null) { seed = 7; for (const ch of t) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0; }
  return normalize(olculu(t, seed, opts.dose == null ? 0.45 : opts.dose));
}
const api = { render, limitText, setSR: (v) => { SR = v; }, get SR() { return SR; },
  _: { rng, syllables, bandpass, onePole, reverb, renderSyllable, renderVoice, mixLayers, normalize, altText, olculu, BASE, VOWEL } };
if (typeof module !== 'undefined' && module.exports) module.exports = api;
else root.MaskotSes = api;
})(typeof window !== 'undefined' ? window : globalThis);
