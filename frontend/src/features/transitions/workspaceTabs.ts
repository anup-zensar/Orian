/** Workspace tabs (A-31). The tab is part of the URL so every tab is deep-linkable. */
export const WORKSPACE_TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'gaps', label: 'Gaps' },
  { key: 'evidence', label: 'Evidence' },
  { key: 'gates', label: 'Gates' },
  { key: 'hypercare', label: 'Hypercare' },
  { key: 'ocet', label: 'OCET' },
  { key: 'support-model', label: 'Support model' },
  { key: 'activity', label: 'Activity' },
] as const;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];
