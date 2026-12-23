/**
 * Host half of Conversation bookmarks: returns the full text of one bookmarked
 * message straight from the session log, without paging any Chat window.
 * Browser half lives in client.js; both talk over the authenticated RPC channel.
 */
import z from '@deepseek-ai/schemastery'

export const inject = ['sessionQuery']

/**
 * Bookmarks live in the Host user-settings document under this entry's id
 * ('conversation-bookmarks'), so they survive restarts and follow the profile.
 * The field is volatile: edits arrive in the browser without remounting the plugin.
 */
export const Config = z.object({
  items: z.array(z.object({
    id: z.string().required(),
    sessionId: z.string().required(),
    sessionTitle: z.string().default(''),
    userMessageId: z.string().required(),
    userSeq: z.number().required(),
    assistantMessageId: z.string().required(),
    assistantSeq: z.number().required(),
    turn: z.number().default(0),
    promptExcerpt: z.string().default(''),
    answerExcerpt: z.string().default(''),
    note: z.string().default(''),
    createdAt: z.number().required(),
  })).default([]).volatile(),
})

/** RPC channel and method shared with client.js. */
const CHANNEL = '/conversation-bookmarks'
const READ = 'read'

/** Text of a message event's content blocks; reasoning is left out on purpose. */
function contentText(content) {
  if (!Array.isArray(content)) return ''
  return content
    .filter(block => block && block.type === 'text' && typeof block.text === 'string')
    .map(block => block.text)
    .join('\n')
    .trim()
}

/** Shape of a 'user/message' or 'assistant/message' event, reduced to what the card renders. */
function describeEvent(event) {
  if (event.type === 'user/message') {
    return { role: 'user', id: event.data.id, text: contentText(event.data.content), time: event.time }
  }
  if (event.type === 'assistant/message') {
    return { role: 'assistant', id: event.data.message.id, text: contentText(event.data.message.content), time: event.time, turn: event.data.turn }
  }
  return null
}

export function apply(ctx) {
  ctx.inject(['settings'], (child) => { child.effect(() => child.settings.configure({ auto: false }, ctx.fiber)) })
  ctx.inject(['connection'], (scope) => {
    scope.connection.rpc.handle(CHANNEL, async (method, payload, signal, peer) => {
      if (peer.principal.kind !== 'owner' || method !== READ) {
        return { ok: false, error: { code: 'bookmarks/forbidden', message: 'Bookmark reads require owner access.', details: {} } }
      }
      const sessionId = payload?.sessionId
      const seq = payload?.seq
      if (typeof sessionId !== 'string' || !Number.isSafeInteger(seq) || seq < 0) {
        return { ok: false, error: { code: 'bookmarks/invalid-request', message: 'sessionId and seq are required.', details: {} } }
      }
      try {
        signal.throwIfAborted()
        const window = await ctx.sessionQuery.readEvent({ sessionId, seq, before: 0, after: 0 }, signal)
        const message = describeEvent(window.target)
        if (message === null) {
          return { ok: false, error: { code: 'bookmarks/not-a-message', message: `Event ${seq} is a ${window.target.type}, not a message.`, details: {} } }
        }
        return { ok: true, value: message }
      } catch (error) {
        if (signal.aborted) throw error
        return {
          ok: false,
          error: {
            code: 'bookmarks/read-failed',
            message: error instanceof Error ? error.message : 'Bookmark read failed',
            details: { code: typeof error?.code === 'string' ? error.code : undefined },
          },
        }
      }
    })
  })
}