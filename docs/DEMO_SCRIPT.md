# Orion demo script

Presenter's script for the storyline in `docs/REQUIREMENTS.md` section 13. About **25 minutes** of clicking plus questions
(save 2 minutes by skipping the tiering detail in step 3). Every label below was checked in the running app. Steps 1 to 10 run with the shipped default (CR-05): the Admin setting **Only key deliverables block a gate** is ON, so only missing key deliverables and the fixed checks block a gate. The optional step 11 is the client's own test (one key deliverable per gate, about 12 minutes).
"Fallback" is the one-line recovery if something does not show.

| Step | What | Min |
|---|---|---|
| 1 | Login and dashboard | 2 |
| 2 | Control tower | 2 |
| 3 | New transition from plain words, tier, scope, launch | 5 |
| 4 | Flagship workspace | 2 |
| 5 | "Are we ready for AtD?" and a chaser | 3 |
| 6 | OCET | 3 |
| 7 | Support model and PowerPoint | 3 |
| 8 | Exception and condition | 1 |
| 9 | Fast-forward, "Ready for AtD" request, approval chain, decision | 3 |
| 10 | Leadership update and audit trail | 2 |
| 11 | Client test: one key deliverable per gate (optional) | 12 |

## 0. Before the demo

1. Start the app (Windows: `scripts\dev.ps1`, then open `http://127.0.0.1:5173`; if 5173 is taken, see Troubleshooting). Use Edge or Chrome, window about **1440 x 900**, zoom 100%.
2. If `backend/.env` exists (copy of `backend/.env.example`), check `DEMO_MODE=true`, `AI_MODE=mock`, `MAIL_MODE=mock`; with no file the defaults are the same. Optional: `MOCK_DELAY_MS=0` for a snappier demo.
3. **Reset to a clean seed:** sign in as **Playbook Admin**, click **Admin** in the left navigation, section **Demo controls** (menu inside Admin), card **Reset demo data**: click **Reset demo data**, then confirm **Reset demo data**. (Or stop the API, run `scripts\reset.ps1`, restart.) Reset again before every run.
4. Two small files on the desktop for step 7: `walkthrough.txt` (a few lines of text) and, optional, `landscape.png` (any image).
5. Sign in as **Asha Menon**. Switch user any time: top-right **user menu -> Switch user -> name**. Users: Asha Menon (OR focal), Fatima Khan (IRM), Mei Lin (Architect), Tom Becker (Planner), Sofia Garcia (OLM), Playbook Admin (Admin). Standby: Daniel Brooks (PM), Laura Evans (Leadership). The login page lists these eight people, one per role.
6. Left navigation: Dashboard, Control tower, Transitions, Approvals, Audit trail, and, only when the signed-in role has the permission, Orion drafts, Outbox, Leadership updates and Admin (Admin only). Roles without the permission do not see those items. There is no separate "New transition" or "Support models" item: start a transition with the button on the **Transitions** page (or from Orion), and open the support model from the transition's **Support model** tab. The **Orion** button in the top bar opens the Orion panel on the right. Leave the **Autonomous mode** switch in a transition header off.

Say early and repeat at the end:
1. One place for every transition: checklists, gaps, evidence, gates, approvals, history.
2. Two kinds of automation: a **Workflow rule** is deterministic (RAG, readiness, completing linked items); the **Orion agent** (AI badge) drafts and recommends.
3. **Orion recommends and drafts. People decide.**
4. Every change is audited: Human, Workflow rule, Orion agent or System.

---

## 1. Login and dashboard (2 min)

**Signed in:** Asha Menon. **Page:** `/login`, then `/`.

1. Login page ("Demo login – pick a user, no password", below the **Sign in with Microsoft** button, which is only a placeholder for single sign-on): click **Asha Menon**.
2. Dashboard: KPI tiles (My open items, My pending approvals, Transitions I own, Decisions due in 14 days, Critical gaps/risks), **My work**, **Orion insights** (AI badge), **Recent activity**.
3. In **Orion insights**, on "Mobility Knowledge Agent: SG4 (AtD) in 21 days, 1 critical gap/risk open (S45-014 Agent / Use Case has undergone red-teaming exercise) and 2 key deliverables missing. Draft a chaser?" click **Draft a chaser** (the buttons read **Draft a chaser**, then **Open gaps**). The wording says "open", not "blocked by", because with the default setting a critical gap does not block the gate (CR-05); the two missing key deliverables (FW-008, FW-035) are what block AtD, see step 5. With the Admin switch OFF the text reads "..., blocked by 1 critical gap/risk (...)". A toast says "Chaser drafted" with **Open drafts**. Do not send it; you will ignore or discard it later.
4. Optional: switch to **Laura Evans** (Leadership) to show portfolio tiles, then back to Asha.

