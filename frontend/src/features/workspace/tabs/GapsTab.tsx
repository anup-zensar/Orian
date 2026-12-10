import { useState } from 'react';
import { useNavigate } from 'react-router';
import dayjs from 'dayjs';
import {
  Badge,
  Body1,
  Caption1,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Subtitle2,
  mergeClasses,
} from '@fluentui/react-components';
import { AiBadge } from '../../../components/AiBadge';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { LensChip } from '../../../components/LensChip';
import { LoadingState } from '../../../components/LoadingState';
import { DataTable } from '../../../components/DataTable';
import { PageHeader } from '../../../components/PageHeader';
import { SectionCard } from '../../../components/SectionCard';
import { useApiErrorToast } from '../../../hooks/useApiErrorToast';
import { daysLabel, formatDate } from '../../../lib/format';
import { useReference } from '../../reference/api';
import {
  colorForOption,
  itemStatusList,
  optionLabelFrom,
  useOptionLabel,
} from '../../reference/options';
import { useTransition } from '../../transition/api';
import { ActionDialog, type ActionPrefill } from '../../records/ActionDialog';
import {
  useActions,
  useChaserDraft,
  useItems,
  usePatchAction,
  useReadiness,
  useRisks,
  type ActionRow,
} from '../../records/api';
import { CreateRiskDialog } from '../../records/ConditionDialogs';
import { GuardedButton } from '../../records/common';
import { useRecordStyles, usePerm, useOwnerException, useUrlParams } from '../../records/hooks';
import type { Lens } from '../../../theme/tokens';
import type { TabProps } from '../types';
import { MODULE_LINKS } from '../../gates/moduleLink';

interface GapCard {
  item_id: string;
  title: string;
  lens: string;
  status: string;
  owner?: { id: string; name: string } | null;
  /** undefined: not a gap-status item (a missing key deliverable only); '' = unrated */
  severity?: string;
}

const DEFAULT_GAP_STATUSES = ['Gap', 'Non-compliant'];

