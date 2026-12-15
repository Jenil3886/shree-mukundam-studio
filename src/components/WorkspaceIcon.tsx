const paths = {
  calendar: 'M4 5h16v15H4z M8 3v4 M16 3v4 M4 10h16 M8 14h3',
  inbox: 'M4 5h16v12H8l-4 3z M8 9h8 M8 13h5',
  payment: 'M3 6h18v13H3z M3 10h18 M7 15h4',
  balance: 'M12 3v9 M8 8l4 4 4-4 M4 13v6h16v-6',
  delivery: 'M4 7l3-3h10l3 3v13H4z M4 7h16 M9 13l2 2 4-4',
  photos: 'M4 4h16v16H4z M4 16l5-5 4 4 3-3 4 4 M15 8h.01',
  website: 'M4 5h16v14H4z M4 9h16 M7 7h.01 M10 7h.01',
  arrow: 'M5 12h14 M13 6l6 6-6 6',
  external: 'M7 17L17 7 M7 7h10v10',
  history: 'M3 11a9 9 0 1 1 2 7 M3 5v6h6 M12 7v5l4 2',
  success: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M8 12l3 3 5-6',
  failure: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0 M12 7v6 M12 16v.1',
  auth: 'M10 5V3h10v18H10v-2 M3 12h12 M11 8l4 4-4 4',
  member:
    'M16 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2',
  invitation: 'M3 5h18v14H3z M3 6l9 7 9-7',
  session: 'M3 4h18v13H3z M8 21h8 M12 17v4',
  refresh:
    'M20 10a8 8 0 0 0-14-3L3 10m0-6v6h6 M4 14a8 8 0 0 0 14 3l3-3m0 6v-6h-6',
  search: 'M16 16l4 4 M18 11a7 7 0 1 1-14 0 7 7 0 1 1 14 0',
} as const;

export default function WorkspaceIcon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
