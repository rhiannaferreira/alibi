import type { Color, Suspect } from '../../shared/case';

export const SHIRT: Record<Color, string> = {
  red: '#e5484d',
  blue: '#3e7bf2',
  green: '#1fa071',
  yellow: '#f2b51d',
  purple: '#8b5cf6',
};

const SHIRT_DARK: Record<Color, string> = {
  red: '#b8323a',
  blue: '#2a5bc4',
  green: '#137a55',
  yellow: '#c98d0a',
  purple: '#6a3fd1',
};

const BG: Record<Color, string> = {
  red: '#ffe3e1',
  blue: '#e1ebff',
  green: '#dcf5ea',
  yellow: '#fff1cc',
  purple: '#ede5ff',
};

/**
 * Front-facing bust of a suspect. Everything a clue can mention (shirt color,
 * hat, glasses, scarf) is drawn big and clear; hair and skin are flavor.
 */
export function Portrait({
  s,
  size = 72,
  dim = false,
  className,
}: {
  s: Suspect;
  size?: number;
  dim?: boolean;
  className?: string;
}) {
  const id = `p-${s.id}`;
  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      role="img"
      aria-label={s.name}
      style={dim ? { filter: 'grayscale(1)', opacity: 0.45 } : undefined}
    >
      <defs>
        <clipPath id={id}>
          <circle cx="50" cy="50" r="48" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="100" height="100" fill={BG[s.color]} />
        {/* long hair behind the shoulders */}
        {s.hairStyle === 'long' && (
          <path d="M27 44 Q24 80 34 86 L66 86 Q76 80 73 44 Z" fill={s.hair} />
        )}
        {/* body */}
        <path
          d="M14 104 Q16 74 36 70 L64 70 Q84 74 86 104 Z"
          fill={SHIRT[s.color]}
        />
        <path d="M43 70 L50 80 L57 70 Z" fill={SHIRT_DARK[s.color]} />
        {/* neck + head */}
        <rect x="43" y="58" width="14" height="14" rx="5" fill={s.skin} />
        <ellipse cx="50" cy="45" rx="19" ry="21" fill={s.skin} />
        <ellipse cx="31.5" cy="47" rx="3.5" ry="5" fill={s.skin} />
        <ellipse cx="68.5" cy="47" rx="3.5" ry="5" fill={s.skin} />
        {/* hair */}
        {!s.hat && <Hair s={s} />}
        {s.hat && s.hairStyle !== 'bald' && (
          <path
            d="M31 40 Q31 50 33 54 L36 42 Z M69 40 Q69 50 67 54 L64 42 Z"
            fill={s.hair}
          />
        )}
        {/* face */}
        <ellipse cx="42.5" cy="47" rx="2.4" ry="2.8" fill="#2b2140" />
        <ellipse cx="57.5" cy="47" rx="2.4" ry="2.8" fill="#2b2140" />
        <path
          d="M44 56 Q50 60 56 56"
          stroke="#2b2140"
          strokeWidth="2"
          fill="none"
          strokeLinecap="round"
        />
        <ellipse cx="38" cy="54" rx="3" ry="1.8" fill="#ff8a8a" opacity=".35" />
        <ellipse cx="62" cy="54" rx="3" ry="1.8" fill="#ff8a8a" opacity=".35" />
        {s.glasses && (
          <g stroke="#1f2340" strokeWidth="2.6" fill="rgba(255,255,255,.35)">
            <circle cx="42.5" cy="47" r="6.4" />
            <circle cx="57.5" cy="47" r="6.4" />
            <path d="M48.9 46 Q50 44.5 51.1 46" fill="none" />
            <path d="M36 46 L31 44 M64 46 L69 44" fill="none" />
          </g>
        )}
        {s.scarf && (
          <g>
            <path
              d="M33 66 Q50 76 67 66 L68 73 Q50 84 32 73 Z"
              fill="#f4f1ea"
              stroke="#1f2340"
              strokeWidth="1.5"
            />
            <path
              d="M38 69 L40 77 M46 71 L47 79 M54 71 L53 79 M62 69 L60 77"
              stroke="#e0433a"
              strokeWidth="2.4"
            />
            <path
              d="M58 74 L63 94 L55 94 L52 76 Z"
              fill="#f4f1ea"
              stroke="#1f2340"
              strokeWidth="1.5"
            />
          </g>
        )}
        {s.hat && (
          <g>
            <ellipse cx="50" cy="32" rx="30" ry="6.5" fill="#2b2a3a" />
            <path d="M33 31 Q34 12 50 11 Q66 12 67 31 Z" fill="#3a3950" />
            <path
              d="M33.5 27 Q50 31 66.5 27 L67 31 Q50 35 33 31 Z"
              fill="#e0433a"
            />
          </g>
        )}
      </g>
      <circle
        cx="50"
        cy="50"
        r="48"
        fill="none"
        stroke="rgba(31,35,64,.14)"
        strokeWidth="2"
      />
    </svg>
  );
}

function Hair({ s }: { s: Suspect }) {
  switch (s.hairStyle) {
    case 'bald':
      return (
        <path
          d="M36 32 Q50 22 64 32"
          stroke="#00000018"
          strokeWidth="3"
          fill="none"
        />
      );
    case 'short':
      return (
        <path
          d="M30 44 Q28 22 50 22 Q72 22 70 44 Q66 32 56 31 Q46 34 34 33 Q31 38 30 44 Z"
          fill={s.hair}
        />
      );
    case 'long':
      return (
        <path
          d="M29 50 Q26 22 50 21 Q74 22 71 50 Q68 34 58 30 Q46 36 32 34 Z"
          fill={s.hair}
        />
      );
    case 'bun':
      return (
        <g fill={s.hair}>
          <circle cx="50" cy="17" r="9" />
          <path d="M30 44 Q29 23 50 23 Q71 23 70 44 Q64 30 50 30 Q36 30 30 44 Z" />
        </g>
      );
    case 'curly':
      return (
        <g fill={s.hair}>
          {[
            [33, 36],
            [36, 28],
            [43, 23],
            [50, 21],
            [57, 23],
            [64, 28],
            [67, 36],
            [30, 44],
            [70, 44],
          ].map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="7" />
          ))}
        </g>
      );
  }
}
