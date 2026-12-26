/* Niveles incluidos en el juego, en el orden en que se juegan: de menor a mayor dificultad.
   Cada uno es un archivo de src/levels, con el mismo formato que descarga el editor. */
import { normalizeLevel } from './level.js';
import primeraPlaza from '../levels/primera-plaza.json' with { type: 'json' };
import enEspiga from '../levels/en-espiga.json' with { type: 'json' };
import callejon from '../levels/callejon.json' with { type: 'json' };
import bateria from '../levels/bateria.json' with { type: 'json' };
import muros from '../levels/muros.json' with { type: 'json' };
import zigzag from '../levels/zigzag.json' with { type: 'json' };
import campoDeConos from '../levels/campo-de-conos.json' with { type: 'json' };
import paralelo from '../levels/paralelo.json' with { type: 'json' };
import columnas from '../levels/columnas.json' with { type: 'json' };
import garaje from '../levels/garaje.json' with { type: 'json' };
import espigaInvertida from '../levels/espiga-invertida.json' with { type: 'json' };
import rotonda from '../levels/rotonda.json' with { type: 'json' };
import entreCamiones from '../levels/entre-camiones.json' with { type: 'json' };
import enLinea from '../levels/en-linea.json' with { type: 'json' };
import laEse from '../levels/la-ese.json' with { type: 'json' };
import centroComercial from '../levels/centro-comercial.json' with { type: 'json' };
import espigaDoble from '../levels/espiga-doble.json' with { type: 'json' };
import muelle from '../levels/muelle.json' with { type: 'json' };
import caracol from '../levels/caracol.json' with { type: 'json' };
import encajonado from '../levels/encajonado.json' with { type: 'json' };
import laberinto from '../levels/laberinto.json' with { type: 'json' };
import paraleloJusto from '../levels/paralelo-justo.json' with { type: 'json' };
import maniobras from '../levels/maniobras.json' with { type: 'json' };
import mediaVuelta from '../levels/media-vuelta.json' with { type: 'json' };
import cajaDeCerillas from '../levels/caja-de-cerillas.json' with { type: 'json' };

export const LEVELS = [
  primeraPlaza,
  enEspiga,
  callejon,
  bateria,
  muros,
  zigzag,
  campoDeConos,
  paralelo,
  columnas,
  garaje,
  espigaInvertida,
  rotonda,
  entreCamiones,
  enLinea,
  laEse,
  centroComercial,
  espigaDoble,
  muelle,
  caracol,
  encajonado,
  laberinto,
  paraleloJusto,
  maniobras,
  mediaVuelta,
  cajaDeCerillas,
].map(normalizeLevel);
