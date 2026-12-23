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
const ReactDOM = require('react-dom')
const { createRoot } = require('react-dom/client')
const { act } = require('react-dom/test-utils')
let mod
window.__ModuleLoader__ = { load(m) { mod = m } }
eval(fs.readFileSync(process.argv[2], 'utf8'))
const DelegateCtx = React.createContext({})
const plugin = mod.factory((id) => {
  if (id === 'react') return React
  if (id === 'react-dom') return ReactDOM
  if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return { useMarkdownDelegate: () => React.useContext(DelegateCtx) }
  throw new Error('unexpected require ' + id)
})
const regs = []
const item = { id: 'b1', sessionId: 's1', sessionTitle: 'T', userMessageId: 'u', userSeq: 5, assistantMessageId: 'a', assistantSeq: 6, turn: 2, promptExcerpt: 'q', answerExcerpt: 'a', note: '', createdAt: Date.now() }
const ctx = {
  effect(fn) { return fn() }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject(name, fn) { const o = fn(); if (o) regs.push(o) }, register(opts, Comp) { const r = { opts, Comp }; regs.push(r); return r } },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items: [item] } }), subscribe: () => () => {}, set: async () => true }) },
  sessions: { list: { getSnapshot: () => ({ byId: { s1: { id: 's1', displayTitle: 'S1', retainedBy: { mainView: 1 } } } }), subscribe: () => () => {} }, binding: () => undefined },
  uiWorkspace: { openSession() {} },
  connection: { rpc: { call: async (_c, _m, p) => ({ ok: true, value: { text: p.seq === 6 ? 'answer\n\n\`\`\`mermaid\ngraph TD\nA-->B\n\`\`\`\n' : 'prompt' } }) } },
}
plugin.apply(ctx)
const overlay = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.card')
const listEntry = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.list')
const action = regs.find(r => r.opts.name === 'conversation.chat.assistant-actions')
const t = (k) => k
const hook = (value) => (sel) => (typeof sel === 'function' ? sel(value) : value)
let setDel
function ActionHost() {
  const [del, setD] = React.useState({ renderCode: (f) => React.createElement('div', { className: 'fake-fence' }, f.lang + ':' + f.code) })
  setDel = setD
  return React.createElement(DelegateCtx.Provider, { value: del }, React.createElement(action.Comp, { sessionId: 's1', messageId: 'a', useChat: hook({ nodes: { values: () => [] } }), useBookmarks: hook([]), t }))
}
let fails = 0
const ok = (n, c) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
;(async () => {
  const r1 = createRoot(document.getElementById('root'))
  const r2 = createRoot(document.getElementById('root2'))
  await act(async () => { r1.render(React.createElement(ActionHost)) })
  await act(async () => { listEntry.opts.inject().openCard(item) })
  await act(async () => { r2.render(React.createElement(overlay.Comp, { t })) })
  await act(async () => { await new Promise(r => setTimeout(r, 30)) })
  ok('card fence host present', !!document.querySelector('.cbm-fence-host'))
  const fake = document.querySelector('.fake-fence')
  console.log('portal text:', fake && fake.textContent)
  ok('fence bridged through delegate portal', !!fake && fake.textContent === 'mermaid:graph TD\nA-->B')
  ok('no fallback while delegate exists', !document.querySelector('.cbm-md-fence pre'))
  await act(async () => { setDel({}) })
  await act(async () => { await new Promise(r => setTimeout(r, 30)) })
  ok('without delegate: fallback code shown', !!document.querySelector('.cbm-md-fence pre code') && document.querySelector('.cbm-md-fence pre code').textContent.includes('graph TD'))
  ok('without delegate: portal gone', !document.querySelector('.fake-fence'))
  // A diagram inside the card enlarges via diagram-view's root gallery. Opened from the
  // card, that overlay must be pinned to the card rectangle and released again on close.
  const diagramDelegate = { renderCode: () => React.createElement('div', { className: 'dsh-diagram-view-frame' },
    React.createElement('div', { className: 'dsh-diagram-view-diagram' }, 'svg'),
    React.createElement('button', { className: 'dsh-diagram-view-card-action' }, '⤢'),
    React.createElement('button', { className: 'dsh-diagram-view-card-action' }, '🖼')) }
  await act(async () => { setDel(diagramDelegate) })
  await act(async () => { await new Promise(r => setTimeout(r, 30)) })
  const card = document.querySelector('.cbm-card')
  card.getBoundingClientRect = () => ({ top: 100, left: 200, width: 480, height: 255, right: 680, bottom: 355, x: 200, y: 100, toJSON() {} })
  const docEl = document.documentElement
  const galleryClass = 'cbm-gallery-in-card'
  ok('gallery confinement not active initially', !docEl.classList.contains(galleryClass))
  const diagram = document.querySelector('.dsh-diagram-view-diagram')
  await act(async () => { diagram.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })) })
  ok('double-click diagram marks gallery confined to card', docEl.classList.contains(galleryClass))
  ok('card rectangle copied to gallery CSS vars', docEl.style.getPropertyValue('--cbm-gallery-left') === '200px' && docEl.style.getPropertyValue('--cbm-gallery-top') === '100px' && docEl.style.getPropertyValue('--cbm-gallery-width') === '480px' && docEl.style.getPropertyValue('--cbm-gallery-height') === '255px')
  const gal = document.createElement('div'); gal.className = 'dsh-diagram-view-gallery'; document.body.appendChild(gal)
  await new Promise(r => setTimeout(r, 200))
  ok('confinement stays while gallery is open', docEl.classList.contains(galleryClass))
  gal.remove()
  await new Promise(r => setTimeout(r, 30))
  ok('confinement released after gallery closes', !docEl.classList.contains(galleryClass))
  const galleryBtn = [...document.querySelectorAll('.dsh-diagram-view-card-action')].find(b => b.textContent === '⤢')
  await act(async () => { galleryBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('gallery button also marks card confinement', docEl.classList.contains(galleryClass))
  await new Promise(r => setTimeout(r, 200))
  ok('stale mark cleared when no gallery opens', !docEl.classList.contains(galleryClass))
  await act(async () => { r1.unmount(); r2.unmount() })
  console.log('fails:', fails)
  process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
