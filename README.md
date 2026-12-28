# Aparca el coche

Minijuego 2D de aparcar coches en vista superior, con editor de niveles. En español, inglés y catalán.
Se juega en <https://edoelas.github.io/aparca/>.

## Desarrollo

Hace falta Node 22 o posterior y, para los tests de navegador, Google Chrome.

```sh
npm install
npm start          # http://localhost:8000
npm test           # todos los tests
npm run test:unit  # solo la lógica
npm run test:e2e   # solo el navegador
```

El juego no se compila ni tiene dependencias: `npm install` solo trae Playwright, para los tests.
Abrir `index.html` con doble clic no funciona, porque el navegador no carga módulos desde archivos.

## Estructura

| Carpeta | Contenido |
| --- | --- |
| `src/main.js` | Une la partida, los paneles y el bucle de dibujo |
| `src/game/` | Reglas, física, puntuación y formato de los niveles. Sin DOM |
| `src/levels/` | Un archivo JSON por cada nivel incluido |
| `src/editor/` | Lógica del editor de niveles. Sin DOM |
| `src/ui/` | Dibujo, mandos, paneles, idioma, tema y almacenamiento |
| `src/scenery/` | Decoración que rodea el circuito. No afecta al juego. `cities/` tiene el aspecto de cada ciudad `pieces/`, los dibujos que comparten, y `shadows.js`, el motor de sombras |
| `src/i18n/` | Textos de cada idioma |
| `tests/unit/`, `tests/e2e/` | Tests de la lógica y del juego en el navegador |

`game` y `editor` no importan nada de `ui`: así se prueban sin navegador.

Las claves de los niveles (`limites`, `coches`…) y las de `localStorage` no se deben cambiar: están en
los enlaces ya compartidos y en los récords de los jugadores.

Los niveles que se crean o se abren desde un enlace se guardan solos en **Mis niveles**, en el navegador:
no se ven en otros dispositivos y se pierden si se borran los datos del sitio. Para conservarlos, copia su
enlace o descarga el JSON.

El botón de enlace de la barra superior copia el nivel que se está jugando. Al abrir un enlace, su código se quita de
la dirección en cuanto el nivel ha cargado. Si se recarga la página, se sigue en el mismo nivel.

## Puntos y niveles bloqueados

Cada nivel del juego da 1 punto con bronce, 2 con plata y 3 con oro. Los puntos no se gastan: al llegar a cierta
cantidad se abren más niveles. Las dos reglas están al principio de `src/game/progress.js`:

- **Una ciudad** pide el 65 % de los puntos posibles en las anteriores.
- **Un nivel** pide, además, 1,7 puntos por cada nivel anterior de su ciudad, conseguidos en ella: así se van
  abriendo poco a poco, aunque se llegue con puntos de sobra.

Al tocar los puntos se copia un enlace (`#p1-…`) con la medalla de cada nivel, para recuperar el progreso en otro
navegador. Usa el orden de `src/game/progress-order.json`, al que solo se puede añadir por el final. Un nivel
bloqueado se puede jugar si llega en un enlace.

## Añadir un nivel al juego

1. Créalo en el editor, ponle un nombre que no se repita y descárgalo desde la vista JSON (`< >`).
2. Ejecuta, con su ciudad (`castellon`, `valencia`, `barcelona`, `teruel` o `madrid`) y su nombre en inglés y en catalán:

   ```sh
   npm run add-level -- ~/Downloads/Mi-nivel.json valencia "My level" "El meu nivell"
   ```

Comprueba que el nivel es válido y que se puede superar, calcula los tiempos de las medallas y lo pone al final
de su ciudad. Si algo falla, lo explica y no cambia nada.

Después, si hace falta:

- **Cambiar el orden o la ciudad**: mueve su línea en `src/levels/index.json`.
- **Cambiar los tiempos**: `"tiempos"`, en su archivo de `src/levels/`.
- **Cambiar el recorrido**: edita su archivo y ejecuta `npm run solve`, que busca otra vez cómo superarlo.
- **Ver cuánto se puede apurar**: `npm run best-times -- "Nombre del nivel"` busca la ruta más rápida, sin choques ni
  conos, y compara su tiempo con las medallas. Sin nombre los mira todos, en unos minutos, y con `--seconds=120`
  busca más rato. Es el mejor tiempo encontrado, no uno demostrado. Guarda las rutas en `scripts/best-routes.json`.
