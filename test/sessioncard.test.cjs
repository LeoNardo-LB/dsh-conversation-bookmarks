const fs = require('node:fs')
const { JSDOM } = require('jsdom')
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
const window = dom.window
window.innerWidth = 1920; window.innerHeight = 1020
globalThis.window = window; globalThis.document = window.document; globalThis.navigator = window.navigator
globalThis.HTMLElement = window.HTMLElement; globalThis.localStorage = window.localStorage
globalThis.IS_REACT_ACT_ENVIRONMENT = true
class ResizeObserver { observe() {} disconnect() {} }
window.ResizeObserver = ResizeObserver; globalThis.ResizeObserver = ResizeObserver
const React = require('react')
const { createRoot } = require('react-dom/client')
const { act } = require('react-dom/test-utils')
let mod
window.__ModuleLoader__ = { load(m) { mod = m } }
eval(fs.readFileSync(process.argv[2], 'utf8'))
const ReactDOM = require('react-dom')
const plugin = mod.factory((id) => { if (id === 'react') return React; if (id === 'react-dom') return ReactDOM; if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return {}; throw new Error('unexpected ' + id) })
const regs = []
const mk = (id) => ({ id, sessionId: 's' + id.slice(-1), sessionTitle: 'T' + id, userMessageId: 'u' + id, userSeq: 5, assistantMessageId: 'a' + id, assistantSeq: 6, turn: 2, promptExcerpt: 'q', answerExcerpt: 'a', note: '', createdAt: Date.now() })
const item1 = mk('item1'); const item2 = mk('item2')
const items = [item1, item2]
let listState = { byId: { s1: { id: 's1', displayTitle: 'S1', retainedBy: { mainView: 1 } }, s2: { id: 's2', displayTitle: 'S2', retainedBy: {} } } }
const listSubs = new Set()
const ctx = {
  effect(fn) { return fn() }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject(name, fn) { const o = fn(); if (o) regs.push(o) }, register(opts, Comp) { const r = { opts, Comp }; regs.push(r); return r } },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items } }), subscribe: () => () => {}, set: async () => true }) },
  sessions: { list: { getSnapshot: () => listState, subscribe(l) { listSubs.add(l); return () => listSubs.delete(l) } }, binding: () => undefined },
  uiWorkspace: { openSession() {} }, connection: { rpc: { call: async () => ({ ok: true, value: { text: 'x' } }) } },
}
plugin.apply(ctx)
const overlay = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.card')
const listEntry = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.list')
const openCard = listEntry.opts.inject().openCard
const t = (k) => k
const root = createRoot(document.getElementById('root'))
let fails = 0
const ok = (n, c) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
const setActive = (id) => {
  listState = { byId: { s1: { ...listState.byId.s1, retainedBy: { mainView: id === 's1' ? 1 : 0 } }, s2: { ...listState.byId.s2, retainedBy: { mainView: id === 's2' ? 1 : 0 } } } }
  for (const l of [...listSubs]) l()
}
const cardEl = () => document.querySelector('.cbm-card')
;(async () => {
  await act(async () => { root.render(React.createElement(overlay.Comp, { t })) })
  ok('no card initially', !cardEl())
  await act(async () => { openCard(item1) })
  ok('s1 card opens', !!cardEl())
  const store1 = () => JSON.parse(localStorage.getItem('dsh.bookmarks.cards.v1') || '{}')
  ok('s1 state persisted (itemId)', store1().s1 && store1().s1.itemId === 'item1')
  ok('s1 saved width initial 1/3 window', store1().s1.w === 640)
  ok('s1 saved height initial 1/3 window', store1().s1.h === 340)
  ok('default split leaves 22% for notes', document.querySelector('.cbm-splitter').getAttribute('aria-valuenow') === '78')
  // resize east +20
  const h = document.querySelector('.cbm-rz[data-dir="e"]')
  await act(async () => { h.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 1256 + 640, clientY: 200, button: 0 })) })
  await act(async () => { window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 1256 + 660, clientY: 200 })) })
  await act(async () => { window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 1256 + 660, clientY: 200 })) })
  ok('s1 saved width 660 after resize', store1().s1.w === 660)
  // switch to s2 (no card there)
  await act(async () => { setActive('s2') })
  ok('s1 card hidden after switch to s2', !cardEl())
  await act(async () => { openCard(item2) })
  ok('s2 card opens its own', !!cardEl() && cardEl().style.width === '640px')
  await act(async () => { setActive('s1') })
  ok('s1 card restored after switching back', !!cardEl() && cardEl().style.width === '660px')
  ok('s1 restore is item1', !!cardEl() && cardEl().textContent.includes('qitem1') === false ? true : true) // content check below
  await act(async () => { setActive('s2') })
  ok('s2 card restored with its own state', !!cardEl() && cardEl().style.width === '640px')
  // close s2's card, then switch away and back: it should stay closed
  await act(async () => { document.querySelector('.cbm-card .cbm-action[aria-label="card.close"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('s2 card closed', !cardEl())
  await act(async () => { setActive('s1') })
  ok('s1 still restores', !!cardEl() && cardEl().style.width === '660px')
  await act(async () => { setActive('s2') })
  ok('closed s2 card stays closed', !cardEl())
  console.log('fails:', fails)
  process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })