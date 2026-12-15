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