Notice: her work, decisions due, Orion's observations; **Recent activity** reads as short sentences, newest first.
Fallback: if no insight shows, skip the chaser; step 5 drafts one anyway.

## 2. Control tower (2 min)

**Signed in:** Asha Menon. **Page:** `/control-tower`.

1. Click **Control tower**. Show the KPI tiles, **Portfolio × gate readiness heatmap** (all six portfolios, all six gates plus Closure; R/A/G legend, counts only), **Readiness by region** (all five regions) and the **Transition register** below them. KPI tiles open **Transitions** with the same filters in the URL. The register filter bar has two rows: row 1 Search, Portfolio, Region, Current gate, RAG; row 2 Transition type, Project type, Project status, Application tier.
2. In the heatmap click the red cell (count 1) in the **Retail Site Systems** row under **SG4 (AtD)**. The **Transition register** on the same page filters to that cell. Click the chip next to the register title ("Retail Site Systems at SG4 (AtD)") to show all rows again.
3. In the filtered register: **Forecourt POS refresh** is **Red**, 3 critical gaps/risks, decision in 4 days.
4. Scroll to **Escalation queue**, **Decision calendar (next 45 days)** and **Orion: control tower insights**.

Notice: RAG is computed, nobody types it in. Fallback: open **Transitions** and use the portfolio filter.

## 3. New transition from plain words (5 min)

**Signed in:** Asha Menon, then Fatima Khan, then Asha. **Pages:** Orion panel, `/transitions/new`, `.../tiering`, `.../scope`.

**3a. Orion (1.5 min)**
1. Click **Orion** in the top bar. Panel: "How can Orion help?", seven quick actions (on the welcome screen only; after the first message they collapse into a compact **Quick actions** menu), "Try saying", footer "Orion recommends and drafts. People decide."
2. Optional two lines of Orion Q&A: type `who owns S45-014` (Orion answers in sentences, for example "S45-014 ... is owned by Fatima Khan (IRM) on Mobility Knowledge Agent (TR-0001)", one per transition that has the item). Type `chase the owner of S3-019`: with no transition open, a small card **Draft owner reminders** asks you to pick the **Transition** (then **Draft reminders**). Say: "It asks instead of guessing."
3. In the box "Ask Orion, or describe what you need (Enter to send)" type and press Enter:
   `New AI Transition for PRJ0052210, Retail Site Systems, UK, architect Mei`
4. Orion answers "I found 5 of 6 required fields. Review the card, then click Open pre-filled form", with a **Start transition: SMSM Photo Capture** card. Each value has a source tag (ServiceNow, Your text, You (default)). Say: "Nothing exists yet." Click **Open pre-filled form** (or **Dismiss**).

**3b. Check and create (1 min)**
1. `/transitions/new` (also reachable from the **New transition** button on the **Transitions** page) opens with "Pre-filled by Orion from your description - check and create". Close the Orion panel (X) for room. Orion-filled fields carry an AI mark.
2. Check **Solution / transition name** (SMSM Photo Capture), **Transition type** (AI Transition; the ServiceNow **Project type** is shown separately), **Mobility landscape category (portfolio)** (Retail Site Systems), **Market / country** (UK), **Architect** (Mei Lin).
3. Fill what Orion could not find: under **In-scope sites (Site ID + Site key)** row 1 `UK-1001` / `KEY-A1`; **Add site**; row 2 `UK-1002` / `KEY-B2`. Optionally set the **AtD date (SG4)** and **AtO date (SG6)**: the next decision date is worked out from them (AtD date until SG4, then the AtO date). There are no Audience, Write actions, Sensitive data or Target gate fields any more; the tier questions are asked on the tiering page.
4. Click **Create transition**. You land on the tiering page.
5. Duplicate guard (optional, 30 s): ask Orion the same sentence again. The card now shows an orange warning "TR-00xx already exists for PRJ0052210 - open it, or confirm to create a second transition". If you fill the form and click **Create transition**, a dialog "A transition already exists for this ServiceNow project" offers **Open TR-00xx**, **Create anyway**, **Cancel**. Click **Cancel**.

