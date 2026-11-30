import { useState } from 'react';
import {
  Badge,
  Button,
  Field,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHeader,
  TableHeaderCell,
  TableRow,
  Tag,
  makeStyles,
} from '@fluentui/react-components';
import { download } from '../../../api/client';
import { DataTable } from '../../../components/DataTable';
import { EmptyState } from '../../../components/EmptyState';
import { ErrorState } from '../../../components/ErrorState';
import { LoadingState } from '../../../components/LoadingState';
import { PageHeader } from '../../../components/PageHeader';
import { useApiErrorToast } from '../../../hooks/useApiErrorToast';
import { formatDate } from '../../../lib/format';
import { useOptionLabel, useOptions } from '../../reference/options';
import { useEvidence, useItems, useValidateEvidence, type Evidence } from '../../records/api';
import { GuardedButton } from '../../records/common';
import { useRecordStyles, usePerm, useUrlParams } from '../../records/hooks';
import { AddEvidenceDialog } from '../../records/EvidenceDialogs';
import type { TabProps } from '../types';

const useStyles = makeStyles({
  // Titles wrap at word boundaries (never mid-word) and keep a readable minimum width.
  wrapCell: {
    minWidth: '110px',
    whiteSpace: 'normal',
    overflowWrap: 'normal',
    wordBreak: 'normal',
    verticalAlign: 'top',
  },
  linkText: { overflowWrap: 'anywhere' },
});

/** Column widths (the table layout is fixed, so widths come from the header row). */
const HEADER_WIDTH: Record<string, number | undefined> = {
  ID: 72,
  Title: 140,
  Item: 140,
  Type: 80,
  'Submitted by': 96,
  Status: 90,
  Review: 140,
  '': 100,
};

const STATUS_COLOR = { Submitted: 'informative', Accepted: 'success', Rejected: 'danger' } as const;

function sameWords(ev: Evidence, query: string, extra: string[]): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = [
    ev.title,
    ev.item_id ?? '',
    ev.item_title ?? '',
    ev.url,
    ev.text ?? '',
    ev.submitted_by?.name ?? '',
    ...extra,
  ]
    .join(' ')
    .toLowerCase();
  return words.every((w) => hay.includes(w));
}

function isHttp(url: string): boolean {
  return /^https?:\/\//i.test(url);
}

