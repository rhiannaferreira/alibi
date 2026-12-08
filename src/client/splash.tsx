import { StrictMode, useEffect, useState, type MouseEvent } from 'react';
import { createRoot } from 'react-dom/client';
import { requestExpandedMode } from '@devvit/web/client';
import type { TodayResponse } from '../shared/api';
import type { Mode } from '../shared/case';
import './styles/global.css';
import { api } from './api';
import { Logo } from './components/Bits';
import { Portrait } from './components/Portrait';
import { Scene } from './components/Scene';

/** Inline feed view: today's case at a glance and a button into the full game. */
function Splash() {
  const [data, setData] = useState<TodayResponse | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    api.today('easy').then(setData, () => setFailed(true));
  }, []);

  const open = (e: MouseEvent<HTMLButtonElement>, mode: Mode = 'easy') => {
    try {
      localStorage.setItem('alibi:mode', mode);
    } catch {
      // ignore
    }
    try {
      requestExpandedMode(e.nativeEvent, 'game');
    } catch {
      // Outside Reddit (local dev): open the game page directly.
      const q = new URLSearchParams(window.location.search);
      q.set('mode', mode);
      window.location.href = `game.html?${q.toString()}`;
    }
  };

  if (failed)
    return (
      <div className="al-loading">
        <p>Couldn't load today's case. Pull to refresh.</p>
      </div>
    );
  if (!data)
    return (
      <div className="al-loading">
        <div className="al-center">
          <span>🔎</span>
        </div>
      </div>
    );

  const pc = data.case;
  const st = data.state;
  const done = st.status === 'solved' || st.status === 'failed';
  return (
    <main className="al-splash">
      <div className="al-top">
        <Logo sub={`Case #${pc.number}`} />
        <span className="al-pill">
          {pc.itemEmoji} {pc.scene.spotNoun} {pc.scene.spotLabels[pc.crimeSpot]}
        </span>
      </div>
      <div>
        <h1 className="al-splash__title">{pc.title}</h1>
        <p className="al-splash__q">
          Who took {pc.item}? Five suspects, {pc.startClueCount} clues, one
          answer.
        </p>
      </div>
      <div className="al-splash__scene">
        <div className="al-splash__photo">
          <Scene
            pc={pc}
            compact
            {...(done && data.reveal
              ? {
                  placed: data.reveal.seating,
                  highlight: data.reveal.thiefId,
                  solved: true,
                }
              : {})}
          />
        </div>
        <div className="al-lineup al-splash__lineup" aria-label="The suspects">
          {pc.suspects.map((s) => (
            <Portrait key={s.id} s={s} size={52} />
          ))}
        </div>
      </div>
      <div className="al-splash__foot">
        <button className="al-btn al-btn--red" onClick={(e) => open(e)}>
          {done
            ? st.status === 'solved'
              ? `Solved: ${st.score} pts · See results`
              : 'See what happened'
            : st.status === 'playing'
              ? 'Back to the case 🔎'
              : 'Easy case 🔎'}
        </button>
        <button
          className="al-btn al-btn--ink al-splash__hard"
          onClick={(e) => open(e, 'hard')}
        >
          {data.modes.hard === 'solved'
            ? 'Hard ✓'
            : data.modes.hard === 'playing'
              ? 'Hard …'
              : 'Hard 🔥'}
        </button>
      </div>
      <p className="al-muted al-center">
        {data.closedCount > 0
          ? `${data.closedCount.toLocaleString()} detectives have closed this case`
          : 'Be the first detective on the case'}
      </p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Splash />
  </StrictMode>
);
