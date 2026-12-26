/* Niveles propios: los creados en el editor y los abiertos desde un enlace. No sabe dónde se guardan:
   recibe cómo leer y escribir un texto. Lee cada vez, por si hay otra pestaña abierta. */
import { normalizeLevel } from './level.js';

const isSame = (a, b) => JSON.stringify(normalizeLevel(a)) === JSON.stringify(normalizeLevel(b));

function parseEntry({ id, nivel, mejor }) {
  try {
    return { id, level: normalizeLevel(nivel), best: Number.isFinite(mejor) ? mejor : null };
  } catch {
    return null; // un nivel dañado no debe impedir abrir los demás
  }
}

export class LevelLibrary {
  #read;
  #write;

  constructor(read, write) {
    this.#read = read;
    this.#write = write;
  }

  /** Del más nuevo al más antiguo: { id, level, best }. */
  list() {
    try {
      return JSON.parse(this.#read() ?? '[]').map(parseEntry).filter(Boolean);
    } catch {
      return [];
    }
  }

  get(id) {
    return this.list().find((entry) => entry.id === id) ?? null;
  }

  /** Actualiza un nivel, o lo crea si "id" no existe. Devuelve su id. */
  save(id, level) {
    const entries = this.list();
    const entry = entries.find((e) => e.id === id);
    if (!entry) {
      const newId = Math.max(0, ...entries.map((e) => e.id)) + 1;
      this.#store([{ id: newId, level, best: null }, ...entries]);
      return newId;
    }
    if (!isSame(entry.level, level)) {
      entry.level = level;
      entry.best = null; // el récord era de otro nivel
      this.#store(entries);
    }
    return id;
  }

  /** Añade un nivel si no hay ya uno idéntico. Devuelve su id. */
  add(level) {
    return this.list().find((entry) => isSame(entry.level, level))?.id ?? this.save(null, level);
  }

  remove(id) {
    this.#store(this.list().filter((entry) => entry.id !== id));
  }

  recordTime(id, seconds) {
    const entries = this.list();
    const entry = entries.find((e) => e.id === id);
    if (!entry || (entry.best !== null && entry.best <= seconds)) return;
    entry.best = seconds;
    this.#store(entries);
  }

  #store(entries) {
    this.#write(
      JSON.stringify(entries.map(({ id, level, best }) => ({ id, nivel: level, mejor: best }))),
    );
  }
}
