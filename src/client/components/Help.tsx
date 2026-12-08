import {
  HINT_COST,
  MAX_WRONG,
  SCORE_MAX,
  WRONG_COST,
} from '../../shared/engine';

/** The detective's handbook: rules, a tiny worked example, scoring. */
export function Help({ onClose }: { onClose: () => void }) {
  return (
    <div className="al-sheet-backdrop" onClick={onClose}>
      <div
        className="al-sheet al-help"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="How to play"
      >
        <div className="al-help__head">
          <h3>Detective's Handbook</h3>
          <button className="al-link" onClick={onClose} aria-label="Close">
            Close ✕
          </button>
        </div>

        <ol className="al-help__rules">
          <li>
            Something went missing from one spot in a row of five. Five suspects
            each sat in a <b>different</b> spot.
          </li>
          <li>
            Whoever sat in the marked spot is the thief. Left and right are as
            you see them on screen.
          </li>
          <li>
            The starting clues are <b>enough on their own</b> to prove who did
            it. There's always exactly one answer.
          </li>
        </ol>

        <h4>A tiny example</h4>
        <div className="al-help__example">
          <p className="al-help__setup">
            Three seats: A, B, C. The ring was taken from <b>seat B</b>.
            Suspects: Ana, Bo 🎩, Cy.
          </p>
          <div className="al-clue">
            <span className="al-clue__n">1</span>
            <span>Ana was at one of the two ends.</span>
          </div>
          <div className="al-clue">
            <span className="al-clue__n">2</span>
            <span>Bo was directly to the left of Cy.</span>
          </div>
          <div className="al-clue">
            <span className="al-clue__n">3</span>
            <span>Nobody wearing a hat was in seat A.</span>
          </div>
          <ol className="al-help__steps">
            <li>Bo wears a hat, so clue 3 says Bo isn't in A.</li>
            <li>
              Clue 2 needs a seat to Bo's right for Cy, so Bo isn't in C either.
              Bo is in <b>B</b>, and Cy is in C.
            </li>
            <li>
              That leaves A for Ana, which fits clue 1. Bo was in seat B:{' '}
              <b>Bo took the ring.</b>
            </li>
          </ol>
        </div>

        <h4>Scoring</h4>
        <ul className="al-help__score">
          <li>
            <span>Solve it with just the clues</span>
            <b>{SCORE_MAX} pts</b>
          </li>
          <li>
            <span>Each hint you buy</span>
            <b>−{HINT_COST}</b>
          </li>
          <li>
            <span>Each wrong accusation</span>
            <b>−{WRONG_COST}</b>
          </li>
          <li>
            <span>{MAX_WRONG} wrong accusations</span>
            <b>case goes cold</b>
          </li>
        </ul>
        <p>
          Ties on points go to the faster detective. Everyone gets the same case
          each day, and a new one opens at midnight UTC.
        </p>

        <h4>Tools on your desk</h4>
        <ul className="al-help__tips">
          <li>📝 Tap a seat to pencil in who you think sat there.</li>
          <li>❌ Tap a suspect, then “Cross off” to rule them out.</li>
          <li>✔️ Tap a clue to tick it off once you've used it.</li>
        </ul>
        <button className="al-btn al-btn--red al-btn--wide" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
}
