import type { ReactNode } from 'react';
import type { SceneTheme, Suspect } from '../../shared/case';
import type { PublicCase } from '../../shared/api';
import { Portrait } from './Portrait';

export const W = 1000;
export const H = 430;
/** Spots are spread evenly; rows of six are drawn a little smaller. */
export const spotX = (i: number, n = 5) =>
  n === 5 ? 120 + i * 190 : 95 + (i * 810) / (n - 1);
const spotScale = (n: number) => (n === 5 ? 1 : 0.84);
const SPOT_Y = 250;

type Props = {
  pc: PublicCase;
  /** placed[spot] = suspect id (player's notes, or the truth after reveal). */
  placed?: readonly (string | null)[];
  /** Highlight this suspect (the thief, on reveal). */
  highlight?: string | null;
  onSpot?: (spot: number) => void;
  activeSpot?: number | null;
  /** Hide the "taken from here" marker (e.g. on reveal). */
  solved?: boolean;
  compact?: boolean;
};

/** The crime scene: a themed backdrop with five spots in a row, labeled A to E. */
export function Scene({
  pc,
  placed,
  highlight,
  onSpot,
  activeSpot,
  solved,
  compact,
}: Props) {
  const theme = pc.scene.theme;
  const byId = new Map(pc.suspects.map((s) => [s.id, s]));
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className={`al-scene${compact ? ' al-scene--compact' : ''}`}
      role="group"
      aria-label={`The scene: five ${pc.scene.spotNoun}s in a row`}
    >
      <Backdrop theme={theme} />
      {pc.suspects.map((_, i) => {
        const n = pc.suspects.length;
        const x = spotX(i, n);
        const who = placed?.[i] ? byId.get(placed[i]!) : undefined;
        const crime = i === pc.crimeSpot;
        return (
          <g
            key={i}
            className={`al-spot${onSpot ? ' al-spot--tap' : ''}${activeSpot === i ? ' is-active' : ''}`}
            onClick={onSpot ? () => onSpot(i) : undefined}
            role={onSpot ? 'button' : undefined}
            tabIndex={onSpot ? 0 : undefined}
            aria-label={`${pc.scene.spotNoun} ${pc.scene.spotLabels[i]}${crime ? `, where ${pc.item} was` : ''}${who ? `, ${who.name}` : ''}`}
            onKeyDown={
              onSpot
                ? (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSpot(i);
                    }
                  }
                : undefined
            }
          >
            <rect
              x={x - (n === 5 ? 88 : 78)}
              y={70}
              width={n === 5 ? 176 : 156}
              height={330}
              fill="transparent"
            />
            <g
              transform={`translate(${x} ${SPOT_Y}) scale(${spotScale(n)}) translate(${-x} ${-SPOT_Y})`}
            >
              <SpotShape theme={theme} x={x} y={SPOT_Y} />
            </g>
            {crime && (
              <g className={solved ? '' : 'al-crime'}>
                <circle
                  cx={x}
                  cy={SPOT_Y - 20}
                  r={78}
                  fill="none"
                  stroke="#e0433a"
                  strokeWidth={6}
                  strokeDasharray="14 10"
                />
                {!who && (
                  <text
                    x={x}
                    y={SPOT_Y - 2}
                    textAnchor="middle"
                    fontSize={64}
                    opacity={solved ? 1 : 0.8}
                  >
                    {pc.itemEmoji}
                  </text>
                )}
              </g>
            )}
            {who && (
              <PlacedToken
                s={who}
                x={x}
                y={SPOT_Y - 20}
                ring={highlight === who.id}
              />
            )}
            {activeSpot === i && (
              <circle
                cx={x}
                cy={SPOT_Y - 20}
                r={84}
                fill="none"
                stroke="#1f2340"
                strokeWidth={5}
              />
            )}
            <g transform={`translate(${x} ${H - 34})`}>
              <rect
                x={-28}
                y={-22}
                width={56}
                height={44}
                rx={14}
                fill={crime ? '#e0433a' : '#fffaf1'}
                stroke="#1f2340"
                strokeWidth={3}
              />
              <text
                y={11}
                textAnchor="middle"
                fontSize={30}
                fontWeight={700}
                fontFamily="Fredoka Variable, system-ui"
                fill={crime ? '#fff' : '#1f2340'}
              >
                {pc.scene.spotLabels[i]}
              </text>
            </g>
          </g>
        );
      })}
    </svg>
  );
}

