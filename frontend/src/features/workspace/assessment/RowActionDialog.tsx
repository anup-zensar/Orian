// Forms opened from an item's row menu, in place on the Gates tab: add condition, request an
// exception, set a dependency. Mounted only while open, so the item list is fetched on demand.
import { useItems } from '../../records/api';
import { CreateConditionDialog, RequestExceptionDialog } from '../../records/ConditionDialogs';
import { DependencyDialog } from '../../records/DependencyDialog';
import { useTransition } from '../../transition/api';
import type { ItemOut } from '../api';

export type RowAction = 'condition' | 'exception' | 'dependency';

export function RowActionDialog(props: {
  transitionId: string;
  action: RowAction;
  /** The checklist item the form starts from (item_id); empty to choose in the form. */
  itemId?: string;
  onClose: () => void;
}) {
  const items = useItems(props.transitionId, { all_gates: 'true' });
  const detail = useTransition(props.transitionId);
  const list = items.data?.items;
  if (props.action === 'condition')
    return (
      <CreateConditionDialog
        transitionId={props.transitionId}
        items={list}
        initialItem={props.itemId}
        currentGate={detail.data?.current_gate}
        onClose={props.onClose}
      />
    );
  if (props.action === 'exception')
    return (
      <RequestExceptionDialog
        transitionId={props.transitionId}
        items={list}
        initialItem={props.itemId}
        onClose={props.onClose}
      />
    );
  return (
    <DependencyDialog
      transitionId={props.transitionId}
      items={list as ItemOut[] | undefined}
      initialItem={props.itemId}
      onClose={props.onClose}
    />
  );
}
