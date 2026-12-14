/* MELOGLOSIA - funcionamiento: formas, escucha del sonido, color y dibujo */
const NOTES = ["do","re","mi","fa","sol","la","si"], REG = ["low","mid","high"], REG_ES = {low:"grave",mid:"medio",high:"agudo"};
/* semitono (0 = do) -> [nota, alteracion] */
const AS_SHARP = [[0,0],[0,1],[1,0],[1,1],[2,0],[3,0],[3,1],[4,0],[4,1],[5,0],[5,1],[6,0]];
const AS_FLAT  = [[0,0],[1,-1],[1,0],[2,-1],[2,0],[3,0],[4,-1],[4,0],[5,-1],[5,0],[6,-1],[6,0]];
const WORLD_H = 2300, GAP = 70;
/* rango en Hz, modo y ajustes de cada instrumento */
const PROFILES = {
  general:  {name:"Cualquiera",          fmin:60,  fmax:2100, mode:"one",  sens:70, clear:0.15, hold:3, sub:0.45, k:1},
  voz:      {name:"Voz",                 fmin:80,  fmax:1100, mode:"one",  sens:70, clear:0.2,  hold:4, sub:0.45, k:1},
  piano:    {name:"Piano / teclado",     fmin:55,  fmax:2100, mode:"many", sens:75, clear:0.15, hold:3, quick:true, sub:0.45, k:1},
  guitarra: {name:"Guitarra",            fmin:75,  fmax:1350, mode:"many", sens:75, clear:0.15, hold:3, quick:true, sub:0.45, k:1},
  arpa:     {name:"Arpa",                fmin:40,  fmax:2100, mode:"many", sens:75, clear:0.15, hold:3, quick:true, sub:0.45, k:1},
  bajo:     {name:"Bajo / contrabajo",   fmin:38,  fmax:400,  mode:"one",  sens:70, clear:0.15, hold:3, sub:0.3, k:0.7},
  flauta:   {name:"Flauta",              fmin:240, fmax:2200, mode:"one",  sens:75, clear:0.15, hold:3, sub:0.8, k:0.6},
  violin:   {name:"Violín",              fmin:185, fmax:2200, mode:"one",  sens:75, clear:0.18, hold:4, sub:0.6, k:0.8},
  viento:   {name:"Saxo / trompeta / clarinete", fmin:110, fmax:1500, mode:"one", sens:70, clear:0.15, hold:3, sub:0.5, k:0.8}
};
let prof = PROFILES.general;
const $ = i => document.getElementById(i);

/* duracion sin fin: todo lo que esta a la derecha del corte se desplaza L */
let sceneVersion = 0, drawnVersion = -1, drawnKey = "";   /* para no repintar el lienzo cuando nada cambia */
/* ---------- las formas son las de Figma ----------
   Cada nota (do...si, grave, medio o agudo) tiene en Figma diez variantes. Manda la alteracion (bemol o
   sostenido), luego la duracion (alargado), el ritmo (estrecho o ancho) y el volumen. */
const FIGMA_REG = {low: "grave", mid: "medio", high: "agudo"};
const rowOf = name => { const [n, r] = name.split("."); return n.toUpperCase() + "_" + FIGMA_REG[r]; };
function variantOf(o) {
  const alt = o.altTarget, loud = Math.max(o.loud, o.level);
  if (alt > 0) return "sostenido";
  if (alt < 0) return "bemol";
  if (o.L > 220) return "alargado";
  if (o.wdth < 88) return "estrecho";
  if (o.wdth > 112) return "ancho";
  return loud >= 0.85 ? "expandido" : loud >= 0.7 ? "grueso" : loud <= 0.12 ? "contraído" : loud <= 0.25 ? "fino" : "original";
}
/* trazado SVG de Figma -> poligonos (se calcula una vez por forma) */
const polyCache = {};
function figmaPolys(key) {
  if (polyCache[key]) return polyCache[key];
  const t = FIGMA_FORMS[key][2].match(/[MLCQZmlcqz]|-?\d+(\.\d+)?/g), loops = [];
  let i = 0, x = 0, y = 0, loop = null;
  while (i < t.length) {
    const c = t[i++], C = c.toUpperCase();
    if (C === "Z") { if (loop) { [x, y] = loop[0]; } continue; }
    const rel = c !== C, p = [];
    for (let k = 0; k < (C === "C" ? 6 : C === "Q" ? 4 : 2); k++) p.push(+t[i++] + (rel ? (k % 2 ? y : x) : 0));
    if (C === "M") { loop = [[p[0], p[1]]]; loops.push(loop); }
    else if (C === "L") loop.push([p[0], p[1]]);
    else for (let s = 1; s <= 12; s++) {
      const u = s / 12, v = 1 - u;
      loop.push(C === "C"
        ? [v * v * v * x + 3 * v * v * u * p[0] + 3 * v * u * u * p[2] + u * u * u * p[4], v * v * v * y + 3 * v * v * u * p[1] + 3 * v * u * u * p[3] + u * u * u * p[5]]
        : [v * v * x + 2 * v * u * p[0] + u * u * p[2], v * v * y + 2 * v * u * p[1] + u * u * p[3]]);
    }
    x = p[p.length - 2]; y = p[p.length - 1];
  }
  return polyCache[key] = loops;
}
function build(note) {
  const variant = variantOf(note), key = rowOf(note.name) + "_" + variant;
  const sustained = variant === "alargado";
  const sig = key + "|" + (sustained ? Math.round(note.L) : 0);
  if (note.sig === sig) return;                  /* la misma forma que ya tiene */
  note.sig = sig;
  let polys = figmaPolys(key);
  if (sustained) {                               /* la forma alargada de Figma, tan larga como dure la nota */
    const k = (FIGMA_FORMS[rowOf(note.name) + "_original"][0] + note.L) / FIGMA_FORMS[key][0];
    polys = polys.map(loop => loop.map(([x, y]) => [x * k, y]));
  }
  sceneVersion++;
  let x0 = 1e9, x1 = -1e9;
  for (const pl of polys) for (const p of pl) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  const path = new Path2D();
  for (const pl of polys) {
    pl.forEach(([x, y], i) => i ? path.lineTo(x - x0, y) : path.moveTo(x - x0, y));
    path.closePath();
  }
  /* alto de la tinta en cada lado del glifo: ahi se apoyan las uniones */
  const side = (lo, hi) => {
    let a = 1e9, b = -1e9;
    for (const pl of polys) for (const [x, y] of pl) { const px = x - x0; if (px >= lo && px <= hi) { a = Math.min(a, y); b = Math.max(b, y); } }
    return [a, b];
  };
  const edge = (x1 - x0) * 0.22;
  [note.top, note.bot] = side(-1e9, 1e9);
  note.inSide = side(0, edge);
  note.outSide = side(x1 - x0 - edge, 1e9);
  note.path = path;
  note.rule = FIGMA_FORMS[key][3] ? "evenodd" : "nonzero";      /* las formas tienen agujeros */
  note.grad = FIGMA_FORMS[key][4];
  note.width = x1 - x0;
}

/* ---------- escena ---------- */
let notes = [], current = null, cursor = 120, camera = 0, camGoal = 0, lastOnset = 0, tempoWidth = 100, lastEnd = 0;
let mode = "one", column = null;
const voices = new Map();      /* varias notas a la vez: midi -> estado */
const POLY_SCALE = 0.47;
const sounding = () => mode === "one" ? (current ? [current] : []) : [...voices.values()].map(v => v.note).filter(Boolean);
const right = o => o.x + o.width * o.s;
const freqOf = midi => 440 * Math.pow(2, (midi - 69) / 12);

/* altura en pantalla como en un pentagrama: cada nota (do, re, mi...) sube un escalon, del do grave abajo
   al si agudo arriba; el sostenido o bemol va en la linea de su nota. La ventana son tres octavas. */
