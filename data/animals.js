/* ============================================================================
 * ANIMALS: the stats live here. Change a number, reload the page, done.
 *
 *   strength : damage dealt by each strike
 *   defence  : the animal's hit points (HP). A strike removes the attacker's strength from it.
 *   speed    : only decides WHO STRIKES FIRST in a face-off (higher goes first; equal = both at once).
 *              Only the ORDER of speeds matters, not the exact values.
 *   move     : the attack animation ('headbutt', 'roll', 'gallop')
 *
 * Balance warning: these numbers are knife-edge. Change one by 1 and a whole animal can
 * become unbeatable. Open tools/balance.html after editing to check the balance.
 * ========================================================================== */
window.FW = window.FW || { data: {}, engine: {}, ui: {} };

// FW.data.animals = {
//   cow:   { name: 'Cow',   strength: 7, defence: 6,  speed: 4, move: 'headbutt', emoji: '🐄' },
//   sheep: { name: 'Sheep', strength: 4, defence: 12, speed: 3, move: 'roll',     emoji: '🐑' },
//   horse: { name: 'Horse', strength: 3, defence: 8,  speed: 8, move: 'gallop',   emoji: '🐎' }
// };

// FW.data.animals = {
//   cow: { name: 'Cow', strength: 7, defence: 8, speed: 4, move: 'headbutt', emoji: '🐄' },
//   sheep: { name: 'Sheep', strength: 5, defence: 14, speed: 3, move: 'roll', emoji: '🐑' },
//   horse: { name: 'Horse', strength: 4, defence: 10, speed: 8, move: 'gallop', emoji: '🐎' }
// };

// Best for equal number of animals
// FW.data.animals = {
//   horse: { name: 'Horse', strength: 4, defence: 11, speed: 8, move: 'gallop', emoji: '🐎' },
//   sheep: { name: 'Sheep', strength: 6, defence: 14, speed: 3, move: 'roll', emoji: '🐑' },
//   cow: { name: 'Cow', strength: 7, defence: 8, speed: 4, move: 'headbutt', emoji: '🐄' }
// };

// Allow optimal sequence with one less animal to best bad sequence with one more animal
// Caveat: Horse is a gentle giant (different from before)
// FW.data.animals = {
//   horse: { name: 'Horse', strength: 3, defence: 16,  speed: 8, move: 'gallop',   emoji: '🐎' },
//   sheep: { name: 'Sheep', strength: 8, defence: 14, speed: 3, move: 'roll',     emoji: '🐑' },
//   cow:   { name: 'Cow',   strength: 7, defence: 9, speed: 4, move: 'headbutt', emoji: '🐄' }
// };

FW.data.animals = {
  horse: { name: 'Horse', strength: 6, defence: 10,  speed: 7, move: 'gallop',   emoji: '🐎' },
  // sheep: { name: 'Sheep', strength: 5, defence: 26, speed: 3, move: 'roll',     emoji: '🐑' },
  sheep: { name: 'Sheep', strength: 5, defence: 22, speed: 3, move: 'roll',     emoji: '🐑' },
  cow:   { name: 'Cow',   strength: 9, defence: 11, speed: 4, move: 'headbutt', emoji: '🐄' }
};

/* order animals are listed in the UI */
FW.data.animalOrder = ['horse', 'sheep', 'cow'];

/* display names for the three stats */
FW.data.statNames = { strength: 'Strength', defence: 'Health', speed: 'Speed' };
