/* Pagina principal: los glifos de Figma (figma-formas.js) por caracter y registro, y la ficha de cada uno,
   donde cada eje mezcla la forma original con la variante de Figma, como en una fuente variable. */
const $ = id => document.getElementById(id);
const NOTAS = ["DO", "RE", "MI", "FA", "SOL", "LA", "SI"], REG = ["grave", "medio", "agudo"];
const NEUTRA = [["#f4a6c0", "#1f9bb5"], ["#a7d8c7", "#ff5a3c"]];     /* la misma que usa el lienzo */
const colors = (kind, note, reg) => kind === "neutra" ? NEUTRA[(NOTAS.indexOf(note) + REG.indexOf(reg)) % 2] : FIGMA_COLORS[kind][note + "_" + reg];

/* trazado de Figma -> contornos (poligonos) centrados en el origen */
function loopsOf(key) {
  const t = FIGMA_FORMS[key][2].match(/[MLCQZmlcqz]|-?\d+(\.\d+)?/g), loops = [];
  let i = 0, x = 0, y = 0, loop = null;
  while (i < t.length) {
    const c = t[i++], C = c.toUpperCase();
    if (C === "Z") { if (loop) [x, y] = loop[0]; continue; }
    const p = [];
    for (let k = 0; k < (C === "C" ? 6 : C === "Q" ? 4 : 2); k++) p.push(+t[i++] + (c !== C ? (k % 2 ? y : x) : 0));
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
  const b = bounds(loops), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2;
  return loops.map(l => l.map(([a, c]) => [a - cx, c - cy]));
}
function bounds(loops) {
  const b = [1e9, 1e9, -1e9, -1e9];
  for (const l of loops) for (const [x, y] of l) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); }
  return b;
}
function paint(g, loops, matrix, base, spot, rule = "evenodd") {                /* color base y la mancha colocada como en Figma */
  const path = new Path2D();
  for (const l of loops) { l.forEach(([x, y], i) => i ? path.lineTo(x, y) : path.moveTo(x, y)); path.closePath(); }
  g.fillStyle = base; g.fill(path, rule);
  const [x0, y0, x1, y1] = bounds(loops), [p, q, tx, r, s, ty] = matrix, det = p * s - q * r;
  g.save();
  g.clip(path, rule);
  g.translate(x0, y0); g.scale(x1 - x0, y1 - y0);
  g.transform(s / det, -r / det, -q / det, p / det, (q * ty - s * tx) / det, (r * tx - p * ty) / det);
  const glow = g.createRadialGradient(0.5, 0.5, 0, 0.5, 0.5, 0.5);
  glow.addColorStop(0, spot); glow.addColorStop(0.45, spot + "cc"); glow.addColorStop(1, spot + "00");
  g.fillStyle = glow; g.fillRect(-4, -4, 9, 9);
  g.restore();
}

/* ---------- la escala y sus variantes (Figma «representacion glifos 01 / 2») ----------
   Una fila por variante, de la forma original hacia abajo; al pasar por un glifo aparece su nota en cristal. */
const VARIANTS = ["original", "fino", "grueso", "contraído", "expandido", "estrecho", "ancho", "bemol", "sostenido", "alargado"];
const cap = s => s[0].toUpperCase() + s.slice(1).toLowerCase();
const grain = document.createElement("canvas"); grain.width = grain.height = 160;   /* el grano de Figma */
{ const g = grain.getContext("2d"); g.fillStyle = "rgba(26,23,20,.12)";
  for (let y = 0; y < 160; y += 2) for (let x = 0; x < 160; x += 2) if (Math.random() < 0.5) g.fillRect(x, y, 2, 2); }
