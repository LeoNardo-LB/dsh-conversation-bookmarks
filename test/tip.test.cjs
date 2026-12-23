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
const root = createRoot(document.getElementById('root'))
const root2 = createRoot(document.getElementById('root2'))
;(async () => {
  await act(async () => { root.render(React.createElement(header.Comp, { sessionId: 's1', useBookmarks: hook([item]), t })) })
  await act(async () => { root2.render(React.createElement(listEntry.Comp, { ...listEntry.opts.inject(), useBookmarks: hook([item]), t })) })
  const hb = document.querySelector('.cbm-headbtn')
  await act(async () => { hb.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  const b = document.querySelector('.cbm-popover-wide button[aria-label="item.card"]')
  await act(async () => { b.dispatchEvent(new window.MouseEvent('mouseover', { bubbles: true })) })
  await act(async () => { await new Promise(r => setTimeout(r, 500)) })
  const tip = document.querySelector('.cbm-tip')
  console.log('tip exists:', !!tip, 'text:', tip && tip.textContent)
  const cs = tip && window.getComputedStyle(tip)
  console.log('white-space:', cs && cs.whiteSpace)
  console.log('width:', cs && cs.width, 'max-width:', cs && cs.maxWidth)
  console.log('inline style:', tip && tip.getAttribute('style'))
  process.exit(tip && cs.whiteSpace === 'nowrap' ? 0 : 1)
})().catch(e => { console.error(e); process.exit(2) })