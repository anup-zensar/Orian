# Orion feature guide

Page-by-page guide to every feature of the Orion demo, what it is for, who can use it and how the features connect. Written from a full check of the app in the browser (all eight demo users, December 2026, after CR-05). Behaviour is defined in [REQUIREMENTS.md](REQUIREMENTS.md); the demo walkthrough is [DEMO_SCRIPT.md](DEMO_SCRIPT.md).

## What Orion is
Orion is the Operate Readiness Agent for Shell Mobility's S&T team. It is a demo web app. It tracks a transition (a project handing over to operations) through seven gates. It checks readiness, drafts messages, validates evidence and proposes actions.

Orion never decides. It drafts and proposes. A permitted person clicks. Outputs are labelled "Orion agent" (AI badge) or "Workflow rule". Every write is logged with an actor type: Human, Workflow rule, Orion agent or System.

**The gates, in order:** SG0 -> SG0-SG2 -> SG3 -> SG4 (AtD) -> SG5 (Hypercare) -> SG6 (AtO) -> Closure.
SG4 and SG6 are approval decisions. SG0, SG0-SG2, SG3 and SG5 are stage reviews. By default only **key deliverables** block a gate. Other open items show as gaps (Admin can switch this).

| Role | What they do |
|---|---|
| OR focal (Asha) | Owns the transition. Creates it, launches the assessment, records every gate decision, requests approvals, sends Orion drafts. |
| PM (Daniel) | Creates transitions, works Business and Technical items, logs defects, edits OCET. |
| Architect (Mei) | Works Technical items, enters OCET inputs, edits and approves the support model. |
| OLM (Sofia) | Approves OCET, support model and gates. Can work Business items. |
| Planner (Tom) | Approves OCET step 1. Otherwise read-only. |
| IRM (Fatima) | Confirms AI tier, works Compliance items, approves gates and exceptions. |
| Leadership (Laura) | Read-only portfolio view. |
| Playbook Admin | Configures the app and runs demo controls. |

---

## Dashboard
**What it is for:** personal landing page with my work and Orion's observations.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| KPI tiles | My open items, pending approvals, transitions I own, decisions in 14 days, critical gaps. Each tile opens a list. Note: "Critical gaps" counts items, the Control tower counts transitions (issue). | Working roles | Transitions, Approvals |
| My work table | My open items with status and due gate. Open goes to the item. | Working roles | Gates tab |
| Orion insights | Facts about gates near a decision, e.g. "1 critical gap/risk open (S45-014 ...) and 2 key deliverables missing". "Draft a chaser" makes a draft. May load empty for 1-2 s. | OR focal, OLM (button); Leadership sees text | Orion drafts, Gaps tab |
| Recent activity | Newest changes with actor type. | All | Audit trail |
| Portfolio summary | One card per portfolio with RAG and readiness. | Leadership | Control tower |

## Control tower
**What it is for:** portfolio view of where things are Red and which decisions come next.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Filter bar | Search, portfolio, region, gate, RAG, type, project type/status, tier. State is in the URL. | All | Transitions register |
| KPI tiles | Active, Red, decisions in 14 days, critical gaps, compliance under 70%. Tiles ignore the RAG filter (issue). | All | Transitions |
| Heatmap | Portfolio by gate, coloured by worst RAG. Click filters the register. | All | Register |
| Readiness by region | Bar chart of average readiness. | All | Same filters |
| Register + Download | Sortable table. CSV and print-to-PDF. | All | Workspace |
| Escalation queue, Decision calendar | Red/Amber ranking; SG4/SG6 decisions for 45 days (reviews not listed, issue). | All | Workspace |
| Orion insights, Operating rhythm | One line per Red/Amber transition; static meeting list. | All | Overview, Gaps |

## Transitions
**What it is for:** the full register and the start of a new transition.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Filters and search | Same filters as Control tower plus Only mine. Search by name, TR id, project id. | All | Control tower links, top-bar search |
| AI / non-AI switch | Full-width switch under the filters: All transitions, AI transitions, Non-AI transitions, each with a count. Works on top of every filter; Download follows it. AI = the type has tiering, an AI profile or eval metrics (Admin). | All | Admin transition types |
| Register, sort, Download | 13 sortable columns, CSV matches the shown rows. Readiness % shows the overall figure only; hover it for Business / Compliance / Technical. | All | Workspace |
| New transition button | Opens intake. Disabled with a reason for read-only roles. | OR focal, PM, Admin | Intake |