/* donde esta cada variante en las barras de FontLab */
const ENDS = {original: {}, fino: {wght: 100}, grueso: {wght: 900}, "contraído": {EXPN: 0}, expandido: {EXPN: 1000}, estrecho: {wdth: 75}, ancho: {wdth: 125}, bemol: {ALTR: 0}, sostenido: {ALTR: 1000}, alargado: {DURA: 1000}};
function glyph(cv, kind, note, reg, variant) {
  const loops = variable(note + "_" + reg, ENDS[variant]);
  const g = cv.getContext("2d"), key = note + "_" + reg + "_" + variant, [x0, y0, x1, y1] = bounds(loops);
  const k = Math.min(0.56, 328 / Math.max(x1 - x0, y1 - y0));   /* mismo tamano relativo; solo encoge si no cabe */
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
  paintGlyph(g, loops, FIGMA_FORMS[key][4], ...colors(kind, note, reg));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop";
  g.fillStyle = g.createPattern(grain, "repeat"); g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "source-over";
}
const pesoRows = [];
/* una fila por variable: se mueve sola al desplazarse o a mano */
const AXIS_ROWS = [
  {tag: "wght", name: "Peso", ends: ["Fino", "Medio", "Grueso"]},
  {tag: "EXPN", name: "Expansión", ends: ["Contraído", "Medio", "Expandido"]},
  {tag: "wdth", name: "Anchura", ends: ["Estrecho", "Medio", "Ancho"]},
  {tag: "ALTR", name: "Alteración", ends: ["Bemol", "Natural", "Sostenido"]},
  {tag: "DURA", name: "Duración", ends: ["Corta", "Larga"]}
];
const pending = new Map();                                     /* cada glifo se pinta al acercarse a la pantalla */
const lazy = new IntersectionObserver(entries => {
  for (const e of entries) if (e.isIntersecting && pending.has(e.target)) { pending.get(e.target)(); pending.delete(e.target); lazy.unobserve(e.target); }
}, {rootMargin: "600px"});
/* los colores de la web salen de las paletas de las formas */
const light = c => [1, 3, 5].reduce((s, i, k) => s + parseInt(c.slice(i, i + 2), 16) * [.21, .72, .07][k], 0);
function wear(el, used) {
  const deep = used.slice().sort((a, b) => light(a) - light(b));
  el.style.setProperty("--fuerte", deep[0]);
}
for (const section of document.querySelectorAll(".glifos")) {
  const kind = section.dataset.kind, rows = section.querySelector(".escala"), cells = [];
  const used = [...new Set(REG.flatMap(r => NOTAS.flatMap(n => colors(kind, n, r))))];
  document.querySelector(`.muestra[data-kind="${kind}"] .paleta`).innerHTML = used.map(c => `<span><i style="background:${c}"></i><b>${c}</b></span>`).join("");
  wear(section, used);
  wear(document.querySelector(`.muestra[data-kind="${kind}"]`), used);
  if (kind) wear(document.querySelector(`.capitulos a[data-kind="${kind}"]`), used);
  let reg = "grave";
  rows.insertAdjacentHTML("beforeend", `<h3>Original</h3><div class="fila-glifos"></div>`);
  for (const note of NOTAS) {
    const button = document.createElement("button"), cv = document.createElement("canvas");
    button.type = "button"; button.className = "glifo"; cv.width = cv.height = 340; button.dataset.nota = note;
    button.append(cv); button.insertAdjacentHTML("beforeend", `<span>${cap(note)}</span>`);
    const show = () => { button.setAttribute("aria-label", `${cap(note)} ${reg} original ${kind}`); glyph(cv, kind, note, reg, "original"); };
    button.onclick = () => openFicha(kind, note, reg, "original");
    rows.lastElementChild.append(button);
    cells.push({button, show});
    pending.set(button, show); lazy.observe(button);
  }
  /* las cinco teclas negras, escritas como bemol y como sostenido */
  for (const [titulo, variant, signo, alt, notas] of [["Bemoles", "bemol", "♭", -1, ["RE", "MI", "SOL", "LA", "SI"]], ["Sostenidos", "sostenido", "♯", 1, ["DO", "RE", "FA", "SOL", "LA"]]]) {
    rows.insertAdjacentHTML("beforeend", `<h3>${titulo}</h3><div class="fila-glifos"></div>`);
    for (const note of notas) {
      const button = document.createElement("button"), cv = document.createElement("canvas");
      button.type = "button"; button.className = "glifo"; cv.width = cv.height = 340; button.dataset.nota = note; button.dataset.alt = alt;
      button.append(cv); button.insertAdjacentHTML("beforeend", `<span>${cap(note)}${signo}</span>`);
      const show = () => { button.setAttribute("aria-label", `${cap(note)} ${titulo.toLowerCase().slice(0, -1).replace("bemole", "bemol")} ${reg} ${kind}`); glyph(cv, kind, note, reg, variant); };
      button.onclick = () => openFicha(kind, note, reg, variant);
      rows.lastElementChild.append(button);
      cells.push({button, show});
      pending.set(button, show); lazy.observe(button);
    }
  }
  for (const axis of AXIS_ROWS) axisRow(rows, kind, () => reg, cells, axis);
  const tabs = section.querySelector(".registros");
  for (const r of REG) {
    const tab = document.createElement("button");
    tab.type = "button"; tab.textContent = cap(r); tab.setAttribute("aria-pressed", r === reg);
    tab.onclick = () => {
      reg = r;
      for (const t of tabs.children) t.setAttribute("aria-pressed", t === tab);
      for (const c of cells) if (pending.has(c.button)) continue; else c.show();
    };
    tabs.append(tab);
  }
}
/* ---------- las formas de FontLab ----------
   fontlab-glifos.js tiene los puntos de cada nota en todos los masters de meloglosia_NUEVA. La forma en cualquier
   posicion de las barras se calcula como en FontLab: interpolando entre las esquinas; la esquina que no tiene master
   sale de sumar lo que mueve cada barra por separado. */
