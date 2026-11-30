// "Deliverables due at this gate": the same ItemRow and the same editor as the Assessment tab.
import { useMemo } from 'react';
import { Caption1, makeStyles, tokens } from '@fluentui/react-components';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { LoadingState } from '../../../components/LoadingState';
import { useItems } from '../api';
import { ItemRow } from './ItemRow';
import { ROW_GRID, ROW_MIN_WIDTH } from './rowLayout';
import { useItemEditor } from './useItemEditor';

const useStyles = makeStyles({
  scroller: {
    overflowX: 'auto',
    border: `1px solid ${tokens.colorNeutralStroke2}`,
    borderRadius: tokens.borderRadiusMedium,
  },
  inner: { minWidth: ROW_MIN_WIDTH },
  head: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    columnGap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalS} 0`,
    backgroundColor: tokens.colorNeutralBackground3,
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase200,
  },
});

// Every gate; the gate is picked on the client so the list refreshes with the Assessment tab.
const ALL_GATES = { all_gates: true } as const;

function noop() {}

export function GateDeliverables({
  transitionId,
  gateCode,
}: {
  transitionId: string;
  gateCode: string;
}) {
  const s = useStyles();
  const items = useItems(transitionId, ALL_GATES);
  const editor = useItemEditor(transitionId);
  const due = useMemo(
    () => (items.data?.items ?? []).filter((i) => i.gate === gateCode),
    [items.data, gateCode],
  );

  if (items.isPending) return <LoadingState rows={3} />;
  if (items.error) return <ErrorState error={items.error} />;
  return (
    <>
      {editor.overlays}
      {due.length === 0 ? (
        <EmptyState message="No deliverables are due at this gate." />
      ) : (
        <>
          <Caption1>Changes here are the same as on the Assessment tab.</Caption1>
          <div className={s.scroller}>
            <div className={s.inner} role="table" aria-label="Deliverables due at this gate">
              <div className={s.head} role="row">
                <span />
                <span />
                <span>ID</span>
                <span>Item</span>
                <span>Lens</span>
                <span>Owner</span>
                <span>Status</span>
                <span />
              </div>
              {due.map((it) => (
                <ItemRow
                  key={it.id}
                  item={it}
                  transitionId={transitionId}
                  selectable={false}
                  selected={false}
                  highlighted={false}
                  autoOpen={false}
                  busy={editor.busyId === it.id}
                  deOptions={editor.deOptions}
                  perms={editor.perms}
                  onSelect={noop}
                  onStatus={editor.onStatus}
                  onDesignEffectiveness={editor.onDesignEffectiveness}
                  onInclude={editor.onInclude}
                />
              ))}
            </div>
          </div>
        </>
      )}
    </>
  );
}
