import {
  Badge,
  Button,
  Caption1,
  Field,
  Input,
  Popover,
  PopoverSurface,
  PopoverTrigger,
  Select,
  Textarea,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import { Delete16Regular, Info16Regular } from '@fluentui/react-icons';
import { DataTable } from '../../components/DataTable';
import { useRoleLabel, useRoles } from '../reference/options';
import { fmtFull } from './format';
import { project, type EditLine } from './lineModel';

const useStyles = makeStyles({
  table: { borderCollapse: 'collapse', width: '100%', minWidth: '1500px' },
  th: {
    textAlign: 'left',
    padding: `${tokens.spacingVerticalS} ${tokens.spacingHorizontalS}`,
    backgroundColor: tokens.colorNeutralBackground2,
    fontWeight: tokens.fontWeightSemibold,
    fontSize: tokens.fontSizeBase200,
    whiteSpace: 'nowrap',
  },
  td: {
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalXS}`,
    borderTop: `1px solid ${tokens.colorNeutralStroke2}`,
    verticalAlign: 'middle',
  },
  num: {
    textAlign: 'right',
    fontVariantNumeric: 'tabular-nums',
    whiteSpace: 'nowrap',
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalXS}`,
  },
  title: { minWidth: '150px' },
  sel: { minWidth: '96px' },
  amount: { minWidth: '88px' },
  narrow: { minWidth: '72px' },
  calc: { backgroundColor: tokens.colorNeutralBackground2 },
  pop: {
    display: 'flex',
    flexDirection: 'column',
    gap: tokens.spacingVerticalS,
    minWidth: '260px',
  },
  head: { display: 'inline-flex', alignItems: 'center', gap: tokens.spacingHorizontalXS },
});

function StatusChip({ line }: { line: EditLine }) {
  if (line.base_amount !== null || line.input_status === 'Provided')
    return (
      <Badge color="success" appearance="tint">
        Provided
      </Badge>
    );
  if (line.input_status === 'Requested') {
    const d = line.requested_days;
    return (
      <Badge color="warning" appearance="tint">
        {d <= 0 ? 'Requested today' : `Requested ${d} day${d === 1 ? '' : 's'} ago`}
      </Badge>
    );
  }
  return (
    <Badge color="danger" appearance="tint">
      Missing
    </Badge>
  );
}

function OverridePopover(props: {
  line: EditLine;
  rowLabel: string;
  years: number[];
  editable: boolean;
  onChange: (patch: Partial<EditLine>) => void;
}) {
  const s = useStyles();
  const { line, years, editable, onChange } = props;
  const count = Object.keys(line.year_overrides).length;
  const setYear = (y: number, v: string) => {
    const next = { ...line.year_overrides };
    if (v.trim() === '' || Number.isNaN(Number(v))) delete next[String(y)];
    else next[String(y)] = Number(v);
    onChange({ year_overrides: next });
  };
  const needsReason = count > 0 && !line.override_reason.trim();
  return (
    <Popover positioning="below" trapFocus>
      <PopoverTrigger disableButtonEnhancement>
        <Button
          size="small"
          appearance={count ? 'primary' : 'secondary'}
          aria-label={`Year overrides for ${props.rowLabel}`}
        >
          {count ? `${count} override${count === 1 ? '' : 's'}` : editable ? 'Add' : 'None'}
        </Button>
      </PopoverTrigger>
      <PopoverSurface aria-label="Year overrides">
        <div className={s.pop}>
          <Caption1>
            Growth % applied in that year instead of the line rate ({line.growth_pct}%).
          </Caption1>
          {years.slice(1).map((y) => (
            <Field key={y} label={`${y} growth %`} size="small">
              <Input
                type="number"
                size="small"
                disabled={!editable}
                value={line.year_overrides[String(y)]?.toString() ?? ''}
                placeholder={`${line.growth_pct} (default)`}
                onChange={(_, d) => setYear(y, d.value)}
              />
            </Field>
          ))}
          <Field
            label="Reason for override"
            size="small"
            required={count > 0}
            validationState={needsReason ? 'error' : 'none'}
            validationMessage={
              needsReason ? 'A reason is required when overriding a year' : undefined
            }
          >
            <Textarea
              size="small"
              disabled={!editable}
              value={line.override_reason}
              onChange={(_, d) => onChange({ override_reason: d.value })}
            />
          </Field>
        </div>
      </PopoverSurface>
    </Popover>
  );
}

