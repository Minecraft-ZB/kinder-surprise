import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { pathToFileURL } from 'node:url';

export const PROJECT_ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..');

// ============================================================================
// Lightweight Lodash Mock
// ============================================================================
export function createLodashMock() {
  return {
    clamp(num, lower, upper) {
      const n = Number(num);
      if (Number.isNaN(n)) return lower;
      if (n < lower) return lower;
      if (n > upper) return upper;
      return n;
    },
    isPlainObject(v) {
      return Boolean(v) && typeof v === 'object' && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
    },
    cloneDeep(v) {
      return v === undefined ? undefined : structuredClone(v);
    },
    get(obj, p, def) {
      if (obj == null) return def;
      const parts = Array.isArray(p) ? p : String(p).split('.').filter(Boolean);
      let cur = obj;
      for (const part of parts) {
        if (cur == null || typeof cur !== 'object') return def;
        cur = cur[part];
      }
      return cur === undefined ? def : cur;
    },
    set(obj, p, val) {
      const parts = Array.isArray(p) ? p : String(p).split('.').filter(Boolean);
      let cur = obj;
      for (let i = 0; i < parts.length - 1; i++) {
        const k = parts[i];
        if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
        cur = cur[k];
      }
      if (parts.length > 0) cur[parts[parts.length - 1]] = val;
      return obj;
    },
    uniq(arr) {
      return [...new Set(Array.isArray(arr) ? arr : [])];
    },
    isEqual(a, b) {
      return JSON.stringify(a) === JSON.stringify(b);
    },
    debounce(fn) {
      return (...args) => fn(...args);
    },
  };
}

// ============================================================================
// Lightweight Zod v4-Compatible Runtime Mock (for offline 03_zod_schema.js tests)
// ============================================================================
export class MockZodError extends Error {
  constructor(issues) {
    super(`ZodError: ${issues.map(i => `${i.path.join('.') || '<root>'}: ${i.message}`).join('; ')}`);
    this.name = 'ZodError';
    this.issues = issues;
  }
}

function cloneDefaultVal(val) {
  if (typeof val === 'function') return val();
  if (val && typeof val === 'object') return structuredClone(val);
  return val;
}

class BaseSchema {
  constructor(parseFn, meta = {}) {
    this._parseFn = parseFn;
    this._meta = meta;
  }

  _parse(input, pathArr = []) {
    return this._parseFn(input, pathArr);
  }

  parse(input) {
    return this._parse(input, []);
  }

  safeParse(input) {
    try {
      return { success: true, data: this.parse(input) };
    } catch (error) {
      return { success: false, error };
    }
  }

  optional() {
    const inner = this;
    return new BaseSchema((val, p) => (val === undefined ? undefined : inner._parse(val, p)), { ...this._meta, optional: true });
  }

  nullable() {
    const inner = this;
    return new BaseSchema((val, p) => (val === null ? null : inner._parse(val, p)), { ...this._meta, nullable: true });
  }

  prefault(defaultVal) {
    const inner = this;
    return new BaseSchema((val, p) => {
      const next = val === undefined ? cloneDefaultVal(defaultVal) : val;
      return inner._parse(next, p);
    }, { ...this._meta, prefault: defaultVal });
  }

  default(defaultVal) {
    const inner = this;
    return new BaseSchema((val, p) => {
      if (val === undefined) return cloneDefaultVal(defaultVal);
      return inner._parse(val, p);
    }, { ...this._meta, default: defaultVal });
  }

  catch(fallbackVal) {
    const inner = this;
    return new BaseSchema((val, p) => {
      try {
        return inner._parse(val, p);
      } catch {
        return cloneDefaultVal(fallbackVal);
      }
    }, this._meta);
  }

  transform(fn) {
    const inner = this;
    return new BaseSchema((val, p) => fn(inner._parse(val, p)), { ...this._meta, transformed: true });
  }

  refine(check, msg = 'Refinement failed') {
    const inner = this;
    return new BaseSchema((val, p) => {
      const out = inner._parse(val, p);
      if (!check(out)) throw new MockZodError([{ path: p, message: typeof msg === 'string' ? msg : (msg?.message || 'Refinement failed') }]);
      return out;
    }, this._meta);
  }

  describe(desc) {
    this._meta.description = desc;
    return this;
  }
}

class StringSchema extends BaseSchema {
  constructor(checks = [], coerce = false) {
    super((val, p) => {
      let cur = coerce ? String(val ?? '') : val;
      if (typeof cur !== 'string') {
        throw new MockZodError([{ path: p, message: `Expected string, received ${typeof cur}` }]);
      }
      for (const chk of checks) {
        cur = chk(cur, p);
      }
      return cur;
    }, { type: 'string' });
    this._checks = checks;
    this._coerce = coerce;
  }

  _withCheck(fn) {
    return new StringSchema([...this._checks, fn], this._coerce);
  }

  trim() {
    return this._withCheck(s => s.trim());
  }

  min(n) {
    return this._withCheck((s, p) => {
      if (s.length < n) throw new MockZodError([{ path: p, message: `String length < ${n}` }]);
      return s;
    });
  }

  max(n) {
    return this._withCheck((s, p) => {
      if (s.length > n) throw new MockZodError([{ path: p, message: `String length > ${n}` }]);
      return s;
    });
  }

  regex(re) {
    return this._withCheck((s, p) => {
      if (!re.test(s)) throw new MockZodError([{ path: p, message: `String failed regex ${re}` }]);
      return s;
    });
  }
}

class NumberSchema extends BaseSchema {
  constructor(checks = [], coerce = false) {
    super((val, p) => {
      let cur = coerce ? Number(val) : val;
      if (typeof cur !== 'number' || Number.isNaN(cur)) {
        if (coerce) {
          // Zod coerce.number() turns non-numeric strings into NaN which fails unless handled;
          // match Zod's strict NaN rejection, while allowing empty/null -> 0 via Number()
          throw new MockZodError([{ path: p, message: `Expected number, received ${String(val)}` }]);
        }
        throw new MockZodError([{ path: p, message: `Expected number, received ${typeof cur}` }]);
      }
      for (const chk of checks) {
        cur = chk(cur, p);
      }
      return cur;
    }, { type: 'number' });
    this._checks = checks;
    this._coerce = coerce;
  }

  _withCheck(fn) {
    return new NumberSchema([...this._checks, fn], this._coerce);
  }

  int() {
    return this._withCheck((n, p) => {
      if (!Number.isInteger(n)) throw new MockZodError([{ path: p, message: `Expected integer, received ${n}` }]);
      return n;
    });
  }

  positive() {
    return this._withCheck((n, p) => {
      if (n <= 0) throw new MockZodError([{ path: p, message: `Expected positive number, received ${n}` }]);
      return n;
    });
  }

  nonnegative() {
    return this._withCheck((n, p) => {
      if (n < 0) throw new MockZodError([{ path: p, message: `Expected non-negative number, received ${n}` }]);
      return n;
    });
  }

  min(m) {
    return this._withCheck((n, p) => {
      if (n < m) throw new MockZodError([{ path: p, message: `Number < ${m}` }]);
      return n;
    });
  }

  max(m) {
    return this._withCheck((n, p) => {
      if (n > m) throw new MockZodError([{ path: p, message: `Number > ${m}` }]);
      return n;
    });
  }
}

export function createZodMock() {
  const z = {
    string: () => new StringSchema([], false),
    number: () => new NumberSchema([], false),
    boolean: () => new BaseSchema((val, p) => {
      if (typeof val !== 'boolean') throw new MockZodError([{ path: p, message: `Expected boolean, received ${typeof val}` }]);
      return val;
    }, { type: 'boolean' }),
    any: () => new BaseSchema(val => val, { type: 'any' }),
    unknown: () => new BaseSchema(val => val, { type: 'unknown' }),
    literal: expected => new BaseSchema((val, p) => {
      if (val !== expected) throw new MockZodError([{ path: p, message: `Expected literal ${String(expected)}` }]);
      return val;
    }, { type: 'literal', value: expected }),
    enum: values => {
      const list = Array.isArray(values) ? values : Object.values(values);
      return new BaseSchema((val, p) => {
        if (!list.includes(val)) {
          throw new MockZodError([{ path: p, message: `Invalid enum value "${String(val)}"; expected one of ${list.join(', ')}` }]);
        }
        return val;
      }, { type: 'enum', values: list });
    },
    array: itemSchema => new BaseSchema((val, p) => {
      if (!Array.isArray(val)) throw new MockZodError([{ path: p, message: `Expected array, received ${typeof val}` }]);
      return val.map((item, idx) => itemSchema._parse(item, [...p, String(idx)]));
    }, { type: 'array', itemSchema }),
    record: (keyOrValSchema, maybeValSchema) => {
      const keySchema = maybeValSchema ? keyOrValSchema : z.string();
      const valSchema = maybeValSchema || keyOrValSchema;
      return new BaseSchema((val, p) => {
        if (!val || typeof val !== 'object' || Array.isArray(val)) {
          throw new MockZodError([{ path: p, message: `Expected record object, received ${Array.isArray(val) ? 'array' : typeof val}` }]);
        }
        const out = {};
        for (const [k, v] of Object.entries(val)) {
          const parsedKey = keySchema._parse(k, [...p, k]);
          out[parsedKey] = valSchema._parse(v, [...p, k]);
        }
        return out;
      }, { type: 'record', keySchema, valSchema });
    },
    object: shape => {
      const schema = new BaseSchema((val, p) => {
        if (!val || typeof val !== 'object' || Array.isArray(val)) {
          throw new MockZodError([{ path: p, message: `Expected object, received ${Array.isArray(val) ? 'array' : typeof val}` }]);
        }
        const out = {};
        for (const [k, fieldSchema] of Object.entries(shape)) {
          const parsed = fieldSchema._parse(val[k], [...p, k]);
          if (parsed !== undefined || Object.prototype.hasOwnProperty.call(val, k)) {
            out[k] = parsed;
          }
        }
        return out;
      }, { type: 'object', shape });
      schema.shape = shape;
      schema.passthrough = () => new BaseSchema((val, p) => {
        const base = schema._parse(val, p);
        return { ...val, ...base };
      }, { type: 'object', shape, passthrough: true });
      schema.partial = () => {
        const partialShape = {};
        for (const [k, s] of Object.entries(shape)) partialShape[k] = s.optional();
        return z.object(partialShape);
      };
      return schema;
    },
    union: options => new BaseSchema((val, p) => {
      const errs = [];
      for (const opt of options) {
        try {
          return opt._parse(val, p);
        } catch (err) {
          errs.push(err);
        }
      }
      throw new MockZodError([{ path: p, message: `Value matched none of ${options.length} union branches` }]);
    }, { type: 'union', options }),
    preprocess: (fn, schema) => new BaseSchema((val, p) => schema._parse(fn(val), p), { type: 'preprocess', inner: schema }),
    coerce: {
      string: () => new StringSchema([], true),
      number: () => new NumberSchema([], true),
      boolean: () => new BaseSchema(val => Boolean(val), { type: 'boolean', coerce: true }),
    },
  };
  return z;
}

