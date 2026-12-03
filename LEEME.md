# MELOGLOSIA - web en directo

Tipografia musical que escribe un glifo por cada nota que suena.

## Abrir
Doble clic en `Abrir MELOGLOSIA.bat` (usa el Python que trae FontLab) y deja abierta la ventana negra.
La pagina queda en http://localhost:8766/

## Archivos
| Archivo | Que contiene |
|---|---|
| index.html | botones, controles y cajas |
| estilos.css | aspecto: colores de la pagina, tamanos, disposicion |
| app.js | funcionamiento |
| glifos.js | formas de los 21 glifos (generado desde FontLab) |

## Donde tocar cada cosa en app.js
| Quiero cambiar... | Buscar |
|---|---|
| rangos y ajustes de cada instrumento | `const PROFILES` |
| forma y variables del glifo | `function outline` y `function makeNote` |
| duracion sin fin | `function build` |
| deteccion de una nota / de varias | `function detectPitch` / `function detectChord` |
| filtro de voz hablada | `const SPEECH` |
| alegre, triste o tensa | `function judge` |
| melodias de prueba | `const DEMO` y `const MOODS` |

Los tres colores por defecto estan en index.html (`cAlegre`, `cTriste`, `cTensa`).

## Variables
Nota -> forma · Octava -> grave/medio/agudo · Sostenido/bemol -> alteracion ·
Volumen -> peso y expansion · Ritmo -> anchura · Duracion -> alargamiento · Caracter -> color

## Pendiente
- La voz hablada todavia se cuela con el microfono.