const midiOf = hz => 69 + 12 * Math.log2(hz / 440);
const STEP = 65, LOW_LINE = 1750;                      /* alto de cada escalon y sitio del do mas grave */
function heightOf(n, octave) {                           /* devuelve el CENTRO de la forma */
  const first = prof === PROFILES.bajo ? 1 : prof === PROFILES.flauta ? 4 : 3;
  return LOW_LINE - clamp((octave - first) * 7 + n, -2, 22) * STEP;
}
function makeNote(midi, level, now) {
  const semi = ((midi % 12) + 12) % 12, octave = Math.floor(midi / 12) - 1;
  const [n, alt] = ($("spell").value === "sharp" ? AS_SHARP : AS_FLAT)[semi];
  /* registro segun la octava que suena: hasta la 3 grave, la 4 (la del do central) media, de la 5 en adelante aguda */
  const r = clamp(octave - 3, 0, 2);
  /* ritmo: notas seguidas -> glifo estrecho; espaciadas -> ancho */
  if (lastOnset && now - lastOnset > 90) tempoWidth = 75 + 50 * clamp((now - lastOnset - 180) / 1100, 0, 1);
  lastOnset = now;
  const o = {name: NOTES[n] + "." + REG[r], midi, label: NOTES[n][0].toUpperCase() + NOTES[n].slice(1) + (alt > 0 ? "#" : alt < 0 ? "b" : "") + " " + REG_ES[REG[r]],
             x: cursor, line: heightOf(n, octave), y: heightOf(n, octave) - 263 * 0.68, s: 0.68, t0: now, L: 0, level, kind: null, seed: n + r, ax: 0.35 + 0.3 * ((n * 7 + r * 3) % 10) / 10, ay: 0.6 - 0.2 * ((n * 3 + r * 5) % 10) / 10,   /* misma mancha que en FontLab y Figma */ loud: level, prev: null, hz: freqOf(midi),
             wdth: tempoWidth, wght: 100 + 800 * level, expn: 1000 * level, alt, altTarget: alt};     /* la alteracion se aplica desde el principio */
  return o;
}
function silenceGap(now) { return lastEnd ? clamp((now - lastEnd) / 1000 * 220, 0, 500) : 0; }
/* la nota con la que se une: la anterior; si habia varias a la vez, la de altura mas parecida */
function before(o) {
  const left = notes.filter(v => v.x < o.x - 1).slice(-8);
  if (!left.length) return null;
  const column = Math.max(...left.map(v => v.x));
  return left.filter(v => v.x > column - 1).reduce((a, b) => Math.abs(b.midi - o.midi) < Math.abs(a.midi - o.midi) ? b : a);
}
function push(o) {
  build(o);
  o.y = o.line + (o.shift || 0) - (o.top + o.bot) / 2 * o.s;   /* el centro de la forma, justo en su escalon */
  o.prev = before(o);
  mood.notes.push(o);
  judge(o.t0);
  o.kind = colorKind();                        /* el color se decide al nacer la nota y ya no cambia */
  notes.push(o);
  if (notes.length > 5000) notes.shift();        /* se guardan enteras las melodias largas */
  $("hint").style.display = "none";
}
function finish(o, now) {
  o.end = now;
  o.alt = o.altTarget;
  build(o);
  cursor = Math.max(cursor, right(o) + GAP);
  lastEnd = now;
}
function refresh(o, level, now, dt) {
  o.level += (level - o.level) * (1 - Math.exp(-dt / 0.09));
  o.loud = Math.max(o.loud, o.level);
  o.wght = 100 + 800 * o.level;
  o.expn = 1000 * o.level;
  o.alt += (o.altTarget - o.alt) * (1 - Math.exp(-dt / 0.12));
  o.L = Math.max(0, (now - o.t0 - 220) / 1000 * +$("speed").value / o.s);
  build(o);
}
function readout(list, now) {
  if (!list.length) return;
  const o = list[list.length - 1];
  $("rNote").textContent = list.map(v => v.label + " · " + Math.round(v.hz) + " Hz").join("  +  ");
  $("rWght").textContent = Math.round(o.wght);
  $("rExpn").textContent = Math.round(o.expn);
  $("rWdth").textContent = Math.round(o.wdth);
  $("rAlt").textContent = o.altTarget > 0 ? "Sostenido" : o.altTarget < 0 ? "Bemol" : "Natural";
  $("rDur").textContent = ((now - o.t0) / 1000).toFixed(1) + "s";
}

/* ---------- caracter de la melodia -> color ---------- */
/* perfiles de tonalidad de Krumhansl: cuanto "pesa" cada semitono en mayor y en menor */
const MAJOR = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const MINOR = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const TONICS = ["do","do♯","re","mi♭","mi","fa","fa♯","sol","la♭","la","si♭","si"];
const mood = {notes: [], first: null, kind: null, key: "", rgb: null, tension: 0, valence: 0};
function resetMood() { Object.assign(mood, {notes: [], first: null, kind: null, key: "", rgb: null, tension: 0, valence: 0}); $("rMood").textContent = "–"; }
function correlate(w, profile, tonic) {
  let mw = 0, mp = 0;
  for (let i = 0; i < 12; i++) { mw += w[i] / 12; mp += profile[i] / 12; }
  let top = 0, a = 0, b = 0;
  for (let i = 0; i < 12; i++) {
    const x = w[(i + tonic) % 12] - mw, y = profile[i] - mp;
    top += x * y; a += x * x; b += y * y;
  }
  return a ? top / Math.sqrt(a * b) : 0;
}
/* Tension: combinaciones asperas en la linea de la melodia (con las ultimas 4 notas). Las escalas mayor y menor
   no contienen ninguna: tritono, septima mayor o novena menor de un salto, dos semitonos seguidos (cromatismo),
   ir y venir de semitono (mi fa mi fa) y acorde disminuido (si re fa). */
function tensionIn(list) {
  const p = list.map(o => o.midi), n = p.length - 1;
  const near = i => list[i].t0 - list[i - 1].t0 < 2500;      /* tras una pausa empieza otra frase */
  for (let i = Math.max(1, n - 3); i <= n; i++) {
    if (!near(i)) continue;
    const d = p[i] - p[i - 1], a = Math.abs(d);
    if (a === 6 || a === 11 || a === 13) return true;
    if (i < 2 || !near(i - 1)) continue;
    if ((a === 1 || a === 3) && p[i - 1] - p[i - 2] === d) return true;
    if (a === 1 && i >= 3 && p[i] === p[i - 2] && p[i - 1] === p[i - 3]) return true;
  }
  return false;
}
function judge(now) {
  mood.notes = mood.notes.filter(o => !o.end || now - o.end < 7000).slice(-24);
  const list = mood.notes, w = new Array(12).fill(0);
  for (const o of list) {
    const dur = ((o.end || now) - o.t0) / 1000, age = o.end ? (now - o.end) / 1000 : 0;
    w[((o.midi % 12) + 12) % 12] += (0.25 + Math.min(dur, 1.5)) * Math.exp(-age / 5);
  }
  if (mood.first === null && list.length) mood.first = ((list[0].midi % 12) + 12) % 12;
  if (tensionIn(list)) { mood.kind = "tensa"; mood.key = "disonancia"; return; }
  if (mood.kind === "tensa") mood.kind = null;
  if (w.filter(v => v > 0).length < 3) return;      /* con una o dos notas no se puede saber */
  let major = {r: -2}, minor = {r: -2};
  for (let k = 0; k < 12; k++) {
    const M = correlate(w, MAJOR, k), m = correlate(w, MINOR, k);
    /* do mayor y la menor usan las mismas notas: decide tambien la nota con la que empieza la melodia */
    const home = k === mood.first ? 0.2 : 0;
    if (M + home > major.r) major = {r: M + home, k};
    if (m + home > minor.r) minor = {r: m + home, k};
  }
  /* atonal (color neutro): ninguna escala mayor o menor explica las notas.
     Se mide que parte queda fuera de la escala que mejor encaja. */
  const sum = w.reduce((a, v) => a + v, 0);
  let out = sum;
  for (let k = 0; k < 12; k++)
    for (const scale of [[0,2,4,5,7,9,11], [0,2,3,5,7,8,10,11]])
      out = Math.min(out, w.reduce((a, v, i) => scale.includes((i - k + 12) % 12) ? a : a + v, 0));
  mood.tension = out / sum;
  const tense = mood.tension > (mood.kind === "neutra" ? 0.12 : 0.17) && w.filter(v => v > 0).length >= 5;
  /* alegre = escala mayor, triste = escala menor (la velocidad no cuenta) */
  mood.valence = major.r - minor.r;                          /* positivo: mayor; negativo: menor */
  /* un pequeno margen evita que el color parpadee cuando hay duda */
  const isMajor = mood.valence > (mood.kind === "alegre" ? -0.15 : mood.kind === "triste" ? 0.15 : 0);
  mood.kind = tense ? "neutra" : isMajor ? "alegre" : "triste";
  mood.key = tense ? "atonal" : TONICS[isMajor ? major.k : minor.k] + (isMajor ? " mayor" : " menor");
}
/* colores de cada caracter: [color base, mancha interior] como en la referencia */
const PALETTES = {
  alegre: [["#ffd23f", "#ff4f9a"], ["#ff7a1f", "#ffe24a"], ["#ffb0c6", "#ff6a1f"], ["#ffe14d", "#ff3d7f"]],
  triste: [["#86d2c4", "#1d86aa"], ["#aab3f2", "#3557d4"], ["#7fc7b0", "#2a7f9c"], ["#f3b4cb", "#2f8fc4"]],
  tensa:  [["#ff2f5a", "#ff9ab5"], ["#e0115f", "#ff6a3d"], ["#ff2f8e", "#a8102f"], ["#ff4040", "#ff2fa8"]],   /* rojos y fucsias, sin azules */
  neutra: [["#f4a6c0", "#1f9bb5"], ["#a7d8c7", "#ff5a3c"]]
};
const INK = "#1d1b1e";
const colorsOf = o => {
  if (!o.kind) return [INK, INK];
  if (FIGMA_COLORS[o.kind]) return FIGMA_COLORS[o.kind][rowOf(o.name)];   /* los colores de la tabla de Figma */
  const list = PALETTES[o.kind];
  return list[o.seed % list.length];
};
const cap = t => t.replace(/(^| )(\S)/g, (m, a, b) => a + b.toUpperCase());
function colorKind() {
  const choice = $("colorMode").value;
  return choice === "auto" ? (mood.kind || "neutra") : choice === "off" ? null : choice;
}
function paint(now, dt) {
  const live = sounding();
  if (!live.length && lastEnd && now - lastEnd > 5000) resetMood();   /* tras un silencio largo, melodia nueva */
  judge(now);
  const choice = $("colorMode").value;
  const kind = colorKind();
  const root = document.documentElement;       /* los botones seleccionados se tiñen con la paleta que suena */
  const tint = choice === "auto" ? mood.kind || "nada" : kind || "nada";   /* gris mientras no suena nada */
  if (root.dataset.mood !== tint) root.dataset.mood = tint;
  if (live.length) $("rMood").textContent = choice === "off" ? "sin color" : !mood.kind && choice === "auto" ? "escuchando…" : cap(kind) + (choice === "auto" ? " · " + cap(mood.key.replace("♯", "#").replace("♭", "b")) : "");
}

