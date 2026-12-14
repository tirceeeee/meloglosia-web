/* MELOGLOSIA - formas: la usan la web en directo y la pagina de comparacion */
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const PAIRS = {"Contracted Light":["Expansion Contracted","Weight Light"],"Contracted Heavy":["Expansion Contracted","Weight Heavy"],
               "Narrow Light":["Width Narrow","Weight Light"],"Narrow Heavy":["Width Narrow","Weight Heavy"]};
/* ---------- forma: la misma interpolacion entre masters que hace la fuente ---------- */
function outline(name, wdth, wght, expn, alt) {
  const C = D[name].c;
  const s = {"Width Narrow":Math.max(0,(100-wdth)/25), "Width Wide":Math.max(0,(wdth-100)/25),
             "Weight Light":Math.max(0,(400-wght)/300), "Weight Heavy":Math.max(0,(wght-400)/500),
             "Expansion Contracted":Math.max(0,(500-expn)/500), "Expansion Expanded":Math.max(0,(expn-500)/500),
             "Flat":Math.max(0,-alt), "Sharp":Math.max(0,alt)};
  return C.Regular.map((base, ci) => {
    const v = base.slice();
    for (const m in s) if (s[m]) { const t = C[m][ci]; for (let i = 0; i < v.length; i++) v[i] += (t[i] - base[i]) * s[m]; }
    for (const m in PAIRS) {
      const [a, b] = PAIRS[m], f = s[a] * s[b];
      if (f) for (let i = 0; i < v.length; i++) v[i] += (C[m][ci][i] - C[a][ci][i] - C[b][ci][i] + base[i]) * f;
    }
    return v;
  });
}
/* curvas -> puntos (y hacia abajo) */
function flatten(v) {
  const n = v.length / 6, out = [];
  for (let i = 0; i < n; i++) {
    const k = i * 6, j = ((i + 1) % n) * 6;
    const x0 = v[k], y0 = 526 - v[k+1], x1 = v[k+2], y1 = 526 - v[k+3], x2 = v[k+4], y2 = 526 - v[k+5], x3 = v[j], y3 = 526 - v[j+1];
    const len = Math.hypot(x1-x0,y1-y0) + Math.hypot(x2-x1,y2-y1) + Math.hypot(x3-x2,y3-y2);
    const m = clamp(Math.ceil(len / 7), 3, 60);
    for (let q = 0; q < m; q++) {
      const t = q / m, u = 1 - t;
      out.push([u*u*u*x0 + 3*u*u*t*x1 + 3*u*t*t*x2 + t*t*t*x3, u*u*u*y0 + 3*u*u*t*y1 + 3*u*t*t*y2 + t*t*t*y3]);
    }
  }
  return out;
}
/* ---------- limpieza: quita bultos y temblores del contorno ---------- */
/* reparte puntos a la misma distancia */
function resample(pts, step) {
  const L = [0];
  for (let i = 1; i <= pts.length; i++) {
    const p = pts[i - 1], q = pts[i % pts.length];
    L.push(L[i - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const total = L[pts.length], n = Math.max(12, Math.round(total / step)), out = [];
  for (let i = 0, j = 0; i < n; i++) {
    const s = total * i / n;
    while (L[j + 1] < s) j++;
    const p = pts[j], q = pts[(j + 1) % pts.length], u = (s - L[j]) / ((L[j + 1] - L[j]) || 1);
    out.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u]);
  }
  return out;
}
/* promedia cada punto con sus vecinos (campana de Gauss) */
function blur(p, s) {
  const n = p.length, r = Math.min(Math.ceil(s * 3), Math.floor(n / 3)), weights = [];
  let sum = 0;
  for (let k = -r; k <= r; k++) { const w = Math.exp(-k * k / (2 * s * s)); weights.push(w); sum += w; }
  return p.map((_, i) => {
    let x = 0, y = 0;
    for (let k = -r; k <= r; k++) { const q = p[(i + k + n) % n], w = weights[k + r]; x += q[0] * w; y += q[1] * w; }
    return [x / sum, y / sum];
  });
}
/* quita las irregularidades pequenas sin adelgazar: promedia y despues devuelve
   al contorno la parte grande de lo que se habia perdido (dos veces) */
function soften(pts, sigma) {
  const step = 5, p = resample(pts, step), s = sigma / step;
  let q = blur(p, s);
  for (let pass = 0; pass < 2; pass++) {
    const lost = blur(p.map((v, i) => [v[0] - q[i][0], v[1] - q[i][1]]), s);
    q = q.map((v, i) => [v[0] + lost[i][0], v[1] + lost[i][1]]);
  }
  return q;
}
/* amount: 0 = como en FontLab, 100 = maxima regularidad. Se adapta al tamano del glifo. */
function clean(polys, amount) {
  if (!amount) return polys;
  let x0 = 1e9, x1 = -1e9;
  for (const pl of polys) for (const p of pl) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  const sigma = amount * 0.92 * clamp((x1 - x0) / 584, 0.6, 1.2);
  return polys.map(pl => soften(pl, sigma));
}

/* ---------- version 2: bloques ----------
   La misma forma, mas gruesa, encajada en una caja casi cuadrada, con los huecos
   pequenos cerrados y los bordes muy redondeados (igual que en Figma, version 2). */
const BLOCK = {
  low:  {wght: 250, expn: 450, grow: 5,  close: 18, round: 22},
  mid:  {wght: 550, expn: 650, grow: 8,  close: 18, round: 22},
  high: {wght: 900, expn: 1000, grow: 14, close: 20, round: 24},
  box: [450, 450],            /* tamano del bloque (igual que en Figma) */
  q: 0.3                      /* resolucion de calculo: pixeles por unidad */
};
const blockBase = {}, blockCache = new Map();
/* difuminado rapido (tres pasadas de caja ~ gaussiano) sobre una matriz de 0..1 */
function boxBlur(a, W, H, sigma) {
  const r = Math.max(1, Math.round(sigma * 0.9)), tmp = new Float32Array(a.length);
  let src = a, dst = tmp;
  for (let pass = 0; pass < 3; pass++) {
    for (let j = 0; j < H; j++) {                       /* horizontal */
      let acc = 0, row = j * W;
      for (let i = -r; i <= r; i++) acc += src[row + Math.min(W - 1, Math.max(0, i))];
      for (let i = 0; i < W; i++) { dst[row + i] = acc / (2 * r + 1); acc += src[row + Math.min(W - 1, i + r + 1)] - src[row + Math.max(0, i - r)]; }
    }
    [src, dst] = [dst, src];
    for (let i = 0; i < W; i++) {                       /* vertical */
      let acc = 0;
      for (let j = -r; j <= r; j++) acc += src[Math.min(H - 1, Math.max(0, j)) * W + i];
      for (let j = 0; j < H; j++) { dst[j * W + i] = acc / (2 * r + 1); acc += src[Math.min(H - 1, j + r + 1) * W + i] - src[Math.max(0, j - r) * W + i]; }
    }
    [src, dst] = [dst, src];
  }
  return src === a ? Float32Array.from(src) : src;
}
const cutAt = (a, lv) => { for (let i = 0; i < a.length; i++) a[i] = a[i] > lv ? 1 : 0; return a; };
function blockTrace(a, W, H) {
  const v = (i, j) => a[j * W + i], L = 0.5, pt = {}, link = {};
  const hk = (i, j) => { const k = "h" + i + "," + j; if (!(k in pt)) { const p = v(i, j), q = v(i + 1, j); pt[k] = [i + (L - p) / (q - p), j]; } return k; };
  const vk = (i, j) => { const k = "v" + i + "," + j; if (!(k in pt)) { const p = v(i, j), q = v(i, j + 1); pt[k] = [i, j + (L - p) / (q - p)]; } return k; };
  const seg = (p, q) => { (link[p] = link[p] || []).push(q); (link[q] = link[q] || []).push(p); };
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) {
    const code = (v(i, j) > L) * 8 + (v(i + 1, j) > L) * 4 + (v(i + 1, j + 1) > L) * 2 + (v(i, j + 1) > L);
    if (!code || code === 15) continue;
    const t = () => hk(i, j), r = () => vk(i + 1, j), b = () => hk(i, j + 1), l = () => vk(i, j);
    switch (code) { case 1: case 14: seg(l(), b()); break; case 2: case 13: seg(b(), r()); break; case 3: case 12: seg(l(), r()); break; case 4: case 11: seg(t(), r()); break; case 6: case 9: seg(t(), b()); break; case 7: case 8: seg(l(), t()); break; case 5: seg(l(), t()); seg(b(), r()); break; case 10: seg(t(), r()); seg(l(), b()); break; }
  }
  const used = new Set(), loops = [];
  for (const s in link) { if (used.has(s)) continue; const loop = []; let prev = null, cur = s; while (cur && !used.has(cur)) { used.add(cur); loop.push(pt[cur]); const nx = link[cur].find(n => n !== prev && !used.has(n)); prev = cur; cur = nx; } if (loop.length > 6) loops.push(loop); }
  return loops;
}
const IN_WORKER = typeof document === "undefined";      /* este archivo tambien lo carga bloques-worker.js */
const blockCanvas = IN_WORKER ? new OffscreenCanvas(1, 1) : document.createElement("canvas"), blockCtx = blockCanvas.getContext("2d", {willReadFrequently: true});
let blockMiss = 0;      /* sin trabajador: bloques nuevos calculados en este cuadro (solo se permite uno) */
const blockLast = {}, blockPending = new Set();
/* las variables de la web llevadas a las variantes de Figma (version 2):
   estrecho 80 / ancho 145, fino -300 / grueso +300, contraido 0 / expandido 1000 */
