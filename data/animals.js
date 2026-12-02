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

FW.data.animals = {
  cow:   { name: 'Cow',   strength: 7, defence: 6,  speed: 4, move: 'headbutt', emoji: '🐄' },
  sheep: { name: 'Sheep', strength: 4, defence: 12, speed: 3, move: 'roll',     emoji: '🐑' },
  horse: { name: 'Horse', strength: 3, defence: 8,  speed: 8, move: 'gallop',   emoji: '🐎' }
};

/* order animals are listed in the UI */
FW.data.animalOrder = ['cow', 'sheep', 'horse'];

/* display names for the three stats */
FW.data.statNames = { strength: 'Strength', defence: 'Defence', speed: 'Speed' };