function PlacedToken({
  s,
  x,
  y,
  ring,
}: {
  s: Suspect;
  x: number;
  y: number;
  ring: boolean;
}) {
  return (
    <g className="al-token">
      <g transform={`translate(${x - 72} ${y - 72})`}>
        <circle cx={72} cy={77} r={70} fill="rgba(0,0,0,.25)" />
        <Portrait s={s} size={144} />
      </g>
      {ring && (
        <circle
          cx={x}
          cy={y}
          r={78}
          fill="none"
          stroke="#e0433a"
          strokeWidth={9}
        />
      )}
      <g transform={`translate(${x} ${y + 84})`}>
        <rect
          x={-64}
          y={-22}
          width={128}
          height={40}
          rx={20}
          fill={ring ? '#e0433a' : '#1f2340'}
        />
        <text
          y={7}
          textAnchor="middle"
          fontSize={27}
          fontWeight={700}
          fill="#fff"
          fontFamily="Fredoka Variable, system-ui"
        >
          {s.name}
        </text>
      </g>
    </g>
  );
}

// ---------------------------------------------------------------------------
// Backdrops
// ---------------------------------------------------------------------------

function Backdrop({ theme }: { theme: SceneTheme }) {
  const b: Record<SceneTheme, ReactNode> = {
    theater: (
      <>
        <rect width={W} height={H} fill="#3b1730" />
        <rect x={60} y={-40} width={880} height={110} rx={18} fill="#cfe6ff" />
        <rect
          x={60}
          y={-40}
          width={880}
          height={110}
          rx={18}
          fill="url(#al-glow)"
        />
        <rect x={0} y={0} width={60} height={H} fill="#7a1f3d" />
        <rect x={940} y={0} width={60} height={H} fill="#7a1f3d" />
        {[...Array(6).keys()].map((i) => (
          <path
            key={i}
            d={`M${i * 10} 0 v${H}`}
            stroke="#5e1530"
            strokeWidth={3}
          />
        ))}
        {[...Array(6).keys()].map((i) => (
          <path
            key={i}
            d={`M${950 + i * 10} 0 v${H}`}
            stroke="#5e1530"
            strokeWidth={3}
          />
        ))}
        <rect x={60} y={H - 70} width={880} height={70} fill="#2a0f22" />
        <path
          d={`M60 ${H - 70} H940`}
          stroke="#f2b51d"
          strokeWidth={4}
          strokeDasharray="4 16"
        />
      </>
    ),
    bus: (
      <>
        <rect width={W} height={H} fill="#cfd8e6" />
        <rect x={0} y={0} width={W} height={120} fill="#27314a" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect
              x={40 + i * 240}
              y={18}
              width={200}
              height={84}
              rx={16}
              fill="#18203a"
            />
            <circle cx={90 + i * 240} cy={50} r={3} fill="#ffe08a" />
            <circle cx={170 + i * 240} cy={70} r={2} fill="#ffe08a" />
            <circle cx={210 + i * 240} cy={40} r={2.5} fill="#9fd0ff" />
          </g>
        ))}
        <rect x={0} y={120} width={W} height={14} fill="#f2b51d" />
        <rect x={0} y={H - 70} width={W} height={70} fill="#7d8aa3" />
        {[...Array(26).keys()].map((i) => (
          <circle key={i} cx={20 + i * 40} cy={H - 35} r={3} fill="#6a7690" />
        ))}
        <rect x={20} y={130} width={12} height={200} rx={6} fill="#f2b51d" />
        <rect x={968} y={130} width={12} height={200} rx={6} fill="#f2b51d" />
      </>
    ),
    beach: (
      <>
        <rect width={W} height={H} fill="#f6dfae" />
        <path
          d={`M0 0 H${W} V70 Q750 100 500 78 Q250 56 0 92 Z`}
          fill="#45b8d8"
        />
        <path
          d={`M0 92 Q250 56 500 78 Q750 100 ${W} 70 V84 Q750 114 500 92 Q250 70 0 106 Z`}
          fill="#fff"
          opacity={0.7}
        />
        {[
          [70, 150],
          [930, 140],
          [520, 120],
          [200, 390],
          [800, 395],
        ].map(([x, y]) => (
          <g key={`${x}`} transform={`translate(${x} ${y})`} opacity={0.5}>
            <path d="M-10 0 Q0 -14 10 0 Z" fill="#e8b46a" />
          </g>
        ))}
        <g transform="translate(960 160)">
          <circle r={26} fill="#ff6b6b" />
          <path d="M-26 0 H26 M0 -26 V26" stroke="#fff" strokeWidth={6} />
        </g>
      </>
    ),
    wedding: (
      <>
        <rect width={W} height={H} fill="#fbe7ee" />
        {[...Array(12).keys()].map((i) => (
          <path
            key={i}
            d={`M${i * 90} 0 Q${i * 90 + 45} 40 ${i * 90 + 90} 0`}
            stroke="#f4b8cc"
            strokeWidth={4}
            fill="none"
          />
        ))}
        {[...Array(12).keys()].map((i) => (
          <circle key={i} cx={i * 90 + 45} cy={26} r={6} fill="#ffe08a" />
        ))}
        <rect
          x={20}
          y={96}
          width={960}
          height={78}
          rx={18}
          fill="#ffffff"
          stroke="#e8c9d4"
          strokeWidth={4}
        />
        {[...Array(9).keys()].map((i) => (
          <path
            key={i}
            d={`M${40 + i * 115} 174 q20 22 40 0`}
            fill="#fff"
            stroke="#e8c9d4"
            strokeWidth={3}
          />
        ))}
        <g transform="translate(500 120)">
          {[-26, 0, 26].map((dx) => (
            <circle
              key={dx}
              cx={dx}
              cy={0}
              r={15}
              fill={dx ? '#ff8fb1' : '#ffd166'}
            />
          ))}
          <path
            d="M-40 12 Q0 30 40 12"
            stroke="#5aa36b"
            strokeWidth={8}
            fill="none"
          />
        </g>
        <rect x={0} y={H - 60} width={W} height={60} fill="#f4c9d7" />
      </>
    ),
    gate: (
      <>
        <rect width={W} height={H} fill="#e7ecef" />
        <rect x={0} y={0} width={W} height={130} fill="#9fd3f2" />
        <path d="M0 110 H1000 V130 H0 Z" fill="#7b8794" />
        <g transform="translate(700 60)">
          <path
            d="M-150 10 L130 10 Q170 10 170 0 Q170 -10 130 -10 L-150 -10 Q-170 -10 -170 0 Q-170 10 -150 10 Z"
            fill="#fff"
          />
          <path d="M-20 -8 L-70 -52 L-40 -52 L30 -8 Z" fill="#dde6ee" />
          <path d="M-20 8 L-70 48 L-40 48 L30 8 Z" fill="#dde6ee" />
          <path d="M-150 -8 L-176 -36 L-158 -36 L-130 -8 Z" fill="#e0433a" />
        </g>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <path
            key={i}
            d={`M${i * 200} 0 V110`}
            stroke="#5b6774"
            strokeWidth={8}
          />
        ))}
        <g transform="translate(90 50)">
          <rect
            x={-75}
            y={-26}
            width={150}
            height={52}
            rx={10}
            fill="#1f2340"
          />
          <text
            y={10}
            textAnchor="middle"
            fill="#f2b51d"
            fontSize={28}
            fontWeight={700}
            fontFamily="Fredoka Variable, system-ui"
          >
            GATE 23
          </text>
        </g>
        <rect x={0} y={H - 64} width={W} height={64} fill="#c9d2d9" />
      </>
    ),
    campfire: (
      <>
        <rect width={W} height={H} fill="#24324a" />
        <rect x={0} y={170} width={W} height={H - 170} fill="#2f5d3a" />
        {[...Array(18).keys()].map((i) => (
          <circle
            key={i}
            cx={(i * 137) % 1000}
            cy={((i * 53) % 110) + 10}
            r={i % 3 === 0 ? 3 : 2}
            fill="#fff7d6"
          />
        ))}
        {[60, 180, 820, 940].map((x, i) => (
          <path
            key={x}
            d={`M${x} ${180 - (i % 2) * 20} l-50 90 h100 Z M${x} ${120 - (i % 2) * 20} l-40 80 h80 Z`}
            fill="#1d4a2c"
          />
        ))}
        <ellipse cx={500} cy={100} rx={230} ry={90} fill="url(#al-fire)" />
        <g transform="translate(500 104) scale(0.8)">
          <path
            d="M-60 26 L60 -4 M-60 -4 L60 26"
            stroke="#6b3e1f"
            strokeWidth={18}
            strokeLinecap="round"
          />
          <path
            d="M-34 10 Q-40 -40 0 -80 Q40 -40 34 10 Z"
            fill="#ff7a2f"
            className="al-flicker"
          />
          <path
            d="M-18 10 Q-20 -24 0 -50 Q20 -24 18 10 Z"
            fill="#ffd166"
            className="al-flicker"
          />
        </g>
      </>
    ),
    pool: (
      <>
        <rect width={W} height={H} fill="#f3ead8" />
        {[...Array(26).keys()].map((i) => (
          <path
            key={i}
            d={`M${i * 40} 120 V${H}`}
            stroke="#e4d8bf"
            strokeWidth={2}
          />
        ))}
        {[...Array(8).keys()].map((i) => (
          <path
            key={i}
            d={`M0 ${120 + i * 40} H${W}`}
            stroke="#e4d8bf"
            strokeWidth={2}
          />
        ))}
        <rect x={0} y={0} width={W} height={112} fill="#3cc0e8" />
        <path
          d="M0 40 q40 -12 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0"
          stroke="#bff0ff"
          strokeWidth={5}
          fill="none"
          opacity={0.7}
        />
        <path
          d="M0 80 q40 -12 80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0 t80 0"
          stroke="#bff0ff"
          strokeWidth={5}
          fill="none"
          opacity={0.5}
        />
        <rect x={0} y={106} width={W} height={14} fill="#ffffff" />
        <g transform="translate(860 56)">
          <ellipse rx={44} ry={24} fill="#ff8fb1" />
          <path
            d="M20 -8 Q36 -54 18 -60 Q6 -60 10 -46"
            stroke="#ff8fb1"
            strokeWidth={12}
            fill="none"
            strokeLinecap="round"
          />
          <ellipse rx={22} ry={11} fill="#3cc0e8" />
        </g>
      </>
    ),
    diner: (
      <>
        <rect width={W} height={H} fill="#f6efe2" />
        <rect x={0} y={0} width={W} height={120} fill="#2f8f83" />
        {[...Array(10).keys()].map((i) => (
          <g key={i}>
            <rect
              x={20 + i * 100}
              y={16}
              width={70}
              height={56}
              rx={8}
              fill="#d8f1ec"
            />
            <circle
              cx={55 + i * 100}
              cy={44}
              r={14}
              fill={['#ffb5a7', '#ffd166', '#cdb4db'][i % 3]}
            />
          </g>
        ))}
        <rect x={0} y={84} width={W} height={36} fill="#e5484d" />
        <text
          x={500}
          y={110}
          textAnchor="middle"
          fontSize={26}
          fontWeight={700}
          fill="#fff"
          fontFamily="Fredoka Variable, system-ui"
          letterSpacing="6"
        >
          STARLIGHT DINER
        </text>
        <rect x={0} y={120} width={W} height={46} fill="#c7ccd4" />
        <rect x={0} y={160} width={W} height={10} fill="#9aa3ad" />
        {[...Array(13).keys()].map((i) => (
          <rect
            key={i}
            x={i * 80}
            y={H - 70}
            width={40}
            height={35}
            fill="#1f2340"
            opacity={0.85}
          />
        ))}
        {[...Array(13).keys()].map((i) => (
          <rect
            key={i}
            x={i * 80 + 40}
            y={H - 35}
            width={40}
            height={35}
            fill="#1f2340"
            opacity={0.85}
          />
        ))}
      </>
    ),
    library: (
      <>
        <rect width={W} height={H} fill="#e9dcc3" />
        <rect x={0} y={0} width={W} height={140} fill="#5b3a24" />
        {[0, 1].map((row) =>
          [...Array(40).keys()].map((i) => (
            <rect
              key={`${row}-${i}`}
              x={10 + i * 25 + (row ? 8 : 0)}
              y={14 + row * 62}
              width={20}
              height={50 - ((i * 7 + row * 3) % 14)}
              transform={`translate(0 ${(i * 7 + row * 3) % 14})`}
              fill={
                [
                  '#c0392b',
                  '#2f6f8f',
                  '#e0a526',
                  '#2e8b57',
                  '#7d4ca3',
                  '#d35400',
                ][(i + row) % 6]
              }
              rx={2}
            />
          ))
        )}
        <rect x={0} y={64} width={W} height={8} fill="#3d2414" />
        <rect x={0} y={126} width={W} height={14} fill="#3d2414" />
        <rect
          x={0}
          y={H - 60}
          width={W}
          height={60}
          fill="#b5413b"
          opacity={0.5}
        />
      </>
    ),
    subway: (
      <>
        <rect width={W} height={H} fill="#d9dde3" />
        <rect x={0} y={0} width={W} height={130} fill="#c2c8d0" />
        {[0, 1, 2, 3].map((i) => (
          <g key={i}>
            <rect
              x={40 + i * 240}
              y={14}
              width={200}
              height={92}
              rx={20}
              fill="#1b2233"
            />
            <path
              d={`M${60 + i * 240} 90 L${110 + i * 240} 30 M${130 + i * 240} 96 L${170 + i * 240} 46`}
              stroke="#ffffff22"
              strokeWidth={10}
            />
          </g>
        ))}
        <rect x={0} y={112} width={W} height={18} fill="#f2b51d" />
        <rect x={0} y={130} width={W} height={10} fill="#8a93a0" />
        <path d={`M0 150 H${W}`} stroke="#aab2bd" strokeWidth={6} />
        {[...Array(9).keys()].map((i) => (
          <path
            key={i}
            d={`M${60 + i * 110} 150 v26`}
            stroke="#aab2bd"
            strokeWidth={4}
          />
        ))}
        <rect x={0} y={H - 66} width={W} height={66} fill="#5c6675" />
        {[...Array(26).keys()].map((i) => (
          <circle key={i} cx={20 + i * 40} cy={H - 33} r={3} fill="#4b5462" />
        ))}
      </>
    ),
  };
  return (
    <g>
      <defs>
        <radialGradient id="al-glow" cx="50%" cy="0%" r="80%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity={0.9} />
          <stop offset="100%" stopColor="#7fb2ff" stopOpacity={0.2} />
        </radialGradient>
        <radialGradient id="al-fire">
          <stop offset="0%" stopColor="#ffb347" stopOpacity={0.55} />
          <stop offset="100%" stopColor="#ffb347" stopOpacity={0} />
        </radialGradient>
      </defs>
      {b[theme]}
    </g>
  );
}

