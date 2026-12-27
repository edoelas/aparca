/* Niveles incluidos en el juego, por grupos (las ciudades y, después, los especiales) y en el orden en que se juegan.
   Cada uno es un archivo de src/levels, con el mismo formato que descarga el editor. */
import { CITIES, DEFAULT_CITY } from './cities.js';
import { normalizeLevel } from './level.js';
import todoRecto from '../levels/todo-recto.json' with { type: 'json' };
import pequenoDesvio from '../levels/pequeno-desvio.json' with { type: 'json' };
import primeraBateria from '../levels/primera-bateria.json' with { type: 'json' };
import primeraEspigaInvertida from '../levels/primera-espiga-invertida.json' with { type: 'json' };
import primerParalelo from '../levels/primer-paralelo.json' with { type: 'json' };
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
import patioDeNaranjos from '../levels/patio-de-naranjos.json' with { type: 'json' };
import dobleFila from '../levels/doble-fila.json' with { type: 'json' };
import laAcequia from '../levels/la-acequia.json' with { type: 'json' };
import eslalonMarchaAtras from '../levels/eslalon-marcha-atras.json' with { type: 'json' };
import laHerradura from '../levels/la-herradura.json' with { type: 'json' };
import tresEnRaya from '../levels/tres-en-raya.json' with { type: 'json' };
import elEmbudo from '../levels/el-embudo.json' with { type: 'json' };
import dosManzanas from '../levels/dos-manzanas.json' with { type: 'json' };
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
import cargaYDescarga from '../levels/carga-y-descarga.json' with { type: 'json' };
import elChaflan from '../levels/el-chaflan.json' with { type: 'json' };
import flotaDeReparto from '../levels/flota-de-reparto.json' with { type: 'json' };
import supermanzana from '../levels/supermanzana.json' with { type: 'json' };
import furgonetasEnEspiga from '../levels/furgonetas-en-espiga.json' with { type: 'json' };
import callejonDeServicio from '../levels/callejon-de-servicio.json' with { type: 'json' };
import horaPunta from '../levels/hora-punta.json' with { type: 'json' };
import dosDeUnaVez from '../levels/dos-de-una-vez.json' with { type: 'json' };
import fondoDeSaco from '../levels/fondo-de-saco.json' with { type: 'json' };
import cordonCompleto from '../levels/cordon-completo.json' with { type: 'json' };
import patioDeVecinos from '../levels/patio-de-vecinos.json' with { type: 'json' };
import nocheDeEstreno from '../levels/noche-de-estreno.json' with { type: 'json' };

const BY_CITY = {
  // Tutorial: una maniobra nueva en cada nivel, solo con paredes y coches
  castellon: [todoRecto, pequenoDesvio, primeraBateria, primeraEspigaInvertida, primerParalelo],
  valencia: [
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
    tresEnRaya,
    patioDeNaranjos,
    laAcequia,
    dobleFila,
    eslalonMarchaAtras,
    elEmbudo,
    dosManzanas,
    laHerradura,
  ],
  // Aquí aparecen las furgonetas y los camiones
  barcelona: [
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
    flotaDeReparto,
    furgonetasEnEspiga,
    cargaYDescarga,
    elChaflan,
    supermanzana,
    callejonDeServicio,
    horaPunta,
  ],
};

/** [{ city, levels }], con los niveles ya validados. */
export const LEVELS_BY_CITY = CITIES.map((city) => ({ city, levels: BY_CITY[city].map(normalizeLevel) }));

/** Los de aparcacoches: varios coches seguidos, y cada uno estorba a los siguientes. */
const VALET_LEVELS = [dosDeUnaVez, fondoDeSaco, cordonCompleto, patioDeVecinos, nocheDeEstreno].map(normalizeLevel);

/** [{ id, levels }]: el id es el de una ciudad o la clave de los textos del grupo. */
export const LEVEL_GROUPS = [
  ...LEVELS_BY_CITY.map(({ city, levels }) => ({ id: city, levels })),
  { id: 'valet', levels: VALET_LEVELS },
];

export const LEVELS = LEVEL_GROUPS.flatMap(({ levels }) => levels);

/** Ciudad de un nivel del juego o de uno propio. */
export const cityOf = (level) =>
  LEVELS_BY_CITY.find(({ levels }) => levels.includes(level))?.city ?? level.ciudad ?? DEFAULT_CITY;

/** Grupo de un nivel del juego; los propios cuentan como de su ciudad. */
export const groupOf = (level) =>
  LEVEL_GROUPS.find(({ levels }) => levels.includes(level))?.id ?? cityOf(level);
