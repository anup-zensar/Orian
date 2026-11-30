// Small shared building blocks for the records tabs.
import { useState, type ReactNode } from 'react';
import { Button, Field, Input, Select, Tooltip } from '@fluentui/react-components';
import { useUsers } from '../users/api';
import { useReference } from '../reference/api';
import type { Item } from './api';

/** A button that is disabled with a tooltip reason when `reason` is non-empty. */
export function GuardedButton(props: {
  reason?: string | null;
  onClick?: () => void;
  children: ReactNode;
  appearance?: 'primary' | 'secondary' | 'subtle' | 'outline';
  size?: 'small' | 'medium';
  disabled?: boolean;
  type?: 'button' | 'submit';
}) {
  const blocked = !!props.reason;
  const btn = (
    <Button
      appearance={props.appearance ?? 'secondary'}
      size={props.size}
      type={props.type ?? 'button'}
      disabled={props.disabled}
      disabledFocusable={blocked}
      onClick={blocked ? undefined : props.onClick}
    >
      {props.children}
    </Button>
  );
  if (!blocked) return btn;
  return (
    <Tooltip content={props.reason ?? ''} relationship="description">
      {btn}
    </Tooltip>
  );
}

/** Owner picker over the demo users. */
export function OwnerSelect(props: {
  label: string;
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  allowEmpty?: boolean;
}) {
  const users = useUsers();
  return (
    <Field label={props.label} required={props.required}>
      <Select value={props.value} onChange={(_, d) => props.onChange(d.value)}>
        {(props.allowEmpty || !props.value) && (
          <option value="">{props.allowEmpty ? 'Unassigned' : 'Select a person'}</option>
        )}
        {(users.data ?? []).map((u) => (
          <option key={u.id} value={u.id}>
            {u.name} ({u.role_label || u.role})
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Does every typed word appear in the item's id, title, description or search keywords? */
function itemMatches(item: Item, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = [item.item_id, item.title, item.description, item.keywords].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** 0 when every word hits the id, title or keywords; 1 when only the description matches. */
function itemRank(item: Item, query: string): number {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = [item.item_id, item.title, item.keywords].join(' ').toLowerCase();
  return words.every((w) => hay.includes(w)) ? 0 : 1;
}

/** Checklist item picker (value = playbook item id such as S3-019). Search by words (SAD, PIRA ...). */
export function ItemSelect(props: {
  label: string;
  items: Item[] | undefined;
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  emptyLabel?: string;
}) {
  const [search, setSearch] = useState('');
  const all = props.items ?? [];
  // keep the selected item in the list even when the filter would hide it
  const shown = all
    .filter((i) => i.item_id === props.value || itemMatches(i, search))
    .map((i, order) => ({ i, order, rank: itemRank(i, search) }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((x) => x.i);
  return (
    <Field label={props.label} required={props.required}>
      <Input
        size="small"
        aria-label={`Search ${props.label.toLowerCase()} list`}
        placeholder="Search by words, e.g. SAD, HLD, PIRA"
        value={search}
        onChange={(_, d) => setSearch(d.value)}
      />
      <Select value={props.value} onChange={(_, d) => props.onChange(d.value)}>
        <option value="">{props.emptyLabel ?? 'No linked item'}</option>
        {shown.map((i) => (
          <option key={i.item_id} value={i.item_id}>
            {i.title} ({i.item_id})
          </option>
        ))}
      </Select>
    </Field>
  );
}

/** Gate name for pickers: short plus label, but never the same words twice. */
function gateName(short: string, label: string): string {
  return !label || short.toLowerCase().includes(label.toLowerCase())
    ? short
    : `${short} – ${label}`;
}

/** Gate picker from reference data. */
export function GateSelect(props: {
  label: string;
  value: string;
  onChange: (code: string) => void;
}) {
  const ref = useReference();
  return (
    <Field label={props.label} required>
      <Select value={props.value} onChange={(_, d) => props.onChange(d.value)}>
        {(ref.data?.gates ?? []).map((g) => (
          <option key={g.code} value={g.code}>
            {gateName(g.short, g.label)}
          </option>
        ))}
      </Select>
    </Field>
  );
}
