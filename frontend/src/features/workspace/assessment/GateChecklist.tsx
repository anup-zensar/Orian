// "Checklist items" of one gate on the Gates tab: filters, items grouped by lens, bulk actions for
// the OR focal and, on the current gate, the open items that were due at earlier gates. One list,
// one editor (ItemRow + useItemEditor); item deep links (?item=) highlight and open the row.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Body1,
  Button,
  Caption1,
  Link,
  MessageBar,
  MessageBarBody,
  Select,
  Subtitle2,
  Toast,
  ToastBody,
  ToastTitle,
  makeStyles,
  tokens,
  useToastController,
} from '@fluentui/react-components';
import { ChevronDown20Regular, ChevronRight20Regular } from '@fluentui/react-icons';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { LensChip } from '../../../components/LensChip';
import { LoadingState } from '../../../components/LoadingState';
import { useApiErrorToast, TOASTER_ID } from '../../../hooks/useApiErrorToast';
import { plural } from '../../../lib/format';
import type { Lens } from '../../../theme/tokens';
import { useReference } from '../../reference/api';
import { useTransition } from '../../transition/api';
import { useUsers } from '../../users/api';
import { useBulkItems, useItems, type ItemOut } from '../api';
import { ItemFilters } from './ItemFilters';
import { ItemRow } from './ItemRow';
import { ROW_GRID, ROW_MIN_WIDTH } from './rowLayout';
import { NaDialog } from './StatusDialogs';
import { isOpenItem } from './gateItems';
import { useItemEditor } from './useItemEditor';
import { useItemFilters } from './useItemFilters';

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
  gateHead: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS}`,
    backgroundColor: tokens.colorBrandBackground2,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
    fontWeight: tokens.fontWeightSemibold,
  },
  subHead: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalM}`,
    backgroundColor: tokens.colorNeutralBackground3,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  lensHead: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalXXS} ${tokens.spacingHorizontalL}`,
    backgroundColor: tokens.colorNeutralBackground2,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  bulk: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: tokens.spacingHorizontalM,
    padding: tokens.spacingVerticalS,
    backgroundColor: tokens.colorNeutralBackground3,
    borderRadius: tokens.borderRadiusMedium,
  },
});

interface LensGroup {
  lens: string;
  items: ItemOut[];
}
interface GateGroup {
  gate: string;
  short: string;
  lenses: LensGroup[];
  count: number;
}

/** Items arrive sorted by gate, lens, sort order; group them without re-sorting. */
function groupItems(items: ItemOut[]): GateGroup[] {
  const groups: GateGroup[] = [];
  for (const it of items) {
    let g = groups[groups.length - 1];
    if (!g || g.gate !== it.gate) {
      g = { gate: it.gate, short: it.gate_short, lenses: [], count: 0 };
      groups.push(g);
    }
    let l = g.lenses[g.lenses.length - 1];
    if (!l || l.lens !== it.lens) {
      l = { lens: it.lens, items: [] };
      g.lenses.push(l);
    }
    l.items.push(it);
    g.count += 1;
  }
  return groups;
}

const LARGE_EARLIER = 60;

export function GateChecklist({
  transitionId,
  gateCode,
  upcoming,
}: {
  transitionId: string;
  gateCode: string;
  upcoming: boolean;
}) {
  const s = useStyles();
  const { values, query, update, clear, activeCount } = useItemFilters();
  const detail = useTransition(transitionId);
  const ref = useReference();
  const users = useUsers();
  const items = useItems(transitionId, query);
  const editor = useItemEditor(transitionId);
  const { perms, isFocal, deOptions, busyId } = editor;
  const bulk = useBulkItems(transitionId);
  const showError = useApiErrorToast();
  const { dispatchToast } = useToastController(TOASTER_ID);

  const [bulkNaOpen, setBulkNaOpen] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulkOwner, setBulkOwner] = useState('');
  const [earlierToggled, setEarlierToggled] = useState<boolean | undefined>();

  const currentGate = detail.data?.current_gate ?? '';
  const isCurrent = gateCode === currentGate;
  const gateOrder = useCallback(
    (code: string) => ref.data?.gates.find((g) => g.code === code)?.order ?? 0,
    [ref.data?.gates],
  );
  const currentOrder = gateOrder(currentGate);

  const list = items.data?.items;
  // Excluded items only show on request (or when a deep link points at one).
  const visible = useMemo(
    () =>
      (list ?? []).filter(
        (i) => values.excluded || i.item_id === values.item || i.applicability !== 'Not applicable',
      ),
    [list, values.excluded, values.item],
  );
  const dueHere = useMemo(() => visible.filter((i) => i.gate === gateCode), [visible, gateCode]);
  const earlier = useMemo(
    () =>
      isCurrent ? visible.filter((i) => gateOrder(i.gate) < currentOrder && isOpenItem(i)) : [],
    [visible, isCurrent, gateOrder, currentOrder],
  );
  const dueLenses = useMemo(() => groupItems(dueHere)[0]?.lenses ?? [], [dueHere]);
  const earlierGroups = useMemo(() => groupItems(earlier), [earlier]);
  const shown = [...dueHere, ...earlier];
  const deepInEarlier = earlier.some((i) => i.item_id === values.item);
  const earlierOpen = earlierToggled ?? (earlier.length <= LARGE_EARLIER || deepInEarlier);

  // deep link: scroll to the row once it is rendered
  const scrolledFor = useRef('');
  const hasRow = shown.some((i) => i.item_id === values.item);
  useEffect(() => {
    if (!values.item || !hasRow || scrolledFor.current === values.item) return;
    const target = values.item;
    const go = () =>
      document
        .getElementById(`item-${target}`)
        ?.scrollIntoView({ block: 'center', behavior: 'auto' });
    // scroll once rendered, then again after the layout (expanded detail, grid) has settled
    let raf = 0;
    const t1 = window.setTimeout(() => {
      go();
      scrolledFor.current = target;
      raf = window.requestAnimationFrame(go);
    }, 80);
    const t2 = window.setTimeout(go, 500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.cancelAnimationFrame(raf);
    };
  }, [values.item, hasRow]);

  const onSelect = useCallback((id: number, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const runBulk = (body: { owner_user_id?: string; mark_na?: { reason: string } }) =>
    bulk.mutate(
      { item_ids: [...selected], ...body },
      {
        onSuccess: (res) => {
          setSelected(new Set());
          setBulkNaOpen(false);
          setBulkOwner('');
          dispatchToast(
            <Toast>
              <ToastTitle>{plural(res.updated.length, 'item')} updated</ToastTitle>
              {res.skipped.length > 0 && (
                <ToastBody>
                  <ul style={{ margin: 0, paddingLeft: 18 }}>
                    {res.skipped.map((k) => (
                      <li key={k.id}>
                        #{k.id}: {k.reason}
                      </li>
                    ))}
                  </ul>
                </ToastBody>
              )}
            </Toast>,
            { intent: res.skipped.length ? 'warning' : 'success', timeout: 8000 },
          );
        },
        onError: showError,
      },
    );

  const row = (it: ItemOut) => (
    <ItemRow
      key={it.id}
      item={it}
      transitionId={transitionId}
      selectable={isFocal}
      selected={selected.has(it.id)}
      highlighted={it.item_id === values.item}
      autoOpen={it.item_id === values.item}
      busy={busyId === it.id}
      deOptions={deOptions}
      perms={perms}
      onSelect={onSelect}
      onStatus={editor.onStatus}
      onDesignEffectiveness={editor.onDesignEffectiveness}
      onInclude={editor.onInclude}
      onAction={editor.onAction}
    />
  );
  const lensBlock = (l: LensGroup) => (
    <div key={l.lens}>
      <div className={s.lensHead}>
        <LensChip lens={l.lens as Lens} />
        <Caption1>{plural(l.items.length, 'item')}</Caption1>
      </div>
      {l.items.map(row)}
    </div>
  );

  if (detail.data && !detail.data.assessment_launched)
    return (
      <EmptyState message="The assessment has not been launched yet, so there are no checklist items. Confirm scope from the header to launch it." />
    );

  const data = items.data;
  const tier = detail.data?.risk_tier;

  return (
    <>
      <Subtitle2 as="h3">Checklist items</Subtitle2>
      <ItemFilters
        values={values}
        update={update}
        clear={clear}
        activeCount={activeCount}
        hasAiPlaybook={!!detail.data?.requires_tiering}
      />

      {editor.overlays}

      {data && data.items.length > 0 && !data.items.some((i) => i.can_edit) && (
        <MessageBar intent="info">
          <MessageBarBody>
            You can view but not edit these items:{' '}
            {data.items.find((i) => i.edit_denied_reason)?.edit_denied_reason ??
              'you do not have edit access on this transition'}
          </MessageBarBody>
        </MessageBar>
      )}

      {data && data.excluded_count > 0 && !values.excluded && (
        <Body1>
          {plural(data.excluded_by_tier_count || data.excluded_count, 'item')} not applicable
          {data.excluded_by_tier_count && tier ? ` for Tier ${tier}` : ''}{' '}
          <Link as="button" onClick={() => update({ excluded: true })}>
            (view)
          </Link>
        </Body1>
      )}

      {isFocal && selected.size > 0 && (
        <div className={s.bulk} role="region" aria-label="Bulk actions">
          <Body1>{plural(selected.size, 'item')} selected</Body1>
          <Select
            aria-label="Set owner for selected items"
            value={bulkOwner}
            onChange={(_, d) => setBulkOwner(d.value)}
          >
            <option value="">Set owner...</option>
            {(users.data ?? []).map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>
          <Button
            disabled={!bulkOwner || bulk.isPending}
            onClick={() => runBulk({ owner_user_id: bulkOwner })}
          >
            Apply owner
          </Button>
          <Button disabled={bulk.isPending} onClick={() => setBulkNaOpen(true)}>
            Mark N/A
          </Button>
          <Button appearance="subtle" onClick={() => setSelected(new Set())}>
            Clear selection
          </Button>
        </div>
      )}
      {isFocal && selected.size === 0 && shown.length > 0 && (
        <div>
          <Button
            appearance="outline"
            size="small"
            onClick={() => setSelected(new Set(shown.map((i) => i.id)))}
          >
            Select all {shown.length} shown
          </Button>
        </div>
      )}

      {items.isPending ? (
        <LoadingState rows={4} />
      ) : items.error ? (
        <ErrorState error={items.error} />
      ) : shown.length === 0 ? (
        <EmptyState
          message={
            activeCount > 0
              ? 'No checklist items match these filters.'
              : 'No checklist items are due at this gate.'
          }
          action={activeCount > 0 ? <Button onClick={clear}>Clear filters</Button> : undefined}
        />
      ) : (
        <div className={s.scroller}>
          <div className={s.inner} role="table" aria-label="Checklist items">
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
            {dueHere.length > 0 && (
              <div role="rowgroup">
                <div className={s.gateHead}>
                  <span>{plural(dueHere.length, 'item')} due at this gate</span>
                  {upcoming && <Caption1>Upcoming, not counted in readiness yet</Caption1>}
                </div>
                {dueLenses.map(lensBlock)}
              </div>
            )}
            {earlier.length > 0 && (
              <div role="rowgroup">
                <div className={s.gateHead}>
                  <Button
                    appearance="transparent"
                    size="small"
                    icon={earlierOpen ? <ChevronDown20Regular /> : <ChevronRight20Regular />}
                    aria-expanded={earlierOpen}
                    onClick={() => setEarlierToggled(!earlierOpen)}
                  >
                    Open items from earlier gates ({earlier.length})
                  </Button>
                  <Caption1>Due at an earlier gate and still open</Caption1>
                </div>
                {earlierOpen &&
                  earlierGroups.map((g) => (
                    <div key={g.gate}>
                      <div className={s.subHead}>
                        <strong>{g.short}</strong>
                        <Caption1>{plural(g.count, 'item')}</Caption1>
                      </div>
                      {g.lenses.map(lensBlock)}
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      )}

      {bulkNaOpen && (
        <NaDialog
          title={`Mark ${plural(selected.size, 'item')} as not applicable`}
          busy={bulk.isPending}
          onClose={() => setBulkNaOpen(false)}
          onSubmit={(reason) => runBulk({ mark_na: { reason } })}
        />
      )}
    </>
  );
}
