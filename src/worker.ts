import type { OrcaWorkerApi } from 'orca/worker'
import { createHash } from 'node:crypto'
import { homedir } from 'node:os'
import { readFile, realpath } from 'node:fs/promises'
import { resolve, relative, isAbsolute } from 'node:path'
import { git, run } from './server/exec.ts'
import { host, slugOf } from './server/gitlab.ts'
import { inbox, readMR, review, thread, snapshot, diffs } from './server/reviews.ts'
import { registerActivity } from './server/activity.ts'
import { registerPause } from './server/pause.ts'
import type { Local, Review } from './protocol.ts'

export default function activate(orca: OrcaWorkerApi) {
  registerPause(orca)
  registerActivity(orca)
  const active = new Set<string>()
  const rows = async () =>
    (await orca.host.call('workspace.list', {})).workspaces.filter((w) => !w.hostId || w.hostId === 'local')
  async function checked({ id, branch }: Local) {
    const ws = (await rows()).find((w) => w.id === id)
    if (!ws || !branch || (await git(ws.path, 'branch', '--show-current')) !== branch)
      throw Error('Workspace changed. Refresh before continuing.')
    return ws.path
  }
  const storageKey = (dir: string, branch: string) =>
    'history-' +
    createHash('sha256')
      .update(JSON.stringify([dir, branch]))
      .digest('hex')
      .slice(0, 24)
  async function previous(key: string) {
    const { value } = await orca.host.call('storage.get', { key })
    return typeof value === 'string' ? (JSON.parse(value) as Review[]) : []
  }
  orca.panels.handle('cr.context', async (input) => {
    const all = await rows()
    const selected = all.filter(
      (w) => w.name === input.name && w.branch?.replace(/^refs\/heads\//, '') === input.branch
    )
    const ws = all.find((w) => w.id === input.id) ?? (!input.id && selected.length === 1 ? selected[0] : undefined)
    const dir = ws?.path
    let loginError = ''
    const auth = await run('coderabbit', ['auth', 'status', '--agent']).then(
      (s) => JSON.parse(s),
      () => {
        loginError = 'Install CodeRabbit CLI and run coderabbit auth login.'
        return {}
      }
    )
    const branch = dir ? (await git(dir, 'branch', '--show-current')) || '' : ''
    const remote = dir ? await git(dir, 'remote', 'get-url', 'origin') : null
    const repo = remote ? slugOf(remote, await host().catch(() => '')) || '' : ''
    let base = dir ? (await git(dir, 'symbolic-ref', '--short', 'refs/remotes/origin/HEAD')) || '' : ''
    if (dir && !base)
      for (const ref of ['origin/main', 'origin/master', 'main', 'master'])
        if (await git(dir, 'rev-parse', '--verify', ref)) {
          base = ref
          break
        }
    const files =
      dir && branch
        ? (
            (await git(
              dir,
              'diff',
              '--name-only',
              base && base !== 'origin/' + branch && base !== branch ? base : 'HEAD',
              '--'
            )) || ''
          )
            .split('\n')
            .filter(Boolean)
            .slice(0, 300)
        : []
    const history = dir && branch ? await previous(storageKey(dir, branch)) : []
    return {
      id: ws?.id ?? '',
      branch,
      base,
      repo,
      files,
      history,
      authenticated: !!auth.authenticated,
      username: auth.user?.username || auth.user?.name || 'CodeRabbit CLI',
      org: auth.currentOrg?.name || auth.provider || '',
      loginError
    }
  })
  orca.panels.handle('cr.inbox', ({ repo, branch }) => inbox(repo, branch))
  orca.panels.handle('cr.capacity', async ({ paste }) => {
    const key = 'review-capacity'
    if (paste) {
      const rate = /(\d+)\s+reviews?\/hour/i.exec(paste)
      const used = /(\d+)\s+out of\s+(\d+)\s+reviews?\s+used/i.exec(paste)
      if (!rate || !used || !Number(used[2]))
        throw Error('Copy the refill rate card including reviews/hour and reviews used.')
      const data = {
        rate: Number(rate[1]),
        used: Number(used[1]),
        threshold: Number(used[2]),
        asOf: new Date().toLocaleString()
      }
      await orca.host.call('storage.set', { key, value: JSON.stringify(data) })
      return data
    }
    const { value } = await orca.host.call('storage.get', { key })
    if (typeof value === 'string') return JSON.parse(value)
    const path = resolve(homedir(), 'Library/Application Support/orca-coderabbit/usage.json')
    try {
      return JSON.parse(await readFile(path, 'utf8'))
    } catch {
      return null
    }
  })
  async function localProjects() {
    return (await orca.host.call('project.list', {})).projects.filter(
      (p) => p.kind === 'git' && !p.hidden && p.hostId === 'local'
    )
  }
  orca.panels.handle('cr.projects', async () =>
    (await localProjects())
      .map(({ id, name, path }) => ({
        id,
        name,
        label: name + ' · ' + path.split(/[\\/]/).slice(-3, -1).join('/')
      }))
      .sort((a, b) => a.label.localeCompare(b.label))
  )
  orca.panels.handle('cr.usage', async ({ id, projectId }) => {
    const dir = projectId
      ? (await localProjects()).find((p) => p.id === projectId)?.path
      : (await rows()).find((w) => w.id === id)?.path
    if (projectId && !dir) throw Error('Selected project is no longer available.')
    const out = await run('coderabbit', ['usage', '--agent'], { cwd: dir ?? process.env.HOME })
    for (const line of out.trim().split('\n')) {
      const event = JSON.parse(line)
      if (event.phase === 'usage')
        return {
          organization: event.organization,
          ...(dir && event.includedReviews ? { includedReviews: event.includedReviews } : {}),
          ...(event.billingPeriod ? { billingPeriod: event.billingPeriod } : {}),
          fetched: Date.now()
        }
    }
    throw Error('No usage data returned by CodeRabbit.')
  })
  orca.panels.handle('cr.load', readMR)
  orca.panels.handle('cr.stats', snapshot)
  orca.panels.handle('cr.files', diffs)
  orca.panels.handle('cr.thread', ({ mr, thread: key, action, body }) => thread(mr, key, action, body))
  orca.panels.handle('cr.review', async (input) => {
    const dir = await checked(input)
    if (active.has(dir)) throw Error('A review is already running for this workspace.')
    active.add(dir)
    try {
      const result = await review(dir, input.scope, input.base)
      const key = storageKey(dir, input.branch)
      const history = [result, ...(await previous(key))].slice(0, 5)
      while (history.length > 1 && Buffer.byteLength(JSON.stringify(history)) > 400000) history.pop()
      try {
        await orca.host.call('storage.set', { key, value: JSON.stringify(history) })
      } catch {
        result.status += ' · history not saved'
      }
      return result
    } finally {
      active.delete(dir)
    }
  })
  orca.panels.handle('cr.open', async (input) => {
    const dir = await realpath(await checked(input))
    const file = relative(dir, await realpath(resolve(dir, input.file)))
    if (!file || file.startsWith('..') || file.startsWith('-') || isAbsolute(file))
      throw Error('File is outside this workspace.')
    await run('orca', [
      'file',
      'open',
      file,
      '--worktree',
      'path:' + dir,
      '--focus',
      ...(input.line ? ['--line', String(input.line)] : []),
      '--json'
    ])
    return true
  })
  orca.panels.handle('cr.send', async (input) => {
    await checked(input)
    const { agents } = await orca.host.call('agents.list', { workspaceId: input.id })
    if (!input.terminal || !agents.some((a) => a.terminalId === input.terminal))
      throw Error('Select an agent running in the current workspace.')
    const text = input.text.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, '')
    if (!text.trim() || text.length > 48000) throw Error('Use a prompt between 1 and 48,000 characters.')
    const paste = '\u001b[200~' + text + '\u001b[201~'
    for (let i = 0; i < paste.length; i += 4000) {
      const { accepted } = await orca.host.call('terminal.sendText', {
        terminalId: input.terminal,
        text: paste.slice(i, i + 4000),
        enter: i + 4000 >= paste.length
      })
      if (!accepted) throw Error('Agent terminal did not accept the prompt.')
    }
    return true
  })
}