/** Evidence tab (FR-033, spec 8.7 d): searchable list, add dialog, Orion validation, download. */
export function EvidenceTab({ transitionId }: TabProps) {
  const s = useRecordStyles();
  const c = useStyles();
  const types = useOptions('evidence_types');
  const statuses = useOptions('evidence_statuses');
  const typeLabel = useOptionLabel();
  // What a type needs (list setting 'needs'): a link URL or pasted text; 'system' types are generated.
  const typeMeta = (type: string) => types.find((o) => o.value === type)?.meta ?? {};
  const { params, set } = useUrlParams();
  const showError = useApiErrorToast();
  const filters = {
    item: params.get('item') ?? undefined,
    type: params.get('type') ?? undefined,
    status: params.get('status') ?? undefined,
  };
  const list = useEvidence(transitionId, filters);
  const items = useItems(transitionId, { all_gates: 'true', applicability: 'all' });
  const manage = usePerm('manage_evidence', transitionId);
  const addOpen = params.get('new') === '1';
  const validate = useValidateEvidence(transitionId);
  const [search, setSearch] = useState('');
  // "Submit again" on a rejected row opens the add dialog with its item and title filled in.
  const [again, setAgain] = useState<Evidence | null>(null);
  // the item's search keywords (PIRA, SAD ...) also match, like the item picker
  const keywordsOf = (id: string | null) =>
    (items.data?.items ?? []).find((i) => i.item_id === id)?.keywords ?? '';
  const rows = (list.data ?? []).filter((ev) =>
    sameWords(ev, search, [
      keywordsOf(ev.item_id),
      typeLabel('evidence_types', ev.type),
      typeLabel('evidence_statuses', ev.status),
    ]),
  );

  const closeAdd = () => {
    set({ new: undefined });
    setAgain(null);
  };

  return (
    <div className={s.stack}>
      <PageHeader
        as="h2"
        title="Evidence"
        subtitle="Files, links and sign-offs that back up checklist items."
        actions={
          <GuardedButton
            appearance="primary"
            reason={manage.reason}
            onClick={() => set({ new: '1' }, false)}
          >
            Add evidence
          </GuardedButton>
        }
      />
      <div className={s.row}>
        <Field label="Search">
          <Input
            style={{ width: 360, maxWidth: '100%' }}
            placeholder="Search item, title, file or link"
            value={search}
            onChange={(_, d) => setSearch(d.value)}
          />
        </Field>
        <Field label="Type">
          <Select
            value={filters.type ?? ''}
            onChange={(_, d) => set({ type: d.value || undefined })}
          >
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Status">
          <Select
            value={filters.status ?? ''}
            onChange={(_, d) => set({ status: d.value || undefined })}
          >
            <option value="">All statuses</option>
            {statuses.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {filters.item && (
        <div className={s.row}>
          <Tag
            dismissible
            dismissIcon={{ 'aria-label': 'Show all items' }}
            onClick={() => set({ item: undefined })}
          >
            Item {filters.item}
          </Tag>
        </div>
      )}

      {list.isPending ? (
        <LoadingState rows={5} />
      ) : list.isError ? (
        <ErrorState error={list.error} />
      ) : rows.length === 0 ? (
        <EmptyState
          message="No evidence matches these filters yet."
          action={
            <GuardedButton reason={manage.reason} onClick={() => set({ new: '1' }, false)}>
              Add evidence
            </GuardedButton>
          }
        />
      ) : (
        <DataTable label="Evidence">
          <Table aria-label="Evidence" size="small" style={{ minWidth: 740 }}>
            <TableHeader>
              <TableRow>
                {['ID', 'Title', 'Item', 'Type', 'Submitted by', 'Status', 'Review', ''].map(
                  (h) => (
                    <TableHeaderCell
                      key={h || 'actions'}
                      className={h === '' ? s.stickyEnd : undefined}
                      style={{ width: HEADER_WIDTH[h] }}
                    >
                      {h}
                    </TableHeaderCell>
                  ),
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((ev) => (
                <TableRow key={ev.id}>
                  <TableCell style={{ whiteSpace: 'nowrap' }}>{ev.id}</TableCell>
                  <TableCell className={c.wrapCell}>
                    <div>{ev.title}</div>
                    {!ev.has_file && ev.url && isHttp(ev.url) && (
                      <a
                        className={c.linkText}
                        href={ev.url}
                        target="_blank"
                        rel="noreferrer noopener"
                      >
                        Open link
                      </a>
                    )}
                    {typeMeta(ev.type).needs === 'text' && ev.text && (
                      <div className={s.muted}>{ev.text}</div>
                    )}
                  </TableCell>
                  <TableCell className={c.wrapCell}>
                    {ev.item_id ? `${ev.item_id} – ${ev.item_title ?? ''}` : '–'}
                  </TableCell>
                  <TableCell>
                    {typeMeta(ev.type).system ? (
                      <Badge appearance="tint" color="brand">
                        {typeLabel('evidence_types', ev.type)} artefact
                      </Badge>
                    ) : (
                      typeLabel('evidence_types', ev.type)
                    )}
                  </TableCell>
                  <TableCell>
                    {ev.submitted_by?.name ?? 'System'}
                    <div className={s.muted}>{formatDate(ev.created_at)}</div>
                  </TableCell>
                  <TableCell>
                    <Badge appearance="tint" color={STATUS_COLOR[ev.status]}>
                      {typeLabel('evidence_statuses', ev.status)}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    {ev.validated_by_orion ? (
                      <Badge appearance="tint" color="brand">
                        Orion agent
                      </Badge>
                    ) : ev.reviewed_by ? (
                      `${ev.reviewed_by.name}, ${formatDate(ev.reviewed_at)}`
                    ) : (
                      '–'
                    )}
                    {ev.review_note && <div className={s.muted}>{ev.review_note}</div>}
                  </TableCell>
                  <TableCell className={s.stickyEnd}>
                    <div className={s.row}>
                      {ev.status === 'Submitted' && (
                        <GuardedButton
                          size="small"
                          reason={manage.reason}
                          onClick={() => validate.mutate(ev.id, { onError: showError })}
                        >
                          Validate with Orion
                        </GuardedButton>
                      )}
                      {ev.status === 'Rejected' && (
                        <GuardedButton
                          size="small"
                          reason={manage.reason}
                          onClick={() => setAgain(ev)}
                        >
                          Submit again
                        </GuardedButton>
                      )}
                      {ev.has_file && (
                        <Button
                          size="small"
                          appearance="subtle"
                          onClick={() =>
                            download(
                              `/evidence/${encodeURIComponent(ev.id)}/download`,
                              ev.title,
                            ).catch(showError)
                          }
                        >
                          Download
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </DataTable>
      )}

      {(addOpen || again) && (
        <AddEvidenceDialog
          key={again?.id ?? 'new'}
          transitionId={transitionId}
          open
          onClose={closeAdd}
          items={items.data?.items}
          initialItem={again ? (again.item_id ?? undefined) : (params.get('item') ?? undefined)}
          initialTitle={again?.title}
          title={again ? 'Submit again' : undefined}
        />
      )}
    </div>
  );
}
