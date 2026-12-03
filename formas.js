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
