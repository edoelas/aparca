const LIMIT = 200;

/** Historial de un dato serializable. Guarda copias en texto, así nadie puede modificarlas. */
export class History {
  #past = [];
  #future = [];
  #current;
  #lastKey = null;

  constructor(value) {
    this.#current = JSON.stringify(value);
  }

  get canUndo() {
    return this.#past.length > 0;
  }

  get canRedo() {
    return this.#future.length > 0;
  }

  /**
   * Apunta un cambio. Los seguidos con la misma "key" (como escribir un nombre) se deshacen juntos.
   * @returns false si el valor es igual al anterior
   */
  record(value, key = null) {
    const next = JSON.stringify(value);
    if (next === this.#current) return false;
    if (key === null || key !== this.#lastKey) {
      this.#past.push(this.#current);
      if (this.#past.length > LIMIT) this.#past.shift();
    }
    this.#current = next;
    this.#lastKey = key;
    this.#future = [];
    return true;
  }

  undo() {
    return this.#travel(this.#past, this.#future);
  }

  redo() {
    return this.#travel(this.#future, this.#past);
  }

  /** Devuelve una copia del valor recuperado. */
  #travel(from, to) {
    if (from.length) {
      to.push(this.#current);
      this.#current = from.pop();
      this.#lastKey = null;
    }
    return JSON.parse(this.#current);
  }
}
