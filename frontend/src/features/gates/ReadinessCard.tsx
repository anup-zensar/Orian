import { useState } from 'react';
import {
  Badge,
  Body1,
  Button,
  Caption1,
  Subtitle2,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { Sparkle16Regular } from '@fluentui/react-icons';
import { useNavigate } from 'react-router';
import { plural } from '../../lib/format';
import { Toolbar } from '../../components/layout/Toolbar';
import { ai } from '../../theme/orionTheme';
import { ActorBadge } from '../../components/ActorBadge';
import { AppLink } from '../../components/AppLink';
import { LensChip } from '../../components/LensChip';
import { useApiErrorToast } from '../../hooks/useApiErrorToast';
import { ApprovalDraftDialog } from './ApprovalDraftDialog';
import { useTransitionAccess } from '../transition/api';
import { ReasonButton } from './ReasonButton';
import { useReference } from '../reference/api';
import { itemStatusList, useOptionLabel, useRoleLabel } from '../reference/options';
import type { Readiness, RecommendedAction } from './api';
import { useItems } from '../workspace/api';
import { DONE_STATUSES } from '../workspace/assessment/gateItems';
import { RowActionDialog } from '../workspace/assessment/RowActionDialog';
import { CloseConditionDialog } from '../records/ConditionDialogs';
import { GuardedButton } from '../records/common';
import { usePerm } from '../records/hooks';
import { useConditions, useExceptions, type ConditionRow } from '../records/api';
import { MODULE_LINKS } from './moduleLink';
import { useDraftApprovalRequest, useDraftChaser, type Draft } from '../drafts/api';
import type { Lens } from '../../theme/tokens';

const useStyles = makeStyles({
  root: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
  verdictRow: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    flexWrap: 'wrap',
  },
  group: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalXS },
  list: {
    margin: 0,
    paddingLeft: tokens.spacingHorizontalXL,
    '& li': { marginBottom: '2px' },
  },
  narrative: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    padding: tokens.spacingVerticalM,
    borderRadius: tokens.borderRadiusMedium,
    minWidth: 0,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderTop: `3px solid ${ai.main}`,
    backgroundColor: ai.tint,
  },
  row: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap', alignItems: 'center' },
  chain: { display: 'flex', gap: tokens.spacingHorizontalS, flexWrap: 'wrap', minWidth: 0 },
  actions: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  step: {
    padding: tokens.spacingVerticalS,
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: '160px',
  },
});

const KIND_ORDER: RecommendedAction['kind'][] = [
  'request_exception',
  'open_ocet',
  'create_support_model',
  'draft_chaser',
  'create_action',
  'request_approval',
  'request_inputs',
];
const KIND_TITLES: Record<string, string> = {
  request_exception: 'Request exceptions',
  open_ocet: 'OCET',
  create_support_model: 'Support model',
  draft_chaser: 'Chasers',
  create_action: 'Actions',
  request_approval: 'Approval',
  request_inputs: 'Inputs',
};
const MAX_ACTIONS = 5;

const LENSES: Lens[] = ['Business', 'Technical', 'Compliance'];
const asLens = (v: string): Lens | null => (LENSES.includes(v as Lens) ? (v as Lens) : null);

const verdictColor = (v: string) =>
  v === 'Ready' ? 'success' : v === 'Ready with conditions' ? 'warning' : 'danger';

const stepColor = (st: string) =>
  st === 'Approved'
    ? 'success'
    : st === 'Rejected'
      ? 'danger'
      : st === 'Pending'
        ? 'warning'
        : 'subtle';

/** Permission that the form behind a recommended action needs (checked per transition). */
const ACTION_PERM: Record<string, string> = {
  create_action: 'manage_actions',
  request_exception: 'request_exception',
  request_inputs: 'edit_ocet',
  create_support_model: 'edit_support_model',
};

/** The severity that counts as critical (severities list setting; Critical today). */
function useCriticalSeverity(): string {
  const { data } = useReference();
  const found = data?.lists?.severities?.find((o) => o.meta?.counts_as_critical === true);
  return found?.value ?? 'Critical';
}

