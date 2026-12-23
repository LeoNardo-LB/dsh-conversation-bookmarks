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
let savedItems = [{ id: 'b1', sessionId: 's1', sessionTitle: 'T', userMessageId: 'u', userSeq: 5, assistantMessageId: 'a', assistantSeq: 6, turn: 2, promptExcerpt: 'q', answerExcerpt: 'a', note: 'old note', createdAt: Date.now() }]
const listeners = new Set()
const ctx = {
  effect(fn) { return fn() }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject(name, fn) { const o = fn(); if (o) regs.push(o) }, register(opts, Comp) { const r = { opts, Comp }; regs.push(r); return r } },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items: savedItems } }), subscribe: (l) => { listeners.add(l); return () => listeners.delete(l) }, set: async (k, v) => { savedItems = v; for (const l of listeners) l(); return true } }) },
  sessions: { list: { getSnapshot: () => ({ byId: { s1: { id: 's1', displayTitle: 'S1', retainedBy: { mainView: 1 } } } }), subscribe: () => () => {} }, binding: () => undefined },
  uiWorkspace: { openSession() {} }, connection: { rpc: { call: async () => ({ ok: true, value: { text: 'x' } }) } },
}
plugin.apply(ctx)
regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.list').opts.inject().openCard(savedItems[0])
const overlay = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.card')
const root = createRoot(document.getElementById('root'))
;(async () => {
  await act(async () => { root.render(React.createElement(overlay.Comp, { t: (k) => k })) })
  let ta = document.querySelector('.cbm-note-input')
  console.log('textarea initial value:', ta && ta.value)
  await act(async () => { ta.focus(); ta.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true })) })
  const setter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value').set
  await act(async () => { setter.call(ta, 'new note'); ta.dispatchEvent(new window.Event('input', { bubbles: true })) })
  console.log('after input value:', ta.value)
  await act(async () => { ta.blur() })
  await act(async () => { await new Promise(r => setTimeout(r, 20)) })
  console.log('card after blur exists:', !!document.querySelector('.cbm-card'))
  console.log('store note:', savedItems[0].note)
  ta = document.querySelector('.cbm-note-input')
  console.log('textarea value after blur:', ta && ta.value)
  process.exit(document.querySelector('.cbm-card') && savedItems[0].note === 'new note' ? 0 : 1)
})().catch(e => { console.error(e); process.exit(2) })