import { html, useState } from '../vendor/preact.mjs'
import { commands, bands, rules, commandDocs, rateDocs } from '../commands'
import { outside } from './dashboard'
export function Commands() {
  const [filter, pick] = useState('All'),
    [query, search] = useState(''),
    [copied, mark] = useState(''),
    [manual, show] = useState('')
  const q = query
    .toLowerCase()
    .replace(/^@coderabbit(?:ai)?\s*/, '')
    .trim()
  const items = commands.filter(
    (row) =>
      (filter === 'All' || row[0] === filter) &&
      (query.trim().startsWith('@') ? row[1] : row.join(' ')).toLowerCase().includes(q)
  )
  async function copy(s: string) {
    mark('')
    show('')
    try {
      await navigator.clipboard.writeText(s)
      mark(s)
    } catch {
      show(s)
    }
  }
  return html`<div class="overview guide">
    <div class="row">
      <h3 class="grow">GitLab commands</h3>
      <button class="link" onClick=${() => outside(commandDocs)}>Official docs ↗</button>
    </div>
    <div class="muted">
      Post one plain-text command per comment. Start with @coderabbitai and replace any placeholders in angle brackets.
      Copy never posts to GitLab.
    </div>
    <details class="tile rules">
      <summary><span class="grow">Rate limits · Advanced</span><span class="muted">7-day window</span></summary>
      <div class="bands">${bands.map(([n, r]) => html`<div><span class="muted">${n}</span><b>${r}/hr</b></div>`)}</div>
      <div class="muted">MR reviews in the last 7 days → hourly refill</div>
      ${rules.map((s) => html`<div class="rule">${s}</div>`)}
      <button class="link" onClick=${() => outside(rateDocs)}>Rate-limit rules ↗</button>
    </details>
    <div class="row">
      <input
        aria-label="Search commands"
        class="search grow"
        placeholder="Search commands…"
        value=${query}
        onInput=${(e: Event) => search((e.target as HTMLInputElement).value)}
      />
      <select
        aria-label="Command group"
        value=${filter}
        onChange=${(e: Event) => pick((e.target as HTMLSelectElement).value)}
      >
        ${['All', ...new Set(commands.map((c) => c[0]))].map((v) => html`<option value=${v}>${v}</option>`)}
      </select>
    </div>
    <div class="muted">
      ${items.length} ${items.length === 1 ? 'result' : 'results'} · Availability depends on plan and permissions.
    </div>
    <div class="cmdlist">
      ${items.map(([, short, where, desc]) => {
        const s = '@coderabbitai ' + short
        return html`<div key=${s} class="cmd">
          <div class="row">
            <code class="grow">${s}</code
            ><button class="sub" aria-label=${'Copy ' + s} onClick=${() => copy(s)}>
              ${copied === s ? 'Copied ✓' : 'Copy'}
            </button>
          </div>
          <b class=${/charge|Writes|Can write|Changes|Overrides|Creates|May open/.test(where) ? 'caution' : 'muted'}
            >${where}</b
          >
          <div>${desc}</div>
          ${manual === s ? html`<textarea aria-label="Copy manually" readonly value=${s} onFocus=${(e: Event) => (e.target as HTMLTextAreaElement).select()} />` : null}
        </div>`
      })}
    </div>
    ${
      !items.length
        ? html`<button
            class="sub"
            onClick=${() => {
              search('')
              pick('All')
            }}
          >
            Clear search and filters
          </button>`
        : null
    }
  </div>`
}
