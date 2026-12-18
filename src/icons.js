const shapes = {
  warehouse: 'M2 8l10-5 10 5-10 5-10-5zm0 5l10 5 10-5M2 18l10 5 10-5',
  thermal: 'M10 14V5a2 2 0 1 1 4 0v9a4 4 0 1 1-4 0zm2 2v3m-1-9h2m-2-3h2',
  prep: 'm12 2 4.2 2.5v5L12 12 7.8 9.5v-5L12 2zm-5.5 9.5 4.2 2.5v5l-4.2 2.5L2.3 19v-5l4.2-2.5zm11 0 4.2 2.5v5l-4.2 2.5-4.2-2.5v-5l4.2-2.5z',
  factory: 'M2 21h20M4 21V10l5-3v14m0-11 6-6v17m0-10 5 3v7M6.4 14h.2m-.2 3h.2m5.4-5h.2m-.2 4h.2m5.4 1h.2',
  chevron: 'm5 5 6 7-6 7m7-14 6 7-6 7',
  reset: 'M20 7v5h-5m4.9-.5a8 8 0 1 0-1.8 6.5',
  sound: 'M3 9v6h4l5 4V5L7 9H3zm13-1a5 5 0 0 1 0 8m2-11a9 9 0 0 1 0 14',
  muted: 'M3 9v6h4l5 4V5L7 9H3zm13 1 5 5m0-5-5 5',
  expand: 'M9 4H4v5m11-5h5v5m0 6v5h-5M4 15v5h5',
  collapse: 'M4 9h5V4m11 5h-5V4m0 16v-5h5M9 20v-5H4',
};

export function icon(key) {
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + shapes[key] + '"/></svg>';
}
