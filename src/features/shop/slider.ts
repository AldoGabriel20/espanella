/** State of the hero slider. Pure, so the rules can be tested without a browser. */
export type SliderState = {
  index: number;
  count: number;
  /** The user's choice (the pause button). Starts true unless the user prefers reduced motion. */
  playing: boolean;
  hover: boolean;
  focus: boolean;
  touch: boolean;
  reduced: boolean;
};

export type SliderAction =
  | { type: "next" }
  | { type: "prev" }
  | { type: "goto"; index: number }
  | { type: "toggle" }
  | { type: "hover"; on: boolean }
  | { type: "focus"; on: boolean }
  | { type: "touch"; on: boolean }
  | { type: "count"; count: number }
  | { type: "reduced"; on: boolean };

export const SLIDE_MS = 6000;

export const initialSlider = (count: number): SliderState => ({
  index: 0, count, playing: true, hover: false, focus: false, touch: false, reduced: false,
});

const wrap = (i: number, n: number) => (n <= 0 ? 0 : ((i % n) + n) % n);

export function sliderReducer(s: SliderState, a: SliderAction): SliderState {
  switch (a.type) {
    case "next":
      return { ...s, index: wrap(s.index + 1, s.count) };
    case "prev":
      return { ...s, index: wrap(s.index - 1, s.count) };
    case "goto":
      return { ...s, index: wrap(a.index, s.count) };
    case "toggle":
      return { ...s, playing: !s.playing };
    case "hover":
      return { ...s, hover: a.on };
    case "focus":
      return { ...s, focus: a.on };
    case "touch":
      return { ...s, touch: a.on };
    case "count":
      return { ...s, count: a.count, index: wrap(s.index, a.count) };
    case "reduced":
      // Reduced motion turns autoplay off. Turning it off again does not restart autoplay by itself.
      return { ...s, reduced: a.on, playing: a.on ? false : s.playing };
  }
}

/** Autoplay runs only with 2 or more slides, when the user has not paused, and nothing holds the slider. */
export const isAutoplaying = (s: SliderState): boolean =>
  s.count > 1 && s.playing && !s.hover && !s.focus && !s.touch && !s.reduced;