const DEF = Object.fromEntries(FL_AXES.map(([tag, , def]) => [tag, def]));
const figmaScale = {};                                         /* de unidades de la fuente a las de Figma */
const CORNER = new Map(FL_MASTERS.map((at, i) => [at.join(), i]));
function corner(glyph, at) {                                   /* lo que cambian los puntos en una esquina */
  const i = CORNER.get(at.join());
  if (i === 0) return null;
  if (i !== undefined) return glyph.m[i - 1];
  const sum = [glyph.xs.map(() => 0), glyph.ys.map(() => 0)];
  at.forEach((v, axis) => {
    if (!v) return;
    const one = glyph.m[CORNER.get(at.map((x, j) => j === axis ? v : 0).join()) - 1];
    for (let d = 0; d < 2; d++) one[d].forEach((n, k) => sum[d][k] += n);
  });
  return sum;
}
function variable(name, location) {                            /* location: {wght: 700, ...}; lo que falte queda por defecto */
  const glyph = FL_GLYPHS[name];
  const loc = FL_AXES.map(([tag, min, def, max]) => { const v = location[tag] ?? def; return v < def ? (v - def) / (def - min || 1) : (v - def) / (max - def || 1); });
  const xs = glyph.xs.slice(), ys = glyph.ys.slice(), on = loc.flatMap((v, i) => v ? [i] : []);
  for (let b = 1; b < 1 << on.length; b++) {
    let w = 1;
    const at = loc.map(() => 0);
    on.forEach((axis, j) => { const t = Math.abs(loc[axis]); if (b >> j & 1) { w *= t; at[axis] = Math.sign(loc[axis]); } else w *= 1 - t; });
    if (!w) continue;
    const [dx, dy] = corner(glyph, at);
    for (let i = 0; i < xs.length; i++) { xs[i] += w * dx[i]; ys[i] += w * dy[i]; }
  }
  const loops = [];
  let first = 0;
  for (const end of glyph.ends) {                              /* curvas cuadraticas TrueType -> poligono */
    const pts = [];
    for (let i = first; i <= end; i++) {
      const j = i === end ? first : i + 1;
      pts.push([xs[i], ys[i], glyph.on[i]]);
      if (!glyph.on[i] && !glyph.on[j]) pts.push([(xs[i] + xs[j]) / 2, (ys[i] + ys[j]) / 2, 1]);
    }
    first = end + 1;
    const from = pts.findIndex(p => p[2]), loop = [];
    const at = i => pts[(from + i) % pts.length];
    for (let i = 0; i < pts.length;) {
      const p = at(i), q = at(i + 1);
      if (q[2]) { loop.push([q[0], q[1]]); i += 1; continue; }
      const r = at(i + 2);
      for (let k = 1; k <= 10; k++) { const u = k / 10, w = 1 - u; loop.push([w * w * p[0] + 2 * w * u * q[0] + u * u * r[0], w * w * p[1] + 2 * w * u * q[1] + u * u * r[1]]); }
      i += 2;
    }
    loops.push(loop);
  }
  if (!figmaScale[name]) {
    const x = bounds([glyph.xs.map((v, i) => [v, glyph.ys[i]])]), f = bounds(loopsOf(name + "_original"));
    figmaScale[name] = (f[2] - f[0]) / (x[2] - x[0]);
  }
  const b = bounds(loops), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, k = figmaScale[name];
  return loops.map(l => l.map(([x, y]) => [(x - cx) * k, (cy - y) * k]));
}
const paintGlyph = (g, loops, matrix, base, spot) => paint(g, loops, matrix, base, spot, "nonzero");