function blockKeyOf(name, wdth, wght, expn, alt) {
  const st = BLOCK[name.split(".")[1]];
  const w2 = 115 + (wdth - 100) * (wdth < 100 ? 1.4 : 1.2);
  const g2 = clamp(st.wght + (wght - 400) * (wght < 400 ? 1 : 0.6), 100, 900);
  const e2 = expn < 500 ? st.expn * expn / 500 : st.expn + (1000 - st.expn) * (expn - 500) / 500;
  /* el alargamiento L no entra en la clave: el bloque se calcula una vez y luego se estira desplazando su mitad derecha */
  const key = [name, Math.round(w2 / 2), Math.round(g2 / 24), Math.round(e2 / 24), Math.round(alt * 10)].join("|");
  return {name, w2, g2, e2, alt, key};
}
/* trabajador: los bloques se calculan en segundo plano, asi la reproduccion no se frena */
const blockWorker = (() => { if (IN_WORKER) return null; try { const w = new Worker("bloques-worker.js"); w.onmessage = e => { const {key, name, hit} = e.data; blockPending.delete(key); if (blockCache.size > 400) blockCache.delete(blockCache.keys().next().value); blockCache.set(key, hit); blockLast[name] = hit; if (typeof sceneVersion !== "undefined") sceneVersion++; }; w.onerror = () => { blockWorkerOk = false; }; return w; } catch (err) { return null; } })();
let blockWorkerOk = true;
/* entre los bloques ya calculados de este glifo, el de anchura, peso, expansion y alteracion mas parecidos */
function blockClosest(p) {
  const want = p.key.split("|");
  let best = null, dist = 1e9;
  for (const [key, hit] of blockCache) {
    const k = key.split("|");
    if (k[0] !== want[0]) continue;
    const d = Math.abs(k[1] - want[1]) / 6 + Math.abs(k[2] - want[2]) / 8 + Math.abs(k[3] - want[3]) / 10 + Math.abs(k[4] - want[4]) * 2;
    if (d < dist) { dist = d; best = hit; }
  }
  return best;
}
function blockAsk(p) {
  if (blockPending.has(p.key)) return;
  blockPending.add(p.key);
  blockWorker.postMessage(p);
}
/* se calculan antes los bloques de cada glifo con valores normales: sirven de forma provisional */
function blockWarm() {
  if (!blockWorker) return;
  for (const name of Object.keys(D)) if (BLOCK[name.split(".")[1]]) blockAsk(blockKeyOf(name, 100, 500, 500, 0));
}
/* poligonos del bloque, ya con el alargamiento L incluido. Devuelve null si todavia no hay ninguna forma que usar */
function blockPolys(name, wdth, wght, expn, alt, L, force) {
  const p = blockKeyOf(name, wdth, wght, expn, alt);
  let hit = blockCache.get(p.key);
  if (hit) blockLast[name] = hit;
  else if (blockWorker && blockWorkerOk) {
    blockAsk(p);
    if (!force) return null;                        /* la nota conserva la forma que ya tiene hasta que llegue la exacta: nunca se cambia por la de otra */
    hit = blockClosest(p) || blockCompute(p);       /* al nacer: la variante ya calculada que mas se parece */
  } else {
    if (blockMiss >= 1 && !force) return null;
    blockMiss++;
    hit = blockCompute(p);
  }
  if (!hit) return null;
  if (!L) return hit.loops;
  const sh = L * hit.ax;
  return hit.loops.map(loop => loop.map(([x, y]) => [x > hit.cutX ? x + sh : x, y]));
}
function blockCompute(p) {
  const {name, w2, g2, e2, alt, key} = p, st = BLOCK[name.split(".")[1]], q = BLOCK.q;
  if (!blockBase[name]) {                          /* tamano del glifo sin variar: fija la escala */
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const pl of clean(outline(name, 115, st.wght, st.expn, 0).map(flatten), 65)) for (const [x, y] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    blockBase[name] = {cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, ax: BLOCK.box[0] / (x1 - x0), ay: BLOCK.box[1] / (y1 - y0)};
  }
  const b = blockBase[name];
  let polys = clean(outline(name, w2, g2, e2, alt).map(flatten), 65);   /* misma limpieza que en Figma */
  let x0 = 1e9, x1 = -1e9;
  for (const pl of polys) for (const [x] of pl) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  const cut = x0 + D[name].cut * (x1 - x0);
  const cutX = b.cx + (cut - b.cx) * b.ax;
  polys = polys.map(pl => pl.map(([x, y]) => [b.cx + (x - b.cx) * b.ax, b.cy + (y - b.cy) * b.ay]));
  let X0 = 1e9, X1 = -1e9, Y0 = 1e9, Y1 = -1e9;
  for (const pl of polys) for (const [x, y] of pl) { X0 = Math.min(X0, x); X1 = Math.max(X1, x); Y0 = Math.min(Y0, y); Y1 = Math.max(Y1, y); }
  const k = q, m = Math.ceil((st.grow + st.close + st.round) * k * 2.2) + 4;   /* margen en pixeles */
  const W = Math.ceil((X1 - X0) * q + 2 * m), H = Math.ceil((Y1 - Y0) * q + 2 * m);
  blockCanvas.width = W; blockCanvas.height = H;
  const x = blockCtx;
  x.fillStyle = "#fff"; x.setTransform(q, 0, 0, q, m - X0 * q, m - Y0 * q);
  x.beginPath();
  for (const pl of polys) { pl.forEach(([px, py], i) => i ? x.lineTo(px, py) : x.moveTo(px, py)); x.closePath(); }
  x.fill("nonzero"); x.setTransform(1, 0, 0, 1, 0, 0);
  const px = x.getImageData(0, 0, W, H).data;
  let a = new Float32Array(W * H);
  for (let i = 0; i < a.length; i++) a[i] = px[i * 4 + 3] / 255;
  a = cutAt(boxBlur(a, W, H, st.grow * k), 30 / 255);                /* engorda */
  a = cutAt(boxBlur(a, W, H, st.close * k), 20 / 255);               /* cierra huecos pequenos */
  a = cutAt(boxBlur(a, W, H, st.close * k), 235 / 255);
  a = cutAt(boxBlur(a, W, H, st.round * k), 0.5);                    /* redondea */
  a = boxBlur(a, W, H, st.round * k * 0.5);
  const out = blockTrace(a, W, H).map(loop => loop.map(([u, v]) => [(u - m) / q + X0, (v - m) / q + Y0]));
  const hit = {loops: out, cutX, ax: b.ax};
  if (!IN_WORKER) {
    if (blockCache.size > 400) blockCache.delete(blockCache.keys().next().value);
    blockCache.set(key, hit);
  }
  return hit;
}
