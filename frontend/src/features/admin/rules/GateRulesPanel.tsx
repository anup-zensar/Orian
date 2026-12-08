import { useState } from 'react';
import { Switch, makeStyles, tokens } from '@fluentui/react-components';
import { ErrorState } from '../../../components/ErrorState';
import { LoadingState } from '../../../components/LoadingState';
import type { ThresholdsAdmin } from '../../../api/types';
import { usePutThresholds, useThresholds } from '../peopleRulesApi';
import { ReasonsBar, SaveBar } from '../peopleRulesUi';
import { useDirty } from '../useDirty';
import { useSuccessToast } from '../useSavedToast';

const useStyles = makeStyles({
  note: { color: tokens.colorNeutralForeground3, margin: 0 },
});

function Editor({ data }: { data: ThresholdsAdmin }) {
  const s = useStyles();
  const saved = data.thresholds.gates?.only_key_deliverables_block ?? true;
  const [keyOnly, setKeyOnly] = useState(saved);
  const dirty = useDirty(keyOnly, 'gate-rules');
  const save = usePutThresholds();
  const ok = useSuccessToast();

  return (
    <>
      <Switch
        label="Only key deliverables block a gate"
        checked={keyOnly}
        onChange={(_, d) => setKeyOnly(d.checked)}
      />
      <p className={s.note}>
        {keyOnly
          ? 'On: a gate can go ahead once its key deliverables are done (plus approvals and the fixed AtO and closure checks). Other open items show as gaps and conditions are optional.'
          : 'Off: every open item due by the gate must be done or covered by a condition (full rules).'}
      </p>
      <ReasonsBar error={save.error} />
      <SaveBar
        dirty={dirty}
        saving={save.isPending}
        onSave={() =>
          save.mutate(
            {
              ...data.thresholds,
              gates: { only_key_deliverables_block: keyOnly },
            },
            { onSuccess: () => ok('Saved - applies immediately') },
          )
        }
        onDiscard={() => {
          setKeyOnly(saved);
          save.reset();
        }}
      />
    </>
  );
}

export function GateRulesPanel() {
  const q = useThresholds();
  if (q.isLoading) return <LoadingState rows={2} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return q.data ? <Editor key={q.dataUpdatedAt} data={q.data} /> : null;
}
