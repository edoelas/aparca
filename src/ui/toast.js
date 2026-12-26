/* Aviso breve que desaparece solo. */
import { $ } from './dom.js';

const TIME = 1800;
let timer;

export function showToast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => ($('toast').hidden = true), TIME);
}
