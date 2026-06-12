// Minimal localStorage stub — the quiz logic utils are pure functions over
// localStorage, so this is all the "browser" they need.
class LocalStorageStub {
  constructor() { this.m = new Map() }
  getItem(k) { return this.m.has(k) ? this.m.get(k) : null }
  setItem(k, v) { this.m.set(k, String(v)) }
  removeItem(k) { this.m.delete(k) }
  clear() { this.m.clear() }
}

globalThis.localStorage = new LocalStorageStub()
