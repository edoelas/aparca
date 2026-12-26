/* Panel "Crear nivel": pestañas, texto JSON y acciones sobre el borrador. */
import { LevelEditor, blankLevel } from '../editor/level-editor.js';
import { LevelError, formatLevel, parseLevel } from '../game/level.js';
import { encodeLevel } from '../game/level-link.js';
import { startIsBlocked } from '../game/simulation.js';
import { $ } from './dom.js';
import { initDraftCanvas } from './draft-canvas.js';
import { errorText, t } from './i18n.js';
import { downloadFile } from './platform.js';
import { storage } from './storage.js';

const SHARE_URL = 'https://edoelas.github.io/aparca/'; // dónde se sirve el juego
const CONFIRM_MS = 3000;

function loadDraft() {
  try {
    return parseLevel(storage.getDraft());
  } catch {
    return blankLevel();
  }
}

const toFilename = (name) => {
  const clean = name.normalize('NFD').replace(/[^a-zA-Z0-9 _-]/g, '').trim();
  return `${clean.replace(/ +/g, '-') || 'nivel'}.json`;
};

/** @param onPlay recibe el nivel cuando se pulsa "Probar" */
export function initCreator({ onPlay, onClose }) {
  const editor = new LevelEditor(loadDraft(), saveDraft);
  const graphic = initDraftCanvas(editor);
  let tab = 'graphic';
  let validJson = true;
  let link = '';
  let confirmTimer = null;

  const showMessage = (text) => ($('err').textContent = text);

  // El enlace se prepara tras cada cambio, porque copiar debe ocurrir en el mismo toque
  async function saveDraft() {
    const text = formatLevel(editor.level);
    link = '';
    showMessage('');
    storage.setDraft(text);
    const code = await encodeLevel(text);
    if (text === formatLevel(editor.level)) link = `${SHARE_URL}#${code}`;
  }

  function setTab(name) {
    if (name === 'graphic' && !validJson) return; // primero hay que corregir el JSON
    tab = name;
    $('paneGraphic').hidden = name !== 'graphic';
    $('paneJson').hidden = name !== 'json';
    $('tabGraphic').setAttribute('aria-pressed', name === 'graphic');
    $('tabJson').setAttribute('aria-pressed', name === 'json');
    if (name === 'json') {
      $('json').value = formatLevel(editor.level);
    } else {
      editor.selection = null;
      graphic.refresh();
    }
  }

  function readJson() {
    try {
      editor.replace(parseLevel($('json').value));
      validJson = true;
    } catch (error) {
      validJson = false;
      link = '';
      showMessage(errorText(error));
    }
  }

  function resetConfirm() {
    clearTimeout(confirmTimer);
    confirmTimer = null;
    $('newDraft').textContent = t('newDraft');
  }

  function newDraft() {
    if (!confirmTimer) {
      // Pide un segundo toque antes de borrar el borrador
      $('newDraft').textContent = t('sure');
      confirmTimer = setTimeout(resetConfirm, CONFIRM_MS);
      return;
    }
    resetConfirm();
    validJson = true;
    editor.replace(blankLevel());
    setTab(tab);
  }

  function play() {
    if (!validJson) return;
    if (startIsBlocked(editor.level)) showMessage(errorText(new LevelError('errStartHit')));
    else onPlay(structuredClone(editor.level));
  }

  async function download() {
    if (!validJson) return;
    try {
      await downloadFile(toFilename(editor.level.nombre), formatLevel(editor.level));
    } catch {
      showMessage(t('downloadFail'));
    }
  }

  async function copyLink() {
    if (!link) {
      showMessage(t('linkFail'));
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      showMessage(t('linkCopied').replace('{n}', link.length));
    } catch {
      showMessage(link); // al menos se puede copiar a mano
    }
  }

  $('tabGraphic').onclick = () => setTab('graphic');
  $('tabJson').onclick = () => setTab('json');
  $('json').addEventListener('input', readJson);
  $('newDraft').onclick = newDraft;
  $('apply').onclick = play;
  $('download').onclick = download;
  $('link').onclick = copyLink;
  $('close').onclick = onClose;

  const open = () => {
    validJson = true;
    $('creator').hidden = false;
    setTab(tab);
    saveDraft();
  };
  return {
    open,
    /** Abre el panel por la pestaña JSON con un mensaje de error. */
    openWithError(error) {
      open();
      setTab('json');
      showMessage(errorText(error));
    },
    close: () => ($('creator').hidden = true),
    isOpen: () => !$('creator').hidden,
  };
}
