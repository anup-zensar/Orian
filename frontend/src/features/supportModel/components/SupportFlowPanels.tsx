import {
  Button,
  Caption1,
  Dropdown,
  Input,
  MessageBar,
  MessageBarBody,
  Option,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Textarea,
  makeStyles,
  tokens,
} from '@fluentui/react-components';
import { AddRegular, DeleteRegular } from '@fluentui/react-icons';
import { Panel } from './Panel';
import type { Landscape } from '../api';

const useStyles = makeStyles({
  stack: { display: 'flex', flexDirection: 'column', gap: tokens.spacingVerticalS },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
    gap: tokens.spacingHorizontalL,
    alignItems: 'start',
  },
  tableWrap: { overflowX: 'auto' },
  row: { display: 'flex', gap: tokens.spacingHorizontalS, alignItems: 'center' },
  grow: { flexGrow: 1, minWidth: 0 },
});

const TEAM_TYPES = [
  'Site systems support (first point of contact)',
  'Shell support team',
  'Supplier support',
];

/** Team type picker (first point of contact / Shell team / supplier). */
export function TeamTypeSelect(props: {
  label: string;
  value: string;
  disabled: boolean;
  onChange: (v: string) => void;
}) {
  return (
    <Dropdown
      size="small"
      aria-label={props.label}
      value={props.value}
      selectedOptions={props.value ? [props.value] : []}
      placeholder="Choose a type"
      disabled={props.disabled}
      onOptionSelect={(_, d) => props.onChange(d.optionValue ?? '')}
    >
      {TEAM_TYPES.map((t) => (
        <Option key={t} value={t}>
          {t}
        </Option>
      ))}
    </Dropdown>
  );
}

