import { assert, test } from 'orca/testing'
import { parseStream, fromDiscussions, parseNote, thread } from './reviews.ts'
import { slugOf, pathOf } from './gitlab.ts'
const mr = {
  repo: 'app/web',
  title: 'Test',
  iid: 1,
  branch: 'x',
  base: 'main',
  url: 'https://gitlab.example.com/app/web/-/merge_requests/1'
}
const note = {
  id: 14,
  author: { username: 'coderabbitai' },
  body: '<!-- coderabbit-ai-generated:v1 -->\n\n**🎯 Functional Correctness** | **🟠 Major** | **⚡ Quick win**\n\n<details>\n<summary>Diagnostics</summary>\n**Other**\n</details>\n\n**Test the fallback.**\n\nIt can return null.',
  position: { new_path: 'src/app.ts', new_line: 17 },
  resolvable: true,
  resolved: false,
  updated_at: '2026-01-01'
}
const row = { id: 'a'.repeat(40), notes: [note, { author: { username: 'dev' }, body: 'Fixed' }] }
test('labels tolerate emoji and Markdown whitespace', () => {
  const f = parseNote(note, row, mr.url)
  assert.equal(f.severity, 'Major')
  assert.equal(f.title, 'Test the fallback.')
  assert.equal(f.category, 'Functional Correctness')
  assert.equal(f.line, 17)
  assert.equal(f.body, 'It can return null.')
  assert.equal(f.replies[0], '@dev · Fixed')
})
test('other bots and human discussions do not enter the fix queue', () => {
  const r = fromDiscussions(mr, [
    row,
    { notes: [{ ...note, author: { username: 'anotherbot' } }] },
    { notes: [{ ...note, system: true }] }
  ])
  assert.equal(r.findings.length, 1)
})
test('summary and resolved notes remain accessible', () => {
  const r = fromDiscussions(mr, [
    { notes: [{ ...note, position: null, resolvable: false, body: '## Summary by CodeRabbit\n\nRelease notes' }] },
    { notes: [{ ...note, resolved: true }] }
  ])
  assert.equal(r.summary, 'Release notes')
  assert.ok(r.findings[0]?.resolved)
})
const stream = JSON.stringify({
  type: 'finding',
  severity: 'minor',
  title: 'Check this',
  fileName: 'a.ts',
  comment: 'An issue',
  startLine: 11
})
test('CLI results require successful completion', () => {
  const complete = stream + '\n' + JSON.stringify({ type: 'complete', status: 'success' })
  assert.equal(parseStream(complete).status, 'Review complete')
  assert.equal(parseStream(complete, true).status, 'Review incomplete')
  assert.equal(parseStream(stream).status, 'Review incomplete')
  assert.equal(parseStream(stream).findings[0]?.line, 11)
  assert.equal(parseStream('{"type":"complete","status":"review_skipped"}').status, 'No changes detected')
})
test('nested projects are scoped to the configured host', () => {
  assert.equal(slugOf('git@gitlab.example.com:org/a/b.git', 'gitlab.example.com'), 'org/a/b')
  assert.equal(slugOf('git@elsewhere.com:org/a/b.git', 'gitlab.example.com'), null)
  assert.equal(pathOf('org/a/b', 3), 'projects/org%2Fa%2Fb/merge_requests/3')
  assert.throws(() => pathOf('org/../b', 2))
})
test('invalid discussion IDs fail before a request', async () => {
  await assert.rejects(thread(mr, '../../a', 'reply', 'hello'), /Invalid discussion/)
})
test('report open severity counts and failed checks separately from resolved issues', () => {
  const report = fromDiscussions(mr, [
    row,
    { notes: [{ ...note, resolved: true }] },
    {
      notes: [
        {
          ...note,
          position: null,
          resolvable: false,
          body: '## Summary by CodeRabbit\n\nRelease notes\n<details>\n**Merge Risk:** **🟡 Moderate**\n| ![Warning](https://example.com/check.svg)&nbsp;Coverage | Explain |'
        }
      ]
    }
  ])
  assert.equal(report.stats?.risk, 'Moderate')
  assert.equal(report.stats?.open, 1)
  assert.equal(report.stats?.counts.major, 1)
  assert.equal(report.stats?.resolved, 1)
  assert.equal(report.stats?.checks[0], 'Warning · Coverage')
})
