// One checklist row. Memoised so a 300-row list stays fast (only rows whose props change re-render).
import { memo, useState } from 'react';
import { useNavigate } from 'react-router';
import dayjs from 'dayjs';
import {
  Badge,
  Button,
  Caption1,
  Checkbox,
  Menu,
  MenuItem,
  MenuList,
  MenuPopover,
  MenuTrigger,
  Select,
  Tooltip,
  makeStyles,
  mergeClasses,
  tokens,
} from '@fluentui/react-components';
import {
  ChevronDown20Regular,
  ChevronRight20Regular,
  LockClosed16Regular,
  MoreHorizontal20Regular,
} from '@fluentui/react-icons';
import { ActorBadge } from '../../../components/ActorBadge';
import { LensChip } from '../../../components/LensChip';
import type { ActorType, Lens } from '../../../theme/tokens';
import { useReference } from '../../reference/api';
import {
  colorForOption,
  itemStatusList,
  optionLabelFrom,
  useOptionLabel,
} from '../../reference/options';
import type { ItemOut } from '../api';
import type { RowAction } from './RowActionDialog';
import { ROW_GRID } from './rowLayout';

const useStyles = makeStyles({
  row: {
    display: 'grid',
    gridTemplateColumns: ROW_GRID,
    alignItems: 'center',
    columnGap: tokens.spacingHorizontalS,
    padding: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalS} ${tokens.spacingVerticalXS} 0`,
    backgroundColor: tokens.colorNeutralBackground1,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  highlight: {
    backgroundColor: tokens.colorPaletteYellowBackground1,
    outline: `2px solid ${tokens.colorPaletteYellowBorderActive}`,
  },
  excluded: { color: tokens.colorNeutralForeground3 },
  title: { display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 },
  titleText: {
    display: '-webkit-box',
    WebkitLineClamp: 2,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden',
    overflowWrap: 'break-word',
    lineHeight: tokens.lineHeightBase300,
  },
  cell: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
  marks: { display: 'flex', gap: tokens.spacingHorizontalXS, flexWrap: 'wrap' },
  detail: {
    display: 'grid',
    gridTemplateColumns: 'max-content minmax(0, 1fr)',
    gap: `${tokens.spacingVerticalXS} ${tokens.spacingHorizontalL}`,
    padding: tokens.spacingVerticalM,
    paddingLeft: '64px',
    backgroundColor: tokens.colorNeutralBackground2,
    borderBottom: `1px solid ${tokens.colorNeutralStroke2}`,
  },
  label: { color: tokens.colorNeutralForeground3 },
  updated: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: tokens.spacingHorizontalS,
    alignItems: 'center',
  },
  de: { minWidth: '96px' },
});

export interface RowPermissions {
  permissions: readonly string[];
  denied: Readonly<Record<string, string>>;
}

export interface ItemRowProps {
  item: ItemOut;
  transitionId: string;
  selectable: boolean;
  selected: boolean;
  highlighted: boolean;
  autoOpen: boolean;
  busy: boolean;
  deOptions: readonly string[];
  perms: RowPermissions;
  onSelect: (id: number, checked: boolean) => void;
  onStatus: (item: ItemOut, status: string) => void;
  onDesignEffectiveness: (item: ItemOut, value: string) => void;
  onInclude: (item: ItemOut) => void;
  /** Row-menu forms that open in place (condition, exception, dependency). */
  onAction: (kind: RowAction, item: ItemOut) => void;
}

function ItemRowImpl(p: ItemRowProps) {
  const s = useStyles();
  const optionLabel = useOptionLabel();
  const navigate = useNavigate();
  const { item } = p;
  const { data: reference } = useReference();
  const [open, setOpen] = useState(p.autoOpen);
  const blockedBy = item.blocked_by ?? [];
  const excluded = item.applicability === 'Not applicable';
  const itemDone = ['Complete', 'Compliant', 'Compliant with conditions'].includes(item.status);
  const base = `/transitions/${encodeURIComponent(p.transitionId)}`;
  const pid = encodeURIComponent(item.item_id);
  const go = (path: string) => navigate(`${base}/${path}`);
  const can = (perm: string) => p.perms.permissions.includes(perm);
  const menuItem = (perm: string, label: string, path: string) => (
    <MenuItem
      key={label}
      disabled={!can(perm)}
      secondaryContent={can(perm) ? undefined : (p.perms.denied[perm] ?? 'Not permitted')}
      onClick={() => go(path)}
    >
      {label}
    </MenuItem>
  );

  const actionItem = (perm: string, label: string, kind: RowAction, denied?: string) => (
    <MenuItem
      key={label}
      disabled={!can(perm)}
      secondaryContent={can(perm) ? undefined : (denied ?? p.perms.denied[perm] ?? 'Not permitted')}
      onClick={() => p.onAction(kind, item)}
    >
      {label}
    </MenuItem>
  );

  // Bring back an item a person marked not applicable; tier / project-type exclusions follow the tier.
  const scopePerms =
    item.lens === 'Compliance'
      ? ['update_c_status']
      : item.lens === 'Technical'
        ? ['update_bt_status', 'update_t_status']
        : ['update_bt_status'];
  const canInclude = item.can_edit && scopePerms.some(can);
  const includeAgain =
    excluded && item.excluded_by !== 'tier' && item.excluded_by !== 'project_type';

  const statusSelect = (
    <Select
      size="small"
      aria-label={`Status of ${item.item_id}`}
      value={item.status}
      disabled={!item.can_edit || p.busy}
      title={item.can_edit ? undefined : (item.edit_denied_reason ?? undefined)}
      onChange={(_, d) => d.value !== item.status && p.onStatus(item, d.value)}
    >
      {item.allowed_statuses
        // Key deliverables can never be Not applicable (the server enforces it too)
        .filter((st) => !(item.key_deliverable && (st === 'N/A' || st === 'Not applicable')))
        .map((st) => (
          <option key={st} value={st}>
            {optionLabel(itemStatusList(item.lens), st)}
          </option>
        ))}
    </Select>
  );

  // What the evidence on this item means for the person (counts come from the items API).
  const validated = item.evidence_validated ?? 0;
  const evBadge = (text: string, color: 'success' | 'warning' | 'informative', title: string) => (
    <Badge
      size="small"
      appearance="tint"
      color={color}
      title={title}
      style={{ cursor: 'pointer' }}
      onClick={() => go(`evidence?item=${pid}`)}
    >
      {text}
    </Badge>
  );
  const isCompliance = item.lens === 'Compliance';
  let evidenceBadge: React.ReactNode = null;
  if (!itemDone && !item.linked_module) {
    if (validated > 0) {
      evidenceBadge = evBadge(
        item.requires_evidence
          ? `Evidence attached · mark ${isCompliance ? 'Compliant' : 'Completed'}`
          : 'Evidence attached',
        'success',
        isCompliance
          ? 'Validated evidence is attached. Set Design effectiveness (expand this row), then set the status to Compliant. Click to see the evidence.'
          : 'Validated evidence is attached. Set the status to Completed. Click to see the evidence.',
      );
    } else if (item.evidence_count > 0) {
      evidenceBadge = evBadge(
        'Evidence not validated',
        'warning',
        'None of the evidence on this item is validated (rejected or still waiting). Click to see it.',
      );
    } else if (item.requires_evidence) {
      evidenceBadge = (
        <Badge size="small" appearance="outline" title="Needs validated evidence to complete">
          Needs evidence
        </Badge>
      );
    }
  } else if (itemDone && validated > 0) {
    evidenceBadge = evBadge('Evidence attached', 'informative', 'Click to see the evidence.');
  }

  return (
    <>
      <div
        id={`item-${item.item_id}`}
        className={mergeClasses(s.row, p.highlighted && s.highlight, excluded && s.excluded)}
        role="row"
      >
        <div>
          {p.selectable && (
            <Checkbox
              aria-label={`Select ${item.item_id}`}
              checked={p.selected}
              onChange={(_, d) => p.onSelect(item.id, !!d.checked)}
            />
          )}
        </div>
        <Button
          appearance="subtle"
          size="small"
          icon={open ? <ChevronDown20Regular /> : <ChevronRight20Regular />}
          aria-expanded={open}
          aria-label={open ? `Collapse ${item.item_id}` : `Expand ${item.item_id}`}
          onClick={() => setOpen((o) => !o)}
        />
        <strong>{item.item_id}</strong>
        <div className={s.title}>
          <span className={s.titleText} title={item.title}>
            {item.title}
          </span>
          <div className={s.marks}>
            {item.key_deliverable && (
              <Badge size="small" appearance="tint" color="brand">
                Key deliverable
              </Badge>
            )}
            {evidenceBadge}
            {blockedBy.length > 0 && (
              <Badge
                size="small"
                appearance="tint"
                color="warning"
                icon={<LockClosed16Regular />}
                title={`Cannot be completed until ${blockedBy.join(', ')} is done`}
              >
                Waiting for {blockedBy.join(', ')}
              </Badge>
            )}
            {item.tier_to_confirm && (
              <Badge size="small" appearance="tint" color="warning">
                tier to confirm
              </Badge>
            )}
            {item.lens_is_suggested && (
              <Badge size="small" appearance="tint" color="informative">
                lens suggested
              </Badge>
            )}
            {excluded && (
              <Badge size="small" appearance="outline">
                Not applicable{item.excluded_by ? ` (${item.excluded_by.replace('_', ' ')})` : ''}
              </Badge>
            )}
            {item.gap_severity && (
              <Badge
                size="small"
                appearance="tint"
                color={colorForOption(reference, 'severities', item.gap_severity)}
              >
                {optionLabelFrom(reference, 'severities', item.gap_severity)}
              </Badge>
            )}
            {item.covered && (
              <Badge size="small" appearance="tint" color="success">
                {item.exception_status === 'Approved' && !item.open_condition_id
                  ? `covered by approved exception${item.exception_ref ? ` ${item.exception_ref}` : ''}`
                  : `covered by condition${item.open_condition_id ? ` ${item.open_condition_id}` : ''}`}
              </Badge>
            )}
          </div>
        </div>
        <LensChip lens={item.lens as Lens} />
        <Caption1 className={s.cell} title={item.owner?.name ?? 'Unassigned'}>
          {item.owner?.name ?? 'Unassigned'}
        </Caption1>
        <div>
          {item.can_edit ? (
            statusSelect
          ) : (
            <Tooltip
              content={item.edit_denied_reason ?? 'You cannot edit this item'}
              relationship="description"
            >
              <span>{statusSelect}</span>
            </Tooltip>
          )}
        </div>
        <Menu>
          <MenuTrigger disableButtonEnhancement>
            <Button
              appearance="subtle"
              size="small"
              icon={<MoreHorizontal20Regular />}
              aria-label={`Actions for ${item.item_id}`}
            />
          </MenuTrigger>
          <MenuPopover>
            <MenuList>
              {menuItem('manage_evidence', 'Add evidence', `evidence?item=${pid}&new=1`)}
              {menuItem('manage_actions', 'Create action', `gaps?new=1&item=${pid}`)}
              {actionItem('manage_conditions', 'Add condition', 'condition')}
              {item.lens === 'Compliance' &&
                actionItem('request_exception', 'Request exception', 'exception')}
              {actionItem(
                'manage_conditions',
                'Dependencies',
                'dependency',
                'Only the OR focal or IRM can set item dependencies',
              )}
              {includeAgain && (
                <MenuItem
                  disabled={!canInclude}
                  secondaryContent={
                    canInclude
                      ? undefined
                      : (item.edit_denied_reason ??
                        p.perms.denied[scopePerms[0]] ??
                        'Not permitted')
                  }
                  onClick={() => p.onInclude(item)}
                >
                  Include again
                </MenuItem>
              )}
              <MenuItem onClick={() => go(`activity?entity=TransitionItem&entityId=${item.id}`)}>
                View audit
              </MenuItem>
            </MenuList>
          </MenuPopover>
        </Menu>
      </div>
      {open && (
        <div className={s.detail}>
          <span className={s.label}>Item</span>
          <span>{item.title}</span>
          <span className={s.label}>Description</span>
          <span>{item.description || '–'}</span>
          {item.detail && (
            <>
              <span className={s.label}>Detail</span>
              <span>{item.detail}</span>
            </>
          )}
          {item.lens === 'Compliance' && (
            <>
              <span className={s.label}>Design effectiveness</span>
              <span className={s.de}>
                <Select
                  size="small"
                  aria-label={`Design effectiveness of ${item.item_id}`}
                  value={item.design_effectiveness ?? '–'}
                  disabled={!item.can_edit || p.busy}
                  title={item.can_edit ? undefined : (item.edit_denied_reason ?? undefined)}
                  onChange={(_, d) => p.onDesignEffectiveness(item, d.value)}
                >
                  {p.deOptions.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </Select>
              </span>
            </>
          )}
          <span className={s.label}>Evidence</span>
          <span>
            <Button
              appearance="transparent"
              size="small"
              aria-label={`${item.evidence_count} evidence for ${item.item_id}`}
              onClick={() => go(`evidence?item=${pid}`)}
            >
              {item.evidence_count}
            </Button>
          </span>
          <span className={s.label}>Last updated</span>
          <span className={s.updated}>
            <Caption1>
              {item.last_updated_by?.name ?? '–'} · {dayjs(item.updated_at).format('D MMM HH:mm')}
            </Caption1>
            <ActorBadge actor={item.last_updated_source as ActorType} />
          </span>
          <span className={s.label}>Category</span>
          <span>
            {item.category} · {item.kind} · due {item.gate_short} · {item.tier_label}
          </span>
          {item.note && (
            <>
              <span className={s.label}>Note</span>
              <span>{item.note}</span>
            </>
          )}
          {item.na_reason && (
            <>
              <span className={s.label}>N/A reason</span>
              <span>{item.na_reason}</span>
            </>
          )}
          {item.open_condition_id && (
            <>
              <span className={s.label}>Condition</span>
              <span>{item.open_condition_id} (open)</span>
            </>
          )}
          {item.exception_ref && (
            <>
              <span className={s.label}>Exception</span>
              <span>
                {item.exception_ref}
                {item.exception_status ? ` · ${item.exception_status}` : ''}
              </span>
            </>
          )}
          {(item.depends_on ?? []).length > 0 && (
            <>
              <span className={s.label}>Needs first</span>
              <span>{(item.depends_on ?? []).join(', ')}</span>
            </>
          )}
          {item.linked_module && (
            <>
              <span className={s.label}>Linked module</span>
              <span>{item.linked_module}</span>
            </>
          )}
        </div>
      )}
    </>
  );
}

export const ItemRow = memo(ItemRowImpl);