let key = "";

/* ---------- fila animada: fino, medio y grueso ---------- */
const pesoCache = {};
function axisLoops(name, tag, step) {                         /* step: de -20 (un extremo) a 20 (el otro) */
  const id = name + tag + step;
  if (pesoCache[id]) return pesoCache[id];
  const [, min, def, max] = FL_AXES.find(a => a[0] === tag);
  return pesoCache[id] = variable(name, {[tag]: def + step / 20 * (step < 0 ? def - min : max - def)});
}
function paintCell(cv, loops, kind, note, reg) {
  const g = cv.getContext("2d"), [x0, y0, x1, y1] = bounds(loops), k = Math.min(0.56, 328 / Math.max(x1 - x0, y1 - y0));
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
  g.setTransform(k, 0, 0, k, cv.width / 2, cv.height / 2);
  paintGlyph(g, loops, FIGMA_FORMS[note + "_" + reg + "_original"][4], ...colors(kind, note, reg));
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-atop";
  g.fillStyle = g.createPattern(grain, "repeat"); g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = "source-over";
}
function axisRow(rows, kind, register, cells, axis) {
  const two = axis.ends.length === 2, stepOf = i => two ? i * 20 : (i - 1) * 20;
  rows.insertAdjacentHTML("beforeend", `<h3>${axis.name}</h3><div class="peso-titulo">${axis.ends.map(e => `<button type="button">${e}</button>`).join("")}<input type="range" min="${two ? 0 : -20}" max="20" value="0" aria-label="${axis.name}, de ${axis.ends[0]} a ${axis.ends[axis.ends.length - 1]}"></div><div class="fila-glifos"></div>`);
  const row = {el: rows.lastElementChild, title: rows.lastElementChild.previousElementSibling, axis, two, stepOf, kind, register, visible: false, cells: [], sig: ""};
  for (const note of NOTAS) {
    const button = document.createElement("button"), cv = document.createElement("canvas");
    button.type = "button"; button.className = "glifo"; cv.width = cv.height = 340; button.dataset.nota = note; button.dataset.eje = axis.tag;
    button.append(cv); button.insertAdjacentHTML("beforeend", `<span>${cap(note)}</span>`);
    button.setAttribute("aria-label", `${cap(note)} ${kind}, ${axis.name}`);
    button.onclick = () => openFicha(kind, note, register(), "original");
    row.el.append(button);
    row.cells.push({note, cv});
  }
  cells.push({button: row.el, show: () => { row.sig = ""; }});
  row.marks = [...row.title.querySelectorAll("button")];
  row.slider = row.title.querySelector("input");
  row.manual = null;                                           /* lo elegido a mano manda hasta que la fila sale de pantalla */
  row.slider.oninput = () => { row.manual = +row.slider.value; };
  row.marks.forEach((b, i) => b.onclick = () => { row.manual = stepOf(i); });
  new IntersectionObserver(e => { row.visible = e[0].isIntersecting; if (!row.visible) row.manual = null; }, {rootMargin: "100px"}).observe(row.el);
  pesoRows.push(row);
}
function weightAt(el) {                                       /* lo mueve el usuario al desplazarse: abajo fino, arriba grueso */
  const box = el.getBoundingClientRect(), p = (innerHeight * 0.8 - (box.top + box.height / 2)) / (innerHeight * 0.55);
  return Math.max(0, Math.min(1, p)) * 2 - 1;
}
function animateRows() {
  for (const row of pesoRows) {
    if (!row.visible || $("ficha").open) continue;
    const at = weightAt(row.el), step = row.manual ?? Math.round((row.two ? (at + 1) / 2 : at) * 20), reg = row.register(), sig = reg + step;
    if (sig === row.sig) continue;
    row.sig = sig;
    for (const {note, cv} of row.cells) paintCell(cv, axisLoops(note + "_" + reg, row.axis.tag, step), row.kind, note, reg);
    row.marks.forEach((b, i) => b.classList.toggle("on", step === row.stepOf(i)));
    row.slider.value = step;
  }
}