/* una sola melodia */
function startNote(midi, rms, now) {
  endNote(now);
  const before = cursor;
  cursor += silenceGap(now);
  current = makeNote(midi, loudness(rms), now);
  current.cursorBefore = before; current.created = now;
  push(current);
}
function endNote(now) {
  if (!current) return;
  if (current.tentative) discard(current); else finish(current, now);
  current = null;
}
/* quita una nota provisional que no era una nota (como si no hubiera aparecido) */
function discard(o) {
  const i = notes.indexOf(o); if (i >= 0) notes.splice(i, 1);
  const j = mood.notes.indexOf(o); if (j >= 0) mood.notes.splice(j, 1);
  cursor = o.cursorBefore;
  sceneVersion++;
}
function updateNote(rms, now, dt) {
  if (!current) return;
  refresh(current, loudness(rms), now, dt);
  readout([current], now);
}

/* varias a la vez: las que empiezan juntas se apilan; las siguientes avanzan a la derecha */
function startVoice(midi, rms, now) {
  const o = makeNote(midi, loudness(rms), now);
  o.s = POLY_SCALE;
  o.y = o.line - 263 * o.s;
  const others = sounding();
  if (column && now - column.t < 130) o.x = column.x;
  else {
    if (others.length && column) o.x = column.x + Math.max(584 * POLY_SCALE + GAP, (now - column.t) / 1000 * +$("speed").value);
    else o.x = cursor + silenceGap(now);
    column = {x: o.x, t: now};
  }
  /* separa en vertical las que se pisarian */
  const room = 526 * POLY_SCALE + 30, busy = others.filter(v => right(v) > o.x - GAP || v.x >= o.x - GAP);
  const free = y => y >= 0 && y <= WORLD_H - room && busy.every(v => Math.abs(v.y - y) >= room);
  if (!free(o.y)) {
    /* en un acorde la mas aguda busca sitio hacia arriba y la mas grave hacia abajo */
    const up = busy.every(v => o.midi > v.midi) ? -1 : 1;
    for (let d = 20; d < WORLD_H; d += 20) {
      if (free(o.y + up * d)) { o.shift = up * d; o.y += o.shift; break; }
      if (free(o.y - up * d)) { o.shift = -up * d; o.y += o.shift; break; }
    }
  }
  push(o);
  return o;
}
/* ataque: el volumen casi se apaga y vuelve (ventana de 21 ms, para no confundirlo con notas graves) */
const env = {peak: 0, low: 1, blocks: 0};
function attack(buf, rate, dt) {
  const size = 1024, hop = 256, n = Math.min(12, Math.max(1, Math.ceil(dt * rate / hop)));
  let hit = false;
  for (let b = n - 1; b >= 0; b--) {
    const end = buf.length - b * hop;
    let sum = 0;
    for (let i = end - size; i < end; i++) sum += buf[i] * buf[i];
    const e = Math.sqrt(sum / size);
    if (env.low < env.peak * 0.4 && e > env.low * 1.8 && e > env.peak * 0.55 && env.blocks > 20) { hit = true; env.peak = e; env.low = e; env.blocks = 0; }
    env.blocks++;
    env.low = Math.min(env.low, e);
    if (e > env.peak) { env.peak = e; env.low = e; } else env.peak *= 0.997;
  }
  return hit;
}
function listenMany(found, rms, now, dt, struck) {
  const level = loudness(rms);
  if (struck) for (const v of voices.values())
    if (v.note && now - v.note.t0 > 150) { finish(v.note, now); v.note = null; v.count = 0; }
  for (const f of found) {
    let v = voices.get(f.midi);
    if (!v) voices.set(f.midi, v = {count: 0, last: now, note: null, share: 1, freq: f.freq});
    v.count++; v.last = now; v.freq = f.freq; v.share = f.share;
    v.pitches = (v.pitches || []).filter(p => now - p.t < 550);
    v.pitches.push({t: now, st: 69 + 12 * Math.log2(f.freq / 440)});
  }
  for (const [midi, v] of voices) {
    const quiet = now - v.last;
    if (!v.note && quiet > (prof.quick ? 90 : 40)) { voices.delete(midi); continue; }
    if (v.note && quiet > 170) { finish(v.note, v.last); voices.delete(midi); continue; }
    if (!v.note && v.count >= prof.hold + (prof.quick ? 0 : 2) && steady(v.pitches, now)) {
      v.note = startVoice(midi, rms * (0.45 + 0.55 * v.share), now);
      v.note.t0 = now - delay();
    }
    if (v.note && !quiet) { v.note.hz = v.freq; refresh(v.note, level * (0.55 + 0.45 * v.share), now, dt); }
  }
  readout(sounding(), now);
}
function endAll(now) {
  endNote(now);
  keys.pending = [];
  for (const v of voices.values()) if (v.note) finish(v.note, now);
  voices.clear();
  column = null;
}

/* FFT sencilla (radix 2) */
function fft(re, im) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j |= bit;
    if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        const nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
      }
    }
  }
}
/* hasta 4 notas simultaneas: picos del espectro agrupados con sus armonicos */
function spectrum(buf, rate, N) {
  const re = new Float64Array(N), im = new Float64Array(N), off = buf.length - N;
  for (let i = 0; i < N; i++) re[i] = buf[off + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N));
  fft(re, im);
  const top = Math.floor(8000 * N / rate), mag = new Float64Array(top + 2);
  for (let k = 0; k < top + 2; k++) mag[k] = Math.hypot(re[k], im[k]) * 4 / N;
  return mag;
}
const detectChord = (buf, rate) => pickNotes(spectrum(buf, rate, 8192), rate);
function pickNotes(mag, rate) {
  const N = 8192, top = mag.length - 2;
  let max = 0;
  for (let k = 9; k < top + 2; k++) max = Math.max(max, mag[k]);
  const peaks = [];
  for (let k = Math.max(9, Math.floor(prof.fmin * 0.94 * N / rate)); k < top; k++) {
    const m = mag[k];
    if (m < max * 0.04 || m < 0.002 || m < mag[k - 1] || m < mag[k + 1]) continue;
    let around = 0;
    for (let j = Math.max(1, k - 12); j <= Math.min(top, k + 12); j++) around += mag[j];
    if (m < around / 25 * 3) continue;                       /* ruido, no un tono */
    const a = Math.log(mag[k - 1] + 1e-12), b = Math.log(m), c = Math.log(mag[k + 1] + 1e-12), den = a - 2 * b + c;
    peaks.push({f: (k + (den ? 0.5 * (a - c) / den : 0)) * rate / N, a: m});
  }
  const near = f => {
    let best = null;
    for (const p of peaks) if (Math.abs(p.f - f) < Math.max(f * 0.025, 4) && (!best || p.a > best.a)) best = p;
    return best;
  };
  const found = [];
  let first = 0, strongest = 0;
  while (found.length < 4) {
    let best = null;
    for (const p of peaks) {
      if (p.f < prof.fmin * 0.97 || p.f > prof.fmax * 1.03 || p.a < Math.max(strongest * (prof.quick ? 0.1 : 0.16), max * (prof.quick ? 0.05 : 0.07))) continue;
      let score = 0;
      for (let h = 1; h <= 8; h++) { const q = h === 1 ? p : near(p.f * h); if (q) score += Math.min(q.a, p.a * 2) / Math.sqrt(h); }
      if (!best || score > best.score) best = {p, score};
    }
    if (!best || best.score < first * (prof.quick ? 0.15 : 0.22)) break;
    if (!first) { first = best.score; strongest = best.p.a; }
    /* voces e instrumentos con el 2.o armonico mas fuerte que la fundamental: se baja la octava */
    const half = near(best.p.f / 2);
    if (half && half.f >= prof.fmin * 0.97 && half.a > best.p.a * (prof.sub || 0.45) && near(half.f * 3)) best.p = half;
    const f0 = best.p.f, a0 = best.p.a, midi = Math.round(69 + 12 * Math.log2(f0 / 440));
    if (!found.some(v => v.midi === midi)) found.push({midi, freq: f0, share: Math.min(1, best.score / first)});
    best.p.a = 0;
    /* sus armonicos no cuentan como notas, salvo que suenen mucho mas fuerte de lo normal */
    for (let h = 2; h <= 10; h++) {
      const q = near(f0 * h), limit = a0 * (h === 2 ? 2 : 2.4 / h);
      if (q) q.a = q.a > limit ? q.a - limit / 2 : 0;
    }
  }
  return found;
}