## New transition (intake) and scope
**What it is for:** create a transition and confirm which checklists apply.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Intake form | Name, ServiceNow project id, type (Standard / AI / Other), portfolio, region, market, sites, roles, custom fields. Auto-scope panel shows counts. | OR focal, PM, Admin | Scope, header |
| Fetch from ServiceNow (mock) | Pre-fills fields. Empty id does nothing (issue). | Form users | Mock integration |
| Duplicate guard | Warns if the project already has a transition. | Form users | Existing transition |
| Orion plain-words intake | Reads a sentence, email or file and proposes a pre-filled form. Extraction is weak (issue). Nothing is created until a person saves. | Create roles | Intake form |
| AI tiering | Five questions give a proposed tier. OR focal proposes, only IRM confirms. AI transitions only. | OR focal, IRM | Scope, Overview (Risk tier card), SG0 check |
| Scope page | Yes / No / To confirm per golden-set and common item. Locked mandatory items. Tiles lag briefly (issue). | OR focal | Gates |
| Accept all recommendations | Orion proposes Yes/No; one click applies. | OR focal | Audit trail |
| Launch readiness assessment | Creates the checklist items. Disabled until a tier is proposed (AI). | OR focal | Gates, header box |

---

## Transition workspace
**What it is for:** one transition, with a header and 8 tabs: Overview, Gaps, Evidence, Gates, Hypercare, OCET, Support model, Activity (the same for AI transitions; the former Assessment, Conditions and AI playbook tabs are now part of Gates, Gaps and Overview).

**Header (all tabs):** gate stepper (a closed transition shows Closure as "Closed"), overall readiness % (share of the whole checklist done, so it can be low or Red while the gate may go ahead) and RAG (a grey "Closed" chip once closed), the box "Key deliverables at <gate>" (n of m done, what is missing, can the gate go ahead; hidden at Closure and once closed), next decision date (Set date), OR focal, autonomous mode switch.

### Overview
**What it is for:** one-screen summary.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Readiness by lens | Business, Technical, Compliance done counts. | All | Gates (Checklist items, ?lens=) |
| Needs attention and next actions | Workflow-rule list of critical gaps, key deliverables, conditions, risks. Item links open the item on the Gates tab. | All | Gates, OCET, Support model |
| Additional details (Edit) | Custom fields. Changing AtD/AtO date updates next decision. | OR focal, Admin | Header, Control tower |
| Risk tier card (AI types) | Tier, who proposed and confirmed, with a link to tiering. | All | Tiering |
| AI profile (AI types) | Free-text fields (model, data, users) that Orion uses as context. | OR focal | Orion context |
| Recent activity, Gate history | Latest events and decisions. | All | Activity |

### Gaps (page title "Gaps, risks & actions")
**What it is for:** open gaps and missing key deliverables with Orion's next step, the risk register and the actions.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Key deliverable cards | Add evidence, Open OCET or Open support model. Disappear when done. | All see | Evidence, OCET, header box |
| Gap cards | Severity, owner, Orion recommendation (often empty, issue). | All | Actions |
| Create action | Dialog pre-filled from recommendation. | OR focal, PM, Architect, OLM, IRM | Actions table |
| Draft chaser | Orion drafts a reminder to the owner. | OR focal | Orion drafts, Outbox |
| Risk register, Add risk | List and add risks (ID, title, rating, decision). They also show on Overview, Needs attention. | OR focal, IRM | Overview |
| Actions table | Edit and Close; overdue badge. | Action roles | Reminder rule R2 |

### Evidence
**What it is for:** files, links and sign-offs backing items; Orion validates them.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Add evidence | Title, type, item, file, link or text. The item picker hides items that are out of scope; a hint warns when no item is picked. After a validated upload the toast says the next step. | OR focal, PM, Architect, OLM, IRM | Item badges |
| Orion validation | Checks size, type and title/file words. Validated or Rejected with a reason. Never changes item status. | Automatic | Bell, badges |
| Submit again | Reopens the dialog on a rejected row. | Same as add | New evidence row |
| Filters, Download | Search, type, status; download stored file. | All | URL |

