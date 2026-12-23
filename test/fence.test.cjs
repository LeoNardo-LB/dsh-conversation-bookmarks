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
  await act(async () => { r1.unmount(); r2.unmount() })
  console.log('fails:', fails)
  process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
