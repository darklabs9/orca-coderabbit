import { assert, test } from 'orca/testing'
import { notices, target } from './activity.ts'

const good = {
  id: 22,
  author: { username: 'coderabbitai' },
  body: '0 included reviews remain after this review. Your current allowance at 4 reviews per hour.',
  created_at: '2026-01-04T11:15:00Z'
}
const limited = {
  ...good,
  body: '## Review limit reached\nWait 4 minutes for your next included review.',
  updated_at: '2026-01-04T11:16:00Z'
}
test('counts a completed review with zero remaining separately from a blocked attempt', () => {
  const rows = notices([good, { ...limited, id: 23 }])
  assert.equal(rows.length, 2)
  assert.equal(rows[0]?.limited, false)
  assert.equal(rows[0]?.remaining, 0)
  assert.equal(rows[0]?.rate, 4)
  assert.equal(rows[1]?.limited, true)
  assert.equal(rows[1]?.retryAt, Date.parse('2026-01-04T11:20:00Z'))
})
test('uses one latest observation per note and excludes other users, discussions and invalid IDs', () => {
  const rows = notices([
    limited,
    good,
    { ...good, id: 24, author: { username: 'other' } },
    { ...good, id: 25, position: {} },
    { ...good, id: 'bad' },
    { ...good, id: 26, created_at: 'invalid' }
  ])
  assert.equal(rows.length, 1)
  assert.equal(rows[0]?.limited, true)
  assert.equal('body' in rows[0]!, false)
})
test('source is a canonical MR on the signed-in GitLab host for the current author', () => {
  const server = 'gitlab.example.org'
  const url = 'https://' + server + '/team/sub/app/-/merge_requests/42'
  const m = { iid: 42, web_url: url + '?test#other', author: { id: 2 } }
  assert.equal(target(m, server, 2).url, url)
  assert.equal(target(m, server, 2).repo, 'team/sub/app')
  assert.throws(() => target(m, 'other.example.org', 2))
  assert.throws(() => target(m, server, 3))
  assert.throws(() => target({ ...m, iid: 41 }, server, 2))
})
