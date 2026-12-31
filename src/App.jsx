import React, { useCallback, useEffect, useRef, useState } from "react";
import { LETTERS } from "./letters";
import "./sea.css";

const HOUR_NAMES = ["midnight", "dawn", "noon", "dusk"];
const asked = new URLSearchParams(location.search);
const INK = !asked.has("paint"); // it begins in ink, and ?paint begins it in gouache

/** aidenzhou.dev/papers, or aidenzhou.dev/#papers. The old site called one of them something else. */
function linked() {
  const page = location.pathname.split("/")[1];
  return LETTERS.find((l) => `#${l.id}` === location.hash || l.id === (page === "experience" ? "work" : page))?.id ?? null;
}
/** Once that letter is folded up again, the address is just the sea. */
function unlink() {
  if (location.pathname !== "/" || location.hash) history.replaceState(null, "", `/${location.search}`);
}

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
  const [open, setOpen] = useState(linked);
  const [sound, setSound] = useState(false);
  const [here, setHere] = useState(false); // the sea is painted, and can be shown
  const [sailed, setSailed] = useState(false);
  const [ending, setEnding] = useState(false);
  const [land, setLand] = useState(false);
  const [failed, setFailed] = useState(false);

  // what's been pressed while the sea was still on its way
  const now = useRef({});
  now.current = { open, sound };

  useEffect(() => {
    let s;
    let gone = false;
    let timer;
    let lost = 0;
    const close = () => {
      gone = true;
      clearTimeout(timer);
      s?.dispose();
      sea.current = null;
    };
    // without the sea there are still the letters, on a plain page
    const fail = (err) => {
      if (gone) return;
      console.error(err);
      close();
      setFailed(true);
    };
    const frame = () => new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
    const on = {
      letter: (id) => {
        setOpen(id);
        setSailed(true); // the title makes way for what happens when it's closed
      },
      sail: () => setSailed(true),
      land: setLand,
      ending: (is) => {
        setEnding(is);
        if (is) setSailed(true);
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
      // The graphics can crash, or be taken away while the page is out of sight. They mostly come straight back.
      lost: () => {
        setHere(false);
        const wait = () => {
          timer = setTimeout(() => (document.hidden ? wait() : fail(new Error("The graphics crashed and didn't come back"))), 5000);
        };
        clearTimeout(timer);
        if (++lost > 3) fail(new Error("The graphics keep crashing"));
        else wait();
      },
      back: () => {
        clearTimeout(timer);
        frame().then(frame).then(() => gone || setHere(true));
      },
      fail,
    };
    (async () => {
      const { Sea } = await import("./sea/Sea");
      await frame(); // building it holds everything else up, so the name and the links go first
      if (gone || !mount.current) return;
      s = new Sea(mount.current, on, { ink: INK });
      sea.current = s;
      if (import.meta.env.DEV) window.sea = s;
      if (asked.get("weather")) s.brew(asked.get("weather"), 1e6);
      if (asked.has("ending")) s.end(Object.keys(s.marks)); // a preview, with everything lit
      s.pause(Boolean(now.current.open));
      if (now.current.sound) s.sound.toggle(true);
      await s.start();
      await frame();
      if (!gone) setHere(true);
    })().catch(fail);
    return close;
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
  const metered = import.meta.env.DEV && asked.has("fps");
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
    <main className={INK ? "sea paper ink" : "sea"}>
      <div ref={mount} className={here ? "canvas here" : "canvas"} />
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
      </header>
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
          letter={letter}
          onOpen={setOpen}
          onClose={() => {
            unlink();
            setOpen(null);
          }}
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
