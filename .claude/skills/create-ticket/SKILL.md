---
name: create-ticket
description: Interactive Jira ticket creation for the Gym Assist project (Jira key GYM). Use it whenever the owner wants a new ticket, story, task or backlog item, or asks to "add", "create", "write up", "refine" or "redesign" a ticket or feature idea, even when they only describe the idea ("I'd like the app to…", "new ticket: …"). It interviews the owner with clickable questions and asks for their own thoughts until the outcome is agreed, lets the owner set the priority, handles images (attached or described in words), shows the full draft for approval, and only then creates or updates the ticket in Jira. Not for a bug the owner reports to be fixed (that follows the bug rule: ticket, investigate, fix) and not for starting work on an existing ticket ("start GYM-107").
---

# Create a ticket with the owner

The owner is the product owner of Gym Assist; you are the developer. A ticket is a contract about **what** the owner wants, written so that later work (Penpot boards, the plan, the code) can't drift from it. The owner's words are often short ("reduce list of exercises"), so the value of this skill is the alignment: turning a short idea into an outcome the owner recognises as theirs, without deciding things on their behalf.

The model for this is GYM-157 ("Modify exercise"): the owner gave one line, Claude asked where it should live, sketched three screens, the owner renamed two labels and asked a question about the sheet, and the approved design went into the ticket word for word.

## When not to use it

- **A bug the owner reports:** the owner's rule is to create a Bug ticket, investigate and fix it, asking first only when the fix is complex or wide. Don't run this interview for it.
- **Starting an existing ticket** ("start GYM-107", "work on GYM-157"): that's CLAUDE.md's "Working on a ticket". Use this skill only when the owner wants to change what a ticket asks for.

## Pace

The owner has said more than once: don't rush them. So:

- One round of questions at a time (at most 4 questions per round). Wait for the answers before the next round.
- Never create, move or start anything in Jira, git or Penpot before the owner approves the draft.
- This skill ends when the ticket exists. It does not start the work, open a branch or draw boards.

## Step 1: Capture the idea

1. Restate the idea in one or two plain sentences, in the owner's terms, so they can see you understood it.
2. Check Jira for an existing ticket on the same thing (`searchJiraIssuesUsingJql`, project GYM, a `text ~` search on the key words, open tickets first; ask only for `fields: ["summary", "status"]` and `maxResults` around 10, because full results are huge). If one exists, say so and ask whether to refine that ticket or create a new one. Refining an existing ticket follows the same steps; at the end you update it instead of creating one.
3. Read what the idea touches, so your questions are informed rather than generic: the relevant part of the spec (`docs/superpowers/specs/2026-10-28-gym-assist-app-design.md`), the screens in `app/`, and CLAUDE.md's MVP and backlog lists. If the idea is something CLAUDE.md lists as backlog or out of scope, say so plainly; the owner may still want it, and that is their call.

## Step 2: Align on the outcome

Ask with `AskUserQuestion`, so every answer is a click. Offer concrete options built from what you read, with your recommendation first and marked "(Recommended)"; open questions ("what should it do?") make the owner do your thinking. Cover only what is still unclear, roughly in this order:

- **Who and why:** the problem it solves for the trainer (this becomes the user story).
- **Where:** which screens or Penpot boards it lives on (use the board names, e.g. `log / choose - search`).
- **Behaviour:** what happens step by step, including the empty, error and "nothing changed" cases.
- **Boundaries:** what it deliberately won't do.
- **Data:** whether it needs new stored data (a schema change needs owner approval later; say so).

For anything with a screen, show a sketch before asking the owner to approve the behaviour: a quick mockup with `mcp__visualize__show_widget` (load `mcp__visualize__read_me` with the `mockup` module first). People react to a picture much faster than to a paragraph. Expect changes: apply them, answer their questions, and show the sketch again if the change is visible.

**Ask for the owner's own thoughts.** Options only cover what you thought of; the owner often has ideas you didn't. After every round of answers and after every sketch, ask in plain text, before the next round: "Anything you'd like to add or change, in your own words? Your ideas on the design are welcome." Then wait for the reply. Treat what they write as direction, not as a detail to fit into your plan: their thoughts can add screens, drop your recommendations or change the whole approach. If they have nothing to add, carry on.