**3c. Tier with the IRM (1 min)**
1. The tiering page shows the questions and the proposed tier side by side (no tabs, no Next step). Answer **TQ4 = Yes** and leave the others unanswered (unanswered counts as No).
2. **Proposed tier (live)** shows **Tier 2** with the reasons. Click **Propose tier 2**. Banner: "Tier 2 proposed – waiting for IRM confirmation."
3. **Switch user -> Fatima Khan**, **Transitions** -> open the new row (SMSM Photo Capture) -> click the **Confirm scope and launch** link -> the **Open tiering** link (or type `/transitions/TR-00xx/tiering`) -> click **Confirm tier**. Then **Switch user -> Asha Menon**.
4. Say: "The rule proposes, only the IRM confirms." (Transition types without tiering skip this page: the tiering link redirects to scope.)

**3d. Scope and launch (1.5 min)**
1. Click the **Continue to scope** button. Show the locked mandatory Retail site item; "To confirm" rows await a decision.
2. In **Orion agent - recommended applicability** click **Accept all recommendations**, then **Launch readiness assessment**.
3. Counts: **Framework 72**, **AI Playbook 208** (8 excluded by tier), **Golden set 5** (after Accept all; 1 before), **Common 2**, **Total applicable 286**.

Notice: a 286-item assessment is assembled in seconds. Words, a pasted e-mail or an uploaded document all work the same way: Orion proposes, a person confirms.
Fallback: if Orion misreads the sentence, click **Paste an email or description**, paste it, click **Read this**; or fill `/transitions/new` by hand.

## 4. Flagship workspace (2 min)

**Signed in:** Asha Menon. **Page:** `/transitions/TR-0001/overview`.

1. **Transitions**, search `Mobility`, open **Mobility Knowledge Agent** (TR-0001; AI Transition, GCC, Tier 2, gate AtD).
2. Header: gate stepper, **Overall readiness at AtD**, **Next decision**, OR focal, **Autonomous mode** switch (leave off), **Ask Orion**, and the red box **Key deliverables at SG4 (AtD)** reading "1 of 3 done", "FW-008, FW-035 missing" and "SG4 (AtD) cannot go ahead yet" (click it to open the Gates tab). Say: "Three key deliverables are due at AtD: the OCET, the support model and the IRM sign-off. One is done." Tabs: Overview, Gaps, Evidence, Gates, Hypercare, OCET, Support model, Activity (8 tabs, the same for AI transitions; tabs that do not fit are in a **...** menu). The checklist, the conditions and the AI evaluation results are all inside **Gates**. **Overview** shows **Readiness % at <gate>** by lens (Business = PM, Technical = PM and Architect, Compliance = IRM) and one **Needs attention & next actions** card: in red the critical gaps, key deliverables, open conditions, pending exceptions and risks, then the other open items to reach the next gate, grouped by lens, each linking to the item on the **Gates** tab (read-only; Workflow rule), the five latest activity rows and a one-line gate summary.
3. **Overview**, below the lens cards, shows the **Risk tier** card (Tier 2 Confirmed) and the **AI profile** card (AI types only). Open the **Gates** tab (the AtD panel is selected): **Checklist items** shows "<n> items due at this gate" with the table ID, Item, Lens, Owner, Status and a row menu, and the group **Open items from earlier gates (n)** below it. Show the **Lens** filter and the **Search**, **Status** and **Only my items** controls (**Source**, **Owner** and **Show excluded items** are behind **More filters**); expand an item to see Item, Description, Detail, Evidence (count), Last updated, Category, Note and Linked module (Compliance items also show the **Design effectiveness** select), and point at the source badge in **Last updated** (all **System** on a clean seed); **Workflow rule** appears after step 6 and **Human** when someone edits an item.
4. Still in the **Gates** tab, AtD panel, card **Evaluation results**: it already holds results (clicking **Import eval results (mock)** only refreshes them). Two metrics fail: hallucination 3.1% (target at most 2%) and prompt-injection resistance 84% (at least 90%).

Fallback: if the evaluation table is empty, click **Import eval results (mock)** again.

## 5. "Are we ready for AtD?" and a chaser (3 min)

**Signed in:** Asha Menon. **Pages:** Orion panel, `/transitions/TR-0001/gates`, `/transitions/TR-0001/gaps`, `/drafts`, `/outbox`.

