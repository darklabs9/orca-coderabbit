# CodeRabbit for Orca

An unofficial [Orca](https://orca.dev) sidebar for the [CodeRabbit CLI](https://docs.coderabbit.ai/cli/) and CodeRabbit discussions on self-managed GitLab.

<img src="assets/sidebar.png" alt="Triage cards showing sample GitLab requests and open findings" width="410">

## Install

Use Orca 1.4.260 or later, Git, a current CodeRabbit CLI and an authenticated GitLab CLI. The plugin reads the GitLab host from `GITLAB_HOST` or `glab config get host`. Use the same host as your workspace origin.

```sh
coderabbit auth status
glab config get host
orca plugin install darklabs9/orca-coderabbit
```

Review Orca’s fingerprint and access prompt. Open **CodeRabbit** in the sidebar.

## Review

- **Commands** opens a searchable [GitLab command cheat sheet](COMMANDS.md). Copy one comment at a time. Expand Rate limits for Advanced refill bands and examples. Copying never posts a command.

- **Triage** opens first. Search, switch repositories or filter to actionable requests. Priority is a local approximation. Critical findings map to P1, major findings or failed checks to P2, and other open findings to P3. Security matches the word “security” in the first three lines of a finding. Cards use up to 100 recent notes per request. Select a card to see its overview, file diffs, threads and activity. Viewed files are tracked within the current Files view. Diffs are capped at 100 files, 60,000 characters per file and 240,000 characters overall.
- **Pause reviews** on Triage, Analytics or a merge request lets you choose one open GitLab MR you authored. Confirming posts `@coderabbitai pause` to stop automatic reviews on subsequent pushes. The button highlights recent low availability (zero or one remaining) reported by CodeRabbit on your loaded MRs. Refresh to fetch newer reports. The last command is a request, not proof of bot acknowledgment. Check GitLab if the history is incomplete.
- **Resume reviews** posts `@coderabbitai resume`. This can [trigger a catch-up review](https://docs.coderabbit.ai/reference/review-commands#resume). Default to manual resume or opt into a timer for one hour, one day, seven days, or one minute after a reported wait. [Rolling limits](https://docs.coderabbit.ai/management/rate-limits) can change during a pause. The estimate does not guarantee a free slot.
- **Cancel timer** leaves the MR paused. One timer can run at once. Keep the plugin panel open. The panel checks every 15 seconds. Orca stores the host URL, project, MR and user IDs, command note ID and time privately. On reopening, a timer less than ten minutes late can still run. Older timers, intervening commands, a newer wait, a closed MR or a changed account require manual checks. No automatic retries after an uncertain write. No paid reviews, repository changes or commands on new MRs are scheduled.
- **Analytics** checks GitLab when opened and every five minutes while visible. Use Refresh for an immediate check. The MR card shows the last reported allowance, remaining reviews at that time and any reported retry time. Checked is the last GitLab read. Reported is the note timestamp. An elapsed wait does not confirm a reset.
- **Daily activity** shows CodeRabbit availability notices on your authored MRs in the past 30 days, including merged and closed requests. Select a day or outcome to filter the searchable review log. Expand a request or the refill history to open a source note. Readings are grouped by top-level GitLab namespace. Different contributors and edited or deleted notes can make observed changes and counts differ from account usage. The first and last calendar days are partial. The dashboard percentage is a separate manual snapshot.
- **Coverage** is capped at the 200 most recently updated MRs, the newest 100 notes per MR and 600 notices. Partial reads are flagged. The worker caches project paths, MR numbers, timestamps, note IDs and availability values in private plugin storage by GitLab host and account. It rechecks changed requests, the ten latest requests on refresh and older unchanged requests after a day. It never stores raw note bodies in this cache.
- **MR reviews** has clickable totals for repositories, open requests and threads. Select a severity to find related MRs and open their discussions.
- **CLI and billing** are separate from MR limits. The CLI review rate card reads `coderabbit usage --agent` and shows the repository, available reviews, rolling window and billing period. Refresh it after running reviews. Analytics defaults to the current workspace. When its allowance is unavailable, Analytics checks up to three local Orca projects named like your first listed authored MR and displays only an exact repository match. Select another local project to check its rate without switching workspaces. The picker never changes the target of a local review. [Git platform review rates](https://docs.coderabbit.ai/management/review-usage-dashboard) are separate. Open the live dashboard and paste its refill card to save a timestamped snapshot. The worker stores only numeric values and the import time. An optional local initial snapshot at `~/Library/Application Support/orca-coderabbit/usage.json` follows `CapacityData` in src/protocol.ts. A new paste supersedes that snapshot. No browser cookies or API keys are imported.

- **Local** follows the focused workspace. Pick a base and all, committed or uncommitted tracked changes. Confirming a review runs `coderabbit review --agent` and sends the selected code to CodeRabbit under your account. Normal review limits apply. No extra-credit flag is passed.
- **GitLab reviews** shows current-branch merge requests and up to 40 recent open merge requests you authored. It reads threads started by `coderabbitai` and lets you reply, resolve or reopen them. These actions update GitLab. The date indicates bot activity, not proof of review coverage for the latest commit.
- **Fix with AI** builds an editable prompt from one finding. **Fix all issues** includes open findings and nitpicks. Copy the text or send it to an agent in the matching workspace. Review the prompt before sending. This action does not mark the discussion resolved.
- **Ignore** hides a finding until you refresh or switch reviews. **Show all** includes hidden and resolved items. **History** stores up to five local review results per branch in the plugin’s private storage, subject to size limits.

## Access and limits

The trusted worker runs as your local user. It reads workspace and agent metadata, opens source files and can type into an agent terminal. It uses Git, glab, coderabbit and orca on the host. It does not read terminal output. The panel displays review text and links to GitLab for the full Markdown, images and bot diagnostics. Up to 500 GitLab discussions are read per merge request. Very large results can exceed Orca's message size. Local file and agent actions require the corresponding branch. No changes to `.coderabbit.yaml` are needed.

## Development

```sh
npm ci
orca plugin types . --json
npm run check
orca plugin test . --json
orca plugin check . --json
```

The screenshot uses sample data. This plugin is independent of CodeRabbit and Orca. The [CodeRabbit mark](https://www.coderabbit.ai/press-kit/coderabbit-mark-orange.svg) belongs to CodeRabbit and identifies the integration. The panel adapts CodeRabbit’s web triage and [IDE review controls](https://docs.coderabbit.ai/ide/) for a narrow sidebar. MIT-licensed worker helpers and icons derive from [ablause/orca-github-pull-requests](https://github.com/ablause/orca-github-pull-requests) and [darklabs9/orca-gitlab-merge-requests](https://github.com/darklabs9/orca-gitlab-merge-requests). See [LICENSE](LICENSE) and the vendor licenses in `src/vendor`.
