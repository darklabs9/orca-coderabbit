export const commands: [string, string, string, string][] = [
  ['Reviews', 'pause', 'MR · Whole comment', 'Stop automatic reviews on this MR while you push fixes.'],
  [
    'Reviews',
    'resume',
    'MR · Whole comment',
    'Turn automatic reviews back on. Catching up on new commits may use a review.'
  ],
  [
    'Reviews',
    'review',
    'MR · 1 review',
    'Ask for an incremental review of new commits, even when automatic reviews are off.'
  ],
  ['Reviews', 'full review', 'MR · 1 review', 'Review the entire change again. Use when you need a fresh assessment.'],
  [
    'Reviews',
    'ignore',
    'MR description',
    'Add this line to skip automatic review. Remove it when ready. As a comment it acts like pause.'
  ],
  [
    'Reviews',
    'review --use-credits',
    'MR · May charge',
    'Allow paid usage when included capacity runs out and on-demand credits are enabled.'
  ],
  [
    'Reviews',
    'review --preview-config',
    'Draft MR · Whole comment',
    'Test an unmerged CodeRabbit configuration in an isolated full review.'
  ],
  [
    'Threads',
    'resolve',
    'Thread or MR · Changes status',
    'Reply to close one thread. A top-level comment can close all CodeRabbit threads and may approve the MR.'
  ],
  [
    'Threads',
    'track',
    'Human file thread · CodeRabbit Cloud',
    'Ask the bot to follow a reviewer’s finding across later commits.'
  ],
  [
    'Threads',
    'fixed',
    'Tracked thread · CodeRabbit Cloud',
    'Check new commits against a previously tracked human finding.'
  ],
  [
    'Threads',
    'approve',
    'MR · Changes status',
    'Close CodeRabbit threads and request approval. Author permissions and automatic approval rules apply.'
  ],
  [
    'Threads',
    'What test would reproduce this issue?',
    'Thread · Chat',
    'Ask for context on a finding. Chat has a separate allowance.'
  ],
  [
    'Changes',
    'fix comments',
    'Thread or MR · Writes code',
    'Ask for a commit fixing one finding in a reply, or open findings in the MR conversation.'
  ],
  ['Changes', 'local commit', 'Suggestion reply · Writes code', 'Apply the proposed change to the MR branch.'],
  [
    'Changes',
    'generate unit tests',
    'MR · Can write code',
    'Generate tests for changed code. Delivery depends on settings.'
  ],
  ['Changes', 'simplify', 'MR · Writes code', 'Ask CodeRabbit to simplify the changed code.'],
  [
    'Changes',
    'resolve merge conflict',
    'MR · Writes code',
    'Attempt to merge the base branch and commit conflict resolutions.'
  ],
  [
    'Changes',
    '/create_issue <description>',
    'MR · Creates an issue',
    'Open a GitLab issue through your linked account. Requires CodeRabbit Cloud.'
  ],
  ['Changes', 'run <recipe name>', 'MR · Can write code', 'Run a configured Finishing Touch recipe.'],
  [
    'Changes',
    'evaluate custom finishing touch --name <name> --instructions <text>',
    'MR · Can write code',
    'Try a Finishing Touch without saving a recipe.'
  ],
  ['Checks', 'run pre-merge checks', 'MR', 'Run configured checks again.'],
  [
    'Checks',
    'evaluate custom pre-merge check --instructions <text> --name <name>',
    'MR',
    'Try a one-off check without editing configuration.'
  ],
  [
    'Checks',
    'ignore pre-merge checks',
    'MR · Overrides checks',
    'Override failing pre-merge checks for CodeRabbit approval. Use only with permission.'
  ],
  ['Checks', 'skip post-merge actions', 'MR · Changes settings', 'Clear post-merge actions for this MR.'],
  ['Help', 'help', 'MR · Whole comment', 'List commands available on this MR.'],
  [
    'Help',
    'summary',
    'MR · Whole comment',
    'Refresh the MR summary. In the description this marks where the summary goes.'
  ],
  ['Help', 'generate sequence diagram', 'MR', 'Draw how the changed components interact. Requires a review summary.'],
  ['Help', 'configuration', 'MR · Whole comment', 'Show the effective settings and where they came from.'],
  [
    'Help',
    'generate configuration',
    'MR · May open an MR',
    'Propose a configuration file or show the existing settings.'
  ],
  [
    'Help',
    'emit path instructions',
    'MR · May open an MR',
    'Propose recent file-specific review instructions in a configuration change.'
  ],
  ['Help', 'generate project vocabulary', 'MR', 'List common project terms and acronyms.']
]
export const bands = [
  ['0–49', 10],
  ['50–59', 8],
  ['60–69', 4],
  ['70–79', 2],
  ['80+', 1]
] as const
export const rules = [
  'Advanced uses each developer’s recent MR activity over seven rolling days. At 70 reviews the refill drops to 2/hour. Below 70 it rises to 4/hour or more. At 80+ only one review is available at a time.',
  'Hourly slots return as earlier reviews age out. There is no fixed reset time. Check the bot’s latest wait estimate before resuming.',
  'With automatic incremental reviews enabled, three commits pushed together can use one review. Three separate pushes can use three. Pushing during a running review can waste the earlier one.',
  'A manual review or full review uses one review when it runs. Reopening, rebasing, force-pushing or marking a draft ready can also trigger one.',
  'A rate-limited push costs zero included reviews. A passing rate-limit check can mean the code was skipped. Unpushed edits do not consume MR reviews.',
  'Paid continuations use credits. Check your organization’s billing settings. Chat and CLI have separate limits. Analytics shows CLI availability for the selected repository.'
]
export const commandDocs = 'https://docs.coderabbit.ai/reference/review-commands'
export const rateDocs = 'https://docs.coderabbit.ai/management/rate-limits'
