import { html, useEffect, useState } from '../vendor/preact.mjs'
import type { CapacityData, ReviewUsage, Usage, MR } from '../protocol'
import { outside } from './dashboard'
import { ActivityReport } from './activity'
import { CliRate } from './cli-rate'
export function Capacity({
  usage,
  refresh,
  mrs,
  reports,
  checking,
  update,
  errorText
}: {
  reports: ReviewUsage | null
  checking: boolean
  update: () => void
  errorText: string
  usage: Usage | null | undefined
  refresh: () => void
  mrs: MR[]
}) {
  const [data, set] = useState<CapacityData | null>(null),
    [text, input] = useState(''),
    [error, warn] = useState(''),
    [editing, edit] = useState(false)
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
  return html`<div class="row">
      <h3 class="grow">Review usage</h3>
      <button class="sub" disabled=${checking} onClick=${update}>${checking ? 'Checking…' : 'Refresh'}</button
      ><button class="sub" onClick=${() => outside('https://app.coderabbit.ai/dashboard/review-capacity')}>
        Dashboard ↗
      </button>
    </div>
    <div class="muted" aria-live="polite">
      ${checking && !reports ? 'Reading your GitLab MRs… The first check may take a minute.' : 'Checks GitLab every 5 minutes while Analytics is open.'}
    </div>
    ${errorText ? html`<div class="error">${errorText} ${reports ? 'Showing the last successful check.' : ''}</div>` : null}
    ${reports ? html`<${ActivityReport} reports=${reports} />` : null}
    <details class="log">
      <summary>Dashboard snapshot · ${data ? percent + '% used' : 'Import'}</summary>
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
        ${
          data?.history?.length
            ? html`<details class="log">
                <summary>Saved refill history · ${data.history.length}</summary>
                ${data.history.map((v) => html`<div>${v}</div>`)}
              </details>`
            : null
        }
        ${
          data?.days?.length
            ? html`<details class="log">
                <summary>Saved daily estimates</summary>
                ${data.days.map(([date, ok, limited]) => html`<div>${date} · ${ok} within limit · ${limited} limited</div>`)}
              </details>`
            : null
        }
        ${
          data?.log?.length
            ? html`<details class="log">
                <summary>Saved review log · ${data.log.length}</summary>
                ${data.log.map((v) => html`<div>${v}</div>`)}
              </details>`
            : null
        }
        <button class="link" onClick=${() => edit(!editing)}>
          ${editing ? 'Cancel' : data ? 'Update snapshot' : 'Import refill rate'}
        </button>
        ${editing ? html`<textarea rows="4" placeholder="Paste the Refill rate card from Review Usage" value=${text} onInput=${(e: Event) => input((e.target as HTMLTextAreaElement).value)} /><button class="sub" disabled=${!text.trim()} onClick=${() => load(text)}>Save new snapshot</button>` : null}
        ${error ? html`<span class="error">${error}</span>` : null}
      </section>
    </details>
    <${CliRate} usage=${usage} refresh=${refresh} mrs=${mrs} />`
}