// ============================================================================
// Lightweight Headless DOM Mock
// ============================================================================
class MockEvent {
  constructor(type, init = {}) {
    this.type = String(type);
    this.bubbles = Boolean(init.bubbles);
    this.cancelable = Boolean(init.cancelable);
    this.detail = init.detail;
    this.key = init.key || '';
    this.code = init.code || '';
    this.ctrlKey = Boolean(init.ctrlKey);
    this.shiftKey = Boolean(init.shiftKey);
    this.altKey = Boolean(init.altKey);
    this.metaKey = Boolean(init.metaKey);
    this.defaultPrevented = false;
    this._propagationStopped = false;
    this._immediateStopped = false;
    this.target = null;
    this.currentTarget = null;
  }

  preventDefault() {
    if (this.cancelable) this.defaultPrevented = true;
  }

  stopPropagation() {
    this._propagationStopped = true;
  }

  stopImmediatePropagation() {
    this._propagationStopped = true;
    this._immediateStopped = true;
  }
}

class MockCustomEvent extends MockEvent {
  constructor(type, init = {}) {
    super(type, init);
    this.detail = init.detail !== undefined ? init.detail : null;
  }
}

class MockEventTarget {
  constructor() {
    this._listeners = new Map();
  }

  addEventListener(type, listener, options = false) {
    if (typeof listener !== 'function') return;
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const once = typeof options === 'object' && Boolean(options?.once);
    const signal = typeof options === 'object' ? options?.signal : null;
    if (signal?.aborted) return;

    const list = this._listeners.get(type) || [];
    if (!list.some(e => e.listener === listener && e.capture === capture)) {
      const entry = { listener, capture, once };
      list.push(entry);
      this._listeners.set(type, list);
      if (signal && typeof signal.addEventListener === 'function') {
        signal.addEventListener('abort', () => this.removeEventListener(type, listener, capture), { once: true });
      }
    }
  }

  removeEventListener(type, listener, options = false) {
    const capture = typeof options === 'boolean' ? options : Boolean(options?.capture);
    const list = this._listeners.get(type);
    if (!list) return;
    const next = list.filter(e => !(e.listener === listener && e.capture === capture));
    if (next.length === 0) this._listeners.delete(type);
    else this._listeners.set(type, next);
  }

  _invokeListeners(event) {
    const list = this._listeners.get(event.type);
    if (list && list.length > 0) {
      const snapshot = [...list];
      for (const entry of snapshot) {
        if (event._immediateStopped) break;
        if (entry.once) this.removeEventListener(event.type, entry.listener, entry.capture);
        event.currentTarget = this;
        entry.listener.call(this, event);
      }
    }
    if (!event._immediateStopped) {
      const inlineHandler = this[`on${event.type}`];
      if (typeof inlineHandler === 'function') {
        event.currentTarget = this;
        inlineHandler.call(this, event);
      }
    }
  }

  dispatchEvent(event) {
    if (!event || !event.type) return true;
    event.target = event.target || this;
    const chain = [];
    let cur = this;
    while (cur) {
      chain.push(cur);
      if (cur.parentNode) cur = cur.parentNode;
      else if (cur.nodeType === 9 && cur.defaultView) cur = cur.defaultView;
      else break;
    }
    for (let i = 0; i < chain.length; i++) {
      const target = chain[i];
      if (i > 0 && !event.bubbles) break;
      if (event._propagationStopped) break;
      target._invokeListeners(event);
    }
    return !event.defaultPrevented;
  }

  getListenerCount(type) {
    if (type !== undefined) return (this._listeners.get(type) || []).length;
    let total = 0;
    for (const list of this._listeners.values()) total += list.length;
    return total;
  }
}

function kebabToCamel(str) {
  return String(str).replace(/-([a-z])/g, (_, c) => c.toUpperCase());
}

function camelToKebab(str) {
  return String(str).replace(/[A-Z]/g, m => `-${m.toLowerCase()}`);
}

class MockNode extends MockEventTarget {
  constructor(ownerDocument, nodeType, nodeName) {
    super();
    this.ownerDocument = ownerDocument;
    this.nodeType = nodeType;
    this.nodeName = nodeName;
    this.parentNode = null;
    this.childNodes = [];
  }

  get parentElement() {
    return this.parentNode && this.parentNode.nodeType === 1 ? this.parentNode : null;
  }

  get isConnected() {
    let cur = this;
    while (cur) {
      if (cur.nodeType === 9) return true;
      cur = cur.parentNode;
    }
    return false;
  }

  get firstChild() {
    return this.childNodes[0] || null;
  }

  get lastChild() {
    return this.childNodes[this.childNodes.length - 1] || null;
  }

  get nextSibling() {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx >= 0 ? (this.parentNode.childNodes[idx + 1] || null) : null;
  }

  get previousSibling() {
    if (!this.parentNode) return null;
    const idx = this.parentNode.childNodes.indexOf(this);
    return idx > 0 ? this.parentNode.childNodes[idx - 1] : null;
  }

  appendChild(node) {
    if (!node) return node;
    if (node.nodeType === 11) {
      for (const c of [...node.childNodes]) this.appendChild(c);
      return node;
    }
    if (node.parentNode) node.parentNode.removeChild(node);
    node.parentNode = this;
    this.childNodes.push(node);
    return node;
  }

  insertBefore(newNode, refNode) {
    if (!refNode) return this.appendChild(newNode);
    if (newNode.nodeType === 11) {
      for (const c of [...newNode.childNodes]) this.insertBefore(c, refNode);
      return newNode;
    }
    if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
    const idx = this.childNodes.indexOf(refNode);
    if (idx < 0) return this.appendChild(newNode);
    newNode.parentNode = this;
    this.childNodes.splice(idx, 0, newNode);
    return newNode;
  }

  removeChild(node) {
    const idx = this.childNodes.indexOf(node);
    if (idx >= 0) {
      this.childNodes.splice(idx, 1);
      node.parentNode = null;
    }
    return node;
  }

  replaceChild(newNode, oldNode) {
    const idx = this.childNodes.indexOf(oldNode);
    if (idx < 0) return oldNode;
    if (newNode.parentNode) newNode.parentNode.removeChild(newNode);
    newNode.parentNode = this;
    oldNode.parentNode = null;
    this.childNodes.splice(idx, 1, newNode);
    return oldNode;
  }

  remove() {
    if (this.parentNode) this.parentNode.removeChild(this);
  }

  contains(other) {
    let cur = other;
    while (cur) {
      if (cur === this) return true;
      cur = cur.parentNode;
    }
    return false;
  }
}

class MockTextNode extends MockNode {
  constructor(ownerDocument, text = '') {
    super(ownerDocument, 3, '#text');
    this._data = String(text ?? '');
  }

  get nodeValue() { return this._data; }
  set nodeValue(v) { this._data = String(v ?? ''); }
  get data() { return this._data; }
  set data(v) { this._data = String(v ?? ''); }
  get textContent() { return this._data; }
  set textContent(v) { this._data = String(v ?? ''); }

  cloneNode() {
    return new MockTextNode(this.ownerDocument, this._data);
  }
}

class MockCommentNode extends MockNode {
  constructor(ownerDocument, text = '') {
    super(ownerDocument, 8, '#comment');
    this._data = String(text ?? '');
  }

  get textContent() { return this._data; }
  cloneNode() { return new MockCommentNode(this.ownerDocument, this._data); }
}

class MockDocumentFragment extends MockNode {
  constructor(ownerDocument) {
    super(ownerDocument, 11, '#document-fragment');
  }

  get children() {
    return this.childNodes.filter(c => c.nodeType === 1);
  }

  append(...nodes) {
    for (const n of nodes) {
      this.appendChild(typeof n === 'string' ? new MockTextNode(this.ownerDocument, n) : n);
    }
  }

  querySelector(sel) {
    return querySelectorIn(this, sel);
  }

  querySelectorAll(sel) {
    return querySelectorAllIn(this, sel);
  }
}

