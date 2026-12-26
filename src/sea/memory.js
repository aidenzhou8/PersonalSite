// What the sea remembers about you between visits. Kept in this browser only.
const KEY = "aiden-sea";
const fresh = () => ({ read: [], heard: [], lit: false, friend: false, finished: false, ashore: false, sky: false, awake: [] });

export function recall() {
  try {
    return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return fresh();
  }
}

export function keep(memory) {
  try {
    localStorage.setItem(KEY, JSON.stringify(memory));
  } catch {
    // private windows may refuse; the sea just forgets
  }
}
