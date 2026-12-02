/* Farm Wars configuration. Edit this file to change stats, scenarios or hay.
 * Stats: str = Strength (damage per strike), def = Defence (also the animal's HP), spd = Speed (who strikes first).
 *
 * Tuning notes from simulation (see FARM_WARS_MECHANICS.md section 5):
 *  - In battles, Speed only decides who strikes first, so only the ORDER of Speeds matters.
 *    The order Horse > Cow > Sheep is the only one that gives a clean rock-paper-scissors.
 *  - Strength and Defence (HP) are knife-edge: change them by 1 and re-run the balance check.
 */
window.FARM_CONFIG = {
  animals: {
    cow:   { label: 'Cow',   emoji: '🐄' },
    sheep: { label: 'Sheep', emoji: '🐑' },
    horse: { label: 'Horse', emoji: '🐎' }
  },

  defaultPreset: 'y2',
  presets: [
    { id: 'y2', name: 'Y2: tweaked from your Option Y (recommended)',
      note: 'Cow 7/6/4, Sheep 4/12/3, Horse 3/8/8. Close to your Option Y with Defence doubled into HP, Cow D 4→3 (→6 HP), Horse D 2→4 (→8 HP) and Cow Speed 2→4.',
      stats: { cow: { str: 7, def: 6, spd: 4 }, sheep: { str: 4, def: 12, spd: 3 }, horse: { str: 3, def: 8, spd: 8 } } },
    { id: 'a', name: 'A: retuned sheet from the mechanics doc',
      note: 'Cow 8/8/6, Sheep 6/16/4, Horse 4/12/8. Balanced, a little more room between animals.',
      stats: { cow: { str: 8, def: 8, spd: 6 }, sheep: { str: 6, def: 16, spd: 4 }, horse: { str: 4, def: 12, spd: 8 } } },
    { id: 'flat', name: 'Flat: perfectly symmetric',
      note: 'Cow 6/12/5, Sheep 5/18/4, Horse 4/15/6. The counter-picker needs the same number in all three matchups, but animals look alike.',
      stats: { cow: { str: 6, def: 12, spd: 5 }, sheep: { str: 5, def: 18, spd: 4 }, horse: { str: 4, def: 15, spd: 6 } } },
    { id: 'optx', name: 'Your Option X (as given)',
      note: 'Cow 7/4/2, Sheep 2/8/3, Horse 3/2/8. Sheep beat everything; Horse loses to everything.',
      stats: { cow: { str: 7, def: 4, spd: 2 }, sheep: { str: 2, def: 8, spd: 3 }, horse: { str: 3, def: 2, spd: 8 } } },
    { id: 'opty', name: 'Your Option Y (as given)',
      note: 'Cow 7/4/2, Sheep 4/6/3, Horse 3/2/8. Same problem as X: Sheep dominate.',
      stats: { cow: { str: 7, def: 4, spd: 2 }, sheep: { str: 4, def: 6, spd: 3 }, horse: { str: 3, def: 2, spd: 8 } } },
    { id: 'orig', name: 'Original tentative stats',
      note: 'Cow 8/3/2, Sheep 2/8/3, Horse 3/2/8.',
      stats: { cow: { str: 8, def: 3, spd: 2 }, sheep: { str: 2, def: 8, spd: 3 }, horse: { str: 3, def: 2, spd: 8 } } }
  ],

  /* Hay by rank, keyed by number of teams. Multiplied by the round multiplier. Tied teams split. */
  hay: { 2: [3, 1], 3: [5, 3, 1], 4: [6, 4, 2, 1] },

  /* engine: total | average | target | olympics | pairs | drive | count | brawl */
  scenarios: [
    { id: 'brawl', name: 'Grand Brawl (battle, round-robin)', engine: 'brawl',
      blurb: 'Lines of animals fight. Faster front animal strikes first, then strikes alternate; the survivor stays, and Speed is re-checked for each new face-off. Every pair of teams fights once.' },
    { id: 'tug', name: 'Tug of War (Strength total)', engine: 'total', stat: 'str',
      blurb: 'Highest total Strength wins.' },
    { id: 'shelter', name: 'Storm Shelter (Defence total)', engine: 'total', stat: 'def',
      blurb: 'Highest total Defence wins.' },
    { id: 'derby', name: 'The Derby (Speed total)', engine: 'total', stat: 'spd',
      blurb: 'Highest total Speed wins.' },
    { id: 'show', name: 'Prize Show (average of a stat)', engine: 'average', stat: 'str', editable: ['stat'],
      blurb: 'Highest average stat per animal sent wins (at least 2 animals). Rewards sending only your best.' },
    { id: 'plough', name: 'Plough Teams (Cow + Horse pairs)', engine: 'pairs', pair: ['cow', 'horse'],
      blurb: 'Each Cow + Horse makes a plough team. Most teams wins.' },
    { id: 'shepherd', name: "Shepherd's Day (Sheep + Horse pairs)", engine: 'pairs', pair: ['sheep', 'horse'],
      blurb: 'Each Sheep + Horse makes a herding team. Most teams wins.' },
    { id: 'silo', name: 'Fill the Silo (target)', engine: 'target', stat: 'str', target: 40, editable: ['stat', 'target'],
      blurb: 'Get as close to the target as you can without going over. Over = bust.' },
    { id: 'olympics', name: 'Farm Olympics (3 events)', engine: 'olympics',
      blurb: 'Three events: total Strength, total Defence, total Speed. Placings in each give points; most points wins.' },
    { id: 'drive', name: 'Cattle Drive (slowest × count)', engine: 'drive',
      blurb: 'The herd moves at the pace of its slowest animal: score = slowest Speed × animals sent.' },
    { id: 'stampede', name: 'Stampede (most animals)', engine: 'count',
      blurb: 'Most animals sent wins. All-in bluff.' }
  ],

  /* ROUND TWISTS: change one thing about a Grand Brawl round so each round plays differently.
   * Applies to the brawl scenario only. Fields (all optional):
   *   buff:  per-animal stat changes for the round, e.g. { sheep: { def: +2 } }   (def = HP)
   *   rules: simultaneous | reverseSpeed | firstStrikeMult | strMult | damageDown | healWinner (true or fraction) | captainHp | rearHp
   *   send:  { pure | mixed | max | min }  what teams are allowed to send (breaking it = forfeit)
   *   bonus: free guest animals added to the back of every line, e.g. { cow: 1 }
   *   order: force every team's line order, e.g. ['horse','cow','sheep']
   *   scoring: 'kills' = 1 point per enemy animal felled (default is win 2 / tie 1)
   * risk: 'tilt' = simulated on the Y2 stats, keeps the game balanced but shifts which armies do well;
   *       'strong' = shifts a lot; 'wild' = one army type wins 80-100% (everyone just sends it).
   *       Re-check with "Compare all twists" after changing the stats; the stats are knife-edge. */
  twists: [
    { id: 'none', group: 'Standard', risk: 'safe', name: 'Standard (no twist)', blurb: 'Normal rules.' },

    { id: 'sheepfeast', group: 'Field conditions', risk: 'tilt', name: 'Sheep Feast',
      blurb: 'Sheep are well fed: +2 Defence (HP) for the round. Horses suffer.', buff: { sheep: { def: 2 } } },
    { id: 'shearing', group: 'Field conditions', risk: 'strong', name: 'Shearing Day',
      blurb: 'Sheep have just been sheared: -2 Defence (HP) for the round. Sheep armies become a trap.', buff: { sheep: { def: -2 } } },
    { id: 'sheepdogs', group: 'Field conditions', risk: 'tilt', name: 'Sheepdogs',
      blurb: 'Sheep fight back harder: +1 Strength for the round.', buff: { sheep: { str: 1 } } },
    { id: 'captains', group: 'Field conditions', risk: 'tilt', name: 'Captains',
      blurb: 'The front animal of every line leads the charge: +50% HP.', rules: { captainHp: 1.5 } },
    { id: 'anchor', group: 'Field conditions', risk: 'tilt', name: 'Anchor',
      blurb: 'The last animal in every line is a veteran: +50% HP.', rules: { rearHp: 1.5 } },
    { id: 'spring', group: 'Field conditions', risk: 'strong', name: 'Spring Water',
      blurb: 'Winners of a face-off drink and heal to full. Mixed armies thrive; pure armies suffer.', rules: { healWinner: true } },

    { id: 'pure', group: 'What you may send', risk: 'safe', name: 'Pure Herd',
      blurb: 'Send exactly ONE type of animal (any number). A pure rock-paper-scissors guessing round. Break it and you forfeit.', send: { pure: true } },
    { id: 'mixed', group: 'What you may send', risk: 'safe', name: 'Mixed Herd',
      blurb: 'Send at least one Cow, one Sheep and one Horse. Break it and you forfeit.', send: { mixed: true } },
    { id: 'pen4', group: 'What you may send', risk: 'safe', name: 'Small Pen',
      blurb: 'Send at most 4 animals. Quality over quantity. Break it and you forfeit.', send: { max: 4 } },

    { id: 'guestcow', group: 'Free guests', risk: 'tilt', name: 'Reinforcements: Cow',
      blurb: 'Every team gets one free Cow at the back of its line (not taken from your herd).', bonus: { cow: 1 } },
    { id: 'guestsheep', group: 'Free guests', risk: 'tilt', name: 'Reinforcements: Sheep',
      blurb: 'Every team gets one free Sheep at the back of its line (not taken from your herd).', bonus: { sheep: 1 } },
    { id: 'guesthorse', group: 'Free guests', risk: 'tilt', name: 'Reinforcements: Horse',
      blurb: 'Every team gets one free Horse at the back of its line (not taken from your herd).', bonus: { horse: 1 } },

    { id: 'bodycount', group: 'Scoring', risk: 'safe', name: 'Body Count',
      blurb: 'Points = enemy animals felled (1 each) instead of win/lose. Fighting well matters even when you lose.', scoring: 'kills' },

    { id: 'mud', group: 'Wild (one army dominates)', risk: 'wild', name: 'Muddy Field',
      blurb: 'Nobody gets a first strike: every face-off, both animals strike together. Sheep dominate.', rules: { simultaneous: true } },
    { id: 'charge', group: 'Wild (one army dominates)', risk: 'wild', name: 'Cavalry Charge',
      blurb: 'The faster animal\'s first strike in each face-off hits for double. Horses dominate.', rules: { firstStrikeMult: 2 } },
    { id: 'backwards', group: 'Wild (one army dominates)', risk: 'wild', name: 'Backwards Day',
      blurb: 'The SLOWER animal strikes first. Sheep dominate.', rules: { reverseSpeed: true } },
    { id: 'frenzy', group: 'Wild (one army dominates)', risk: 'wild', name: 'Frenzy',
      blurb: 'Everyone hits 25% harder (rounded up). Cows dominate.', rules: { strMult: 1.25 } },
    { id: 'rain', group: 'Wild (one army dominates)', risk: 'wild', name: 'Heavy Rain',
      blurb: 'Every strike does 2 less damage (minimum 1). Cows dominate.', rules: { damageDown: 2 } },
    { id: 'cowday', group: 'Wild (one army dominates)', risk: 'wild', name: 'Cow Day',
      blurb: 'Cows get +2 Strength. Cows dominate.', buff: { cow: { str: 2 } } },
    { id: 'horsefeast', group: 'Wild (one army dominates)', risk: 'wild', name: 'Horse Feast',
      blurb: 'Horses get +2 Defence (HP). Horses dominate.', buff: { horse: { def: 2 } } },
    { id: 'forced1', group: 'Wild (one army dominates)', risk: 'wild', name: 'Forced line: Sheep, Cow, Horse',
      blurb: 'Every team must line up Sheep, then Cows, then Horses. A fixed order makes one mix of animals the clear best.', order: ['sheep', 'cow', 'horse'] }
  ],

  /* Default line order is 'shuffle' on purpose: the balance numbers assume random order. If every team uses the SAME fixed
   * order, one army mix becomes clearly best (see FARM_WARS_MECHANICS.md, order section). */
  defaultTeams: [
    { name: 'Team A', counts: { cow: 4, sheep: 2, horse: 2 }, order: 'shuffle' },
    { name: 'Team B', counts: { cow: 1, sheep: 5, horse: 2 }, order: 'shuffle' },
    { name: 'Team C', counts: { cow: 2, sheep: 2, horse: 4 }, order: 'shuffle' },
    { name: 'Team D', counts: { cow: 3, sheep: 3, horse: 3 }, order: 'shuffle' }
  ],
  defaultTeamCount: 3
};
