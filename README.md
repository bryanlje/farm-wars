# 🌾 Farm Wars

A big-screen battle show for team games. Teams send Cows, Sheep and Horses; the animals line up and fight round-robin on the projector, with a secret twist (stat buffs and nerfs) revealed each round.

## Run it

**Open `index.html` in Chrome.** That's it: no install, no server, works offline.
Press **F** for fullscreen. If you're mirroring your MacBook to a projector, the show is the whole browser window.

## Running a round (host)

| Step | You press | The room sees |
|------|-----------|---------------|
| 0 | open the **Menu** (M) to set team names / pick the round | (close the menu before the reveal: a mirrored screen shows it) |
| 1 | **Space**: *Show round title* | The title sign and clue. Teams choose their animals now (they only know the title) |
| 2 | **Click a team's card** on screen (or Menu → *Build lineup*). The team builds its line in a pop-up: click or drag animals in, drag to reorder, ✕ to remove, **Done: lock in** | Team cards flip to "Locked in ✔" |
| 3 | **Space**: *Reveal lineups* | **Lineups are final from here.** Every team's line, with stats |
| 4 | **Space**: *Reveal the twist* | "TWIST!" and the secret stat changes |
| 5 | **Space**: *Match schedule*, then *Start match 1* | Round-robin card, then the first battle |
| 6 | **Space** after each battle | Next match: A v B, B v C, A v C (more for 4 teams) |
| 7 | **Space** | Round results podium, then the hay scoreboard, then the next round |

**Made a mistake?** Click **↻ Restart round** (bar or menu; click twice to confirm). It goes back to the title screen of the same round and keeps every team's lineup, unlocked, so you can fix it. If the round had already been scored, its hay is taken back. **Menu → Abandon → home** leaves the round entirely.

**The lineup builder.** The animal on the left fights first. There is no limit on the number of animals (counting is done in person). *Quick fill* sets a number of each, *Shuffle line* randomises the order. Because the screen is mirrored, the line is **blurred while building** (hover to peek); untick the box to turn that off. A new round starts with empty lineups, since animals are used up.

The bar at the bottom of the screen hides itself after a few seconds; move the mouse or press a key to bring it back. **During a battle it stays hidden** so it never covers the action: move the mouse to the bottom edge of the window (or press `B`) to bring it up; it disappears again about half a second after the mouse leaves that area. Keyboard actions (pause, skip, speed) show a small label at the bottom instead.

**Speeds.** *Moderate* is the default. *Explain* (the slowest) and *Relaxed* are for teaching: everything moves slower, and in these two modes the screen also explains each strike: **ATTACKS** and **DEFENDS** badges, the attacker's Strength flashes, the defender's HP bar shows the sum ("8 − 4 = 4"), the caption says why the fight goes on ("Still standing, so it strikes back!") and the speed panel says why someone strikes first ("3 is higher than 2"). Speeds can be changed live from the bar or with the number keys.

**Shortcuts:** `Space`/`Enter` next step · `P` pause · `N` mute/unmute all sound · `S` skip this fight · `R` replay the match · `1`-`5` speed (Explain, Relaxed, Moderate, Quick, Turbo) · `M` menu · `A` animal stats · `H` round history · `F` fullscreen · `B` hide/show the bar · `Esc` close the menu.

Sound starts after your first click or key press. Everything (teams, lineups, hay) is remembered in the browser; **Menu → Reset everything** wipes it.

## What you edit: the `data/` folder

| File | What's in it |
|------|--------------|
| [data/animals.js](data/animals.js) | **Strength, Defence (= HP) and Speed** of each animal, and its attack style |
| [data/rounds.js](data/rounds.js) | **Rounds / twists.** Title and clue (public), headline and secret stat changes, weather theme. Copy a block to add your own |
| [data/teams.js](data/teams.js) | Default team names, colours, emblems |
| [data/music.js](data/music.js) | **Background music**: which mp3 playlist plays on which screen (and per round). Put the mp3s in `assets/music/` |
| [data/settings.js](data/settings.js) | Hay by rank, default pace, sound, and **every animation timing** (how long a lunge, a face-off, a "tuckered out" takes) |

A round's effects look like this:

```js
{ id: 'mud-run', title: 'Mud Run', clue: 'Watch your step…', theme: 'mud',
  reveal: 'The Horses slip and slide in the mud!',
  effects: [{ animal: 'horse', stat: 'speed', by: -6 }] }
```

**Rules of thumb for tuning** (from simulation, details in [docs/FARM_WARS_MECHANICS.md](docs/FARM_WARS_MECHANICS.md)):
- The balance is **knife-edge**: change a number by 1 and an animal can become unbeatable. Open [tools/balance.html](tools/balance.html) after changing stats.
- **Speed only decides who strikes first**, so only the *order* of speeds matters. The default order that works is Horse > Cow > Sheep.
- Big buffs make **one animal win almost everything** that round (a "guess the hero animal" round). That's intended; the balance tool's *Compare every round* shows who wins each round.

## How a battle works

1. Each team's animals line up; the two front animals face off.
2. The faster animal strikes first; equal speed means both strike at once.
3. A strike removes the attacker's Strength from the defender's Defence (its HP). Strikes alternate until one animal is out.
4. The survivor stays (keeping its damage); the next animal steps up and speed is compared again.
5. A team loses when its line is empty. With 3 teams every pair fights once (win = 2 points, tie = 1; tie-break: HP left, then animals left).

## Folder map

```
index.html            the show (open this)
data/                 ★ everything you tweak
engine/               the rules: battle.js, tournament.js (no screen code, unit-tested)
ui/                   the show itself
  builder.js           the drag-and-drop lineup pop-up
  director.js          turns battle events into animation (lunges, hits, "tuckered out")
  scenes.js            title, lineups, twist reveal, schedule, podium, scoreboard
  app.js               host controls and the flow of a round
  art.js fx.js sound.js backdrop.js time.js
css/style.css         all styling (themes are the --variables)
tools/
  balance.html         balance checker (is any army unbeatable?)
  art-preview.html     look at the animal drawings
tests/engine-tests.html  open in a browser: every line should be green
docs/                 mechanics research and the UI plan
archive/prototype-v1/ the first, form-based prototype
```

## Notes

- The animals are SVG drawings in `ui/art.js`. To change the art, change what `FW.ui.art.animal(type, teamColor)` returns.
- Tested in Chrome. Other modern browsers should work but are untested.
