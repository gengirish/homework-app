/** The line icons from the approved wireframes. Always decorative: put the meaning in text. */
const shapes = {
  home: (
    <>
      <path d="M3 11l9-8 9 8"/>
      <path d="M5 10v10h14V10"/>
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="3.5"/>
      <path d="M2.5 20c.5-4 3.5-6 6.5-6s6 2 6.5 6"/>
      <path d="M16 4.7a3.5 3.5 0 010 6.6"/>
      <path d="M18 14.5c2 .8 3.2 2.7 3.5 5.5"/>
    </>
  ),
  book: (
    <>
      <path d="M4 4h12a3 3 0 013 3v13H7a3 3 0 01-3-3z"/>
      <path d="M4 17a3 3 0 013-3h12"/>
    </>
  ),
  chat: (
    <>
      <path d="M4 5h16v11H9l-5 4z"/>
    </>
  ),
  chart: (
    <>
      <path d="M4 20V4"/>
      <path d="M4 20h16"/>
      <path d="M8 16v-5"/>
      <path d="M13 16V8"/>
      <path d="M18 16v-3"/>
    </>
  ),
  check: (
    <>
      <path d="M5 12.5l4.5 4.5L19 7.5"/>
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9"/>
      <path d="M12 7v5l3 2"/>
    </>
  ),
  alert: (
    <>
      <path d="M12 3l10 18H2z"/>
      <path d="M12 10v5"/>
      <path d="M12 18v.01"/>
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width="14" height="9" rx="2"/>
      <path d="M8 11V8a4 4 0 018 0v3"/>
    </>
  ),
  file: (
    <>
      <path d="M6 3h8l5 5v13H6z"/>
      <path d="M14 3v5h5"/>
    </>
  ),
  plus: (
    <>
      <path d="M12 5v14"/>
      <path d="M5 12h14"/>
    </>
  ),
  x: (
    <>
      <path d="M6 6l12 12"/>
      <path d="M18 6L6 18"/>
    </>
  ),
  info: (
    <>
      <circle cx="12" cy="12" r="9"/>
      <path d="M12 11v5"/>
      <path d="M12 8v.01"/>
    </>
  ),
  eyeoff: (
    <>
      <path d="M3 3l18 18"/>
      <path d="M10.6 6.1A9 9 0 0121 12a13 13 0 01-3 3.9"/>
      <path d="M6.2 7.3A13 13 0 003 12s3.5 6 9 6a8 8 0 003.3-.7"/>
    </>
  ),
  back: (
    <>
      <path d="M15 5l-7 7 7 7"/>
    </>
  ),
  upload: (
    <>
      <path d="M12 16V4"/>
      <path d="M7 9l5-5 5 5"/>
      <path d="M4 20h16"/>
    </>
  ),
  download: (
    <>
      <path d="M12 4v12"/>
      <path d="M7 11l5 5 5-5"/>
      <path d="M4 20h16"/>
    </>
  ),
  flag: (
    <>
      <path d="M5 21V4"/>
      <path d="M5 4h11l-2 4 2 4H5"/>
    </>
  ),
  shield: (
    <>
      <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>
    </>
  ),
  send: (
    <>
      <path d="M3 11l18-8-8 18-2-8z"/>
    </>
  ),
  swap: (
    <>
      <path d="M4 8h14"/>
      <path d="M14 4l4 4-4 4"/>
      <path d="M20 16H6"/>
      <path d="M10 12l-4 4 4 4"/>
    </>
  ),
  return: (
    <>
      <path d="M9 14L4 9l5-5"/>
      <path d="M4 9h10a6 6 0 010 12h-3"/>
    </>
  ),
  minus: (
    <>
      <path d="M6 12h12"/>
    </>
  ),
  bell: (
    <>
      <path d="M6 17V11a6 6 0 0112 0v6l2 2H4z"/>
      <path d="M10 21h4"/>
    </>
  ),
  star: (
    <>
      <path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8 6.6 19.7l1.1-6.1L3.2 9.4l6.1-.8z"/>
    </>
  ),
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16z"/>
    </>
  ),
};

export type IconName = keyof typeof shapes;

export function Icon({ name, big = false }: { name: IconName; big?: boolean }) {
  return (
    <svg className={big ? "i big" : "i"} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {shapes[name]}
    </svg>
  );
}
