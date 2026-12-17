import { html, useEffect, useState } from '../vendor/preact.mjs'
import type { Usage, MR, RepoChoice } from '../protocol'
import { Meter } from './dashboard'

export function CliRate({ usage, refresh, mrs }: { usage: Usage | null | undefined; refresh: () => void; mrs: MR[] }) {
  const [choices, list] = useState<RepoChoice[]>([])
  const [selected, choose] = useState('')
  const [result, set] = useState<Usage | null | undefined>(undefined)
  const [source, identify] = useState('')
  const [tick, reload] = useState(0)
  const [error, warn] = useState('')
  const preferred = mrs.find((m) => m.mine)?.repo ?? ''
  const auto = !selected && usage !== undefined && usage?.includedReviews?.state !== 'available'
  const useProject =
    !!selected || (auto && choices.some((c) => c.name.toLowerCase() === preferred.split('/').at(-1)?.toLowerCase()))
  useEffect(() => {
    let live = true
    orca.plugin.request('cr.projects', {}).then(
      (items) => {
        if (live && items) list(items)
      },
      () => {
        if (live) warn('Could not list local projects.')
      }
    )
    return () => {
      live = false
    }
  }, [])
  useEffect(() => {
    if (!useProject) return
    let live = true
    set(undefined)
    identify('')
    const candidates = choices
      .filter((c) =>
        selected ? c.id === selected : c.name.toLowerCase() === preferred.split('/').at(-1)?.toLowerCase()
      )
      .slice(0, 3)
    async function load() {
      for (const c of candidates) {
        const data = await orca.plugin
          .request('cr.usage', { id: '', projectId: c.id }, { timeoutMs: 45000 })
          .catch(() => null)
        if (!live) return
        const i = data?.includedReviews
        if (selected || (i?.state === 'available' && i.repository?.toLowerCase() === preferred.toLowerCase())) {
          identify(c.label)
          set(data)
          return
        }
      }
      if (live) set(usage ?? null)
    }
    void load()
    return () => {
      live = false
    }
  }, [choices, selected, preferred, tick, useProject, usage])
  const picker = choices.length
    ? html`<select
        aria-label="CLI repository"
        value=${selected}
        onChange=${(e: Event) => choose((e.target as HTMLSelectElement).value)}
      >
        <option value="">${auto && source ? 'Auto · ' + source : 'Auto · Current workspace'}</option>
        ${choices.map((c) => html`<option value=${c.id}>${c.label}</option>`)}
      </select>`
    : error || null
  return html`<${Meter}
    usage=${useProject ? result : usage}
    picker=${picker}
    refresh=${() => {
      if (useProject) reload((t) => t + 1)
      else refresh()
    }}
  />`
}