/* ---------- piano y guitarra: se escuchan los ATAQUES ----------
   Cada tecla o cuerda empieza con un golpe. Solo entonces se crea una nota, mirando lo que ha APARECIDO
   respecto a justo antes del golpe: asi no salen notas de mas por armonicos o por las que aun resuenan,
   y una nota repetida vuelve a contar. La nota dura mientras su frecuencia siga sonando. */
const KEYS = {wait: 130, gap: 110, rise: 2, floor: 8, fresh: 0.35, hold: 0.22, again: 0.85};
const keys = {prev: null, hist: [], last: -1e9, pending: [], armed: true, tune: [], done: null, midi: null, quiet: 0};
function keysReset() { keys.prev = null; keys.hist = []; keys.last = -1e9; keys.pending = []; keys.armed = true; keys.tune = []; keys.done = null; keys.midi = null; keys.quiet = 0; }
const around = (mag, f, rate) => { const k = Math.round(f * 8192 / rate); let m = 0; for (let j = k - 1; j <= k + 1; j++) m = Math.max(m, mag[j] || 0); return m; };
/* La altura de la nota recien tocada se mide ademas sobre la onda (YIN), que no se confunde con los armonicos:
   sin esto un do podia leerse como su quinta (sol) si el sonido tenia la fundamental floja. Solo vale si
   esa nota esta de verdad entre lo que acaba de aparecer; si no (acordes), manda el analisis del espectro. */
function withPitch(found, diff, buf, rate) {
  const y = detectPitch(buf.subarray(buf.length - 2048 - Math.ceil(rate / (prof.fmin * 0.94))), rate);
  if (!y || y < prof.fmin * 0.97 || y > prof.fmax * 1.03) return found;
  let max = 0;
  for (let k = 9; k < diff.length; k++) max = Math.max(max, diff[k]);
  const at = f => { const k = Math.round(f * 8192 / rate); let m = 0; for (let j = k - 2; j <= k + 2; j++) m = Math.max(m, diff[j] || 0); return m; };
  const partials = [1, 2, 3, 4, 5].filter(h => at(y * h) > max * 0.06).length;
  if (partials < 4 && at(y) < max * 0.5) return found;
  const midi = Math.round(69 + 12 * Math.log2(y / 440));
  const others = found.filter(f => { const h = f.freq / y, n = Math.round(h); return f.midi !== midi && !(n >= 1 && n <= 8 && n !== 4 && Math.abs(h - n) < n * 0.025); });
  return [{midi, freq: y, share: 1}, ...others];
}
/* Como un afinador: si no se ha notado ningun golpe (ataque suave, sonido flojo o lejos del micro) pero hay
   una nota clara y estable durante 160 ms, se escribe igualmente. No repite la que se acaba de apagar. */
function tuner(buf, rate, rms, now, busy) {
  if (rms <= gate()) {                     /* solo tras un silencio de verdad puede volver a escribirse la misma nota */
    keys.tune = []; keys.quiet = keys.quiet || now;
    if (now - keys.quiet > 600) keys.done = null;
    return;
  }
  keys.quiet = 0;
  if (busy) { keys.tune = []; return; }
  const y = detectPitch(buf.subarray(buf.length - 2048 - Math.ceil(rate / (prof.fmin * 0.94))), rate);
  if (!y || y < prof.fmin * 0.97 || y > prof.fmax * 1.03) { keys.tune = []; return; }
  const midi = Math.round(69 + 12 * Math.log2(y / 440));
  if (keys.tune.length && keys.tune[0].midi !== midi) keys.tune = [];
  keys.tune.push({t: now, midi});
  if (now - keys.tune[0].t < 160 || midi === keys.done) return;
  const note = startVoice(midi, rms, now);
  note.t0 = keys.tune[0].t; note.hz = y;
  voices.set(midi, {note, freq: y, share: 1, peak: 0, born: now, low: 0});
  keys.tune = [];
}
function listenKeys(buf, rate, rms, now, dt) {
  /* 1. golpe: sube de repente el contenido del espectro corto */
  const s = spectrum(buf, rate, 1024), cur = s.map(v => Math.log(1 + 200 * v));
  let flux = 0;
  if (keys.prev) for (let k = 1; k < cur.length; k++) flux += Math.max(0, cur[k] - keys.prev[k]);
  keys.prev = cur;
  const sorted = [...keys.hist].sort((x, y) => x - y), usual = sorted.length ? sorted[sorted.length >> 1] : 0;
  keys.hist.push(flux); if (keys.hist.length > 40) keys.hist.shift();
  const over = flux > usual * KEYS.rise + KEYS.floor;
  if (over && keys.armed && rms > gate() && now - keys.last > KEYS.gap) {
    keys.last = now; keys.armed = false;
    keys.pending.push({t: now, before: spectrum(buf, rate, 8192)});
  }
  if (!over) keys.armed = true;

  const sounding_ = [...voices.values()].some(v => v.note);
  tuner(buf, rate, rms, now, sounding_ || keys.pending.length > 0);
  if (!sounding_ && !keys.pending.length) { readout(sounding(), now); return; }
  const mag = spectrum(buf, rate, 8192);
  /* 2. un momento despues del golpe: que notas nuevas hay */
  while (keys.pending.length && now - keys.pending[0].t >= KEYS.wait) {
    const p = keys.pending.shift(), diff = mag.map((v, k) => Math.max(0, v - p.before[k] * 0.9));
    let found = withPitch(pickNotes(diff.slice(), rate).filter(f => f.share >= KEYS.fresh), diff, buf, rate);
    if (mode === "one") found = found.slice(0, 1);
    for (const f of found) {
      /* la misma nota otra vez solo cuenta si de verdad ha vuelto a sonar: soltar la tecla tambien hace ruido */
      if (f.midi === keys.midi) {
        let now_ = 0, had = 0;
        for (const h of [1, 2, 3]) { now_ += around(mag, f.freq * h, rate); had += around(p.before, f.freq * h, rate); }
        if (now_ < had * KEYS.again) continue;
      }
      keys.midi = f.midi;
      if (mode === "one") for (const [m, v] of voices) if (v.note) { finish(v.note, p.t); voices.delete(m); }
      const old = voices.get(f.midi);
      if (old && old.note && p.t - old.born < 250) continue;       /* el mismo golpe contado dos veces */
      if (old && old.note) finish(old.note, p.t);
      const note = startVoice(f.midi, rms * (0.45 + 0.55 * f.share), now);
      note.t0 = p.t - 20; note.hz = f.freq;
      voices.set(f.midi, {note, freq: f.freq, share: f.share, peak: 0, born: p.t, low: 0});
    }
  }
  /* 3. las que siguen sonando */
  const level = loudness(rms);
  for (const [midi, v] of voices) {
    if (!v.note) { voices.delete(midi); continue; }
    const e = around(mag, v.freq, rate) + around(mag, v.freq * 2, rate) * 0.5;
    v.peak = Math.max(v.peak, e);
    if (e < v.peak * KEYS.hold || rms <= gate()) v.low = v.low || now; else v.low = 0;
    if (v.low && now - v.low > 90 && now - v.born > 160) { finish(v.note, v.low); voices.delete(midi); keys.done = midi; continue; }
    refresh(v.note, level * (0.55 + 0.45 * v.share), now, dt);
  }
  readout(sounding(), now);
}

/* un instante de audio: lo usan el microfono, los archivos y la melodia de prueba */
function analyse(buf, rate, now, dt) {
  let rms = 0;
  for (let i = buf.length - 1024; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / 1024);
  if (prof.quick) listenKeys(buf, rate, rms, now, dt);
  else if (mode === "one") {
    const recent = buf.subarray(buf.length - 2048 - Math.ceil(rate / (prof.fmin * 0.94)));
    listen(rms > gate() ? detectPitch(recent, rate) : 0, rms, now, dt);
  } else {
    const struck = attack(buf, rate, dt);
    let found = [];
    if (rms > gate()) { const mag = spectrum(buf, rate, 8192); found = pickNotes(mag.slice(), rate);
      const single = withPitch(found, mag, buf, rate);
      if (single.length === 1 && [...voices].every(([m, v]) => !v.note || m === single[0].midi)) found = single;               /* suena una sola nota: manda la altura medida en la onda */
    }
    listenMany(found, rms, now, dt, struck);
  }
  paint(now, dt);
}

