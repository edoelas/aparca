/* Colores que comparten todas las ciudades. Cada una añade los suyos o cambia los que quiera.
   En el tema oscuro están a plena luz: "night" los oscurece, y las farolas los descubren. */
export const BASE_COLORS = {
  dark: {
    shadow: 'rgba(0,0,0,0.26)', // la de la luna
    pavement: '#a19e8d',
    curbShine: '#d6d2c0',
    chimney: '#67645a',
    soil: '#7a674e',
    wood: ['#94785f', '#78614c'],
    water: ['#5f8590', '#83a6ad'],
    tiles: 'rgba(0,0,0,0.09)', // líneas de los tejados
    joints: 'rgba(0,0,0,0.10)', // juntas de baldosas y fachadas
    white: '#cfcabd',
    flowers: ['#d99aa6', '#d8c27c', '#aaa4d2'],
    leaves: [['#6b8a5a', '#7f9d69'], ['#688763', '#7c9b75'], ['#7f8a55', '#949f67']], // base y copa
    night: { ambient: 'rgb(92,102,128)', lamp: '240,236,222', bulb: '#fffaf0', post: '#3a3f47' },
  },
  light: {
    shadow: 'rgba(59,64,88,0.15)',
    pavement: '#dcd8ce',
    curbShine: '#f5f2ea',
    chimney: '#cfc8ba',
    soil: '#dcd2c2',
    wood: ['#dcc3ab', '#cbae94'],
    water: ['#b4d3dc', '#dcecf0'],
    tiles: 'rgba(120,80,60,0.09)',
    joints: 'rgba(90,80,60,0.09)',
    white: '#fbfaf5',
    flowers: ['#e3a5b3', '#e8d08a', '#b9b2dc'],
    leaves: [['#c0d6ae', '#d1e2c0'], ['#b2d0bf', '#c6decf'], ['#d0d8a8', '#dee4bf']],
  },
};