/** Gaps, risks & actions tab (FR-032, FR-035, spec 8.7 c): gaps with Orion recommendations, the risk register and the action table. */
export function GapsTab({ transitionId }: TabProps) {
  const s = useRecordStyles();
  const optionLabel = useOptionLabel();
  const navigate = useNavigate();
  const { params, set } = useUrlParams();
  const showError = useApiErrorToast();
  const manage = usePerm('manage_actions', transitionId);
  const evidencePerm = usePerm('manage_evidence', transitionId);
  const sendDrafts = usePerm('send_drafts', transitionId);
  const manageRisk = usePerm('manage_risks', transitionId);
  const rowReason = useOwnerException('manage_actions', manage.reason);
  const ref = useReference();
  const transition = useTransition(transitionId);
  const items = useItems(transitionId);
  const allItems = useItems(transitionId, { all_gates: 'true' });
  const readiness = useReadiness(transitionId);
  const actions = useActions(transitionId);
  const risks = useRisks(transitionId);
  const [riskOpen, setRiskOpen] = useState(false);
  const chaser = useChaserDraft(transitionId);
  const patchAction = usePatchAction(transitionId);
  const [prefill, setPrefill] = useState<ActionPrefill | undefined>();

  const gapStatuses = ref.data?.gap_statuses ?? DEFAULT_GAP_STATUSES;
  const gaps = (items.data?.items ?? []).filter((i) => gapStatuses.includes(i.status));
  const daysToDecision = transition.data?.days_to_next_decision;
  const nextDecision = transition.data?.next_decision_date;

  const newOpen = params.get('new') === '1';
  const editId = params.get('action');
  const editing = editId ? actions.data?.find((a) => a.id === editId) : undefined;

  const openCreate = (p?: ActionPrefill) => {
    setPrefill(p);
    set({ new: '1', item: p?.itemId }, false);
  };
  const closeDialog = () => {
    setPrefill(undefined);
    set({ new: undefined, action: undefined, item: undefined });
  };

  // Missing key deliverables of the current gate come first (they block the gate), then the other gaps.
  // An item that is both a Gap and a key deliverable gets one card with both badges.
  const keyMissing = readiness.data?.key_missing ?? [];
  const keyIds = new Set(keyMissing.map((k) => k.item_id));
  const gapById = new Map(gaps.map((g) => [g.item_id, g]));
  const cards: GapCard[] = [
    ...keyMissing.map((k) => ({
      item_id: k.item_id,
      title: k.title,
      lens: k.lens,
      status: k.status,
      owner: k.owner,
      severity: gapById.get(k.item_id)?.gap_severity ?? undefined,
    })),
    ...gaps
      .filter((g) => !keyIds.has(g.item_id))
      .map((g) => ({
        item_id: g.item_id,
        title: g.title,
        lens: g.lens,
        status: g.status,
        owner: g.owner,
        severity: g.gap_severity ?? '',
      })),
  ];

  const moduleOf = (itemId: string) =>
    MODULE_LINKS[(items.data?.items ?? []).find((i) => i.item_id === itemId)?.linked_module ?? ''];

  /** The next step for a missing key deliverable (workflow rule, not AI): module items complete by
   * themselves; Compliance items need Design effectiveness before Compliant; the text says when
   * validated evidence is already attached. */
  const keyNextStep = (item: GapCard) => {
    const module = moduleOf(item.item_id);
    if (module) return module.auto;
    const row = (items.data?.items ?? []).find((i) => i.item_id === item.item_id);
    const attached = (row?.evidence_validated ?? 0) > 0;
    const finish =
      item.lens === 'Compliance'
        ? `set Design effectiveness (Gates tab, expand the row), then mark ${item.item_id} Compliant.`
        : `mark ${item.item_id} Completed.`;
    return attached
      ? `Evidence attached. Next step: ${finish}`
      : `Next step: add the evidence, then ${finish}`;
  };

  const recommendationFor = (itemId: string) =>
    (readiness.data?.recommended_actions ?? []).filter((r) => r.item_ids?.includes(itemId));

  const closeAction = (a: ActionRow) =>
    patchAction.mutate({ id: a.id, patch: { status: 'Done' } }, { onError: showError });

  const buttons = (item: GapCard, rec: { label: string } | undefined, proposedDue: string) => (
    <>
      {keyIds.has(item.item_id) && moduleOf(item.item_id) && (
        <GuardedButton
          size="small"
          appearance="primary"
          reason={null}
          onClick={() =>
            navigate(
              `/transitions/${encodeURIComponent(transitionId)}/${moduleOf(item.item_id)?.tab}`,
            )
          }
        >
          {moduleOf(item.item_id)?.label}
        </GuardedButton>
      )}
      {keyIds.has(item.item_id) && !moduleOf(item.item_id) && (
        <GuardedButton
          size="small"
          appearance="primary"
          reason={evidencePerm.reason}
          onClick={() =>
            navigate(
              `/transitions/${encodeURIComponent(transitionId)}/evidence?item=${encodeURIComponent(item.item_id)}&new=1`,
            )
          }
        >
          Add evidence
        </GuardedButton>
      )}
      {(!keyIds.has(item.item_id) || rec) && (
        <GuardedButton
          size="small"
          reason={manage.reason}
          onClick={() =>
            openCreate({
              title: rec?.label ?? `Close gap on ${item.item_id}`,
              itemId: item.item_id,
              ownerId: item.owner?.id,
              dueDate: proposedDue,
            })
          }
        >
          Create action
        </GuardedButton>
      )}
      <GuardedButton
        size="small"
        reason={sendDrafts.reason}
        disabled={chaser.isPending}
        onClick={() => draftChaser(item.item_id)}
      >
        Draft chaser
      </GuardedButton>
    </>
  );

  const draftChaser = (itemId: string) =>
    chaser.mutate([itemId], {
      onSuccess: (d) => navigate(`/drafts?draft=${d.id}`),
      onError: showError,
    });

  return (
    <div className={s.stack}>
      <PageHeader
        as="h2"
        title="Gaps, risks & actions"
        subtitle="Open gaps and missing key deliverables up to the current gate, with next steps, the risk register and the action list."
        actions={
          <GuardedButton appearance="primary" reason={manage.reason} onClick={() => openCreate()}>
            Create action
          </GuardedButton>
        }
      />

      <SectionCard title="Gaps">
        {items.isPending || readiness.isPending ? (
          <LoadingState rows={3} />
        ) : items.isError || readiness.isError ? (
          <ErrorState error={items.error ?? readiness.error} />
        ) : cards.length === 0 ? (
          <EmptyState message="No gaps up to the current gate. Nice work." />
        ) : (
          <div className={s.stack}>
            {cards.map((item) => {
              const recs = recommendationFor(item.item_id);
              const rec = recs.find((r) => r.kind === 'create_action') ?? recs[0];
              const isKey = keyIds.has(item.item_id);
              const statusLabel = optionLabel(itemStatusList(item.lens), item.status);
              const proposedDue =
                nextDecision && dayjs(nextDecision).isAfter(dayjs())
                  ? nextDecision
                  : dayjs().add(7, 'day').format('YYYY-MM-DD');
              return (
                <div key={item.item_id} className={s.card} id={`gap-${item.item_id}`}>
                  <div className={s.row}>
                    <Subtitle2>
                      {item.item_id} – {item.title}
                    </Subtitle2>
                    {isKey && (
                      <Badge appearance="filled" color="danger">
                        Key deliverable missing · {statusLabel}
                      </Badge>
                    )}
                    {item.severity !== undefined && (
                      <Badge
                        appearance="tint"
                        color={colorForOption(ref.data, 'severities', item.severity)}
                      >
                        {optionLabelFrom(ref.data, 'severities', item.severity) || 'Unrated'}
                        {isKey ? '' : ` · ${statusLabel}`}
                      </Badge>
                    )}
                    <LensChip lens={item.lens as Lens} />
                  </div>
                  <Caption1>
                    Owner: {item.owner?.name ?? 'Unassigned'} ·{' '}
                    {isKey
                      ? `Due at ${readiness.data?.gate_short ?? 'the current gate'}`
                      : `Decision ${daysLabel(daysToDecision)}`}
                  </Caption1>
                  {isKey && rec && <Body1>{keyNextStep(item)}</Body1>}
                  {isKey && !rec ? (
                    <div className={s.card}>
                      <Body1>{keyNextStep(item)}</Body1>
                      <div className={s.row}>{buttons(item, rec, proposedDue)}</div>
                    </div>
                  ) : (
                    <div className={mergeClasses(s.card, s.cardAi)}>
                      <div className={s.row}>
                        <AiBadge />
                        <Body1>
                          <strong>Orion recommendation</strong>
                        </Body1>
                      </div>
                      {readiness.isPending ? (
                        <LoadingState rows={1} />
                      ) : rec ? (
                        <>
                          <Body1>Proposed action: {rec.label}</Body1>
                          <Caption1>
                            Proposed owner: {item.owner?.name ?? 'Unassigned'} · Proposed due:{' '}
                            {formatDate(proposedDue)}
                          </Caption1>
                        </>
                      ) : (
                        <Body1>No specific recommendation; follow up with the owner.</Body1>
                      )}
                      <div className={s.row}>{buttons(item, rec, proposedDue)}</div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </SectionCard>

      <SectionCard
        title="Risk register"
        actions={
          <GuardedButton reason={manageRisk.reason} onClick={() => setRiskOpen(true)}>
            Add risk
          </GuardedButton>
        }
      >
        {risks.isPending ? (
          <LoadingState rows={2} />
        ) : risks.isError ? (
          <ErrorState error={risks.error} />
        ) : risks.data.length === 0 ? (
          <EmptyState message="No risks recorded." />
        ) : (
          <DataTable label="Risk register table">
            <Table aria-label="Risk register" size="small" style={{ minWidth: 640 }}>
              <TableHeader>
                <TableRow>
                  {['ID', 'Title', 'Rating', 'Decision', 'Linked items'].map((h) => (
                    <TableHeaderCell key={h}>{h}</TableHeaderCell>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {risks.data.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.id}</TableCell>
                    <TableCell>{r.title}</TableCell>
                    <TableCell>{optionLabel('risk_ratings', r.rating)}</TableCell>
                    <TableCell>{r.decision || '–'}</TableCell>
                    <TableCell>{r.item_ids.join(', ') || '–'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </SectionCard>

      <SectionCard title="Actions">
        {actions.isPending ? (
          <LoadingState rows={3} />
        ) : actions.isError ? (
          <ErrorState error={actions.error} />
        ) : actions.data.length === 0 ? (
          <EmptyState
            message="No actions yet."
            action={
              <GuardedButton reason={manage.reason} onClick={() => openCreate()}>
                Create action
              </GuardedButton>
            }
          />
        ) : (
          <DataTable label="Actions">
            <Table aria-label="Actions" size="small">
              <TableHeader>
                <TableRow>
                  {[
                    'ID',
                    'Title',
                    'Linked items',
                    'Owner',
                    'Due',
                    'Status',
                    'Priority',
                    'Origin',
                    '',
                  ].map((h) => (
                    <TableHeaderCell key={h || 'actions'}>{h}</TableHeaderCell>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {actions.data.map((a) => (
                  <TableRow key={a.id}>
                    <TableCell>{a.id}</TableCell>
                    <TableCell>{a.title}</TableCell>
                    <TableCell>{a.item_ids.join(', ') || '–'}</TableCell>
                    <TableCell>{a.owner?.name ?? '–'}</TableCell>
                    <TableCell>
                      {formatDate(a.due_date)}
                      {a.overdue && (
                        <Badge appearance="tint" color="danger" style={{ marginLeft: 6 }}>
                          Overdue
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell>{optionLabel('action_statuses', a.status)}</TableCell>
                    <TableCell>{optionLabel('action_priorities', a.priority)}</TableCell>
                    <TableCell>{a.origin}</TableCell>
                    <TableCell>
                      <div className={s.row}>
                        <GuardedButton
                          size="small"
                          reason={rowReason(a.owner?.id)}
                          onClick={() => set({ action: a.id }, false)}
                        >
                          Edit
                        </GuardedButton>
                        {a.status !== 'Done' && a.status !== 'Cancelled' && (
                          <GuardedButton
                            size="small"
                            reason={rowReason(a.owner?.id)}
                            onClick={() => closeAction(a)}
                          >
                            Close
                          </GuardedButton>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </DataTable>
        )}
      </SectionCard>

      {newOpen && (
        <ActionDialog
          transitionId={transitionId}
          items={allItems.data?.items}
          prefill={{
            ...(prefill ?? {}),
            itemId: prefill?.itemId ?? params.get('item') ?? undefined,
          }}
          onClose={closeDialog}
        />
      )}
      {riskOpen && (
        <CreateRiskDialog
          transitionId={transitionId}
          items={allItems.data?.items}
          onClose={() => setRiskOpen(false)}
        />
      )}
      {!newOpen && editing && (
        <ActionDialog
          transitionId={transitionId}
          items={allItems.data?.items}
          action={editing}
          onClose={closeDialog}
        />
      )}
    </div>
  );
}
