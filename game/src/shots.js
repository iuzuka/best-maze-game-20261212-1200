// Lentera Labirin — shots.js
// One job: the deterministic screenshot poses. main.js reads ?shot= and
// ?seed= itself; this file only documents the poses and their queries so
// the screenshot script and the README agree on them.
//
// Poses (seed=1 everywhere):
//   1-start.jpg  ?shot=start&seed=1   Title screen over a maze preview.
//   2-play.jpg   ?shot=play&seed=1    Mid-run: lantern light, minimap partly filled.
//   3-map.jpg    ?shot=map&seed=1     Big explored-map view, player near the exit.
//   4-end.jpg    ?shot=end&seed=1     Win screen with time, steps and best time.

export const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start&seed=1' },
  { name: '2-play.jpg', query: '?shot=play&seed=1' },
  { name: '3-map.jpg', query: '?shot=map&seed=1' },
  { name: '4-end.jpg', query: '?shot=end&seed=1' },
];
