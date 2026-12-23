// Thumbnail mode: shrink to 60x60, note-or-prompt content, whole-window drag, double-click
// restore, per-session persistence, non-selectable text.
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
const ReactDOM = require('react-dom')
const { createRoot } = require('react-dom/client')
const { act } = require('react-dom/test-utils')
let mod
window.__ModuleLoader__ = { load(m) { mod = m } }
eval(fs.readFileSync(process.argv[2], 'utf8'))
const plugin = mod.factory((id) => { if (id === 'react') return React; if (id === 'react-dom') return ReactDOM; if (id === '@deepseek-ai/dsh-client-ui-primitives/client') return {}; throw new Error('unexpected ' + id) })
const regs = []
const mk = (id, sid, userSeq, note) => ({ id, sessionId: sid, sessionTitle: 'S' + sid, userMessageId: 'u' + id, userSeq, assistantMessageId: 'a' + id, assistantSeq: userSeq + 1, turn: 2, promptExcerpt: 'excerpt ' + id, answerExcerpt: 'a', note, createdAt: Date.now() })
const item1 = mk('b1', 's1', 5, 'my note')
const item2 = mk('b2', 's2', 7, '')
const items = [item1, item2]
let listState = { byId: { s1: { id: 's1', displayTitle: 'S1', retainedBy: { mainView: 1 } }, s2: { id: 's2', displayTitle: 'S2', retainedBy: {} } } }
const listSubs = new Set()
const answers = { 5: 'Question number one', 6: 'answer one', 7: 'Question from B', 8: 'answer B' }
const ctx = {
  effect(fn) { return fn() }, locale: { register: () => () => {}, bind: () => (k) => k },
  slots: { inject(name, fn) { const o = fn(); if (o) regs.push(o) }, register(opts, Comp) { const r = { opts, Comp }; regs.push(r); return r } },
  configForms: { get: () => ({ getSnapshot: () => ({ status: 'ready', value: { items } }), subscribe: () => () => {}, set: async () => true }) },
  sessions: { list: { getSnapshot: () => listState, subscribe(l) { listSubs.add(l); return () => listSubs.delete(l) } }, binding: () => undefined },
  uiWorkspace: { openSession() {} },
  connection: { rpc: { call: async (_c, _m, p) => ({ ok: true, value: { text: answers[p.seq] } }) } },
}
plugin.apply(ctx)
const overlay = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.card')
const listEntry = regs.find(r => r.opts.name === 'shell.overlay' && r.opts.id === 'conversation-bookmarks.list')
const openCard = listEntry.opts.inject().openCard
const t = (k) => k
const root = createRoot(document.getElementById('root'))
let fails = 0
const ok = (n, c) => { if (!c) fails++; console.log((c ? 'PASS ' : 'FAIL ') + n) }
const sleep = (ms) => new Promise(r => setTimeout(r, ms))
const setActive = (id) => {
  listState = { byId: { s1: { ...listState.byId.s1, retainedBy: { mainView: id === 's1' ? 1 : 0 } }, s2: { ...listState.byId.s2, retainedBy: { mainView: id === 's2' ? 1 : 0 } } } }
  for (const l of [...listSubs]) l()
}
const card = () => document.querySelector('.cbm-card')
const store = () => JSON.parse(localStorage.getItem('dsh.bookmarks.cards.v1') || '{}')
;(async () => {
  await act(async () => { root.render(React.createElement(overlay.Comp, { t })) })
  await act(async () => { openCard(item1) })
  await act(async () => { await sleep(30) })
  ok('card starts in full mode', !!card() && !card().classList.contains('cbm-thumb'))
  const shrinkBtn = document.querySelector('.cbm-card-head button[aria-label="card.thumb"]')
  ok('thumbnail button in card header', !!shrinkBtn)
  await act(async () => { shrinkBtn.dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  let thumb = card()
  ok('shrinks to 60x60 thumbnail', !!thumb && thumb.classList.contains('cbm-thumb') && thumb.style.width === '60px' && thumb.style.height === '60px')
  ok('thumbnail shows the note', thumb.textContent === 'my note')
  ok('card body replaced by thumbnail', !document.querySelector('.cbm-split') && !document.querySelector('.cbm-card-head'))
  ok('thumbnail saved mini state and position', store().s1.mini === true && store().s1.minX === 1256 && store().s1.minY === 80)
  const styleText = document.querySelector('style[data-plugin="@local/dsh-conversation-bookmarks"]').textContent
  ok('thumbnail text is non-selectable', thumb.style.userSelect === 'none' && styleText.includes('cbm-thumb') && styleText.includes('user-select:none'))
  // whole thumbnail is the drag surface
  await act(async () => { thumb.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 1300, clientY: 100, button: 0 })) })
  await act(async () => { window.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 1350, clientY: 130 })) })
  await act(async () => { window.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 1350, clientY: 130 })) })
  ok('thumbnail drags from anywhere', card().style.left === '1306px' && card().style.top === '110px')
  ok('dragged thumbnail position persisted', store().s1.minX === 1306 && store().s1.minY === 110)
  await act(async () => { card().dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })) })
  ok('double-click restores the full card', !card().classList.contains('cbm-thumb') && card().style.width === '640px' && card().style.height === '340px')
  ok('restored at original card position', card().style.left === '1256px' && card().style.top === '80px' && !!document.querySelector('.cbm-split'))
  ok('restore recorded mini=false', store().s1.mini === false)
  // shrink again -> remembers its dragged thumbnail position
  await act(async () => { document.querySelector('.cbm-card-head button[aria-label="card.thumb"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('re-shrink returns to remembered thumbnail position', card().classList.contains('cbm-thumb') && card().style.left === '1306px' && card().style.top === '110px')
  // session switch: s2 has a card with an empty note -> prompt text
  await act(async () => { setActive('s2') })
  ok('s1 thumbnail hidden on session switch', !card())
  await act(async () => { openCard(item2) })
  await act(async () => { await sleep(30) })
  ok('s2 opens as a full card', !!card() && !card().classList.contains('cbm-thumb'))
  await act(async () => { document.querySelector('.cbm-card-head button[aria-label="card.thumb"]').dispatchEvent(new window.MouseEvent('click', { bubbles: true })) })
  ok('thumbnail falls back to the prompt when there is no note', card().textContent === 'Question from B')
  await act(async () => { setActive('s1') })
  ok('s1 restores as thumbnail at its saved position', !!card() && card().classList.contains('cbm-thumb') && card().style.left === '1306px' && card().style.top === '110px')
  ok('s1 thumbnail still shows its note', card().textContent === 'my note')
  await act(async () => { card().dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true })) })
  ok('s1 restores full card after session round-trip', !card().classList.contains('cbm-thumb') && card().style.width === '640px' && card().style.left === '1256px')
  console.log('fails:', fails)
  process.exit(fails ? 1 : 0)
})().catch(e => { console.error(e); process.exit(2) })