function createStyleProxy(element) {
  const store = new Map();
  const api = {
    setProperty(name, value) {
      const k = camelToKebab(name).toLowerCase();
      if (value === null || value === undefined || value === '') store.delete(k);
      else store.set(k, String(value));
      element._syncStyleAttr(store);
    },
    getPropertyValue(name) {
      return store.get(camelToKebab(name).toLowerCase()) || '';
    },
    removeProperty(name) {
      const k = camelToKebab(name).toLowerCase();
      const prev = store.get(k) || '';
      store.delete(k);
      element._syncStyleAttr(store);
      return prev;
    },
    _loadCssText(css) {
      store.clear();
      for (const part of String(css || '').split(';')) {
        const idx = part.indexOf(':');
        if (idx > 0) {
          const k = part.slice(0, idx).trim().toLowerCase();
          const v = part.slice(idx + 1).trim();
          if (k && v) store.set(k, v);
        }
      }
    },
    _toCssText() {
      return [...store.entries()].map(([k, v]) => `${k}: ${v}`).join('; ');
    },
  };
  return new Proxy(api, {
    get(target, prop) {
      if (prop === 'cssText') return target._toCssText();
      if (prop in target) return target[prop];
      if (typeof prop === 'string') return store.get(camelToKebab(prop).toLowerCase()) || '';
      return undefined;
    },
    set(target, prop, value) {
      if (prop === 'cssText') {
        target._loadCssText(value);
        element._syncStyleAttr(store);
        return true;
      }
      if (typeof prop === 'string') {
        target.setProperty(prop, value);
        return true;
      }
      return false;
    },
  });
}

function createClassList(element) {
  const tokens = () => String(element._attrs.get('class') || '').trim().split(/\s+/).filter(Boolean);
  const save = arr => {
    const joined = arr.join(' ');
    if (joined) element._attrs.set('class', joined);
    else element._attrs.delete('class');
  };
  return {
    add(...names) {
      const set = new Set(tokens());
      for (const n of names) if (n) set.add(String(n));
      save([...set]);
    },
    remove(...names) {
      const drop = new Set(names.map(String));
      save(tokens().filter(t => !drop.has(t)));
    },
    contains(name) {
      return tokens().includes(String(name));
    },
    toggle(name, force) {
      const has = this.contains(name);
      const shouldAdd = force !== undefined ? Boolean(force) : !has;
      if (shouldAdd) this.add(name);
      else this.remove(name);
      return shouldAdd;
    },
    replace(oldName, newName) {
      const arr = tokens();
      const idx = arr.indexOf(String(oldName));
      if (idx < 0) return false;
      arr[idx] = String(newName);
      save(arr);
      return true;
    },
    get length() { return tokens().length; },
    toString() { return tokens().join(' '); },
    [Symbol.iterator]() { return tokens()[Symbol.iterator](); },
  };
}

function createDatasetProxy(element) {
  return new Proxy({}, {
    get(_, prop) {
      if (typeof prop !== 'string') return undefined;
      const attr = `data-${camelToKebab(prop)}`;
      return element._attrs.has(attr) ? element._attrs.get(attr) : undefined;
    },
    set(_, prop, value) {
      if (typeof prop !== 'string') return false;
      const attr = `data-${camelToKebab(prop)}`;
      element._attrs.set(attr, String(value));
      return true;
    },
    deleteProperty(_, prop) {
      if (typeof prop !== 'string') return false;
      element._attrs.delete(`data-${camelToKebab(prop)}`);
      return true;
    },
    has(_, prop) {
      if (typeof prop !== 'string') return false;
      return element._attrs.has(`data-${camelToKebab(prop)}`);
    },
    ownKeys() {
      const keys = [];
      for (const k of element._attrs.keys()) {
        if (k.startsWith('data-')) keys.push(kebabToCamel(k.slice(5)));
      }
      return keys;
    },
    getOwnPropertyDescriptor(_, prop) {
      const attr = `data-${camelToKebab(String(prop))}`;
      if (!element._attrs.has(attr)) return undefined;
      return { enumerable: true, configurable: true, value: element._attrs.get(attr) };
    },
  });
}

class MockElement extends MockNode {
  constructor(ownerDocument, tagName) {
    const upper = String(tagName).toUpperCase();
    super(ownerDocument, 1, upper);
    this.tagName = upper;
    this.localName = upper.toLowerCase();
    this._attrs = new Map();
    this.style = createStyleProxy(this);
    this.classList = createClassList(this);
    this.dataset = createDatasetProxy(this);
    this._value = undefined;
    this._checked = false;
    this._disabled = false;
    this._selected = false;
    this.scrollTop = 0;
    this.scrollHeight = 100;
    this.clientWidth = 800;
    this.clientHeight = 600;
    this.complete = false;
    this.naturalWidth = 0;
    this.naturalHeight = 0;
    this.onload = null;
    this.onerror = null;
  }

  _syncStyleAttr(store) {
    const css = [...store.entries()].map(([k, v]) => `${k}: ${v}`).join('; ');
    if (css) this._attrs.set('style', css);
    else this._attrs.delete('style');
  }

  get attributes() {
    return [...this._attrs.entries()].map(([name, value]) => ({ name, value }));
  }

  getAttribute(name) {
    const key = String(name).toLowerCase();
    return this._attrs.has(key) ? this._attrs.get(key) : null;
  }

  setAttribute(name, value) {
    const key = String(name).toLowerCase();
    const str = String(value);
    this._attrs.set(key, str);
    if (key === 'style') this.style._loadCssText(str);
    if (key === 'value') this._value = str;
    if (key === 'checked') this._checked = true;
    if (key === 'disabled') this._disabled = true;
    if (key === 'selected') this._selected = true;
  }

  removeAttribute(name) {
    const key = String(name).toLowerCase();
    this._attrs.delete(key);
    if (key === 'style') this.style._loadCssText('');
    if (key === 'checked') this._checked = false;
    if (key === 'disabled') this._disabled = false;
    if (key === 'selected') this._selected = false;
  }

  hasAttribute(name) {
    return this._attrs.has(String(name).toLowerCase());
  }

  get id() { return this.getAttribute('id') || ''; }
  set id(v) { this.setAttribute('id', v); }

  get className() { return this.getAttribute('class') || ''; }
  set className(v) {
    const s = String(v ?? '');
    if (s) this._attrs.set('class', s);
    else this._attrs.delete('class');
  }

  get name() { return this.getAttribute('name') || ''; }
  set name(v) { this.setAttribute('name', v); }

  get type() { return this.getAttribute('type') || (this.tagName === 'BUTTON' ? 'submit' : 'text'); }
  set type(v) { this.setAttribute('type', v); }

  get placeholder() { return this.getAttribute('placeholder') || ''; }
  set placeholder(v) { this.setAttribute('placeholder', v); }

  get title() { return this.getAttribute('title') || ''; }
  set title(v) { this.setAttribute('title', v); }

  get href() { return this.getAttribute('href') || ''; }
  set href(v) { this.setAttribute('href', v); }

  get src() { return this.getAttribute('src') || ''; }
  set src(v) { this.setAttribute('src', v); }

  get alt() { return this.getAttribute('alt') || ''; }
  set alt(v) { this.setAttribute('alt', v); }

  get min() { return this.getAttribute('min') || ''; }
  set min(v) { this.setAttribute('min', v); }

  get max() { return this.getAttribute('max') || ''; }
  set max(v) { this.setAttribute('max', v); }

  get step() { return this.getAttribute('step') || ''; }
  set step(v) { this.setAttribute('step', v); }

  get rows() { return Number(this.getAttribute('rows') || 2); }
  set rows(v) { this.setAttribute('rows', v); }

  get open() { return this.hasAttribute('open'); }
  set open(v) { if (v) this.setAttribute('open', ''); else this.removeAttribute('open'); }

  get disabled() { return this._disabled || this.hasAttribute('disabled'); }
  set disabled(v) {
    this._disabled = Boolean(v);
    if (this._disabled) this._attrs.set('disabled', '');
    else this._attrs.delete('disabled');
  }

  get checked() { return this._checked; }
  set checked(v) { this._checked = Boolean(v); }

  get selected() { return this._selected; }
  set selected(v) { this._selected = Boolean(v); }

  get options() {
    return this.tagName === 'SELECT' ? this.querySelectorAll('option') : [];
  }

  get value() {
    if (this.tagName === 'SELECT') {
      if (this._value !== undefined) return this._value;
      const opts = this.options;
      const sel = opts.find(o => o.selected) || opts[0];
      return sel ? sel.value : '';
    }
    if (this.tagName === 'OPTION') {
      return this._value !== undefined ? this._value : this.textContent;
    }
    return this._value !== undefined ? this._value : '';
  }

  set value(v) {
    const str = String(v ?? '');
    this._value = str;
    if (this.tagName === 'SELECT') {
      for (const opt of this.options) {
        opt._selected = opt.value === str;
      }
    }
  }

  get children() {
    return this.childNodes.filter(c => c.nodeType === 1);
  }

  get firstElementChild() {
    return this.children[0] || null;
  }

  get lastElementChild() {
    const ch = this.children;
    return ch[ch.length - 1] || null;
  }

  get nextElementSibling() {
    let cur = this.nextSibling;
    while (cur && cur.nodeType !== 1) cur = cur.nextSibling;
    return cur || null;
  }

  get previousElementSibling() {
    let cur = this.previousSibling;
    while (cur && cur.nodeType !== 1) cur = cur.previousSibling;
    return cur || null;
  }

  get textContent() {
    return this.childNodes.map(c => (c.nodeType === 8 ? '' : c.textContent)).join('');
  }

