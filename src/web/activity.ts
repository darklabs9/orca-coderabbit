import { html, useState } from '../vendor/preact.mjs'
import type { Report, ReviewUsage } from '../protocol'
import { outside } from './dashboard'

const date = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const stamp = (ms: number) =>
  date(ms) + ' · ' + new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const link = (r: Report) => outside(r.url + '#note_' + r.note)
const number = (r: Report) => r.repo + ' !' + r.iid
const dayKey = (ms: number) => new Date(ms).toDateString()
export function changes(events: Report[]) {
  let previous: number | undefined
  return events
    .slice()
    .reverse()
    .flatMap((r) => {
      if (r.rate == null || r.rate === previous) return []
      const from = previous
      previous = r.rate
      return [{ r, from }]
    })
    .reverse()
}
export function timeline(events: Report[], now: number) {
  const days = Array.from({ length: 31 }, (_, i) => {
    const d = new Date(now)
    d.setDate(d.getDate() + i - 30)
    return { label: date(+d), key: dayKey(+d), ok: 0, limited: 0 }
  })
  const byDay = new Map(days.map((d) => [d.key, d]))
  for (const r of events) {
    const d = byDay.get(dayKey(r.at))
    if (d) d[r.limited ? 'limited' : 'ok']++
  }
  return days
}
export function ActivityReport({ reports }: { reports: ReviewUsage }) {
  const [selected, pick] = useState('')
  const [outcome, filter] = useState('')
  const [query, search] = useState('')
  const [expanded, expand] = useState(false)
  const [org, choose] = useState('')
  const all = reports.events
  const orgs = [...new Set(all.map((r) => r.repo.split('/')[0]!))]
  const scope = orgs.includes(org) ? org : orgs[0]
  const rows = all.filter((r) => r.repo.split('/')[0] === scope)
  const latest = rows[0]
  const days = timeline(rows, reports.checked)
  const max = Math.max(1, ...days.map((d) => d.ok + d.limited))
  const day = days.find((d) => d.key === selected)
  const history = changes(rows)
  const groups = new Map<string, Report[]>()
  for (const r of rows) {
    if (day && dayKey(r.at) !== day.key) continue
    if (outcome && r.limited !== (outcome === 'Rate limited')) continue
    if (!(number(r) + ' ' + r.title).toLowerCase().includes(query.trim().toLowerCase())) continue
    if (!groups.has(r.url)) groups.set(r.url, [])
    groups.get(r.url)!.push(r)
  }
  function clear() {
    pick('')
    filter('')
    search('')
  }
  const label = (d: (typeof days)[number]) => d.label + ' · ' + d.ok + ' within limit · ' + d.limited + ' rate limited'
  return html`<section class="tile meter">
      <div class="row wrap">
        <strong class="grow">MR refill rate</strong> ${
          orgs.length > 1
            ? html`<select
                aria-label="GitLab group"
                value=${scope}
                onChange=${(e: Event) => {
                  clear()
                  choose((e.target as HTMLSelectElement).value)
                }}
              >
                ${orgs.map((o) => html`<option value=${o}>${o}</option>`)}
              </select>`
            : scope
        }
      </div>
      ${
        latest
          ? html`<div class="row wrap">
                <b class="grow rate">${latest.rate == null ? 'Rate unreported' : latest.rate + ' reviews/hour'}</b>
                <span>${latest.limited ? 'Rate limited' : latest.remaining + ' left at review time'}</span>
              </div>
              <div class="muted">
                ${'Reported ' + stamp(latest.at) + (latest.retryAt ? ' · Retry after ' + stamp(latest.retryAt) : '')}
              </div>
              <button class="link source" onClick=${() => link(latest)}>${number(latest)} ↗</button>`
          : 'No recent CodeRabbit availability notices.'
      }
      <div class="muted period">
        Checked ${stamp(reports.checked)} · ${reports.scanned} authored MRs across all groups
      </div>
      ${reports.partial || reports.failed ? html`<div class="muted">Partial coverage${reports.failed ? ' · ' + reports.failed + ' MRs unavailable' : ''} · Up to 200 MRs, 100 notes each and 600 notices.</div>` : null}
    </section>
    <section class="tile">
      <div class="row">
        <strong class="grow">Daily activity</strong><span class="muted">${rows.length} notices</span>
      </div>
      <div class="muted">Last 30 days · Select a day to filter the log</div>
      <div class="daily">
        ${days.map(
          (d) =>
            html`<button
              title=${label(d)}
              aria-label=${label(d)}
              aria-pressed=${day === d}
              onClick=${() => {
                pick(day === d ? '' : d.key)
                expand(true)
                search('')
              }}
            >
              ${d.limited ? html`<span style=${{ height: (d.limited * 100) / max + '%', background: '#e34566' }} />` : null}
              ${d.ok ? html`<span style=${{ height: (d.ok * 100) / max + '%', background: '#4081f2' }} />` : null}
            </button>`
        )}
      </div>
      <div class="row muted"><span class="grow">${days[0]?.label}</span>${days.at(-1)?.label}</div>
      <div class="row wrap">
        ${['Within limit', 'Rate limited'].map(
          (s, i) =>
            html`<button
              class="legend"
              aria-pressed=${outcome === s}
              onClick=${() => {
                filter(outcome === s ? '' : s)
                expand(true)
              }}
            >
              <i style=${{ background: i ? '#e34566' : '#4081f2' }}></i
              >${s + ' · ' + rows.filter((r) => r.limited === !!i).length}
            </button>`
        )}
      </div>
      ${day || outcome ? html`<div class="row"><span class="grow">${day ? label(day) : outcome}</span><button class="link" onClick=${clear}>Clear filters</button></div>` : null}
      <div class="muted">GitLab notices can change or disappear. Counts may differ from billing.</div>
    </section>
    <details class="log">
      <summary>Refill rate history · ${history.length}</summary>
      <div>
        Rates reported across your MRs can reflect different contributors. Select a reading to open its GitLab note.
      </div>
      ${history.map(
        ({ r, from }) =>
          html`<button class="event" onClick=${() => link(r)}>
            <span class="row"
              ><b class="grow">${from == null ? 'First report · ' : from + ' → '}${r.rate}/hour</b>${stamp(r.at)}</span
            >
            <span>${number(r)} ↗</span>
          </button>`
      )}
    </details>
    <details class="log" open=${expanded} onToggle=${(e: Event) => expand((e.target as HTMLDetailsElement).open)}>
      <summary>
        Review log · ${groups.size}
        ${groups.size === 1 ? 'MR' : 'MRs'}${day ? ' · ' + day.label : ''}${outcome ? ' · ' + outcome : ''}
      </summary>
      <input
        class="search"
        aria-label="Search review log"
        placeholder="Search repository, !number or title"
        value=${query}
        onInput=${(e: Event) => search((e.target as HTMLInputElement).value)}
      />
      ${
        groups.size
          ? [...groups].map(
              ([url, list]) =>
                html`<details key=${url} class="log">
                  <summary>
                    <span class="grow">${number(list[0]!)}<span class="desc">${list[0]!.title}</span></span
                    >${list.length + ' ' + (list.length === 1 ? 'notice' : 'notices') + (list.some((r) => r.limited) ? ' · ' + list.filter((r) => r.limited).length + ' limited' : '')}
                  </summary>
                  ${list.map(
                    (r) =>
                      html`<button class="event" onClick=${() => link(r)}>
                        <span class="row"
                          ><b class="grow">${r.limited ? 'Rate limited' : 'Within limit'} ↗</b>${stamp(r.at)}</span
                        >
                        <span
                          >${r.rate == null ? '' : r.rate + '/hour · '}${r.remaining + ' remaining'}${r.retryAt ? ' · Retry after ' + stamp(r.retryAt) : ''}</span
                        >
                      </button>`
                  )}
                </details>`
            )
          : html`<button class="link" onClick=${clear}>No matching notices · Clear filters</button>`
      }
    </details>`
}
