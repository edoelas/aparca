/* Lo que cambia entre la web normal y claude.ai, donde el juego también puede publicarse. */
const claude = window.claude;

let downloader = null;
claude?.use?.('downloads').then((downloads) => (downloader = downloads));

export async function downloadFile(filename, data) {
  if (downloader) {
    await downloader.save({ filename, data });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Quita de la dirección el código del nivel, sin recargar ni añadir un paso al botón Atrás. */
export function clearHash() {
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch {
    // Dentro de claude.ai puede no estar permitido
  }
}

/** Arranca la aplicación con el estado anterior si claude.ai la ha recargado en caliente. */
export function startApp(getState, start) {
  claude?.hot?.snapshot(getState);
  if (claude?.hot?.ready) claude.hot.ready(start);
  else start(claude?.hot?.data ?? {});
}
