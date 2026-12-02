/* ============================================================================
 * SETTINGS: pacing, sound, hay. All times are in milliseconds at "Moderate" speed (1x).
 * The host can still change the speed live from the control bar.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

FW.data.settings = {
  teamCount: 3,                 // default number of teams (2 to 4)
  sound: true,

  /* hay awarded by finishing rank, keyed by number of teams. Ties split the hay. */
  hay: { 2: [3, 1], 3: [5, 3, 1], 4: [6, 4, 2, 1] },

  /* speed choices shown in the control bar */
  paceOptions: [
    { label: 'Explain',  value: 0.6 },    // slow enough to follow the logic; adds on-screen explanations
    { label: 'Relaxed',  value: 0.75 },
    { label: 'Moderate', value: 1 },
    { label: 'Quick',    value: 1.6 },
    { label: 'Turbo',    value: 3 }
  ],
  pace: 1,

  /* animation timings (ms at 1x). Tweak these to change how a fight feels. */
  timing: {
    faceoffFirst: 1700,   // speed comparison for the first face-off of a match
    faceoff: 1150,        // speed comparison for later face-offs
    anticipate: 240,      // wind-up before an attack
    dash: 230,            // the lunge
    impact: 150,          // hold at the moment of impact
    recover: 340,         // return to position
    gap: 140,             // pause between strikes
    dizzy: 800,           // stars circling before an animal is out
    vanish: 420,          // spin-and-poof
    shift: 520,           // the line closing up and the next animal stepping forward
    banner: 1400          // intro banners
  }
};
