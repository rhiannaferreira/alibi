import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import type { PlayerState, TodayResponse } from '../shared/api';
import type { Mode } from '../shared/case';
import {
  formatSeconds,
  HINT_COST,
  MAX_WRONG,
  rankTitle,
  scoreFor,
  shareText,
  WRONG_COST,
} from '../shared/engine';
import { api, ApiError, USE_MOCKS } from './api';
import {
  Countdown,
  HelpButton,
  Logo,
  SuspectCard,
  useElapsed,
} from './components/Bits';
import { Help } from './components/Help';
import { Portrait } from './components/Portrait';
import { Scene } from './components/Scene';

/** Mock-only case switcher. Dead code in real builds, so case data never ships. */
const DevPanel =
  import.meta.env.DEV || import.meta.env.VITE_USE_MOCKS === 'true'
    ? lazy(() =>
        import('./components/DevPanel').then((m) => ({ default: m.DevPanel }))
      )
    : null;

type Toast = { text: string; tone: 'good' | 'bad' | 'plain' } | null;

const initialMode = (): Mode => {
  const q = new URLSearchParams(window.location.search).get('mode');
  if (q === 'easy' || q === 'hard') return q;
  try {
    const m = localStorage.getItem('alibi:mode');
    if (m === 'easy' || m === 'hard') return m;
  } catch {
    // ignore
  }
  return 'easy';
};

export function App() {
  const [mode, setModeState] = useState<Mode>(initialMode);
  const [revealing, setRevealing] = useState(false);
  const [data, setData] = useState<TodayResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast>(null);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const open = () => setHelp(true);
    window.addEventListener('alibi:help', open);
    return () => window.removeEventListener('alibi:help', open);
  }, []);
  const toastTimer = useRef<number | undefined>(undefined);

  const say = useCallback(
    (text: string, tone: 'good' | 'bad' | 'plain' = 'plain') => {
      setToast({ text, tone });
      window.clearTimeout(toastTimer.current);
      toastTimer.current = window.setTimeout(() => setToast(null), 2800);
    },
    []
  );

  const load = useCallback(() => {
    api.today(mode).then(
      (d) => {
        setData(d);
        if (d.state.status !== 'new') return;
        try {
          if (localStorage.getItem('alibi:seenHelp')) return;
          localStorage.setItem('alibi:seenHelp', '1');
        } catch {
          return;
        }
        setHelp(true);
      },
      (e: unknown) =>
        setError(
          e instanceof ApiError ? e.message : 'Could not open the case file.'
        )
    );
  }, [mode]);
  const switchMode = (m: Mode) => {
    try {
      localStorage.setItem('alibi:mode', m);
    } catch {
      // ignore
    }
    setData(null);
    setModeState(m);
    window.scrollTo({ top: 0 });
  };
  useEffect(load, [load]);

  if (error)
    return (
      <div className="al-loading">
        <div className="al-center">
          <p>{error}</p>
          <button
            className="al-btn al-btn--ink"
            style={{ marginTop: 14 }}
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </div>
      </div>
    );
  if (!data)
    return (
      <div className="al-loading">
        <div className="al-center">
          <span>🔎</span>
          <p>Opening the case file…</p>
        </div>
      </div>
    );

  const setState = (state: PlayerState, extra?: Partial<TodayResponse>) =>
    setData((d) => (d ? { ...d, ...extra, state } : d));

  const status = data.state.status;
  return (
    <>
      {toast && (
        <div className={`al-toast al-toast--${toast.tone}`} role="status">
          {toast.text}
        </div>
      )}
      {status === 'new' ? (
        <Intro
          data={data}
          onStart={(s) => setState(s)}
          say={say}
          onMode={switchMode}
        />
      ) : status === 'playing' ? (
        <Play
          data={data}
          setState={setState}
          say={say}
          onClosed={() => setRevealing(true)}
        />
      ) : (
        <Results data={data} say={say} onMode={switchMode} />
      )}
      {revealing && status !== 'playing' && (
        <Reveal data={data} onDone={() => setRevealing(false)} />
      )}
      {help && <Help onClose={() => setHelp(false)} />}
      {USE_MOCKS && DevPanel && (
        <Suspense fallback={null}>
          <DevPanel />
        </Suspense>
      )}
    </>
  );
}

const errText = (e: unknown) =>
  e instanceof ApiError ? e.message : 'Something went wrong';

