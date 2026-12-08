import { Badge, Body1, Caption1, Subtitle2, makeStyles, tokens } from '@fluentui/react-components';
import { AppLink } from '../../../components/AppLink';
import { ErrorState } from '../../../components/ErrorState';
import { LoadingState } from '../../../components/LoadingState';
import { SectionCard } from '../../../components/SectionCard';
import { useGates, useReadiness } from '../../gates/api';
import { useOptionLabel } from '../../reference/options';
import { MODULE_LINKS } from '../../gates/moduleLink';
import { useItems, useOverviewConditions, useOverviewExceptions, useOverviewRisks } from '../api';

const MAX_ROWS = 8;
const LENS_ORDER = ['Business', 'Technical', 'Compliance'];

const useStyles = makeStyles({
  list: {
    listStyle: 'none',
    margin: 0,
    padding: 0,
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
  },
  row: {
    display: 'flex',
    gap: tokens.spacingHorizontalS,
    alignItems: 'flex-start',
    flexWrap: 'wrap',
    paddingBottom: tokens.spacingVerticalXS,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  text: { display: 'flex', flexDirection: 'column', minWidth: 0, flex: '1 1 160px' },
  wrap: { overflowWrap: 'anywhere' },
  red: { color: tokens.colorPaletteRedForeground1 },
  section: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  lensHead: { marginTop: tokens.spacingVerticalXS },
});

/** One card: what needs attention now (red) and the other open items to reach the next gate. Read-only. */
export function NeedsAttentionCard({
  id,
  gate,
  currentShort,
}: {
  id: string;
  gate: string;
  currentShort: string;
}) {
  const s = useStyles();
  const optionLabel = useOptionLabel();
  const base = `/transitions/${encodeURIComponent(id)}`;
  const conditions = useOverviewConditions(id);
  const exceptions = useOverviewExceptions(id);
  const risks = useOverviewRisks(id);
  const readiness = useReadiness(id, gate);
  const gates = useGates(id);
  const items = useItems(id, { gate });

  const failed = conditions.error ?? exceptions.error ?? risks.error ?? readiness.error;
  const loading =
    conditions.isPending || exceptions.isPending || risks.isPending || readiness.isPending;

  const ordered = gates.data?.gates ?? [];
  const idx = ordered.findIndex((g) => g.code === gate);
  const nextShort = idx >= 0 ? ordered[idx + 1]?.short : undefined;

  const open = (conditions.data ?? []).filter((c) => c.status === 'Open');
  const pending = (exceptions.data ?? []).filter(
    (e) => e.status.startsWith('Pending') || e.status === 'Draft',
  );
  const riskList = risks.data ?? [];
  const critical = readiness.data?.critical_gaps ?? [];
  const keyMissing = (readiness.data?.key_missing ?? []).filter(
    (k) => !critical.some((c) => c.item_id === k.item_id),
  );
  const criticalIds = new Set(critical.map((c) => c.item_id));
  const criticalKeyIds = new Set(keyMissing.map((k) => k.item_id));
  const blocking = (readiness.data?.blocking ?? []).flatMap((g) => g.items);
  const blockingIds = new Set(blocking.map((b) => b.item_id));
  // key_deliverable arrives with the items list (contract C1); tolerate it being absent.
  const keyOpen = (items.data?.items ?? []).filter(
    (i) =>
      (i as { key_deliverable?: boolean }).key_deliverable &&
      i.applicability === 'Applies' &&
      blockingIds.has(i.item_id) &&
      !criticalIds.has(i.item_id) &&
      !criticalKeyIds.has(i.item_id),
  );
  const attentionCount =
    critical.length +
    keyMissing.length +
    keyOpen.length +
    open.length +
    pending.length +
    riskList.length;
  const shownIds = new Set([...criticalIds, ...criticalKeyIds, ...keyOpen.map((k) => k.item_id)]);
  const next = blocking.filter((b) => !shownIds.has(b.item_id));
  const sorted = LENS_ORDER.flatMap((lens) => next.filter((n) => n.lens === lens));
  const shown = sorted.slice(0, MAX_ROWS);

  const validatedById = new Map(
    (items.data?.items ?? []).map((i) => [i.item_id, i.evidence_validated ?? 0]),
  );
  const lensById = new Map((items.data?.items ?? []).map((i) => [i.item_id, i.lens]));
  const moduleById = new Map((items.data?.items ?? []).map((i) => [i.item_id, i.linked_module]));
  const attn = (key: string, to: string, label: string, detail: string, keyItemId?: string) => (
    <li key={key} className={s.row}>
      <Badge appearance="filled" color="danger" shape="rounded">
        {label}
      </Badge>
      <div className={`${s.text} ${s.wrap}`}>
        <AppLink to={to}>{detail}</AppLink>
        {keyItemId && MODULE_LINKS[moduleById.get(keyItemId) ?? ''] && (
          <Caption1>
            <AppLink to={`${base}/${MODULE_LINKS[moduleById.get(keyItemId) ?? ''].tab}`}>
              {MODULE_LINKS[moduleById.get(keyItemId) ?? ''].label}
            </AppLink>
          </Caption1>
        )}
        {keyItemId && !MODULE_LINKS[moduleById.get(keyItemId) ?? ''] && (
          <Caption1>
            {(validatedById.get(keyItemId) ?? 0) > 0 && (
              <Badge size="small" appearance="tint" color="success">
                {lensById.get(keyItemId) === 'Compliance'
                  ? 'Evidence attached · mark Compliant'
                  : 'Evidence attached · mark Completed'}
              </Badge>
            )}{' '}
            <AppLink
              to={`${base}/evidence?item=${encodeURIComponent(keyItemId)}&new=1`}
              ariaLabel={`Add evidence for ${keyItemId}`}
            >
              Add evidence
            </AppLink>
          </Caption1>
        )}
      </div>
    </li>
  );

  return (
    <SectionCard
      title="Needs attention & next actions"
      actions={<Badge appearance="outline">Workflow rule</Badge>}
    >
      {loading ? (
        <LoadingState rows={3} />
      ) : failed ? (
        <ErrorState error={failed} />
      ) : (
        <div className={s.section}>
          <Subtitle2 as="h3" className={attentionCount ? s.red : undefined}>
            Needs attention ({attentionCount})
          </Subtitle2>
          {attentionCount === 0 ? (
            <Body1>Nothing needs immediate attention.</Body1>
          ) : (
            <ul className={s.list}>
              {critical.map((c) =>
                attn(
                  `c-${c.item_id}`,
                  `${base}/assessment?item=${encodeURIComponent(c.item_id)}`,
                  'Critical gap',
                  `${c.item_id} ${c.title}`,
                ),
              )}
              {keyMissing.map((k) =>
                attn(
                  `km-${k.item_id}`,
                  `${base}/assessment?item=${encodeURIComponent(k.item_id)}`,
                  'Key deliverable',
                  `${k.item_id} ${k.title}`,
                  k.item_id,
                ),
              )}
              {keyOpen.map((k) =>
                attn(
                  `k-${k.item_id}`,
                  `${base}/assessment?item=${encodeURIComponent(k.item_id)}`,
                  'Key deliverable',
                  `${k.item_id} ${k.title}`,
                  k.item_id,
                ),
              )}
              {open.map((c) =>
                attn(
                  `o-${c.id}`,
                  `${base}/conditions`,
                  'Open condition',
                  `${c.id}${c.item_id ? ` (${c.item_id})` : ''}: ${c.text}`,
                ),
              )}
              {pending.map((e) =>
                attn(
                  `e-${e.ref}`,
                  `${base}/conditions`,
                  'Pending exception',
                  `${e.ref} (${optionLabel('exception_statuses', e.status)}): ${e.text}`,
                ),
              )}
              {riskList.map((r) =>
                attn(
                  `r-${r.id}`,
                  `${base}/conditions`,
                  'Risk',
                  `${r.id} (${optionLabel('risk_ratings', r.rating)}): ${r.title}`,
                ),
              )}
            </ul>
          )}

          <Subtitle2 as="h3" className={s.lensHead}>
            {nextShort ? `Next actions to reach ${nextShort}` : `Next actions at ${currentShort}`}
          </Subtitle2>
          {shown.length === 0 ? (
            <Body1>No other open items at {currentShort}.</Body1>
          ) : (
            <ul className={s.list}>
              {shown.map((n) => (
                <li key={n.item_id} className={s.row}>
                  <Badge appearance="outline">{n.lens}</Badge>
                  <div className={s.text}>
                    <AppLink to={`${base}/assessment?item=${encodeURIComponent(n.item_id)}`}>
                      {n.item_id} {n.title}
                    </AppLink>
                    <Caption1 className={s.wrap}>
                      Owner: {n.owner?.name ?? 'Unassigned'} · {n.status}
                    </Caption1>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {sorted.length > shown.length && (
            <Caption1>{sorted.length - shown.length} more open.</Caption1>
          )}
          <AppLink to={`${base}/assessment`}>View all in Assessment</AppLink>
        </div>
      )}
    </SectionCard>
  );
}