- **Recalcular las medallas**: con `--medals`, a partir de la ruta guardada. La regla está en `scripts/medals.js`: el oro pide acercarse a la
  mejor ruta; la plata sale en pocos intentos, y el bronce, conduciendo con calma. Sustituye los tiempos puestos a mano.
- **Ver la mejor ruta**: con `--link` da el enlace a su repetición.
- **Ocultarlo**: pon `"oculto": true` en su archivo. No sale en la lista ni cuenta para los puntos, pero se puede
  jugar con su enlace. Para mostrarlo, quita esa línea.
- **Quitarlo**: borra su archivo, su línea de `src/levels/index.json` y la de `src/i18n/level-names.json`. Deja la
  de `src/game/progress-order.json`, que mantiene en su sitio las demás.

## Añadir una ciudad

Los niveles incluidos se agrupan por ciudades, y cada una tiene su propio fondo. Castellón es el tutorial: sus
niveles enseñan las maniobras básicas y solo llevan paredes y coches. Después, Valencia estrena los conos; Barcelona,
las plazas con dirección y las furgonetas; Teruel, los camiones, y Madrid, los niveles con varios coches que
aparcar. Un test comprueba que ninguna novedad aparezca antes de su ciudad.

1. Añade su nombre a `src/game/cities.js` y sus niveles a `src/levels/index.json`, en el mismo orden.
2. Crea su aspecto en `src/scenery/cities/` y regístralo en el `index.js` de esa carpeta, que explica qué
   se puede configurar: calles, colores, monumentos y qué hay en cada parcela. El reparto es común.
3. Si necesita dibujos nuevos, van en `src/scenery/pieces/`, para que los puedan usar las demás. Las formas
   de llenar una parcela que sirven a varias ciudades están en `src/scenery/lots.js`.
4. Pon su nombre y su novedad en `cities`, en los tres idiomas de `src/i18n/`.

## Enlaces

Todo va detrás de la almohadilla, así que no pasa por ningún servidor:

- `n1-…`: un nivel.
- `n1-….r124`: un reto, con el tiempo que hay que superar en décimas de segundo.
- `n1-….v…`: una repetición. Lleva los mandos de la partida, paso a paso, y el juego la vuelve a simular. Va aparte
  del reto porque puede desvelar cómo se resuelve el nivel, y no cuenta para los récords de quien la ve.
- `p1-…`: el progreso de un jugador.

## Despliegue

Cada push a `main` ejecuta los tests y, si pasan, publica `index.html`, `src/` y `styles/`.

## Editor de niveles

En **Niveles → Crear nivel**. Los botones de arriba añaden un coche, una plaza, un cono o una pared; al tocar un elemento se
selecciona, y se arrastra para moverlo. Los tiradores amarillos lo giran o cambian su tamaño.
Los coches aparcados pueden ser también furgonetas o camiones (`"tipo": "furgoneta"` o `"camion"` en el JSON).

Con más de una plaza (`"plazas"` en el JSON, opcional: una lista con los mismos datos que `"meta"`) hay que
aparcar un coche en cada una, en cualquier orden. Todos salen del mismo sitio y se quedan donde se dejan.
Con **En orden** (`"enOrden": true`, opcional) hay que ocuparlas por turnos: primero `"meta"` y después las de la
lista. Cada sitio muestra el número de su siguiente turno. Una plaza puede repetir el sitio de otra anterior, con el mismo sentido o con otro: cuando
le llega el turno, el coche que había se marcha. En el editor, tocar varias veces un mismo sitio va pasando por las
plazas que comparten ese lugar.
`npm run solve` los aparca en el orden de la lista, empezando por `"meta"`.

En los ajustes se elige la ciudad del fondo (`"ciudad"` en el JSON, opcional).

Con teclado: flechas para mover, <kbd>R</kbd> para girar, <kbd>Supr</kbd> para borrar,
<kbd>Ctrl</kbd>+<kbd>Z</kbd> para deshacer y <kbd>Ctrl</kbd>+<kbd>Y</kbd> para rehacer.