/* ---------- la ficha de un glifo: ejes como en FontLab ---------- */
const AXES = ["peso", "expansion", "anchura", "alteracion", "duracion"];
const TAGS = ["wght", "EXPN", "wdth", "ALTR", "DURA"];
const RANGE = TAGS.map(t => FL_AXES.find(a => a[0] === t));
const sliders = AXES.map($), now = RANGE.map(r => r[2]);          /* now: valores que se ven, persiguen a los mandos */
const playing = new Map();                                     /* eje -> momento en que empezo a moverse */
function choose() {
  key = $("nota").value + "_" + $("registro").value;
  $("ficha-titulo").textContent = `${cap($("nota").value)} ${$("registro").value}`;
  drawn = "";
}
const big = $("grande"), bg = big.getContext("2d");
let drawn = "";
function draw() {
  const sig = key + $("caracter").value + now.map(v => v.toFixed(1)).join();
  if (sig === drawn) return;
  drawn = sig;
  const loops = variable(key, Object.fromEntries(TAGS.map((t, i) => [t, now[i]]))), [x0, y0, x1, y1] = bounds(loops);
  const k = Math.min(big.width / 1160, big.width * 0.94 / (x1 - x0), big.height * 0.94 / (y1 - y0));
  bg.setTransform(1, 0, 0, 1, 0, 0);
  bg.clearRect(0, 0, big.width, big.height);
  bg.setTransform(k, 0, 0, k, big.width / 2, big.height / 2);
  paintGlyph(bg, loops, FIGMA_FORMS[key + "_original"][4], ...colors($("caracter").value, $("nota").value, $("registro").value));
}
function play(i, on) {
  const [, min, def, max] = RANGE[i], v = +sliders[i].value;
  const unit = v < def ? (v - def) / (def - min) : (v - def) / (max - def || 1);
  if (on) playing.set(i, performance.now() - (def === min ? Math.acos(1 - 2 * unit) : Math.asin(unit)) * 900); else playing.delete(i);
  const b = document.querySelector(`[data-eje="${AXES[i]}"]`);
  b.setAttribute("aria-pressed", on); b.textContent = on ? "❚❚" : "▶";
  const all = playing.size === AXES.length;
  $("mover").setAttribute("aria-pressed", all); $("mover").textContent = all ? "Parar todo" : "Animar todo";
}
function stop() { AXES.forEach((_, i) => play(i, false)); }
function frame(time) {
  animateRows();
  if ($("ficha").open && key) {
    for (const [i, t0] of playing) {
      const [, min, def, max] = RANGE[i], phase = (time - t0) / 900, wave = Math.sin(phase);
      sliders[i].value = Math.round(def === min ? min + (1 - Math.cos(phase)) / 2 * (max - min) : def + wave * (wave < 0 ? def - min : max - def));
    }
    sliders.forEach((s, i) => {
      now[i] += (s.value - now[i]) * 0.2;
      if (Math.abs(s.value - now[i]) < 0.5) now[i] = +s.value;
      $(AXES[i] + "-v").textContent = s.value;
    });
    draw();
  }
  requestAnimationFrame(frame);
}
function openFicha(kind, note, reg, variant) {
  $("nota").value = note; $("registro").value = reg; $("caracter").value = kind;
  stop();
  const [tag, end] = Object.entries(ENDS[variant] || {})[0] || [];
  sliders.forEach((s, i) => { s.value = now[i] = RANGE[i][2]; });
  if (tag) sliders[TAGS.indexOf(tag)].value = end;             /* entra animandose hasta la variante pulsada */
  if (!$("ficha").open) { $("ficha").showModal(); history.pushState({ficha: 1}, ""); }
  document.body.style.overflow = "hidden";
  choose();
}
function move(dir) {                                           /* glifo anterior o siguiente de la escala */
  const i = REG.indexOf($("registro").value) * 7 + NOTAS.indexOf($("nota").value), j = (i + dir + 21) % 21;
  $("registro").value = REG[Math.floor(j / 7)]; $("nota").value = NOTAS[j % 7];
  choose();
}
$("nota").innerHTML = NOTAS.map(n => `<option value="${n}">${cap(n)}</option>`).join("");
$("nota").onchange = $("registro").onchange = choose;
sliders.forEach((s, i) => s.addEventListener("input", () => play(i, false)));
document.querySelectorAll("[data-eje]").forEach((b, i) => b.onclick = () => play(i, !playing.has(i)));
$("mover").onclick = () => { const on = playing.size !== AXES.length; AXES.forEach((_, i) => play(i, on)); };
$("reset").onclick = () => { stop(); sliders.forEach((s, i) => s.value = RANGE[i][2]); };
$("anterior").onclick = () => move(-1);
$("siguiente").onclick = () => move(1);
$("cerrar").onclick = () => history.back();
$("ficha").addEventListener("cancel", e => { e.preventDefault(); history.back(); });
/* ---------- capitulos: en que caracter se esta al bajar ---------- */
const chapters = document.querySelector(".capitulos");
function chapter() {
  const line = chapters.getBoundingClientRect().bottom + 90;
  const now = [...document.querySelectorAll(".glifos")].filter(s => s.getBoundingClientRect().top < line).pop()?.dataset.kind || "";
  if (chapters.dataset.actual === now) return;
  chapters.dataset.actual = now;
  for (const a of chapters.children) a.setAttribute("aria-current", a.dataset.kind === now);
}
addEventListener("scroll", chapter, {passive: true});
chapter();
addEventListener("popstate", () => { $("ficha").close(); document.body.style.overflow = ""; stop(); });
requestAnimationFrame(frame);
wear(document.querySelector(".fin"), ["alegre", "triste", "tensa"].map(k => FIGMA_COLORS[k].DO_grave[0]).concat(NEUTRA[0][0]));
wear(document.querySelector(".colores"), ["alegre", "triste", "tensa"].map(k => FIGMA_COLORS[k].DO_grave[0]).concat(NEUTRA[0][0]));