/** Readiness check card (FR-050, spec 8.9): verdict, why, Orion narrative and recommended actions. */
export function ReadinessCard(props: {
  transitionId: string;
  readiness: Readiness;
  isCurrent: boolean;
  /** The Evaluation results card is shown below, so this card only points to it. */
  evalsBelow?: boolean;
}) {
  const s = useStyles();
  const r = props.readiness;
  const roleLabel = useRoleLabel();
  const optionLabel = useOptionLabel();
  const criticalSeverity = useCriticalSeverity();
  const reference = useReference();
  // Short gate label from reference data (SG4_ATD -> SG4 (AtD)); falls back to the code.
  const gateShort = (code: string) =>
    reference.data?.gates.find((g) => g.code === code)?.short ?? code;
  const navigate = useNavigate();
  const showError = useApiErrorToast();
  const base = `/transitions/${props.transitionId}`;
  const chaser = useDraftChaser(props.transitionId);
  const approvalDraft = useDraftApprovalRequest(props.transitionId);
  const access = useTransitionAccess(props.transitionId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [showAll, setShowAll] = useState(false);
  // forms that open in place: request an exception (recommended action), close a condition
  const [exceptionFor, setExceptionFor] = useState<string | null>(null);
  const [closing, setClosing] = useState<ConditionRow | null>(null);
  const conditions = useConditions(props.transitionId);
  const exceptions = useExceptions(props.transitionId);
  const manageCond = usePerm('manage_conditions', props.transitionId);
  const keyOnly = r.key_only_mode === true;
  // evidence_validated per item, to show "Evidence attached" next to a missing key deliverable
  const allItems = useItems(props.transitionId, { all_gates: true });
  const validatedById = new Map(
    (allItems.data?.items ?? []).map((i) => [i.item_id, i.evidence_validated]),
  );
  const lensById = new Map((allItems.data?.items ?? []).map((i) => [i.item_id, i.lens]));
  const moduleById = new Map((allItems.data?.items ?? []).map((i) => [i.item_id, i.linked_module]));
  const keyIds = new Set((r.key_missing ?? []).map((i) => i.item_id));
  const evidenceLink = (itemId: string) =>
    `${base}/evidence?item=${encodeURIComponent(itemId)}&new=1`;

  const conditionRow = (id: string) => conditions.data?.find((c) => c.id === id);
  const approvalId = (ref: string) =>
    exceptions.data?.find((e) => e.ref === ref)?.approval_request_id ?? null;
  // Closing a condition does not complete its item: the dialog warns when the item is still open.
  const closingItem = (() => {
    const it = closing?.item_id
      ? (allItems.data?.items ?? []).find((i) => i.item_id === closing.item_id)
      : undefined;
    return it && !DONE_STATUSES.includes(it.status)
      ? { item_id: it.item_id, status: optionLabel(itemStatusList(it.lens), it.status) }
      : undefined;
  })();

  const itemLink = (itemId: string) => `${base}/gates?item=${encodeURIComponent(itemId)}`;
  const firstItem = (a: RecommendedAction) => a.item_ids[0];

  const runAction = (a: RecommendedAction) => {
    switch (a.kind) {
      case 'draft_chaser': {
        const ids =
          a.item_ids.length > 0
            ? a.item_ids
            : r.blocking.flatMap((g) => g.items.map((i) => i.item_id));
        chaser.mutate(ids, {
          onSuccess: (d) => navigate(`/drafts?draft=${d.id}`),
          onError: showError,
        });
        return;
      }
      case 'create_action':
        navigate(
          `${base}/gaps?new=1${firstItem(a) ? `&item=${encodeURIComponent(firstItem(a))}` : ''}`,
        );
        return;
      case 'request_exception':
        setExceptionFor(firstItem(a) ?? '');
        return;
      case 'open_ocet':
      case 'request_inputs':
        navigate(`${base}/ocet`);
        return;
      case 'create_support_model':
        navigate(`${base}/support-model`);
        return;
      case 'request_approval':
        approvalDraft.mutate(r.gate, { onSuccess: setDraft, onError: showError });
        return;
    }
  };

  const isBusy = (a: RecommendedAction) =>
    (a.kind === 'draft_chaser' && chaser.isPending) ||
    (a.kind === 'request_approval' && approvalDraft.isPending);

  const sendDraftsReason = access.reason('send_drafts');
  const reasonsFor = (a: RecommendedAction) => {
    if (a.kind === 'request_approval')
      return [
        sendDraftsReason,
        r.can_request_approval
          ? null
          : (r.request_denied_reason ?? 'Approval cannot be requested yet'),
      ];
    if (a.kind === 'draft_chaser') return [sendDraftsReason];
    const perm = ACTION_PERM[a.kind];
    return perm ? [access.reason(perm)] : [];
  };

  const criticalIds = new Set(
    [...r.blocking.flatMap((g) => g.items), ...r.critical_gaps]
      .filter((i) => i.gap_severity === criticalSeverity || i.status === 'Non-compliant')
      .map((i) => i.item_id),
  );
  const rank = (a: RecommendedAction) => {
    const k = KIND_ORDER.indexOf(a.kind);
    const crit = a.item_ids.some((id) => criticalIds.has(id)) ? 0 : 1;
    // actions that cover a Critical / Non-compliant item come first, whatever their kind
    return crit * 100 + k;
  };
  const sorted = r.recommended_actions
    .map((a, idx) => ({ a, idx }))
    .sort((x, y) => {
      // request_approval first when present (primary), then by importance
      const px = x.a.kind === 'request_approval' ? -1 : 0;
      const py = y.a.kind === 'request_approval' ? -1 : 0;
      return px - py || rank(x.a) - rank(y.a) || x.idx - y.idx;
    })
    .map((x) => x.a);
  const visible = showAll ? [] : sorted.slice(0, MAX_ACTIONS);
  const hidden = sorted.slice(MAX_ACTIONS);
  const hiddenGroups = KIND_ORDER.map((k) => ({
    k,
    list: hidden.filter((a) => a.kind === k),
  })).filter((g) => g.list.length > 0);
  const renderAction = (a: RecommendedAction) => (
    <ReasonButton
      key={a.key}
      appearance={a.kind === 'request_approval' ? 'primary' : 'secondary'}
      reasons={reasonsFor(a)}
      onClick={() => runAction(a)}
    >
      {isBusy(a) ? 'Working...' : a.label}
    </ReasonButton>
  );
  const needsDisabledApproval =
    r.gate_type === 'decision' &&
    r.verdict !== 'Ready' &&
    !r.can_request_approval &&
    !r.recommended_actions.some((a) => a.kind === 'request_approval');

  // Key-only mode: the key list is the main list; blocking keeps only what is not already in it.
  const blockingGroups = keyOnly
    ? r.blocking
        .map((g) => ({ ...g, items: g.items.filter((i) => !keyIds.has(i.item_id)) }))
        .filter((g) => g.items.length > 0)
    : r.blocking;
  const keyList = (r.key_missing ?? []).length > 0 && (
    <div className={s.group}>
      <Subtitle2 as="h4">Key deliverables missing</Subtitle2>
      <ul className={s.list}>
        {(r.key_missing ?? []).map((i) => (
          <li key={i.item_id}>
            <AppLink to={itemLink(i.item_id)}>{i.item_id}</AppLink> {i.title}
            {i.reason && i.reason !== `Key deliverable missing: ${i.title}` && (
              <>
                {' · '}
                <Caption1>{i.reason}</Caption1>
              </>
            )}
            {keyOnly && MODULE_LINKS[moduleById.get(i.item_id) ?? ''] && (
              <>
                {' · '}
                <AppLink to={`${base}/${MODULE_LINKS[moduleById.get(i.item_id) ?? ''].tab}`}>
                  {MODULE_LINKS[moduleById.get(i.item_id) ?? ''].label}
                </AppLink>
              </>
            )}
            {keyOnly && !MODULE_LINKS[moduleById.get(i.item_id) ?? ''] && (
              <>
                {' · '}
                <AppLink to={evidenceLink(i.item_id)}>Add evidence</AppLink>
                {(validatedById.get(i.item_id) ?? 0) > 0 && (
                  <>
                    {' '}
                    <Badge appearance="tint" color="success" size="small">
                      {lensById.get(i.item_id) === 'Compliance'
                        ? 'Evidence attached - mark Compliant'
                        : 'Evidence attached - mark Completed'}
                    </Badge>
                  </>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className={s.root}>
      <div className={s.verdictRow}>
        <Badge size="extra-large" appearance="tint" color={verdictColor(r.verdict)}>
          {r.verdict_label || r.verdict}
        </Badge>
        <Caption1>
          Readiness check for {r.gate_short} · generated by workflow rules from live data
        </Caption1>
        <ActorBadge actor="Workflow rule" />
      </div>

      {r.warnings.length > 0 && (
        <ul className={s.list}>
          {r.warnings.map((w) => (
            <li key={w}>
              <Caption1>{w}</Caption1>
            </li>
          ))}
        </ul>
      )}

      {keyOnly && keyList}

      {blockingGroups.length > 0 && (
        <div className={s.group}>
          <Subtitle2 as="h4">Blocking items</Subtitle2>
          {blockingGroups.map((g) => (
            <div key={g.lens} className={s.group}>
              <div className={s.row}>
                {asLens(g.lens) ? (
                  <LensChip lens={asLens(g.lens) as Lens} />
                ) : (
                  <Badge>{g.lens}</Badge>
                )}
                <Caption1>{g.items.length} item(s)</Caption1>
              </div>
              <ul className={s.list}>
                {g.items.map((i) => (
                  <li key={i.item_id}>
                    <AppLink to={itemLink(i.item_id)}>{i.item_id}</AppLink> {i.title} ·{' '}
                    <Caption1>
                      {optionLabel(itemStatusList(g.lens), i.status)}
                      {i.owner ? ` · ${i.owner.name}` : ''} · {i.reason}
                    </Caption1>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {(r.other_checks ?? []).length > 0 && (
        <div className={s.group}>
          <Subtitle2 as="h4">Other gate checks</Subtitle2>
          <ul className={s.list}>
            {(r.other_checks ?? []).map((c) => (
              <li key={c}>
                <Caption1>{c}</Caption1>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.critical_gaps.length > 0 && (
        <div className={s.group}>
          <Subtitle2 as="h4">Critical gaps/risks</Subtitle2>
          {keyOnly && (
            <Caption1>These show as gaps. They do not block the gate in this mode.</Caption1>
          )}
          <ul className={s.list}>
            {r.critical_gaps.map((i) => (
              <li key={i.item_id}>
                <AppLink to={itemLink(i.item_id)}>{i.item_id}</AppLink> {i.title} ·{' '}
                <Caption1>{i.reason}</Caption1>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!keyOnly && keyList}

      {r.open_conditions.length > 0 && (
        <div className={s.group}>
          <Subtitle2 as="h4">Open conditions</Subtitle2>
          <ul className={s.list}>
            {r.open_conditions.map((c) => (
              <li key={c.id}>
                <strong>{c.id}</strong> {c.text} ·{' '}
                <Caption1>
                  due {gateShort(c.due_gate)}
                  {c.owner ? ` · ${c.owner.name}` : ''}
                  {c.item_id ? ' · item ' : ''}
                </Caption1>
                {c.item_id && <AppLink to={itemLink(c.item_id)}>{c.item_id}</AppLink>}{' '}
                {conditionRow(c.id) && (
                  <GuardedButton
                    size="small"
                    reason={manageCond.reason}
                    onClick={() => setClosing(conditionRow(c.id) ?? null)}
                  >
                    Close
                  </GuardedButton>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.carried_items.length > 0 && (
        <div className={s.group}>
          <Subtitle2 as="h4">Carried items</Subtitle2>
          <ul className={s.list}>
            {r.carried_items.map((c) => (
              <li key={c.condition_id}>
                <AppLink to={itemLink(c.item_id)}>{c.item_id}</AppLink> {c.title} ·{' '}
                <Caption1>
                  {optionLabel('condition_statuses', c.status)} · {c.condition_id} set at{' '}
                  {gateShort(c.set_at_gate)}, due {gateShort(c.due_gate)}
                </Caption1>
              </li>
            ))}
          </ul>
        </div>
      )}

      {r.pending_exceptions.length > 0 && (
        <div className={s.group}>
          <Subtitle2 as="h4">Pending exceptions</Subtitle2>
          <ul className={s.list}>
            {r.pending_exceptions.map((e) => (
              <li key={e.ref}>
                {approvalId(e.ref) ? (
                  <AppLink to={`/approvals?request=${encodeURIComponent(approvalId(e.ref) ?? '')}`}>
                    {e.ref}
                  </AppLink>
                ) : (
                  <strong>{e.ref}</strong>
                )}
                {e.item_id ? ' on ' : ''}
                {e.item_id && <AppLink to={itemLink(e.item_id)}>{e.item_id}</AppLink>} ·{' '}
                <Caption1>{optionLabel('exception_statuses', e.status)}</Caption1>
              </li>
            ))}
          </ul>
        </div>
      )}

      {(r.failed_evals.length > 0 || r.unevaluated_evals > 0) && (
        <div className={s.group}>
          <Subtitle2 as="h4">Evaluation results</Subtitle2>
          {props.evalsBelow ? (
            <Caption1>
              {plural(r.failed_evals.length, 'metric')} below target
              {r.unevaluated_evals > 0 ? `, ${r.unevaluated_evals} without a result` : ''}. See
              Evaluation results below.
            </Caption1>
          ) : (
            <ul className={s.list}>
              {r.failed_evals.map((e) => (
                <li key={e.metric_id}>
                  Eval metric below target: {e.metric_id} {e.metric} · result {e.result} (target{' '}
                  {e.target_text})
                </li>
              ))}
              {r.unevaluated_evals > 0 && (
                <li>{r.unevaluated_evals} mandatory metric(s) have no result yet</li>
              )}
            </ul>
          )}
        </div>
      )}

      <div className={s.row}>
        {r.ocet_status != null && (
          <Badge appearance="outline">
            <span>
              OCET: <AppLink to={`${base}/ocet`}>{r.ocet_status}</AppLink>
            </span>
          </Badge>
        )}
        {r.support_model_status != null && (
          <Badge appearance="outline">
            <span>
              Support model:{' '}
              <AppLink to={`${base}/support-model`}>{r.support_model_status}</AppLink>
            </span>
          </Badge>
        )}
      </div>

      {r.approval && (
        <div className={s.group}>
          <Subtitle2 as="h4">
            Approval chain ({r.approval.request_id} · {r.approval.status})
          </Subtitle2>
          <div className={s.chain}>
            {r.approval.steps.map((st) => (
              <div key={st.step} className={s.step}>
                <Caption1>
                  Step {st.step} · {st.label}
                </Caption1>
                <span>
                  <Badge appearance="tint" color={stepColor(st.status)}>
                    {st.status}
                  </Badge>
                </span>
                <Caption1>{st.approver?.name ?? roleLabel(st.role)}</Caption1>
              </div>
            ))}
          </div>
          <AppLink to={`/approvals?request=${encodeURIComponent(r.approval.request_id)}&scope=all`}>
            Open in Approvals
          </AppLink>
        </div>
      )}

      <div className={s.narrative}>
        <div className={s.row}>
          <Sparkle16Regular />
          <Subtitle2 as="h4">Orion assessment</Subtitle2>
          <ActorBadge actor="Orion agent" />
          <Caption1>by {r.narrative_by}</Caption1>
        </div>
        <Body1 style={{ whiteSpace: 'pre-wrap' }}>{r.narrative}</Body1>
        {(r.recommended_actions.length > 0 || needsDisabledApproval) && (
          <div className={s.actions} role="group" aria-label="Recommended actions">
            <Toolbar>
              {needsDisabledApproval && (
                <ReasonButton
                  appearance="primary"
                  reasons={[
                    sendDraftsReason,
                    r.request_denied_reason ?? 'Approval cannot be requested yet',
                  ]}
                >
                  Request approval
                </ReasonButton>
              )}
              {visible.map(renderAction)}
              {hidden.length > 0 && (
                <Button appearance="subtle" onClick={() => setShowAll((v) => !v)}>
                  {showAll ? 'Show fewer' : `Show all (${sorted.length})`}
                </Button>
              )}
            </Toolbar>
            {showAll && (
              <>
                <Toolbar>{sorted.slice(0, MAX_ACTIONS).map(renderAction)}</Toolbar>
                {hiddenGroups.map((g) => (
                  <div key={g.k} className={s.group}>
                    <Caption1>
                      {KIND_TITLES[g.k] ?? g.k} ({g.list.length})
                    </Caption1>
                    <Toolbar>{g.list.map(renderAction)}</Toolbar>
                  </div>
                ))}
              </>
            )}
          </div>
        )}
        <Caption1>
          Orion only proposes. Each action opens a draft or a form; a person confirms every change.
        </Caption1>
      </div>

      {exceptionFor !== null && (
        <RowActionDialog
          transitionId={props.transitionId}
          action="exception"
          itemId={exceptionFor}
          onClose={() => setExceptionFor(null)}
        />
      )}
      {closing && (
        <CloseConditionDialog
          transitionId={props.transitionId}
          condition={closing}
          openItem={closingItem}
          onClose={() => setClosing(null)}
        />
      )}

      {draft && (
        <ApprovalDraftDialog
          draft={draft}
          sendReason={
            sendDraftsReason ??
            (r.can_request_approval
              ? null
              : (r.request_denied_reason ?? 'Approval cannot be requested yet'))
          }
          onClose={() => setDraft(null)}
        />
      )}
    </div>
  );
}
