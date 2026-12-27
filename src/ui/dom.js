export const $ = (id) => document.getElementById(id);

/** Cambia un texto solo si es distinto, para que el navegador no recoloque la página sin motivo. */
export function setText(element, text) {
  if (element.textContent !== String(text)) element.textContent = text;
}
