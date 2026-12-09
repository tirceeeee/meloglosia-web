/* Interfaz del diseño de Figma: desplegable de instrumento, boton reproducir/pausa, sensibilidad y mas opciones.
   Usa los mismos elementos que app.js (instr, sens, mic, file, stop, clear...), asi que la logica no cambia. */
(function () {
  const $ = id => document.getElementById(id);

  /* ---- instrumento: lista de pastillas ---- */
  const list = $("instrList"), btn = $("instrBtn");
  const short = t => t.replace(/\s*\/\s*/g, "/").replace(/^Piano\/teclado$/, "Piano").replace(/^Saxo\/trompeta\/clarinete$/, "Saxo/Clarinete");
  for (const o of $("instr").options) {
    const b = document.createElement("button");
    b.type = "button"; b.dataset.key = o.value; b.textContent = short(o.textContent); b.setAttribute("role", "option");
    b.onclick = () => { $("instr").value = o.value; $("instr").onchange(); mark(); close(); };
    list.append(b);
  }
  const mark = () => list.querySelectorAll("button").forEach(b => b.classList.toggle("sel", b.dataset.key === $("instr").value));
  const close = () => { list.classList.remove("open"); btn.setAttribute("aria-expanded", "false"); };
  btn.onclick = e => { e.stopPropagation(); mark(); const open = list.classList.toggle("open"); btn.setAttribute("aria-expanded", open); };
  document.addEventListener("click", e => { if (!list.contains(e.target)) close(); if (!$("more").contains(e.target) && e.target !== $("moreBtn")) closeMore(); });

  /* ---- reproducir / pausa ---- */
  const PLAY = '<svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="#1c1a1f" stroke-width="2.6" stroke-linejoin="round"><path d="M7 4.5v21l18-10.5z"/></svg>';
  const PAUSE = '<svg width="26" height="30" viewBox="0 0 26 30" fill="none" stroke="#1c1a1f" stroke-width="3.2" stroke-linecap="round"><path d="M7 4v22M19 4v22"/></svg>';
  const pp = $("pp");
  let last = null, shown = null;
  $("mic").addEventListener("click", () => { last = "mic"; });
  $("file").addEventListener("change", e => { if (e.target.files[0]) last = e.target.files[0]; });
  pp.onclick = () => {
    if (running) { $("stop").click(); return; }      /* «Parar» de app.js, oculto: pausa */
    if (last && last !== "mic") playFile(last); else $("mic").click();
  };
  function refresh() {
    const on = !!running;
    if (on !== shown) { shown = on; pp.innerHTML = on ? PAUSE : PLAY; pp.setAttribute("aria-label", on ? "Pausa" : "Reproducir"); }
    const sens = $("sens"); sens.style.setProperty("--p", ((sens.value - sens.min) / (sens.max - sens.min) * 100) + "%");
    mark();
  }
  setInterval(refresh, 150); refresh();
  $("sens").addEventListener("input", refresh);        /* el color sigue al deslizador al instante */

  /* ---- tamaño: el diseño es de 1728 px de ancho; en pantallas mas estrechas se reduce todo en proporcion
     (los margenes y la fila de botones quedan como en el prototipo). Por debajo de 1280 px los botones se reordenan en filas. ---- */
  function fit() {
    const w = window.innerWidth, s = w >= 1280 && w < 1728 ? w / 1728 : 1;
    document.documentElement.style.setProperty("--s", s);
  }
  window.addEventListener("resize", fit); fit();
  /* texto de ayuda: en el movil las notas caen de arriba hacia abajo */
  const hint = $("hint"), hintText = hint.innerHTML;
  function hintDir() { hint.innerHTML = window.innerWidth <= 700 ? hintText.replace("de izquierda a derecha", "de arriba hacia abajo") : hintText; }
  window.addEventListener("resize", hintDir); hintDir();

  /* ---- mas opciones ---- */
  const more = $("more");
  function closeMore() { more.classList.remove("open"); $("moreBtn").setAttribute("aria-expanded", "false"); }
  $("moreBtn").onclick = e => { e.stopPropagation(); const open = more.classList.toggle("open"); $("moreBtn").setAttribute("aria-expanded", open); };
  more.addEventListener("click", e => { if (e.target.closest(".row button")) closeMore(); });

  /* mapa de la lente: 0,5 = sin desplazamiento; en los bordes empuja el contenido hacia fuera, como un cristal grueso */
  (function () {
    const N = 128, c = document.createElement("canvas"); c.width = c.height = N;
    const x = c.getContext("2d"), img = x.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = (i + .5) / N * 2 - 1, v = (j + .5) / N * 2 - 1, k = (j * N + i) * 4;
      const f = t => Math.sign(t) * Math.pow(Math.abs(t), 4);
      img.data[k] = 128 + 127 * f(u); img.data[k + 1] = 128 + 127 * f(v); img.data[k + 2] = 128; img.data[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    $("lensMap").setAttribute("href", c.toDataURL("image/png"));
  })();

  /* grano del efecto de lava: se dibuja una sola vez como baldosa (antes se recalculaba en cada cuadro) */
  (function () {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d"), img = x.createImageData(256, 256);
    let s = 4; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const n = new Float32Array(256 * 256); for (let i = 0; i < n.length; i++) n[i] = (rnd() + rnd()) / 2;
    for (let y = 0; y < 256; y++) for (let X = 0; X < 256; X++) {
      const v = (n[y * 256 + X] * 2 + n[y * 256 + (X + 1) % 256] + n[((y + 1) % 256) * 256 + X]) / 4;
      const a = 0.6 * Math.max(0, Math.min(1, 0.6 - 1.1 * v)), k = (y * 256 + X) * 4;
      img.data[k] = 26; img.data[k + 1] = 26; img.data[k + 2] = 31; img.data[k + 3] = Math.round(a * 255);
    }
    x.putImageData(img, 0, 0);
    $("grainTile").setAttribute("href", c.toDataURL("image/png"));
  })();
})();
