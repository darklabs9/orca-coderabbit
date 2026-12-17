import type { OrcaWorkerApi } from 'orca/worker'
import type { Control, LimitNotice, TimerState, Timer } from '../protocol.ts'
import { api, host, listPage, pathOf, type Raw } from './gitlab.ts'

function command(n: Raw): 'pause' | 'resume' | undefined {
  if (n.system || n.position || n.type === 'DiscussionNote' || n.internal) return
  const m = /^@coderabbitai (pause|ignore|resume)$/i.exec(n.body?.trim())
  if (m) return m[1]!.toLowerCase() === 'resume' ? 'resume' : 'pause'
}

export function isBlocked(body: string) {
  return /## Review limit reached|<!-- This is an auto-generated comment: rate limited by coderabbit\.ai -->/i.test(
    body
  )
}

export function signals(notes: Raw[]) {
  let limit: LimitNotice | undefined
  let latest: Raw | undefined
  for (const n of notes) {
    if (command(n) && (!latest || n.id > latest.id)) latest = n
    if (n.author?.username !== 'coderabbitai' || n.system || n.position || n.resolvable) continue
    const at = Date.parse(n.updated_at || n.created_at)
    if (!Number.isFinite(at) || (limit && at <= limit.at)) continue
    const blocked = isBlocked(n.body)
    const left = /(\d+) included reviews? remains? after this review/i.exec(n.body)
    if (!blocked && !left) continue
    const delay = blocked && /wait (\d+) (minute|second|hour)s? for your next included review/i.exec(n.body)
    const ms = delay
      ? Number(delay[1]) *
        (delay[2]?.toLowerCase() === 'hour' ? 3600000 : delay[2]?.toLowerCase() === 'minute' ? 60000 : 1000)
      : 0
    const rate = /allowance at (\d+) reviews? per hour/i.exec(n.body)
    limit = {
      at,
      remaining: blocked ? 0 : Number(left?.[1]),
      ...(rate ? { rate: Number(rate[1]) } : {}),
      ...(ms > 0 && ms <= 86400000 ? { retryAt: at + ms } : {})
    }
  }
  const lastCommand = latest && command(latest)
  return { ...(limit ? { limit } : {}), ...(lastCommand ? { lastCommand } : {}) }
}

export function canResume(timer: Timer, notes: Raw[], now: number) {
  const latest = notes.filter(command).sort((a, b) => b.id - a.id)[0]
  const retry = signals(notes).limit?.retryAt
  return (
    now >= timer.until &&
    now - timer.until < 600000 &&
    latest?.id === timer.note &&
    latest?.author?.id === timer.user &&
    command(latest) === 'pause' &&
    !(retry && retry > now)
  )
}

export function checkTarget(m: Raw, user: Raw, input: Pick<Control, 'url' | 'iid'>) {
  if (!user.id || m.author?.id !== user.id || m.state !== 'opened' || m.web_url !== input.url || m.iid !== input.iid)
    throw Error('Choose your own open merge request. Refresh to check its current state.')
}
async function verify(input: Control | Timer) {
  const path = pathOf(input.repo, input.iid)
  if (new URL(input.url).host !== (await host())) throw Error('GitLab host changed.')
  const user = await api('user')
  checkTarget(await api(path), user, input)
  const { rows } = await listPage(path + '/notes?order_by=created_at&sort=desc')
  return { path: path + '/notes', rows, user: user.id as number }
}
async function send(path: string, action: 'pause' | 'resume', user: number) {
  const body = '@coderabbitai ' + action
  const n = await api(path, 'POST', { body })
  if (!Number.isSafeInteger(n.id) || n.body !== body || n.author?.id !== user)
    throw Error('Check GitLab before trying again. The command could not be verified.')
  return n.id as number
}

export function registerPause(orca: OrcaWorkerApi) {
  const key = 'review-pause-v1'
  async function read(): Promise<TimerState> {
    const { value } = await orca.host.call('storage.get', { key })
    return typeof value === 'string' ? JSON.parse(value) : {}
  }
  async function save(state: TimerState) {
    await orca.host.call('storage.set', { key, value: JSON.stringify(state) })
    return state
  }
  let busy = false
  async function locked(fn: () => Promise<TimerState>) {
    if (busy) throw Error('A review command is pending. Please wait.')
    busy = true
    try {
      return await fn()
    } finally {
      busy = false
    }
  }
  orca.panels.handle('cr.control', (input) =>
    locked(async () => {
      const { action, until, url, repo, iid } = input
      const { timer } = await read()
      if (action === 'cancel') {
        if (!timer || timer.url !== url || timer.until !== until) throw Error('Timer changed. Refresh and check again.')
        return save({ message: 'Timer cancelled. Automatic reviews stay paused until you resume.' })
      }
      if (action !== 'pause' && action !== 'resume') throw Error('Invalid review command.')
      if (
        until !== undefined &&
        (action !== 'pause' ||
          timer ||
          !Number.isSafeInteger(until) ||
          until <= Date.now() ||
          until > Date.now() + 7 * 86400000)
      )
        throw Error('Choose a future time within seven days. Only one timed pause can run at once.')
      const { path, rows, user } = await verify(input)
      if (signals(rows).lastCommand === action)
        throw Error('That command was already posted. Refresh to see the latest request.')
      if (timer?.url === url) await save({ message: 'Timer cleared. Check the latest command in GitLab.' })
      const note = await send(path, action, user)
      const state: TimerState = {
        ...(timer && timer.url !== url ? { timer } : {}),
        message: 'Posted @coderabbitai ' + action + ' on ' + repo + ' !' + iid + '. Check GitLab for acknowledgment.'
      }
      if (until) state.timer = { note, user, url, iid, repo, until }
      try {
        return await save(state)
      } catch {
        throw Error('Command posted, but the timer was not saved. Check GitLab and resume manually.')
      }
    })
  )
  // A visible panel checks for due work. Claim the job before posting so an
  // ambiguous network error or a second panel cannot produce a second resume.
  orca.panels.handle('cr.timer', () =>
    locked(async () => {
      const state = await read()
      const t = state.timer
      if (!t || Date.now() < t.until) return state
      const fallback = {
        message:
          'Timed resume could not be confirmed for ' +
          t.repo +
          ' !' +
          t.iid +
          '. Check GitLab before resuming manually.'
      }
      await save(fallback)
      try {
        const { path, rows, user } = await verify(t)
        if (user !== t.user || !canResume(t, rows, Date.now())) return fallback
        await send(path, 'resume', user)
        return await save({
          message: 'Posted @coderabbitai resume on ' + t.repo + ' !' + t.iid + '. Check GitLab for acknowledgment.'
        })
      } catch {
        return fallback
      }
    })
  )
}
