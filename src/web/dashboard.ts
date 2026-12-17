import { html, useState, useEffect } from '../vendor/preact.mjs'
import type { MR, Review, Stats, Usage, Diff, Finding } from '../protocol'
import { Icon } from './icon'
export const outside = (url: string) => {
  if (/^https:\/\//i.test(url)) void orca.shell?.openExternal(url)
}
const elapsed = (s?: string) => {
  if (!s) return ''
  const m = Math.max(0, Math.floor((Date.now() - Date.parse(s)) / 60000))
  return m < 1 ? 'now' : m < 60 ? m + 'm ago' : m < 1440 ? Math.floor(m / 60) + 'h ago' : Math.floor(m / 1440) + 'd ago'
}
const initials = (s: string) =>
  s
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
export type Index = Record<string, Stats | null>
type Props = { mrs: MR[]; index: Index }
const plain = (s: string) =>
  s
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\*\*|`/g, '')
    .trim()
const priority = (s: Stats) => (s.counts.critical ? 1 : s.counts.major || s.checks.length ? 2 : s.open ? 3 : 0)
export function Triage({ mrs, index, select, busy }: Props & { select: (m: MR, tab?: string) => void; busy: boolean }) {
  const [q, search] = useState(''),
    [repo, choose] = useState(''),
    [view, filter] = useState('All PRs')
  const list = mrs.filter(
    (m) =>
      (!repo || m.repo === repo) &&
      [m.repo, m.title, m.branch, '!' + m.iid, m.author].join(' ').toLowerCase().includes(q.toLowerCase())
  )
  const views: Record<string, MR[]> = {
    'Requires my action': list.filter((m) => priorityOf(m) > 0),
    'All PRs': list,
    'Security findings': list.filter((m) => index[m.url]?.security)
  }
  function priorityOf(m: MR) {
    const s = index[m.url]
    return s ? priority(s) : 0
  }
  const rows = views[view]!.slice().sort((a, b) => (priorityOf(a) || 4) - (priorityOf(b) || 4))
  return html`<div class="dash">
    <div class="row filters">
      <label class="row search"
        ><svg width="15" height="15" viewBox="0 0 20 20" stroke="currentColor" fill="none" stroke-width="1.8">
          <circle cx="8" cy="8" r="6" />
          <path d="m13 13 5 5" /></svg
        ><input
          placeholder="Search pull requests"
          aria-label="Search pull requests"
          value=${q}
          onInput=${(e: Event) => search((e.target as HTMLInputElement).value)}
      /></label>
      <select
        aria-label="Repositories"
        value=${repo}
        onChange=${(e: Event) => choose((e.target as HTMLSelectElement).value)}
      >
        <option value="">All repositories</option>
        ${[...new Set(mrs.map((m) => m.repo))].map((r) => html`<option value=${r}>${r}</option>`)}
      </select>
    </div>
    <div class="board">
      <div class="views">
        ${Object.entries(views).map(([v, items]) => html`<button class=${v === view ? 'selected' : ''} onClick=${() => filter(v)}>${v}<span>${items.length}</span></button>`)}
      </div>
      <section class="lane">
        <div class="lanehead row">
          <div class="grow">
            <strong>${rows.some((m) => m.mine === false) ? 'Your merge requests' : 'Authored by me'}</strong>
            <div>Your pull requests, ready for the next step.</div>
          </div>
          <span class="branch"><${Icon} name="gitPullRequest" size=${13} /> ${rows.length}</span>
        </div>
        ${rows.map((m) => {
          const s = index[m.url],
            p = priorityOf(m)
          const avatar = initials(m.name || m.author || '?')
          return html`<article key=${m.url} class=${'ticket p' + p}>
            <div class="row">
              <span class="priority" title="Local priority from open CodeRabbit severity and failed checks"
                >${p ? 'P' + p : s === null ? 'Unavailable' : !s ? 'Checking' : s.truncated ? 'Partial' : s.resolved ? 'Resolved' : 'Open'}</span
              ><span class="grow"></span><span class="face small" title=${m.name}>${avatar}</span
              ><button title="Open on GitLab" aria-label="Open on GitLab" onClick=${() => outside(m.url)}>
                <${Icon} name="externalLink" size=${13} />
              </button>
            </div>
            <button class="story" disabled=${busy} onClick=${() => select(m)}>
              <strong title=${m.title}>${m.title}</strong>
              <span class="desc">${plain(m.description || m.branch)}</span>
              <span class="row data"
                ><svg width="13" height="13" viewBox="0 0 16 16" fill="currentColor">
                  <path d="M.3 7 2.4 1l2.3 5h6.6l2.3-5 2.1 6q.4 2-1 3L8 15l-6.7-5q-1.4-1-1-3" /></svg
                >${m.repo.split('/').pop()} !${m.iid} · @${m.author} ·
                ${elapsed(m.updated)}${m.draft ? ' · Draft' : ''}${s?.risk ? ' · ' + s.risk + ' risk' : ''}</span
              >
            </button>
            <button class="foot" disabled=${busy} onClick=${() => select(m, s?.open ? 'Threads' : 'Overview')}>
              <span class="face">${avatar}</span
              >${s?.open ? 'Fix comments' : s?.checks.length ? 'Review checks' : 'View review'}<span class="grow"></span
              >${s?.open ? html`<${Icon} name="messageSquare" size=${13} /> ${s.open}${s.truncated ? '+' : ''}` : null}
            </button>
          </article>`
        })}
        ${!rows.length && !busy ? html`<p>No matching pull requests.</p>` : null}
      </section>
    </div>
  </div>`
}
const stamp = (v: string | number) =>
  new Date(v).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short'
  })
export function Meter({
  usage,
  refresh,
  picker,
  compact = false
}: {
  usage: Usage | null | undefined
  refresh: () => void
  picker?: unknown
  compact?: boolean
}) {
  const i = usage?.includedReviews,
    b = usage?.billingPeriod,
    ok = i?.state === 'available' && !!i.limit && i.remaining != null
  const minutes = (i?.rollingWindowMs ?? 0) / 60000
  return html`<div class=${compact ? 'meter compact' : 'meter tile'}>
    <div class="row">
      <strong class="grow">CLI review rate</strong
      >${usage ? html`<span class="muted">${usage.organization}</span>` : null}<button
        aria-label="Refresh usage"
        disabled=${usage === undefined}
        onClick=${refresh}
      >
        <${Icon} name="refreshCw" size=${13} />
      </button>
    </div>
    ${picker}
    ${
      ok
        ? html`<div class="row wrap">
              <b class="grow">${i.limit} reviews${minutes === 60 ? '/hour' : minutes ? ' / ' + minutes + ' min' : ''}</b
              ><span>${i.remaining} of ${i.limit} available</span>
            </div>
            <div class="bar"><div style=${{ width: (100 * i.remaining!) / i.limit! + '%' }}></div></div>
            <div class="muted">
              ${i.repository}${minutes === 60 ? ' · Rolling hour' : ''}${i.fullCapacityInMs ? ' · Full by ' + stamp(usage!.fetched + i.fullCapacityInMs) : ''}
            </div>`
        : html`<div class="muted">
            ${usage === undefined ? 'Checking CodeRabbit…' : !usage ? 'Usage unavailable. Check CLI login and version.' : picker ? 'Select a local repository with CLI allowance data.' : 'Open a supported local repository for CLI availability.'}
          </div>`
    }
    ${
      !compact && usage
        ? html`<div class="period">
              ${
                b?.state === 'available'
                  ? html`<strong>Billing period ${b.user ? '· @' + b.user : ''}</strong>
                      <div class="row">
                        <span>${b.reviewsCount ?? '—'} reviews</span
                        ><span
                          >${b.spendCents != null ? '· $' + (b.spendCents / 100).toFixed(2) + ' usage charges' : ''}</span
                        >
                      </div>
                      ${b.resetsAt ? 'Resets ' + stamp(b.resetsAt) : ''}`
                  : 'Billing period unavailable'
              }
            </div>
            <div class="muted">Updated ${stamp(usage.fetched)}</div>`
        : null
    }
  </div>`
}
export function Analytics({ mrs, index, select }: Props & { select: (mr: MR, tab?: string) => void }) {
  const [metric, choose] = useState('')
  const toggle = (name: string) => choose(metric === name ? '' : name)
  const repositories = 'Active repositories',
    requests = 'Open merge requests'
  const isList = metric === repositories || metric === requests
  function count(m: MR) {
    const s = index[m.url]
    return isList
      ? 1
      : metric === 'Open threads'
        ? s?.open
        : metric === 'Resolved threads'
          ? s?.resolved
          : s?.counts[metric]
  }
  const matching = mrs.filter(count)
  const row = (m: MR) =>
    html`<button class="event" onClick=${() => select(m, isList ? 'Overview' : 'Threads')}>
      <span class="row"><strong class="grow">${m.repo} !${m.iid}</strong>${isList ? '' : count(m)} ›</span
      ><span>${m.title}</span>
    </button>`
  const list = metric
    ? html`<section class="tile">
        <div class="row">
          <strong class="grow">${metric} · ${matching.length} MRs</strong
          ><button class="link" onClick=${() => choose('')}>Close</button>
        </div>
        ${
          metric === repositories
            ? [...new Set(mrs.map((m) => m.repo))].map((repo) => {
                const group = mrs.filter((m) => m.repo === repo)
                return html`<details class="log">
                  <summary>${repo} · ${group.length}</summary>
                  ${group.map(row)}
                </details>`
              })
            : matching.map(row)
        }
        ${!matching.length ? 'No matching open MRs.' : null}
      </section>`
    : null
  const stats = Object.values(index).filter((s): s is Stats => !!s)
  const sum = (f: (s: Stats) => number) => stats.reduce((n, s) => n + f(s), 0)
  const open = sum((s) => s.open)
  const slices = ['major', 'minor', 'trivial', 'critical', 'info', 'nitpick']
    .map((l, i) => ({
      label: l,
      n: sum((s) => s.counts[l] || 0),
      color: ['#47deb1', '#ffc93c', '#4081f2', '#ff796b', '#b7acff', '#999'][i]
    }))
    .filter((s) => s.n)
  let a = 0
  const fill = slices
    .map((s) => {
      const start = a
      a += (s.n * 100) / open
      return s.color + ' ' + start + '% ' + a + '%'
    })
    .join(',')
  return html`<h3>MR reviews</h3>
    <div class="muted">
      CodeRabbit threads across ${stats.length} of ${mrs.length} loaded open MRs.
      ${stats.some((s) => s.truncated) ? 'Some results cover only the latest 100 notes.' : ''}
    </div>
    <div class="metrics">
      ${[
        [repositories, new Set(mrs.map((m) => m.repo)).size],
        [requests, mrs.length],
        ['Open threads', open],
        ['Resolved threads', sum((s) => s.resolved)]
      ].map(
        ([l, n]) =>
          html`<button class="tile" aria-expanded=${metric === l} onClick=${() => toggle(String(l))}>
            <strong>${l}</strong>
            <div class="number">${n}</div>
          </button>`
      )}
    </div>
    ${isList || metric.endsWith('threads') ? list : null}
    <div class="tile">
      <strong>Open review comments by severity</strong>${
        open
          ? html`<div class="chart row">
              <div class="ring" style=${{ background: 'conic-gradient(' + fill + ')' }}><b>${open}</b></div>
              <div class="grow">
                ${slices.map((s) => html`<button class="row legend" aria-pressed=${metric === s.label} onClick=${() => toggle(s.label)}><i style=${{ background: s.color }}></i><span class="grow">${s.label}</span> ${s.n} · ${Math.round((100 * s.n) / open)}%</button>`)}
              </div>
            </div>`
          : html`<p>No open comments in this sample.</p>`
      }
    </div>
    ${!isList && !metric.endsWith('threads') ? list : null}`
}
export function Overview({ mr, review, go }: { mr: MR; review: Review; go: (t: string) => void }) {
  const s = review.stats
  const level =
    ({ low: 1, moderate: 3, medium: 3, high: 4, critical: 5, 'very high': 5, 'very low': 1 } as Record<string, number>)[
      s?.risk.toLowerCase() ?? ''
    ] ?? 0
  return html`<div class="overview">
    <section class="tile">
      <h3>Summary</h3>
      <b>What changed</b>
      <div class="prose">${plain(review.summary || mr.description || 'No summary yet.')}</div>
      <button class="sub" onClick=${() => go('Files')}><${Icon} name="files" size=${14} />Explore changed files</button>
    </section>
    <section class="tile">
      <div class="row">
        <h3 class="grow">Merge risk</h3>
        <span class="risk">${s?.risk || 'Unreported'}</span>
      </div>
      ${level ? html`<div class="scale">${[1, 2, 3, 4, 5].map((n) => html`<div class=${n <= level ? 'lit' : ''}></div>`)}</div>` : null}
      <div class="muted">${review.status} · ${elapsed(review.date)}</div>
      ${s?.changeStack ? html`<button class="link" onClick=${() => outside(s.changeStack)}>Open in CodeRabbit ↗</button>` : null}
    </section>
    <section class="tile">
      <h3>Pre-merge checks</h3>
      ${s?.checks.length ? s.checks.map((c) => html`<div class=${c.startsWith('Error') ? 'error' : 'major'}>${c}</div>`) : 'No failed checks reported in the summary.'}
    </section>
  </div>`
}
export function Activity({ review }: { review: Review }) {
  const [category, set] = useState('All')
  return html`<div class="overview">
    <div class="row wrap">
      ${['All', 'CodeRabbit', 'Comments', 'Commits', 'Housekeeping'].map((c) => html`<button class=${category === c ? 'selected' : ''} onClick=${() => set(c)}>${c}</button>`)}
    </div>
    ${review.activity
      ?.filter((a) => category === 'All' || a.kind === category)
      .map(
        (a) =>
          html`<button class="event" onClick=${() => outside(a.url)}>
            <span class="row"><b>@${a.who}</b> ${elapsed(a.date)}</span
            ><span class="desc">${plain(a.body || a.kind)}</span>
          </button>`
      )}
  </div>`
}
function lines(diff: string) {
  let left = 0,
    right = 0
  return diff.split('\n').map((line) => {
    const pair = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line)
    if (pair) {
      left = Number(pair[1])
      right = Number(pair[2])
      return html`<div class="hunk">${line}</div>`
    }
    const add = line.startsWith('+'),
      del = line.startsWith('-')
    return html`<div class=${add ? 'add' : del ? 'del' : ''}>
      <span>${add ? '' : left++}</span><span>${del ? '' : right++}</span> ${line}
    </div>`
  })
}
export function Files({ mr, review, finding }: { mr: MR; review: Review; finding: (f: Finding) => any }) {
  const [files, set] = useState<Diff[]>([]),
    [msg, show] = useState('Loading files…'),
    [q, search] = useState(''),
    [selected, pick] = useState(''),
    [seen, mark] = useState<string[]>([])
  useEffect(() => {
    let on = true
    orca.plugin
      .request('cr.files', mr, { timeoutMs: 90000 })
      .then((r) => {
        if (on) {
          set(r.rows)
          show(r.more ? 'First 100 files' : r.rows.length ? '' : 'No files returned')
        }
      })
      .catch((e) => {
        if (on) show(String(e))
      })
    return () => {
      on = false
    }
  }, [mr.url])
  const list = files.filter((f) => f.file.toLowerCase().includes(q.toLowerCase()))
  const file = list.find((f) => f.file === selected) ?? list[0]
  return html`<div class="overview files">
    <input
      class="search"
      placeholder="Search files…"
      aria-label="Search files"
      value=${q}
      onInput=${(e: Event) => search((e.target as HTMLInputElement).value)}
    />
    ${msg}
    <div class="tree">
      ${list.map((f) => html`<button class=${file === f ? 'selected' : ''} onClick=${() => pick(f.file)}><${Icon} name=${seen.includes(f.file) ? 'circleCheck' : 'fileDiff'} size=${13} /><code class="grow" title=${f.file}>${f.file}</code>${f.status}</button>`)}
    </div>
    ${
      file
        ? html`<div class="row">
              <strong class="grow">${file.file.split('/').pop()}</strong
              ><button
                class="sub"
                onClick=${() => mark(seen.includes(file.file) ? seen.filter((v) => v !== file.file) : [...seen, file.file])}
              >
                ${seen.includes(file.file) ? '✓ Viewed' : 'Mark viewed'}
              </button>
            </div>
            <pre class="diff">${lines(file.diff)}</pre>
            ${file.limited ? html`<button class="link" onClick=${() => outside(mr.url + '/diffs')}>View full change on GitLab ↗</button>` : null}
            ${review.findings.filter((f) => f.file === file.file).map(finding)}`
        : null
    }
  </div>`
}
