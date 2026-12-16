/* ============================================================================
 * MUSIC: the ONE place you edit to decide what plays on which screen.
 *
 * HOW TO SET IT UP (3 steps)
 *   1. Drop your mp3 files into the  assets/music/  folder.
 *   2. List them under a playlist below (just the file name).
 *   3. Say which playlist each screen uses in  screens  (and optionally per round in  byRound).
 *
 * That's it. Missing files are skipped quietly, so the game still works while you're setting this up.
 * Music starts after your first click or key press (browsers block audio before that).
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

FW.data.music = {
  enabled: true,         // master switch for background music (the 🔊 button / N key mutes everything, effects and music)
  volume: 0.15,           // 0 to 1 (starting level; the host can change it live in Menu > Audio and the choice is remembered)
  fadeMs: 1200,          // crossfade time when the music changes
  folder: 'assets/music/',

  /* PLAYLISTS: name them anything. Each one is a list of mp3 files (names inside the folder above).
   * A playlist with several songs plays them one after another and loops. It also takes turns: every time
   * the game switches to that playlist (e.g. each fight) it starts from the NEXT song in the list.
   * Replace the example file names with your own. */
  playlists: {
    calm:    ['sneaky_tactics.mp3'],                          // e.g. ['farm-morning.mp3', 'easy-breezy.mp3']
    twist:   ['sneaky_tactics.mp3'],                          // e.g. ['mystery-sting.mp3']
    battle:  ['glorious_day.mp3', 'this_is_amazing_grace.mp3'],                          // e.g. ['fight-theme.mp3', 'boss-battle.mp3']
    results: ['glorious_day.mp3', 'this_is_amazing_grace.mp3'],                          // e.g. ['victory-lap.mp3']
    finale:  ['nothing_is_impossible.mp3'],

    /* optional special playlists you can point a round at (see byRound below) */
    // storm:  ['thunder-drums.mp3'],
  },

  /* PER-TRACK LEVEL: make a loud track quieter so all songs sit at a similar loudness.
   * 1 = full (the default for any file not listed), 0.5 = half as loud, 0 = silent.
   * It can only turn a track DOWN (browsers cap volume at 1), so set your quietest tramck to 1 and
   * scale the louder ones below it. The 🎵 slider in the menu scales everything on top of this. */
  trackVolume: {
    'glorious_day.mp3': 0.35,
    'this_is_amazing_grace.mp3': 0.5,
    'nothing_is_impossible.mp3': 0.4,
    'sneaky_tactics.mp3': 1,
  },

  /* WHICH PLAYLIST PLAYS ON EACH SCREEN.
   *   'playlistName'  play that playlist
   *   'keep'          carry on with whatever is already playing
   *   null            silence (fades out)
   * If two screens in a row use the same playlist, the music just carries on (no restart). */
  screens: {
    home:      'calm',      // the FARM WARS logo
    title:     'calm',      // round title card + teams choosing lineups
    lineups:   'calm',      // the lineup reveal
    twist:     'calm',     // the twist / weather reveal
    schedule:  'calm',      // the match schedule
    battle:    'battle',    // the fight itself
    result:    'keep',      // "TEAM WINS!" after a fight (keep = battle music carries on)
    standings: 'keep',   // round standings
    season:    'keep',   // season hay totals
    finale:    'finale'    // End Season celebration. Add a playlist above (e.g. finale: ['...mp3']) and set this to its name
  },

  /* PER-ROUND OVERRIDES (optional). Use a round's id from data/rounds.js, then only list the screens
   * that should differ from the defaults above. Anything not listed falls back to  screens.
   * Example: give the thunderstorm its own twist and battle music:
   *
   *   'thunderstorm': { twist: 'storm', battle: 'storm' },
   */
  byRound: {
    // 'thunderstorm': { twist: 'storm', battle: 'storm' },
  }
};
