import { useState } from 'react';
import { Caption1, Checkbox, Subtitle2, makeStyles, tokens } from '@fluentui/react-components';
import { Toolbar } from '../../components/layout/Toolbar';
import { ReasonButton } from './ReasonButton';
import { DecisionDialog } from './DecisionDialog';
import { usePerm } from './usePerm';
import type { GateOverview, Readiness } from './api';
import { useItems, type ItemOut } from '../workspace/api';

const useStyles = makeStyles({
  root: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    paddingTop: tokens.spacingVerticalM,
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
  },
});

const DONE_STATUSES = [
  'Complete',
  'Compliant',
  'Compliant with conditions',
  'N/A',
  'Not applicable',
];

const TITLES: Record<string, string> = {
  stage_review: 'Stage review outcome',
  decision: 'Gate decision',
  closure: 'Record project closure',
};

/** Closure checklist (spec 8.7e): derived live from the readiness check. */
function ClosureChecklist({ readiness, keyOnly }: { readiness: Readiness; keyOnly: boolean }) {
  const openItems = readiness.blocking.reduce((n, g) => n + g.items.length, 0);
  const rows: Array<{ label: string; ok: boolean }> = [
    { label: 'UD-002 Hypercare tracker complete (no open hypercare items)', ok: openItems === 0 },
    {
      label: 'UD-003 No open defects (Critical gaps/risks cleared)',
      ok: readiness.critical_gaps.length === 0,
    },
    {
      label: 'UD-004 No open actions and no open conditions',
      ok: readiness.open_conditions.length === 0,
    },
    {
      label: keyOnly
        ? 'All carried items are done (information - does not block in this mode)'
        : 'All carried items are done',
      ok: readiness.carried_items.length === 0,
    },
  ];
  return (
    <div role="group" aria-label="Closure checklist">
      <Subtitle2 as="h4">Closure checklist</Subtitle2>
      {rows.map((r) => (
        <div key={r.label}>
          <Checkbox checked={r.ok} label={r.label} disabled aria-readonly />
        </div>
      ))}
      <Caption1>No conditions can be added at closure.</Caption1>
    </div>
  );
}

/** Outcome buttons for the selected gate; disabled ones explain why in a tooltip (spec 12, AC-08). */
export function DecisionPanel(props: {
  transitionId: string;
  gate: GateOverview;
  readiness: Readiness;
  isCurrent: boolean;
}) {
  const s = useStyles();
  const { gate, readiness } = props;
  const isReview = gate.type === 'stage_review';
  const perm = usePerm(
    isReview ? 'record_stage_review' : 'record_gate_decision',
    props.transitionId,
  );
  const [outcome, setOutcome] = useState<string | null>(null);
  const notCurrent = props.isCurrent ? null : 'Only the current gate can be decided';
  const keyOnly = readiness.key_only_mode === true;
  // Key-only mode: the open items that are not key deliverables are only gaps, conditions are optional.
  // Items due at or before this gate (items API); only used in key-only mode.
  const dueItems = useItems(props.transitionId, { gate: gate.code });
  const keyIds = new Set((readiness.key_missing ?? []).map((i) => i.item_id));
  const criticalIds = new Set(readiness.critical_gaps.map((i) => i.item_id));
  const canTakeCondition = (i: ItemOut) =>
    !DONE_STATUSES.includes(i.status) &&
    i.lens !== 'Compliance' &&
    !(i.key_deliverable && i.gate === gate.code) &&
    !keyIds.has(i.item_id) &&
    !(gate.type === 'decision' && criticalIds.has(i.item_id));
  // Key-only mode: suggest the open items that can take a condition (not a key deliverable of this gate,
  // not Compliance, not a Critical gap at a decision gate). Otherwise: blocking items and critical gaps.
  const suggestions = keyOnly
    ? (dueItems.data?.items ?? [])
        .filter(canTakeCondition)
        .map((i) => ({ id: i.item_id, title: i.title }))
    : [...readiness.blocking.flatMap((g) => g.items), ...readiness.critical_gaps].map((i) => ({
        id: i.item_id,
        title: i.title,
      }));
  const unique = suggestions.filter((x, i) => suggestions.findIndex((y) => y.id === x.id) === i);

  return (
    <div className={s.root}>
      <Subtitle2 as="h3">{TITLES[gate.type] ?? 'Outcome'}</Subtitle2>
      {gate.type === 'closure' && (
        <Caption1>
          Closure is not a stage gate: the project manager closes the project code in ServiceNow.
          Record it here so the transition shows Closed.
        </Caption1>
      )}
      {gate.type === 'closure' && <ClosureChecklist readiness={readiness} keyOnly={keyOnly} />}
      {keyOnly && gate.type !== 'closure' && (
        <Caption1>Conditions are optional - add them only for items you want to track.</Caption1>
      )}
      <Toolbar>
        {readiness.decision_options.map((o) => (
          <ReasonButton
            key={o.outcome}
            appearance={
              o.outcome.startsWith('Proceed') ||
              o.outcome.startsWith('Approve') ||
              o.outcome === 'Close'
                ? 'primary'
                : 'secondary'
            }
            reasons={[
              notCurrent,
              perm.reason,
              ...(o.enabled ? [] : o.reasons.length ? o.reasons : ['Not allowed yet']),
            ]}
            onClick={() => setOutcome(o.outcome)}
          >
            {o.outcome}
          </ReasonButton>
        ))}
      </Toolbar>
      {outcome && (
        <DecisionDialog
          transitionId={props.transitionId}
          gate={gate.code}
          gateShort={gate.short}
          gateType={gate.type}
          outcome={outcome}
          suggestions={unique}
          keyOnly={keyOnly}
          onClose={() => setOutcome(null)}
        />
      )}
    </div>
  );
}