/** Editable table of text rows (same pattern as the contacts table). */
function RowTable<T extends object>(props: {
  title: string;
  addLabel: string;
  rows: T[];
  columns: { key: keyof T & string; label: string; teamType?: boolean }[];
  blank: T;
  editable: boolean;
  onChange: (rows: T[]) => void;
}) {
  const s = useStyles();
  const { rows, editable } = props;
  return (
    <Panel
      title={props.title}
      actions={
        editable ? (
          <Button
            icon={<AddRegular />}
            onClick={() => props.onChange([...rows, { ...props.blank }])}
          >
            {props.addLabel}
          </Button>
        ) : undefined
      }
    >
      {rows.length === 0 ? (
        <Caption1>None yet.</Caption1>
      ) : (
        <div className={s.tableWrap}>
          <Table aria-label={props.title} size="small">
            <TableHeader>
              <TableRow>
                {props.columns.map((c) => (
                  <TableHeaderCell key={c.key}>{c.label}</TableHeaderCell>
                ))}
                {editable && <TableHeaderCell />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r, i) => (
                <TableRow key={i}>
                  {props.columns.map((c) => (
                    <TableCell key={c.key}>
                      {c.teamType ? (
                        <TeamTypeSelect
                          label={`${c.label} of ${props.title} ${i + 1}`}
                          value={String(r[c.key] ?? '')}
                          disabled={!editable}
                          onChange={(v) =>
                            props.onChange(rows.map((x, j) => (j === i ? { ...x, [c.key]: v } : x)))
                          }
                        />
                      ) : (
                        <Input
                          size="small"
                          aria-label={`${c.label} of ${props.title} ${i + 1}`}
                          value={String(r[c.key] ?? '')}
                          disabled={!editable}
                          onChange={(_, d) =>
                            props.onChange(
                              rows.map((x, j) => (j === i ? { ...x, [c.key]: d.value } : x)),
                            )
                          }
                        />
                      )}
                    </TableCell>
                  ))}
                  {editable && (
                    <TableCell>
                      <Button
                        appearance="subtle"
                        icon={<DeleteRegular />}
                        aria-label={`Remove ${props.title} ${i + 1}`}
                        onClick={() => props.onChange(rows.filter((_, j) => j !== i))}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </Panel>
  );
}

function TextList(props: {
  title: string;
  addLabel: string;
  items: string[];
  editable: boolean;
  onChange: (items: string[]) => void;
}) {
  const s = useStyles();
  return (
    <Panel
      title={props.title}
      actions={
        props.editable ? (
          <Button icon={<AddRegular />} onClick={() => props.onChange([...props.items, ''])}>
            {props.addLabel}
          </Button>
        ) : undefined
      }
    >
      <div className={s.stack}>
        {props.items.length === 0 && <Caption1>None yet.</Caption1>}
        {props.items.map((it, i) => (
          <div key={i} className={s.row}>
            <Input
              className={s.grow}
              aria-label={`${props.title} ${i + 1}`}
              value={it}
              disabled={!props.editable}
              onChange={(_, d) =>
                props.onChange(props.items.map((x, j) => (j === i ? d.value : x)))
              }
            />
            {props.editable && (
              <Button
                appearance="subtle"
                icon={<DeleteRegular />}
                aria-label={`Remove ${props.title} ${i + 1}`}
                onClick={() => props.onChange(props.items.filter((_, j) => j !== i))}
              />
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

const MODES = [
  { value: 'components', label: 'Several teams (components)' },
  { value: 'third_party', label: 'One third party end to end' },
];

/** Support flows, routing, scenarios and environments (review step). Orion only drafts these. */
export function SupportFlowPanels(props: {
  landscape: Landscape;
  editable: boolean;
  onPatch: (p: Partial<Landscape>) => void;
}) {
  const s = useStyles();
  const { landscape: l, editable, onPatch } = props;
  const mode = l.support_mode ?? 'components';
  const tp = l.third_party ?? { name: '', contact: '' };
  const blankStep = { title: '', owner: '', detail: '' };
  const stepCols = [
    { key: 'title' as const, label: 'Step' },
    { key: 'owner' as const, label: 'Who' },
    { key: 'detail' as const, label: 'Detail' },
  ];

  return (
    <div className={s.stack}>
      <MessageBar intent="info">
        <MessageBarBody>
          Orion agent draft - each support team must confirm and sign off; contacts are suggestions.
        </MessageBarBody>
      </MessageBar>

      <Panel title="Support mode">
        <Dropdown
          aria-label="Support mode"
          value={MODES.find((m) => m.value === mode)?.label ?? ''}
          selectedOptions={[mode]}
          disabled={!editable}
          onOptionSelect={(_, d) =>
            onPatch({ support_mode: d.optionValue as 'components' | 'third_party' })
          }
        >
          {MODES.map((m) => (
            <Option key={m.value} value={m.value}>
              {m.label}
            </Option>
          ))}
        </Dropdown>
        {mode === 'third_party' && (
          <div className={s.grid}>
            <Input
              aria-label="Third party name"
              placeholder="Third party"
              value={tp.name ?? ''}
              disabled={!editable}
              onChange={(_, d) => onPatch({ third_party: { ...tp, name: d.value } })}
            />
            <Input
              aria-label="Third party contact"
              placeholder="Phone or email"
              value={tp.contact ?? ''}
              disabled={!editable}
              onChange={(_, d) => onPatch({ third_party: { ...tp, contact: d.value } })}
            />
          </div>
        )}
      </Panel>

      {mode === 'components' && (
        <>
          <RowTable
            title="Incident flow"
            addLabel="Add step"
            rows={l.incident_flow ?? []}
            columns={stepCols}
            blank={blankStep}
            editable={editable}
            onChange={(incident_flow) => onPatch({ incident_flow })}
          />
          <div className={s.grid}>
            <RowTable
              title="Routing by issue type"
              addLabel="Add route"
              rows={l.routing ?? []}
              columns={[
                { key: 'issue_type', label: 'Issue type' },
                { key: 'team', label: 'Team' },
              ]}
              blank={{ issue_type: '', team: '' }}
              editable={editable}
              onChange={(routing) => onPatch({ routing })}
            />
            <TextList
              title="Ticket fields"
              addLabel="Add field"
              items={l.ticket_fields ?? []}
              editable={editable}
              onChange={(ticket_fields) => onPatch({ ticket_fields })}
            />
          </div>
          <RowTable
            title="User access flow"
            addLabel="Add step"
            rows={l.uam_flow ?? []}
            columns={stepCols}
            blank={blankStep}
            editable={editable}
            onChange={(uam_flow) => onPatch({ uam_flow })}
          />
          <TextList
            title="Access request must state"
            addLabel="Add field"
            items={l.request_fields ?? []}
            editable={editable}
            onChange={(request_fields) => onPatch({ request_fields })}
          />
          <RowTable
            title="Support scenarios"
            addLabel="Add scenario"
            rows={l.support_scenarios ?? []}
            columns={[
              { key: 'scenario', label: 'Scenario' },
              { key: 'team', label: 'Team' },
              { key: 'team_type', label: 'Team type', teamType: true },
              { key: 'contact', label: 'Contact' },
            ]}
            blank={{
              scenario: '',
              team: '',
              team_type: '',
              contact: 'To be confirmed with the team',
            }}
            editable={editable}
            onChange={(support_scenarios) => onPatch({ support_scenarios })}
          />
        </>
      )}

      <div className={s.grid}>
        <RowTable
          title="Environments"
          addLabel="Add environment"
          rows={l.environments ?? []}
          columns={[
            { key: 'name', label: 'Name' },
            { key: 'url', label: 'URL' },
          ]}
          blank={{ name: '', url: '' }}
          editable={editable}
          onChange={(environments) => onPatch({ environments })}
        />
        <TextList
          title="Proactive alerts"
          addLabel="Add alert"
          items={l.proactive_alerts ?? []}
          editable={editable}
          onChange={(proactive_alerts) => onPatch({ proactive_alerts })}
        />
      </div>
      <Panel title="Solution overview">
        <Textarea
          aria-label="Solution overview"
          rows={3}
          resize="vertical"
          value={l.solution_overview ?? ''}
          disabled={!editable}
          onChange={(_, d) => onPatch({ solution_overview: d.value })}
        />
      </Panel>
    </div>
  );
}