/** Editable (or read-only) OCET lines grid with computed, read-only yearly columns. */
export function LinesGrid(props: {
  lines: EditLine[];
  years: number[];
  editable: boolean;
  categories: string[];
  savingCategories: string[];
  costOwners: string[];
  pricingBases: string[];
  workedExample: string;
  onChange: (key: string, patch: Partial<EditLine>) => void;
  onRemove: (key: string) => void;
}) {
  const s = useStyles();
  // Any role except the Admin can own an input; labels and order are edited in Admin.
  const ownerRoles = useRoles().filter((r) => r.code !== 'ADMIN');
  const roleLabel = useRoleLabel();
  const { lines, years, editable } = props;
  return (
    <DataTable label="OCET lines" stickyFirstColumn>
      <table className={s.table}>
        <thead>
          <tr>
            {[
              'Application',
              'Support cost owner',
              'Support cost category',
              'What is this cost including',
              'Vendor',
              'Pricing basis',
            ].map((h) => (
              <th key={h} className={s.th}>
                {h}
              </th>
            ))}
            <th className={s.th}>Base amount ({years[0]})</th>
            <th className={s.th}>
              <span className={s.head}>
                Growth %/yr
                <Tooltip content={props.workedExample} relationship="description" withArrow>
                  <span tabIndex={0} aria-label={`Growth example: ${props.workedExample}`}>
                    <Info16Regular />
                  </span>
                </Tooltip>
              </span>
            </th>
            <th className={s.th}>Year overrides</th>
            <th className={s.th}>Source of cost (input owner)</th>
            <th className={s.th}>Input status</th>
            {years.map((y) => (
              <th key={y} className={mergeClasses(s.th, s.num)}>
                {y}
              </th>
            ))}
            <th className={mergeClasses(s.th, s.num)}>Line total</th>
            {editable && <th className={s.th} aria-label="Actions" />}
          </tr>
        </thead>
        <tbody>
          {lines.map((l, index) => {
            const yearly = project(l, years);
            const total = yearly.reduce((a, b) => a + Math.round(b), 0);
            const patch = (p: Partial<EditLine>) => props.onChange(l.key, p);
            const label = l.description || l.category;
            const saving = props.savingCategories.includes(l.category);
            return (
              <tr key={l.key}>
                <td className={mergeClasses(s.td, s.sel)}>
                  {editable ? (
                    <Input
                      size="small"
                      aria-label={`Application of ${label}`}
                      value={l.application}
                      onChange={(_, d) => patch({ application: d.value })}
                    />
                  ) : (
                    l.application
                  )}
                </td>
                <td className={mergeClasses(s.td, s.sel)}>
                  {editable ? (
                    <Select
                      size="small"
                      aria-label={`Support cost owner of ${label}`}
                      value={l.support_cost_owner}
                      onChange={(_, d) => patch({ support_cost_owner: d.value })}
                    >
                      {[
                        ...props.costOwners,
                        ...(props.costOwners.includes(l.support_cost_owner)
                          ? []
                          : [l.support_cost_owner]),
                      ].map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  ) : (
                    l.support_cost_owner
                  )}
                </td>
                <td className={mergeClasses(s.td, s.sel)}>
                  {editable ? (
                    <Select
                      size="small"
                      aria-label={`Category of ${label}`}
                      value={l.category}
                      onChange={(_, d) => patch({ category: d.value })}
                    >
                      {props.categories.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  ) : (
                    l.category
                  )}
                </td>
                <td className={mergeClasses(s.td, s.title)}>
                  {editable ? (
                    <Input
                      size="small"
                      aria-label={`Description of line ${index + 1} (${l.category})`}
                      value={l.description}
                      onChange={(_, d) => patch({ description: d.value })}
                    />
                  ) : (
                    l.description
                  )}
                  {saving && (
                    <Badge color="success" appearance="tint" size="small">
                      Saving - subtracted from cost
                    </Badge>
                  )}
                </td>
                <td className={mergeClasses(s.td, s.sel)}>
                  {editable ? (
                    <Input
                      size="small"
                      aria-label={`Vendor of ${label}`}
                      value={l.vendor}
                      onChange={(_, d) => patch({ vendor: d.value })}
                    />
                  ) : (
                    l.vendor
                  )}
                </td>
                <td className={mergeClasses(s.td, s.sel)}>
                  {editable ? (
                    <Select
                      size="small"
                      aria-label={`Pricing basis of ${label}`}
                      value={l.pricing_basis}
                      onChange={(_, d) => patch({ pricing_basis: d.value })}
                    >
                      {props.pricingBases.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </Select>
                  ) : (
                    l.pricing_basis
                  )}
                </td>
                <td className={s.td}>
                  {editable ? (
                    <Input
                      size="small"
                      type="number"
                      min={0}
                      aria-label={`Base amount of ${label}`}
                      value={l.base_amount === null ? '' : String(l.base_amount)}
                      placeholder="Missing"
                      onChange={(_, d) =>
                        patch({
                          base_amount:
                            d.value.trim() === '' || Number.isNaN(Number(d.value))
                              ? null
                              : Number(d.value),
                        })
                      }
                    />
                  ) : l.base_amount === null ? (
                    <Caption1>Missing</Caption1>
                  ) : (
                    fmtFull(l.base_amount)
                  )}
                </td>
                <td className={mergeClasses(s.td, s.amount)}>
                  {editable ? (
                    <Input
                      size="small"
                      type="number"
                      aria-label={`Growth percent per year of ${label}`}
                      value={String(l.growth_pct)}
                      onChange={(_, d) =>
                        patch({ growth_pct: d.value.trim() === '' ? 0 : Number(d.value) })
                      }
                    />
                  ) : (
                    `${l.growth_pct}%`
                  )}
                </td>
                <td className={mergeClasses(s.td, s.narrow)}>
                  <OverridePopover
                    line={l}
                    rowLabel={label}
                    years={years}
                    editable={editable}
                    onChange={patch}
                  />
                </td>
                <td className={mergeClasses(s.td, s.sel)}>
                  {editable ? (
                    <Select
                      size="small"
                      aria-label={`Input owner role of ${label}`}
                      value={l.input_owner_role}
                      onChange={(_, d) =>
                        patch({ input_owner_role: d.value, input_owner_user_id: null })
                      }
                    >
                      {ownerRoles.map((r) => (
                        <option key={r.code} value={r.code}>
                          {r.short_label}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    roleLabel(l.input_owner_role, 'short')
                  )}
                </td>
                <td className={s.td}>
                  <StatusChip line={l} />
                </td>
                {yearly.map((v, i) => (
                  <td key={years[i]} className={mergeClasses(s.td, s.num, s.calc)}>
                    {fmtFull(v)}
                  </td>
                ))}
                <td className={mergeClasses(s.td, s.num, s.calc)}>
                  <strong>{fmtFull(total)}</strong>
                </td>
                {editable && (
                  <td className={s.td}>
                    <Button
                      size="small"
                      appearance="subtle"
                      icon={<Delete16Regular />}
                      aria-label={`Remove line ${label}`}
                      onClick={() => props.onRemove(l.key)}
                    />
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </DataTable>
  );
}
