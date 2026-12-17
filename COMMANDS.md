# CodeRabbit commands for GitLab

## Save reviews while making fixes

1. Post `@coderabbitai pause` in a new merge request comment. Check for acknowledgment before pushing.
2. Batch your changes and push once. Check **Analytics** for your CLI allowance and the date of the MR snapshot.
3. When ready, post `@coderabbitai resume`. This can review the accumulated changes. Avoid immediately requesting a second review.

## Advanced rate limits

| MR reviews in the last 7 days | Refill per hour |
| --- | ---: |
| 0–49 | 10 |
| 50–59 | 8 |
| 60–69 | 4 |
| 70–79 | 2 |
| 80+ | 1 |

- Advanced uses each developer’s recent MR activity over seven rolling days. At 70 reviews the refill drops to 2/hour. Below 70 it rises to 4/hour or more. At 80+ only one review is available at a time.
- Hourly slots return as earlier reviews age out. There is no fixed reset time. Check the bot’s latest wait estimate before resuming.
- With automatic incremental reviews enabled, three commits pushed together can use one review. Three separate pushes can use three. Pushing during a running review can waste the earlier one.
- A manual review or full review uses one review when it runs. Reopening, rebasing, force-pushing or marking a draft ready can also trigger one.
- A rate-limited push costs zero included reviews. A passing rate-limit check can mean the code was skipped. Unpushed edits do not consume MR reviews.
- Paid continuations use credits. Check your organization’s billing settings. Chat and CLI have separate limits. Analytics shows CLI availability for the selected repository.

See [CodeRabbit rate limits](https://docs.coderabbit.ai/management/rate-limits) and [Chat limits](https://docs.coderabbit.ai/guide/chat#chat-rate-limits).

## Posting commands

Use one plain-text command per comment. Start a new line with the handle, without Markdown backticks. Replace placeholders in angle brackets. A thread reply goes under the relevant finding. Availability depends on permissions, deployment and plan. Try `@coderabbitai help` to see supported commands.

[Official command reference](https://docs.coderabbit.ai/reference/review-commands)

### Reviews

| Copy into GitLab | Location and effects | What it does |
|---|---|---|
| `@coderabbitai pause` | MR · Whole comment | Stop automatic reviews on this MR while you push fixes. |
| `@coderabbitai resume` | MR · Whole comment | Turn automatic reviews back on. Catching up on new commits may use a review. |
| `@coderabbitai review` | MR · 1 review | Ask for an incremental review of new commits, even when automatic reviews are off. |
| `@coderabbitai full review` | MR · 1 review | Review the entire change again. Use when you need a fresh assessment. |
| `@coderabbitai ignore` | MR description | Add this line to skip automatic review. Remove it when ready. As a comment it acts like pause. |
| `@coderabbitai review --use-credits` | MR · May charge | Allow paid usage when included capacity runs out and on-demand credits are enabled. |
| `@coderabbitai review --preview-config` | Draft MR · Whole comment | Test an unmerged CodeRabbit configuration in an isolated full review. |

### Threads

| Copy into GitLab | Location and effects | What it does |
|---|---|---|
| `@coderabbitai resolve` | Thread or MR · Changes status | Reply to close one thread. A top-level comment can close all CodeRabbit threads and may approve the MR. |
| `@coderabbitai track` | Human file thread · CodeRabbit Cloud | Ask the bot to follow a reviewer’s finding across later commits. |
| `@coderabbitai fixed` | Tracked thread · CodeRabbit Cloud | Check new commits against a previously tracked human finding. |
| `@coderabbitai approve` | MR · Changes status | Close CodeRabbit threads and request approval. Author permissions and automatic approval rules apply. |
| `@coderabbitai What test would reproduce this issue?` | Thread · Chat | Ask for context on a finding. Chat has a separate allowance. |

### Changes

| Copy into GitLab | Location and effects | What it does |
|---|---|---|
| `@coderabbitai fix comments` | Thread or MR · Writes code | Ask for a commit fixing one finding in a reply, or open findings in the MR conversation. |
| `@coderabbitai local commit` | Suggestion reply · Writes code | Apply the proposed change to the MR branch. |
| `@coderabbitai generate unit tests` | MR · Can write code | Generate tests for changed code. Delivery depends on settings. |
| `@coderabbitai simplify` | MR · Writes code | Ask CodeRabbit to simplify the changed code. |
| `@coderabbitai resolve merge conflict` | MR · Writes code | Attempt to merge the base branch and commit conflict resolutions. |
| `@coderabbitai /create_issue <description>` | MR · Creates an issue | Open a GitLab issue through your linked account. Requires CodeRabbit Cloud. |
| `@coderabbitai run <recipe name>` | MR · Can write code | Run a configured Finishing Touch recipe. |
| `@coderabbitai evaluate custom finishing touch --name <name> --instructions <text>` | MR · Can write code | Try a Finishing Touch without saving a recipe. |

### Checks

| Copy into GitLab | Location and effects | What it does |
|---|---|---|
| `@coderabbitai run pre-merge checks` | MR | Run configured checks again. |
| `@coderabbitai evaluate custom pre-merge check --instructions <text> --name <name>` | MR | Try a one-off check without editing configuration. |
| `@coderabbitai ignore pre-merge checks` | MR · Overrides checks | Override failing pre-merge checks for CodeRabbit approval. Use only with permission. |
| `@coderabbitai skip post-merge actions` | MR · Changes settings | Clear post-merge actions for this MR. |

### Help

| Copy into GitLab | Location and effects | What it does |
|---|---|---|
| `@coderabbitai help` | MR · Whole comment | List commands available on this MR. |
| `@coderabbitai summary` | MR · Whole comment | Refresh the MR summary. In the description this marks where the summary goes. |
| `@coderabbitai generate sequence diagram` | MR | Draw how the changed components interact. Requires a review summary. |
| `@coderabbitai configuration` | MR · Whole comment | Show the effective settings and where they came from. |
| `@coderabbitai generate configuration` | MR · May open an MR | Propose a configuration file or show the existing settings. |
| `@coderabbitai emit path instructions` | MR · May open an MR | Propose recent file-specific review instructions in a configuration change. |
| `@coderabbitai generate project vocabulary` | MR | List common project terms and acronyms. |
