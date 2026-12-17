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
export type MR = { repo: string; iid: number; title: string; url: string; branch: string; base: string }
export type Review = { date: string; status: string; findings: Finding[]; summary: string; url: string }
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
export type Local = Pick<Context, 'id' | 'branch'>
declare module 'orca' {
  interface PluginRequests {
    'cr.context': { input: { id: string; branch: string; name: string }; output: Context }
    'cr.inbox': { input: { repo: string; branch: string }; output: MR[] }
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
