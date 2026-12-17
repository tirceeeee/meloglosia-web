/* Como suena cada glifo: al pasar por encima se oye su nota (grave = octava 3, medio = 4, agudo = 5). El navegador
   solo deja sonar despues de un primer clic, por eso el boton de sonido. */
(() => {
  const SEMI = {DO: 0, RE: 2, MI: 4, FA: 5, SOL: 7, LA: 9, SI: 11};
  let ctx = null, activo = true, ultimo = "", cuando = 0, tope = null, vuelta = 0;
  const boton = document.createElement("button");
  boton.type = "button"; boton.className = "sonido";
  const listo = () => ctx && ctx.state === "running";
  try { activo = localStorage.getItem("silencio") !== "si"; } catch (e) {}   /* se recuerda la eleccion */
  boton.innerHTML = '<canvas width="72" height="72" aria-hidden="true"></canvas><span></span>';
  const icono = boton.firstChild, rotulo = boton.lastChild, ig = icono.getContext("2d");
  /* el icono es un glifo de la tipografia: el de la nota que suena, con sus colores; en silencio, gris y tachado */
  function dibuja([nota, alt, reg] = ["DO", 0, "medio"]) {
    const loops = variable(nota + "_" + reg, alt ? {ALTR: alt > 0 ? 1000 : 0} : {}), [x0, y0, x1, y1] = bounds(loops), k = 60 / Math.max(x1 - x0, y1 - y0);
    ig.setTransform(1, 0, 0, 1, 0, 0); ig.clearRect(0, 0, 72, 72);
    ig.setTransform(k, 0, 0, k, 36, 36);
    const tono = activo ? colors("alegre", nota, reg) : ["#a5a29b", "#8a877f"];
    paintGlyph(ig, loops, FIGMA_FORMS[nota + "_" + reg + "_original"][4], ...tono);
    ig.setTransform(1, 0, 0, 1, 0, 0);
    if (!activo) { ig.strokeStyle = "#070707"; ig.lineWidth = 5; ig.lineCap = "round"; ig.beginPath(); ig.moveTo(12, 60); ig.lineTo(60, 12); ig.stroke(); }
  }
  const pinta = () => {
    rotulo.textContent = !activo ? "Silencio" : listo() ? "Sonido" : "Haz clic para oír";
    boton.setAttribute("aria-pressed", !activo);
    boton.setAttribute("aria-label", activo ? "Silenciar la web" : "Activar el sonido de la web");
    boton.classList.remove("suena");
    dibuja();
  };
  function despierta() {                                       /* vale cualquier clic o tecla en la pagina */
    if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); ctx.onstatechange = pinta; }
    if (ctx.state !== "running") ctx.resume().then(pinta);
  }
  let estaba = false;                                          /* si ya sonaba antes de este clic */
  for (const tipo of ["pointerdown", "keydown", "touchend"])
    addEventListener(tipo, () => { if (tipo !== "touchend") estaba = listo(); despierta(); }, true);
  boton.onclick = () => {
    despierta();
    activo = estaba || !activo ? !activo : true;               /* el primer clic enciende; los siguientes apagan y encienden */
    estaba = true; pinta();
    try { localStorage.setItem("silencio", activo ? "no" : "si"); } catch (e) {}
    if (activo) ctx.resume().then(() => sonar("DO", 0, "medio"));
  };
  pinta(); document.querySelector(".head nav").append(boton);

  /* fuerza: 0 a 1; largo: segundos */
  function sonar(note, alt, reg, fuerza = 0.5, largo = 0.9) {
    if (!activo || !ctx || ctx.state !== "running") return;
    const marca = note + alt + reg + fuerza + largo;
    if (marca === ultimo && ctx.currentTime - cuando < 0.15) return;
    ultimo = marca; cuando = ctx.currentTime;
    const midi = 12 * (4 + REG.indexOf(reg)) + SEMI[note] + alt, hz = 440 * 2 ** ((midi - 69) / 12), t = ctx.currentTime;
    const salida = ctx.createGain();
    salida.gain.setValueAtTime(0.0001, t);
    salida.gain.exponentialRampToValueAtTime(0.2 + 0.55 * fuerza, t + 0.015);
    salida.gain.exponentialRampToValueAtTime(0.0001, t + largo);
    if (!tope) { tope = ctx.createDynamicsCompressor(); tope.connect(ctx.destination); }   /* fuerte sin distorsionar */
    salida.connect(tope);
    dibuja([note, alt, reg]); boton.classList.add("suena");
    rotulo.textContent = note[0] + note.slice(1).toLowerCase() + (alt > 0 ? "♯" : alt < 0 ? "♭" : "") + " " + reg;
    clearTimeout(vuelta); vuelta = setTimeout(pinta, 1200);
    for (const [veces, parte, tipo] of [[1, 1, "triangle"], [2, 0.45, "sine"], [3, 0.2, "sine"]]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = tipo; o.frequency.value = hz * veces; g.gain.value = parte;
      o.connect(g); g.connect(salida); o.start(t); o.stop(t + largo + 0.05);
    }
  }
  window.sonar = sonar;

  function deBoton(b) {                                        /* un glifo de las escalas */
    const reg = b.closest(".glifos").querySelector('.registros button[aria-pressed="true"]').textContent.toLowerCase();
    let alt = +b.dataset.alt || 0, fuerza = 0.5, largo = 0.9;
    const eje = b.dataset.eje;
    if (eje) {                                                  /* en las filas animadas suena como se ve */
      const v = b.parentElement.previousElementSibling.querySelector("input").value / 20;
      if (eje === "wght") fuerza = 0.5 + v / 2;
      if (eje === "DURA") largo = 0.35 + 1.8 * v;
      if (eje === "ALTR") alt = Math.round(v);
    }
    sonar(b.dataset.nota, alt, reg, fuerza, largo);
  }
  const buscar = e => e.target.closest && e.target.closest(".glifo[data-nota]");
  document.addEventListener("pointerover", e => { const b = buscar(e); if (b && !b.contains(e.relatedTarget)) deBoton(b); });
  document.addEventListener("focusin", e => { const b = buscar(e); if (b) deBoton(b); });
})();