  set textContent(val) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    const str = String(val ?? '');
    if (str.length > 0) {
      this.appendChild(new MockTextNode(this.ownerDocument, str));
    }
  }

  get innerText() { return this.textContent; }
  set innerText(v) { this.textContent = v; }

  get innerHTML() {
    return this.childNodes.map(serializeNode).join('');
  }

  set innerHTML(html) {
    if (this.ownerDocument) {
      this.ownerDocument._innerHtmlWriteCount = (this.ownerDocument._innerHtmlWriteCount || 0) + 1;
    }
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    mountHtml(this, String(html ?? ''));
  }

  get outerHTML() {
    return serializeNode(this);
  }

  append(...nodes) {
    for (const n of nodes) {
      if (n === null || n === undefined) continue;
      this.appendChild(typeof n === 'string' || typeof n === 'number'
        ? new MockTextNode(this.ownerDocument, String(n))
        : n);
    }
  }

  prepend(...nodes) {
    const ref = this.firstChild;
    for (const n of nodes) {
      if (n === null || n === undefined) continue;
      const node = typeof n === 'string' || typeof n === 'number'
        ? new MockTextNode(this.ownerDocument, String(n))
        : n;
      this.insertBefore(node, ref);
    }
  }

  replaceChildren(...nodes) {
    for (const c of this.childNodes) c.parentNode = null;
    this.childNodes = [];
    this.append(...nodes);
  }

  before(...nodes) {
    if (!this.parentNode) return;
    for (const n of nodes) {
      const node = typeof n === 'string' ? new MockTextNode(this.ownerDocument, n) : n;
      this.parentNode.insertBefore(node, this);
    }
  }

  after(...nodes) {
    if (!this.parentNode) return;
    const ref = this.nextSibling;
    for (const n of nodes) {
      const node = typeof n === 'string' ? new MockTextNode(this.ownerDocument, n) : n;
      this.parentNode.insertBefore(node, ref);
    }
  }

  cloneNode(deep = false) {
    const copy = new MockElement(this.ownerDocument, this.tagName);
    for (const [k, v] of this._attrs.entries()) copy.setAttribute(k, v);
    copy._value = this._value;
    copy._checked = this._checked;
    copy._disabled = this._disabled;
    copy._selected = this._selected;
    if (deep) {
      for (const c of this.childNodes) copy.appendChild(c.cloneNode(true));
    }
    return copy;
  }

  matches(selector) {
    return matchesSelectorList(this, selector);
  }

  closest(selector) {
    let cur = this;
    while (cur && cur.nodeType === 1) {
      if (cur.matches(selector)) return cur;
      cur = cur.parentElement;
    }
    return null;
  }

  querySelector(selector) {
    return querySelectorIn(this, selector);
  }

  querySelectorAll(selector) {
    return querySelectorAllIn(this, selector);
  }

  getElementsByTagName(tag) {
    const upper = String(tag).toUpperCase();
    return collectElements(this).filter(el => upper === '*' || el.tagName === upper);
  }

  getElementsByClassName(cls) {
    const needed = String(cls).trim().split(/\s+/).filter(Boolean);
    return collectElements(this).filter(el => needed.every(c => el.classList.contains(c)));
  }

  focus() {
    if (this.ownerDocument) this.ownerDocument.activeElement = this;
    this.dispatchEvent(new MockEvent('focus', { bubbles: false }));
  }

  blur() {
    if (this.ownerDocument && this.ownerDocument.activeElement === this) {
      this.ownerDocument.activeElement = this.ownerDocument.body;
    }
    this.dispatchEvent(new MockEvent('blur', { bubbles: false }));
  }

  click() {
    if (this.disabled) return;
    if (this.tagName === 'INPUT' && this.type === 'checkbox') {
      this._checked = !this._checked;
      this.dispatchEvent(new MockEvent('change', { bubbles: true }));
    } else if (this.tagName === 'INPUT' && this.type === 'radio') {
      if (this.name && this.ownerDocument) {
        for (const r of this.ownerDocument.querySelectorAll(`input[type="radio"][name="${this.name}"]`)) {
          r._checked = false;
        }
      }
      this._checked = true;
      this.dispatchEvent(new MockEvent('change', { bubbles: true }));
    }
    this.dispatchEvent(new MockEvent('click', { bubbles: true, cancelable: true }));
  }

  scrollIntoView() {}

  getBoundingClientRect() {
    return { top: 0, left: 0, right: this.clientWidth, bottom: this.clientHeight, width: this.clientWidth, height: this.clientHeight };
  }
}

function serializeNode(node) {
  if (node.nodeType === 3) return node.data;
  if (node.nodeType === 8) return `<!--${node._data}-->`;
  if (node.nodeType !== 1) return '';
  const tag = node.localName;
  const attrs = [...node._attrs.entries()].map(([k, v]) => ` ${k}="${v.replace(/"/g, '&quot;')}"`).join('');
  const voidTags = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
  if (voidTags.has(tag)) return `<${tag}${attrs}>`;
  return `<${tag}${attrs}>${node.childNodes.map(serializeNode).join('')}</${tag}>`;
}