### Gates
**What it is for:** per gate: the checklist where item status is set, readiness, Orion assessment, decisions, conditions and approvals. Items open with `?item=<ID>` (old /assessment, /conditions and /ai-playbook links redirect here).

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Gate tabs | One panel per gate (`?gate=`). | All | Stepper |
| Checklist items | The items due at this gate, grouped by lens. Filters: Search, Lens, Status, Only my items, and under More filters Source, Owner, Show excluded items; Clear filters. Filters stay when you switch gate. | All | URL |
| Open items from earlier gates | Current gate only: items due earlier and still open, grouped by gate and lens. | All | Header box |
| Status dropdown | Business/Technical: Not started to Completed, Gap, N/A. Compliance: In review, Compliant, etc. Key deliverables need validated evidence and cannot be N/A. | Per lens role | Header box, Gaps |
| Evidence badges | "Needs evidence" (nothing uploaded), "Evidence attached · mark Completed" (or "· mark Compliant" for Compliance items), "Evidence not validated" (only rejected or waiting evidence), "Evidence attached" on done items. Orion never changes the status; a person does. | All see | Evidence tab |
| Design effectiveness | Compliance items need Yes or N/A here before Compliant. Set it in the expanded row; the badge, toast, Gaps card and the error message all point there. | IRM (also OR focal, OLM) | Readiness check |
| N/A and Gap dialogs | N/A needs a reason; Gap needs severity and note. | Per lens role | Readiness |
| Row menu | Add evidence, Create action, Add condition, Request exception (Compliance items), Dependencies (this item waits for another; Remove in the same dialog), Include again, View audit. All open in place. | OR focal, IRM (conditions, exceptions, dependencies) | Evidence, Approvals |
| Bulk actions | Checkboxes, Set owner, Mark N/A with a reason. | OR focal | Audit trail |
| Readiness check | Verdict, key deliverables missing, other gate checks, critical gaps (info), conditions, carried items, exceptions, eval results. | All | Hypercare, OCET, Support model |
| Close a condition | Close on each open condition in the Readiness card, with a closing note. Closing does not complete the item (a warning says so while it is open). | OR focal, IRM | Closure |
| Request exception, pending exceptions | Request exception from the row menu (Critical Compliance gaps; IRM then CISO/BISO). Pending exceptions show on the card and link to the chain on Approvals. | OR focal, IRM | Approvals |
| Evaluation results (AtD panel, AI types) | Eval metrics with targets for the tier, Import eval results (mock), Pass/Fail. Failing metrics block AtD. | Editors | AtD readiness |
| Orion assessment | Words the verdict and proposes next steps. | All see; OR focal acts | Drafts, OCET |
| Proceed / with conditions / Hold | Stage review at SG0-SG3, SG5. Hold needs a note. | OR focal | Stepper, Gates (conditions) |
| Request approval | Orion drafts to first approver; a person sends. | OR focal | Drafts, Approvals |
| Approve / with conditions / Return | Disabled until the chain is approved. | OR focal | Next gate |
| Record project closure | Needs the closure checks clear (open conditions, actions, defects). In the default mode the "All carried items are done" row is information only. | OR focal | Registers |

### Hypercare
**What it is for:** defect tracker for AtO and Closure.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Log, edit, resolve defect | P1-P4. Open P1/P2 block AtO. Any open defect blocks Closure. | OR focal, PM | Gates other checks |
| No defects - tracker in place | A checkbox; clears the AtO tracker check. | OR focal, PM | SG6 |

### OCET
**What it is for:** five-year operating cost estimate.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Estimate grid, overrides | Lines, growth, year overrides with reason. Summary updates after Save. | OR focal, PM, Architect | Orion explanation |
| Request inputs | Orion drafts one message per owner. | OR focal | Drafts |
| Submit for approval | Needs amounts and a Cost Take Out line. Planner then OLM. No confirm dialog. | OR focal | Approvals, FW-008 |
| Compare, new version | Line-by-line version compare; create draft v3. | All / editors | Version list |

### Support model
**What it is for:** Orion drafts a support model; people review it.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| 1 Inputs, 2 Generate | Confluence link and uploads; mock generation. | OR focal, PM, Architect | Review |
| 3 Review and edit | Edit diagram, contacts, answer questions. Save first. | Editors | Send for review |
| Send for review | Mei then Sofia approve. | Editors | Approvals, FW-035 |
| 4 Export | Generate and download a real 9-slide PPT. | Editors; download also Leadership | Evidence, FW-027..035 |

### Activity
**What it is for:** per-transition audit list.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Event list, actor filter | Human / Workflow rule / Orion agent / System. Wording is raw (issue). | All | Audit trail |

---

## Approvals
**What it is for:** inbox where approvers act in chain order.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Waiting for me / Requested by me / All | Tabs; opens on the first tab that has items. | All; All tab for OR focal and Admin | Bell, Gates |
| Approve / Reject | Optional comment; reject needs one. Only the current step. | Current approver | OCET, support model, gates, exceptions |
| Deep link ?request= | Opens a request in any tab. | All | Gates |

## Orion drafts
**What it is for:** review and send what Orion or a rule drafted.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Draft editor | Edit as text or HTML, Save, Send, Discard. | OR focal | Outbox |
| Filters | Status, transition, kind, source. | All | URL |
| Run reminder engine now | Runs 7 rules; creates drafts. | OR focal, Admin | Reminder rules |