function SpotShape({
  theme,
  x,
  y,
}: {
  theme: SceneTheme;
  x: number;
  y: number;
}) {
  switch (theme) {
    case 'theater':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-74}
            y={-110}
            width={148}
            height={170}
            rx={30}
            fill="#b3243f"
          />
          <rect
            x={-62}
            y={-98}
            width={124}
            height={120}
            rx={22}
            fill="#d23a55"
          />
          <rect x={-80} y={20} width={160} height={52} rx={18} fill="#8f1b33" />
          <rect x={-90} y={-30} width={18} height={100} rx={9} fill="#5c1224" />
          <rect x={72} y={-30} width={18} height={100} rx={9} fill="#5c1224" />
        </g>
      );
    case 'bus':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-86}
            y={-110}
            width={172}
            height={150}
            rx={22}
            fill="#3f5b8f"
          />
          <path
            d={`M-86 -70 H86 M-86 -30 H86`}
            stroke="#5574ad"
            strokeWidth={8}
          />
          <rect x={-90} y={30} width={180} height={50} rx={16} fill="#2f4675" />
          <circle cx={-40} cy={-90} r={4} fill="#f2b51d" />
          <circle cx={40} cy={-90} r={4} fill="#f2b51d" />
        </g>
      );
    case 'beach': {
      const towel =
        ['#ff6b6b', '#4dabf7', '#ffd43b', '#69db7c', '#b197fc'][
          Math.round((x - 120) / 190)
        ] ?? '#ff6b6b';
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-70}
            y={-120}
            width={140}
            height={210}
            rx={10}
            fill={towel}
          />
          {[-80, -40, 0, 40].map((dy) => (
            <rect
              key={dy}
              x={-70}
              y={dy}
              width={140}
              height={14}
              fill="#fff"
              opacity={0.65}
            />
          ))}
          <path
            d="M-70 90 v10 M-50 90 v10 M-30 90 v10 M-10 90 v10 M10 90 v10 M30 90 v10 M50 90 v10 M70 90 v10"
            stroke={towel}
            strokeWidth={4}
          />
        </g>
      );
    }
    case 'wedding':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-58}
            y={-80}
            width={116}
            height={150}
            rx={28}
            fill="#d9b48f"
          />
          <rect
            x={-48}
            y={-70}
            width={96}
            height={100}
            rx={22}
            fill="#f6e3cf"
          />
          <path
            d="M-58 -70 Q0 -120 58 -70"
            stroke="#d9b48f"
            strokeWidth={12}
            fill="none"
          />
          <circle
            cx={0}
            cy={-150}
            r={28}
            fill="#fff"
            stroke="#e8c9d4"
            strokeWidth={4}
            transform="translate(0 30)"
          />
          <circle cx={0} cy={-120} r={16} fill="#fbe7ee" />
        </g>
      );
    case 'gate':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-80}
            y={-100}
            width={160}
            height={130}
            rx={20}
            fill="#2f6f8f"
          />
          <rect x={-86} y={22} width={172} height={50} rx={14} fill="#255a75" />
          <rect x={-95} y={-10} width={14} height={110} fill="#8795a1" />
          <rect x={81} y={-10} width={14} height={110} fill="#8795a1" />
        </g>
      );
    case 'campfire':
      return (
        <g transform={`translate(${x} ${y})`}>
          <path
            d="M-70 70 L70 -60 M70 70 L-70 -60"
            stroke="#3b3b3b"
            strokeWidth={8}
          />
          <rect
            x={-74}
            y={-100}
            width={148}
            height={130}
            rx={14}
            fill="#2b7a78"
          />
          <rect
            x={-74}
            y={-100}
            width={148}
            height={20}
            rx={8}
            fill="#1f5c5a"
          />
          <rect x={-90} y={10} width={180} height={34} rx={14} fill="#205f5d" />
          <rect x={-100} y={-20} width={20} height={60} rx={8} fill="#1f5c5a" />
          <rect x={80} y={-20} width={20} height={60} rx={8} fill="#1f5c5a" />
        </g>
      );
    case 'diner':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect x={-8} y={-10} width={16} height={110} fill="#9aa3ad" />
          <ellipse cx={0} cy={100} rx={50} ry={12} fill="#9aa3ad" />
          <ellipse cx={0} cy={-20} rx={76} ry={64} fill="#b8262c" />
          <ellipse cx={0} cy={-26} rx={64} ry={52} fill="#e5484d" />
          <ellipse cx={-18} cy={-44} rx={24} ry={12} fill="#ffffff44" />
        </g>
      );
    case 'library':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-86}
            y={-110}
            width={172}
            height={170}
            rx={8}
            fill="#8b5a36"
          />
          <rect
            x={-78}
            y={-102}
            width={156}
            height={154}
            rx={6}
            fill="#a06a40"
          />
          <rect
            x={-40}
            y={-90}
            width={56}
            height={40}
            rx={3}
            fill="#f6efe2"
            transform="rotate(-8)"
          />
          <g transform="translate(52 -80)">
            <path d="M-10 0 L10 0 L4 -26 L-4 -26 Z" fill="#2e8b57" />
            <circle cx={0} cy={-30} r={10} fill="#ffe08a" opacity={0.7} />
          </g>
          <rect x={-60} y={60} width={120} height={40} rx={10} fill="#6b4226" />
        </g>
      );
    case 'subway':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-84}
            y={-100}
            width={168}
            height={130}
            rx={18}
            fill="#e8743b"
          />
          <rect
            x={-84}
            y={-100}
            width={168}
            height={22}
            rx={10}
            fill="#cf5f2a"
          />
          <rect x={-90} y={24} width={180} height={52} rx={16} fill="#c4511f" />
          <rect x={86} y={-110} width={10} height={210} rx={5} fill="#aab2bd" />
        </g>
      );
    case 'pool':
      return (
        <g transform={`translate(${x} ${y})`}>
          <rect
            x={-60}
            y={-120}
            width={120}
            height={70}
            rx={14}
            fill="#ffffff"
            stroke="#2f6f8f"
            strokeWidth={5}
          />
          <rect
            x={-60}
            y={-46}
            width={120}
            height={140}
            rx={14}
            fill="#ffffff"
            stroke="#2f6f8f"
            strokeWidth={5}
          />
          {[-20, 10, 40, 70].map((dy) => (
            <path
              key={dy}
              d={`M-60 ${dy} H60`}
              stroke="#9fd8ec"
              strokeWidth={5}
            />
          ))}
        </g>
      );
  }
}