/* ---------- escucha ---------- */
function loudness(rms) {            /* -42 dB (suave) ... -8 dB (fuerte) -> 0..1 */
  return clamp((20 * Math.log10(rms + 1e-6) + 42) / 34, 0, 1);
}
/* sensibilidad fija y alta: cualquier sonido por encima de -56 dB se escucha */
const gate = () => Math.pow(10, -56.5 / 20);
const MIC_BOOST = 2;      /* el microfono llega flojo (sin volumen automatico): se amplifica unos 6 dB */

/* YIN: frecuencia fundamental, o 0 si no hay una nota clara */
function detectPitch(buf, rate) {
  const W = 2048, minTau = Math.max(2, Math.floor(rate / (prof.fmax * 1.06))), maxTau = Math.min(Math.ceil(rate / (prof.fmin * 0.94)), buf.length - W);
  const d = new Float32Array(maxTau + 1);
  let sum = 0, best = 0;
  d[0] = 1;
  for (let tau = 1; tau <= maxTau; tau++) {
    let acc = 0;
    for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + tau]; acc += x * x; }
    sum += acc;
    d[tau] = sum ? acc * tau / sum : 1;
    if (tau > minTau + 1 && d[tau - 1] < prof.clear && d[tau] > d[tau - 1]) { best = tau - 1; break; }
  }
  if (!best) return 0;
  const a = d[best - 1], b = d[best], c = d[best + 1], den = a - 2 * b + c;
  return rate / (best + (den ? (a - c) / (2 * den) : 0));
}

/* una nota musical se mantiene en su altura; el habla sube y baja sin parar */
/* con varias notas se pide mas tiempo: la voz hablada tiene muchos armonicos */
const SPEECH = {one:  {normal: {ms: 110, range: 0.55, off: 0.4}, strict: {ms: 190, range: 0.4, off: 0.3}, max: {ms: 380, range: 0.3, off: 0.3}},
                many: {normal: {ms: 230, range: 0.3, off: 0.3}, strict: {ms: 290, range: 0.25, off: 0.3}, max: {ms: 420, range: 0.22, off: 0.3}}};
const speechRule = () => SPEECH[mode][$("speech").value] || null;
function steady(list, now, scale = 1) {
  const f = speechRule();
  if (!f) return true;
  const ms = f.ms * scale * (prof.k || 1) * (prof.quick && mode === "many" ? 0.4 : 1);   /* piano y guitarra: el ataque es claro, se confirma antes */
  const win = list.filter(p => now - p.t <= ms + 25);
  if (!win.length || now - win[0].t < ms) return false;
  let lo = 1e9, hi = -1e9, sum = 0;
  for (const p of win) { lo = Math.min(lo, p.st); hi = Math.max(hi, p.st); sum += p.st; }
  const vib = prof === PROFILES.voz || prof === PROFILES.violin ? 2 : 1;   /* vibrato */
  const mean = sum / win.length;
  return hi - lo <= f.range * vib && Math.abs(mean - Math.round(mean)) <= f.off;
}
const delay = () => speechRule() ? speechRule().ms : 0;

/* decide cuando empieza, cambia o termina una nota */
const heard = {midi: null, count: 0, silentSince: 0, recent: [], peak: 0, again: 0};
function listen(freq, rms, now, dt) {
  const st = freq && rms > gate() ? 69 + 12 * Math.log2(freq / 440) : null;
  const midi = st === null ? null : Math.round(st);
  heard.pitches = (heard.pitches || []).filter(p => now - p.t < 550);
  if (st === null) heard.pitches = []; else heard.pitches.push({t: now, st});
  if (midi === null) {
    if (!heard.silentSince) heard.silentSince = now;
    if (current && now - heard.silentSince > 130) { endNote(heard.silentSince); heard.midi = null; heard.count = 0; }
    return;
  }
  heard.silentSince = 0;
  heard.count = midi === heard.midi ? heard.count + 1 : 1;
  heard.midi = midi;
  /* la misma nota repetida: la intensidad cae bastante y vuelve a subir */
  heard.recent = heard.recent.filter(s => now - s.t < 150);
  const dip = heard.recent.reduce((m, s) => Math.min(m, s.rms), rms);
  if (!current || midi !== current.midi) heard.again = 0;
  else if (!heard.again && now - current.t0 > 250 && dip < heard.peak * 0.45 && rms > dip * 2) heard.again = now;
  /* se espera un momento por si en realidad esta entrando otra nota */
  const again = heard.again && now - heard.again > 80;
  heard.recent.push({t: now, rms});
  const full = steady(heard.pitches, now);
  if (current && current.tentative && midi === current.midi && full) { current.tentative = false; current.t0 = Math.min(current.t0, current.created - delay() + 50); }
  /* una nota provisional que no llega a confirmarse (habla, vibrato fuerte) se retira */
  if (current && current.tentative && now - current.created > 450) { discard(current); current = null; heard.mute = now + 500; heard.midi = null; heard.count = 0; return; }
  const quick = steady(heard.pitches, now, 0.5);       /* basta con medio tiempo para que aparezca; el resto confirma */
  const fresh = heard.count >= (current && !current.tentative ? prof.hold + 1 : prof.hold) && (!current || midi !== current.midi) && !(heard.mute > now);
  if (fresh && quick || again) {
    startNote(midi, rms, now);
    if (!again) { current.t0 = now - (full ? delay() : 50); current.tentative = !full && !!speechRule(); }
    heard.peak = rms; heard.recent = []; heard.again = 0;
  } else if (current && midi === current.midi) { heard.peak = Math.max(heard.peak, rms); updateNote(rms, now, dt); }
}

/* ---------- audio ---------- */
let input = null, lowCut = null, highCut = null, lowCut2 = null, highCut2 = null;
let ctx = null, analyser = null, samples = null, running = false, cleanup = [], lastT = 0, session = 0;

function setup() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  ctx.resume();
  analyser = ctx.createAnalyser();
  analyser.fftSize = 8192;
  samples = new Float32Array(analyser.fftSize);
  lowCut = ctx.createBiquadFilter(); lowCut.type = "highpass";
  highCut = ctx.createBiquadFilter(); highCut.type = "lowpass";
  lowCut2 = ctx.createBiquadFilter(); lowCut2.type = "highpass";
  highCut2 = ctx.createBiquadFilter(); highCut2.type = "lowpass";
  lowCut.connect(lowCut2); lowCut2.connect(highCut); highCut.connect(highCut2); highCut2.connect(analyser);   /* dos etapas: corta mas fuerte lo que queda fuera del instrumento */
  const tap = ctx.createGain();            /* todo lo que entra pasa por aqui: se analiza y se graba */
  tap.connect(lowCut); tap.connect(recInput());
  input = tap;
  tuneFilters();
  env.peak = 0; env.low = 1; env.blocks = 0;
  keysReset();
}
function stopAll() {
  session++;
  running = false;
  cleanup.splice(0).forEach(f => { try { f(); } catch (e) {} });
  endAll(performance.now());
  document.querySelectorAll(".on").forEach(b => b.classList.remove("on"));
  if (rec.mr && rec.mr.state === "recording") rec.mr.pause();     /* los silencios entre fuentes no se graban */
}
function go(button, message) {
  running = true; lastT = performance.now(); lastEnd = 0; lastOnset = 0;
  resetMood();
  recStart();
  button.classList.add("on");
  $("msg").textContent = message;
}
$("mic").onclick = async () => {
  stopAll();
  const mine = session;
  $("msg").textContent = "Esperando permiso para el micrófono…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
    if (mine !== session) { stream.getTracks().forEach(t => t.stop()); return; }
    setup();
    const src = ctx.createMediaStreamSource(stream);
    const boost = ctx.createGain(); boost.gain.value = MIC_BOOST;
    src.connect(boost); boost.connect(input);
    cleanup.push(() => { src.disconnect(); stream.getTracks().forEach(t => t.stop()); });
    go($("mic"), mode === "one" ? "Escuchando una melodía: una nota cada vez." : "Escuchando varias notas a la vez.");
  } catch (e) {
    $("msg").textContent = "No se ha podido usar el micrófono (" + e.name + "). Revisa el permiso del navegador.";
  }
};
/* MP3, MP4 u otro archivo: solo se usa su audio. Suena por los altavoces y la web lo escucha como si fuera el microfono */
const isMedia = f => /^(audio|video)\//.test(f.type) || /\.(mp3|wav|m4a|ogg|mp4|mov|webm)$/i.test(f.name);
async function playFile(f) {
  if (!f) return;
  stopAll();
  const mine = session;
  const done = () => { if (mine === session) { stopAll(); $("msg").textContent = "Fin del archivo."; } };
  const playing = () => go($("filebtn"), "Sonando el audio de " + f.name + ". Con canciones completas el resultado es aproximado.");
  setup();
  try {                                   /* 1: se descodifica el audio entero (MP3, WAV, y MP4 con audio AAC) */
    const data = await ctx.decodeAudioData(await f.arrayBuffer());
    if (mine !== session) return;
    const src = ctx.createBufferSource();
    src.buffer = data;
    src.connect(input); src.connect(ctx.destination);
    src.onended = done;
    src.start();
    cleanup.push(() => { src.onended = null; src.stop(); src.disconnect(); });
    playing();
    return;
  } catch (err) { /* algunos videos no se pueden descodificar asi: se prueba reproduciendolos */ }
  try {                                   /* 2: se reproduce el archivo (sin imagen) y se toma su sonido */
    const url = URL.createObjectURL(f), el = document.createElement("video");
    el.src = url; el.playsInline = true;
    const src = ctx.createMediaElementSource(el);
    src.connect(input); src.connect(ctx.destination);
    el.onended = done;
    await el.play();
    if (mine !== session) { el.pause(); return; }
    cleanup.push(() => { el.onended = null; el.pause(); src.disconnect(); URL.revokeObjectURL(url); });
    playing();
  } catch (err) {
    $("msg").textContent = "No se ha podido leer el audio de ese archivo.";
  }
}
$("file").onchange = e => { const f = e.target.files[0]; e.target.value = ""; playFile(f); };
/* tambien se puede arrastrar el archivo encima de la zona de las notas */
$("stage").addEventListener("dragover", e => { e.preventDefault(); $("stage").classList.add("drop"); });
$("stage").addEventListener("dragleave", () => $("stage").classList.remove("drop"));
$("stage").addEventListener("drop", e => {
  e.preventDefault();
  $("stage").classList.remove("drop");
  const f = [...e.dataTransfer.files].find(isMedia);
  if (f) playFile(f); else $("msg").textContent = "Eso no parece un archivo de audio o vídeo.";
});
/* [nota MIDI, duracion s, volumen, silencio despues] */
const DEMO = [[60,.45,.12,.05],[62,.45,.18,.05],[64,.45,.28,.05],[65,.45,.4,.05],[67,.9,.55,.2],[69,.3,.3,.04],[71,.3,.3,.04],[72,1.6,.5,.25],
              [73,.7,.45,.08],[70,.7,.2,.08],[66,.5,.35,.06],[55,.7,.5,.08],[52,.7,.25,.08],[79,.35,.15,.05],[76,.35,.15,.05],[60,2.2,.4,.2]];
