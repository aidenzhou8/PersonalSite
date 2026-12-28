import React, { useCallback, useEffect, useRef, useState } from "react";
import { Sea } from "./sea/Sea";
import * as P from "./sea/paint";
import { LETTERS } from "./letters";
import "./sea.css";

const STARS = ["One star.", "Two stars.", "Three stars.", "Four stars."];
const LEFT = ["", "One letter left.", "Two letters left.", "Three letters left.", "Four letters left."];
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
  const [open, setOpen] = useState(() => LETTERS.find((l) => `#${l.id}` === location.hash)?.id ?? null); // aidenzhou.dev/#work
  const [sound, setSound] = useState(false);
  const [sailed, setSailed] = useState(false);
  const [whisper, setWhisper] = useState("");
  const [ending, setEnding] = useState(false);
  const [land, setLand] = useState(false);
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
        letter: (id) => {
          setOpen(id);
          setSailed(true); // the title makes way for the star
        },
        sail: () => {
          setSailed(true);
          const n = s.memory.read.length;
          if (n < LETTERS.length) setTimeout(() => say(n ? "Welcome back. The cat remembers you." : "The cat knows where the letters are."), 2500);
        },
        land: setLand,
        ashore: () => {
          const zoom = matchMedia("(pointer: coarse)").matches ? "pinch" : "scroll";
          if (!s.memory.zoomed) say(`Drag to look around, ${zoom} to stand further back.`);
          else if (!s.memory.looked) say("Drag to look around. Hold still to sail on.");
          else setWhisper("");
          s.remember({ ashore: true });
        },
        door: () => setWhisper(""),
        say,
        star: (n) => {
          if (n < LETTERS.length) setTimeout(() => say(`${STARS[n - 1]} ${LEFT[LETTERS.length - n]}`), 3800);
        },
        ending: (on) => {
          setEnding(on);
          if (on) setSailed(true);
        },
        // written straight to the DOM: this runs every frame
        hour: (h) => {
          // dark words on pale paper
          mount.current?.parentElement.classList.toggle("ink", s?.ink > 0 && Math.abs(((h % 1) + 1) % 1 - 0.5) < 0.33);
          const el = dial.current;
          if (!el || el.matches(":active")) return;
          el.value = (h + 0.5) % 1;
          el.setAttribute("aria-valuetext", `near ${HOUR_NAMES[Math.round(h * 4) % 4]}`);
        },
      });
      sea.current = s;
      if (import.meta.env.DEV) window.sea = s;
      if (new URLSearchParams(location.search).has("ink")) s.ink = s.began = P.U.uInk.value = 1;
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

  // a prototype: I goes back and forth between gouache and ink
  useEffect(() => {
    const swap = (e) => {
      if (e.code === "KeyI" && !e.repeat && !e.metaKey && !e.ctrlKey && sea.current) sea.current.ink = sea.current.ink ? 0 : 1;
    };
    window.addEventListener("keydown", swap);
    return () => window.removeEventListener("keydown", swap);
  }, []);

  // on the dev server, ?fps shows how smoothly it's running
  const meter = useRef(null);
  const metered = import.meta.env.DEV && new URLSearchParams(location.search).has("fps");
  useEffect(() => {
    if (!metered) return;
    let id;
    let last = performance.now();
    let gaps = [];
    const tick = (now) => {
      gaps.push(now - last);
      last = now;
      if (gaps.reduce((a, b) => a + b, 0) > 1000) {
        const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
        const s = sea.current;
        meter.current.textContent = `${Math.round(1000 / mean)} fps, slowest ${Math.round(Math.max(...gaps))} ms, scale ${s?.ratio.toFixed(2)}, ${s?.finale ? `${s.finale.phase} ${s.finale.t.toFixed(0)}` : "sailing"}`;
        gaps = [];
      }
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [metered]);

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
  // after a click, the keys should go back to the boat, not the button
  const read = (e, id) => {
    if (e.detail) e.currentTarget.blur();
    setOpen(id);
  };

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
      {metered ? <output ref={meter} className="meter" /> : null}
      <header className={sailed ? "title away" : "title"}>
        <h1>Aiden Zhou</h1>
        <nav aria-label="Letters">
          {LETTERS.filter((l) => l.id !== "hello").map((l) => (
            <button key={l.id} type="button" onClick={(e) => read(e, l.id)}>
              {l.title}
            </button>
          ))}
          <a href="/resume.pdf" target="_blank" rel="noopener noreferrer">
            Resume
          </a>
        </nav>
        <p className="hold">Hold anywhere to sail</p>
      </header>
      <p className={whisper ? "whisper" : "whisper away"} role="status">
        {whisper}
      </p>
      <button
        type="button"
        className={land ? "land" : "land away"}
        onClick={(e) => {
          e.currentTarget.blur(); // or the keys would go on belonging to it
          sea.current?.cat.land();
        }}
      >
        Go ashore
      </button>
      <div className={ending ? "edge quiet" : "edge"}>
        <button type="button" onClick={(e) => read(e, "hello")}>
          About me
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
