const paths = {
  overview: 'M3 4h8v7H3z M14 4h7v7h-7z M3 14h8v6H3z M14 14h7v6h-7z',
  window: 'M3 5h18v14H3z M3 9h18',
  blocked: 'M12 3 20 6v5c0 5-3 8-8 10-5-2-8-5-8-10V6z M9 9l6 6',
  tabs: 'M6 8h14v12H6z M3 16V4h14 M6 12h14',
  recent: 'M4 11a8 8 0 1 1 2 6 M4 6v5h5 M12 8v4l3 2',
  pause: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M10 9v6 M14 9v6',
  appearance: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 3v18 M15 6v12 M18 9v6',
  check: 'M5 12l4.5 4.5L19 7',
  settings: 'M4 6h16 M4 12h16 M4 18h16 M8 4v4 M16 10v4 M10 16v4',
  search: 'M16 10a6 6 0 1 1-12 0 6 6 0 0 1 12 0z M14.5 14.5 20 20',
  sidebar: 'M3 5h18v14H3z M9 5v14',
  add: 'M12 5v14 M5 12h14',
  external: 'M6 18 18 6 M7 6h11v11',
  chevron: 'M9 6l6 6-6 6',
};

export default function NavigationIcon({ name }: { name: keyof typeof paths }) {
  return <svg className="desktopNavIcon" aria-hidden="true" viewBox="0 0 24 24"
    fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
    <path d={paths[name]} />
  </svg>;
}
