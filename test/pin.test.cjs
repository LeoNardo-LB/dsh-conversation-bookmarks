const fs = require('node:fs')
const { JSDOM } = require('jsdom')
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div><div id="root2"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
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
const item = { id: 'b1', sessionId: 's1', sessionTitle: 'T', userMessageId: 'u', userSeq: 5, assistantMessageId: 'a', assistantSeq: 6, turn: 2, promptExcerpt: 'q', answerExcerpt: 'a', note: 'n', createdAt: Date.now() }
const ctx = {
  effect(fn) { return fn() }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject(name, fn) { const o = fn(); if (o) regs.push(o) }, register(opts, Comp) { const r = { opts, Comp }; regs.push(r); return r } },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items: [item] } }), subscribe: () => () => {}, set: async () => true }) },
  sessions: { list: { getSnapshot: () => ({ byId: {} }), subscribe: () => () => {} }, binding: () => undefined },
  uiWorkspace: { openSession() {} }, connection: { rpc: { call: async () => ({ ok: true, value: { text: 'x' } }) } },
}
plugin.apply(ctx)
const hook = (value) => (sel) => (typeof sel === 'function' ? sel(value) : value)
const t = (k) => k
const header = regs.find(r => r.opts.name === 'conversation.session.header.utilities')
const listEntry = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.list')
let fails = 0
const ok = (n, c) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
ok('list overlay entry registered', !!listEntry)
const root = createRoot(document.getElementById('root'))
const root2 = createRoot(document.getElementById('root2'))
;(async () => {
  await act(async () => { root.render(React.createElement(header.Comp, { sessionId: 's1', useBookmarks: hook([item]), t })) })
  await act(async () => { root2.render(React.createElement(listEntry.Comp, { ...listEntry.opts.inject(), useBookmarks: hook([item]), t })) })
  let hb = document.querySelector('.cbm-headbtn')
  ok('header button exists', !!hb)
  await act(async () => { hb.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('list popover opens', !!document.querySelector('.cbm-popover-wide'))
  const pin = document.querySelector('.cbm-popover-wide .cbm-action[aria-label="list.pin"]')
  ok('pin button present', !!pin)
  await act(async () => { pin.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('pin active after click', document.querySelector('.cbm-popover-wide .cbm-action[aria-label="list.unpin"]')?.getAttribute('aria-pressed') === 'true')
  await act(async () => { document.body.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true })) })
  ok('pinned popover survives outside pointerdown', !!document.querySelector('.cbm-popover-wide'))
  const unpin = document.querySelector('.cbm-popover-wide .cbm-action[aria-label="list.unpin"]')
  await act(async () => { unpin.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await act(async () => { document.body.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true })) })
  ok('unpinned popover closes on outside pointerdown', !document.querySelector('.cbm-popover-wide'))
  // Choosing an item's card button opens the card and dismisses the unpinned list.
  await act(async () => { document.querySelector('.cbm-headbtn').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('list reopens for pick test', !!document.querySelector('.cbm-popover-wide'))
  const cardBtn = document.querySelector('.cbm-popover-wide button[aria-label="item.card"]')
  ok('item card button present', !!cardBtn)
  await act(async () => { cardBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('picking item card closes unpinned list', !document.querySelector('.cbm-popover-wide'))
  // A pinned list deliberately stays open when an item is picked.
  await act(async () => { document.querySelector('.cbm-headbtn').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await act(async () => { document.querySelector('.cbm-popover-wide button[aria-label="list.pin"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  await act(async () => { document.querySelector('.cbm-popover-wide button[aria-label="item.card"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('pinned list stays open when item card picked', !!document.querySelector('.cbm-popover-wide'))
  console.log('fails:', fails)
  process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })