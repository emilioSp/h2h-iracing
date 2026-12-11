// Identifies the fixed data view selected by Edit Layout.
export const isDashboardPreview = (): boolean =>
  new URLSearchParams(window.location.search).get('mock') === '1';
