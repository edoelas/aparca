# Aparca el coche

Minijuego 2D de aparcar, en JavaScript sin dependencias ni compilación. Estructura y puesta en marcha
en `README.md`.

## Comandos

- `npm start`: servidor local en http://localhost:8000 (con doble clic en `index.html` no funciona)
- `npm run test:unit`: tests de lógica, unos segundos (conducen todos los niveles)
- `npm run test:e2e`: tests en el Chrome instalado, unos 10 segundos
- `npm test`: todos
- `npm run add-level -- <archivo> <ciudad> "<inglés>" "<catalán>"`: añade al juego un nivel descargado del editor
- `npm run solve`: busca cómo superar los niveles nuevos o cambiados y guarda la solución para los tests
- `npm run best-times -- "<nivel>"`: busca el mejor tiempo posible y lo compara con las medallas; sin nombre, todos.
  Con `--medals` las recalcula y con `--link` da el enlace a la repetición

## Forma de trabajar

- Un commit por cada cambio significativo, con los tests pasando. Mensajes en español y en presente
  ("Añade…", "Corrige…"), que expliquen qué cambia para quien juega o mantiene el código.
- **`git push` a `main` publica la web.** No lo hagas sin que se pida.
- El repositorio es público: usa la dirección `noreply` de GitHub en los commits, nunca un correo personal.
- Todo cambio de comportamiento lleva su test: en `tests/unit` si es lógica y en `tests/e2e` si depende
  de la pantalla.
- Los cambios visuales se miran en una captura, en móvil (390 px) y en escritorio, con los dos temas.

## Estilo de la interfaz

- Las sombras son macizas, sin difuminar, y solo hay tres: `--low` (botón), `--mid` (tarjeta) y `--high`
  (ventana y caja de ciudad), con esquinas de 10, 14 y 18.
- Verde (`--main`) para la acción principal o la opción elegida; rojo (`--erase`), solo para borrar.
- Un botón nunca lleva el color de lo que tiene debajo: dentro de una tarjeta, `--btn` pasa a ser `--btn-inner`.

## Reglas del código

- `src/game` y `src/editor` no tocan el DOM ni importan de `src/ui`. La lógica nueva va ahí, para poder
  probarla en Node.
- El entorno decorativo va entero en `src/scenery`, con sus colores y constantes. Solo lo importa
  `src/main.js`, que se lo pasa al dibujo como `drawBackground` y a la lista de niveles como `drawCity`: el juego tiene que funcionar igual sin él.
- Lo propio de una ciudad va en `src/scenery/cities`; el reparto (`layout.js`) y los dibujos (`pieces`) son
  comunes y no deben mencionar ninguna.
- Las sombras del entorno salen de `src/scenery/shadows.js`, a partir de la altura y el contorno de cada
  pieza: no las pintes a mano en los dibujos. Las del circuito son aparte, en `src/ui/renderer.js`.
- No añadas dependencias al juego. Las de desarrollo, solo si hay un motivo claro.
- Comentarios y textos en español; nombres de variables y funciones en inglés.
- Todo texto visible sale de `src/i18n/`, y cada clave nueva va en los tres idiomas (`es`, `en`, `ca`).
  Hay un test que lo comprueba.
- Cada nivel incluido es un archivo de `src/levels/`; el orden está en `src/levels/index.json` y los nombres
  traducidos, en `src/i18n/level-names.json`. Los pasos para añadir uno, o una ciudad, están
  en `README.md`.
- Los niveles pueden venir de un enlace ajeno: valídalos con `parseLevel` y no metas sus textos en
  `innerHTML`.
- Si añades archivos que necesite la web fuera de `src/` y `styles/`, inclúyelos en
  `.github/workflows/pages.yml`.

## Lo que no se puede romper

- **Formato de los niveles**: las claves en español (`limites`, `coches`, `meta`…) y el código `n1-…`
  están en enlaces ya compartidos. Los campos nuevos deben ser opcionales.
- **Códigos de progreso** (`p1-…`): dependen de la posición de cada nivel en `src/game/progress-order.json`. No
  quites ni muevas ninguno; los nuevos van al final (`add-level` lo hace solo).
- **Penalizaciones** (`PENALTY`, en `src/game/simulation.js`): iguales en todos los niveles, para no
  confundir. No se configuran por nivel.
- **Claves de `localStorage`** (`mejor:<nivel>`, `misNiveles`, `borrador`, `borradorId`, `idioma`, `tema`,
  `animaciones`, `fondo`, `camara`, `fps`, `verFantasma`, `fantasma:<nivel>`, `fantasmaPropio:<id>`,
  `medallas`): guardan los récords, las medallas, los niveles creados y las opciones de cada jugador.
  Renombrar un nivel incluido borra su récord.
- **La física** (`src/game/simulation.js`): cualquier ajuste cambia la dificultad y los tiempos de las
  medallas de todos los niveles. Si cambia, hay que repetir `npm run solve -- --all` y
  `npm run best-times -- --medals`. Además, dejan de valer las repeticiones ya compartidas (`….v…`), que guardan
  los mandos y no el recorrido. Si solo cambia lo que avanza cada
  tecla (`src/game/keys.js`), basta con `best-times`.