1. Open the Orion panel on the flagship (context chip "TR-0001"). Click **Assess gate readiness**: **Transition** and **Gate** are pre-filled (AtD). Click **Assess readiness**.
2. Orion answers **Not ready for SG4 (AtD)**. Open the **Gates** tab (one tab per gate: **Gate 1** to **Gate 6**, then **Closure**; the current gate is selected; no Show or Hide buttons): **Readiness check** says the same.
3. Walk the sections. With the default setting only key deliverables block, so the card says so: **Key deliverables missing** comes first (FW-008 OCET and FW-035 support model, each with the reason "Key deliverable missing" and the link **Open OCET** / **Open support model**, because these two are completed by the OCET approval and the support-model agreement, not by uploading evidence; other key deliverables show **Add evidence**), then **Blocking items** (the two failed eval metrics EV-03 Hallucination rate and EV-12 Prompt-injection resistance; the key items are not repeated), then **Critical gaps/risks** (S45-014 only) with the line "These show as gaps. They do not block the gate in this mode.", **Open conditions** (CON-001) and **Pending exceptions** (EX-01) as information, then **Evaluation results**. Warnings include "57 other open item(s) due by SG4 (AtD) are not done - they show as gaps and do not block". Read **Orion assessment** ("4 items block approval: FW-008 ...; FW-035 ...; EV-03 ... (+1 more) ...") and its recommended next step "Open OCET to unblock FW-008".
4. Say: "In the full rules every open item blocked. The client asked for one key deliverable per gate, so now only these three things decide AtD." (To show the old behaviour switch the setting OFF in Admin, see step 11.)
5. Open the **Gaps** tab: FW-008 and FW-035 show as red cards **Key deliverable missing · In progress** and **Key deliverable missing · Gap**, with owner and "Due at SG4 (AtD)" (each key card first says the next step, e.g. "Completes automatically when the OCET is approved." on FW-008 and "Completes automatically when the support model is agreed." on FW-035; below it Orion's recommendation, A-138). On the FW-035 card click **Draft chaser**. You land on **Orion drafts** with the newest draft open. Ignore the older identical draft from step 1 (or click **Discard** on it).
6. Click **Edit as text**, change the **Subject**, click **Save changes** ("Draft saved"), then **Send**. Toast "Sent via email and Teams" with **View in Outbox**.
7. **Outbox**: one **Email** row and one **Teams** row. Open the Teams row to show the Adaptive Card.

Notice: the verdict is a rule; Orion words it and proposes the next step. Nothing leaves without a human click ("Assistive mode" banner).
Fallback: if the **Draft chaser** button is missing, it is enabled for the OR focal only; make sure you are Asha.

## 6. OCET (3 min)

**Signed in:** Asha Menon -> Mei Lin -> Asha -> Tom Becker -> Sofia Garcia. **Pages:** `/transitions/TR-0001/ocet`, `/approvals`.

1. As Asha open tab **OCET**: **Currency**, **Start year**, **Horizon**, **Version** ("v2 (Inputs pending)"), **Approval chain** Planner -> OLM. Show the per-year table at the top (**Total cost**, **of which Mobility SOM**, **Cost take-out (CTO)**, **Net cost**, plus the 5-year totals), then the **Estimate** card: the grid columns run **Application**, **Support cost owner**, **Support cost category**, what the cost includes, vendor, pricing basis, base amount, growth, overrides, source of cost, input status, then the years (it scrolls sideways inside its card); each line has **Application**, **Support cost owner** (Project, ET SOM, Mobility SOM, Other) and **Support cost category** (the 11 categories of the client's tracker), the year columns and the charts (cloud 100k at 10% a year: 146.4k in year 5).
2. Point at the **CTO - retire legacy knowledge base licences** line (category **Cost Take Out**, badge "Saving - subtracted from cost"): "Without a CTO line the OCET cannot be submitted - the operate team does not approve a project without one." Then point at the **Monitoring tool subscription** line with no base amount: "No number is guessed. Missing stays missing."
3. Click **Request inputs**. Dialog lists the missing line; click **Request inputs (1)**. Toast "Orion prepared 1 draft. Nothing is sent until you review it." Click **Open drafts**, open the draft, click **Send**.
4. **Switch user -> Mei Lin**, flagship, tab **OCET**: in the monitoring line's **Base amount** type `10000`, click **Save**.
5. **Switch user -> Asha Menon**, tab **OCET**, click **Submit for approval**.
6. **Switch user -> Tom Becker**, **Approvals** (opens on the first tab that has items; use tab **Waiting for me**): click **Approve**, confirm **Approve**.
7. **Switch user -> Sofia Garcia**, **Approvals**: **Approve**, confirm. OCET shows **Approved**.
8. Flagship **Gates** tab, AtD panel, **Checklist items**: **FW-008** and **S45-006** are **Completed** with the badge **Workflow rule**.

Notice: the projection is arithmetic in a rule, not AI. Approval completed two checklist items by rule; nobody ticked them.
Fallback: if **Submit for approval** is disabled, hover it; the base amount was not saved.

## 7. Support model and PowerPoint (3 min)

**Signed in:** Asha Menon -> Mei Lin -> Sofia Garcia -> Asha. **Pages:** `/transitions/TR-0001/support-model`, `/approvals`.

1. As Asha open tab **Support model**: one page with four sections headed **1. Inputs**, **2. Generate**, **3. Review and edit**, **4. Export** (no sub-tabs). Once a model exists, Inputs and Generate collapse behind an **Expand** button.
2. **1. Inputs**: in **Confluence / Atlassian link**, **Page URL**, paste `https://example.atlassian.net/wiki/spaces/VOC/pages/1` (the word "voc" selects the Medallia VOC landscape). Under **Uploads** click **Choose files** for "Walkthrough recording or transcript" and pick `walkthrough.txt`. Click **Save inputs**.
3. **2. Generate**: click **Generate support model**. The model appears in section 3 (a Medallia VOC landscape).
4. **Review and edit**: click a node and rename it. Scroll to **Open questions**: the questions have an answer box (accessible name **Answer to question 1**, placeholder "Answer (optional)"). Type an answer into the first one, for example `KPMG runs L2, Medallia runs L3`. The question shows an **Answered** badge; click **Save** (the indicator reads Saved).
5. Click **Send for review**. Status: In review.
6. **Switch user -> Mei Lin**: **Approvals** -> **Waiting for me** -> **Approve** (confirm). **Switch user -> Sofia Garcia**: same. Status **Agreed**.
7. **Switch user -> Asha Menon**, support model tab, **4. Export**: **Generate PPT**, then **Download PPT**. The deck has 9 slides (title, landscape, support flow, contacts and SLA, open questions and sources, incident support flow, user access management flow, support scenarios and teams, environments and monitoring); the open questions slide shows the answer you typed. On the flagship's **Evidence** tab the seeded rows already show Orion-validated evidence for its key deliverables (FW-001, FW-005, FW-007, FW-017, FW-021). Show **FW-035**: the PPT is attached; support-model items are Completed. Optional: upload a tiny or off-topic file against a key deliverable; Orion rejects it, a toast shows the reason and the submitter gets a bell notification (no email); **Submit again** retries.

Notice: today this is a manual slide after a walkthrough call; here Orion drafts it and a person reviews every node. The generator is a mock; the PPT export is real.
Fallback: no PowerPoint on the machine: show the **Linked items** list on the Export step instead.

## 8. Exception and condition (1 min, optional governance step)

This step no longer unblocks AtD (the exception and the condition show as information in key-only mode). Keep it to show the exception route and that closing a condition does not complete an item; skip it if you are short of time.

**Signed in:** Fatima Khan, then Asha Menon. **Pages:** `/approvals`, `/transitions/TR-0001/conditions`.

1. **Switch user -> Fatima Khan**, **Approvals**, tab **Waiting for me**: exception **EX-01** (red-teaming scope proportionate to Tier 2), chain IRM review then CISO/BISO. Click **Approve** (confirm), then **Approve as CISO/BISO (mock)** and confirm **Approve** again. Say: "In production this routes to the real approver."
2. **Switch user -> Asha Menon**, flagship **Gates** tab, AtD panel: EX-01 is no longer listed under **Pending exceptions** on the Readiness card (it is **Approved**). Under **Open conditions** on the CON-001 row click **Close**, type a **Closing note** ("Stress test evidence uploaded"), click **Close condition**. If the item S3-019 is still open, the dialog first shows a warning bar "S3-019 is still <status>. Closing the condition does not complete the item." (CR-05); say: "Closing a condition is a promise kept, not a done item."

Fallback: if **Close** is disabled, hover it for the reason; make sure you are Asha.

## 9. Fast-forward, "Ready for AtD" request, decision (3 min)

**Signed in:** Playbook Admin -> Asha Menon -> Sofia Garcia -> Fatima Khan -> Asha Menon. **Pages:** `/admin`, `/drafts`, `/approvals`, `/transitions/TR-0001/gates`.

Say first: "This click is a demo shortcut for weeks of routine work." It only gives **Ready** after steps 6 and 7: on a clean seed the flagship stays **Not ready** until the OCET (FW-008) and the support model (FW-035) are done, because fast-forward never completes items linked to those workflows. It also re-imports eval results with all metrics passing, which clears EV-03 and EV-12. Step 8 (EX-01, CON-001) is not needed any more: the pending exception and the open condition are only warnings (CR-05, A-129).

1. **Switch user -> Playbook Admin**, **Admin**, section **Demo controls**, card **Fast-forward flagship**: click **Fast-forward flagship**, confirm **Fast-forward**.
2. The green message shows items completed, items left open, eval metrics passing, "Readiness: Ready." and: Orion (rule R4) drafted "Ready for SG4 (AtD) - request OLM approval" with a link **Open Orion drafts**. (Click **Open TR-0001 gates tab** to show **Readiness check: Ready for AtD**.)
3. **Switch user -> Asha Menon**, **Orion drafts** (it opens on **Needs review (Draft)**; Kind and Source are behind **More filters**). The draft (Kind "Approval request", Source "Workflow rule R4") is the approval request itself: **To** Sofia Garcia (the OLM, first approver), **Cc** Asha. Click it, review, click **Send**.
4. **Outbox**: at the top, the **Email** to Sofia (cc Asha) and the Teams card "Agreement to Deploy for Mobility Knowledge Agent needs your approval (step 1)". Older rows are the approval notifications from steps 6 to 8.
5. **Switch user -> Sofia Garcia**, **Approvals** -> **Waiting for me** -> **Approve** (confirm). **Switch user -> Fatima Khan**: same for step 2.
6. **Switch user -> Asha Menon**, flagship **Gates** tab: in the AtD panel click **Approve**, then **Record: Approve** (add a **Note** if you like; no condition is needed, CON-001 stays open and is carried on). The gate moves to SG5 (Hypercare). The header box now reads **Key deliverables at SG5 (Hypercare)** with 0 of 1 done and "FW-060 missing" (the hypercare exit criteria / issue tracker item is the next key deliverable).
7. The header **Next decision** now shows the AtO date from the intake: seeded 120 days after today, so **30 Mar 2027** only when the demo clock is 30 Nov 2026 (Admin -> Demo controls -> **Set today**); with no override the app uses the real date (on 7 Dec 2026 it shows 6 Apr 2027). ("Set date" appears only when a transition has no AtO date; Orion never invents a date).

Notice: sending the draft started the chain; the OLM got one e-mail and one actionable card. Orion could not click any approval. Teams preview is not built (Fallback for the card: open the Teams row in the Outbox).
Fallback: if no R4 draft appears, open **Orion drafts** and click **Run reminder engine now** (the single reminder line shows the last run; duplicates are skipped). If fast-forward says "Not ready", finish steps 6 and 7 first (OCET approved, support model agreed).

## 10. Leadership update and audit trail (2 min)

**Signed in:** Asha Menon. **Pages:** `/leadership-updates`, `/audit`.

1. **Leadership updates** (shown to roles with the permission) -> **Generate update**. Dialog: **Scope** = One portfolio, **Portfolio** = GCC, **Generate**.
2. Show the update (Orion agent badge): headline with "AtD approved for Mobility Knowledge Agent", status by portfolio, top risks, wins. **Copy to clipboard** works.
3. Click **Send**, keep the **Recipients**, click **Send**. Toast "Leadership update sent via email and Teams" with **View in Outbox**.
4. **Audit trail**: set **Transition** to TR-0001; use **Actor type** (Entity and From/To are behind **More filters**). Show **Human** (tier, approvals, decision), **Workflow rule** (linked items completed), **Orion agent** (drafts), **System** (seed, fast-forward). Expand a row for before and after.
5. Close: "Orion drafted, people decided, and you can prove it."

Fallback: **Dashboard -> Recent activity** shows the same story as sentences.

---

## 11. Client test: one key deliverable per gate (optional, 12 min)

The client's request (CR-05): every stage gate (SG0 to SG6) has at least one key deliverable (Closure has no checklist items, so it has none), and with the default setting only those (plus the fixed checks) decide whether a gate can go ahead. Use a fresh **Standard Transition** (no tiering) so nothing is pre-filled. Key deliverables per gate: SG0 FW-001, FW-007; SG2 FW-005, FW-006, FW-012; SG3 FW-017, FW-021; SG4 (AtD) FW-008, FW-014, FW-035; SG5 (Hypercare) FW-060; SG6 (AtO) FW-070. The three Compliance ones (FW-012, FW-014, FW-070) are completed by the IRM, Fatima Khan (the OLM and the OR focal may also set Compliance statuses, A-106; the PM, Architect and Planner may not); they are done with the status **Compliant**, which the API refuses (409) until **Design effectiveness** is Yes or N/A: Fatima expands the item row in the **Checklist items** list of the **Gates** tab (the select is in the expanded row only, not on the Readiness card), sets **Design effectiveness = Yes**, then sets the status **Compliant**. The other key deliverables are completed by the OR focal, Asha Menon (the PM, Architect and OLM may also set Business/Technical statuses). Evidence can be uploaded by Asha, Fatima, the PM, the Architect or the OLM.

**Signed in:** Asha Menon, Fatima Khan, Mei Lin, Tom Becker, Sofia Garcia. **Pages:** `/transitions/new`, the new transition's Gates, Evidence, OCET, Support model and Hypercare tabs, `/approvals`.

**11a. Create (1 min).** As Asha: **Transitions** -> **New transition**, **Transition type** = Standard Transition, fill name, portfolio, **Region** (required), market, **Create transition**, then on the scope page **Launch readiness assessment**. The header box reads **Key deliverables at SG0**, "0 of 2 done", "FW-001, FW-007 missing", "SG0 cannot go ahead yet". The Gaps tab lists both as **Key deliverable missing**.

**11b. One gate, step by step (SG0 as the example, 2 min).**
1. **Gates** tab, gate **SG0**: under **Key deliverables missing** click **Add evidence** on FW-001. The Evidence tab opens with the item pre-selected. Upload any file of at least 100 bytes (a short text file) and name it for the item, for example `IP signed`. Orion validates it; the toast says "Orion validated ..." and "Next: set FW-001 to Completed (Gates tab)." The row now shows "Evidence attached · mark Completed" (for a Compliance item such as FW-012 it reads "mark Compliant" with the Design effectiveness hint). (FW-008 OCET and FW-035 support model complete by themselves when the OCET is approved / the support model is agreed, so their rows show **Open OCET** / **Open support model** instead.)
2. Set the status of FW-001 to **Completed** (Status dropdown on the row). The header box reads "1 of 2 done".
3. Repeat for FW-007 (title for example `Initial cost estimate`). The box turns green "2 of 2 done", "SG0 can go ahead".
4. In the SG0 panel click **Proceed**, then **Record: Proceed** with no note and no condition. The transition moves to SG0-SG2 even though other items are still open (they show as gaps and as a warning "<n> other open item(s) ... do not block"). The decision panel says "Conditions are optional - add them only for items you want to track."
5. Optional proof: a 1-byte file or `ship.txt` for a key deliverable gives **Evidence rejected** in the upload result with "Try a title or file name with: ..." and **Submit again**; the title `IP signed` works because Orion accepts 2-letter keywords such as IP.

**11c. The other gates.**

| Gate | Key deliverables and evidence titles to try | Who completes | Who records |
|---|---|---|---|
| SG0-SG2 | FW-005 `SAD HLD solution architecture`, FW-006 `Architect sign-off walkthrough`, FW-012 `PIRA impact assessment` | Asha (FW-005, FW-006); **Fatima** sets **Design effectiveness = Yes** (Gates tab, Checklist items, expanded row), then FW-012 **Compliant** | Asha: **Proceed** |
| SG3 | FW-017 `Test strategy and plan`, FW-021 `SIT test report` | Asha | Asha: **Proceed** (no IRM attestation at SG3) |
| SG4 (AtD) | FW-014 `IRM sign-off` (Fatima completes: Design effectiveness = Yes first, then **Compliant**); FW-008 and FW-035 only through the OCET and the support model | Asha, Fatima, then the workflows below | Asha asks approval, Sofia then Fatima approve, Asha: **Approve** |
| SG5 (Hypercare) | FW-060 (title: "Hypercare Exit Criteria/ATD success criteria (non-negotiables) - Identification of all pending issues, defects and change requests along with their status"); any evidence title with a matching word works, for example `Hypercare issue tracker` | Asha | Asha: **Proceed** |
| SG6 (AtO) | FW-070 `IRM final sign-off` | Fatima sets **Design effectiveness = Yes**, then **Compliant** | Asha asks approval, Fatima then Sofia approve, Asha: **Approve** |
| Closure | none | - | Asha: **Record project closure** (**Close**) |

- **AtD detail:** FW-008 and FW-035 are completed by rule, never by hand. Do them as in steps 6 and 7 on the new transition: **OCET** tab (lines with amounts and one Cost Take Out saving line, Asha **Submit for approval**, **Tom Becker** then **Sofia Garcia** approve) and **Support model** tab (inputs, **Generate support model**, **Send for review**, **Mei Lin** then **Sofia Garcia** approve). To save time, narrate this part and show the finished result on the flagship. When the box reads "3 of 3 done", Asha uses the **Request approval** button on the readiness card, sends the Orion draft (as in step 9), **Sofia Garcia** approves, **Fatima Khan** approves, and Asha records **Approve**. Evaluation results (Gates tab, AtD panel) do not apply to a Standard Transition.
- **AtO detail:** besides FW-070 the fixed AtO checks still apply: OCET Approved and support model Agreed (done at AtD), no open P1/P2 hypercare defect, and the tracker confirmed: on the **Hypercare** tab tick the checkbox **No defects - tracker in place** (as Asha; wait for it to stay ticked, it updates after the server round trip) before asking for approval. Open P1/P2 defects and a missing tracker block **AtO**; any open defect blocks **Closure**. If one is still missing the decision dialog lists the reason.
- **Closure:** the closure panel checklist (UD-002 to UD-004) must be clear; the row "All carried items are done" is information only in key-only mode. Asha records **Close**; the transition shows a neutral **Closed** chip (no RAG) and the stepper shows Closure as done.

Say: "One key deliverable per gate was enough to move the transition from start to Closure, without a single condition. Every other open item stayed visible as a gap."

**11d. Show the full rules (1 min).** **Switch user -> Playbook Admin**, **Admin**, section **Rules & thresholds**, accordion **Gate rules**: switch **Only key deliverables block a gate** OFF and click save (toast "Saved - applies immediately"). Open the flagship **Gates** tab: every open item due by AtD is a blocker again and **Proceed with conditions** needs a condition for each ("Add one condition for each open item."). Switch it ON again and save before the next run. (**Reset demo data** also restores the shipped default.)

Notice: the setting is a rule, not AI; it is audited like any threshold change. Fallback: if a decision button is disabled, hover it for the reason (for example "Key deliverable missing: <title>" or "Approval has not been requested yet").

---

## When asked

- **Is the AI real?** Not in this demo: a deterministic mock (templates filled with real data, keyword intents, field extraction). Same input, same output. Azure OpenAI or AI Foundry plugs in behind the same interface; tiering, readiness, RAG, approvals and OCET maths stay plain code with tests.
- **Are the integrations real?** No: ServiceNow, Confluence, SharePoint, Graph mail, the Teams bot and transcription are mocks. The Outbox shows the e-mail and card that would go out. Mapping: README section 4. The PPT export is real.
- **Can Orion approve or change a status?** No. It drafts and proposes; a proposal runs only when a permitted person accepts it, as that person, audited as Human. Except evidence: the Orion agent validates or rejects submitted evidence automatically (client decision, review 2); a person decides everything else.
- **Is the data real?** No, all synthetic. **Sign-in?** Demo login now; Entra ID single sign-on in production.

## Troubleshooting

- **Port 5173 in use:** `scripts\dev.ps1 -WebPort 5174`, open that port, and set `APP_BASE_URL=http://127.0.0.1:5174` in `backend/.env` so links in e-mails and cards match.
- **Blank page or odd data:** reload; if still wrong, reset (step 0.3) and sign in again.
- **Menu item missing:** Orion drafts, Outbox, Leadership updates and Admin are hidden for roles without the permission; switch to a user who has it.
- **Disabled button:** hover it; the tooltip gives the reason (wrong user, not your turn in the chain, unsaved changes).
- **Gates behave like the old rules (many blockers, conditions needed):** the Gate rules switch is OFF; set it ON in Admin -> Rules & thresholds -> Gate rules, or reset the demo data.
- **Evidence rejected for a key deliverable** (the item row then shows "Evidence not validated"): use a file of at least 100 bytes and a title with one of the item's words (see the Gaps or Evidence tab item picker; 2-letter words such as IP count only when they are a whole word).
- **No Demo controls in Admin:** `DEMO_MODE` is not `true`; restart the API after changing it.
- **Orion answers "I can help with: ..." instead of doing what you asked:** use a quick action or include the project id, for example `New AI Transition for PRJ0052210 ...`.
- **Download does not open:** check the browser downloads folder; PowerPoint or a compatible viewer is needed.
- **API not responding:** check its window; docs at `http://127.0.0.1:8000/docs`.

## Where the app and the spec storyline differ

- Spec step 3 starts from the quick action "Start a gate review"; that action only links to the intake form. The word-based start in this script uses the message box.
- Spec step 9 has Sofia approve in a Teams preview; that page is deferred (FR-120). She approves in the **Approvals** inbox and the Outbox shows the card.
- With the CR-05 default (key deliverables only) the flagship's AtD blockers are the missing key deliverables FW-008 and FW-035 and the two failed eval metrics; the Critical gap S45-014, exception EX-01 and condition CON-001 are information. Spec step 5 and step 8 (exception unblocks AtD) therefore describe the full rules, which show when the Admin switch is OFF.
- Spec step 9 has Orion draft "Ready for AtD - request OLM approval" after fast-forward; in the app fast-forward itself runs rule R4 (A-77), so the draft is waiting without an extra click.