function chordDemo() {
  stopAll(); setup();
  const mine = session, out = ctx.createGain(), oscs = [];
  out.gain.value = 0.5; out.connect(ctx.destination);
  const CHORDS = [[48, 64, 67], [53, 69, 72], [55, 71, 74], [48, 64, 76], [57, 72], [50, 66, 69], [48, 64, 67, 72]];
  let t = ctx.currentTime + 0.15;
  CHORDS.forEach((chord, i) => {
    const dur = i === CHORDS.length - 1 ? 2 : 0.8;
    for (const midi of chord) {
      const o = ctx.createOscillator(), amp = ctx.createGain();
      o.type = "sawtooth"; o.frequency.value = freqOf(midi);
      amp.gain.setValueAtTime(0, t);
      amp.gain.linearRampToValueAtTime(0.14, t + 0.03);
      amp.gain.setValueAtTime(0.14, t + dur - 0.05);
      amp.gain.linearRampToValueAtTime(0, t + dur);
      o.connect(amp); amp.connect(input); amp.connect(out);
      o.start(t); o.stop(t + dur);
      oscs.push(o);
    }
    t += dur + 0.12;
  });
  oscs[oscs.length - 1].onended = () => { if (mine === session) { stopAll(); $("msg").textContent = "Fin de los acordes de prueba."; } };
  cleanup.push(() => { oscs.forEach(o => { o.onended = null; try { o.stop(); } catch (e) {} }); out.disconnect(); });
  go($("demo"), "Acordes de prueba: varias notas sonando a la vez.");
}
$("demo").onclick = () => {
  if (prof !== PROFILES.general) { const m = mode; setInstrument("general"); setMode(m); }
  if (mode === "many") return chordDemo();
  stopAll(); setup();
  const mine = session, osc = ctx.createOscillator(), amp = ctx.createGain(), out = ctx.createGain();
  osc.type = "triangle"; amp.gain.value = 0; out.gain.value = 0.4;
  osc.connect(amp); amp.connect(input); amp.connect(out); out.connect(ctx.destination);
  let t = ctx.currentTime + 0.15;
  for (const [midi, dur, vol, rest] of DEMO) {
    osc.frequency.setValueAtTime(440 * Math.pow(2, (midi - 69) / 12), t);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vol, t + 0.03);
    amp.gain.setValueAtTime(vol, t + dur - 0.04);
    amp.gain.linearRampToValueAtTime(0, t + dur);
    t += dur + rest;
  }
  osc.onended = () => { if (mine === session) { stopAll(); $("msg").textContent = "Fin de la melodía de prueba."; } };
  osc.start(); osc.stop(t + 0.3);
  cleanup.push(() => { osc.onended = null; osc.stop(); out.disconnect(); amp.disconnect(); });
  go($("demo"), "Melodía de prueba: sube la escala, cambia de volumen e incluye sostenidos.");
};
/* prueba visual sin microfono: [nota MIDI, duracion s, volumen, silencio despues]
   muestra notas seguidas y separadas (uniones) y fuertes y flojas (opacidad) */
const VISUAL = [[60,.5,.6,0],[64,.5,.6,0],[67,.5,.45,.03],            /* seguidas y fuertes */
                [72,.5,.2,.5],[71,.5,.1,.6],                          /* con pausas y cada vez mas flojas */
                [69,.5,.04,1.3],[65,.5,.04,1.4],                      /* muy separadas y muy flojas */
                [62,.5,.12,.02],[64,.5,.25,.02],[67,.5,.45,.02],[72,1.6,.65,.3],  /* crece */
                [69,.6,.5,.05],[65,.6,.35,.7],[60,1.8,.6,.4]];
$("visual").onclick = () => {
  if (prof !== PROFILES.general) setInstrument("general");
  setMode("one");
  stopAll(); $("clear").onclick(); setup();
  const mine = session, osc = ctx.createOscillator(), amp = ctx.createGain(), out = ctx.createGain();
  osc.type = "triangle"; amp.gain.value = 0; out.gain.value = 0.4;
  osc.connect(amp); amp.connect(input); amp.connect(out); out.connect(ctx.destination);
  let t = ctx.currentTime + 0.15;
  for (const [midi, dur, vol, rest] of VISUAL) {
    osc.frequency.setValueAtTime(freqOf(midi), t);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vol, t + 0.03);
    amp.gain.setValueAtTime(vol, t + dur - 0.04);
    amp.gain.linearRampToValueAtTime(0, t + dur);
    t += dur + rest;
  }
  osc.onended = () => { if (mine === session) { stopAll(); $("msg").textContent = "Fin de la prueba visual."; } };
  osc.start(); osc.stop(t + 0.3);
  cleanup.push(() => { osc.onended = null; osc.stop(); out.disconnect(); amp.disconnect(); });
  go($("visual"), "Prueba visual: primero seguidas y fuertes, luego separadas y flojas, y al final crece.");
};

/* [nota MIDI, duracion s] */
const MOODS = {
  Alegre: [[60,.3],[64,.3],[67,.3],[72,.5],[67,.3],[64,.3],[65,.3],[69,.3],[72,.3],[71,.3],[67,.3],[74,.3],[72,.9],[67,.3],[64,.3],[60,1]],
  Triste: [[57,.9],[60,.7],[64,1.1],[62,.7],[60,.7],[59,.7],[57,1.2],[53,.9],[57,.7],[60,.7],[59,.9],[56,.7],[57,1.6]],
  Tensa:  [[60,.35],[66,.35],[61,.35],[67,.35],[68,.35],[62,.35],[73,.35],[67,.35],[66,.35],[60,.35],[71,.35],[65,.35],[66,.35],[72,.35],[61,1]]
};
function playMood(name) {
  if (prof !== PROFILES.general) setInstrument("general");
  setMode("one");
  stopAll(); setup();
  const mine = session, osc = ctx.createOscillator(), amp = ctx.createGain(), out = ctx.createGain();
  osc.type = "triangle"; amp.gain.value = 0; out.gain.value = 0.4;
  osc.connect(amp); amp.connect(input); amp.connect(out); out.connect(ctx.destination);
  let t = ctx.currentTime + 0.15;
  const vol = name === "Triste" ? 0.22 : 0.4;
  for (const [midi, dur] of MOODS[name]) {
    osc.frequency.setValueAtTime(freqOf(midi), t);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(vol, t + 0.03);
    amp.gain.setValueAtTime(vol, t + dur - 0.04);
    amp.gain.linearRampToValueAtTime(0, t + dur);
    t += dur + 0.06;
  }
  osc.onended = () => { if (mine === session) { stopAll(); $("msg").textContent = "Fin de la melodía " + name.toLowerCase() + "."; } };
  osc.start(); osc.stop(t + 0.3);
  cleanup.push(() => { osc.onended = null; osc.stop(); out.disconnect(); amp.disconnect(); });
  go($("p" + name), "Melodía de prueba " + name.toLowerCase() + ".");
}
for (const name of Object.keys(MOODS)) $("p" + name).onclick = () => playMood(name);
$("stop").onclick = () => { stopAll(); $("msg").textContent = "Parado."; };
$("clear").onclick = () => { recReset(); resetMood(); notes = []; current = null; voices.clear(); column = null; cursor = 120; camera = 0; camGoal = 0; lastEnd = 0; heard.midi = null; heard.count = 0; $("hint").style.display = ""; };

