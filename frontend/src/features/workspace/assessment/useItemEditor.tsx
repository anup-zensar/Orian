// The one item editor: status changes, N/A, gap and condition dialogs, evidence-needed notice.
// Used by each gate's "Checklist items" on the Gates tab: status changes, row-menu forms
// (condition, exception, dependency) and the Evidence-needed notice live here, in one place.
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { Button, MessageBar, MessageBarActions, MessageBarBody } from '@fluentui/react-components';
import { ApiError } from '../../../api/client';
import { useApiErrorToast } from '../../../hooks/useApiErrorToast';
import { useReference } from '../../reference/api';
import { useOptions } from '../../reference/options';
import { useTransition } from '../../transition/api';
import { usePatchItem, type ItemOut, type ItemPatchIn } from '../api';
import type { RowPermissions } from './ItemRow';
import { RowActionDialog, type RowAction } from './RowActionDialog';
import { ConditionDialog, GapDialog, NaDialog } from './StatusDialogs';

type Dialog =
  | { kind: 'gap'; item: ItemOut; status: string }
  | { kind: 'na'; item: ItemOut; status: string }
  | { kind: 'condition'; item: ItemOut }
  | { kind: 'row'; action: RowAction; item: ItemOut }
  | null;

export interface ItemEditor {
  perms: RowPermissions;
  isFocal: boolean;
  deOptions: string[];
  busyId: number | undefined;
  pending: boolean;
  onStatus: (item: ItemOut, status: string) => void;
  onInclude: (item: ItemOut) => void;
  onDesignEffectiveness: (item: ItemOut, value: string) => void;
  onAction: (kind: RowAction, item: ItemOut) => void;
  /** Render once next to the list: the status dialogs and the "Evidence needed" notice. */
  overlays: ReactNode;
}

export function useItemEditor(transitionId: string): ItemEditor {
  const detail = useTransition(transitionId);
  const ref = useReference();
  const patch = usePatchItem(transitionId);
  const showError = useApiErrorToast();
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [needsEvidence, setNeedsEvidence] = useState<{ item: ItemOut; reason: string } | null>(
    null,
  );

  const perms: RowPermissions = useMemo(() => {
    const access = detail.data?.access ?? {};
    return {
      permissions: Object.keys(access).filter((k) => access[k] === null),
      denied: Object.fromEntries(
        Object.entries(access).filter((e): e is [string, string] => e[1] !== null),
      ),
    };
  }, [detail.data?.access]);
  const deOptions = useOptions('design_effectiveness').map((o) => o.value);

  const doPatch = useCallback(
    (item: ItemOut, body: ItemPatchIn) =>
      patch.mutate(
        { id: item.id, body },
        {
          onSuccess: () => {
            setDialog(null);
            setNeedsEvidence(null);
          },
          onError: (err) => {
            showError(err);
            if (err instanceof ApiError && err.status === 409) {
              const reason = [err.detail, ...err.reasons].find((r) => /^Evidence needed/i.test(r));
              if (reason) setNeedsEvidence({ item, reason });
            }
          },
        },
      ),
    [patch, showError],
  );

  const onStatus = useCallback(
    (item: ItemOut, status: string) => {
      if (status === 'Gap' || status === 'Non-compliant') setDialog({ kind: 'gap', item, status });
      else if (status === 'N/A' || status === 'Not applicable')
        setDialog({ kind: 'na', item, status });
      else if (status === 'Compliant with conditions') setDialog({ kind: 'condition', item });
      else doPatch(item, { status });
    },
    [doPatch],
  );
  const onInclude = useCallback(
    (item: ItemOut) => doPatch(item, { applicability: 'Applies' }),
    [doPatch],
  );
  const onDesignEffectiveness = useCallback(
    (item: ItemOut, value: string) =>
      doPatch(item, { design_effectiveness: value as ItemPatchIn['design_effectiveness'] }),
    [doPatch],
  );

  const onAction = useCallback(
    (action: RowAction, item: ItemOut) => setDialog({ kind: 'row', action, item }),
    [],
  );

  const currentOrder =
    ref.data?.gates.find((g) => g.code === detail.data?.current_gate)?.order ?? 0;
  const dueGateOptions = (ref.data?.gates ?? [])
    .filter((g) => g.order >= currentOrder)
    .map((g) => ({ code: g.code, short: g.short }));

  const overlays = (
    <>
      {needsEvidence && (
        <MessageBar intent="warning" layout="multiline" style={{ marginBottom: 8 }}>
          <MessageBarBody>{needsEvidence.reason}</MessageBarBody>
          <MessageBarActions>
            <Button
              size="small"
              onClick={() =>
                navigate(
                  `/transitions/${encodeURIComponent(transitionId)}/evidence?item=${encodeURIComponent(needsEvidence.item.item_id)}&new=1`,
                )
              }
            >
              Add evidence
            </Button>
            <Button size="small" appearance="subtle" onClick={() => setNeedsEvidence(null)}>
              Dismiss
            </Button>
          </MessageBarActions>
        </MessageBar>
      )}
      {dialog?.kind === 'gap' && (
        <GapDialog
          title={`${dialog.status}: ${dialog.item.item_id}`}
          status={dialog.status}
          initialSeverity={dialog.item.gap_severity}
          initialNote={dialog.item.note}
          busy={patch.isPending}
          onClose={() => setDialog(null)}
          onSubmit={(body) => doPatch(dialog.item, body)}
        />
      )}
      {dialog?.kind === 'na' && (
        <NaDialog
          title={`Mark ${dialog.item.item_id} as not applicable`}
          busy={patch.isPending}
          onClose={() => setDialog(null)}
          onSubmit={(reason) => doPatch(dialog.item, { status: dialog.status, na_reason: reason })}
        />
      )}
      {dialog?.kind === 'row' && (
        <RowActionDialog
          transitionId={transitionId}
          action={dialog.action}
          itemId={dialog.item.item_id}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === 'condition' && (
        <ConditionDialog
          title={`Compliant with conditions: ${dialog.item.item_id}`}
          defaultOwnerId={dialog.item.owner?.id}
          gateOptions={dueGateOptions}
          busy={patch.isPending}
          onClose={() => setDialog(null)}
          onSubmit={(body) => doPatch(dialog.item, body)}
        />
      )}
    </>
  );

  return {
    perms,
    isFocal: perms.permissions.includes('confirm_scope'),
    deOptions,
    busyId: patch.isPending ? patch.variables?.id : undefined,
    pending: patch.isPending,
    onStatus,
    onInclude,
    onDesignEffectiveness,
    onAction,
    overlays,
  };
}