// ---------------------------------------------------------------------------
// Intro
// ---------------------------------------------------------------------------

function Intro({
  data,
  onStart,
  say,
  onMode,
}: {
  data: TodayResponse;
  onStart: (s: PlayerState) => void;
  say: (t: string, tone?: 'good' | 'bad') => void;
  onMode: (m: Mode) => void;
}) {
  const pc = data.case;
  const [busy, setBusy] = useState(false);
  const begin = () => {
    setBusy(true);
    api.start(pc.date, pc.mode).then(
      (r) => onStart(r.state),
      (e: unknown) => {
        setBusy(false);
        say(errText(e), 'bad');
      }
    );
  };
  return (
    <main className="al-app">
      <header className="al-top">
        <span className="al-top__left">
          <Logo
            sub={`Case #${pc.number}${pc.mode === 'hard' ? ' · Hard' : ''}`}
          />
          <HelpButton />
        </span>
        {data.stats && data.stats.streak > 0 && (
          <span className="al-pill">🔥 {data.stats.streak}-day streak</span>
        )}
      </header>
      <ModeTabs data={data} onMode={onMode} />
      <section
        className={`al-folder${pc.mode === 'hard' ? ' al-folder--hard' : ''}`}
        data-tab={`Case #${pc.number} · ${fmtDate(pc.date)}${pc.mode === 'hard' ? ' · HARD' : ''}`}
      >
        <h1>{pc.title}</h1>
        <p className="al-story">{pc.story}</p>
        <span className="al-item">
          {pc.itemEmoji} Missing: {pc.item}
        </span>
      </section>
      <section className="al-photo al-scene-wrap">
        <div className="al-tape" aria-hidden>
          <span>CRIME SCENE · DO NOT CROSS · CRIME SCENE</span>
        </div>
        <Scene pc={pc} compact />
        <div className="al-lineup" aria-label="The suspects">
          {pc.suspects.map((s) => (
            <Portrait key={s.id} s={s} size={60} />
          ))}
        </div>
      </section>
      <section className="al-how">
        <div>
          <span>🗒️</span>
          <b>Read the clues</b>
          You get {pc.startClueCount}. Together they point to exactly one
          suspect.
        </div>
        <div>
          <span>💡</span>
          <b>Stuck? Buy a hint</b>
          Each hint costs {HINT_COST} points. A wrong accusation costs{' '}
          {WRONG_COST}.
        </div>
        <div>
          <span>🫵</span>
          <b>Name the thief</b>
          Whoever sat {pc.scene.spotPrep} {pc.scene.spotNoun}{' '}
          {pc.scene.spotLabels[pc.crimeSpot]} took it. You have {MAX_WRONG}{' '}
          tries.
        </div>
      </section>
      <button
        className="al-btn al-btn--red al-btn--wide"
        onClick={begin}
        disabled={busy || !data.username}
      >
        {!data.username
          ? 'Log in to Reddit to play'
          : busy
            ? 'Opening…'
            : 'Open the case 🔎'}
      </button>
      <p className="al-muted al-center">
        {data.closedCount > 0
          ? `${data.closedCount.toLocaleString()} detectives have closed this case. The clock starts when you open it.`
          : 'The clock starts when you open it.'}
      </p>
    </main>
  );
}

// ---------------------------------------------------------------------------
// Play
// ---------------------------------------------------------------------------

type Notes = { placed: (string | null)[]; cleared: string[]; done: number[] };
const emptyNotes = (): Notes => ({
  placed: [null, null, null, null, null],
  cleared: [],
  done: [],
});

function useNotes(caseId: string) {
  const key = `alibi:notes:${caseId}`;
  const [notes, setNotes] = useState<Notes>(() => {
    try {
      const raw = localStorage.getItem(key);
      if (raw) return { ...emptyNotes(), ...(JSON.parse(raw) as Notes) };
    } catch {
      // ignore
    }
    return emptyNotes();
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(notes));
    } catch {
      // storage may be unavailable in some webviews
    }
  }, [key, notes]);
  return [notes, setNotes] as const;
}

