// Persisted old default layout is migrated to the new defaults (1/3 window, 78/22 split);
// custom layouts stay untouched.
const fs = require('node:fs')
const { JSDOM } = require('jsdom')
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
const window = dom.window
window.innerWidth = 1920; window.innerHeight = 1020
globalThis.window = window; globalThis.document = window.document; globalThis.navigator = window.navigator
globalThis.HTMLElement = window.HTMLElement; globalThis.localStorage = window.localStorage
const React = require('react')
const ReactDOM = require('react-dom')
let mod
window.__ModuleLoader__ = { load(m) { mod = m } }
eval(fs.readFileSync(process.argv[2], 'utf8'))
const plugin = mod.factory((id) => { if (id === 'react') return React; if (id === 'react-dom') return ReactDOM; if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return {}; throw new Error('unexpected ' + id) })
const key = 'dsh.bookmarks.cards.v1'
localStorage.setItem(key, JSON.stringify({
  s1: { itemId: 'b1', x: 1416, y: 80, w: 480, h: 255 },
  s2: { itemId: 'b2', x: 100, y: 100, w: 500, h: 300, splitFrac: 0.6 },
  s3: { w: 480, h: 255, splitFrac: 0.68 },
}))
const ctx = {
  effect(fn) { return fn() }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject() {}, register() {} },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items: [] } }), subscribe: () => () => {}, set: async () => true }) },
  sessions: { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} }, binding: () => undefined },
  uiWorkspace: { openSession() {} }, connection: { rpc: { call: async () => ({ ok: true, value: { text: 'x' } }) } },
}
plugin.apply(ctx)
let fails = 0
const ok = (n, c) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
const saved = JSON.parse(localStorage.getItem(key))
ok('old default size migrated to 1/3 window', saved.s1.w === 640 && saved.s1.h === 340)
ok('migrated card stays inside viewport', saved.s1.x === 1272 && saved.s1.y === 80)
ok('old default split migrated to 78% body', saved.s1.splitFrac === 0.78 && saved.s3.splitFrac === 0.78)
ok('custom size/split left untouched', saved.s2.w === 500 && saved.s2.h === 300 && saved.s2.x === 100 && saved.s2.y === 100 && saved.s2.splitFrac === 0.6)
console.log('fails:', fails)
process.exit(fails ? 1 : 0)
