import { html, useEffect, useState } from '../vendor/preact.mjs'
import type { CapacityData, Usage, MR } from '../protocol'
import { outside } from './dashboard'
import { CliRate } from './cli-rate'
export function Capacity({ usage, refresh, mrs }: { usage: Usage | null | undefined; refresh: () => void; mrs: MR[] }) {
  const [data, set] = useState<CapacityData | null>(null),
    [text, input] = useState(''),
    [error, warn] = useState(''),
    [editing, edit] = useState(false),
    [filter, search] = useState('')
  async function load(paste: string) {
    try {
      set(await orca.plugin.request('cr.capacity', { paste }))
      edit(false)
      input('')
      warn('')
    } catch (e) {
      warn(String(e))
    }
  }
  useEffect(() => {
    void load('')
  }, [])
  const percent = data ? Math.round((data.used * 100) / data.threshold) : 0
  const days = data?.days ?? []
  const max = Math.max(1, ...days.map(([, a, b]) => a + b))
  return html`<div class="row">
      <h3 class="grow">Review usage</h3>
      <button class="sub" onClick=${() => outside('https://app.coderabbit.ai/dashboard/review-capacity')}>
        Live dashboard ↗
      </button>
    </div>
    <section class="tile meter">
      <div class="row"><strong class="grow">MR refill rate</strong>${data ? percent + '% used' : 'Snapshot'}</div>
      ${
        data
          ? html`<div class="bar">
                <div style=${{ width: Math.min(100, percent) + '%', background: 'var(--fg)' }}></div>
              </div>
              <div class="row wrap">
                <b class="grow">${data.rate} reviews/hour</b
                ><span>${data.used} out of ${data.threshold} reviews used</span>
              </div>
              <span class="muted">Dashboard snapshot · ${data.asOf}</span>`
          : null
      }
      <button class="link" onClick=${() => edit(!editing)}>
        ${editing ? 'Cancel' : data ? 'Update snapshot' : 'Import refill rate'}
      </button>
      ${editing ? html`<textarea rows="4" placeholder="Paste the Refill rate card from Review Usage" value=${text} onInput=${(e: Event) => input((e.target as HTMLTextAreaElement).value)} /><button class="sub" disabled=${!text.trim()} onClick=${() => load(text)}>Save new snapshot</button>` : null}
      ${error ? html`<span class="error">${error}</span>` : null}
    </section>
    <${CliRate} usage=${usage} refresh=${refresh} mrs=${mrs} />
    ${
      days.length
        ? html`<section class="tile">
            <strong>Daily activity</strong>
            <div class="muted">Approximate counts from dashboard snapshot</div>
            <div class="daily">
              ${days.map(
                ([d, a, b]) =>
                  html`<div title=${d + ' · ' + a + ' within limit · ' + b + ' rate limited'}>
                    <div style=${{ height: (b * 100) / max + '%', background: '#e34566' }}></div>
                    <div style=${{ height: (a * 100) / max + '%', background: '#4081f2' }}></div>
                  </div>`
              )}
            </div>
            <div class="row muted"><span class="grow">${days[0]?.[0]}</span>${days.at(-1)?.[0]}</div>
            <div class="row legend">
              <i style="background:#4081f2"></i> Within limit <i style="background:#e34566"></i> Rate limited
            </div>
          </section>`
        : null
    }
    ${
      data?.history?.length
        ? html`<details class="log">
            <summary>› Refill rate history · ${data.history.length}</summary>
            ${data.history.map((v) => html`<div>${v}</div>`)}
          </details>`
        : null
    }
    ${
      data?.log?.length
        ? html`<details class="log">
            <summary>› Review log · ${data.log.length} captured MRs</summary>
            <input
              class="search"
              placeholder="Search pull requests"
              value=${filter}
              onInput=${(e: Event) => search((e.target as HTMLInputElement).value)}
            />${data.log.filter((v) => v.toLowerCase().includes(filter.toLowerCase())).map((v) => html`<div>${v}</div>`)}
          </details>`
        : null
    }`
}
