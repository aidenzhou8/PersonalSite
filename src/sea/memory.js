// What the sea remembers about you between visits. Kept in this browser only.
const KEY = "aiden-sea";
// ?fresh begins with none of it, and leaves what's there alone
const blank = typeof location !== "undefined" && new URLSearchParams(location.search).has("fresh");
const fresh = () => ({ read: [], heard: [], lit: false, friend: false, finished: false, ashore: false, sky: false, awake: [] });

export function recall() {
  if (blank) return fresh();
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return fresh();
  }
}

export function keep(memory) {
  if (blank) return;
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // private windows may refuse; the sea just forgets
  }
}
