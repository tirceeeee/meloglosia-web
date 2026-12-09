/* Calcula los bloques (formas de la version 2) en segundo plano para que la reproduccion no se frene.
   Usa los mismos archivos que la pagina: glifos.js (las formas) y formas.js (el calculo). */
importScripts("glifos.js", "formas.js");
onmessage = e => {
  const p = e.data;
  postMessage({key: p.key, name: p.name, hit: blockCompute(p)});
};
