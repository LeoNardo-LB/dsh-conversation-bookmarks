// Resize regression: pointerdown on a resize handle, move 2px, width/height must change by 2.
const fs = require('node:fs')
const { JSDOM } = require('jsdom')
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { pretendToBeVisual: true, url: 'http://localhost/' })
const window = dom.window
window.innerWidth = 1920; window.innerHeight = 1020
globalThis.window = window
globalThis.document = window.document
globalThis.navigator = window.navigator
globalThis.HTMLElement = window.HTMLElement
globalThis.localStorage = window.localStorage
globalThis.IS_REACT_ACT_ENVIRONMENT = true
class ResizeObserver { observe() {} disconnect() {} }
window.ResizeObserver = ResizeObserver
globalThis.ResizeObserver = ResizeObserver

const React = require('react')
const { createRoot } = require('react-dom/client')
const { act } = require('react-dom/test-utils')

let mod
window.__ModuleLoader__ = { load(m) { mod = m } }
eval(fs.readFileSync(process.argv[2], 'utf8'))
const ReactDOM = require('react-dom')
const plugin = mod.factory((id) => { if (id === 'react') return React; if (id === 'react-dom') return ReactDOM; if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return {}; throw new Error('unexpected ' + id) })
const regs = []
const ctx = {
  effect(fn) { return fn() },
  locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject(name, fn) { const out = fn(); if (out && typeof out[Symbol.iterator] === 'function') { for (const x of out) regs.push(x) } else if (out) regs.push(out) }, register(opts, Comp) { const r = { opts, Comp }; regs.push(r); return r } },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items: [] } }), subscribe: () => () => {}, set: async () => true }) },
  sessions: { list: { getSnapshot: () => ({ byId: { s1: { id: 's1', displayTitle: 'S1', retainedBy: { mainView: 1 } } } }), subscribe: () => () => {} }, binding: () => undefined },
  uiWorkspace: { openSession() {} },
  connection: { rpc: { call: async () => ({ ok: true, value: { text: 'x' } }) } },
}
plugin.apply(ctx)
const fill = (c) => c
const listEntry = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.list')
const overlay = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.card')
const face = listEntry.opts.inject()
const item = { id: 'b1', sessionId: 's1', sessionTitle: 'T', userMessageId: 'u', userSeq: 5, assistantMessageId: 'a', assistantSeq: 6, turn: 2, promptExcerpt: 'q', answerExcerpt: 'a', note: 'n', createdAt: Date.now() }
face.openCard(item)

const root = createRoot(document.getElementById('root'))
;(async () => {
  await act(async () => { root.render(React.createElement(overlay.Comp, { t: (k) => k })) })
  const card = document.querySelector('.cbm-card')
  const width0 = parseInt(card.style.width, 10), height0 = parseInt(card.style.height, 10)
  const left0 = parseInt(card.style.left, 10), top0 = parseInt(card.style.top, 10)
  console.log('initial', { left0, top0, width0, height0 })
  const drag = async (dir, x, y, dx, dy) => {
    const h = document.querySelector('.cbm-rz[data-dir="' + dir + '"]')
    if (!h) throw new Error('no handle ' + dir)
    await act(async () => { h.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y, button: 0 })) })
    await act(async () => { window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: x + dx, clientY: y + dy })) })
    await act(async () => { window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: x + dx, clientY: y + dy })) })
    const c = document.querySelector('.cbm-card')
    return { left: parseInt(c.style.left, 10), top: parseInt(c.style.top, 10), width: parseInt(c.style.width, 10), height: parseInt(c.style.height, 10) }
  }
  let fails = 0
  const eq = (name, got, want) => { const ok = got === want; if (!ok) fails++; console.log((ok ? 'PASS ' : 'FAIL ') + name + ': got ' + got + ' want ' + want) }
  const read = () => { const c = document.querySelector('.cbm-card'); return { left: parseInt(c.style.left, 10), top: parseInt(c.style.top, 10), width: parseInt(c.style.width, 10), height: parseInt(c.style.height, 10) } }
  let b = read()
  let r = await drag('e', b.left + b.width, b.top + 100, 2, 0)
  eq('east +2px width', r.width, b.width + 2); eq('east leaves left', r.left, b.left)
  b = read(); r = await drag('s', b.left + 100, b.top + b.height, 0, 2)
  eq('south +2px height', r.height, b.height + 2); eq('south leaves top', r.top, b.top)
  b = read(); r = await drag('w', b.left, b.top + 100, -2, 0)
  eq('west -2px width', r.width, b.width + 2); eq('west shifts left', r.left, b.left - 2)
  b = read(); r = await drag('n', b.left + 100, b.top, 0, -2)
  eq('north -2px height', r.height, b.height + 2); eq('north shifts top', r.top, b.top - 2)
  b = read(); r = await drag('se', b.left + b.width, b.top + b.height, 2, 2)
  eq('southeast +2px width', r.width, b.width + 2); eq('southeast +2px height', r.height, b.height + 2)
  b = read(); r = await drag('ne', b.left + b.width, b.top, 2, -2)
  eq('northeast +2px width', r.width, b.width + 2); eq('northeast +2px height', r.height, b.height + 2); eq('northeast top', r.top, b.top - 2)
  console.log('fails:', fails)
  await act(async () => root.unmount())
  process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })