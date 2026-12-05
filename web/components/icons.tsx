// Small inline icons, drawn with thick strokes so they stay readable.
type P = { className?: string };
const base = { fill: "none", stroke: "currentColor", strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
const Svg = ({ className, children }: P & { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" className={className ?? "h-5 w-5"} {...base}>
    {children}
  </svg>
);

export const Sun = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
  </Svg>
);
export const Moon = (p: P) => (
  <Svg {...p}>
    <path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z" />
  </Svg>
);
export const Chat = (p: P) => (
  <Svg {...p}>
    <path d="M4 5h16v11H9l-5 4V5Z" />
  </Svg>
);
export const Close = (p: P) => (
  <Svg {...p}>
    <path d="M6 6l12 12M18 6 6 18" />
  </Svg>
);
export const Mic = (p: P) => (
  <Svg {...p}>
    <rect x="9" y="3" width="6" height="11" rx="3" />
    <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
  </Svg>
);
export const Send = (p: P) => (
  <Svg {...p}>
    <path d="M4 12 20 4l-6 16-3-7-7-1Z" />
  </Svg>
);
export const Speaker = (p: P) => (
  <Svg {...p}>
    <path d="M4 9h4l5-4v14l-5-4H4V9ZM17 9a4 4 0 0 1 0 6" />
  </Svg>
);
export const SpeakerOff = (p: P) => (
  <Svg {...p}>
    <path d="M4 9h4l5-4v14l-5-4H4V9ZM17 9l5 6M22 9l-5 6" />
  </Svg>
);
export const Drop = (p: P) => (
  <Svg {...p}>
    <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11Z" />
  </Svg>
);
export const Ruler = (p: P) => (
  <Svg {...p}>
    <path d="M3 15 15 3l6 6L9 21l-6-6ZM7 11l2 2M10 8l2 2M13 5l2 2" />
  </Svg>
);
export const Box = (p: P) => (
  <Svg {...p}>
    <path d="M3 8l9-5 9 5v8l-9 5-9-5V8ZM3 8l9 5 9-5M12 13v8" />
  </Svg>
);
export const Swap = (p: P) => (
  <Svg {...p}>
    <path d="M4 8h14l-3-3M20 16H6l3 3" />
  </Svg>
);
export const Medal = (p: P) => (
  <Svg {...p}>
    <path d="M8 3h8l-2 6h-4L8 3Z" />
    <circle cx="12" cy="15" r="6" />
    <path d="m12 12 1 2 2 .3-1.500 1.400.400 2.100L12 16.800l-1.900 1 .400-2.100L9 14.300l2-.300 1-2Z" />
  </Svg>
);
export const Calendar = (p: P) => (
  <Svg {...p}>
    <rect x="3" y="5" width="18" height="16" rx="3" />
    <path d="M3 10h18M8 3v4M16 3v4M8 15l3 3 5-6" />
  </Svg>
);
export const Arrow = (p: P) => (
  <Svg {...p}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </Svg>
);
export const Gear = (p: P) => (
  <Svg {...p}>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.100 2.100M4.900 19.100 7 17M17 7l2.100-2.100" />
  </Svg>
);
