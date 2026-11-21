// Node >= 22 có localStorage thử nghiệm (undefined khi không có --localstorage-file) che mất bản của jsdom
// → gắn Storage trong bộ nhớ cho môi trường test.
class MemoryStorage {
  #m = new Map();
  get length() { return this.#m.size; }
  key(i) { return [...this.#m.keys()][i] ?? null; }
  getItem(k) { return this.#m.has(k) ? this.#m.get(k) : null; }
  setItem(k, v) { this.#m.set(k, String(v)); }
  removeItem(k) { this.#m.delete(k); }
  clear() { this.#m.clear(); }
}
for (const k of ['localStorage', 'sessionStorage']) {
  if (!globalThis[k]) Object.defineProperty(globalThis, k, { value: new MemoryStorage(), configurable: true, writable: true });
}