/** Two-tap confirm: first tap arms, second tap (within 4s) fires. */
function useConfirm() {
  const [armed, setArmed] = useState<string | null>(null);
  const t = useRef<number | undefined>(undefined);
  const tap = (id: string, fire: () => void) => {
    if (armed === id) {
      setArmed(null);
      window.clearTimeout(t.current);
      fire();
      return;
    }
    setArmed(id);
    window.clearTimeout(t.current);
    t.current = window.setTimeout(() => setArmed(null), 4000);
  };
  return { armed, tap };
}

function Play({
  data,
  setState,
  say,
  onClosed,
}: {
  data: TodayResponse;
  setState: (s: PlayerState, extra?: Partial<TodayResponse>) => void;
  say: (t: string, tone?: 'good' | 'bad' | 'plain') => void;
  onClosed: () => void;
}) {
  const pc = data.case;
  const st = data.state;
  const [notes, setNotes] = useNotes(pc.caseId);
  const [picked, setPicked] = useState<string | null>(null);
  const [spot, setSpot] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [shake, setShake] = useState(false);
  const [newClue, setNewClue] = useState<number | null>(null);
  const [scoreBump, setScoreBump] = useState(false);
  const confirm = useConfirm();
  const elapsed = useElapsed(st.startedAt, st.finishedAt);
  const projected = scoreFor(st.extrasUsed, st.wrong.length);
  const hintsLeft = pc.extraClueCount - st.extrasUsed;
  const pickedSuspect = pc.suspects.find((s) => s.id === picked) ?? null;

  const bump = () => {
    setScoreBump(true);
    window.setTimeout(() => setScoreBump(false), 600);
  };

  const hint = () => {
    setBusy(true);
    api.hint(pc.date, pc.mode).then(
      (r) => {
        setBusy(false);
        setState(r.state);
        setNewClue(r.state.clues.length - 1);
        bump();
      },
      (e: unknown) => {
        setBusy(false);
        say(errText(e), 'bad');
      }
    );
  };

  const accuse = (id: string) => {
    setBusy(true);
    api.accuse(pc.date, pc.mode, id).then(
      (r) => {
        setBusy(false);
        const name = pc.suspects.find((s) => s.id === id)?.name ?? 'They';
        if (r.state.status === 'playing') {
          say(`${name} has an alibi! −${WRONG_COST} points`, 'bad');
          setShake(true);
          window.setTimeout(() => setShake(false), 500);
          setPicked(null);
          bump();
        }
        setState(r.state, {
          reveal: r.reveal,
          summary: r.summary,
          ...(r.stats ? { stats: r.stats } : {}),
        });
        if (r.state.status !== 'playing') {
          window.scrollTo({ top: 0 });
          onClosed();
        }
      },
      (e: unknown) => {
        setBusy(false);
        say(errText(e), 'bad');
      }
    );
  };

  const place = (spotIdx: number, id: string | null) => {
    setNotes((n) => {
      const placed = n.placed.map((p) => (p === id ? null : p));
      placed[spotIdx] = id;
      return { ...n, placed };
    });
    setSpot(null);
  };

  const toggleCleared = (id: string) =>
    setNotes((n) => ({
      ...n,
      cleared: n.cleared.includes(id)
        ? n.cleared.filter((x) => x !== id)
        : [...n.cleared, id],
    }));

  const toggleDone = (i: number) =>
    setNotes((n) => ({
      ...n,
      done: n.done.includes(i) ? n.done.filter((x) => x !== i) : [...n.done, i],
    }));

  return (
    <main className="al-app">
      <header className="al-top">
        <span className="al-top__left">
          <Logo
            sub={`Case #${pc.number}${pc.mode === 'hard' ? ' · Hard' : ''}`}
          />
          <HelpButton />
        </span>
        <div className="al-pills">
          <span className="al-pill" aria-label="Time">
            ⏱ {formatSeconds(elapsed)}
          </span>
          <span
            className={`al-pill al-pill--score${scoreBump ? ' is-drop' : ''}`}
            aria-label="Points if you solve it now"
          >
            {projected} pts
          </span>
        </div>
      </header>

      <section className="al-folder" data-tab={`Case #${pc.number}`}>
        <h1 style={{ fontSize: 'clamp(22px, 5.5vw, 30px)' }}>{pc.title}</h1>
        <details className="al-details">
          <summary>Read the case notes</summary>
          <p className="al-story" style={{ fontSize: 14.5 }}>
            {pc.story}
          </p>
        </details>
        <span className="al-item">
          {pc.itemEmoji} Taken from {pc.scene.spotNoun}{' '}
          {pc.scene.spotLabels[pc.crimeSpot]}, so whoever sat there did it.
        </span>
      </section>

      <section className="al-photo al-scene-wrap">
        <div className="al-tape" aria-hidden>
          <span>CRIME SCENE · DO NOT CROSS · CRIME SCENE</span>
        </div>
        <Scene
          pc={pc}
          placed={notes.placed}
          onSpot={setSpot}
          activeSpot={spot}
        />
        <div className="al-scene-help">
          <span>
            📝 Tap a {pc.scene.spotNoun} to pencil in who sat there. Only you
            see your notes.
          </span>
          {notes.placed.some(Boolean) && (
            <button
              className="al-link"
              onClick={() =>
                setNotes((n) => ({ ...n, placed: emptyNotes().placed }))
              }
            >
              Clear
            </button>
          )}
        </div>
      </section>

      <section className="al-cork">
        <div className="al-section-title">
          <h2>Suspects</h2>
          <span>Tap one to inspect</span>
        </div>
        <div
          className={`al-suspects${pc.suspects.length > 5 ? ' al-suspects--6' : ''}${shake ? ' al-shake' : ''}`}
        >
          {pc.suspects.map((s) => (
            <SuspectCard
              key={s.id}
              s={s}
              picked={picked === s.id}
              cleared={notes.cleared.includes(s.id)}
              alibi={st.wrong.includes(s.id)}
              onClick={() => setPicked(picked === s.id ? null : s.id)}
            />
          ))}
        </div>
        <div className="al-blurb">
          {pickedSuspect ? (
            <div
              style={{
                display: 'flex',
                gap: 10,
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
              }}
            >
              <span>
                <b>{pickedSuspect.name}:</b> {pickedSuspect.blurb}
              </span>
              {!st.wrong.includes(pickedSuspect.id) && (
                <button
                  className="al-link"
                  onClick={() => toggleCleared(pickedSuspect.id)}
                >
                  {notes.cleared.includes(pickedSuspect.id)
                    ? 'Un-cross'
                    : 'Cross off'}
                </button>
              )}
            </div>
          ) : (
            'Every suspect sat in a different spot. Shirt color, hats, glasses and scarves are what the clues talk about.'
          )}
        </div>
      </section>

      <section className="al-card">
        <div className="al-section-title">
          <h2>Clues</h2>
          <span>Tap a clue to tick it off</span>
        </div>
        <ol className="al-clues">
          {st.clues.map((c, i) => {
            const isHint = i >= pc.startClueCount;
            return (
              <li key={i}>
                <button
                  className={`al-clue${isHint ? ' al-clue--hint' : ''}${notes.done.includes(i) ? ' is-done' : ''}${newClue === i ? ' is-new' : ''}`}
                  onClick={() => toggleDone(i)}
                  aria-pressed={notes.done.includes(i)}
                >
                  <span className="al-clue__n">{isHint ? '💡' : i + 1}</span>
                  <span className="al-clue__text">{c}</span>
                </button>
              </li>
            );
          })}
        </ol>
        <div className="al-hint-row">
          <p>
            {hintsLeft > 0
              ? `The ${pc.startClueCount} clues are enough on their own. Hints just make it easier (${hintsLeft} left).`
              : 'No hints left. You have everything there is.'}
          </p>
          {hintsLeft > 0 && (
            <button
              className={`al-btn al-btn--hint${confirm.armed === 'hint' ? ' is-confirm' : ''}`}
              disabled={busy}
              onClick={() => confirm.tap('hint', hint)}
            >
              {confirm.armed === 'hint'
                ? `Tap again: −${HINT_COST} pts`
                : `💡 Get a hint (−${HINT_COST})`}
            </button>
          )}
        </div>
      </section>

      <div className="al-accuse">
        <div className="al-accuse__who">
          {pickedSuspect && !st.wrong.includes(pickedSuspect.id) ? (
            <>
              <Portrait s={pickedSuspect} size={40} />
              <span>
                Accuse
                <br />
                <strong>{pickedSuspect.name}?</strong>
              </span>
            </>
          ) : (
            <span>
              Pick a suspect to accuse
              <br />
              <span
                className="al-tries"
                aria-label={`${MAX_WRONG - st.wrong.length} tries left`}
              >
                {[...Array(MAX_WRONG).keys()].map((i) => (
                  <i key={i} className={i < st.wrong.length ? 'is-used' : ''} />
                ))}
              </span>{' '}
              {MAX_WRONG - st.wrong.length} tries left
            </span>
          )}
        </div>
        <button
          className="al-btn al-btn--red"
          disabled={
            busy || !pickedSuspect || st.wrong.includes(pickedSuspect.id)
          }
          onClick={() =>
            pickedSuspect &&
            confirm.tap(`acc-${pickedSuspect.id}`, () =>
              accuse(pickedSuspect.id)
            )
          }
        >
          {pickedSuspect && confirm.armed === `acc-${pickedSuspect.id}`
            ? 'Sure? Tap again'
            : '🫵 Accuse'}
        </button>
      </div>

      {spot !== null && (
        <div className="al-sheet-backdrop" onClick={() => setSpot(null)}>
          <div
            className="al-sheet"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="Pencil in a suspect"
          >
            <h3>
              Who sat {pc.scene.spotPrep} {pc.scene.spotNoun}{' '}
              {pc.scene.spotLabels[spot]}?
            </h3>
            <p>This is just your notepad. It doesn't count as an accusation.</p>
            <div className="al-sheet__grid">
              {pc.suspects.map((s) => (
                <button
                  key={s.id}
                  className={`al-sheet__opt${notes.placed[spot] === s.id ? ' is-on' : ''}`}
                  onClick={() => place(spot, s.id)}
                >
                  <Portrait s={s} size={36} />
                  {s.name}
                </button>
              ))}
              <button
                className="al-sheet__opt"
                onClick={() => place(spot, null)}
              >
                <span style={{ width: 36, textAlign: 'center', fontSize: 22 }}>
                  ❓
                </span>
                Not sure
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

// ---------------------------------------------------------------------------
// Results
// ---------------------------------------------------------------------------

function Results({
  data,
  say,
  onMode,
}: {
  data: TodayResponse;
  say: (t: string, tone?: 'good' | 'bad' | 'plain') => void;
  onMode: (m: Mode) => void;
}) {
  const other: Mode = data.case.mode === 'hard' ? 'easy' : 'hard';
  const otherOpen =
    data.modes[other] === 'new' || data.modes[other] === 'playing';
  const pc = data.case;
  const st = data.state;
  const rv = data.reveal;
  const sm = data.summary;
  const solved = st.status === 'solved';
  const thief = pc.suspects.find((s) => s.id === rv?.thiefId) ?? null;
  const secs = useElapsed(st.startedAt, st.finishedAt);
  const text = shareText(pc, st);
  const [shared, setShared] = useState(false);
  const [sharing, setSharing] = useState(false);

  const comment = () => {
    setSharing(true);
    api.share(pc.date, pc.mode).then(
      () => {
        setSharing(false);
        setShared(true);
        say("Posted under the detectives' lounge comment!", 'good');
      },
      (e: unknown) => {
        setSharing(false);
        say(errText(e), 'bad');
      }
    );
  };
  const copy = () => {
    navigator.clipboard?.writeText(text).then(
      () => say('Copied!', 'good'),
      () => say('Copy failed. Long-press the text instead.', 'bad')
    );
  };

  const maxBar = Math.max(1, ...(sm?.byHints ?? [1]));
  return (
    <main className="al-app">
      <header className="al-top">
        <span className="al-top__left">
          <Logo
            sub={`Case #${pc.number}${pc.mode === 'hard' ? ' · Hard' : ''}`}
          />
          <HelpButton />
        </span>
        {data.stats && data.stats.streak > 0 && (
          <span className="al-pill">🔥 {data.stats.streak}-day streak</span>
        )}
      </header>

      <section className="al-card al-verdict">
        <span className={`al-stamp${solved ? ' al-stamp--good' : ''}`}>
          {solved ? 'CASE CLOSED' : 'COLD CASE'}
        </span>
        <h1>
          {solved ? rankTitle(st.score ?? 0, true) : 'The thief got away'}
        </h1>
        {thief && (
          <div className="al-mugshot" data-name={thief.name.toUpperCase()}>
            <Portrait s={thief} size={116} />
          </div>
        )}
        <p>
          {thief ? `${thief.name} took ${pc.item}.` : ''}{' '}
          {solved
            ? st.wrong.length
              ? 'You got there in the end.'
              : 'First try, too.'
            : 'Better luck tomorrow, detective.'}
        </p>
        <div className="al-stats">
          <div className="al-stat">
            <b>{st.score ?? 0}</b>
            <span>points</span>
          </div>
          <div className="al-stat">
            <b>{formatSeconds(secs)}</b>
            <span>time</span>
          </div>
          <div className="al-stat">
            <b>{st.extrasUsed}</b>
            <span>hints</span>
          </div>
          <div className="al-stat">
            <b>{st.wrong.length}</b>
            <span>wrong</span>
          </div>
        </div>
      </section>

      {otherOpen && (
        <button
          className={`al-btn al-btn--wide ${other === 'hard' ? 'al-btn--red' : 'al-btn--ink'}`}
          onClick={() => onMode(other)}
        >
          {other === 'hard'
            ? '🔥 Up for a harder one? Play Hard mode (6 suspects)'
            : "🗂️ Try today's Easy case too"}
        </button>
      )}

      <section className="al-card">
        <div className="al-section-title">
          <h2>Share your result</h2>
          <span>No spoilers</span>
        </div>
        <div className="al-share">{text}</div>
        <div className="al-row" style={{ marginTop: 10 }}>
          <button
            className="al-btn al-btn--ink"
            onClick={comment}
            disabled={shared || sharing}
          >
            {shared
              ? '✓ Commented'
              : sharing
                ? 'Posting…'
                : '💬 Comment my result'}
          </button>
          <button className="al-btn al-btn--ghost" onClick={copy}>
            📋 Copy
          </button>
        </div>
      </section>

      {rv && (
        <section className="al-photo al-scene-wrap">
          <div className="al-section-title" style={{ padding: '6px 6px 0' }}>
            <h2>What really happened</h2>
          </div>
          <Scene pc={pc} placed={rv.seating} highlight={rv.thiefId} solved />
          <p className="al-story" style={{ margin: '10px 6px 4px' }}>
            {rv.explanation}
          </p>
        </section>
      )}

      {rv && (
        <section className="al-card">
          <div className="al-section-title">
            <h2>All the clues</h2>
            <span>
              {pc.startClueCount} given · {pc.extraClueCount} hints
            </span>
          </div>
          <ol className="al-clues">
            {rv.allClues.map((c, i) => {
              const isHint = i >= pc.startClueCount;
              const skipped = isHint && i - pc.startClueCount >= st.extrasUsed;
              return (
                <li key={i}>
                  <div
                    className={`al-clue${isHint ? ' al-clue--hint' : ''}${skipped ? ' al-clue--skipped' : ''}`}
                    style={{ cursor: 'default' }}
                  >
                    <span className="al-clue__n">{isHint ? '💡' : i + 1}</span>
                    <span>
                      {c}
                      {skipped && (
                        <span className="al-muted">
                          {' '}
                          (hint you didn't need)
                        </span>
                      )}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {sm && (
        <section className="al-card">
          <div className="al-section-title">
            <h2>How everyone did</h2>
            <span>
              {sm.solved.toLocaleString()} of {sm.players.toLocaleString()}{' '}
              cracked it
            </span>
          </div>
          <div className="al-bars">
            {sm.byHints.map((n, h) => (
              <div
                key={h}
                className={`al-bar${solved && st.extrasUsed === h ? ' is-me' : ''}`}
              >
                <span>
                  {h === 0 ? 'No hints' : `${h} hint${h > 1 ? 's' : ''}`}
                </span>
                <div className="al-bar__track">
                  <div
                    className="al-bar__fill"
                    style={{ width: `${(n / maxBar) * 100}%` }}
                  />
                </div>
                <span className="al-muted">
                  {sm.solved ? Math.round((n / sm.solved) * 100) : 0}%
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {sm && sm.top.length > 0 && (
        <section className="al-card al-pad">
          <div className="al-section-title">
            <h2>Top detectives</h2>
            <span>Points, then speed</span>
          </div>
          <ol className="al-board">
            {sm.top.map((r) => (
              <li
                key={r.rank + r.username}
                className={r.username === data.username ? 'is-me' : ''}
              >
                <span className="al-board__rank">
                  {r.rank <= 3 ? ['🥇', '🥈', '🥉'][r.rank - 1] : r.rank}
                </span>
                <span className="al-board__name">u/{r.username}</span>
                <span className="al-board__meta">
                  {r.extrasUsed}💡 {r.wrong ? `${r.wrong}❌ ` : ''}⏱
                  {formatSeconds(r.seconds)}
                </span>
                <span className="al-board__score">{r.score}</span>
              </li>
            ))}
            {sm.me && !sm.top.some((r) => r.username === data.username) && (
              <li className="is-me">
                <span className="al-board__rank">{sm.me.rank}</span>
                <span className="al-board__name">u/{sm.me.username}</span>
                <span className="al-board__meta">
                  {sm.me.extrasUsed}💡 ⏱{formatSeconds(sm.me.seconds)}
                </span>
                <span className="al-board__score">{sm.me.score}</span>
              </li>
            )}
          </ol>
        </section>
      )}

      {data.stats && (
        <section className="al-card">
          <div className="al-section-title">
            <h2>Your casebook</h2>
          </div>
          <div className="al-stats" style={{ marginTop: 0 }}>
            <div className="al-stat">
              <b>{data.stats.solved}</b>
              <span>solved</span>
            </div>
            <div className="al-stat">
              <b>{data.stats.perfect}</b>
              <span>perfect</span>
            </div>
            <div className="al-stat">
              <b>{data.stats.streak}</b>
              <span>streak</span>
            </div>
            <div className="al-stat">
              <b>{data.stats.maxStreak}</b>
              <span>best streak</span>
            </div>
          </div>
        </section>
      )}

      <p className="al-muted al-center">
        Next case in <Countdown to={data.nextCaseAt} />
      </p>
    </main>
  );
}

const fmtDate = (d: string) =>
  new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${d}T00:00:00Z`));

/** Easy / Hard switch for today's case. */
function ModeTabs({
  data,
  onMode,
}: {
  data: TodayResponse;
  onMode: (m: Mode) => void;
}) {
  const mark = (m: Mode) =>
    data.modes[m] === 'solved'
      ? ' ✓'
      : data.modes[m] === 'failed'
        ? ' ✗'
        : data.modes[m] === 'playing'
          ? ' …'
          : '';
  return (
    <div className="al-modes" role="tablist" aria-label="Difficulty">
      {(['easy', 'hard'] as const).map((m) => (
        <button
          key={m}
          role="tab"
          aria-selected={data.case.mode === m}
          className={`al-mode${data.case.mode === m ? ' is-on' : ''} al-mode--${m}`}
          onClick={() => data.case.mode !== m && onMode(m)}
        >
          <b>
            {m === 'easy' ? 'Easy' : 'Hard'}
            {mark(m)}
          </b>
          <span>
            {m === 'easy' ? '5 suspects' : '6 suspects · trickier clues'}
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * The moment of truth: the case file flips over to the thief's mugshot and a
 * stamp slams down. CSS only, so it costs nothing to load.
 */
function Reveal({ data, onDone }: { data: TodayResponse; onDone: () => void }) {
  const pc = data.case;
  const st = data.state;
  const solved = st.status === 'solved';
  const thief = pc.suspects.find((s) => s.id === data.reveal?.thiefId);
  useEffect(() => {
    const t = window.setTimeout(onDone, 4200);
    return () => window.clearTimeout(t);
  }, [onDone]);
  return (
    <div
      className="al-reveal"
      onClick={onDone}
      role="dialog"
      aria-label="Verdict"
    >
      <div className="al-reveal__card">
        <div className="al-reveal__face al-reveal__back">
          <span>CASE FILE</span>
          <b>#{pc.number}</b>
          <i>CONFIDENTIAL</i>
        </div>
        <div className="al-reveal__face al-reveal__front">
          {thief && (
            <div className="al-mugshot" data-name={thief.name.toUpperCase()}>
              <Portrait s={thief} size={150} />
            </div>
          )}
          <p className="al-reveal__line">
            {thief ? `${thief.name} took ${pc.item}.` : ''}
          </p>
          <p className="al-reveal__score">
            {solved
              ? `${st.score} pts · ${rankTitle(st.score ?? 0, true)}`
              : 'The thief got away'}
          </p>
          <span className={`al-reveal__stamp${solved ? '' : ' is-cold'}`}>
            {solved ? 'GUILTY' : 'COLD CASE'}
          </span>
        </div>
      </div>
      <p className="al-reveal__tap">Tap to see the full report</p>
    </div>
  );
}
