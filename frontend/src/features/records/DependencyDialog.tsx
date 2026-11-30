import { useState } from 'react';
import {
  Button,
  DialogActions,
  DialogBody,
  DialogContent,
  DialogSurface,
  DialogTitle,
  MessageBar,
  MessageBarBody,
} from '@fluentui/react-components';
import { FormFull, FormGrid } from '../../components/layout/FormGrid';
import { ReturnFocusDialog } from '../../components/ReturnFocusDialog';
import { useApiErrorToast } from '../../hooks/useApiErrorToast';
import { usePatchDependsOn, type ItemOut } from '../workspace/api';
import { ItemSelect } from './common';

/** Add "item needs prerequisite first" (BR: dependencies). Mount only while open. */
export function DependencyDialog(props: {
  transitionId: string;
  items: ItemOut[] | undefined;
  onClose: () => void;
}) {
  const patch = usePatchDependsOn(props.transitionId);
  const showError = useApiErrorToast();
  const [itemId, setItemId] = useState('');
  const [prereq, setPrereq] = useState('');
  const item = props.items?.find((i) => i.item_id === itemId);
  const already = !!item && (item.depends_on ?? []).includes(prereq);
  const same = !!itemId && itemId === prereq;
  const valid = !!item && !!prereq && !same && !already;
  const problem = same
    ? 'An item cannot depend on itself.'
    : already
      ? `${itemId} already needs ${prereq} first.`
      : '';

  return (
    <ReturnFocusDialog open onOpenChange={(_, d) => !d.open && props.onClose()}>
      <DialogSurface style={{ maxWidth: 560, width: '95vw' }}>
        <DialogBody>
          <DialogTitle>Add dependency</DialogTitle>
          <DialogContent>
            <FormGrid minColWidth={220}>
              <FormFull>
                <ItemSelect
                  label="Item"
                  items={props.items}
                  value={itemId}
                  onChange={setItemId}
                  required
                  emptyLabel="Choose an item"
                />
              </FormFull>
              <FormFull>
                <ItemSelect
                  label="Needs this first"
                  items={props.items}
                  value={prereq}
                  onChange={setPrereq}
                  required
                  emptyLabel="Choose the prerequisite"
                />
              </FormFull>
              {problem && (
                <FormFull>
                  <MessageBar intent="warning">
                    <MessageBarBody>{problem}</MessageBarBody>
                  </MessageBar>
                </FormFull>
              )}
            </FormGrid>
          </DialogContent>
          <DialogActions>
            <Button appearance="secondary" onClick={props.onClose}>
              Cancel
            </Button>
            <Button
              appearance="primary"
              disabled={!valid || patch.isPending}
              onClick={() =>
                item &&
                patch.mutate(
                  { transitionItemId: item.id, depends_on: [...(item.depends_on ?? []), prereq] },
                  { onSuccess: props.onClose, onError: showError },
                )
              }
            >
              Add dependency
            </Button>
          </DialogActions>
        </DialogBody>
      </DialogSurface>
    </ReturnFocusDialog>
  );
}
