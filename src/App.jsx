import React, { useCallback, useEffect, useRef, useState } from "react";
import { Sea } from "./sea/Sea";
import { LETTERS } from "./letters";
import "./sea.css";

const HOUR_NAMES = ["midnight", "dawn", "noon", "dusk"];

function Letter({ letter, onOpen, onClose, onAgain, onEnding }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
    ref.current.focus();
    ref.current.scrollTop = 0;
  }, [letter]);
  return (
    <dialog ref={ref} tabIndex={-1} className="letter" aria-label={letter.title} onClose={onClose} onClick={(e) => e.target === ref.current && ref.current.close()}>
      <article key={letter.id}>
        <h2>{letter.title}</h2>
        {letter.body}
        <footer>
          <nav aria-label="Letters">
            {LETTERS.filter((l) => l.id !== letter.id).map((l) => (
              <button key={l.id} type="button" onClick={() => onOpen(l.id)}>
                {l.title}
              </button>
            ))}
          </nav>
          {onEnding ? (
            <button type="button" onClick={onEnding}>
              See the ending again
            </button>
          ) : null}
          {onAgain ? (
            <button type="button" onClick={onAgain}>
              Seal the letters again
            </button>
          ) : null}
          <button type="button" onClick={() => ref.current.close()}>
            Back to sea
          </button>
        </footer>
      </article>
    </dialog>
  );
}

export default function App() {
  const mount = useRef(null);
  const sea = useRef(null);
  const dial = useRef(null);
  const [open, setOpen] = useState(null);
  const [sound, setSound] = useState(false);
  const [sailed, setSailed] = useState(false);
  const [whisper, setWhisper] = useState("");
  const [ending, setEnding] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let s;
    let timer;
    const say = (text) => {
      clearTimeout(timer);
      setWhisper(text);
      timer = setTimeout(() => setWhisper(""), 6500);
    };
    try {
      s = new Sea(mount.current, {
        letter: setOpen,
        sail: () => {
          setSailed(true);
          const n = s.memory.read.length;
          if (n < LETTERS.length) setTimeout(() => say(n ? "Welcome back. The cat remembers you." : "The cat knows where the letters are."), 2500);
        },
        near: () => say("Rest here a moment and the cat will go ashore."),
        ashore: () => {
          if (s.memory.looked) setWhisper("");
          else say("Drag to look around. Hold still to sail on.");
          s.remember({ ashore: true });
        },
        door: () => setWhisper(""),
        say,
        ending: (on) => {
          setEnding(on);
          if (on) setSailed(true);
        },
        // written straight to the DOM: this runs every frame
        hour: (h) => {
          const el = dial.current;
          if (!el || el.matches(":active")) return;
          el.value = (h + 0.5) % 1;
          el.setAttribute("aria-valuetext", `near ${HOUR_NAMES[Math.round(h * 4) % 4]}`);
        },
      });
      sea.current = s;
      if (import.meta.env.DEV) window.sea = s;
      const kind = new URLSearchParams(location.search).get("weather");
      if (kind) s.brew(kind, 1e6);
      if (new URLSearchParams(location.search).has("ending")) s.end(Object.keys(s.marks)); // a preview, with everything lit
    } catch (err) {
      console.error(err);
      setFailed(true);
    }
    return () => {
      clearTimeout(timer);
      s?.dispose();
      sea.current = null;
    };
  }, []);

  useEffect(() => {
    sea.current?.pause(Boolean(open));
  }, [open]);

  const toggleSound = useCallback(() => {
    setSound((on) => {
      sea.current?.sound.toggle(!on);
      return !on;
    });
  }, []);

  const letter = LETTERS.find((l) => l.id === open);

  if (failed)
    return (
      <main className="plain">
        <h1>Aiden Zhou</h1>
        {LETTERS.map((l) => (
          <section key={l.id}>
            <h2>{l.title}</h2>
            {l.body}
          </section>
        ))}
      </main>
    );

  return (
    <main className="sea">
      <div ref={mount} className="canvas" />
      <header className={sailed ? "title away" : "title"}>
        <h1>Aiden Zhou</h1>
        <p>Hold anywhere to sail</p>
      </header>
      <p className={whisper ? "whisper" : "whisper away"} role="status">
        {whisper}
      </p>
      <div className={ending ? "edge quiet" : "edge"}>
        <button type="button" onClick={() => setOpen("hello")}>
          Letters
        </button>
        {ending ? (
          <button type="button" onClick={() => sea.current?.finale?.skip()}>
            Back to sea
          </button>
        ) : null}
        <input
          ref={dial}
          hidden={ending}
          type="range"
          min="0"
          max="0.999"
          step="0.001"
          defaultValue="0.235"
          aria-label="Time of day"
          onChange={(e) => {
            if (!sea.current) return;
            sea.current.hourGoal = null;
            sea.current.setHour(parseFloat(e.target.value) + 0.5);
          }}
        />
        <button type="button" onClick={toggleSound} aria-pressed={sound}>
          {sound ? "Sound on" : "Sound off"}
        </button>
      </div>
      {letter ? (
        <Letter
          letter={letter} onOpen={setOpen} onClose={() => setOpen(null)}
          onEnding={
            sea.current?.memory.finished && !ending
              ? () => {
                  setOpen(null);
                  sea.current.end();
                }
              : null
          }
          onAgain={
            sea.current?.memory.finished && !ending
              ? () => {
                  sea.current.startOver();
                  setOpen(null);
                }
              : null
          }
        />
      ) : null}
    </main>
  );
}
