/**
 * Browser half of Conversation bookmarks.
 * Slots used: conversation.chat.assistant-actions (button + note popover),
 * conversation.session.header.utilities (bookmark list popover), shell.overlay (draggable detail card),
 * sidebar.panellist (+ .trailing) + main (global page).
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-conversation-bookmarks',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const primitives = require('@deepseek-ai/dsh-client-ui-primitives/client')
    const useMarkdownDelegate = typeof primitives.useMarkdownDelegate === 'function' ? primitives.useMarkdownDelegate : () => ({})
    const { useCallback, useEffect, useMemo, useRef, useState } = React
    const h = React.createElement

    const NS = 'conversation-bookmarks'
    const PANEL_ID = 'conversation-bookmarks'
    const CHANNEL = '/conversation-bookmarks'
    const CARDS_STORE_KEY = 'dsh.bookmarks.cards.v1'
    const MIN_W = 280; const MIN_H = 120
    const clampSize = (w, h) => ({ w: Math.min(Math.max(MIN_W, Math.round(w)), window.innerWidth - 16), h: Math.min(Math.max(MIN_H, Math.round(h)), window.innerHeight - 16) })
    const defaultSize = () => clampSize(Math.round(window.innerWidth / 3), Math.round(window.innerHeight / 3))
    const DEFAULT_SPLIT = 0.78
    const THUMB_SIZE = 60
    const clampThumb = (x, y) => ({ x: Math.max(8, Math.min(x, window.innerWidth - THUMB_SIZE - 8)), y: Math.max(8, Math.min(y, window.innerHeight - THUMB_SIZE - 8)) })
    const EXCERPT_PROMPT = 80
    const EXCERPT_ANSWER = 200

    const zh = {
      'action.bookmark': '收藏', 'action.remove': '取消收藏', 'action.removeConfirm': '删除这条收藏及其备注？',
      'note.label': '已收藏，可添加备注', 'note.edit': '编辑备注', 'note.placeholder': '备注（可选）', 'note.save': '保存', 'note.delete': '删除', 'note.cancel': '取消',
      'section.title': '对话收藏', 'section.empty': '本会话还没有收藏',
      'item.jump': '定位到这一轮', 'item.card': '查看详情', 'item.edit': '编辑备注', 'item.remove': '删除收藏',
      'card.title': '对话收藏', 'card.close': '关闭', 'card.thumb': '缩略图', 'card.prompt': '提问', 'card.answer': '回答', 'card.loading': '正在加载全文…', 'card.failed': '读取失败', 'card.missing': '原会话已不可用',
      'card.note': '备注', 'card.note.empty': '暂无备注', 'card.splitter': '拖动调整正文与备注的宽度（双击复位）', 'list.pin': '钉在最前', 'list.unpin': '取消钉住',
      'panel.title': '对话收藏', 'panel.empty': '还没有收藏。在 AI 回复下方点「收藏」即可。', 'panel.current': '当前会话', 'panel.untitled': '新会话',
      'row.bookmarked': '含 {count} 条收藏', 'save.failed': '保存失败，请重试', 'jump.failed': '没能定位到那一轮',
      'time.now': '刚刚', 'time.minutes': '{n} 分钟前', 'time.hours': '{n} 小时前', 'time.days': '{n} 天前',
      }
    const en = {
      'action.bookmark': 'Bookmark', 'action.remove': 'Remove bookmark', 'action.removeConfirm': 'Delete this bookmark and its note?',
      'note.label': 'Bookmarked. Add a note?', 'note.edit': 'Edit note', 'note.placeholder': 'Note (optional)', 'note.save': 'Save', 'note.delete': 'Delete', 'note.cancel': 'Cancel',
      'section.title': 'Bookmarks', 'section.empty': 'No bookmarks in this session yet',
      'item.jump': 'Jump to this turn', 'item.card': 'Open card', 'item.edit': 'Edit note', 'item.remove': 'Remove bookmark',
      'card.title': 'Bookmark', 'card.close': 'Close', 'card.thumb': 'Thumbnail', 'card.prompt': 'Prompt', 'card.answer': 'Answer', 'card.loading': 'Loading…', 'card.failed': 'Could not load', 'card.missing': 'Session no longer available',
      'card.note': 'Note', 'card.note.empty': 'No note yet', 'card.splitter': 'Drag to resize the answer and note panes (double-click to reset)', 'list.pin': 'Pin on top', 'list.unpin': 'Unpin',
      'panel.title': 'Bookmarks', 'panel.empty': 'No bookmarks yet. Click Bookmark under a reply.', 'panel.current': 'Current session', 'panel.untitled': 'New session',
      'row.bookmarked': '{count} bookmarks', 'save.failed': 'Could not save, try again', 'jump.failed': 'Could not jump to that turn',
      'time.now': 'just now', 'time.minutes': '{n} min ago', 'time.hours': '{n} h ago', 'time.days': '{n} d ago'
    }

    const CSS = [
      '.cbm-action{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:6px;border:0;border-radius:var(--dsw-radius-sm);background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer;flex-shrink:0}',
      '.cbm-action svg{width:15px;height:15px}',
      '.cbm-action:hover{background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-secondary)}',
      '.cbm-action[data-active="true"]{color:var(--dsw-alias-state-business-primary)}',
      '.cbm-action:focus-visible,.cbm-input:focus-visible,.cbm-button:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}',
      '.cbm-visually-hidden{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.cbm-popover{position:fixed;z-index:1100;width:280px;box-sizing:border-box;padding:10px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-panel,var(--dsw-shadow-lv2));border:0.5px solid var(--dsw-alias-border-l3)}',
      '.cbm-popover p{margin:0 0 8px;font-size:13px;line-height:20px}',
      '.cbm-label{display:block;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary);margin-bottom:6px}',
      '.cbm-input{width:100%;box-sizing:border-box;font:inherit;font-size:13px;line-height:20px;padding:6px 8px;border-radius:var(--dsw-radius-sm);border:0.5px solid var(--dsw-alias-border-l3);background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);resize:none}',
      '.cbm-actions{display:flex;justify-content:flex-end;gap:4px;margin-top:8px}',
      '.cbm-button{height:28px;padding:0 12px;border:0;border-radius:var(--dsw-radius-sm);font-size:12px;line-height:18px;cursor:pointer;background:var(--dsw-alias-bg-base);color:var(--dsw-alias-label-primary);border:0.5px solid var(--dsw-alias-border-l3)}',
      '.cbm-button:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.cbm-button[data-primary="true"]{background:var(--dsw-alias-brand-primary);color:var(--dsw-alias-bg-base);border-color:transparent}',
      '.cbm-button[data-danger="true"]{color:var(--dsw-alias-state-error-primary)}',
      '.cbm-section{display:flex;flex-direction:column;gap:2px;padding:2px 0 6px}',
      '.cbm-item{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;column-gap:6px;padding:6px 8px;border-radius:var(--dsw-radius-sm)}',
      '.cbm-item:hover{background:var(--dsw-alias-interactive-bg-hover)}',
      '.cbm-item-body{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px;font-size:12px;line-height:18px}',
      '.cbm-note{font-weight:600;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cbm-excerpt{color:var(--dsw-alias-label-secondary);display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word;max-width:100%}',
      '.cbm-meta{color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:16px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cbm-item-actions{display:flex;gap:2px}',
      '.cbm-empty{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary);padding:4px 8px 8px}',
      '.cbm-page{padding:24px 32px 48px;max-width:960px;margin:0 auto;width:100%;max-width:min(960px,100%);box-sizing:border-box;color:var(--dsw-alias-label-primary);overflow:hidden}',
      '.cbm-page-title{font-size:18px;line-height:28px;font-weight:600;margin:0 0 4px}',
      '.cbm-page-sub{font-size:13px;line-height:20px;color:var(--dsw-alias-label-secondary);margin:0 0 12px}',
      '.cbm-page-group{font-size:13px;line-height:20px;font-weight:600;margin:20px 0 4px;color:var(--dsw-alias-label-secondary)}',
      '.cbm-card{position:fixed;z-index:1050;display:flex;flex-direction:column;min-width:280px;min-height:120px;max-width:calc(100vw - 16px);max-height:calc(100vh - 16px);box-sizing:border-box;border-radius:var(--dsw-radius-lg);background:var(--dsw-alias-bg-layer-1);color:var(--dsw-alias-label-primary);box-shadow:var(--dsw-elevation-prominent,var(--dsw-shadow-lv3));border:0.5px solid var(--dsw-alias-border-l3);overflow:hidden}',
      '.cbm-card-head{display:flex;align-items:center;gap:2px;height:28px;padding:0 4px 0 10px;flex-shrink:0;cursor:grab;user-select:none;border-bottom:0.5px solid var(--dsw-alias-border-l1);background:var(--dsw-alias-bg-layer-1);z-index:1}',
      '.cbm-card-head:active{cursor:grabbing}',
      '.cbm-rz{position:absolute;z-index:2;touch-action:none}',
      '.cbm-rz[data-dir="n"],.cbm-rz[data-dir="s"]{left:8px;right:8px;height:6px;cursor:ns-resize}',
      '.cbm-rz[data-dir="n"]{top:-3px}.cbm-rz[data-dir="s"]{bottom:-3px}',
      '.cbm-rz[data-dir="e"],.cbm-rz[data-dir="w"]{top:8px;bottom:8px;width:6px;cursor:ew-resize}',
      '.cbm-rz[data-dir="e"]{right:-3px}.cbm-rz[data-dir="w"]{left:-3px}',
      '.cbm-rz[data-dir="ne"],.cbm-rz[data-dir="nw"],.cbm-rz[data-dir="se"],.cbm-rz[data-dir="sw"]{width:12px;height:12px}',
      '.cbm-rz[data-dir="ne"],.cbm-rz[data-dir="sw"]{cursor:nesw-resize}.cbm-rz[data-dir="nw"],.cbm-rz[data-dir="se"]{cursor:nwse-resize}',
      '.cbm-rz[data-dir="ne"]{top:-3px;right:-3px}.cbm-rz[data-dir="nw"]{top:-3px;left:-3px}.cbm-rz[data-dir="se"]{bottom:-3px;right:-3px}.cbm-rz[data-dir="sw"]{bottom:-3px;left:-3px}',
      '.cbm-card-head-title{flex:1;font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.cbm-card-body{padding:12px 16px 16px;font-size:14px;line-height:22px;display:flex;flex-direction:column;gap:12px;overflow:auto;flex:1;min-height:0}',
      '.cbm-split{display:grid;flex:1;min-height:0;overflow:hidden}',
      '.cbm-pane{min-width:0;min-height:0;overflow:auto;box-sizing:border-box}',
      '.cbm-pane-body{padding:12px 16px 16px;font-size:14px;line-height:22px;display:flex;flex-direction:column;gap:12px}',
      '.cbm-pane-note{padding:12px 14px;display:flex;flex-direction:column;gap:8px;background:var(--dsw-alias-bg-layer-2)}',
      '.cbm-note-text{font-size:13px;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.cbm-note-empty{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.cbm-note-input{flex:1;min-height:60px;width:100%;box-sizing:border-box;border:0;outline:none;resize:none;padding:0;background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.cbm-note-input::placeholder{color:var(--dsw-alias-label-tertiary)}',
      '.cbm-note-input:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}',
      '.cbm-splitter{position:relative;cursor:col-resize;touch-action:none;user-select:none}',
      '.cbm-splitter::after{content:"";position:absolute;top:6px;bottom:6px;left:3px;width:1px;background:var(--dsw-alias-border-l2)}',
      '.cbm-splitter:hover::after,.cbm-splitter[data-dragging="true"]::after{left:2px;width:2px;background:var(--dsw-alias-state-business-primary)}',
      '.cbm-headbtn{position:relative;display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;padding:0;border:0;border-radius:28px;background:transparent;color:var(--dsw-alias-label-tertiary);cursor:pointer}',
      '.cbm-headbtn:hover,.cbm-headbtn[aria-expanded="true"]{color:var(--dsw-alias-label-secondary);background:var(--dsw-alias-interactive-bg-hover)}',
      '.cbm-headbtn svg{width:16px;height:16px}',
      '.cbm-popover-wide{width:340px}',
      '.cbm-pop-title{font-size:13px;line-height:20px;font-weight:600;margin:0 0 4px}',
      '.cbm-pop-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 2px}',
      '.cbm-pop-head .cbm-pop-title{margin:0}',
      '.cbm-card:focus-visible{outline:var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary));outline-offset:2px}',
      '.cbm-card.cbm-thumb{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:5;min-width:0;min-height:0;max-width:none;max-height:none;padding:4px 5px;border-radius:10px;font-size:9px;line-height:10px;font-weight:600;text-align:left;overflow-wrap:anywhere;word-break:break-word;white-space:normal;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;background:var(--dsw-alias-bg-layer-2)}',
      '.cbm-card.cbm-thumb:active{cursor:grabbing}',
      '.cbm-notice{position:fixed;z-index:1100;left:50%;bottom:88px;transform:translateX(-50%);padding:6px 12px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-tooltip-bg);color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;pointer-events:none}',
      '.cbm-card-label{font-size:11px;line-height:16px;color:var(--dsw-alias-label-tertiary)}',
      '.cbm-card-note{padding:6px 12px;border-left:2px solid var(--dsw-alias-state-business-primary);background:var(--dsw-alias-bg-layer-2);border-radius:0 var(--dsw-radius-sm) var(--dsw-radius-sm) 0;font-size:13px;line-height:20px;white-space:pre-wrap;overflow-wrap:anywhere}',
      '.cbm-card-prompt{color:var(--dsw-alias-label-secondary)}',
      '.cbm-status{font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
      '.cbm-glyph{display:inline-flex;width:16px;height:16px;align-items:center;justify-content:center;color:var(--dsw-alias-label-tertiary)}',
      '.cbm-glyph svg{width:12px;height:12px}',
      '.cbm-edit{display:flex;gap:6px;align-items:flex-start;margin-top:4px}',
      '.cbm-panel-icon{display:inline-flex;color:inherit}',
      '.cbm-tip{position:fixed;z-index:1100;width:max-content;max-width:min(50vw,calc(100vw - 24px));padding:3px 7px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-tooltip-bg);color:var(--dsw-alias-tooltip-label);font-size:13px;line-height:20px;white-space:nowrap;pointer-events:none;animation:cbm-tip-in 150ms var(--ds-ease-in-out,cubic-bezier(.4,0,.2,1))}',
      '@keyframes cbm-tip-in{from{opacity:0}}',
      '@media (prefers-reduced-motion:reduce){.cbm-tip{animation:none}}',
      '.cbm-anchor{position:relative;display:inline-flex}',
      '.cbm-md{font-size:14px;line-height:22px;overflow-wrap:anywhere}',
      '.cbm-md>*:first-child{margin-top:0}.cbm-md>*:last-child{margin-bottom:0}',
      '.cbm-md p{margin:0 0 10px}.cbm-md h1,.cbm-md h2,.cbm-md h3,.cbm-md h4{margin:14px 0 6px;font-weight:600;line-height:1.4}.cbm-md h1{font-size:18px}.cbm-md h2{font-size:16px}.cbm-md h3{font-size:15px}.cbm-md h4{font-size:14px}',
      '.cbm-md ul,.cbm-md ol{margin:0 0 10px;padding-left:22px}.cbm-md li{margin:2px 0}.cbm-md blockquote{margin:0 0 10px;padding:2px 12px;border-left:2px solid var(--dsw-alias-border-l4);color:var(--dsw-alias-label-secondary)}',
      '.cbm-md code{font-family:var(--ds-font-family-code,ui-monospace,monospace);font-size:12.5px;padding:1px 5px;border-radius:var(--dsw-radius-xs);background:var(--dsw-alias-bg-layer-2)}',
      '.cbm-md pre{margin:0 0 10px;padding:10px 12px;border-radius:var(--dsw-radius-sm);background:var(--dsw-alias-bg-layer-2);overflow:auto}.cbm-md pre code{padding:0;background:none;font-size:12.5px;line-height:18px}',
      '.cbm-md hr{border:0;border-top:0.5px solid var(--dsw-alias-border-l2);margin:12px 0}',
      '.cbm-md-fence{margin:0 0 10px}',
      '.cbm-fence-host{display:block}',
      '.cbm-fence-host:empty{display:none}',
      '.cbm-md a{color:var(--dsw-alias-link);text-decoration:underline}.cbm-md table{border-collapse:collapse;margin:0 0 10px;font-size:13px}.cbm-md th,.cbm-md td{border:0.5px solid var(--dsw-alias-border-l2);padding:4px 8px;text-align:left}',
      // Enlarging a diagram from the card keeps diagram-view's gallery, but pins that overlay to the card rect.
      'html.cbm-gallery-in-card .dsh-diagram-view-gallery{position:fixed !important;top:var(--cbm-gallery-top) !important;left:var(--cbm-gallery-left) !important;right:auto !important;bottom:auto !important;width:var(--cbm-gallery-width) !important;height:var(--cbm-gallery-height) !important;border-radius:var(--dsw-radius-lg,12px) !important;overflow:hidden !important;box-shadow:0 12px 40px rgba(0,0,0,.32) !important;z-index:1100 !important}',
    ].join('\n')

    // ---------- icons (16px, stroke follows currentColor) ----------
    const Icon = (props, ...children) => h('svg', { viewBox: '0 0 16 16', width: 16, height: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, ...props }, ...children)
    const IconBookmark = ({ filled }) => Icon(filled ? { fill: 'currentColor', stroke: 'none' } : null, h('path', { d: IconBookmark.path }))
    IconBookmark.path = 'M4 2.5h8a.5.5 0 0 1 .5.5v10.5L8 10.5l-4.5 3V3a.5.5 0 0 1 .5-.5z'
    const IconJump = () => Icon(null, h('path', { d: 'M3 8h8M8 4.5 11.5 8 8 11.5M13.5 3v10' }))
    const IconCard = () => Icon(null, h('rect', { x: 2.5, y: 3.5, width: 11, height: 9, rx: 1.5 }), h('path', { d: 'M5 6.5h6M5 9h4' }))
    const IconPin = ({ filled }) => Icon(filled ? { fill: 'currentColor', stroke: 'none' } : null, h('path', { d: 'M6 2.5h4l-.5 4 2.5 2.5v1H9v3.5l-1 1-1-1V10H4.5v-1L7 6.5z' }))
    const IconClose = () => Icon(null, h('path', { d: 'M4 4l8 8M12 4l-8 8' }))
    const IconChevron = ({ up }) => Icon(null, h('path', { d: up ? 'M4 10l4-4 4 4' : 'M4 6l4 4 4-4' }))
    const IconEdit = () => Icon(null, h('path', { d: 'M3 13h10M4 10.5 10.5 4l1.5 1.5L5.5 12H4z' }))
    const IconThumb = () => Icon(null, h('rect', { x: 2, y: 2.5, width: 12, height: 11, rx: 2 }), h('rect', { x: 5.2, y: 5.7, width: 5.6, height: 4.6, rx: 1 }))
    const IconTrash = () => Icon(null, h('path', { d: 'M3 4.5h10M6.5 4.5v-1h3v1M4.5 4.5l.5 8h6l.5-8M6.5 7v3.5M9.5 7v3.5' }))
    const IconPanel = ({ size }) => h('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }, h('path', { d: IconBookmark.path }))

    /** Hover/focus tooltip: a fixed bubble under the wrapped control. */
    const Tip = ({ label, children }) => {
      const [rect, setRect] = useState(null)
      const [pos, setPos] = useState(null)
      const timer = useRef(null)
      const anchor = useRef(null)
      const tip = useRef(null)
      const show = (delay) => {
        clearTimeout(timer.current)
        timer.current = setTimeout(() => {
          const r = anchor.current?.getBoundingClientRect()
          if (r) { setRect(r); setPos(null) }
        }, delay)
      }
      const hide = () => { clearTimeout(timer.current); setRect(null); setPos(null) }
      useEffect(() => () => clearTimeout(timer.current), [])
      // Measure the bubble after it renders, then clamp it inside the viewport.
      React.useLayoutEffect(() => {
        if (!rect || !tip.current) return
        const w = tip.current.offsetWidth; const h = tip.current.offsetHeight
        const left = Math.min(Math.max(8, rect.left + rect.width / 2 - w / 2), Math.max(8, window.innerWidth - w - 8))
        const top = rect.bottom + 6 + h > window.innerHeight - 8 ? Math.max(8, rect.top - h - 6) : rect.bottom + 6
        setPos({ left, top })
      }, [rect])
      return h('span', { ref: anchor, className: 'cbm-anchor', onMouseEnter: () => show(400), onMouseLeave: hide, onFocusCapture: () => show(0), onBlurCapture: hide },
        children,
        rect ? h('span', { ref: tip, role: 'tooltip', className: 'cbm-tip', style: pos || { left: 0, top: 0, visibility: 'hidden' } }, label) : null)
    }
    const IconButton = ({ label, active, onClick, children, ...rest }) =>
      h(Tip, { label },
        h('button', { type: 'button', className: 'cbm-action', 'aria-label': label, 'aria-pressed': active === undefined ? undefined : active, 'data-active': active ? 'true' : undefined, onClick, ...rest }, children))

    // ---------- helpers ----------
    const plainText = (blocks) => (Array.isArray(blocks) ? blocks.filter(b => b && b.type === 'text').map(b => b.text).join('') : '')
    const excerpt = (text, max) => { const s = (text || '').replace(/\s+/g, ' ').trim(); return s.length > max ? s.slice(0, max) + '…' : s }
    const byNewest = (items) => [...items].sort((a, b) => b.createdAt - a.createdAt)
    const relativeTime = (t, ms) => {
      const diff = Math.max(0, Date.now() - ms)
      if (diff < 60e3) return t('time.now')
      const m = Math.floor(diff / 60e3); if (m < 60) return t('time.minutes', { n: m })
      const hh = Math.floor(m / 60); if (hh < 24) return t('time.hours', { n: hh })
      return t('time.days', { n: Math.floor(hh / 24) })
    }
    const readCards = () => { try { return JSON.parse(localStorage.getItem(CARDS_STORE_KEY) || '{}') ?? {} } catch { return {} } }
    const loadCardState = (sessionId) => (sessionId ? (readCards()[sessionId] ?? {}) : {})
    const saveCardState = (sessionId, patch) => { if (!sessionId) return; try { const all = readCards(); all[sessionId] = { ...(all[sessionId] ?? {}), ...patch }; localStorage.setItem(CARDS_STORE_KEY, JSON.stringify(all)) } catch { /* storage unavailable: keep in memory */ } }
    const clearCardState = (sessionId) => { if (!sessionId) return; try { const all = readCards(); delete all[sessionId]; localStorage.setItem(CARDS_STORE_KEY, JSON.stringify(all)) } catch { /* storage unavailable */ } }

    /** Locate the bookmarked pair inside the loaded Chat snapshot: the assistant message and the user message just before it. */
    const locate = (snapshot, messageId) => {
      if (snapshot === undefined) return undefined
      let final; let turn
      for (const node of snapshot.nodes.values()) {
        const candidate = node.kind === 'assistant-step' ? node.data?.finalNode : node.kind === 'turn-tail' ? node.data?.closing?.finalNode : undefined
        if (candidate?.messageId === messageId && (final === undefined || candidate.seq > final.seq)) { final = candidate; turn = node.data.turn }
      }
      if (final === undefined) return undefined
      let user
      for (const node of snapshot.nodes.values()) {
        if (node.kind === 'user' && node.data?.messageId && node.data.seq < final.seq && (user === undefined || node.data.seq > user.data.seq)) user = node
      }
      return {
        turn,
        assistantSeq: final.seq,
        assistantText: plainText(final.blocks),
        userMessageId: user?.data?.messageId ?? '',
        userSeq: user?.data?.seq ?? seq,
        userText: plainText(user?.data?.content),
      }
    }

    // ---------- minimal safe Markdown (no HTML passthrough) ----------
    const INLINE = /(`[^`]+\x60|\*\*[^*]+\*\*|~~[^~]+~~|\*[^*]+\*|\[[^\]]+\]\((https?:\/\/[^\s)]+)\))/g
    const inline = (text, keyPrefix) => text.split(INLINE).map((part, i) => {
      const key = keyPrefix + i
      if (/^`[^`]+`$/.test(part)) return h('code', { key }, part.slice(1, -1))
      if (/^\*\*[^*]+\*\*$/.test(part)) return h('strong', { key }, part.slice(2, -2))
      if (/^~~[^~]+~~$/.test(part)) return h('del', { key }, part.slice(2, -2))
      if (/^\*[^*]+\*$/.test(part)) return h('em', { key }, part.slice(1, -1))
      const link = /^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/.exec(part)
      if (link) return h('a', { key, href: link[2], target: '_blank', rel: 'noopener noreferrer' }, link[1])
      return part
    })
    const Markdown = ({ text, renderFence }) => {
      const blocks = useMemo(() => {
        const out = []; const lines = text.replace(/\r\n?/g, '\n').split('\n'); let i = 0
        const isList = (l) => /^\s*([-*+] |\d+\. )/.test(l)
        while (i < lines.length) {
          const line = lines[i]
          if (/^```/.test(line)) { const info = line.slice(3).trim(); const lang = (info.split(/\s+/)[0] || '').toLowerCase(); const code = []; i++; while (i < lines.length && !/^```/.test(lines[i])) code.push(lines[i++]); i++; out.push(['code', code.join('\n'), lang]); continue }
          if (/^\s*$/.test(line)) { i++; continue }
          if (/^(-{3,}|\*{3,}|_{3,})\s*$/.test(line)) { out.push(['hr']); i++; continue }
          const heading = /^(#{1,6})\s+(.*)$/.exec(line)
          if (heading) { out.push(['h' + Math.min(heading[1].length, 4), heading[2]]); i++; continue }
          if (/^>\s?/.test(line)) { const q = []; while (i < lines.length && /^>\s?/.test(lines[i])) q.push(lines[i++].replace(/^>\s?/, '')); out.push(['quote', q.join('\n')]); continue }
          if (/^\|.*\|\s*$/.test(line) && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1])) {
            const rows = []; while (i < lines.length && /^\|.*\|\s*$/.test(lines[i])) rows.push(lines[i++].slice(1, -1).split('|').map(c => c.trim()))
            rows.splice(1, 1); out.push(['table', rows]); continue
          }
          if (isList(line)) {
            const items = []; const ordered = /^\s*\d+\. /.test(line)
            while (i < lines.length && isList(lines[i])) items.push(lines[i++].replace(/^\s*(?:[-*+]|\d+\.) /, ''))
            out.push([ordered ? 'ol' : 'ul', items]); continue
          }
          const para = [line]; i++
          while (i < lines.length && !/^\s*$/.test(lines[i]) && !/^(#{1,6}\s|>|\x60{3})/.test(lines[i]) && !isList(lines[i])) para.push(lines[i++])
          out.push(['p', para.join('\n')])
        }
        return out
      }, [text])
      return h('div', { className: 'cbm-md' }, blocks.map(([kind, body, lang], i) => {
        switch (kind) {
          case 'code': return renderFence && lang ? h(React.Fragment, { key: i }, renderFence(lang, body)) : h('pre', { key: i }, h('code', null, body))
          case 'hr': return h('hr', { key: i })
          case 'quote': return h('blockquote', { key: i }, body.split('\n').map((l, j) => h('p', { key: j }, inline(l, j + '-'))))
          case 'ul': case 'ol': return h(kind, { key: i }, body.map((item, j) => h('li', { key: j }, inline(item, j + '-'))))
          case 'table': return h('table', { key: i }, h('tbody', null, body.map((cells, j) => h('tr', { key: j }, cells.map((c, k) => h(j === 0 ? 'th' : 'td', { key: k }, inline(c, k + '-')))))))
          case 'p': return body.split('\n').map((l, j) => h('p', { key: i + '-' + j }, inline(l, j + '-')))
          default: return h(kind, { key: i }, inline(body, i + '-'))
        }
      }))
    }

    // ---------- shared UI ----------
    /** Fixed-position popover anchored under a rect; closes on Esc or an outside pointerdown. */
    const Popover = ({ rect, onClose, children, ignoreRef, className, dismissOnOutside = true }) => {
      const ref = useRef(null)
      const dismissRef = useRef(dismissOnOutside); dismissRef.current = dismissOnOutside
      const [pos, setPos] = useState({ left: rect.left, top: rect.bottom + 6 })
      const closeRef = useRef(onClose)
      closeRef.current = onClose
      useEffect(() => {
        const el = ref.current
        if (el) {
          const width = el.offsetWidth; const height = el.offsetHeight
          setPos({
            left: Math.max(8, Math.min(rect.left, window.innerWidth - width - 8)),
            top: rect.bottom + 6 + height > window.innerHeight - 8 ? Math.max(8, rect.top - height - 6) : rect.bottom + 6,
          })
        }
        const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); closeRef.current() } }
        const onPointer = (e) => { if (!dismissRef.current) return; if (ignoreRef && ignoreRef.current && ignoreRef.current.contains(e.target)) return; if (el && !el.contains(e.target)) closeRef.current() }
        document.addEventListener('keydown', onKey, true)
        document.addEventListener('pointerdown', onPointer, true)
        return () => { document.removeEventListener('keydown', onKey, true); document.removeEventListener('pointerdown', onPointer, true) }
      }, [])
      useEffect(() => {
        const previous = document.activeElement
        return () => { if (previous instanceof HTMLElement && document.contains(previous)) previous.focus() }
      }, [])
      return h('div', { ref, className: 'cbm-popover' + (className ? ' ' + className : ''), role: 'dialog', style: pos }, children)
    }

    const NoteEditor = ({ rect, title, placeholder, saveLabel, initial = '', onSave, onClose }) => {
      const [value, setValue] = useState(initial)
      const ref = useRef(null)
      useEffect(() => { ref.current?.focus(); ref.current?.select() }, [])
      const commit = () => { const next = value.trim(); if (next !== initial) onSave(next); else onClose() }
      return h(Popover, { rect, onClose: commit },
        title ? h('label', { className: 'cbm-label' }, title) : null,
        h('textarea', { ref, className: 'cbm-input', rows: 3, value, placeholder, onChange: e => setValue(e.target.value),
          onKeyDown: e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); commit() } } }),
        h('div', { className: 'cbm-actions' }, h('button', { type: 'button', className: 'cbm-button', 'data-primary': 'true', onClick: commit }, saveLabel)))
    }

    const Confirm = ({ rect, text, confirmLabel, cancelLabel, onConfirm, onClose }) =>
      h(Popover, { rect, onClose },
        h('p', null, text),
        h('div', { className: 'cbm-actions' },
          h('button', { type: 'button', className: 'cbm-button', onClick: onClose }, cancelLabel),
          h('button', { type: 'button', className: 'cbm-button', 'data-danger': 'true', onClick: onConfirm }, confirmLabel)))

    /** One bookmark row: note / excerpt / meta plus the caller's icon actions. */
    const ItemBody = ({ item, t, extraMeta }) =>
      h('div', { className: 'cbm-item-body' },
        item.note ? h('div', { className: 'cbm-note', title: item.note }, item.note) : null,
        h('div', { className: 'cbm-excerpt' }, item.answerExcerpt || item.promptExcerpt),
        h('div', { className: 'cbm-meta' }, [extraMeta, relativeTime(t, item.createdAt)].filter(Boolean).join(' · ')))

    /** Directly editable note text for the right pane of the card. */
    const NotePane = ({ item, t, rename }) => {
      const [draft, setDraft] = useState(item.note)
      useEffect(() => { setDraft(item.note) }, [item.id, item.note])
      const commit = () => { const next = draft.trim(); if (next !== (item.note || '')) rename(item, next) }
      return h(React.Fragment, null,
        h('div', { className: 'cbm-card-label' }, t('card.note')),
        h('textarea', {
          className: 'cbm-note-input', value: draft, placeholder: t('card.note.empty'), 'aria-label': t('card.note'),
          onChange: e => setDraft(e.target.value),
          onBlur: commit,
          onKeyDown: e => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') e.currentTarget.blur() },
        }))
    }

    return {
      inject: ['slots', 'locale', 'sessions', 'uiWorkspace', 'configForms', 'connection'],
      apply(ctx) {
        // Defaults changed: card 1/4 -> 1/3 of the window, note pane 32% -> 22%. Carry persisted
        // records that still hold the old default rectangle / split over; custom values survive.
        try {
          const all = readCards()
          const oldW = Math.round(window.innerWidth / 4)
          const oldH = Math.round(window.innerHeight / 4)
          const size = defaultSize()
          let migrated = false
          for (const saved of Object.values(all)) {
            if (!saved || typeof saved !== 'object') continue
            if (saved.w === oldW && saved.h === oldH) {
              saved.w = size.w; saved.h = size.h
              if (typeof saved.x === 'number') saved.x = Math.max(8, Math.min(saved.x, window.innerWidth - size.w - 8))
              if (typeof saved.y === 'number') saved.y = Math.max(8, Math.min(saved.y, window.innerHeight - size.h - 8))
              migrated = true
            }
            if (saved.splitFrac === undefined || saved.splitFrac === 0.68) { saved.splitFrac = DEFAULT_SPLIT; migrated = true }
          }
          if (migrated) localStorage.setItem(CARDS_STORE_KEY, JSON.stringify(all))
        } catch { /* storage unavailable or malformed: built-in defaults apply on next open */ }

        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'bookmarks: dictionaries')
        const t = ctx.locale.bind(NS)
        ctx.effect(() => {
          const el = document.createElement('style')
          el.setAttribute('data-plugin', '@local/dsh-conversation-bookmarks')
          el.textContent = CSS
          document.head.append(el)
          return () => el.remove()
        }, 'bookmarks: styles')

        // ---- transient notice (fixed toast, 2.5 s) ----
        let noticeText = ''
        const noticeListeners = new Set()
        const notice = (text) => { noticeText = text; for (const l of noticeListeners) l(); setTimeout(() => { if (noticeText === text) { noticeText = ''; for (const l of noticeListeners) l() } }, 2500) }
        const noticeSource = { getSnapshot: () => noticeText, subscribe(l) { noticeListeners.add(l); return () => noticeListeners.delete(l) } }

        // ---- card state (one card at a time) ----
        const cardListeners = new Set()
        let card = { item: null, open: false }
        const setCard = (next) => { card = typeof next === 'function' ? next(card) : next; for (const l of cardListeners) l() }
        const cardSource = { getSnapshot: () => card, subscribe(l) { cardListeners.add(l); return () => cardListeners.delete(l) } }
        const openCard = (item) => { saveCardState(item.sessionId, { itemId: item.id }); setCard({ item, open: true }) }

        // ---- bookmark-list popover state (global: a pinned list survives Session switches) ----
        let listPop = { open: false, pinned: false, sessionId: null, rect: null }
        const listPopListeners = new Set()
        const setListPop = (next) => { listPop = next; for (const l of listPopListeners) l() }
        const listPopSource = { getSnapshot: () => listPop, subscribe(l) { listPopListeners.add(l); return () => listPopListeners.delete(l) } }

        // ---- store: Host user-settings document, namespace = entry id ----
        const form = ctx.configForms.get(NS)
        const listeners = new Set()
        const items = () => form.getSnapshot().value?.items ?? []
        const bookmarks = {
          getSnapshot: items,
          subscribe(listener) { listeners.add(listener); const off = form.subscribe(listener); return () => { off(); listeners.delete(listener) } },
        }
        const write = async (next) => {
          const ok = await form.set('items', next)
          if (!ok) console.error('[conversation-bookmarks] settings write was refused')
          return ok
        }
        const add = async (fields) => (await write([...items(), { id: crypto.randomUUID(), note: '', createdAt: Date.now(), ...fields }]))
        ? items().at(-1) : null
        const remove = async (id) => { if (!(await write(items().filter(i => i.id !== id)))) notice(t('save.failed')) }
        const rename = async (item, note) => { if (!(await write(items().map(i => i.id === item.id ? { ...i, note } : i)))) notice(t('save.failed')); else setCard(latest => latest.item?.id === item.id ? { ...latest, item: { ...latest.item, note } } : latest) }

        // ---- full text via Host readEvent ----
        const read = async (item, seq) => {
          const result = await ctx.connection.rpc.call(CHANNEL, 'read', { sessionId: item.sessionId, seq })
          if (!result.ok) throw new Error(result.error.message)
          return result.value
        }

        const currentSessionId = () => {
          const list = ctx.sessions.list.getSnapshot()
          return Object.values(list.byId).find(s => (s.retainedBy.mainView ?? 0) > 0)?.id
        }
        const sessionTitle = (id) => ctx.sessions.list.getSnapshot().byId[id]?.displayTitle ?? ''

        // ---- per-session card state: switching Sessions restores whichever card that Session left open ----
        let cardSessionId
        const syncCardSession = () => {
          const next = currentSessionId() ?? null
          if (next === cardSessionId) return
          cardSessionId = next
          if (next === null) { setCard({ item: null, open: false }); return }
          const saved = loadCardState(next)
          const item = saved.itemId ? items().find(b => b.id === saved.itemId) : undefined
          if (item) setCard({ item, open: true })
          else { if (saved.itemId) clearCardState(next); setCard({ item: null, open: false }) }
        }
        ctx.effect(() => ctx.sessions.list.subscribe(syncCardSession), 'bookmarks: per-session card state')
        syncCardSession()

        // The diagram plugin's gallery is a root overlay. When it is opened from a diagram inside
        // the card (double-click, or its ⤢ button), pin that same overlay to the card's rectangle
        // instead of letting it cover the main conversation.
        const GALLERY_IN_CARD = 'cbm-gallery-in-card'
        const confineGalleryToCard = (cardEl) => {
          const rect = cardEl.getBoundingClientRect()
          const style = document.documentElement.style
          style.setProperty('--cbm-gallery-top', Math.round(rect.top) + 'px')
          style.setProperty('--cbm-gallery-left', Math.round(rect.left) + 'px')
          style.setProperty('--cbm-gallery-width', Math.round(rect.width) + 'px')
          style.setProperty('--cbm-gallery-height', Math.round(rect.height) + 'px')
          document.documentElement.classList.add(GALLERY_IN_CARD)
          // A double-click/click that does not actually open the gallery must not leave the class behind.
          setTimeout(() => { if (!document.querySelector('.dsh-diagram-view-gallery')) document.documentElement.classList.remove(GALLERY_IN_CARD) }, 150)
        }
        ctx.effect(() => {
          const root = document.documentElement
          const observer = new window.MutationObserver(() => {
            if (root.classList.contains(GALLERY_IN_CARD) && !document.querySelector('.dsh-diagram-view-gallery')) root.classList.remove(GALLERY_IN_CARD)
          })
          observer.observe(document.body, { childList: true, subtree: true })
          return () => { observer.disconnect(); root.classList.remove(GALLERY_IN_CARD) }
        }, 'bookmarks: confine diagram gallery opened from card')

        // ---- Markdown fence bridge: reuse Chat's fence HOC layers (e.g. dsh-diagram-view's Mermaid) ----
        // The HOC slot is owned by ChatView's conversation.view entry, so only its React subtree
        // can render the layers. BookmarkAction sits in that subtree: one elected action per
        // session portals delegate.renderCode(fence) into the card's own fence host element.
        let fenceSeq = 0
        const fenceHosts = new Map()
        const fenceDelegates = new Map()
        const fenceSubs = new Set()
        let fenceVersion = 0
        const fenceNotify = () => { fenceVersion++; for (const l of fenceSubs) l() }
        const fenceStore = { getSnapshot: () => fenceVersion, subscribe(l) { fenceSubs.add(l); return () => fenceSubs.delete(l) } }
        const fenceDelegateFor = (sessionId) => { const m = fenceDelegates.get(sessionId); return m && m.size ? m.values().next().value : undefined }
        let bridgeVersion = 0
        const bridgeSubs = new Set()
        const bridgeClaims = new Map()
        const bridgeNotify = () => { bridgeVersion++; for (const l of bridgeSubs) l() }
        const bridgeStore = { getSnapshot: () => bridgeVersion, subscribe(l) { bridgeSubs.add(l); return () => bridgeSubs.delete(l) } }
        const bridgeLeader = (sessionId) => { for (const [id, s] of bridgeClaims) if (s === sessionId) return id; return null }

        const FenceBlock = ({ sessionId, lang, code }) => {
          const idRef = useRef(null)
          if (idRef.current === null) idRef.current = 'cbm-fence-' + (++fenceSeq)
          const elRef = useRef(null)
          React.useSyncExternalStore(fenceStore.subscribe, fenceStore.getSnapshot, fenceStore.getSnapshot)
          useEffect(() => {
            const entry = { id: idRef.current, sessionId, lang, code, elRef }
            fenceHosts.set(entry.id, entry); fenceNotify()
            return () => { fenceHosts.delete(entry.id); fenceNotify() }
          }, [])
          useEffect(() => {
            const entry = fenceHosts.get(idRef.current)
            if (entry) { entry.lang = lang; entry.code = code; fenceNotify() }
          }, [lang, code])
          return h('div', { className: 'cbm-md-fence' },
            h('div', { ref: elRef, className: 'cbm-fence-host' }),
            fenceDelegateFor(sessionId) ? null : h('pre', null, h('code', null, code)))
        }
        const FencePortal = ({ sessionId }) => {
          React.useSyncExternalStore(fenceStore.subscribe, fenceStore.getSnapshot, fenceStore.getSnapshot)
          const renderCode = fenceDelegateFor(sessionId)
          if (typeof renderCode !== 'function' || typeof ReactDOM.createPortal !== 'function') return null
          const nodes = []
          for (const host of fenceHosts.values()) {
            if (host.sessionId !== sessionId || !host.elRef.current) continue
            nodes.push(ReactDOM.createPortal(renderCode({ lang: host.lang, code: host.code, streaming: false }), host.elRef.current, host.id))
          }
          return nodes.length ? h(React.Fragment, null, nodes) : null
        }

        /** Find the Chat turn rail's own jump control for one turn (label follows the UI locale). */
        const findTurnJump = (turn) => {
          const label = new RegExp('(^|[^0-9])' + turn + '([^0-9]|$)')
          for (const b of document.querySelectorAll('button[aria-label]')) {
            const name = b.getAttribute('aria-label') || ''
            if (label.test(name) && /轮|turn/i.test(name)) return b
          }
          return null
        }

        /**
         * Show the target conversation and reveal the bookmarked turn.
         * DSH exposes no scroll-to-turn service, but the turn rail's own jump
         * buttons call Chat's internal ChatNavigation.navigateToTurn (including
         * history paging). So: open the session, wait for its Chat view, click
         * that turn's rail button; fall back to scrolling a loaded turn row.
         */
        const jumpTo = async (item) => {
          const titleBefore = document.title
          const targetTitle = ctx.sessions.list.getSnapshot().byId[item.sessionId]?.displayTitle
          // Always re-open: while the bookmarks page is showing, the retained
          // "current" session can equal this item although no Chat view exists.
          ctx.uiWorkspace.openSession(item.sessionId)
          for (let i = 0; i < 80; i++) {
            await new Promise(r => setTimeout(r, 100))
            if (document.title === titleBefore && targetTitle && !document.title.startsWith(targetTitle)) continue // still switching session
            const rail = findTurnJump(item.turn)
            if (rail) { rail.click(); return }
            const row = document.querySelector('[data-conversation-scroll] [data-chat-turn="' + item.turn + '"]:not([hidden])')
            if (row) { row.scrollIntoView({ block: 'start', behavior: 'smooth' }); return }
            if (i % 4 === 3) ctx.sessions.binding(item.sessionId)?.session.loadThrough(item.userSeq).catch(() => undefined)
          }
          notice(t('jump.failed'))
        }

        // ================= 1. reply action row =================
        const BookmarkAction = ({ sessionId, messageId, useChat, useBookmarks, t }) => {
          const mdDelegate = useMarkdownDelegate()
          const renderCode = mdDelegate && mdDelegate.renderCode
          React.useSyncExternalStore(bridgeStore.subscribe, bridgeStore.getSnapshot, bridgeStore.getSnapshot)
          useEffect(() => {
            bridgeClaims.set(messageId, sessionId); bridgeNotify()
            return () => { if (bridgeClaims.get(messageId) === sessionId) { bridgeClaims.delete(messageId); bridgeNotify() } }
          }, [messageId, sessionId])
          useEffect(() => {
            if (typeof renderCode !== 'function') return
            let map = fenceDelegates.get(sessionId)
            if (!map) { map = new Map(); fenceDelegates.set(sessionId, map) }
            map.set(messageId, renderCode); fenceNotify()
            return () => {
              const current = fenceDelegates.get(sessionId)
              if (current && current.get(messageId) === renderCode) { current.delete(messageId); if (!current.size) fenceDelegates.delete(sessionId); fenceNotify() }
            }
          }, [sessionId, messageId, renderCode])
          const bridgeLeaderHere = bridgeLeader(sessionId) === messageId
          const cache = useRef({ key: undefined, snapshot: undefined, value: undefined })
          const found = useChat(snapshot => {
            const c = cache.current
            if (c.snapshot !== snapshot) { c.snapshot = snapshot; c.value = locate(snapshot, messageId) }
            return c.value
          })
          const existing = useBookmarks(list => list.find(b => b.assistantMessageId === messageId))
          const [dialog, setDialog] = useState(null) // { kind: 'note' | 'confirm', rect }
          const button = useRef(null)
          const rect = () => button.current.getBoundingClientRect()
          const onClick = () => {
            if (existing) { if (existing.note) setDialog({ kind: 'confirm', rect: rect() }); else remove(existing.id); return }
            if (!found) return
            add({ sessionId, sessionTitle: sessionTitle(sessionId), userMessageId: found.userMessageId, userSeq: found.userSeq, assistantMessageId: messageId, assistantSeq: found.assistantSeq, turn: found.turn, promptExcerpt: excerpt(found.userText, EXCERPT_PROMPT), answerExcerpt: excerpt(found.assistantText, EXCERPT_ANSWER) })
              .then(item => { if (item) setDialog({ kind: 'note', rect: rect() }) })
          }
          const renameLatest = (note) => {
            const item = items().find(b => b.assistantMessageId === messageId)
            if (item) rename(item, note)
            setDialog(null)
          }
          return h('span', { style: { position: 'relative', display: 'inline-flex' } },
            h(Tip, { label: existing ? t('action.remove') : t('action.bookmark') },
              h('button', { ref: button, type: 'button', className: 'cbm-action', 'aria-label': existing ? t('action.remove') : t('action.bookmark'), 'aria-pressed': !!existing, 'data-active': existing ? 'true' : undefined, 'data-action-ongoing': dialog ? '' : undefined, disabled: !found && !existing, onClick },
                h(IconBookmark, { filled: !!existing }))),
            dialog?.kind === 'note' && h(NoteEditor, { key: 'note', rect: dialog.rect, title: t('note.label'), placeholder: t('note.placeholder'), saveLabel: t('note.save'), onSave: renameLatest, onClose: () => setDialog(null) }),
            dialog?.kind === 'confirm' && h(Confirm, { rect: dialog.rect, text: t('action.removeConfirm'), confirmLabel: t('note.delete'), cancelLabel: t('note.cancel'), onConfirm: () => { remove(existing.id); setDialog(null) }, onClose: () => setDialog(null) }),
            bridgeLeaderHere ? h(FencePortal, { sessionId }) : null)
        }
        ctx.slots.inject('conversation.chat.assistant-actions', () => ctx.slots.register({
          name: 'conversation.chat.assistant-actions', id: 'conversation-bookmarks', order: 30, locale: NS,
          inject: () => ({ hooks: { bookmarks: bookmarks } }),
        }, BookmarkAction))

        // ================= 2. session header utility: bookmark list popover =================
        const SectionList = ({ sessionId, useBookmarks, openCard, jump, t }) => {
          const list = useBookmarks(all => byNewest(all.filter(b => b.sessionId === sessionId)))
          return h('div', { className: 'cbm-section' },
            list.length === 0 ? h('div', { className: 'cbm-empty' }, t('section.empty')) : list.map(item =>
              h('div', { key: item.id, className: 'cbm-item' },
                h(ItemBody, { item, t }),
                h('div', { className: 'cbm-item-actions' },
                  h(IconButton, { label: t('item.jump'), onClick: () => jump(item) }, h(IconJump)),
                  h(IconButton, { label: t('item.card'), onClick: () => openCard(item) }, h(IconCard))))))
        }
        const ListPopover = ({ useBookmarks, openCard, jump, t }) => {
          const pop = React.useSyncExternalStore(listPopSource.subscribe, listPopSource.getSnapshot, listPopSource.getSnapshot)
          if (!pop.open) return null
          const close = () => setListPop({ ...pop, open: false, pinned: false })
          const pickCard = (item) => { openCard(item); if (!pop.pinned) close() }
          const pickJump = (item) => { jump(item); if (!pop.pinned) close() }
          return h(Popover, { rect: pop.rect, onClose: close, className: 'cbm-popover-wide', dismissOnOutside: !pop.pinned },
            h('div', { className: 'cbm-pop-head' },
              h('div', { className: 'cbm-pop-title' }, t('section.title')),
              h(IconButton, { label: pop.pinned ? t('list.unpin') : t('list.pin'), active: pop.pinned, onClick: () => setListPop({ ...pop, pinned: !pop.pinned }) }, h(IconPin, { filled: pop.pinned }))),
            h(SectionList, { sessionId: pop.sessionId, useBookmarks, openCard: pickCard, jump: pickJump, t }))
        }
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({
          name: 'shell.overlay', id: 'conversation-bookmarks.list', locale: NS,
          inject: () => ({ hooks: { bookmarks: bookmarks }, openCard, jump: jumpTo }),
        }, ListPopover))

        const HeaderBookmarks = ({ sessionId, useBookmarks, t }) => {
          const count = useBookmarks(all => all.filter(b => b.sessionId === sessionId).length)
          const pop = React.useSyncExternalStore(listPopSource.subscribe, listPopSource.getSnapshot, listPopSource.getSnapshot)
          const anchor = useRef(null)
          const active = pop.open && pop.sessionId === sessionId
          const toggle = () => {
            if (active) { setListPop({ ...pop, open: false, pinned: false }); return }
            setListPop({ open: true, pinned: false, sessionId, rect: anchor.current.getBoundingClientRect() })
          }
          return h(Tip, { label: t('section.title') },
            h('button', { ref: anchor, type: 'button', className: 'cbm-headbtn', 'aria-label': t('section.title'), 'aria-expanded': active, onClick: toggle },
              h(IconBookmark, { filled: count > 0 })))
        }
        ctx.slots.inject('conversation.session.header.utilities', () => ctx.slots.register({
          name: 'conversation.session.header.utilities', id: 'conversation-bookmarks.header', order: -8, locale: NS,
          inject: () => ({ hooks: { bookmarks: bookmarks } }),
        }, HeaderBookmarks))

        // ================= 3. draggable detail card =================
        const Card = ({ t }) => {
          const state = React.useSyncExternalStore(cardSource.subscribe, cardSource.getSnapshot, cardSource.getSnapshot)
          if (!state.item || !state.open) return null
          return h(CardView, { key: state.item.sessionId + ':' + state.item.id, item: state.item, t })
        }
        const CardView = ({ item, t }) => {
          const saved = useMemo(() => loadCardState(item.sessionId), [item.sessionId, item.id])
          const [pos, setPos] = useState(() => { const size = clampSize(saved.w ?? defaultSize().w, saved.h ?? defaultSize().h); return { x: Math.max(8, Math.min(saved.x ?? window.innerWidth - size.w - 24, window.innerWidth - size.w - 8)), y: Math.max(8, Math.min(saved.y ?? 80, window.innerHeight - size.h - 8)), ...size } })
          const [mini, setMini] = useState(saved.mini === true)
          const [miniPos, setMiniPos] = useState(() => clampThumb(typeof saved.minX === 'number' ? saved.minX : pos.x, typeof saved.minY === 'number' ? saved.minY : pos.y))
          const hasMiniPos = useRef(typeof saved.minX === 'number' && typeof saved.minY === 'number')
          const [texts, setTexts] = useState('loading') // { prompt, answer } | 'loading' | 'failed' | 'missing'
          const [splitFrac, setSplitFrac] = useState(() => { const f = saved.splitFrac; return typeof f === 'number' && f >= 0 && f <= 1 ? f : DEFAULT_SPLIT })
          const fracRef = useRef(splitFrac); fracRef.current = splitFrac
          const splitRef = useRef(null)
          const cardRef = useRef(null)
          useEffect(() => { cardRef.current?.focus() }, [mini])
          useEffect(() => {
            if (!item) return
            let alive = true
            setTexts('loading')
            Promise.all([read(item, item.userSeq), read(item, item.assistantSeq)])
              .then(([prompt, answer]) => { if (alive) setTexts({ prompt: prompt.text, answer: answer.text }) })
              .catch(error => { if (alive) setTexts(error.message.includes('NOT_FOUND') ? 'missing' : 'failed') })
            return () => { alive = false }
          }, [item?.id])
          const posRef = useRef(pos); posRef.current = pos
          const persist = () => saveCardState(item.sessionId, { itemId: item.id, x: posRef.current.x, y: posRef.current.y, w: posRef.current.w, h: posRef.current.h })
          useEffect(() => { persist() }, [])
          useEffect(() => { const el = cardRef.current; if (!el) return; const ro = new ResizeObserver(() => persist()); ro.observe(el); return () => ro.disconnect() }, [])
          const onDragStart = (e) => {
            if (e.button !== 0 || e.target.closest('button')) return
            e.preventDefault()
            const startX = e.clientX, startY = e.clientY, origin = { ...posRef.current }
            const move = (ev) => setPos({ ...origin, x: Math.max(0, origin.x + ev.clientX - startX), y: Math.max(0, origin.y + ev.clientY - startY) })
            const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); persist() }
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
          }
          const shrink = () => {
            const next = hasMiniPos.current ? miniPos : clampThumb(posRef.current.x, posRef.current.y)
            hasMiniPos.current = true
            setMiniPos(next)
            setMini(true)
            saveCardState(item.sessionId, { itemId: item.id, mini: true, minX: next.x, minY: next.y, x: posRef.current.x, y: posRef.current.y, w: posRef.current.w, h: posRef.current.h })
          }
          const expand = () => { setMini(false); saveCardState(item.sessionId, { itemId: item.id, mini: false }) }
          const onThumbPointerDown = (e) => {
            if (e.button !== 0) return
            const startX = e.clientX, startY = e.clientY, origin = { ...miniPos }
            let last = origin
            const move = (ev) => { last = clampThumb(origin.x + ev.clientX - startX, origin.y + ev.clientY - startY); setMiniPos(last) }
            const up = () => {
              window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
              saveCardState(item.sessionId, { itemId: item.id, mini: true, minX: last.x, minY: last.y })
            }
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
          }
          const onResizeStart = (dir) => (e) => {
            if (e.button !== 0) return
            e.preventDefault(); e.stopPropagation()
            const start = { ...posRef.current, px: e.clientX, py: e.clientY }
            const move = (ev) => {
              const dx = ev.clientX - start.px; const dy = ev.clientY - start.py
              const next = { ...start }
              if (dir.includes('e')) next.w = start.w + dx
              if (dir.includes('s')) next.h = start.h + dy
              if (dir.includes('w')) { next.w = start.w - dx; next.x = start.x + (start.w - next.w) }
              if (dir.includes('n')) { next.h = start.h - dy; next.y = start.y + (start.h - next.h) }
              const size = clampSize(next.w, next.h)
              if (dir.includes('w')) next.x = start.x + (start.w - size.w)
              if (dir.includes('n')) next.y = start.y + (start.h - size.h)
              setPos({ ...next, ...size })
            }
            const up = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); persist() }
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
          }
          const handles = ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map(dir => h('div', { key: dir, className: 'cbm-rz', 'data-dir': dir, onPointerDown: onResizeStart(dir) }))
          const onSplitDown = (e) => {
            if (e.button !== 0) return
            e.preventDefault(); e.stopPropagation()
            const wrap = splitRef.current; if (!wrap) return
            const width = wrap.getBoundingClientRect().width || 1
            const startX = e.clientX; const startFrac = fracRef.current
            const el = e.currentTarget; el.setAttribute('data-dragging', 'true')
            const move = (ev) => {
              let f = startFrac + (ev.clientX - startX) / width
              if (f <= 0.08) f = 0
              else if (f >= 0.92) f = 1
              else f = Math.round(f * 1000) / 1000
              setSplitFrac(f)
            }
            const up = () => {
              window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up)
              el.removeAttribute('data-dragging')
              saveCardState(item.sessionId, { itemId: item.id, splitFrac: fracRef.current })
            }
            window.addEventListener('pointermove', move); window.addEventListener('pointerup', up)
          }

          useEffect(() => {
            const el = cardRef.current
            if (!el) return
            const onZoomTrigger = (e) => {
              const target = e.target
              if (!target || typeof target.closest !== 'function') return
              const frame = target.closest('.dsh-diagram-view-frame')
              if (!frame || !el.contains(frame)) return
              const galleryButton = e.type === 'click' && target.closest('.dsh-diagram-view-card-action')?.textContent === '⤢'
              if (e.type === 'dblclick' || galleryButton) confineGalleryToCard(el)
            }
            el.addEventListener('click', onZoomTrigger, true)
            el.addEventListener('dblclick', onZoomTrigger, true)
            return () => { el.removeEventListener('click', onZoomTrigger, true); el.removeEventListener('dblclick', onZoomTrigger, true) }
          }, [])
          const close = () => { clearCardState(item.sessionId); setCard({ item: null, open: false }) }
          const thumbText = excerpt(((item.note || '').trim() || (texts && typeof texts === 'object' ? texts.prompt : '') || item.promptExcerpt || item.sessionTitle || ''), 300)
          const rootStyle = mini
            ? { left: miniPos.x, top: miniPos.y, width: THUMB_SIZE, height: THUMB_SIZE, userSelect: 'none', WebkitUserSelect: 'none' }
            : { left: pos.x, top: pos.y, width: pos.w, height: pos.h }
          return h('div', {
            key: item.id, ref: cardRef, className: mini ? 'cbm-card cbm-thumb' : 'cbm-card', role: mini ? 'button' : 'region',
            'aria-label': mini ? t('card.thumb') : t('card.title'), tabIndex: -1, style: rootStyle,
            onPointerDown: mini ? onThumbPointerDown : undefined,
            onDoubleClick: mini ? expand : undefined,
            onCopy: mini ? (e) => e.preventDefault() : undefined,
            onCut: mini ? (e) => e.preventDefault() : undefined,
            draggable: mini ? false : undefined,
            onKeyDown: e => {
              if (e.key === 'Escape' && (mini || !e.target.closest('input,textarea'))) close()
              else if (mini && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); expand() }
            },
          },
            mini ? h('span', null, thumbText) : h(React.Fragment, null,
              h('div', { key: 'head', className: 'cbm-card-head', onPointerDown: onDragStart },
                h('span', { className: 'cbm-card-head-title' }, [item.note || item.answerExcerpt || item.promptExcerpt || item.sessionTitle, '·', item.sessionTitle || t('panel.untitled'), '·', relativeTime(t, item.createdAt)].join(' ')),
                h(IconButton, { label: t('card.thumb'), onClick: shrink }, h(IconThumb)),
                h(IconButton, { label: t('card.close'), onClick: close }, h(IconClose))),
              ...handles,
              h('div', { key: 'split', className: 'cbm-split', ref: splitRef, style: { gridTemplateColumns: splitFrac === 0 ? '0px 7px minmax(0,1fr)' : splitFrac === 1 ? 'minmax(0,1fr) 7px 0px' : 'minmax(0,' + splitFrac + 'fr) 7px minmax(0,' + (1 - splitFrac) + 'fr)' } },
                h('div', { className: 'cbm-pane cbm-pane-body', style: { display: splitFrac === 0 ? 'none' : undefined } },
                  texts === 'loading' ? h('div', { className: 'cbm-status' }, t('card.loading'))
                    : texts === 'failed' || texts === 'missing' ? h('div', { className: 'cbm-status' }, texts === 'missing' ? t('card.missing') : t('card.failed'))
                    : h(React.Fragment, null,
                        h('div', { className: 'cbm-card-label' }, t('card.prompt')),
                        h('div', { className: 'cbm-card-prompt' }, h(Markdown, { text: texts.prompt, renderFence: (lang, code) => h(FenceBlock, { sessionId: item.sessionId, lang, code }) })),
                        h('div', { className: 'cbm-card-label' }, t('card.answer')),
                        h(Markdown, { text: texts.answer, renderFence: (lang, code) => h(FenceBlock, { sessionId: item.sessionId, lang, code }) }))),
                h('div', { className: 'cbm-splitter', role: 'separator', 'aria-orientation': 'vertical', 'aria-label': t('card.splitter'), 'aria-valuenow': Math.round(splitFrac * 100), title: t('card.splitter'), onPointerDown: onSplitDown, onDoubleClick: () => { setSplitFrac(DEFAULT_SPLIT); saveCardState(item.sessionId, { itemId: item.id, splitFrac: DEFAULT_SPLIT }) } }),
                h('div', { className: 'cbm-pane cbm-pane-note', style: { display: splitFrac === 1 ? 'none' : undefined } },
                  h(NotePane, { item, t, rename })))))
        }
        const Notice = () => { const text = React.useSyncExternalStore(noticeSource.subscribe, noticeSource.getSnapshot, noticeSource.getSnapshot); return text ? h('div', { className: 'cbm-notice', role: 'status' }, text) : null }
        const Overlay = (props) => h(React.Fragment, null, h(Card, props), h(Notice))
        ctx.slots.inject('shell.overlay', () => ctx.slots.register({ name: 'shell.overlay', id: 'conversation-bookmarks.card', locale: NS }, Overlay))

        // ================= 4. left sidebar: page, entry, badge, session-row icon =================
        const PanelPage = ({ useBookmarks, useSessions, t }) => {
          const groups = useBookmarks(all => {
            const current = currentSessionId()
            const map = new Map()
            for (const item of byNewest(all)) { const g = map.get(item.sessionId) ?? []; g.push(item); map.set(item.sessionId, g) }
            return [...map.entries()].sort(([a], [b]) => (a === current ? -1 : b === current ? 1 : 0))
          })
          const [editing, setEditing] = useState(null)
          const [confirm, setConfirm] = useState(null)
          const openRow = (item) => () => openCard(item)
          const actions = (item) => h('div', { className: 'cbm-item-actions', onClick: e => e.stopPropagation() },
            h(IconButton, { label: t('item.jump'), onClick: () => jumpTo(item) }, h(IconJump)),
            h(IconButton, { label: t('item.card'), onClick: openRow(item) }, h(IconCard)),
            h(IconButton, { label: t('item.edit'), onClick: e => setEditing({ item, rect: e.currentTarget.getBoundingClientRect() }) }, h(IconEdit)),
            h(IconButton, { label: t('item.remove'), onClick: e => setConfirm({ item, rect: e.currentTarget.getBoundingClientRect() }) }, h(IconTrash)))
          const row = (item) => h('div', { key: item.id, className: 'cbm-item' },
            h(ItemBody, { item, t }),
            actions(item))
          const group = ([id, list]) => h('div', { key: id },
            h('div', { className: 'cbm-page-group' }, (useSessions(s => s.byId[id]?.displayTitle) || list[0].sessionTitle || t('panel.untitled')) + (id === currentSessionId() ? ' · ' + t('panel.current') : '')),
            list.map(row))
          const editPopover = editing ? h(NoteEditor, { key: 'edit', rect: editing.rect, title: t('note.edit'), placeholder: t('note.placeholder'), initial: editing.item.note, saveLabel: t('note.save'), onSave: note => { rename(editing.item, note); setEditing(null) }, onClose: () => setEditing(null) }) : null
          const confirmPopover = confirm ? h(Confirm, { rect: confirm.rect, text: t('action.removeConfirm'), confirmLabel: t('note.delete'), cancelLabel: t('note.cancel'), onConfirm: () => { remove(confirm.item.id); setConfirm(null) }, onClose: () => setConfirm(null) }) : null
          return h('div', { className: 'cbm-page' },
            h('h1', { className: 'cbm-page-title' }, t('panel.title')),
            h('p', { className: 'cbm-page-sub' }, groups.length === 0 ? t('panel.empty') : ''),
            groups.map(group),
            editPopover,
            confirmPopover)
        }
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID, locale: NS, inject: () => ({ hooks: { bookmarks: bookmarks } }) },
          ({ useBookmarks, useSessions, t }) => h(PanelPage, { useBookmarks, useSessions, t })))
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 40, label: () => t('panel.title'), locale: NS }, PanelIcon))
        function PanelIcon({ size }) { return h('span', { className: 'cbm-panel-icon' }, h(IconPanel, { size })) }
      },
    }
  },
})