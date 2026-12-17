import { html, useEffect, useRef, useState } from '../vendor/preact.mjs'
import type { Control, MR, TimerState } from '../protocol'
import type { Index } from './dashboard'
import { outside } from './dashboard'

type Props = {
  mrs: MR[]
  index: Index
  mr: MR | null
  page: string
  onChange: (url: string, action: 'pause' | 'resume') => void
}
const time = (n: number) =>
  new Date(n).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
export function Pause({ mrs, index, mr, page, onChange }: Props) {
  const [state, set] = useState<TimerState>({})
  const [selection, choose] = useState('')
  const [schedule, select] = useState('manual')
  const [now, clock] = useState(Date.now())
  const [error, warn] = useState('')
  const [manualResume, override] = useState(false)
  const [busy, wait] = useState(false)
  const [dismissed, dismiss] = useState('')
  const [posted, remember] = useState<Record<string, 'pause' | 'resume'>>({})
  const lock = useRef(false)
  const { timer, message } = state
  useEffect(() => {
    let live = true
    async function tick() {
      clock(Date.now())
      if (lock.current) return
      try {
        const next = await orca.plugin.request('cr.timer', {}, { timeoutMs: 60000 })
        if (live && !lock.current && next) {
          set((old) => {
            if (old.timer && !next.timer && next.message?.startsWith('Posted @coderabbitai resume')) {
              remember((p) => ({ ...p, [old.timer!.url]: 'resume' }))
              onChange(old.timer.url, 'resume')
            }
            return next
          })
        }
      } catch (e) {
        if (live && !lock.current) warn(String(e))
      }
    }
    void tick()
    const interval = window.setInterval(tick, 15000)
    return () => {
      live = false
      window.clearInterval(interval)
    }
  }, [])
  useEffect(() => {
    choose('')
    select('manual')
    warn('')
  }, [page, mrs, mr])
  useEffect(() => {
    remember({})
  }, [mrs, mr])
  const own = mrs.filter((m) => m.mine)
  const last = (m: MR) => posted[m.url] ?? index[m.url]?.lastCommand
  const paused = own.filter((m) => last(m) === 'pause')
  const latest = own
    .map((m) => ({ m, l: index[m.url]?.limit }))
    .filter((x) => x.l)
    .sort((a, b) => b.l!.at - a.l!.at)[0]
  const limit = latest?.l
  const retry = limit?.retryAt
  const suggested = retry && retry > now ? retry + 60000 : 0
  const low =
    limit && limit.at <= now && (suggested > 0 || (now - limit.at < 3600000 && limit.remaining <= 1 && !retry))
  useEffect(() => {
    if (Number(schedule) > 0 && Number(schedule) !== suggested) select('manual')
  }, [schedule, suggested])
  const targets = mr ? own.filter((m) => m.url === mr.url) : own
  const target = targets.find((m) => m.url === selection)
  const selected = !!target
  const action = target && (last(target) === 'pause' || (manualResume && !last(target))) ? 'resume' : 'pause'
  const first = mr ?? own.find((m) => timer?.url === m.url) ?? (low ? latest?.m : paused[0]) ?? targets[0]
  const label = timer
    ? 'Resume scheduled'
    : low
      ? 'Low review capacity'
      : paused.length && !mr
        ? paused.length + ' pause request' + (paused.length === 1 ? '' : 's')
        : 'Automatic reviews'
  const hint = timer
    ? timer.repo + ' !' + timer.iid + ' · ' + time(timer.until)
    : low && limit
      ? suggested
        ? 'Next review expected around ' +
          new Date(retry!).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
        : limit.remaining + ' left · reported ' + time(limit.at)
      : mr
        ? mr.repo + ' !' + mr.iid
        : 'Choose a merge request'
  const open = (m: MR) => {
    override(false)
    choose(m.url)
    select('manual')
    warn('')
  }
  async function submit(input: Control) {
    if (lock.current) return
    lock.current = true
    wait(true)
    warn('')
    try {
      const result = await orca.plugin.request('cr.control', input, { timeoutMs: 60000 })
      set(result)
      dismiss('')
      choose('')
      const a = input.action
      if (a !== 'cancel') {
        remember((old) => ({ ...old, [input.url]: a }))
        onChange(input.url, a)
      }
    } catch (e) {
      warn(String(e))
    } finally {
      wait(false)
      lock.current = false
    }
  }
  if (
    page === 'Commands' ||
    page === 'Review' ||
    (page === 'Detail' && !mr?.mine) ||
    (!targets.length && !timer && !message)
  )
    return null
  return html`<section class=${'pause' + (low || timer ? ' hot' : '')} aria-label="Review controls">
    <div class="row">
      <span class="stamp"
        ><svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          <rect x="2" y="1" width="3.5" height="12" rx="1" />
          <rect x="8.5" y="1" width="3.5" height="12" rx="1" /></svg
      ></span>
      <div class="grow">
        <strong>${label}</strong>
        <div class="muted">${hint}</div>
      </div>
      ${first && !selected ? html`<button class=${low ? 'primary' : 'outline'} onClick=${() => open(first)}>${last(first) === 'pause' ? 'Resume reviews' : 'Pause reviews'}</button>` : null}
    </div>
    ${timer ? html`<div class="row"><span class="muted grow">Keep this panel open for timed resume.</span><button class="link" disabled=${busy} onClick=${() => submit({ ...timer, action: 'cancel' })}>Cancel timer</button></div>` : null}
    ${
      target
        ? html` <label
              >Merge request
              <select
                disabled=${busy || !!mr}
                value=${target.url}
                onChange=${(e: Event) => {
                  override(false)
                  choose((e.target as HTMLSelectElement).value)
                  select('manual')
                  warn('')
                }}
              >
                ${targets.map((m) => html`<option value=${m.url}>${last(m) === 'pause' ? 'Ⅱ ' : ''}${m.repo} !${m.iid} · ${m.title}</option>`)}
              </select></label
            >
            <b>${target.title}</b>
            ${
              !last(target)
                ? html`<button
                    class="link"
                    disabled=${busy}
                    onClick=${() => {
                      override(!manualResume)
                      select('manual')
                    }}
                  >
                    ${manualResume ? 'Pause instead' : 'Already paused? Resume instead'}
                  </button>`
                : null
            }
            ${
              action === 'pause' && !timer
                ? html`<label
                    >Resume reviews
                    <select
                      disabled=${busy}
                      value=${schedule}
                      onChange=${(e: Event) => select((e.target as HTMLSelectElement).value)}
                    >
                      <option value="manual">When I resume manually</option>
                      ${suggested ? html`<option value=${String(suggested)}>After CodeRabbit’s estimate · ${time(suggested)}</option>` : null}
                      <option value="hour">In 1 hour</option>
                      <option value="day">In 24 hours</option>
                      <option value="week">In 7 days</option>
                    </select></label
                  >`
                : null
            }
            <div>Posts one GitLab comment on <b>${target.repo} !${target.iid}</b> only.</div>
            <code>@coderabbitai ${action}</code>
            ${action === 'pause' ? html`<div class="muted">Stops automatic reviews on new pushes. Other MRs and CLI reviews are unchanged.</div>` : null}
            ${action === 'pause' && schedule !== 'manual' && !timer ? html`<div class="muted">Also posts @coderabbitai resume at the selected time. Keep the panel open. If the timer is over 10 minutes late, resume manually. Capacity isn’t guaranteed.</div>` : null}
            ${action === 'resume' || schedule !== 'manual' ? html`<div style="color:var(--warning)">Resuming may use a review for commits pushed during the pause.</div>` : null}
            <div class="row wrap">
              <button disabled=${busy} onClick=${() => choose('')}>Cancel</button>
              <button class="link grow" onClick=${() => outside(target.url)}>View MR ↗</button>
              <button
                class="primary"
                disabled=${busy || (schedule !== 'manual' && !!timer) || (Number(schedule) > 0 && Number(schedule) !== suggested)}
                onClick=${() => {
                  const until =
                    schedule === 'manual' || action === 'resume'
                      ? undefined
                      : schedule === 'hour'
                        ? Date.now() + 3600000
                        : schedule === 'day'
                          ? Date.now() + 86400000
                          : schedule === 'week'
                            ? Date.now() + 7 * 86400000
                            : Number(schedule)
                  void submit({
                    repo: target.repo,
                    iid: target.iid,
                    url: target.url,
                    action,
                    ...(until ? { until } : {})
                  })
                }}
              >
                ${busy ? 'Posting…' : action === 'resume' ? 'Confirm resume' : schedule === 'manual' ? 'Confirm pause' : 'Pause and schedule'}
              </button>
            </div>`
        : null
    }
    ${error ? html`<div role="alert" class="error">${error}</div>` : null}
    ${message && dismissed !== message ? html`<div class="row"><span class="muted grow" role="status">${message}</span><button aria-label="Dismiss" onClick=${() => dismiss(message)}>×</button></div>` : null}
  </section>`
}