/* ---------- guardar melodia: audio + imagen de los glifos ----------
   Se graba todo lo que suena desde el ultimo «Borrar» (solo mientras hay una fuente activa).
   «Guardar melodía» descarga el audio y un PNG con todos los glifos y sus uniones, como se ven en pantalla. */
const rec = {dest: null, mr: null, chunks: [], type: ""};
function recInput() {
  if (!rec.dest || rec.dest.context !== ctx) rec.dest = ctx.createMediaStreamDestination();
  return rec.dest;
}
function recStart() {
  if (!window.MediaRecorder || !rec.dest) return;
  if (rec.mr && rec.mr.state === "paused") { rec.mr.resume(); return; }
  if (rec.mr && rec.mr.state === "recording") return;
  const type = ["audio/webm;codecs=opus", "audio/webm", "audio/ogg;codecs=opus", "audio/mp4"].find(t => MediaRecorder.isTypeSupported(t)) || "";
  const mr = new MediaRecorder(rec.dest.stream, type ? {mimeType: type} : {});
  rec.chunks = []; rec.type = mr.mimeType || type || "audio/webm";
  mr.ondataavailable = e => { if (e.data && e.data.size && rec.mr === mr) rec.chunks.push(e.data); };
  mr.start(500);
  rec.mr = mr;
}
function recReset() {
  if (rec.mr) { const mr = rec.mr; rec.mr = null; try { mr.stop(); } catch (e) {} }
  rec.chunks = [];
  if (running) recStart();                  /* si algo sigue sonando, se empieza a grabar de nuevo */
}
function recAudio() {                       /* recoge lo grabado hasta ahora sin cortar la grabacion */
  return new Promise(done => {
    const mr = rec.mr;
    if (!mr || mr.state === "inactive") return done(rec.chunks.length ? new Blob(rec.chunks, {type: rec.type}) : null);
    const take = () => done(new Blob(rec.chunks, {type: rec.type}));
    mr.addEventListener("dataavailable", () => setTimeout(take, 0), {once: true});
    mr.requestData();
  });
}
/* imagen con todos los glifos: se dibuja a mas resolucion y el filtro de lava se escala igual,
   para que las notas se fundan como en la pantalla */
