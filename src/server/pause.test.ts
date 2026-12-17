import { assert, test } from 'orca/testing'
import { canResume, checkTarget, signals } from './pause.ts'
const now = Date.parse('2026-01-01T01:00:00Z')
const timer = {
  repo: 'studio/app',
  iid: 8,
  url: 'https://gitlab.example.org/studio/app/-/merge_requests/8',
  note: 9,
  user: 7,
  until: now
}
const pause = { id: 9, author: { id: 7 }, body: '@coderabbitai pause' }
const warning = {
  id: 5,
  author: { username: 'coderabbitai' },
  body: '## Review limit reached\n> **Or wait 5 minutes for your next included review.**\nYour current allowance at 2 reviews per hour.',
  updated_at: new Date(now).toISOString()
}
test('parse wait from CodeRabbit only and prefer newer availability', () => {
  const limit = signals([warning]).limit
  assert.equal(limit?.retryAt, now + 300000)
  assert.equal(limit?.rate, 2)
  assert.equal(signals([{ ...warning, author: { username: 'other' } }]).limit, undefined)
  assert.equal(signals([{ ...warning, resolvable: true }]).limit, undefined)
  const fresh = {
    ...warning,
    body: '1 included review remains after this review.',
    updated_at: new Date(now + 5000).toISOString()
  }
  assert.equal(signals([fresh, warning]).limit?.remaining, 1)
  assert.equal(signals([warning, fresh]).limit?.retryAt, undefined)
})
test('only whole, top-level commands change the reported state', () => {
  assert.equal(signals([pause, { ...pause, id: 10, body: '@coderabbitai resume' }]).lastCommand, 'resume')
  assert.equal(signals([{ ...pause, body: '@coderabbitai ignore' }]).lastCommand, 'pause')
  assert.equal(
    signals([
      { ...pause, body: 'Example: @coderabbitai pause' },
      { ...pause, type: 'DiscussionNote' }
    ]).lastCommand,
    undefined
  )
})
test('timed resume needs the same unmodified pause, author and time window', () => {
  assert.ok(canResume(timer, [pause], now))
  assert.ok(!canResume(timer, [pause], now - 1))
  assert.ok(!canResume(timer, [pause], now + 600000))
  assert.ok(!canResume(timer, [pause, warning], now))
  assert.ok(!canResume(timer, [{ ...pause, author: { id: 8 } }], now))
  assert.ok(!canResume(timer, [pause, { ...pause, id: 11 }], now))
  assert.ok(!canResume(timer, [], now))
  assert.ok(!canResume(timer, [{ ...pause, body: '@coderabbitai resume' }], now))
})
test('check the server author, URL, MR number and state before posting', () => {
  const mr = { ...timer, web_url: timer.url, author: pause.author, state: 'opened' }
  checkTarget(mr, pause.author, timer)
  for (const changed of [
    { state: 'closed' },
    { state: 'merged' },
    { iid: 7 },
    { web_url: 'other' },
    { author: { id: 4 } }
  ]) {
    assert.throws(() => checkTarget({ ...mr, ...changed }, pause.author, timer))
  }
})
test('Orca messages omit missing optional fields', () => {
  for (const notes of [
    [],
    [warning],
    [pause],
    [{ ...warning, body: '1 included review remains after this review.' }]
  ]) {
    const status = signals(notes)
    assert.deepEqual(status, JSON.parse(JSON.stringify(status)))
  }
})
