// Small line icons (24px, currentColor) so the UI doesn't depend on emoji for navigation.
const base = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true }
const I = (d) => function Icon({ size = 24, ...p }) { return <svg {...base} width={size} height={size} {...p}>{d}</svg> }

export const HomeIcon = I(<><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></>)
export const UsersIcon = I(<><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6" /><circle cx="17" cy="9" r="2.5" /><path d="M17 14c2.6 0 4.5 1.8 4.5 4.5" /></>)
export const BellIcon = I(<><path d="M6 16V11a6 6 0 1112 0v5l1.5 2h-15z" /><path d="M10 21h4" /></>)
export const ChatIcon = I(<><path d="M4 5h16v11H9l-5 4z" /><path d="M8 9.5h8M8 12.5h5" /></>)
export const GridIcon = I(<><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>)
export const PlusIcon = I(<path d="M12 5v14M5 12h14" />)
export const CheckIcon = I(<path d="M5 12.5l4.5 4.5L19 7.5" />)
export const ArrowIcon = I(<path d="M5 12h14M13 6l6 6-6 6" />)
export const BackIcon = I(<path d="M19 12H5M11 6l-6 6 6 6" />)
export const CameraIcon = I(<><path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" /></>)
export const MicIcon = I(<><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0014 0M12 18v3" /></>)
export const SparkIcon = I(<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />)
export const SendIcon = I(<path d="M4 12l16-8-6 16-3-7z" />)
export const LinkIcon = I(<><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1" /></>)
export const SunIcon = I(<><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M19 5l-1.5 1.5M6.5 17.5L5 19" /></>)
