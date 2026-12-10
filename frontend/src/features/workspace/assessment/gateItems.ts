// Which gate panel shows a checklist item on the Gates tab.
import type { ItemOut } from '../api';

/** Statuses that finish an item (completed, compliant or not applicable). */
export const DONE_STATUSES = [
  'Complete',
  'Compliant',
  'Compliant with conditions',
  'N/A',
  'Not applicable',
];

export const isOpenItem = (i: ItemOut) =>
  i.applicability !== 'Not applicable' && !DONE_STATUSES.includes(i.status);

/**
 * The gate whose panel shows the item: its due gate, or the current gate when it is an open item
 * from an earlier gate (those are listed under "Open items from earlier gates").
 */
export function homeGateOf(
  item: ItemOut,
  gateOrder: (code: string) => number,
  currentGate: string,
): string {
  return gateOrder(item.gate) < gateOrder(currentGate) && isOpenItem(item)
    ? currentGate
    : item.gate;
}