## Outbox
**What it is for:** shows mock emails and Teams cards sent.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Message list, channel filter | One Email and one Teams row per send. | Permitted roles | Drafts |
| Email and Adaptive Card view | Preview with actions disabled, raw JSON. | Same | Sent draft |

## Leadership updates
**What it is for:** Orion drafts a status update; a person sends it.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Generate update | Scope: all, portfolio or transition. SG4 (AtD) and SG6 (AtO) rows say "decision", the other gates "review". | OR focal, Admin | Control tower data |
| Copy, Send | Copy gives no feedback (issue). Send creates an Email in the Outbox. | OR focal, Admin | Outbox, audit |

## Audit trail
**What it is for:** every change with who or what made it.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Filters, expandable diff | Transition, actor type, actor, entity. Raw labels (issue). | Permitted roles | All writes |

## Admin (8 sections, Admin only)
**What it is for:** no-code configuration. Changes apply to new transitions unless noted.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Checklists & items | View 4 checklists, add, edit, deactivate items (key deliverable, evidence, keywords). No delete. | Admin | New transitions |
| Transition types | Name, checklists, tiering/AI/eval switches, required fields. Needs one checklist. | Admin | Intake |
| Portfolios | Add portfolio and golden-set items. | Admin | Intake, scope |
| Forms & dropdowns | Rename, hide, reorder fields; custom fields; ~40 option lists. | Admin | Intake, Overview |
| People & permissions | Add/deactivate people, rename roles, permission matrix with denial reasons. | Admin | Login, tooltips, API 403 |
| Rules & thresholds | Tiering text, Gate rules switch, RAG numbers, reminder rules, approval chains, eval targets. | Admin | Gates, RAG, Approvals |
| Messages | Edit wording of 10 Orion message types. | Admin | Drafts |
| Demo controls | Set today, Fast-forward flagship, Reset. | Admin | Everything |

## Top bar and Orion
**What it is for:** global search, notifications, Orion, user menu.

| Feature | What it does / use | Who | Connected to |
|---|---|---|---|
| Search | Enter opens the register filtered. | All | Transitions |
| Notification bell | Rejected evidence, approval steps, results. Click opens the page. | Each user | Evidence, Approvals |
| Orion panel / chat | Quick actions, Q&A, readiness cards, proposals with Accept / Dismiss, refusals for approve/send/delete. Context chip. | All (Accept per role) | Gates, Drafts, Intake |
| Switch user, Sign out | Switch between 8 demo users. | All | Role views |
| Autonomous mode | Per-transition switch for rule sends. No sends seen in test. Shown on header and drafts banner, not in top bar. | OR focal | Drafts, Outbox |

---

## How the features connect
1. **Evidence to next gate:** Add evidence -> Orion validates or rejects (bell on reject) -> person sets item Completed -> readiness % and header box update -> Gates card turns Ready -> Proceed, or Request approval -> chain approves -> OR focal records decision -> next gate.
2. **OCET:** Request inputs (draft) -> owner saves amount -> Submit -> Planner then OLM approve on Approvals -> FW-008 (and S45-006) Complete by Workflow rule -> header box moves.
3. **Support model:** Inputs -> Generate -> edit -> Send for review -> Architect then OLM approve -> FW-027..035 Complete -> PPT attached as evidence on FW-035.
4. **Gaps to message:** Gaps card -> Draft chaser -> Orion drafts -> edit -> Send -> Outbox (Email and Teams).
5. **Hypercare to AtO:** tracker tick or P1/P2 defects -> Other gate checks at SG6 -> approval -> Closure.
6. **Conditions:** Proceed with conditions -> Gates tab, Readiness card (Open conditions) -> shown at later gates -> closed there with Close before Closure.
7. **Admin to behaviour:** Forms and lists -> intake; Checklists and key flag -> header box and gates; Gate rules switch -> what blocks; RAG numbers -> chips; permissions -> disabled buttons and API 403; Messages -> draft wording.
8. **Audit:** every step above writes an event with its actor type.

## Status of the check
Seven checkers used the app in the browser as all eight demo users on fresh copies: the client test from a new transition to Closed, the full demo storyline, Dashboard, Control tower, Transitions, every workspace tab, Approvals, Orion drafts, Outbox, Leadership updates, Audit trail, all Admin sections, the Orion chat and the role permissions. No blockers and no server errors; only the expected rule refusals (409) appeared. The problems found were fixed (Approvals tabs, Design effectiveness guidance, Closed display, insight wording, texts) and re-checked; the remaining low-risk points are listed in PLAN.md under "Open points (not fixed, low risk)" and marked "(issue)" above.

Not tested: Reset demo data (on the test copies), a real autonomous send, the PDF print dialog, adding a risk, and 3-step approval chains in a live request.
