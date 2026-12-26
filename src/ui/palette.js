export const THEMES = {
  dark: {
    background: '#23262b',
    floor: '#989fac',
    // El entorno, a plena luz: "night" lo oscurece hasta igualarlo con el fondo
    ground: '#615f56',
    pavement: '#a19e8d',
    shadow: '#505048',
    chimney: '#67645a',
    lawn: '#677154',
    path: '#807b6e',
    soil: '#7a674e',
    flowers: ['#ffc6b3', '#fff583', '#dbe1ef'],
    // Parejas de tonos: vertiente iluminada y en sombra; base y copa
    roofs: [['#9e8274', '#8d7668'], ['#8b8c81', '#7d7d74']],
    leaves: [['#72855e', '#7d9468'], ['#748766', '#809670']],
    night: { ambient: 'rgb(92,102,128)', lamp: '240,236,222', bulb: '#fffaf0', post: '#3a3f47' },
  },
  light: {
    background: '#f3f0e9',
    floor: '#bcc2cd',
    ground: '#f3f0e9',
    pavement: '#dcd8ce',
    shadow: '#dddacd',
    chimney: '#cfc8ba',
    lawn: '#e9eede',
    path: '#e5dfd1',
    soil: '#dcd2c2',
    flowers: ['#e3b3b3', '#e8d594', '#bcc0de'],
    roofs: [['#ead5cb', '#e3cbc0'], ['#d9dfe3', '#cfd6db']],
    leaves: [['#d3e0c9', '#dce7d3'], ['#cfdfd0', '#d9e6d9']],
  },
};
export const CAR_COLORS = ['#2f7bff', '#ffffff', '#ffb800', '#1fc45c', '#a64dff', '#3d4a63'];
export const PLAYER_COLOR = '#ff2f45';
export const MEDAL_COLORS = { oro: '#ffc21a', plata: '#c3ccd8', bronce: '#d9844a' };
export const NO_MEDAL_COLOR = '#6a707b';
