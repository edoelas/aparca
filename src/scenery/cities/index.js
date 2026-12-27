/* Aspecto de cada ciudad. Para añadir una, crea su archivo y ponla aquí con el mismo nombre que tiene en
   src/game/cities.js. Una ciudad es:
     street      trazado: { cell, gap, width, access, chance, isRing, isRoad }
     colors      { dark, light }, a partir de BASE_COLORS
     levelGround suelo de la parcela del circuito
     showcaseSeed semilla con la que se enseña en la lista de niveles, con un monumento arriba
     walls       relleno de las paredes: junto al bordillo y en el centro (véase walls.js)
     landmarks   dos monumentos: uno a un lado del circuito y otro encima o debajo
     fillLot     qué hay en las demás parcelas
     scatter     árboles sueltos, si los hay: { cell, chance, make }
   "landmarks" y "fillLot" reciben la parcela y un "kit" para colocar piezas (véase layout.js). */
import { barcelona } from './barcelona.js';
import { castellon } from './castellon.js';
import { madrid } from './madrid.js';
import { teruel } from './teruel.js';
import { valencia } from './valencia.js';

export const CITY_LOOKS = { castellon, valencia, barcelona, teruel, madrid };
