import { useState } from 'react';
import { CASES } from '../../shared/cases';
import { addDays, LAUNCH_DATE } from '../../shared/engine';

/** Mock-only switcher: pick any case and reset progress. Never in real builds. */
export function DevPanel() {
  const [open, setOpen] = useState(false);
  const go = (n: number) => {
    const u = new URL(window.location.href);
    u.searchParams.delete('date');
    u.searchParams.set('case', String(n));
    window.location.href = u.toString();
  };
  const reset = () => {
    void import('../api/mock').then((m) => {
      m.resetMockDay();
      window.location.reload();
    });
  };
  return (
    <div className="al-dev">
      <button onClick={() => setOpen(!open)}>🧪 Mock</button>
      {open && (
        <div className="al-dev__panel">
          <button onClick={reset}>↺ Reset this case</button>
          {CASES.map((c, i) => (
            <button key={c.id} onClick={() => go(i + 1)}>
              #{i + 1} {c.title}{' '}
              <span style={{ opacity: 0.5 }}>
                ({addDays(LAUNCH_DATE, i).slice(5)})
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