// ============================================================================
// CSS Selector Engine
// ============================================================================
function splitTopLevel(str, delim) {
  const out = [];
  let cur = '';
  let depthParen = 0;
  let depthBracket = 0;
  let quote = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (quote) {
      cur += ch;
      if (ch === quote && str[i - 1] !== '\\') quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') depthParen++;
    else if (ch === ')') depthParen = Math.max(0, depthParen - 1);
    else if (ch === '[') depthBracket++;
    else if (ch === ']') depthBracket = Math.max(0, depthBracket - 1);
    if (ch === delim && depthParen === 0 && depthBracket === 0) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

function tokenizeComplexSelector(sel) {
  // Returns array of { compound, combinatorBefore } where combinatorBefore is null | ' ' | '>' | '+' | '~'
  const tokens = [];
  let cur = '';
  let depthParen = 0;
  let depthBracket = 0;
  let quote = '';
  let pendingComb = null;

  const flush = comb => {
    if (cur.trim()) {
      tokens.push({ compound: cur.trim(), combinatorBefore: pendingComb });
      cur = '';
    }
    if (comb) pendingComb = comb;
  };

  for (let i = 0; i < sel.length; i++) {
    const ch = sel[i];
    if (quote) {
      cur += ch;
      if (ch === quote && sel[i - 1] !== '\\') quote = '';
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
      continue;
    }
    if (ch === '(') { depthParen++; cur += ch; continue; }
    if (ch === ')') { depthParen = Math.max(0, depthParen - 1); cur += ch; continue; }
    if (ch === '[') { depthBracket++; cur += ch; continue; }
    if (ch === ']') { depthBracket = Math.max(0, depthBracket - 1); cur += ch; continue; }

    if (depthParen === 0 && depthBracket === 0) {
      if (ch === '>' || ch === '+' || ch === '~') {
        flush(ch);
        continue;
      }
      if (/\s/.test(ch)) {
        if (cur.trim()) {
          flush(' ');
        }
        continue;
      }
    }
    cur += ch;
  }
  flush(null);
  return tokens;
}

function matchesCompound(el, compound) {
  if (!el || el.nodeType !== 1) return false;
  let i = 0;
  const s = compound.trim();
  while (i < s.length) {
    const ch = s[i];
    if (ch === '*') {
      i++;
    } else if (ch === '#') {
      const m = s.slice(i + 1).match(/^[^\s.#[:]+/);
      if (!m) return false;
      if (el.id !== m[0]) return false;
      i += 1 + m[0].length;
    } else if (ch === '.') {
      const m = s.slice(i + 1).match(/^[^\s.#[:]+/);
      if (!m) return false;
      if (!el.classList.contains(m[0])) return false;
      i += 1 + m[0].length;
    } else if (ch === '[') {
      let end = i + 1;
      let q = '';
      while (end < s.length) {
        if (q) { if (s[end] === q) q = ''; }
        else if (s[end] === '"' || s[end] === "'") q = s[end];
        else if (s[end] === ']') break;
        end++;
      }
      const inside = s.slice(i + 1, end).trim();
      const attrMatch = inside.match(/^([^\s=~|^$*]+)(?:\s*([~|^$*]?=)\s*(?:"([^"]*)"|'([^']*)'|([^\s\]]+)))?$/);
      if (!attrMatch) return false;
      const attrName = attrMatch[1].toLowerCase();
      const op = attrMatch[2];
      const expected = attrMatch[3] ?? attrMatch[4] ?? attrMatch[5] ?? '';
      const has = el.hasAttribute(attrName);
      if (!op) {
        if (!has) return false;
      } else {
        if (!has) return false;
        const actual = el.getAttribute(attrName) || '';
        if (op === '=' && actual !== expected) return false;
        if (op === '^=' && !actual.startsWith(expected)) return false;
        if (op === '$=' && !actual.endsWith(expected)) return false;
        if (op === '*=' && !actual.includes(expected)) return false;
        if (op === '~=' && !actual.split(/\s+/).includes(expected)) return false;
        if (op === '|=' && actual !== expected && !actual.startsWith(`${expected}-`)) return false;
      }
      i = end + 1;
    } else if (ch === ':') {
      const rest = s.slice(i + 1);
      if (rest.startsWith('not(')) {
        let depth = 0;
        let end = i + 4;
        while (end < s.length) {
          if (s[end] === '(') depth++;
          else if (s[end] === ')') {
            if (depth === 0) break;
            depth--;
          }
          end++;
        }
        const innerSel = s.slice(i + 5, end);
        if (matchesSelectorList(el, innerSel)) return false;
        i = end + 1;
      } else {
        const m = rest.match(/^[a-zA-Z-]+(?:\([^)]*\))?/);
        if (!m) return false;
        const pseudo = m[0];
        if (pseudo === 'checked' && !el.checked) return false;
        else if (pseudo === 'disabled' && !el.disabled) return false;
        else if (pseudo === 'enabled' && el.disabled) return false;
        else if (pseudo === 'first-child' && el.previousElementSibling !== null) return false;
        else if (pseudo === 'last-child' && el.nextElementSibling !== null) return false;
        i += 1 + pseudo.length;
      }
    } else {
      const m = s.slice(i).match(/^[a-zA-Z0-9_-]+/);
      if (!m) return false;
      if (el.localName !== m[0].toLowerCase()) return false;
      i += m[0].length;
    }
  }
  return true;
}

function matchesComplexSelector(el, sel) {
  const parts = tokenizeComplexSelector(sel);
  if (parts.length === 0) return false;
  if (!matchesCompound(el, parts[parts.length - 1].compound)) return false;

  const matchAt = (node, idx) => {
    if (idx === 0) return true;
    const comb = parts[idx].combinatorBefore;
    const prevCompound = parts[idx - 1].compound;
    if (comb === '>') {
      const p = node.parentElement;
      return Boolean(p && matchesCompound(p, prevCompound) && matchAt(p, idx - 1));
    }
    if (comb === ' ') {
      let p = node.parentElement;
      while (p) {
        if (matchesCompound(p, prevCompound) && matchAt(p, idx - 1)) return true;
        p = p.parentElement;
      }
      return false;
    }
    if (comb === '+') {
      const prev = node.previousElementSibling;
      return Boolean(prev && matchesCompound(prev, prevCompound) && matchAt(prev, idx - 1));
    }
    if (comb === '~') {
      let prev = node.previousElementSibling;
      while (prev) {
        if (matchesCompound(prev, prevCompound) && matchAt(prev, idx - 1)) return true;
        prev = prev.previousElementSibling;
      }
      return false;
    }
    return false;
  };

  return matchAt(el, parts.length - 1);
}

function matchesSelectorList(el, selectorList) {
  const list = splitTopLevel(String(selectorList || ''), ',');
  return list.some(sel => matchesComplexSelector(el, sel));
}

function collectElements(root) {
  const out = [];
  const walk = node => {
    for (const c of node.childNodes) {
      if (c.nodeType === 1) {
        out.push(c);
        walk(c);
      }
    }
  };
  walk(root);
  return out;
}

function querySelectorAllIn(root, selector) {
  return collectElements(root).filter(el => matchesSelectorList(el, selector));
}

function querySelectorIn(root, selector) {
  for (const el of collectElements(root)) {
    if (matchesSelectorList(el, selector)) return el;
  }
  return null;
}

// ============================================================================
// Lightweight HTML Template Mounter (Test-Harness Only — for loading real src HTML)
// ============================================================================
const VOID_TAGS = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const RAW_TEXT_TAGS = new Set(['style', 'script']);

function decodeHtmlEntities(str) {
  return String(str)
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

export function applyStCustomClassPrefix(html) {
  return String(html || '').replace(/\bclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gi, (full, dq, sq) => {
    const raw = dq !== undefined ? dq : sq;
    const quote = dq !== undefined ? '"' : "'";
    const prefixed = raw
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map(cls => (cls.startsWith('custom-') ? cls : `custom-${cls}`))
      .join(' ');
    return `class=${quote}${prefixed}${quote}`;
  });
}

export function mountHtml(parent, html) {
  const doc = parent.nodeType === 9 ? parent : parent.ownerDocument;
  const stack = [parent];
  const src = String(html || '');
  let pos = 0;

  while (pos < src.length) {
    const curParent = stack[stack.length - 1];
    if (curParent.nodeType === 1 && RAW_TEXT_TAGS.has(curParent.localName)) {
      const closeRe = new RegExp(`</${curParent.localName}\\s*>`, 'i');
      const rest = src.slice(pos);
      const m = closeRe.exec(rest);
      if (!m) {
        curParent.appendChild(new MockTextNode(doc, rest));
        break;
      }
      if (m.index > 0) curParent.appendChild(new MockTextNode(doc, rest.slice(0, m.index)));
      pos += m.index + m[0].length;
      if (stack.length > 1) stack.pop();
      continue;
    }

    const lt = src.indexOf('<', pos);
    if (lt < 0) {
      const text = src.slice(pos);
      if (text) curParent.appendChild(new MockTextNode(doc, decodeHtmlEntities(text)));
      break;
    }
    if (lt > pos) {
      curParent.appendChild(new MockTextNode(doc, decodeHtmlEntities(src.slice(pos, lt))));
    }

    // Comment
    if (src.startsWith('<!--', lt)) {
      const end = src.indexOf('-->', lt + 4);
      if (end < 0) break;
      curParent.appendChild(new MockCommentNode(doc, src.slice(lt + 4, end)));
      pos = end + 3;
      continue;
    }

    // Closing tag
    if (src.startsWith('</', lt)) {
      const gt = src.indexOf('>', lt + 2);
      if (gt < 0) break;
      const closeName = src.slice(lt + 2, gt).trim().toLowerCase();
      for (let idx = stack.length - 1; idx >= 1; idx--) {
        if (stack[idx].localName === closeName) {
          stack.length = idx;
          break;
        }
      }
      pos = gt + 1;
      continue;
    }

    // Opening tag
    let gt = lt + 1;
    let quote = '';
    while (gt < src.length) {
      const c = src[gt];
      if (quote) { if (c === quote) quote = ''; }
      else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      gt++;
    }
    if (gt >= src.length) break;
    const rawTag = src.slice(lt + 1, gt).trim();
    const selfClosing = rawTag.endsWith('/');
    const cleanTag = selfClosing ? rawTag.slice(0, -1).trim() : rawTag;
    const nameMatch = cleanTag.match(/^([a-zA-Z][a-zA-Z0-9:-]*)/);
    if (!nameMatch) {
      pos = gt + 1;
      continue;
    }
    const tagName = nameMatch[1].toLowerCase();
    const el = new MockElement(doc, tagName);
    const attrStr = cleanTag.slice(nameMatch[0].length);
    const attrRe = /([a-zA-Z_:@-][a-zA-Z0-9_.:@-]*)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
    let am;
    while ((am = attrRe.exec(attrStr)) !== null) {
      const attrName = am[1];
      const attrVal = am[2] ?? am[3] ?? am[4] ?? '';
      el.setAttribute(attrName, decodeHtmlEntities(attrVal));
    }
    curParent.appendChild(el);
    if (!selfClosing && !VOID_TAGS.has(tagName)) {
      stack.push(el);
    }
    pos = gt + 1;
  }
  return parent;
}

// ============================================================================
// Mock Document & Window/HOST Environment
// ============================================================================
class MockDocument extends MockNode {
  constructor() {
    super(null, 9, '#document');
    this.ownerDocument = this;
    this.defaultView = null;
    this.readyState = 'complete';
    this.documentElement = new MockElement(this, 'html');
    this.head = new MockElement(this, 'head');
    this.body = new MockElement(this, 'body');
    this.documentElement.appendChild(this.head);
    this.documentElement.appendChild(this.body);
    this.appendChild(this.documentElement);
    this.activeElement = this.body;
    this._innerHtmlWriteCount = 0;
  }

  createElement(tag) {
    return new MockElement(this, tag);
  }

  createElementNS(_ns, tag) {
    return new MockElement(this, tag);
  }

  createTextNode(text) {
    return new MockTextNode(this, text);
  }

  createComment(text) {
    return new MockCommentNode(this, text);
  }

  createDocumentFragment() {
    return new MockDocumentFragment(this);
  }

  getElementById(id) {
    const target = String(id);
    return collectElements(this).find(el => el.id === target) || null;
  }

  querySelector(sel) {
    return querySelectorIn(this, sel);
  }

  querySelectorAll(sel) {
    return querySelectorAllIn(this, sel);
  }

  getElementsByTagName(tag) {
    const upper = String(tag).toUpperCase();
    return collectElements(this).filter(el => upper === '*' || el.tagName === upper);
  }

  getElementsByClassName(cls) {
    const needed = String(cls).trim().split(/\s+/).filter(Boolean);
    return collectElements(this).filter(el => needed.every(c => el.classList.contains(c)));
  }
}

class MockStorage {
  constructor() {
    this._map = new Map();
  }
  get length() { return this._map.size; }
  key(i) { return [...this._map.keys()][i] ?? null; }
  getItem(k) { return this._map.has(String(k)) ? this._map.get(String(k)) : null; }
  setItem(k, v) { this._map.set(String(k), String(v)); }
  removeItem(k) { this._map.delete(String(k)); }
  clear() { this._map.clear(); }
}

function createMockIndexedDB() {
  const dbs = new Map();
  const makeReq = (result, onDone) => {
    const req = { result, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
    queueMicrotask(() => {
      if (onDone) onDone(req);
      if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
    });
    return req;
  };
  return {
    open(name, version = 1) {
      let dbRecord = dbs.get(name);
      const isUpgrade = !dbRecord || dbRecord.version < version;
      if (!dbRecord) {
        dbRecord = { name, version, stores: new Map() };
        dbs.set(name, dbRecord);
      } else {
        dbRecord.version = version;
      }
      const dbHandle = {
        name,
        version,
        objectStoreNames: {
          contains: n => dbRecord.stores.has(n),
        },
        createObjectStore(storeName) {
          if (!dbRecord.stores.has(storeName)) dbRecord.stores.set(storeName, new Map());
          return {};
        },
        transaction(storeName) {
          const sName = Array.isArray(storeName) ? storeName[0] : storeName;
          if (!dbRecord.stores.has(sName)) dbRecord.stores.set(sName, new Map());
          const storeMap = dbRecord.stores.get(sName);
          const tx = { oncomplete: null, onerror: null };
          const scheduleComplete = () => queueMicrotask(() => { if (typeof tx.oncomplete === 'function') tx.oncomplete({ target: tx }); });
          tx.objectStore = () => ({
            get(k) { return makeReq(storeMap.get(k)); },
            put(val, k) {
              const key = k !== undefined ? k : (val?.key ?? val?.id);
              storeMap.set(key, structuredClone(val));
              scheduleComplete();
              return makeReq(key);
            },
            delete(k) {
              storeMap.delete(k);
              scheduleComplete();
              return makeReq(undefined);
            },
            getAll() { return makeReq([...storeMap.values()].map(v => structuredClone(v))); },
            count() { return makeReq(storeMap.size); },
            clear() {
              storeMap.clear();
              scheduleComplete();
              return makeReq(undefined);
            },
          });
          return tx;
        },
        close() {},
      };
      const req = { result: dbHandle, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
      queueMicrotask(() => {
        if (isUpgrade && typeof req.onupgradeneeded === 'function') {
          req.onupgradeneeded({ target: req });
        }
        if (typeof req.onsuccess === 'function') req.onsuccess({ target: req });
      });
      return req;
    },
  };
}

/**
 * Create a complete mocked SillyTavern + Tavern Helper + DOM HOST harness.
 */
export function createMockHost(options = {}) {
  const document = new MockDocument();
  const localStorage = options.localStorage || new MockStorage();
  const sessionStorage = new MockStorage();
  const indexedDB = createMockIndexedDB();

  const spies = {
    getWorldbookCalls: [],
    replaceWorldbookCalls: [],
    updateWorldbookCalls: [],
    createOrReplaceWorldbookCalls: [],
    rebindCharWorldbooksCalls: [],
    injectPromptsCalls: [],
    uninjectPromptsCalls: [],
    setExtensionPromptCalls: [],
    saveChatCalls: 0,
    saveChatDebouncedCalls: 0,
    saveMetadataCalls: 0,
    setChatMessageCalls: [],
    triggerSlashCalls: [],
    generateCalls: [],
    slashCommands: new Map(),
    toasts: [],
    eventOnCalls: 0,
    eventOffCalls: 0,
    activeEventListeners: new Map(),
    mutationObservers: [],
    intersectionObservers: [],
    resizeObservers: [],
    activeIntervals: new Map(),
    activeTimeouts: new Map(),
  };

  // Worldbook backing store
  const worldbooks = new Map();
  if (options.worldbooks) {
    for (const [k, v] of Object.entries(options.worldbooks)) {
      worldbooks.set(k, structuredClone(v));
    }
  } else {
    worldbooks.set('KinderSurprise', structuredClone(options.worldbookEntries || []));
  }

  // Chat & MVU backing store
  const chat = options.chat ? structuredClone(options.chat) : [
    {
      name: 'KinderSurprise',
      is_user: false,
      mes: options.firstMes || '<div id="ks-opening-shell"><span id="ks-opening-mount" data-ks-opening="1"></span></div><!-- /ks-opening-shell --><StatusPlaceHolderImpl/>',
      variables: [structuredClone(options.initialMvuData || { stat_data: {} })],
      swipe_id: 0,
    },
  ];
  const chatMetadata = options.chatMetadata ? structuredClone(options.chatMetadata) : {
    world_info: 'KinderSurprise',
  };

  let latestMvuData = structuredClone(options.initialMvuData || { stat_data: {} });
  if (chat[0]?.variables?.[0] && !options.initialMvuData) {
    latestMvuData = structuredClone(chat[0].variables[0]);
  }

  const Mvu = {
    events: {
      VARIABLE_INITIALIZED: 'mvu:variable_initialized',
      VARIABLE_UPDATE_STARTED: 'mvu:variable_update_started',
      VARIABLE_UPDATE_ENDED: 'mvu:variable_update_ended',
      SINGLE_VARIABLE_UPDATED: 'mvu:single_variable_updated',
    },
    getMvuData(opts = {}) {
      if (opts?.type === 'message' && Number.isInteger(opts.message_id) && chat[opts.message_id]?.variables?.[0]) {
        return structuredClone(chat[opts.message_id].variables[0]);
      }
      return structuredClone(latestMvuData);
    },
    async replaceMvuData(data, opts = {}) {
      latestMvuData = structuredClone(data);
      const idx = opts?.type === 'message' && Number.isInteger(opts.message_id) ? opts.message_id : chat.length - 1;
      if (chat[idx]) {
        chat[idx].variables = [structuredClone(data)];
      }
      return true;
    },
  };

  const eventBus = new Map();
  function eventOn(name, fn) {
    spies.eventOnCalls++;
    const set = eventBus.get(name) || new Set();
    set.add(fn);
    eventBus.set(name, set);
    spies.activeEventListeners.set(name, set.size);
    const disposer = () => {
      if (set.delete(fn)) {
        spies.eventOffCalls++;
        spies.activeEventListeners.set(name, set.size);
      }
    };
    return { stop: disposer };
  }

  function eventRemoveListener(name, fn) {
    const set = eventBus.get(name);
    if (set && set.delete(fn)) {
      spies.eventOffCalls++;
      spies.activeEventListeners.set(name, set.size);
    }
  }

  function eventEmit(name, ...args) {
    const set = eventBus.get(name);
    if (!set) return;
    for (const fn of [...set]) fn(...args);
  }

  function getActiveEventListenerCount() {
    let total = 0;
    for (const set of eventBus.values()) total += set.size;
    return total;
  }

  // Worldbook APIs
  let charWbBinding = { primary: 'KinderSurprise', additional: [] };

  async function getWorldbook(name) {
    spies.getWorldbookCalls.push(name);
    if (!name || typeof name !== 'string') return [];
    const list = worldbooks.get(name);
    return list ? structuredClone(list) : [];
  }

  async function replaceWorldbook(name, entries) {
    spies.replaceWorldbookCalls.push({ name, count: entries?.length ?? 0, entries: structuredClone(entries) });
    worldbooks.set(name, structuredClone(entries));
    return true;
  }

  async function updateWorldbookWith(name, updater) {
    const current = worldbooks.has(name) ? structuredClone(worldbooks.get(name)) : [];
    const next = typeof updater === 'function' ? await updater(current) : current;
    const finalList = Array.isArray(next) ? structuredClone(next) : current;
    worldbooks.set(name, finalList);
    spies.updateWorldbookCalls.push({ name, count: finalList.length });
    return structuredClone(finalList);
  }

  async function createOrReplaceWorldbook(name, entries = []) {
    const list = Array.isArray(entries) ? structuredClone(entries) : [];
    worldbooks.set(name, list);
    spies.createOrReplaceWorldbookCalls.push({ name, count: list.length });
    return true;
  }

  async function rebindCharWorldbooks(target, bound) {
    spies.rebindCharWorldbooksCalls.push({ target, bound: structuredClone(bound) });
    if (bound && typeof bound === 'object') {
      charWbBinding = {
        primary: typeof bound.primary === 'string' ? bound.primary : charWbBinding.primary,
        additional: Array.isArray(bound.additional) ? [...bound.additional] : charWbBinding.additional,
      };
    }
    return structuredClone(charWbBinding);
  }

  function getWorldbookNames() {
    return [...worldbooks.keys()];
  }

  function getCharWorldbookNames() {
    return structuredClone(charWbBinding);
  }

  async function injectPrompts(prompts) {
    spies.injectPromptsCalls.push(structuredClone(prompts));
    return true;
  }

  async function uninjectPrompts(ids) {
    spies.uninjectPromptsCalls.push(structuredClone(ids));
    return true;
  }

  function setExtensionPrompt(...args) {
    spies.setExtensionPromptCalls.push(args);
  }

  function getChatMessages(range) {
    if (typeof range === 'number') {
      const idx = range < 0 ? chat.length + range : range;
      const m = chat[idx];
      return m ? [{ message_id: idx, name: m.name, role: m.is_user ? 'user' : 'assistant', message: m.mes }] : [];
    }
    return chat.map((m, i) => ({ message_id: i, name: m.name, role: m.is_user ? 'user' : 'assistant', message: m.mes }));
  }

  async function setChatMessage(patchOrText, id = 0, opts = {}) {
    const msgText = typeof patchOrText === 'string'
      ? patchOrText
      : (typeof patchOrText?.message === 'string' ? patchOrText.message : (typeof id === 'string' ? id : ''));
    const msgId = typeof id === 'number' ? id : (typeof patchOrText === 'number' ? patchOrText : 0);
    spies.setChatMessageCalls.push({ message: msgText, id: msgId, opts, raw: patchOrText });
    if (chat[msgId] && msgText) {
      chat[msgId].mes = msgText;
    }
    return true;
  }

  function getLastMessageId() {
    return Math.max(0, chat.length - 1);
  }

  async function triggerSlash(cmd) {
    spies.triggerSlashCalls.push(cmd);
    return '';
  }

  async function generate(opts) {
    spies.generateCalls.push({ type: 'generate', opts });
    return options.mockGenerateReply || '【测试回复】已收到你的消息。';
  }

  async function generateRaw(opts) {
    spies.generateCalls.push({ type: 'generateRaw', opts });
    return options.mockGenerateReply || '【测试回复】已收到你的消息。';
  }

  const extensionSettings = options.extensionSettings || { regex: [] };

  const stContext = {
    chat,
    chatMetadata,
    characters: [{ name: 'KinderSurprise', data: { extensions: { world: 'KinderSurprise' } } }],
    characterId: 0,
    name1: options.userName || '旅行者',
    name2: 'KinderSurprise',
    extensionSettings,
    saveChat: async () => { spies.saveChatCalls++; },
    saveChatDebounced: () => { spies.saveChatDebouncedCalls++; },
    saveMetadata: async () => { spies.saveMetadataCalls++; },
    saveMetadataDebounced: () => { spies.saveMetadataCalls++; },
    setExtensionPrompt,
    eventSource: {
      on: eventOn,
      removeListener: eventRemoveListener,
      emit: eventEmit,
    },
    SlashCommandParser: {
      addCommandObject(cmdObj) {
        if (cmdObj?.name) spies.slashCommands.set(cmdObj.name, cmdObj);
      },
    },
    registerSlashCommand(name, cb, aliases, help) {
      spies.slashCommands.set(name, { name, callback: cb, aliases, help });
    },
  };

  class MockMutationObserver {
    constructor(cb) {
      this._cb = cb;
      this.connected = false;
      spies.mutationObservers.push(this);
    }
    observe(target, config) {
      this._target = target;
      this._config = config;
      this.connected = true;
    }
    disconnect() {
      this.connected = false;
    }
    takeRecords() { return []; }
    _trigger(records = []) {
      if (this.connected) this._cb(records, this);
    }
  }

  class MockIntersectionObserver {
    constructor(cb, opts) {
      this._cb = cb;
      this._opts = opts;
      this._targets = new Set();
      this.connected = true;
      spies.intersectionObservers.push(this);
    }
    observe(target) {
      this._targets.add(target);
      // Immediately notify intersection in headless tests unless deferred
      if (!options.deferIntersection) {
        this._cb([{ target, isIntersecting: true, intersectionRatio: 1 }], this);
      }
    }
    unobserve(target) {
      this._targets.delete(target);
    }
    disconnect() {
      this._targets.clear();
      this.connected = false;
    }
    _triggerAll(isIntersecting = true) {
      if (!this.connected || this._targets.size === 0) return;
      const entries = [...this._targets].map(target => ({ target, isIntersecting, intersectionRatio: isIntersecting ? 1 : 0 }));
      this._cb(entries, this);
    }
  }

  class MockResizeObserver {
    constructor(cb) {
      this._cb = cb;
      this._targets = new Set();
      this.connected = true;
      spies.resizeObservers.push(this);
    }
    observe(target) {
      if (target) this._targets.add(target);
    }
    unobserve(target) {
      this._targets.delete(target);
    }
    disconnect() {
      this._targets.clear();
      this.connected = false;
    }
    _trigger(target = null, rect = null) {
      if (!this.connected) return;
      const targets = target ? [target] : [...this._targets];
      if (!targets.length) return;
      const entries = targets.map(t => {
        const w = rect?.width ?? t?.clientWidth ?? 800;
        const h = rect?.height ?? t?.clientHeight ?? 600;
        return {
          target: t,
          contentRect: { width: w, height: h, top: 0, left: 0, right: w, bottom: h },
        };
      });
      this._cb(entries, this);
    }
  }

  const win = new MockEventTarget();
  document.defaultView = win;

  let nextTimerId = 1;
  const realSetTimeout = globalThis.setTimeout;
  const realClearTimeout = globalThis.clearTimeout;
  const realSetInterval = globalThis.setInterval;
  const realClearInterval = globalThis.clearInterval;

  function trackedSetTimeout(fn, ms = 0, ...args) {
    const id = nextTimerId++;
    const handle = realSetTimeout(() => {
      spies.activeTimeouts.delete(id);
      fn(...args);
    }, Math.min(Number(ms) || 0, 20));
    if (handle.unref) handle.unref();
    spies.activeTimeouts.set(id, handle);
    return { _id: id, _handle: handle };
  }

  function trackedClearTimeout(tok) {
    if (!tok) return;
    const id = typeof tok === 'object' ? tok._id : tok;
    const handle = (typeof tok === 'object' && tok._handle) ? tok._handle : spies.activeTimeouts.get(id);
    if (handle) realClearTimeout(handle);
    spies.activeTimeouts.delete(id);
  }

  function trackedSetInterval(fn, ms = 50, ...args) {
    const id = nextTimerId++;
    const handle = realSetInterval(() => fn(...args), Math.max(Number(ms) || 50, 20));
    if (handle.unref) handle.unref();
    spies.activeIntervals.set(id, handle);
    return { _id: id, _handle: handle };
  }

  function trackedClearInterval(tok) {
    if (!tok) return;
    const id = typeof tok === 'object' ? tok._id : tok;
    const handle = (typeof tok === 'object' && tok._handle) ? tok._handle : spies.activeIntervals.get(id);
    if (handle) realClearInterval(handle);
    spies.activeIntervals.delete(id);
  }

  const TavernHelper = {
    getWorldbook,
    replaceWorldbook,
    updateWorldbookWith,
    createOrReplaceWorldbook,
    rebindCharWorldbooks,
    getWorldbookNames,
    getCharWorldbookNames,
    injectPrompts,
    uninjectPrompts,
    getChatMessages,
    setChatMessage,
    getLastMessageId,
    eventOn,
    eventRemoveListener,
    eventEmit,
    triggerSlash,
    generate,
    generateRaw,
    getVariables: () => structuredClone(latestMvuData),
    replaceVariables: v => { latestMvuData = structuredClone(v); },
  };

  // Optional button click listeners (Tavern Helper button events)
  const buttonCallbacks = new Map();

  const jQueryFn = arg => {
    if (typeof arg === 'function') {
      arg();
      return;
    }
    if (typeof arg === 'string') {
      const els = document.querySelectorAll(arg);
      return {
        length: els.length,
        0: els[0],
        get: i => els[i],
        on: (ev, fn) => { for (const el of els) el.addEventListener(ev, fn); },
        val: v => (v === undefined ? (els[0]?.value ?? '') : (els.forEach(e => { e.value = v; }), undefined)),
        trigger: ev => els.forEach(e => e.dispatchEvent(new MockEvent(ev, { bubbles: true }))),
      };
    }
    return { length: 0, on() {}, val() { return ''; }, trigger() {} };
  };

  Object.assign(win, {
    window: win,
    self: win,
    parent: win,
    top: win,
    globalThis: win,
    document,
    localStorage,
    sessionStorage,
    indexedDB,
    innerWidth: options.innerWidth ?? 1440,
    innerHeight: options.innerHeight ?? 900,
    location: { href: 'http://localhost:8000/', origin: 'http://localhost:8000', protocol: 'http:' },
    navigator: { userAgent: 'MockBrowser/1.0', clipboard: { writeText: async () => {} } },
    Event: MockEvent,
    CustomEvent: MockCustomEvent,
    Node: MockNode,
    Element: MockElement,
    HTMLElement: MockElement,
    HTMLInputElement: MockElement,
    HTMLTextAreaElement: MockElement,
    HTMLSelectElement: MockElement,
    HTMLButtonElement: MockElement,
    MutationObserver: MockMutationObserver,
    IntersectionObserver: MockIntersectionObserver,
    ResizeObserver: MockResizeObserver,
    CSS: { escape: s => String(s).replace(/([^\w-])/g, '\\$1') },
    crypto: globalThis.crypto,
    performance: globalThis.performance,
    confirm: () => true,
    alert: msg => spies.toasts.push({ level: 'alert', message: String(msg) }),
    prompt: (_msg, def = '') => def,
    getComputedStyle: el => el.style,
    matchMedia: q => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }),
    requestAnimationFrame: cb => trackedSetTimeout(() => cb(Date.now()), 0),
    cancelAnimationFrame: id => trackedClearTimeout(id),
    setTimeout: trackedSetTimeout,
    clearTimeout: trackedClearTimeout,
    setInterval: trackedSetInterval,
    clearInterval: trackedClearInterval,
    queueMicrotask,
    URL,
    Blob,
    fetch: options.fetch || (async () => ({ ok: true, status: 200, json: async () => ({ choices: [{ message: { content: 'mock' } }] }), text: async () => '{}' })),
    console,
    structuredClone,
    JSON,
    Math,
    Date,
    RegExp,
    Array,
    Object,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    Error,
    TypeError,
    RangeError,
    Number,
    String,
    Boolean,
    Symbol,
    Proxy,
    Reflect,
    Intl,
    encodeURIComponent,
    decodeURIComponent,
    btoa: s => Buffer.from(String(s), 'binary').toString('base64'),
    atob: s => Buffer.from(String(s), 'base64').toString('binary'),
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    SillyTavern: { getContext: () => stContext },
    TavernHelper,
    Mvu,
    $: jQueryFn,
    jQuery: jQueryFn,
    _: createLodashMock(),
    z: createZodMock(),
    toastr: {
      info: m => spies.toasts.push({ level: 'info', message: m }),
      success: m => spies.toasts.push({ level: 'success', message: m }),
      warning: m => spies.toasts.push({ level: 'warning', message: m }),
      error: m => spies.toasts.push({ level: 'error', message: m }),
    },
    getWorldbook,
    replaceWorldbook,
    updateWorldbookWith,
    createOrReplaceWorldbook,
    rebindCharWorldbooks,
    getWorldbookNames,
    getCharWorldbookNames,
    injectPrompts,
    uninjectPrompts,
    setExtensionPrompt,
    getChatMessages,
    setChatMessage,
    getLastMessageId,
    eventOn,
    eventRemoveListener,
    eventEmit,
    triggerSlash,
    generate,
    generateRaw,
    getButtonEvent: name => `button:${name}`,
    registerSlashCommand: stContext.registerSlashCommand,
    SlashCommandParser: stContext.SlashCommandParser,
    getScriptButtons: () => [],
    replaceScriptButtons: () => {},
    getVariables: TavernHelper.getVariables,
    replaceVariables: TavernHelper.replaceVariables,
    getLatestMvuData: () => structuredClone(latestMvuData),
    setLatestMvuData: d => { latestMvuData = structuredClone(d); },
    _worldbooks: worldbooks,
    _buttonCallbacks: buttonCallbacks,
  });

  function cleanupAllTimers() {
    for (const id of [...spies.activeIntervals.keys()]) trackedClearInterval(id);
    for (const id of [...spies.activeTimeouts.keys()]) trackedClearTimeout(id);
  }

  return {
    HOST: win,
    document,
    spies,
    stContext,
    chat,
    chatMetadata,
    worldbooks,
    getActiveEventListenerCount,
    cleanupAllTimers,
  };
}

// ============================================================================
// Single-Source Injection Helper for Executing src/scripts/*.js in VM
// ============================================================================
function stripExportKeywords(source) {
  return String(source).replace(/^export\s+(?=(?:async\s+)?(?:function|const|let|var|class)\b)/gm, '');
}

let cachedInjectionContext = null;

export async function loadInjectionContext(force = false) {
  if (cachedInjectionContext && !force) return cachedInjectionContext;
  const registryUrl = pathToFileURL(path.join(PROJECT_ROOT, 'src', 'registry', 'index.mjs')).href;
  const regMod = await import(registryUrl);
  const snapshot = typeof regMod.getCompiledRegistrySnapshot === 'function'
    ? regMod.getCompiledRegistrySnapshot()
    : regMod.KS_REGISTRY;

  const mvuBridgeSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'mvu-bridge.js'), 'utf8');
  const charParserSrc = fs.readFileSync(path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'character-parser.js'), 'utf8');
  const mediaHelperPath = path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'media-helper.js');
  const mediaHelperSrc = fs.existsSync(mediaHelperPath) ? fs.readFileSync(mediaHelperPath, 'utf8') : '';
  const economyHelperPath = path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'economy-helper.js');
  const economyHelperSrc = fs.existsSync(economyHelperPath) ? fs.readFileSync(economyHelperPath, 'utf8') : '';
  const wbCodecPath = path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'worldbook-shard-codec.js');
  const wbCodecSrc = fs.existsSync(wbCodecPath) ? fs.readFileSync(wbCodecPath, 'utf8') : '';
  const cloudWbPath = path.join(PROJECT_ROOT, 'src', 'scripts', 'shared', 'cloud-worldbook-mounter.js');
  const cloudWbSrc = fs.existsSync(cloudWbPath) ? fs.readFileSync(cloudWbPath, 'utf8') : '';
  const statusShellPath = path.join(PROJECT_ROOT, 'src', 'ui', 'templates', 'status-bar-shell.html');
  const statusShellHtml = fs.existsSync(statusShellPath) ? fs.readFileSync(statusShellPath, 'utf8') : '';

  cachedInjectionContext = {
    registrySnapshot: snapshot,
    mvuBridgeCode: stripExportKeywords(mvuBridgeSrc),
    charParserCode: stripExportKeywords(charParserSrc),
    mediaHelperCode: stripExportKeywords(mediaHelperSrc),
    economyHelperCode: stripExportKeywords(economyHelperSrc),
    wbCodecCode: stripExportKeywords(wbCodecSrc),
    cloudWbCode: stripExportKeywords(cloudWbSrc),
    statusShellHtml,
  };
  return cachedInjectionContext;
}

export function compileScriptWithInjections(rawSource, ctx) {
  let out = String(rawSource);
  out = out.replace(/\/\*\s*__KS_INJECT_REGISTRY__\s*\*\//g, `const KS_REGISTRY = Object.freeze(${JSON.stringify(ctx.registrySnapshot)});`);
  out = out.replace(/\/\*\s*__KS_INJECT_MVU_BRIDGE__\s*\*\//g, () => ctx.mvuBridgeCode);
  out = out.replace(/\/\*\s*__KS_INJECT_CHAR_PARSER__\s*\*\//g, () => ctx.charParserCode);
  out = out.replace(/\/\*\s*__KS_INJECT_MEDIA_HELPER__\s*\*\//g, () => ctx.mediaHelperCode || '');
  out = out.replace(/\/\*\s*__KS_INJECT_ECONOMY_HELPER__\s*\*\//g, () => ctx.economyHelperCode || '');
  out = out.replace(/\/\*\s*__KS_INJECT_WB_CODEC__\s*\*\//g, () => ctx.wbCodecCode || '');
  out = out.replace(/\/\*\s*__KS_INJECT_CLOUD_WB__\s*\*\//g, () => ctx.cloudWbCode || '');
  out = out.replace(/\/\*\s*__KS_INJECT_STATUS_SHELL__\s*\*\//g, `const KS_STATUS_SHELL_HTML = ${JSON.stringify(ctx.statusShellHtml)};`);
  return out;
}

export async function runScriptInMockHost(relScriptPath, mockEnv, options = {}) {
  const fullPath = path.join(PROJECT_ROOT, relScriptPath);
  const raw = fs.readFileSync(fullPath, 'utf8');
  const ctx = await loadInjectionContext();
  const isOpeningScript = /(?:^|[\\/])01_ks_opening\.js$/i.test(relScriptPath);
  if (options.mountRegistry !== false && !isOpeningScript && !mockEnv.HOST.__KS_REGISTRY__) {
    mockEnv.HOST.__KS_REGISTRY__ = ctx.registrySnapshot;
  }
  const compiled = compileScriptWithInjections(raw, ctx);
  const vmCtx = vm.createContext(mockEnv.HOST);
  const script = new vm.Script(compiled, { filename: relScriptPath });
  script.runInContext(vmCtx);
  return { compiled, vmCtx };
}

/**
 * Evaluate 03_zod_schema.js inside a mocked Zod + Lodash + Registry context,
 * returning { Schema, registeredSchema, registeredSchemas, getRegisteredSchema, sandbox }.
 * Supports Stage 3 single-copy KS_REGISTRY deduplication + out-of-order handshake testing via
 * options.host and options.mountRegistry (default true).
 */
export async function loadZodSchemaInMock(options = {}) {
  const fullPath = path.join(PROJECT_ROOT, 'src', 'scripts', '03_zod_schema.js');
  const raw = fs.readFileSync(fullPath, 'utf8');
  const mountRegistry = options.mountRegistry !== false;
  let registrySnapshot = {};
  const regFile = path.join(PROJECT_ROOT, 'src', 'registry', 'index.mjs');
  if (fs.existsSync(regFile)) {
    const regMod = await import(pathToFileURL(regFile).href);
    registrySnapshot = typeof regMod.getCompiledRegistrySnapshot === 'function'
      ? regMod.getCompiledRegistrySnapshot()
      : (regMod.KS_REGISTRY || {});
  }
  let compiled = raw.replace(/\/\*\s*__KS_INJECT_REGISTRY__\s*\*\//g, `const KS_REGISTRY = Object.freeze(${JSON.stringify(registrySnapshot)});`);
  // Backward-compatible strip for legacy ESM export/import forms (v0.4.0 03_zod_schema.js is already a pure IIFE!)
  compiled = compiled.replace(/^\s*import\s*\{[^}]*\}\s*from\s*['"]data:[^'"]+['"]\s*;?\s*$/m, '');
  compiled = compiled.replace(/\bexport\s+const\s+Schema\b/, 'const Schema');
  if (!/\b__KS_ZOD_SCHEMA__\b/.test(compiled)) {
    compiled += '\n;globalThis.__EXPORTED_SCHEMA__ = typeof Schema !== "undefined" ? Schema : null;\n';
  }

  let registeredSchema = null;
  const registeredSchemas = [];
  const hostObj = options.host || null;
  if (hostObj && mountRegistry && !hostObj.__KS_REGISTRY__) {
    hostObj.__KS_REGISTRY__ = registrySnapshot;
  }
  const hasExplicitRegisterFn = Object.prototype.hasOwnProperty.call(options, 'registerMvuSchema');
  const sandbox = {
    z: createZodMock(),
    _: createLodashMock(),
    $: fn => { if (typeof fn === 'function') fn(); },
    console,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Set,
    Map,
    Math,
    Date,
    JSON,
    URL,
    Blob,
    AbortController,
    setTimeout,
    clearTimeout,
    structuredClone,
  };
  if (hasExplicitRegisterFn) {
    if (options.registerMvuSchema !== undefined) sandbox.registerMvuSchema = options.registerMvuSchema;
  } else {
    sandbox.registerMvuSchema = s => {
      registeredSchema = s;
      registeredSchemas.push(s);
    };
  }
  if (options.sandboxOverrides && typeof options.sandboxOverrides === 'object') {
    Object.assign(sandbox, options.sandboxOverrides);
  }
  if (hostObj) {
    sandbox.window = { parent: hostObj };
    sandbox.parent = hostObj;
    if (mountRegistry) sandbox.__KS_REGISTRY__ = hostObj.__KS_REGISTRY__ || registrySnapshot;
  } else if (mountRegistry) {
    sandbox.__KS_REGISTRY__ = registrySnapshot;
  }
  sandbox.globalThis = sandbox;
  const vmCtx = vm.createContext(sandbox);
  const scriptOpts = { filename: 'src/scripts/03_zod_schema.js' };
  if (vm.constants?.USE_MAIN_CONTEXT_DEFAULT_LOADER !== undefined) {
    scriptOpts.importModuleDynamically = vm.constants.USE_MAIN_CONTEXT_DEFAULT_LOADER;
  }
  new vm.Script(compiled, scriptOpts).runInContext(vmCtx);
  const resolvedSchema = registeredSchema || sandbox.__KS_ZOD_SCHEMA__ || sandbox.__EXPORTED_SCHEMA__ || null;
  return {
    Schema: resolvedSchema,
    registeredSchema,
    registeredSchemas,
    getRegisteredSchema: () => registeredSchema || sandbox.__KS_ZOD_SCHEMA__ || sandbox.__EXPORTED_SCHEMA__ || null,
    sandbox,
    rawSource: raw,
    compiledSource: compiled,
  };
}

export function flushMicrotasks(turns = 5) {
  let p = Promise.resolve();
  for (let i = 0; i < turns; i++) {
    p = p.then(() => new Promise(r => setTimeout(r, 0)));
  }
  return p;
}
