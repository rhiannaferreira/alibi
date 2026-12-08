import { useEffect, useState } from 'react';
import type { Suspect } from '../../shared/case';
import { Portrait, SHIRT } from './Portrait';

export function Logo({ sub }: { sub?: string }) {
  return (
    <span className="al-logo">
      <span className="al-logo__mark" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24">
          <circle
            cx="10"
            cy="10"
            r="6.5"
            fill="none"
            stroke="#fff"
            strokeWidth="2.6"
          />
          <path
            d="M15 15 L21 21"
            stroke="#f2b51d"
            strokeWidth="3.2"
            strokeLinecap="round"
          />
        </svg>
      </span>
      ALIBI
      {sub && <small>{sub}</small>}
    </span>
  );
}

export function Traits({ s }: { s: Suspect }) {
  return (
    <span className="al-traits">
      <span className="al-trait">
        <i className="al-dot" style={{ background: SHIRT[s.color] }} />
        {s.color}
      </span>
      {s.hat && (
        <span className="al-trait" title="hat">
          🎩<b className="al-trait__label"> hat</b>
        </span>
      )}
      {s.glasses && (
        <span className="al-trait" title="glasses">
          👓<b className="al-trait__label"> glasses</b>
        </span>
      )}
      {s.scarf && (
        <span className="al-trait" title="scarf">
          🧣<b className="al-trait__label"> scarf</b>
        </span>
      )}
    </span>
  );
}

export function SuspectCard({
  s,
  picked,
  cleared,
  alibi,
  onClick,
}: {
  s: Suspect;
  picked?: boolean;
  cleared?: boolean;
  alibi?: boolean;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      className={`al-suspect${picked ? ' is-picked' : ''}${cleared ? ' is-cleared' : ''}${alibi ? ' is-alibi' : ''}`}
      onClick={onClick}
      aria-pressed={picked}
      aria-label={`${s.name}${alibi ? ', has an alibi' : cleared ? ', crossed off' : ''}`}
    >
      <i className="al-pin" aria-hidden />
      <Portrait s={s} size={64} dim={Boolean(cleared || alibi)} />
      {cleared && !alibi && (
        <svg className="al-suspect__x" viewBox="0 0 72 72" aria-hidden>
          <path
            d="M14 14 L58 58 M58 14 L14 58"
            stroke="#e0433a"
            strokeWidth="7"
            strokeLinecap="round"
          />
        </svg>
      )}
      {alibi && <span className="al-stamp-mini">ALIBI</span>}
      <span className="al-suspect__name">{s.name}</span>
      <Traits s={s} />
    </button>
  );
}

/** "3:07" live from an ISO start time. */
export function useElapsed(startIso: string | null, endIso: string | null) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!startIso || endIso) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [startIso, endIso]);
  if (!startIso) return 0;
  const end = endIso ? Date.parse(endIso) : now;
  return Math.max(0, Math.round((end - Date.parse(startIso)) / 1000));
}

export function Countdown({ to }: { to: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const s = Math.max(0, Math.round((Date.parse(to) - now) / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return (
    <span style={{ fontVariantNumeric: 'tabular-nums' }}>
      {h}:{String(m).padStart(2, '0')}:{String(sec).padStart(2, '0')}
    </span>
  );
}

export function HelpButton() {
  return (
    <button
      className="al-help-btn"
      onClick={() => window.dispatchEvent(new Event('alibi:help'))}
      aria-label="How to play"
      title="How to play"
    >
      ?
    </button>
  );
}
