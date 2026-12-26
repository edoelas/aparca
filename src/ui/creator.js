/* Panel "Crear nivel": el dibujo, el texto JSON (secundario) y las acciones sobre el borrador. */
import { LevelEditor, blankLevel } from '../editor/level-editor.js';
import { LevelError, formatLevel, parseLevel } from '../game/level.js';
import { encodeLevel } from '../game/level-link.js';
import { startIsBlocked } from '../game/simulation.js';
import { $ } from './dom.js';
import { initDraftCanvas } from './draft-canvas.js';
import { errorText, t } from './i18n.js';
import { downloadFile } from './platform.js';
import { library, storage } from './storage.js';

const SHARE_URL = 'https://edoelas.github.io/aparca/'; // dónde se sirve el juego

function loadDraft() {
  try {
    return parseLevel(storage.getDraft());
  } catch {
    return blankLevel();
  }
}

const isBlank = (level) => JSON.stringify(level) === JSON.stringify(blankLevel());

const toFilename = (name) => {
  const clean = name.normalize('NFD').replace(/[^a-zA-Z0-9 _-]/g, '').trim();
  return `${clean.replace(/ +/g, '-') || 'nivel'}.json`;
};

/** @param onPlay recibe el nivel y su id en "Mis niveles" cuando se pulsa "Probar" */
export function initCreator({ onPlay, onClose }) {
  const editor = new LevelEditor(loadDraft(), saveDraft);
  const graphic = initDraftCanvas(editor);
  let draftId = storage.getDraftId();
  let view = 'graphic'; // o 'json'
  let validJson = true;
  let link = '';

  const showMessage = (text) => ($('err').textContent = text);

  // El enlace se prepara tras cada cambio, porque copiar debe ocurrir en el mismo toque
  async function saveDraft() {
    const text = formatLevel(editor.level);
    link = '';
    showMessage('');
    showHistory();
    storage.setDraft(text);
    // Un nivel vacío no se guarda en "Mis niveles" hasta que tenga algo
    if (draftId || !isBlank(editor.level)) setDraftId(library.save(draftId, editor.level));
    const code = await encodeLevel(text);
    if (text === formatLevel(editor.level)) link = `${SHARE_URL}#${code}`;
  }

  function setDraftId(id) {
    draftId = id;
    storage.setDraftId(id);
  }

  /** Abre otro nivel en el editor. El anterior ya está guardado. */
  function edit(id, level) {
    setDraftId(id);
    editor.open(structuredClone(level));
    refresh();
  }

  function setView(name) {
    if (name === 'graphic' && !validJson) return; // primero hay que corregir el JSON
    view = name;
    $('paneGraphic').hidden = name !== 'graphic';
    $('paneJson').hidden = name !== 'json';
    $('toggleJson').setAttribute('aria-pressed', name === 'json');
    if (name === 'json') {
      $('json').value = formatLevel(editor.level);
    } else {
      editor.deselect();
      graphic.refresh();
    }
  }

  function readJson() {
    try {
      editor.replace(parseLevel($('json').value), 'json');
      validJson = true;
    } catch (error) {
      validJson = false;
      link = '';
      showMessage(errorText(error));
    }
  }

  function showHistory() {
    $('undo').disabled = !editor.canUndo;
    $('redo').disabled = !editor.canRedo;
  }

  /** Muestra el borrador después de un cambio hecho fuera de la vista abierta. */
  function refresh() {
    validJson = true;
    setView(view);
  }

  function undo() {
    editor.undo();
    refresh();
  }

  function redo() {
    editor.redo();
    refresh();
  }

  /** Ctrl+Z y Ctrl+Y (o Ctrl+Mayús+Z). En los campos de texto manda el deshacer del navegador. */
  function onKey(e) {
    if ($('creator').hidden || e.target.matches('input, textarea')) return;
    if (!e.ctrlKey && !e.metaKey) return;
    const key = e.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    e.preventDefault();
    if (key === 'y' || e.shiftKey) redo();
    else undo();
  }

  function newDraft() {
    const wasSaved = draftId !== null;
    edit(null, blankLevel());
    if (wasSaved) showMessage(t('newDone'));
  }

  function play() {
    if (!validJson) return;
    if (startIsBlocked(editor.level)) showMessage(errorText(new LevelError('errStartHit')));
    else onPlay(structuredClone(editor.level), draftId);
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

  $('toggleJson').onclick = () => setView(view === 'json' ? 'graphic' : 'json');
  $('json').addEventListener('input', readJson);
  $('undo').onclick = undo;
  $('redo').onclick = redo;
  addEventListener('keydown', onKey);
  $('newDraft').onclick = newDraft;
  $('apply').onclick = play;
  $('download').onclick = download;
  $('link').onclick = copyLink;
  $('close').onclick = onClose;

  const open = () => {
    validJson = true;
    $('creator').hidden = false;
    setView('graphic');
    saveDraft();
  };
  return {
    open,
    /** Abre en el editor uno de los niveles propios. */
    openLevel(id) {
      if (id !== draftId) edit(id, library.get(id).level);
      open();
    },
    /** Borra un nivel propio, también si es el que está en el editor. */
    remove(id) {
      library.remove(id);
      if (id === draftId) edit(null, blankLevel());
    },
    /** Abre el panel con un mensaje de error. */
    openWithError(error) {
      open();
      showMessage(errorText(error));
    },
    close: () => ($('creator').hidden = true),
    isOpen: () => !$('creator').hidden,
  };
}
