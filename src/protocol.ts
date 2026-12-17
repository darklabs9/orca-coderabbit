export type Finding = {
  id: string
  file: string
  line: number | null
  severity: string
  category: string
  title: string
  body: string
  resolved: boolean
  url: string
  replies: string[]
}
export type MR = {
  repo: string
  iid: number
  title: string
  url: string
  branch: string
  base: string
  author?: string
  name?: string
  updated?: string
  description?: string
  mine?: boolean
  draft?: boolean
}
export type LimitNotice = { at: number; remaining: number; retryAt?: number; rate?: number }
export type Report = LimitNotice & {
  note: number
  limited: boolean
  repo: string
  iid: number
  url: string
  title: string
}
export type ReviewUsage = { events: Report[]; checked: number; scanned: number; failed: number; partial: boolean }
export type Control = { repo: string; iid: number; url: string; action: 'pause' | 'resume' | 'cancel'; until?: number }
export type Timer = { url: string; until: number; note: number; user: number; repo: string; iid: number }
export type TimerState = { timer?: Timer; message?: string }
export type Stats = {
  limit?: LimitNotice
  lastCommand?: 'pause' | 'resume'
  counts: Record<string, number>
  open: number
  resolved: number
  security: number
  risk: string
  checks: string[]
  changeStack: string
  truncated?: boolean
}
export type Activity = { who: string; date: string; body: string; kind: string; url: string }
export type Diff = { file: string; status: string; diff: string; limited: boolean }
export type Review = {
  date: string
  status: string
  findings: Finding[]
  summary: string
  url: string
  stats?: Stats
  activity?: Activity[]
}
export type Scope = 'all' | 'committed' | 'uncommitted'
export type Context = {
  id: string
  branch: string
  base: string
  repo: string
  files: string[]
  username: string
  org: string
  authenticated: boolean
  history: Review[]
  loginError: string
}
export type CapacityData = {
  asOf: string
  rate: number
  used: number
  threshold: number
  history?: string[]
  days?: [string, number, number][]
  log?: string[]
}
export type RepoChoice = { id: string; name: string; label: string }
export type Usage = {
  organization: string
  includedReviews?: {
    state: string
    repository?: string
    remaining?: number
    limit?: number
    rollingWindowMs?: number
    fullCapacityInMs?: number
  }
  billingPeriod?: { state: string; user?: string; reviewsCount?: number; spendCents?: number; resetsAt?: string }
  fetched: number
}
export type Local = Pick<Context, 'id' | 'branch'>
declare module 'orca' {
  interface PluginRequests {
    'cr.control': { input: Control; output: TimerState }
    'cr.timer': { input: {}; output: TimerState }
    'cr.context': { input: { id: string; branch: string; name: string }; output: Context }
    'cr.inbox': { input: { repo: string; branch: string }; output: MR[] }
    'cr.activity': { input: { force: boolean }; output: ReviewUsage }
    'cr.capacity': { input: { paste: string }; output: CapacityData | null }
    'cr.projects': { input: {}; output: RepoChoice[] }
    'cr.usage': { input: { id: string; projectId?: string }; output: Usage }
    'cr.stats': { input: MR; output: Stats }
    'cr.files': { input: MR; output: { rows: Diff[]; more: boolean } }
    'cr.load': { input: MR; output: Review }
    'cr.review': { input: Local & { scope: Scope; base: string }; output: Review }
    'cr.open': { input: Local & { file: string; line: number | null }; output: boolean }
    'cr.send': { input: Local & { terminal: string; text: string }; output: boolean }
    'cr.thread': {
      input: { mr: MR; thread: string; action: 'reply' | 'resolve' | 'reopen'; body: string }
      output: boolean
    }
  }
}
