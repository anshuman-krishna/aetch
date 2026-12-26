const paths = {
  search: 'M8.5 3.5a5 5 0 1 0 0 10 5 5 0 0 0 0-10ZM12.2 12.2l4.8 4.8',
  bell: 'M5 14V9a5 5 0 0 1 10 0v5M3 14h14M8.5 17h3',
  mail: 'M3 5h14v10H3ZM3 5l7 6 7-6',
  pin: 'M7 3h6M8 3v5l-3 3h10l-3-3V3M10 11v6',
  plus: 'M10 4v12M4 10h12',
  close: 'M5 5l10 10M15 5 5 15',
  more: 'M4 10h.01M10 10h.01M16 10h.01',
  arrow: 'M4 10h12M11 5l5 5-5 5',
  check: 'M4 10.5 8 15l8-10',
  trash: 'M4 6h12M8 6V4h4v2M6 6l.7 10h6.6L14 6',
  heart: 'M10 16 4 10a3.6 3.6 0 0 1 6-4 3.6 3.6 0 0 1 6 4Z',
  comment: 'M3 4h14v9H9l-4 4v-4H3Z',
  upload: 'M10 13V4M6 8l4-4 4 4M4 16h12',
  download: 'M10 4v9M6 9l4 4 4-4M4 16h12',
  ruler: 'M2 7h16v6H2ZM5 7v3M8 7v2M11 7v3M14 7v2',
  turn: 'M16 10a6 6 0 1 1-2-4.5M14 2v4h-4',
  mirror: 'M10 3v14M8 6 3 14h5ZM12 6l5 8h-5Z',
  person: 'M10 4a3 3 0 1 0 0 6 3 3 0 0 0 0-6ZM4 17a6 6 0 0 1 12 0',
  calendar: 'M3 5h14v12H3ZM3 9h14M7 3v4M13 3v4',
  print: 'M6 7V3h8v4M6 14H3V7h14v7h-3M6 11h8v6H6Z',
  camera: 'M3 6h4l1-2h4l1 2h4v10H3ZM10 8a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
  arm: 'M3 5c4 1 8 1 14 0M3 15c4-2 8-2 14-1M7 8l3 4 3-4',
  flash: 'M4 3h12v14H4ZM10 3v14M4 10h12',
  star: 'M10 3l2.2 4.6 5 .7-3.6 3.5.9 5-4.5-2.4-4.5 2.4.9-5L2.8 8.3l5-.7Z',
  flag: 'M5 17V3h10l-2.5 3.5L15 10H5',
  pen: 'M4 16l1-4L14 3l3 3-9 9ZM12 5l3 3',
} as const;

export type IconName = keyof typeof paths;

/** Decorative by design: whatever it sits in carries the words. */
export function Icon({ name, className = 'size-5' }: { name: IconName; className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="square"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