Keep going until the owner approves the outcome. If they answer "Other" with free text, read it just as carefully: it may change the direction, not just the detail.

The usual flow is: round 1 (who, where, behaviour) → their thoughts → sketch → their thoughts and changes → a short round 2 for what's still open → their thoughts → Step 3 → Step 5. For a small change to an existing screen, a few lines describing the layout can replace the sketch.

## Step 3: Type, priority and placement

Ask in one round:

- **Type:** Story (a trainer-facing feature), Task (technical or design work), or Bug (something broken).
- **Priority:** Highest, High, Medium, Low or Lowest. The owner decides; never pick it for them, and don't mark any priority as recommended (Type and Placement can have a recommendation). A question allows 4 options, so offer Highest to Low and mention that Lowest is available through "Other".
- **Placement:** the current or next sprint, or the backlog. Find the sprints with a JQL search such as `project = GYM AND (sprint in openSprints() OR sprint in futureSprints())`, which returns each issue's sprint name and id. New work after the MVP goes under the epic "Stage 3: Backlog after the MVP" (GYM-4), Play Store work under "Stage 4" (GYM-5); if it clearly belongs to another stage epic, ask.

**Refining an existing ticket:** show its current type, priority and placement and ask whether to keep or change them, in the same round. Still no recommended priority.

For a Bug the owner wants written up but not fixed now, also ask what happens, what was expected, how often, and on which build; those go in the ticket.

## Step 4: Images

- **The owner shared an image:** the Jira tools here usually can't upload files, so describe the image in words in the ticket and offer that the owner attaches the file in Jira themselves. If an upload tool is available, attach it in Step 6, after approval. The description in words covers: what it shows, the style (outline, filled, colours), and what it's for. If it's a stock picture or has a watermark, say that it is a reference only and name a free-licence equivalent (e.g. a Material Symbols icon) or "draw it in Penpot".
- **You made a sketch:** a sketch can't be attached, so the approved design goes into the ticket as numbered steps in words, precise enough to redraw it (labels, order of actions, what each tap does). That written design is the contract, not the sketch.
- **No image needed:** say nothing about images.

## Step 5: Draft and approval

Show the whole ticket in the chat exactly as it will be written, using this structure (leave out sections that don't apply):

```
Title: <short, specific, the trainer's words>

**Source:** owner request, <YYYY-MM-DD>. [**Design approved by the owner, <date>.**]

**As a trainer**, I want <what>, so that <why>.

**Where:** <screens / Penpot boards>.

**Design:** (or **Scope:**)
1. <step or element>, with exact labels in quotes
2. ...

**Image:** <attached, or the description in words>

**Out of scope:** <what it won't do; backlog items stay backlog>

**To decide when refining:** <questions left open on purpose>

**Needs owner approval:** <schema change / new library / Penpot boards first / CI>, if any.

Type · Priority · Placement (sprint or backlog) · Parent epic
```

Then ask one clickable question: approve the draft, or change it. Apply changes and show the draft again until it's approved.

## Step 6: Create (or update) in Jira

Only after approval:

1. Create the issue with `createJiraIssue` (project GYM, the chosen type, `priority`, `parent` epic, and `assignToSprint` with the sprint id if it goes into a sprint), or update the existing ticket with `editJiraIssue` when refining (a sprint move goes through `transitionJiraIssue` with `sprintId` or `assignToBacklog`).
2. Add the label `needs-owner` when the work will need the owner's approval at PR time, so it's visible on the board early. CLAUDE.md's "Owner approval" list is the reference: a change to the spec, CLAUDE.md or a product decision; the database schema, the folder layers or a new library; a screen or flow that differs from the approved Penpot design; CI/CD, repo settings or infrastructure.
3. Attach the image only if an upload tool is available.
4. Report the ticket key with its link, its priority and where it went. Then stop: don't start the ticket unless the owner asks.
