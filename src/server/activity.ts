import type { OrcaWorkerApi } from 'orca/worker'
import { createHash } from 'node:crypto'
import type { Report, ReviewUsage } from '../protocol.ts'
import { api, host, listPage, pathOf, type Raw } from './gitlab.ts'
import { isBlocked, signals } from './pause.ts'

type Notice = Pick<Report, 'at' | 'rate' | 'remaining' | 'limited' | 'note' | 'retryAt'>
type Entry = { updated: string; checked: number; partial: boolean; notices: Notice[] }
type Cache = Record<string, Entry>
const day = 86400000

export function notices(rows: Raw[]) {
  const byId = new Map<number, Notice>()
  for (const n of rows) {
    if (!Number.isSafeInteger(n.id) || n.id <= 0 || typeof n.body !== 'string') continue
    const limit = signals([n]).limit
    if (limit && (byId.get(n.id)?.at ?? 0) < limit.at)
      byId.set(n.id, { ...limit, note: n.id, limited: isBlocked(n.body) })
  }
  return [...byId.values()]
}

export function target(m: Raw, server: string, user: number) {
  const url = new URL(m.web_url)
  const suffix = '/-/merge_requests/' + m.iid
  if (
    url.origin !== 'https://' + server ||
    url.username ||
    url.password ||
    !url.pathname.endsWith(suffix) ||
    m.author?.id !== user
  )
    throw Error('Unexpected GitLab merge request')
  const repo = url.pathname.slice(1, -suffix.length)
  return {
    repo,
    iid: m.iid as number,
    url: url.origin + url.pathname,
    title: String(m.title ?? '').slice(0, 160),
    path: pathOf(repo, m.iid)
  }
}

export function registerActivity(orca: OrcaWorkerApi) {
  let pending: Promise<ReviewUsage> | undefined
  let memory: { key: string; cache: Cache } | undefined
  async function scan(force: boolean): Promise<ReviewUsage> {
    const server = await host()
    const user = (await api('user')).id
    if (!Number.isSafeInteger(user) || user < 1) throw Error('Check your GitLab login.')
    const key =
      'mr-activity-' +
      createHash('sha256')
        .update(server + '/' + user)
        .digest('hex')
        .slice(0, 24)
    const start = Date.now()
    const since = start - 30 * day
    const query =
      'merge_requests?scope=all&state=all&order_by=updated_at&sort=desc&author_id=' +
      user +
      '&updated_after=' +
      encodeURIComponent(new Date(since).toISOString())
    const first = await listPage(query)
    const second = first.more ? await listPage(query, 100, 2) : null
    const rows = [...new Map(first.rows.concat(second?.rows ?? []).map((m) => [m.web_url, m])).values()]
    let cache: Cache = {}
    if (memory?.key === key) cache = memory.cache
    else {
      try {
        const { value } = await orca.host.call('storage.get', { key })
        if (typeof value === 'string') cache = JSON.parse(value) ?? {}
      } catch {
        /* Cache is optional. */
      }
    }
    const next: Cache = {}
    const events: Report[] = []
    let partial = !!second?.more,
      failed = 0,
      cursor = 0
    async function read() {
      while (cursor < rows.length) {
        const i = cursor++,
          m = rows[i]!
        try {
          const { path, ...mr } = target(m, server, user)
          let entry = cache[path]
          if (
            !entry ||
            entry.updated !== m.updated_at ||
            start - entry.checked >= day ||
            (i < 10 && (force || start - entry.checked >= 290000))
          ) {
            const page = await listPage(path + '/notes?order_by=updated_at&sort=desc')
            entry = { updated: m.updated_at, checked: start, partial: page.more, notices: notices(page.rows) }
          }
          next[path] = entry
          partial ||= entry.partial
          for (const notice of entry.notices)
            if (notice.at >= since && notice.at <= Date.now()) events.push({ ...mr, ...notice })
        } catch {
          failed++
        }
      }
    }
    await Promise.all(Array.from({ length: 4 }, read))
    if (rows.length && failed === rows.length)
      throw Error('GitLab notes unavailable. Check your glab session and retry.')
    memory = { key, cache: next }
    const value = JSON.stringify(next)
    if (Buffer.byteLength(value) < 380000) await orca.host.call('storage.set', { key, value }).catch(() => {})
    events.sort((a, b) => b.at - a.at || b.note - a.note)
    return {
      events: events.slice(0, 600),
      checked: Date.now(),
      scanned: rows.length - failed,
      failed,
      partial: partial || events.length > 600
    }
  }
  orca.panels.handle(
    'cr.activity',
    ({ force }) =>
      (pending ??= scan(force).finally(() => {
        pending = undefined
      }))
  )
}
