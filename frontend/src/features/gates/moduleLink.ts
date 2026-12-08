/** Items completed automatically by a module: where to go, and what to tell the person. */
export const MODULE_LINKS: Record<string, { tab: string; label: string; auto: string }> = {
  OCET: {
    tab: 'ocet',
    label: 'Open OCET',
    auto: 'Completes automatically when the OCET is approved.',
  },
  SUPPORT_MODEL: {
    tab: 'support-model',
    label: 'Open support model',
    auto: 'Completes automatically when the support model is agreed.',
  },
};
