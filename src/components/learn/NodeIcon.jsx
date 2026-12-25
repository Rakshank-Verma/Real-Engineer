// Small 20×20 line icons used inside diagram nodes. Drawn with the current stroke colour.
const paths = {
  client: (
    <>
      <rect x="2.5" y="3.5" width="15" height="10" rx="1.5" />
      <path d="M7 17h6M10 13.5V17" />
    </>
  ),
  mobile: (
    <>
      <rect x="5.5" y="2" width="9" height="16" rx="2" />
      <path d="M9 15h2" />
    </>
  ),
  user: (
    <>
      <circle cx="10" cy="6.5" r="3.3" />
      <path d="M3.5 17.5c.8-3.4 3.4-5.2 6.5-5.2s5.7 1.8 6.5 5.2" />
    </>
  ),
  lb: <path d="M3 7h12m-3-3 3 3-3 3M17 13H5m3-3-3 3 3 3" />,
  server: (
    <>
      <rect x="3" y="3" width="14" height="5.5" rx="1.2" />
      <rect x="3" y="11.5" width="14" height="5.5" rx="1.2" />
      <path d="M6 5.8h.01M6 14.3h.01" />
    </>
  ),
  service: <path d="M10 2.5 16.5 6.2v7.6L10 17.5 3.5 13.8V6.2Z M10 10l6.5-3.8M10 10v7.5M10 10 3.5 6.2" />,
  db: (
    <>
      <ellipse cx="10" cy="5" rx="6.5" ry="2.5" />
      <path d="M3.5 5v10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5V5M3.5 10c0 1.4 2.9 2.5 6.5 2.5s6.5-1.1 6.5-2.5" />
    </>
  ),
  cache: <path d="M11.5 2 4.5 11h5l-1 7 7-9h-5Z" />,
  cdn: (
    <>
      <circle cx="10" cy="10" r="7.2" />
      <path d="M2.8 10h14.4M10 2.8c2 2 3 4.4 3 7.2s-1 5.2-3 7.2c-2-2-3-4.4-3-7.2s1-5.2 3-7.2Z" />
    </>
  ),
  queue: (
    <>
      <rect x="2.5" y="5" width="15" height="10" rx="1.5" />
      <path d="M6.5 5v10M10 5v10M13.5 5v10" />
    </>
  ),
  storage: (
    <>
      <path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5Z" />
      <path d="M3 6.5 10 10l7-3.5M10 10v7" />
    </>
  ),
  worker: (
    <>
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 2.5v2.3M10 15.2v2.3M2.5 10h2.3M15.2 10h2.3M4.7 4.7l1.6 1.6M13.7 13.7l1.6 1.6M4.7 15.3l1.6-1.6M13.7 6.3l1.6-1.6" />
    </>
  ),
  dns: (
    <>
      <path d="M10 2.5v15M4 5h10l2 2.2-2 2.3H4ZM16 11H6l-2 2.2L6 15.5h10Z" />
    </>
  ),
  external: <path d="M6 15.5h8.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6 1.3A2.9 2.9 0 0 0 6 15.5Z" />,
  monitor: <path d="M2.5 10.5h3.2l2-5 3.3 9 2-4h4.5" />,
  lock: (
    <>
      <rect x="4" y="9" width="12" height="8.5" rx="1.5" />
      <path d="M6.8 9V6.5a3.2 3.2 0 0 1 6.4 0V9" />
    </>
  ),
  file: (
    <>
      <path d="M5 2.5h6.5L15 6v11.5H5Z" />
      <path d="M11.5 2.5V6H15M7.5 10h5M7.5 13h5" />
    </>
  ),
  bell: <path d="M5 13.5V9a5 5 0 0 1 10 0v4.5l1.5 1.8h-13ZM8.2 17.3a2 2 0 0 0 3.6 0" />,
  search: (
    <>
      <circle cx="8.5" cy="8.5" r="5" />
      <path d="m12.3 12.3 4.7 4.7" />
    </>
  ),
  pin: (
    <>
      <path d="M10 17.5s5.5-5.2 5.5-9.3a5.5 5.5 0 0 0-11 0c0 4.1 5.5 9.3 5.5 9.3Z" />
      <circle cx="10" cy="8.2" r="2" />
    </>
  ),
  chart: <path d="M3 16.5h14M5.5 13.5V10M9 13.5V6M12.5 13.5V8.5M16 13.5V4" />,
  mail: (
    <>
      <rect x="2.5" y="4.5" width="15" height="11" rx="1.5" />
      <path d="m3 5.5 7 5.5 7-5.5" />
    </>
  ),
  wallet: (
    <>
      <path d="M3 6.5h12.5a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 15V5.5A1.5 1.5 0 0 1 4.5 4H14v2.5" />
      <path d="M13 11.5h1.5" />
    </>
  ),
  trophy: (
    <>
      <path d="M6.5 3.5h7v4a3.5 3.5 0 0 1-7 0Z" />
      <path d="M6.5 5H4a2.5 2.5 0 0 0 2.6 3M13.5 5H16a2.5 2.5 0 0 1-2.6 3M10 11v3M7 17h6M8 14h4v3H8Z" />
    </>
  ),
  bank: <path d="M3 8 10 3.5 17 8ZM4.5 8v6.5M8 8v6.5M12 8v6.5M15.5 8v6.5M3 17h14M3 14.5h14" />,
  ledger: (
    <>
      <rect x="4" y="2.5" width="12" height="15" rx="1.5" />
      <path d="M7 6.5h6M7 9.5h6M7 12.5h3.5" />
    </>
  ),
  video: (
    <>
      <rect x="2.5" y="4.5" width="15" height="11" rx="2" />
      <path d="m8.5 7.5 4 2.5-4 2.5Z" />
    </>
  ),
  // Operating-systems kinds.
  cpu: (
    <>
      <rect x="5" y="5" width="10" height="10" rx="1.5" />
      <rect x="8" y="8" width="4" height="4" />
      <path d="M8 2.5V5M12 2.5V5M8 15v2.5M12 15v2.5M2.5 8H5M2.5 12H5M15 8h2.5M15 12h2.5" />
    </>
  ),
  memory: (
    <>
      <rect x="2.5" y="6" width="15" height="8" rx="1.2" />
      <path d="M5.5 9h1.5v2H5.5ZM9.2 9h1.6v2H9.2ZM13 9h1.5v2H13ZM5 14v2.5M8.3 14v2.5M11.7 14v2.5M15 14v2.5" />
    </>
  ),
  disk: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <circle cx="10" cy="10" r="2" />
      <path d="m11.5 11.5 4 4" />
    </>
  ),
  process: (
    <>
      <rect x="3" y="3.5" width="14" height="13" rx="1.8" />
      <path d="M3 7.5h14M6 11h4M6 13.5h6" />
    </>
  ),
  thread: <path d="M4 3.5c4 2 -2 4.5 2 6.5s-2 4.5 2 6.5M10 3.5c4 2 -2 4.5 2 6.5s-2 4.5 2 6.5M16 3.5v13" />,
  kernel: <path d="M10 2.5 16.5 5v4.8c0 3.9-2.7 6.6-6.5 7.7-3.8-1.1-6.5-3.8-6.5-7.7V5Z M7.3 10l1.9 1.9 3.6-3.8" />,
};

export default function NodeIcon({ kind, ...props }) {
  return (
    <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" {...props}>
      {paths[kind] ?? paths.service}
    </svg>
  );
}

// Accent colour family per node kind, mapped to CSS variables in learn.css.
export const kindTone = {
  client: "blue",
  mobile: "blue",
  user: "blue",
  lb: "violet",
  dns: "violet",
  server: "ink",
  service: "ink",
  worker: "ink",
  db: "green",
  storage: "green",
  file: "green",
  cache: "amber",
  cdn: "amber",
  queue: "rose",
  external: "violet",
  monitor: "rose",
  lock: "rose",
  bell: "amber",
  search: "blue",
  video: "rose",
  pin: "rose",
  chart: "violet",
  mail: "blue",
  wallet: "green",
  trophy: "amber",
  bank: "green",
  ledger: "green",
  cpu: "violet",
  memory: "amber",
  disk: "green",
  process: "blue",
  thread: "blue",
  kernel: "rose",
};
