/**
 * Inline replacements for the Bootstrap glyphicons used by OpenReview components/Icon.js
 * (AGPL-3.0-or-later). ProView ships no icon font, so each glyph is a small SVG that inherits
 * the surrounding text colour and size.
 */
const paths: Record<string, string> = {
  instructor: 'M2 8l10-5 10 5-10 5L2 8Zm4 2v6q6 5 12 0v-6m4-2v8',
  review: 'M4 4h16v13H9l-5 4V4Zm4 5h8m-8 4h5',
  admin: 'M12 2 4 5v6q0 7 8 11 8-4 8-11V5l-8-3Zm-3 9 2 2 4-4',
  time: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 4v5l3.5 2',
  calendar: 'M5 5h14v15H5zM5 9.5h14M9 3v4M15 3v4',
  globe:
    'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm-9 9h18M12 3c2.6 2.6 3.6 5.6 3.6 9s-1 6.4-3.6 9c-2.6-2.6-3.6-5.6-3.6-9S9.4 5.6 12 3Z',
  envelope: 'M3.5 6h17v12h-17zM3.5 6.5 12 13l8.5-6.5',
  'share-alt':
    'M18 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM6 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm12 7a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM8.6 13.5l6.8 4M15.4 6.5l-6.8 4',
  'download-alt': 'M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14',
  'new-window': 'M14 4h6v6M20 4l-8.5 8.5M18 14v6H4V6h6',
  'info-sign': 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm0 7v7m0-10v.5',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-7.5 8c.8-3.6 3.8-5.5 7.5-5.5s6.7 1.9 7.5 5.5',
  'eye-open':
    'M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Zm9.5 3a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z',
  'chevron-right': 'm9 5 7 7-7 7',
  'chevron-down': 'm5 9 7 7 7-7',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Zm4.8 11.3L20 20',
  ok: 'm4.5 12.5 5 5 10-11',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
};

export function Icon({
  name,
  className = '',
}: {
  name: keyof typeof paths | string;
  className?: string;
}) {
  return (
    <svg
      className={`glyphicon ${className}`}
      width="1em"
      height="1em"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name] ?? paths['info-sign']} />
    </svg>
  );
}
