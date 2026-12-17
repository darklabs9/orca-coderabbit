import type { MR, Review, Finding, Scope, Stats, Activity } from '../protocol.ts'
import { api, viewer, pathOf, pages, project, listPage, type Raw } from './gitlab.ts'
import { signals } from './pause.ts'
import { run, git } from './exec.ts'
const bot = 'coderabbitai'
const label = (s: string) =>
  s
    .trim()
    .replace(/^[^a-z0-9]+/i, '')
    .replace(/\*+$/, '')
    .trim()
export function parseNote(note: Raw, discussion: Raw, url: string): Finding {
  const body: string = note.body.replace(/<!--[\s\S]*?-->/g, '').trim()
  const clean = body.replace(/<details\b[^>]*>[\s\S]*?<\/details>/gi, '').trim()
  const header = clean.split('\n')[0] ?? ''
  const tags = header.split('|').map(label)
  const content = tags.length > 1 ? clean.slice(header.length).trim() : clean
  const title = /^\*\*(.+?)\*\*\s*$/m.exec(content)?.[1] ?? label(content.split('\n')[0] ?? '')
  const pos = note.position
  return {
    id: discussion.id,
    file: pos?.new_path ?? pos?.old_path ?? 'General',
    line: pos?.new_line ?? pos?.old_line ?? null,
    severity: tags.find((t) => /^(critical|major|minor|trivial|info|nitpick)$/i.test(t)) ?? 'Info',
    category: tags.length > 1 ? (tags[0] ?? 'Potential Issue') : 'Potential Issue',
    title: title || 'Review comment',
    body: (content.replace('**' + title + '**', '').trim() || body).slice(0, 6000),
    resolved: !!note.resolved,
    url: url + '#note_' + note.id,
    replies: discussion.notes.slice(1).map((n: Raw) => '@' + n.author.username + ' · ' + n.body.slice(0, 1500))
  }
}
export function stats(notes: Raw[]): Stats {
  const counts: Record<string, number> = {}
  let open = 0,
    resolved = 0,
    security = 0,
    risk = '',
    changeStack = ''
  const checks: string[] = []
  for (const n of notes) {
    if (n.author?.username !== bot || n.system) continue
    const body = n.body as string
    if (n.resolvable || n.position) {
      if (n.resolved) {
        resolved++
        continue
      }
      open++
      const severity = parseNote(n, { notes: [n] }, '').severity.toLowerCase()
      counts[severity] = (counts[severity] ?? 0) + 1
      if (/\bsecurity\b/i.test(body.split('\n').slice(0, 3).join(' '))) security++
    } else {
      risk ||=
        /Merge Risk:\s*(?:<\/strong>\s*<strong>|\*+\s*\*+)[^a-z]*(very low|very high|moderate|medium|low|high|critical)\b/i.exec(
          body
        )?.[1] ?? ''
      changeStack ||= (/https:\/\/app\.coderabbit\.ai\/change-stack\/[^\s"'<>)]+/.exec(body)?.[0] ?? '').replaceAll(
        '&amp;',
        '&'
      )
      if (!checks.length)
        for (const m of body.matchAll(/!\[(Error|Warning)\]\([^)]+\)(?:&nbsp;|\s)*([^|\n]+)/g))
          checks.push(m[1] + ' · ' + m[2]!.trim().slice(0, 100))
    }
  }
  return { counts, open, resolved, security, risk, checks, changeStack, ...signals(notes) }
}
export async function snapshot(mr: MR) {
  const { rows, more } = await listPage(pathOf(mr.repo, mr.iid) + '/notes')
  return { ...stats(rows), truncated: more }
}
export async function diffs(mr: MR) {
  const { rows, more } = await listPage(pathOf(mr.repo, mr.iid) + '/diffs')
  let budget = 240000
  return {
    more,
    rows: rows.map((r) => {
      const diff = (r.diff || '').slice(0, Math.min(60000, budget))
      budget -= diff.length
      return {
        file: r.new_path,
        status: r.new_file ? 'A' : r.deleted_file ? 'D' : r.renamed_file ? 'R' : 'M',
        diff,
        limited: !diff || diff.length < r.diff.length || !!r.collapsed || !!r.too_large
      }
    })
  }
}
export function fromDiscussions(mr: MR, rows: Raw[]): Review {
  const findings: Finding[] = []
  let date = '',
    summary = ''
  for (const d of rows) {
    const note = d.notes[0]
    if (note?.author?.username !== bot || note.system) continue
    const updated = note.updated_at ?? note.created_at
    if (updated > date) date = updated
    if (note.resolvable || note.position) findings.push(parseNote(note, d, mr.url))
    else if (/summarize by coderabbit|## Summary by CodeRabbit|## Walkthrough/i.test(note.body)) {
      summary = (note.body.split(/## (?:Summary by CodeRabbit|Walkthrough)/i)[1] ?? note.body)
        .split(/<details>|<!--|\n## /)[0]
        .replace(/<[^>]*>/g, '')
        .trim()
        .slice(0, 4000)
    }
  }
  const notes = rows.flatMap((d) => d.notes).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))
  const activity: Activity[] = notes.slice(0, 100).map((n) => ({
    who: n.author?.username ?? 'GitLab',
    date: n.created_at,
    kind: n.system
      ? /commit/i.test(n.body)
        ? 'Commits'
        : 'Housekeeping'
      : n.author?.username === bot
        ? 'CodeRabbit'
        : 'Comments',
    body: n.body
      .replace(/<!--[\s\S]*?-->|<[^>]+>|\*\*/g, '')
      .trim()
      .slice(0, 300),
    url: mr.url + '#note_' + n.id
  }))
  return {
    date,
    stats: stats(notes),
    activity,
    status: date ? 'CodeRabbit activity' : 'No CodeRabbit review yet',
    summary,
    url: mr.url,
    findings
  }
}
export async function readMR(mr: MR) {
  const rows = await pages(pathOf(mr.repo, mr.iid) + '/discussions', 500)
  const review = fromDiscussions(mr, rows)
  if (rows.length === 500) review.status += ' · first 500 discussions'
  return review
}
export async function thread(mr: MR, key: string, action: string, body: string) {
  if (!/^[a-f\d]{40,64}$/i.test(key)) throw Error('Invalid discussion')
  const path = pathOf(mr.repo, mr.iid) + '/discussions/' + key
  const d = await api(path)
  if (d.notes?.[0]?.author?.username !== bot) throw Error('This discussion was not opened by CodeRabbit.')
  if (action === 'reply' && body.trim()) await api(path + '/notes', 'POST', { body })
  else if (action === 'resolve' || action === 'reopen') await api(path, 'PUT', { resolved: action === 'resolve' })
  else throw Error('Choose a discussion action.')
  return true
}
export async function inbox(repo: string, branch: string) {
  const user = await viewer()
  const mine = (await listPage('merge_requests?scope=all&state=opened&order_by=updated_at&author_id=' + user.id, 40))
    .rows
  const own =
    repo && branch
      ? (
          await listPage(
            project(repo) + '/merge_requests?state=opened&scope=all&source_branch=' + encodeURIComponent(branch),
            10
          )
        ).rows.filter((r) => r.target_project_id === r.source_project_id)
      : []
  return [
    ...new Map(
      [...own, ...mine].map((r) => [
        r.id,
        {
          repo: r.web_url.split('/-/')[0].split('/').slice(3).join('/'),
          iid: r.iid,
          title: r.title,
          url: r.web_url,
          branch: r.source_branch,
          base: r.target_branch,
          author: r.author.username,
          name: r.author.name,
          mine: r.author.id === user.id,
          draft: r.draft,
          updated: r.updated_at,
          description: (r.description ?? '')
            .replace(/<!--[\s\S]*?-->|<[^>]+>|^#+.*$|[*`]/gm, '')
            .trim()
            .slice(0, 300)
        }
      ])
    ).values()
  ]
}
export function parseStream(out: string, failed = false): Review {
  const findings: Finding[] = []
  let end: Raw | undefined,
    error = ''
  for (const line of out.split('\n')) {
    let event: Raw
    try {
      event = JSON.parse(line)
    } catch {
      continue
    }
    if (event.type === 'complete') end = event
    if (event.type === 'error') error = event.message || 'Review failed'
    if (event.type !== 'finding') continue
    const severity = String(event.severity || 'info')
    findings.push({
      id: 'local-' + findings.length,
      file: event.fileName || 'General',
      line: event.startLine ?? null,
      category: event.category || 'Potential Issue',
      title: event.title || 'Review finding',
      severity: severity[0]!.toUpperCase() + severity.slice(1),
      body: [event.comment, event.codegenInstructions].filter(Boolean).join('\n\n').slice(0, 6000),
      resolved: false,
      url: '',
      replies: []
    })
  }
  const incomplete = failed || !!error || !end || /fail|incomplete|partial|error/i.test(end?.status ?? '')
  return {
    date: new Date().toISOString(),
    status: incomplete
      ? 'Review incomplete'
      : end?.status === 'review_skipped'
        ? 'No changes detected'
        : 'Review complete',
    summary: error || end?.message || '',
    findings,
    url: ''
  }
}
export async function review(dir: string, scope: Scope, base: string) {
  const args = ['review', '--agent']
  if (scope === 'committed' || scope === 'uncommitted') args.push('--' + scope)
  else if (scope !== 'all') throw Error('Unknown review scope')
  if (scope !== 'uncommitted' && base) {
    if (base.startsWith('-') || !(await git(dir, 'rev-parse', '--verify', '--end-of-options', base + '^{commit}')))
      throw Error('Choose an existing base branch.')
    args.push('--base', base)
  }
  let partial = ''
  try {
    return parseStream(
      await run('coderabbit', args, {
        cwd: dir,
        timeoutMs: 900000,
        onFailure: (out) => {
          partial = out
        }
      })
    )
  } catch (e) {
    if (partial.trim()) return parseStream(partial, true)
    throw e
  }
}
