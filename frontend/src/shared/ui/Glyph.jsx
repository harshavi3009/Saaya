// Saaya's own icon set: 24px, rounded strokes with a soft duotone fill. Replaces emoji everywhere.
const S = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round', strokeLinejoin: 'round' }
const F = ({ d, ...p }) => <path d={d} fill="currentColor" fillOpacity=".18" stroke="none" {...p} />

const G = {
  pill: <><rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-35 12 12)" fill="currentColor" fillOpacity=".18" /><rect x="2.5" y="8" width="19" height="8" rx="4" transform="rotate(-35 12 12)" /><path d="M9.6 8.9l5.2 6.2" /></>,
  bowl: <><F d="M4 12h16a8 7 0 01-16 0z" /><path d="M4 12h16a8 7 0 01-16 0z" /><path d="M9 4.5c-1.2 1.4 1.2 2.4 0 4M14 4.5c-1.2 1.4 1.2 2.4 0 4" /></>,
  steps: <><ellipse cx="8" cy="14.5" rx="3" ry="4.6" fill="currentColor" fillOpacity=".18" /><ellipse cx="8" cy="14.5" rx="3" ry="4.6" /><circle cx="8" cy="7.2" r="1.3" /><ellipse cx="16.5" cy="11" rx="3" ry="4.6" /><circle cx="16.5" cy="3.8" r="1.3" /></>,
  heartbeat: <><F d="M12 20.5s-8.5-4.8-8.5-11A4.6 4.6 0 0112 6.6a4.6 4.6 0 018.5 2.9c0 6.2-8.5 11-8.5 11z" /><path d="M12 20.5s-8.5-4.8-8.5-11A4.6 4.6 0 0112 6.6a4.6 4.6 0 018.5 2.9c0 6.2-8.5 11-8.5 11z" /><path d="M6.5 12.5h3l1.5-3 2.5 5 1.5-2h2.5" /></>,
  calendar: <><rect x="4" y="5" width="16" height="15" rx="3.5" fill="currentColor" fillOpacity=".18" /><rect x="4" y="5" width="16" height="15" rx="3.5" /><path d="M4 10h16M8.5 3v4M15.5 3v4" /><circle cx="12" cy="14.5" r="1.2" fill="currentColor" /></>,
  sparkle: <><F d="M11 4l2 5.4 5.4 2-5.4 2-2 5.4-2-5.4-5.4-2 5.4-2z" /><path d="M11 4l2 5.4 5.4 2-5.4 2-2 5.4-2-5.4-5.4-2 5.4-2z" /><path d="M19 3v3M17.5 4.5h3" /></>,
  receipt: <><F d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M6 3h12v18l-3-2-3 2-3-2-3 2z" /><path d="M9.5 8h5M9.5 12h5" /></>,
  pin: <><F d="M12 21.5s-6.5-5.7-6.5-11a6.5 6.5 0 0113 0c0 5.3-6.5 11-6.5 11z" /><path d="M12 21.5s-6.5-5.7-6.5-11a6.5 6.5 0 0113 0c0 5.3-6.5 11-6.5 11z" /><circle cx="12" cy="10.5" r="2.3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  pencil: <><F d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19z" /><path d="M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19zM14 6.5l3.5 3.5" /></>,
  bell: <><F d="M6 16v-5a6 6 0 1112 0v5l1.5 2h-15z" /><path d="M6 16v-5a6 6 0 1112 0v5l1.5 2h-15zM10 21h4" /></>,
  alert: <><F d="M12 3.5l9.5 16.5h-19z" /><path d="M12 3.5l9.5 16.5h-19zM12 10v4.5" /><circle cx="12" cy="17.2" r=".6" fill="currentColor" /></>,
  checkCircle: <><circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".18" stroke="none" /><circle cx="12" cy="12" r="9" /><path d="M7.8 12.4l3 3 5.4-6" /></>,
  xCircle: <><circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".18" stroke="none" /><circle cx="12" cy="12" r="9" /><path d="M9 9l6 6M15 9l-6 6" /></>,
  lifebuoy: <><circle cx="12" cy="12" r="9" fill="currentColor" fillOpacity=".18" stroke="none" /><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3.6" /><path d="M5.6 5.6l3.9 3.9M14.5 14.5l3.9 3.9M18.4 5.6l-3.9 3.9M9.5 14.5l-3.9 3.9" /></>,
  signal: <><path d="M12 19.5h.01" strokeWidth="3" /><path d="M8.5 16a5 5 0 017 0M5.5 12.8a9 9 0 0113 0M2.8 9.6a13 13 0 0118.4 0" /></>,
  stairs: <><F d="M3 20h5v-4h4v-4h4V8h5v12z" /><path d="M3 20h5v-4h4v-4h4V8h5v12" /></>,
  swap: <path d="M4 8h14l-3.5-3.5M20 16H6l3.5 3.5" />,
  link: <><circle cx="9" cy="12" r="5.5" fill="currentColor" fillOpacity=".18" stroke="none" /><circle cx="9" cy="12" r="5.5" /><circle cx="15" cy="12" r="5.5" /></>,
  clipboard: <><F d="M6 5h12v16H6z" /><rect x="6" y="5" width="12" height="16" rx="3" /><rect x="9" y="3" width="6" height="4" rx="1.6" /><path d="M9.5 12h5M9.5 16h3" /></>,
  thumb: <><path d="M7.5 11v9H4v-9zM7.5 11l3.2-6.5a2 2 0 013.7 1.4L13.8 9H19a2 2 0 011.9 2.6l-1.7 6.2a2.5 2.5 0 01-2.4 1.8H7.5" /></>,
  hourglass: <><F d="M7 3.5h10c0 4-3 5.5-5 8.5-2-3-5-4.5-5-8.5z" /><path d="M7 3.5h10c0 4-3 5.5-5 8.5 2 3 5 4.5 5 8.5H7c0-4 3-5.5 5-8.5-2-3-5-4.5-5-8.5zM5.5 3.5h13M5.5 20.5h13" /></>,
  heart: <><F d="M12 20.5s-8.5-4.8-8.5-11A4.6 4.6 0 0112 6.6a4.6 4.6 0 018.5 2.9c0 6.2-8.5 11-8.5 11z" /><path d="M12 20.5s-8.5-4.8-8.5-11A4.6 4.6 0 0112 6.6a4.6 4.6 0 018.5 2.9c0 6.2-8.5 11-8.5 11z" /></>,
  drop: <><F d="M12 3.5s6.5 7 6.5 11.5a6.5 6.5 0 01-13 0C5.5 10.5 12 3.5 12 3.5z" /><path d="M12 3.5s6.5 7 6.5 11.5a6.5 6.5 0 01-13 0C5.5 10.5 12 3.5 12 3.5z" /></>,
  note: <><F d="M5 4h14v12l-5 5H5z" /><path d="M5 4h14v12l-5 5H5zM14 21v-5h5M8.5 9h7M8.5 13h4" /></>,
  leaf: <><F d="M5 19C4 10 9 4 20 4c0 11-6 16-15 15z" /><path d="M5 19C4 10 9 4 20 4c0 11-6 16-15 15zM5 19c3-5 6-8 10-10" /></>,
  offline: <><path d="M12 19.5h.01" strokeWidth="3" /><path d="M8.5 16a5 5 0 013.5-1.4M5.5 12.8a9 9 0 013-1.9M2.8 9.6a13 13 0 013.2-2.3M3 3l18 18" /></>,
  bulb: <><F d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0012 3z" /><path d="M12 3a6 6 0 00-3.5 10.9c.6.5 1 1.2 1 2V17h5v-1.1c0-.8.4-1.5 1-2A6 6 0 0012 3zM9.5 20.5h5" /></>,
  dot: <circle cx="12" cy="12" r="2.5" fill="currentColor" />,
}

export default function Glyph({ name, size = 24, className = '', ...p }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className={className} {...S} {...p}>
      {G[name] || G.dot}
    </svg>
  )
}