function melodyImage(part) {
  const x0 = Math.min(...part.map(o => o.x)), x1 = Math.max(...part.map(right));
  const y0 = Math.min(...part.map(o => o.y + o.top * o.s)), y1 = Math.max(...part.map(o => o.y + o.bot * o.s));
  const pad = 160, screenScale = isVertical() ? cv.clientWidth / BAND : (cv.clientHeight || 554) / WORLD_H;
  /* 0,6 px por unidad en cualquier pantalla: un fragmento nunca pasa de unos 5000 px de ancho */
  const S = Math.min(0.6, 5400 / (x1 - x0 + 2 * pad)) / Math.min(2, window.devicePixelRatio || 1);
  const keep = {w: cv.style.width, h: cv.style.height, camera, camGoal};
  only = new Set(part); drawnKey = "";
  cv.style.width = Math.round((x1 - x0 + 2 * pad) * S) + "px"; cv.style.height = Math.round(WORLD_H * S) + "px";
  exporting = true; camera = x0 - pad; draw(0);
  const k = cv.width / cv.clientWidth * S, ratio = k / screenScale;
  const lava = document.getElementById("lava"), f = lava.cloneNode(true);
  f.id = "lavaSave";
  f.querySelectorAll("feGaussianBlur").forEach(e => e.setAttribute("stdDeviation", parseFloat(e.getAttribute("stdDeviation")) * ratio));
  f.querySelectorAll("feMorphology").forEach(e => e.setAttribute("radius", parseFloat(e.getAttribute("radius")) * ratio));
  f.querySelectorAll("feImage").forEach(e => { e.setAttribute("width", 256 * ratio); e.setAttribute("height", 256 * ratio); });   /* el grano crece con la imagen */
  f.querySelectorAll("feTurbulence").forEach(e => e.setAttribute("baseFrequency", parseFloat(e.getAttribute("baseFrequency")) / ratio));
  lava.parentNode.appendChild(f);
  const full = document.createElement("canvas"); full.width = cv.width; full.height = cv.height;
  const fx = full.getContext("2d");
  fx.filter = "url(#lavaSave)"; fx.drawImage(cv, 0, 0); fx.filter = "none";
  f.remove();
  exporting = false; only = null; drawnKey = "";
  cv.style.width = keep.w; cv.style.height = keep.h; camera = keep.camera; camGoal = keep.camGoal; draw(0);
  const m = 120 * k, sy = Math.max(0, y0 * k - m), sh = Math.min(full.height - sy, (y1 - y0) * k + 2 * m);
  const out = document.createElement("canvas"); out.width = full.width; out.height = Math.round(sh);
  const ox = out.getContext("2d");
  ox.fillStyle = "#d9d9d9"; ox.fillRect(0, 0, out.width, out.height);
  ox.drawImage(full, 0, sy, full.width, sh, 0, 0, full.width, sh);
  return new Promise(done => out.toBlob(done, "image/png"));
}
function download(blob, name) {
  const a = document.createElement("a"), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
/* la melodia se parte en fragmentos: se corta en las pausas largas y, si no hay ninguna, antes de que la
   imagen sea demasiado ancha (entonces por la pausa mayor de la segunda mitad) */
const CUT = {pause: 1500, notes: 4, width: 8000};     /* ms de silencio, notas minimas y ancho maximo */
function fragments(list) {
  const parts = [];
  let part = [], gaps = [], end = 0;                   /* gaps[i] = silencio antes de part[i] */
  for (const o of list) {
    const gap = part.length ? Math.max(0, o.t0 - end) : 0;
    if (part.length >= CUT.notes && gap >= CUT.pause) { parts.push(part); part = []; gaps = []; }
    else if (part.length > 1 && right(o) - part[0].x > CUT.width) {
      let at = part.length;
      for (let k = Math.ceil(part.length / 2); k < part.length; k++) if (gaps[k] > 120 && (at === part.length || gaps[k] > gaps[at])) at = k;
      parts.push(part.slice(0, at)); part = part.slice(at); gaps = gaps.slice(at);
    }
    gaps.push(gap); part.push(o);
    end = Math.max(end, o.end || performance.now());
  }
  if (part.length) parts.push(part);
  return parts;
}
/* varios archivos en un solo ZIP (sin comprimir): los navegadores bloquean las descargas seguidas */
const CRC = Array.from({length: 256}, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
async function zip(files) {
  const out = [], index = [];
  let at = 0;
  for (const [name, blob] of files) {
    const data = new Uint8Array(await blob.arrayBuffer()), id = new TextEncoder().encode(name);
    let c = 0xffffffff;
    for (let i = 0; i < data.length; i++) c = CRC[(c ^ data[i]) & 255] ^ (c >>> 8);
    c = (c ^ 0xffffffff) >>> 0;
    const head = new DataView(new ArrayBuffer(30)), entry = new DataView(new ArrayBuffer(46));
    head.setUint32(0, 0x04034b50, true); head.setUint16(4, 20, true); head.setUint16(12, 33, true);
    head.setUint32(14, c, true); head.setUint32(18, data.length, true); head.setUint32(22, data.length, true); head.setUint16(26, id.length, true);
    entry.setUint32(0, 0x02014b50, true); entry.setUint16(4, 20, true); entry.setUint16(6, 20, true); entry.setUint16(14, 33, true);
    entry.setUint32(16, c, true); entry.setUint32(20, data.length, true); entry.setUint32(24, data.length, true); entry.setUint16(28, id.length, true);
    entry.setUint32(42, at, true);
    out.push(head.buffer, id, data); index.push(entry.buffer, id);
    at += 30 + id.length + data.length;
  }
  const size = index.reduce((s, b) => s + b.byteLength, 0), tail = new DataView(new ArrayBuffer(22));
  tail.setUint32(0, 0x06054b50, true); tail.setUint16(8, files.length, true); tail.setUint16(10, files.length, true);
  tail.setUint32(12, size, true); tail.setUint32(16, at, true);
  return new Blob([...out, ...index, tail.buffer], {type: "application/zip"});
}
let saving = false;
$("save").onclick = async () => {
  if (saving) return;
  if (!notes.length && !rec.chunks.length) { $("msg").textContent = "Todavía no hay nada que guardar: haz sonar algo primero."; return; }
  saving = true;
  try {
    const d = new Date(), two = n => String(n).padStart(2, "0");
    const name = "meloglosia_" + d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + "_" + two(d.getHours()) + "-" + two(d.getMinutes()) + "-" + two(d.getSeconds());
    const audio = await recAudio(), parts = fragments(notes.slice()), files = [];
    const ext = /ogg/.test(rec.type) ? "ogg" : /mp4/.test(rec.type) ? "m4a" : "webm";
    let lost = 0;
    for (let i = 0; i < parts.length; i++) {
      $("msg").textContent = "Preparando imagen " + (i + 1) + " de " + parts.length + "…";
      await new Promise(done => setTimeout(done, 0));
      const image = await melodyImage(parts[i]);
      if (image) files.push([name + (parts.length > 1 ? "_" + two(i + 1) : "") + "_glifos.png", image]); else lost++;
    }
    if (audio && audio.size) files.push([name + "_audio." + ext, audio]);
    if (!files.length) throw new Error("vacio");
    if (parts.length > 1) download(await zip(files), name + ".zip");
    else files.forEach(([file, blob], i) => setTimeout(() => download(blob, file), i * 300));
    $("msg").textContent = (parts.length > 1 ? "Guardado en un ZIP: " + (parts.length - lost) + " imágenes" + (audio && audio.size ? " y el audio" : "") : "Guardado")
      + " (" + name + ")." + (lost ? " No se pudieron crear " + lost + " imágenes." : "");
  } catch (e) {
    $("msg").textContent = "No se ha podido guardar la melodía (" + e.message + ").";
  } finally { saving = false; }
};

/* ---------- dibujo ---------- */
const LINK = {close: 0.05, far: 1.5, waist: 0.38, thin: 0.03, cut: 3, inset: 40};   /* segundos y proporciones */
const rgbOf = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
/* union tipo lampara de lava: una cadena de gotas que sale con todo el alto de un glifo y llega con todo el del siguiente.
   Si las notas van seguidas el cuello es gordo; con silencio se adelgaza hasta romperse en gotitas */
function link(a, b) {
  const gap = a.end ? Math.max(0, (b.t0 - a.end) / 1000) : 0;
  if (gap > LINK.cut || b.t0 < a.t0) return;              /* silencio largo: empieza otra frase */
  const near = clamp((LINK.far - gap) / (LINK.far - LINK.close), 0, 1);
  const keep = LINK.thin + (LINK.waist - LINK.thin) * near * near;
  const x0 = a.x + (a.width - LINK.inset) * a.s, x1 = b.x + LINK.inset * b.s;
  const A = a.outSide.map(v => a.y + v * a.s), B = b.inSide.map(v => b.y + v * b.s);
  const ca = rgbOf(colorsOf(a)[0]), cb = rgbOf(colorsOf(b)[0]);
  const steps = Math.max(4, Math.round(Math.abs(x1 - x0) / 26));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, s = t * t * (3 - 2 * t);
    const mid = (A[0] + A[1]) / 2 + ((B[0] + B[1]) / 2 - (A[0] + A[1]) / 2) * s;
    const full = (A[1] - A[0]) + ((B[1] - B[0]) - (A[1] - A[0])) * s;
    const e = Math.min(1, Math.min(t, 1 - t) * 3), bell = e * e * (3 - 2 * e);
    const r = full / 2 * (1 - (1 - keep) * bell);
    g.fillStyle = "rgb(" + ca.map((v, k) => Math.round(v + (cb[k] - v) * s)).join(",") + ")";
    g.beginPath();
    g.arc(x0 + (x1 - x0) * t, mid, Math.max(1, r), 0, Math.PI * 2);
    g.fill();
  }
}
/* glifo con su color base y una mancha de otro color dentro */
function fillGlyph(o) {
  const [baseColor, spot] = colorsOf(o);
  g.fillStyle = baseColor;
  g.fill(o.path, o.rule || "nonzero");
  if (!o.kind) return;
  /* la mancha, colocada como en Figma: la matriz lleva la caja de la forma al degradado; aqui se usa al reves */
  const h = o.bot - o.top, [p, q, tx, r, s, ty] = o.grad, det = p * s - q * r;
  g.save();
  g.clip(o.path, o.rule);
  g.translate(0, o.top);
  g.scale(o.width, h);
  g.transform(s / det, -r / det, -q / det, p / det, (q * ty - s * tx) / det, (r * tx - p * ty) / det);
  const glow = g.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
  glow.addColorStop(0, spot);
  glow.addColorStop(0.45, spot + "cc");
  glow.addColorStop(1, spot + "00");
  g.fillStyle = glow;
  g.fillRect(-4, -4, 9, 9);
  g.restore();
}
const cv = $("cv"), g = cv.getContext("2d");
/* movil (pantalla estrecha): las notas se escriben de arriba hacia abajo y los glifos van girados 90 grados, como en el diseño responsive de Figma */
let exporting = false, only = null;                  /* al guardar: solo las notas del fragmento */
const isVertical = () => !exporting && window.innerWidth <= 700;
const BAND = 1750;                                    /* alto del mundo que cabe a lo ancho en vertical (la franja donde caen las notas) */
function draw(dt) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  const vert = isVertical(), scale = vert ? w / BAND : h / WORLD_H, view = (vert ? h : w) / scale, cx0 = w / 2 + scale * 1100;
  /* base: coordenadas del mundo -> pantalla; en vertical x del mundo (tiempo) baja y y del mundo (altura) va hacia la izquierda */
  const base = (o, s) => vert ? [0, scale * s * dpr, -scale * s * dpr, 0, (cx0 - scale * o.y) * dpr, scale * (o.x - camera) * dpr]
                              : [scale * s * dpr, 0, 0, scale * s * dpr, (o.x - camera) * scale * dpr, o.y * scale * dpr];
  const live = sounding(), head = live.length ? Math.max(...live.map(right)) : cursor;
  const target = Math.max(0, head - view * 0.82);
  camGoal = Math.max(camGoal, target);                 /* la camara solo avanza: no vuelve atras cuando una forma cambia de ancho */
  camera += (camGoal - camera) * (1 - Math.exp(-dt / 0.18));
  /* si no suena nada y la escena no ha cambiado, no se repinta: el efecto de lava es lo que mas pesa */
  const sig = [w, h, dpr, $("links").checked, notes.length, sceneVersion, camera.toFixed(2), notes.reduce((s, o) => s + o.x + o.y + o.s * 1000 + o.seed + (o.kind ? o.kind.length : 0), 0)].join("|");
  if (!live.length && sig === drawnKey) return;
  drawnKey = sig;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.clearRect(0, 0, cv.width, cv.height);
  for (const o of notes) {
    if (right(o) < camera - 100 || o.x > camera + view + 100 || (only && !only.has(o))) continue;
    if ($("links").checked && o.prev && (!only || only.has(o.prev))) {
      g.setTransform(...(vert ? [0, scale * dpr, -scale * dpr, 0, cx0 * dpr, -camera * scale * dpr] : [scale * dpr, 0, 0, scale * dpr, -camera * scale * dpr, 0]));
      link(o.prev, o);
    }
    g.setTransform(...base(o, o.s));
    fillGlyph(o);
  }
}
let frameT = performance.now();
function frame(now) {
  const dt = Math.min(0.1, (now - frameT) / 1000);
  frameT = now;
  blockMiss = 0;
  if (running) {
    analyser.getFloatTimeDomainData(samples);
    analyse(samples, ctx.sampleRate, now, dt);
  }
  draw(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

function setMode(m) {
  endAll(performance.now());
  mode = m;
  $("mOne").classList.toggle("sel", m === "one");
  $("mMany").classList.toggle("sel", m === "many");
}
$("mOne").onclick = () => setMode("one");
$("mMany").onclick = () => setMode("many");
function tuneFilters() {
  if (!lowCut) return;
  lowCut.frequency.value = lowCut2.frequency.value = prof.fmin * 0.75;            /* quita ruidos graves */
  highCut.frequency.value = highCut2.frequency.value = Math.min(prof.fmax * 4, 12000);  /* deja pasar los armonicos */
}
function setInstrument(key) {
  prof = PROFILES[key];
  $("instr").value = key;
  setMode(prof.mode);
  tuneFilters();
}
for (const [key, v] of Object.entries(PROFILES)) {
  const o = document.createElement("option");
  o.value = key; o.textContent = v.name;
  $("instr").append(o);
}
$("instr").onchange = () => {
  setInstrument($("instr").value);
  $("msg").textContent = prof.name + ": escucha entre " + prof.fmin + " y " + prof.fmax + " Hz, " + (mode === "one" ? "una nota cada vez." : "varias notas a la vez.");
};
setInstrument("general");
