import { Caption1, makeStyles, tokens } from '@fluentui/react-components';
import { Checkmark16Regular } from '@fluentui/react-icons';
import { useNavigate } from 'react-router';
import { useReadiness } from '../../records/api';
import type { TransitionDetail } from '../../transition/api';

const RED = '#DD1D21';

const useStyles = makeStyles({
  box: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0,
    maxWidth: '100%',
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalM}`,
    borderRadius: tokens.borderRadiusMedium,
    borderTopWidth: '1px',
    borderRightWidth: '1px',
    borderBottomWidth: '1px',
    borderLeftWidth: '4px',
    borderTopStyle: 'solid',
    borderRightStyle: 'solid',
    borderBottomStyle: 'solid',
    borderLeftStyle: 'solid',
    textAlign: 'left',
    textDecorationLine: 'none',
    color: tokens.colorNeutralForeground1,
    cursor: 'pointer',
    font: 'inherit',
  },
  missing: {
    borderTopColor: RED,
    borderRightColor: RED,
    borderBottomColor: RED,
    borderLeftColor: RED,
    backgroundColor: '#FDECEC',
  },
  ok: {
    borderTopColor: tokens.colorPaletteGreenBorder2,
    borderRightColor: tokens.colorPaletteGreenBorder2,
    borderBottomColor: tokens.colorPaletteGreenBorder2,
    borderLeftColor: tokens.colorPaletteGreenBorder2,
    backgroundColor: tokens.colorPaletteGreenBackground1,
  },
  value: {
    display: 'flex',
    alignItems: 'center',
    gap: tokens.spacingHorizontalXS,
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase400,
    flexWrap: 'wrap',
  },
});

/** "FW-007 missing" / "FW-008, FW-035 +1 missing" */
function missingText(ids: string[]): string {
  if (ids.length <= 2) return `${ids.join(', ')} missing`;
  return `${ids.slice(0, 2).join(', ')} +${ids.length - 2} missing`;
}

/** Key deliverables at the current gate (workflow-rule fact, not AI); links to the Gates tab. */
export function KeyDeliverablesBox({ detail }: { detail: TransitionDetail }) {
  const s = useStyles();
  const navigate = useNavigate();
  const readiness = useReadiness(detail.id);
  const r = readiness.data;
  // Hidden while loading, on error, when no key deliverable is due here, or if an older API does not
  // send the counts (never render "undefined of undefined").
  // Also hidden for a closed transition and while the data is still for another gate.
  if (detail.status === 'Closed' || !r || r.gate !== detail.current_gate) return null;
  if (!(typeof r.key_total === 'number' && r.key_total > 0)) return null;

  const done = r.key_done >= r.key_total;
  const ids = (r.key_missing ?? []).map((i) => i.item_id);
  const gate = detail.current_gate_short;
  const canGo = r.verdict === 'Ready' || r.verdict === 'Ready with conditions';
  const line = !done
    ? `${gate} cannot go ahead yet`
    : canGo
      ? `${gate} can go ahead`
      : 'Other checks remain - see Gates';
  const to = `/transitions/${encodeURIComponent(detail.id)}/gates?gate=${encodeURIComponent(detail.current_gate)}`;

  return (
    <a
      href={to}
      className={`${s.box} ${done ? s.ok : s.missing}`}
      aria-label={`Key deliverables at ${gate}: ${r.key_done} of ${r.key_total} done. ${line}`}
      onClick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        navigate(to);
      }}
    >
      <Caption1>Key deliverables at {gate}</Caption1>
      <span className={s.value}>
        {done && <Checkmark16Regular aria-hidden />}
        {r.key_done} of {r.key_total} done
      </span>
      {!done && ids.length > 0 && (
        <Caption1 style={{ color: RED, fontWeight: tokens.fontWeightSemibold }}>
          {missingText(ids)}
        </Caption1>
      )}
      <Caption1>{line}</Caption1>
    </a>
  );
}
