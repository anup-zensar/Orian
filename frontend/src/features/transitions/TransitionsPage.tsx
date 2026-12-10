// FR-012 Transitions list: searchable, filterable register of all transitions (spec 8.3).
import { Button, Tooltip, makeStyles, tokens } from '@fluentui/react-components';
import { Add20Regular } from '@fluentui/react-icons';
import { useNavigate } from 'react-router';
import { EmptyState } from '../../components/EmptyState';
import { ErrorState } from '../../components/ErrorState';
import { LoadingState } from '../../components/LoadingState';
import { PageHeader } from '../../components/PageHeader';
import { useMe } from '../users/api';
import { useTransitions } from './api';
import { FilterBar } from './FilterBar';
import { TransitionRegisterTable } from './TransitionRegisterTable';
import { useUrlFilters, type Kind } from './useUrlFilters';
import { useProjectTypes } from '../reference/options';
import { SegmentedTabs } from '../../components/SegmentedTabs';

const PANEL_ID = 'transition-register-panel';

const useStyles = makeStyles({
  switch: { marginBottom: tokens.spacingVerticalM },
});

export function TransitionsPage() {
  const navigate = useNavigate();
  const s = useStyles();
  const { filters, kind, setKind, update, clear, notice } = useUrlFilters();
  const projectTypes = useProjectTypes();
  const me = useMe();
  const canCreate = me.data?.permissions.includes('create_transition') ?? false;
  const denied =
    me.data?.denied_reasons?.create_transition ??
    'You do not have permission to create transitions';
  const q = useTransitions(filters);

  // AI = the project type switches on any AI feature (never by type name). A row whose type is not
  // in the reference data is treated as non-AI.
  const aiTypes = new Set(
    projectTypes
      .filter((p) => p.requires_tiering || p.has_ai_profile || p.has_eval_metrics)
      .map((p) => p.code),
  );
  const all = q.data ?? [];
  const ai = all.filter((t) => aiTypes.has(t.project_type));
  const rows =
    kind === 'ai' ? ai : kind === 'non-ai' ? all.filter((t) => !aiTypes.has(t.project_type)) : all;

  return (
    <>
      <PageHeader
        title="Transitions"
        subtitle="Every transition with live readiness, gaps and RAG."
        actions={
          <Tooltip
            content={canCreate ? 'Start a new transition' : denied}
            relationship="description"
          >
            <Button
              appearance="primary"
              icon={<Add20Regular />}
              disabledFocusable={!canCreate}
              onClick={canCreate ? () => navigate('/transitions/new') : undefined}
            >
              New transition
            </Button>
          </Tooltip>
        }
      />
      <FilterBar
        filters={filters}
        update={update}
        clear={clear}
        showMine
        notice={notice}
        kindActive={kind !== 'all'}
      />
      {q.isLoading ? (
        <LoadingState rows={6} />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data && q.data.length > 0 ? (
        <>
          {/* Under the filter card, right above the rows it narrows: the counts follow the filters. */}
          <div className={s.switch}>
            <SegmentedTabs
              label="Transition kind"
              panelId={PANEL_ID}
              value={kind}
              onChange={(v) => setKind(v as Kind)}
              segments={[
                { value: 'all', label: 'All transitions', shortLabel: 'All', count: all.length },
                { value: 'ai', label: 'AI transitions', shortLabel: 'AI', count: ai.length },
                {
                  value: 'non-ai',
                  label: 'Non-AI transitions',
                  shortLabel: 'Non-AI',
                  count: all.length - ai.length,
                },
              ]}
            />
          </div>
          <div id={PANEL_ID} role="tabpanel">
            {rows.length > 0 ? (
              <TransitionRegisterTable rows={rows} />
            ) : (
              <EmptyState
                message={`No ${kind === 'ai' ? 'AI' : 'non-AI'} transitions match these filters`}
                action={<Button onClick={() => setKind('all')}>Show all transitions</Button>}
              />
            )}
          </div>
        </>
      ) : (
        <EmptyState
          message="No transitions match these filters"
          action={<Button onClick={clear}>Clear filters</Button>}
        />
      )}
    </>
  );
}
