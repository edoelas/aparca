/* Colores del entorno en cada tema. */
export const SCENERY_COLORS = {
  dark: {
    // A plena luz: "night" los oscurece hasta igualarlos con el fondo de la página
    ground: '#615f56',
    pavement: '#a19e8d',
    shadow: '#505048',
    chimney: '#67645a',
    lawn: '#677154',
    path: '#807b6e',
    soil: '#7a674e',
    wood: ['#94785f', '#78614c'],
    water: ['#5f8590', '#83a6ad'],
    tiles: 'rgba(0,0,0,0.09)',
    flowers: ['#d99aa6', '#d8c27c', '#aaa4d2'],
    // Parejas de tonos: vertiente iluminada y en sombra; base y copa
    roofs: [['#9e8274', '#8d7668'], ['#8b8c81', '#7d7d74']],
    leaves: [['#6b8a5a', '#7f9d69'], ['#688763', '#7c9b75'], ['#7f8a55', '#949f67']],
    night: { ambient: 'rgb(92,102,128)', lamp: '240,236,222', bulb: '#fffaf0', post: '#3a3f47' },
  },
  light: {
    ground: '#f3f0e9',
    pavement: '#dcd8ce',
    shadow: '#dddacd',
    chimney: '#cfc8ba',
    lawn: '#e9eede',
    path: '#e5dfd1',
    soil: '#dcd2c2',
    wood: ['#dcc3ab', '#cbae94'],
    water: ['#b4d3dc', '#dcecf0'],
    tiles: 'rgba(120,80,60,0.09)',
    flowers: ['#e3a5b3', '#e8d08a', '#b9b2dc'],
    roofs: [['#ead5cb', '#e3cbc0'], ['#d9dfe3', '#cfd6db']],
    leaves: [['#c0d6ae', '#d1e2c0'], ['#b2d0bf', '#c6decf'], ['#d0d8a8', '#dee4bf']],
  },
};
