/* ============================================================================
 * ROUNDS (twists): add your own by copying one block.
 *
 * What the room sees, in order:
 *   1. title   : announced first. Teams choose their animals after hearing ONLY this (and the clue).
 *   2. clue    : optional second hint shown under the title.
 *   3. reveal  : headline shown at the twist reveal, followed by the actual stat changes.
 *
 * effects: a list of stat changes for this round only. Each one is
 *      { animal: 'cow' | 'sheep' | 'horse', stat: 'strength' | 'defence' | 'speed', by: +2 }
 * A stat can never go below 1. Remember: defence is also HP, and for speed only the order matters
 * (e.g. "Horse speed -6" makes the Horse the slowest, so it strikes last).
 *
 * theme: backdrop and weather: 'meadow' | 'mud' | 'storm' | 'snow' | 'sun' | 'dusk' | 'swamp'
 *
 * The effects below were simulated on the default stats (data/animals.js): in each, the animal
 * named in "who wins" beats almost every mix. Check yours in tools/balance.html.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

FW.data.rounds = [
  { id: 'standard', title: 'Standard', clue: 'A calm, ordinary day on the farm.', theme: 'meadow',
    reveal: 'No twist today. A fair fight!', effects: [] },
  
  { id: 'freezing-winter', title: 'Freezing Winter', clue: 'Brrr... Best to bundle up!', theme: 'snow',
    reveal: 'Cozy Sheep! Chilly Horses! Sluggish Cows!',
    effects: [{ animal: 'sheep', stat: 'defence', by: +2 }, { animal: 'horse', stat: 'strength', by: -1 },
              { animal: 'cow', stat: 'defence', by: -2 }] },                          // Sheep win

  { id: 'scorching-sun', title: 'Scorching Sun', clue: 'Not a cloud in the sky!', theme: 'sun',
    reveal: 'Woolly Sheep overheat! Cows tire. Horses love it!',
    effects: [{ animal: 'sheep', stat: 'defence', by: -4 }, { animal: 'cow', stat: 'strength', by: -2 },
              { animal: 'horse', stat: 'strength', by: +3 }] },                       // Horses win

  { id: 'thunderstorm', title: 'Thunderstorm', clue: 'Hear that rumble?', theme: 'storm',
    reveal: 'Thunder spooks the Horses! The Sheep are soaked!',
    effects: [{ animal: 'horse', stat: 'speed', by: -4 }, { animal: 'sheep', stat: 'defence', by: -3 }] }, // Cows win
  
  { id: 'suns-getting-real-low', title: "Sun's Getting Real Low", clue: 'A long day of work…', theme: 'dusk',
    reveal: 'The Cows are fired up. The Horses are worn out!',
    effects: [{ animal: 'cow', stat: 'strength', by: -3 }, { animal: 'horse', stat: 'speed', by: -3 }] }, // Sheep win

  { id: 'mud-run', title: 'Mud and Muck', clue: 'Watch your step…', theme: 'mud',
    reveal: 'The Horses slip and slide in the mud!',
    effects: [{ animal: 'horse', stat: 'speed', by: -3 }, { animal: 'cow', stat: 'defence', by: +1 }] },  // Cows win

  // { id: 'wool-gathering', title: 'Wool Gathering', clue: 'Something is getting fluffy.', theme: 'meadow',
  //   reveal: 'The Sheep are feeling fierce!',
  //   effects: [{ animal: 'sheep', stat: 'strength', by: +3 }] },                    // Sheep win

  // { id: 'bull-run', title: 'Bull Run', clue: 'Hold on to your hats.', theme: 'sun',
  //   reveal: 'The Cows charge faster than anyone!',
  //   effects: [{ animal: 'cow', stat: 'speed', by: +5 }] },                          // Cows win

  { id: 'sprint-day', title: 'Sprint Day', clue: 'On your marks…', theme: 'sun',
    reveal: 'The Horses are in top form!',
    effects: [{ animal: 'horse', stat: 'strength', by: +4 }] }, // Horses win

  // { id: 'fence-jump', title: 'Fence Jump', clue: 'Up and over!', theme: 'meadow',
  //   reveal: 'The Horses are in top form!',
  //   effects: [{ animal: 'horse', stat: 'defence', by: +3 }, { animal: 'horse', stat: 'strength', by: +1 }] }, // Horses win

  // { id: 'barn-dance', title: 'Barn Dance', clue: 'Grab your partner!', theme: 'dusk',
  //   reveal: 'The Sheep dance faster than everyone!',
  //   effects: [{ animal: 'sheep', stat: 'speed', by: +6 }] },                        // Sheep                    // Horses

  // { id: 'hay-fever', title: 'Hay Fever', clue: 'Ah… ah… ACHOO!', theme: 'meadow',
  //   reveal: 'Cows and Horses are too sneezy to hit hard!',
  //   effects: [{ animal: 'horse', stat: 'strength', by: -2 }, { animal: 'cow', stat: 'strength', by: -2 },
  //             { animal: 'sheep', stat: 'strength', by: +1 }] }                      // Sheep
];
