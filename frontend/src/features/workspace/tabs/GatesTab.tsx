import {
  Badge,
  Body1,
  Caption1,
  Subtitle2,
  Tab,
  TabList,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import dayjs from 'dayjs';
import { useSearchParams } from 'react-router';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { LoadingState } from '../../../components/LoadingState';
import { SectionCard } from '../../../components/SectionCard';
import { DecisionPanel } from '../../gates/DecisionPanel';
import { ReadinessCard } from '../../gates/ReadinessCard';
import { useGates, useReadiness, type GateOverview } from '../../gates/api';
import { plural } from '../../../lib/format';
import { useReference } from '../../reference/api';
import { useTransition } from '../../transition/api';
import { EvalCard } from '../../records/AiPlaybookParts';
import { GateChecklist } from '../assessment/GateChecklist';
import { homeGateOf } from '../assessment/gateItems';
import { useItemFilters } from '../assessment/useItemFilters';
import { useItems } from '../api';
import type { TabProps } from '../types';

const useStyles = makeStyles({
  page: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalL },
  head: { display: 'flex', gap: tokens.spacingHorizontalS, alignItems: 'center', flexWrap: 'wrap' },
  history: { margin: 0, paddingLeft: tokens.spacingHorizontalXL },
  tabs: { overflowX: 'auto', paddingBottom: tokens.spacingVerticalXS },
  tabText: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' },
  body: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalM, minWidth: 0 },
});

const stateColor = (st: string) =>
  st === 'done' ? 'success' : st === 'current' ? 'brand' : 'subtle';
const stateLabel = (st: string) =>
  st === 'done' ? 'Done' : st === 'current' ? 'Current' : 'Upcoming';

/** Short plus label, unless the short already contains the label (e.g. "SG5 (Hypercare)"). */
const gateName = (g: GateOverview) =>
  g.short.toLowerCase().includes(g.label.toLowerCase()) ? g.short : `${g.short} · ${g.label}`;

/** Closure is the end of the project, not a gate, so it has no number. */
const isClosure = (g: GateOverview) => g.code === 'CLOSURE';

function GatePanel(props: { transitionId: string; gate: GateOverview; caption: string }) {
  const s = useStyles();
  const { gate } = props;
  const readiness = useReadiness(props.transitionId, gate.code);
  const isCurrent = gate.state === 'current';
  const detail = useTransition(props.transitionId);
  // Evaluation results belong to the AtD gate (AI types with eval metrics; failing ones block AtD).
  const showEvals = gate.code === 'SG4_ATD' && detail.data?.has_eval_metrics === true;

  return (
    <SectionCard
      id={`gate-${gate.code}`}
      title={isClosure(gate) ? gate.label : `${props.caption} · ${gateName(gate)}`}
      actions={
        <div className={s.head}>
          <Badge appearance="tint" color={stateColor(gate.state)}>
            {stateLabel(gate.state)}
          </Badge>
          {gate.type === 'decision' && <Badge appearance="outline">Decision gate</Badge>}
          {gate.carried_items > 0 && (
            <Badge appearance="outline">{plural(gate.carried_items, 'carried item')}</Badge>
          )}
        </div>
      }
    >
      <div id={`gate-body-${gate.code}`} className={s.body}>
        {gate.reviews.length === 0 ? (
          <Caption1>No decisions recorded for this gate yet.</Caption1>
        ) : (
          <ul className={s.history} aria-label={`${gate.short} history`}>
            {gate.reviews.map((r) => (
              <li key={r.id}>
                <Body1>
                  <strong>{r.outcome}</strong> by {r.decided_by?.name ?? 'unknown'} ·{' '}
                  {dayjs(r.decided_at).format('D MMM YYYY HH:mm')}
                </Body1>
                {r.note && <Caption1> · "{r.note}"</Caption1>}
                {r.conditions_created.length > 0 && (
                  <Caption1> · conditions created: {r.conditions_created.join(', ')}</Caption1>
                )}
              </li>
            ))}
          </ul>
        )}

        <Subtitle2 as="h3">Readiness check</Subtitle2>
        {readiness.isLoading && <LoadingState rows={5} />}
        {readiness.isError && <ErrorState error={readiness.error} />}
        {readiness.data && (
          <>
            <ReadinessCard
              transitionId={props.transitionId}
              readiness={readiness.data}
              isCurrent={isCurrent}
              evalsBelow={showEvals}
            />
            {showEvals && <EvalCard transitionId={props.transitionId} title="Evaluation results" />}
            {gate.state !== 'done' && (
              <DecisionPanel
                transitionId={props.transitionId}
                gate={gate}
                readiness={readiness.data}
                isCurrent={isCurrent}
              />
            )}
          </>
        )}

        <GateChecklist
          transitionId={props.transitionId}
          gateCode={gate.code}
          upcoming={gate.state === 'upcoming'}
        />
      </div>
    </SectionCard>
  );
}

/** Gates tab (FR-034, spec 8.7e): one tab per gate (Gate 1 to 6, then Closure) with decisions and deliverables. */
export function GatesTab({ transitionId }: TabProps) {
  const s = useStyles();
  const gates = useGates(transitionId);
  const [params, setParams] = useSearchParams();
  const ref = useReference();
  // ?item=<ID> without ?gate=: open the gate panel that shows the item (see homeGateOf).
  const { values, query } = useItemFilters();
  const wanted = params.get('gate');
  const needsItem = !!values.item && !wanted;
  const items = useItems(transitionId, query);

  if (gates.isLoading || (needsItem && (items.isPending || !ref.data)))
    return <LoadingState rows={6} />;
  if (gates.isError) return <ErrorState error={gates.error} />;
  if (!gates.data || gates.data.gates.length === 0)
    return <EmptyState message="No gates for this transition." />;

  const list = gates.data.gates;
  let n = 0;
  const captions = new Map(list.map((g) => [g.code, isClosure(g) ? 'Closure' : `Gate ${++n}`]));
  const gateOrder = (code: string) => ref.data?.gates.find((g) => g.code === code)?.order ?? 0;
  const deepItem = needsItem ? items.data?.items.find((i) => i.item_id === values.item) : undefined;
  const homeGate = deepItem ? homeGateOf(deepItem, gateOrder, gates.data.current_gate) : undefined;
  const selected =
    list.find((g) => g.code === wanted) ??
    list.find((g) => g.code === homeGate) ??
    list.find((g) => g.code === gates.data.current_gate) ??
    list[0];

  return (
    <div className={s.page}>
      <div className={s.tabs}>
        <TabList
          aria-label="Gates"
          selectedValue={selected.code}
          onTabSelect={(_, d) =>
            setParams(
              (prev) => {
                const next = new URLSearchParams(prev);
                next.set('gate', String(d.value));
                return next;
              },
              { replace: true },
            )
          }
        >
          {list.map((g) => (
            <Tab key={g.code} value={g.code} id={`gate-tab-${g.code}`}>
              <span className={s.tabText}>
                <strong>{captions.get(g.code)}</strong>
                <Caption1>{isClosure(g) ? g.label : gateName(g)}</Caption1>
                <Badge size="small" appearance="tint" color={stateColor(g.state)}>
                  {stateLabel(g.state)}
                </Badge>
              </span>
            </Tab>
          ))}
        </TabList>
      </div>
      <GatePanel
        key={selected.code}
        transitionId={transitionId}
        gate={selected}
        caption={captions.get(selected.code) ?? ''}
      />
    </div>
  );
}
