# Farm Wars: Big-Screen Interface Plan

> Status: **phases 0-3 of this plan are built** (restructure, battle prototype with SVG art and animations, round flow with hidden twist reveal, season scoreboard). See the root [README.md](../README.md). The two-window host/display split and the extra twist effects (§3.3) are not built yet. The first prototype is archived in `archive/prototype-v1/`.

---

## 0. TL;DR

1. **HTML is sufficient, and is the best fit.** Use **HTML + CSS + SVG characters + the Web Animations API, with a canvas layer for particles and WebAudio for sound**. Vanilla JavaScript (ES modules), **no build step, no framework**, runs offline from a one-line local server. A game framework (Phaser/Pixi) or engine (Godot/Unity) only pays off if you want skeletal animation, 3D, or hundreds of sprites. Details in §4.
2. **The battle is a replay, not a live simulation.** The engine (already written and tested) decides everything and outputs a list of events. A separate "Director" turns each event into animation. That keeps the backend clear and lets you skip, slow down, or replay a battle.
3. **Your effort goes into plain data files**, not UI code: `data/animals.js` (stats, art, names), `data/rounds.js` (round titles, clues, secret effects), `data/settings.js`. The UI never contains a number.
4. **The balance checker moves out of the app** into `tools/balance.html`, as you asked.
5. **Two screens:** a **Display** page for the projector and a **Host** page on your laptop (enter each team's picks secretly, press Reveal). Both open from the same local server and stay in sync.
6. **Your hidden-bump idea works, but the simulations show the consequence** (§3): with this battle engine, almost any stat bump makes *one animal type* win nearly every fight. That makes every riddle round a "guess the animal" round. It's fun for the reveal, but combos only matter if we add *synergy rules* (§3.3). That is a design decision for you.
7. **Biggest lever on "dramatic": the character art.** I can draw clean cartoon SVG animals with separate moving parts; if you want a more illustrated look, you'd supply the art and I'd slot it in (§8).

---

## 1. What I understood you want

- Projected on a big screen for the teams: **immersive, game-like, not violent or bloody**.
- A battle shows **two lines of animals facing each other, stats clearly visible on top**, with **attack and defend animations, HP going down, and an animal being eliminated** (no gore).
- **Big, dramatic graphics and animation.**
- Each round: the **title is announced first**, teams pick their animals from their pool, and **only then is the actual stat bump revealed**.
- **Round-robin each round**, so several battles per round.
- You're happy with **big swings: some combos will be far better than others, and that's the strategy.**
- **Backend clear**: animal stats and twists easy to read and edit in code.
- The balance checker is archived; the twist system is expanded.

---

## 2. The round, from the players' point of view

| Step | Display (projector) | Host (your laptop) | Players know |
|------|--------------------|--------------------|--------------|
| 1. **Title card** | Big animated title ("Mud Run"), the hay multiplier, maybe a clue image | You select/draw the round | Title only |
| 2. **Choose** | "Teams, choose your animals!" with an optional countdown, each team's remaining herd shown | Teams tell you (or hand you cards); you type each team's picks into hidden fields | Title, their own herd |
| 3. **Lock in** | Each team's card flips face-down: "Team Blue is ready" | All picks locked | Nobody else's picks |
| 4. **Lineup reveal** | Both... all lines march in, big, with the stat cards | You press Reveal | Everyone's picks |
| 5. **Twist reveal** | Dramatic: "Mud Run: Horses slip! Speed −6; Cows +1 ❤". The affected stats flash green/red on every animal | Reveal | The actual bump |
| 6. **Battles** | Round-robin, one match at a time (§6) | Next / skip / speed | |
| 7. **Standings** | Podium, hay stacks up | | Result |
| 8. **Season board** | Hay totals, animals remaining per team | Next round | |

The engine already knows the "public title" vs "secret effect" split; it only needs to be formalised in the data file (§5).

---

## 3. What scenarios can there be? (hidden bumps)

### 3.1 What the simulations say

I ran 16 example rounds on the current Y2 stats (6-animal armies against every other mix); the table shows 11 of them. The bump is secret, the title is the clue:

| Round title | Secret effect | Best army | Worst |
|-------------|---------------|-----------|-------|
| **Mud Run** | Horse Speed −6 (Horses become the slowest) | 6 Cows **100%** | Horses 0% |
| **Wool Gathering** | Sheep Strength +3 | 6 Sheep **100%** | 5 Cows + Horse 11% |
| **Harvest Moon** | Cow Strength +2, Horse Health −2 | 6 Cows **100%** | Horses 6% |
| **Thunderstorm** | Horse Speed −5, Cow Health −2 | 6 Sheep **100%** (Cows 82%) | Horses 0% |
| **Bull Run** | Cow Speed +5 (Cows are now fastest) | 6 Cows **100%** | Horses 0% |
| **Winter Freeze** | Sheep Health +4, Horse Health −2, Cow Speed −2 | 6 Sheep **100%** | Horses 4% |
| **Sprint Day** | Horse Strength +3, Cow Health −2 | 6 Horses **100%** | Cows 5% |
| **Fence Jump** | Horse Health +3 and Strength +1 | 6 Horses **100%** | Sheep 0% |
| **Barn Dance** | Sheep Speed +6 (Sheep are now fastest) | 6 Sheep **100%** | Cows 6% |
| **Sunburn** | Sheep Health −4, Cow Health −2, Horse Health +2 | 6 Horses **100%** | Cows 12% |
| **Hay Fever** | Horse Strength −2, Cow Strength −2, Sheep Strength +1 | 6 Sheep **100%** (Cows 82%) | Horses 0% |

**What this means:**

- A big bump (or any combination) almost always makes **one animal type** the clear winner, and the animals that lose are often **0–10%**. Titles become riddles about *which animal is today's hero*. Your idea works as a **"read the clue, guess the animal"** game.
- **Speed bumps are extremely strong**, because Speed only decides who strikes first. Moving an animal above or below another in Speed rewrites the matchups ("Bull Run" makes the slow Cow strike first).
- The title's *mentioned* animal is often **not** the winner ("Mud Run" is about Horses, but the *Cows* win). That's a good source of cleverness: teams must reason about who benefits.
- Because everyone will guess the hero, the round tends to be decided by **who has the deepest pool of that animal and who guessed right**, with a mirror fight between pure armies. If the title is guessed wrong, a team has basically thrown away the round.
- Pool management does the strategic work across rounds: send your Horses on a round you think is "Horse day", and you can't use them in the finale.

### 3.2 Levers to keep it from always being "send the hero"

| Lever | How it adds depth | Needs |
|-------|-------------------|-------|
| **Hay multiplier shown with the title** ("×3 round!") | Do I burn my best animals now, or sandbag and save them? | Data only |
| **Decoy titles** | Title points at one animal; the effect favours another | Data only |
| **Two heroes, one villain** | The effect is small enough that two animals are viable and teams must choose a mix | Data, plus testing |
| **Send limits** ("max 4 animals") with a bump | Everyone sends 4 of the hero, so line order and ties decide the mirror fights | Data only (already supported) |
| **Scouting**: a team can spend 1 hay to learn one affected animal before choosing | A real information economy | Small host feature |
| **Soft tilts** (Sheep health ±2, Captains…) | Mild shifts, mixed armies matter | Already supported |
| **Synergy rules** (§3.3) | Mixed combos beat pure armies | New engine effects |

### 3.3 New twist effects I'd add so combos actually matter

Right now a twist can change a stat or a rule. To make **combos** (not just one hero) win, a twist needs to reward *mixing or arrangement*. Proposed new effect types (none simulated yet; each would be tested in the balance tool before it goes into a round):

| Effect | Example round | Why it creates combos |
|--------|---------------|-----------------------|
| **Matchup bonus**: type A deals +k damage to type B | "Rodeo": Horses hit Cows +3 | Creates a counter loop on purpose, so the hero has a counter |
| **Variety bonus**: all animals +x if your line has all three types | "Variety Show" | Mixed armies beat pure ones |
| **Herd bonus**: +1 stat per other animal of the same type in your line (cap +3) | "Safety in Numbers" | The opposite: stacks of one type win |
| **Formation bonus**: a Cow standing directly behind a Sheep gets +2 Strength | "Shelter" | Line order becomes a puzzle |
| **Position bonus**: front animal / last animal gets a bonus | "Captains", "Anchor" (already exist) | Who leads matters |
| **Conditional bonus**: animals under half HP get +3 Strength | "Last Stand" | Comebacks; longer fights |
| **Team-level effect**: an effect that only applies to the team with the biggest herd, or the smallest | "Underdog Day" | Catch-up mechanic |
| **Random draw**: the bumped animal is drawn live on the display (a wheel or card flip) | "Lucky Draw" | Drama; unknowable beforehand |

I'd put these in the engine behind one **effects list** in the twist data (§5), so adding a twist is writing a few lines, not code.

### 3.4 A starter list of round titles (to react to)

Titles as riddle clues (all 16 simulated with a made-up effect; the table above shows 11): **Mud Run, Wool Gathering, Harvest Moon, Thunderstorm, Bull Run, Winter Freeze, Sprint Day, Fence Jump, Barn Dance, Sunburn, Hay Fever, Stampede, Spring Thaw, Lazy Sunday, Open Pasture, Big Cheese**, plus the existing rule twists as *known* rounds (Captains, Small Pen, Pure Herd, Mixed Herd…). Say which you like and I'll turn them into data entries.

---

## 4. Tech analysis: is HTML enough?

### What the project actually needs

- Fullscreen on a projector, crisp at 1080p and 4K.
- **Under ~30 animated characters on screen at once** (two lines plus effects).
- Dramatic motion: lunges, hits, shake, particles, camera zoom, slow-motion, big text.
- Sound effects (and optionally music).
- **Works offline** (venue wifi is often unreliable).
- Stats and twists **easy for you to edit**; code easy for you and me to change.
- A second screen (host) controlling the first.

### Options

| Option | Fit | Why / why not |
|--------|-----|---------------|
| **A. HTML + CSS + SVG + Web Animations API + canvas particle overlay + WebAudio, vanilla ES modules** | ★★★★★ | Crisp at any resolution (vector). Character parts (head, legs) can be animated separately. Team colours are a one-line recolour. Zero install, zero build, offline. Easy to read and edit. Enough for ~30 characters |
| **B. A + a small animation library** (anime.js, Motion, or GSAP) | ★★★★ | Nicer timeline code if animation scripting gets complicated. I'd start without one and add it only if needed, since the browser's Web Animations API already does most of it. (If GSAP: free to use, but not open source, so check the licence before redistributing the repo.) |
| **C. PixiJS (WebGL canvas)** | ★★★ | Excellent for hundreds of sprites, shaders and glow. More code for text and layout, and I'd need raster art or sprite sheets. Overkill for 30 characters |
| **D. Phaser** | ★★★ | A full 2D game framework (tweens, particles, audio, scenes). ~1 MB, opinionated; text-heavy HUDs are awkward. Good if you later want mini-games |
| **E. React / Svelte / Vue + Vite + TypeScript** | ★★ | Great for form-heavy apps. This is a *show*, not a form app; the host panel is the only part that'd benefit. Needs Node and a build step (Node isn't installed in the environment I work in, so I couldn't even test it here) |
| **F. Godot or Unity (web export)** | ★★ | Best animation tooling (skeletons, particle editors). But binary scenes you can't read or tweak in a text editor, 20–50 MB exports, and it breaks "easily tweak stats in code" |
| **G. Rive / Lottie animated characters** | ★★★ (as an *add-on*) | Beautiful character animation authored in a design tool. Needs a designer and the tool; can be dropped in later without changing the architecture |
| **H. Electron / Tauri desktop app** | ★ | Not needed. Fullscreen browser does the same job |

**Recommendation: A, with B if the timelines get messy.** Run it with `python3 -m http.server` (Python 3 is on your machine), wrapped in a one-line `./play` launcher. ES modules need a server rather than double-clicking the file, which is also what makes the Host and Display pages sync (BroadcastChannel).

**What would change my recommendation:** skeletal/frame-by-frame character animation → add Rive or Lottie; hundreds of units or shader effects → Pixi; mini-games → Phaser; a heavy admin UI → Svelte for the host page only.

### Specific techniques for the "dramatic" feel (all available in plain browser tech)

- A fixed **1920×1080 stage scaled to fit** the window (letterboxed if the projector is 4:3), so layout is identical everywhere.
- **Parallax farm background** (sky, hills, barn, fence), tinted per round (rain for Thunderstorm, snow for Winter Freeze, sun for Sunburn).
- **Camera:** zoom in on each face-off, pull back for lineups, screen shake on big hits, brief slow-motion on a final blow.
- **Impact effects:** white flash, star burst ("BONK!"), dust puffs, floating damage numbers, an HP bar with a lagging "ghost" bar so you see the chunk disappear.
- **Typography:** huge, high-contrast, readable from the back of the room (minimum ~2.2% of screen width).

---

## 5. Repo shape and the "clear backend"

```
farm_wars/
├── README.md                 how to run, where to tweak
├── play                      one-line launcher: starts the local server and opens the browser
├── data/                     ★ the files YOU edit. Plain JavaScript objects, with comments
│   ├── animals.js            names, stats, art, sounds, signature move
│   ├── rounds.js             round titles, clues, secret effects, hay multipliers (your "twists")
│   ├── teams.js              default teams, colours, emblems
│   └── settings.js           animation speed, sound, hay table, pacing
├── engine/                   pure game logic, no screen code, unit-tested
│   ├── battle.js             a fight → list of events
│   ├── roundrobin.js
│   ├── effects.js            how each twist effect type changes a fight
│   ├── season.js             herds, hay, rounds played, save/load
│   └── rng.js                seeded randomness (so a battle can be replayed exactly)
├── ui/
│   ├── display/              the projector page: scenes + Director
│   ├── host/                 the laptop control panel
│   └── shared/               stage, SVG animals, stat cards, HP bars, particles, sound
├── assets/                   svg/ (animals, backdrops), audio/
├── tools/
│   └── balance.html          ★ the archived balance checker (+ twist comparison)
└── docs/                     FARM_WARS_MECHANICS.md, UI_PLAN.md
```

### What your data files would look like

```js
// data/animals.js: one block per animal. Change a number, reload, done.
export const animals = {
  cow:   { name: 'Cow',   strength: 7, defence: 6, speed: 4, art: 'cow',   move: 'headbutt', sound: 'moo'   },
  sheep: { name: 'Sheep', strength: 4, defence: 12, speed: 3, art: 'sheep', move: 'bump',     sound: 'baa'   },
  horse: { name: 'Horse', strength: 3, defence: 8, speed: 8, art: 'horse', move: 'gallop',   sound: 'neigh' },
};
```

```js
// data/rounds.js: your twists. The title and clue are PUBLIC; the effects are SECRET until the reveal.
export const rounds = [
  {
    id: 'mud-run',
    title: 'Mud Run',                              // announced first
    clue: 'The ground is soft today…',             // optional second hint
    hay: 2,                                        // shown with the title
    theme: 'mud',                                  // background / particle style
    reveal: 'Horses slip in the mud!',             // headline at the twist reveal
    effects: [                                     // what actually happens (you can list several)
      { type: 'statBump', animal: 'horse', stat: 'speed', by: -6 },
    ],
  },
  {
    id: 'pure-herd', title: 'Same Same', hay: 1, theme: 'meadow',
    reveal: 'Send ONE type of animal only!',
    effects: [{ type: 'sendRule', pure: true }],
  },
];
```

Existing twists (Captains, Small Pen, Body Count…) convert 1:1. The new effect types in §3.3 become extra `type:` values.

---

## 6. Screens and layout (storyboard)

### The battle screen (what the projector shows)

```
┌─────────────────────────────────────────────────────────────────────────┐
│ ▌ TEAM BLUE   🐄 5  🐑 3  🐎 2      ROUND 3: MUD RUN  ×2      TEAM RED ▐ │  banners, herd counts
├─────────────────────────────────────────────────────────────────────────┤
│                   ⚡ 8    ─── FASTER ───►    ⚡ 4                       │  speed comparison (per face-off)
│                                                                         │
│    ┌──────────┐                                     ┌──────────┐        │
│    │⚔3 ❤8 ⚡8 │                                     │⚔7 ❤6 ⚡4 │        │  big stat cards (buffed stats glow)
│    └──────────┘                                     └──────────┘        │
│        🐎  ═══►   💥 −3                                🐄               │  front animals, huge, facing
│     ▓▓▓▓▓▓░░ 8/12                                  ▓▓▓▓▓▓▓░ 6/6       │  big HP bars
│                                                                         │
│   🐑 🐑 🐄 🐄 🐎        (queue: smaller, mini HP)       🐑 🐑 🐄         │  next in line
│                                                                         │
│   🛏 resting:  🐑                                       🛏 resting: 🐄 🐄 │  "out" animals nap on hay bales
├─────────────────────────────────────────────────────────────────────────┤
│   "Horse is faster and strikes first! BONK! Cow loses 3 ❤"   Match 2/3  │  commentary + progress
└─────────────────────────────────────────────────────────────────────────┘
```

For long lines, the **main arena shows the front face-off large plus the next 2–3 animals in each line**; the rest become compact queue icons. At the **lineup reveal**, the camera pulls back to show the entire line of both teams with their stat cards, then zooms into the first face-off.

### The scenes

1. **Title:** farm sign swings in, round title in huge type, hay multiplier, theme backdrop.
2. **Choose:** team banners, each with a "thinking…" animation and a herd shelf; optional countdown ring.
3. **Lineup reveal:** lines march in from the sides; cards flip from face-down.
4. **Twist reveal:** headline text, then the affected stats on every animal pulse (green ▲ / red ▼) with a whoosh.
5. **Round-robin card:** "A vs B · B vs C · A vs C" cards with a highlight on the current match.
6. **Battle** (above), one per pairing.
7. **Match result:** winner banner, confetti burst, survivors take a bow.
8. **Standings:** podium, hay bales stack up, tie-breakers shown.
9. **Season board:** hay totals, herd remaining per team.

### Pacing (I need your input, §12)

An 8-vs-8 fight today is about 50 steps in the viewer, roughly 25–30 of them strikes. At ~0.7 s per strike that is about 20–30 s per fight, so a 3-team round (3 fights) is ~1.5 min and a 4-team round (6 fights) is ~3 min, before intros and results. The Director will have **Cinematic / Normal / Turbo** speeds, plus **skip to result** per fight, and slow-motion only on key moments.

---

## 7. Animation spec: every event, one reaction

| Event (from the engine) | What the audience sees | Sound |
|-------------------------|------------------------|-------|
| **Face-off** | Camera pushes in; front animals step to centre; the two Speed numbers fight it out and an arrow/glow marks who strikes first (or "SAME SPEED: together!") | Drum hit |
| **Strike** | Attacker **anticipates** (crouch) → **lunges** with its signature move (Cow headbutt, Horse gallop-and-kick, Sheep woolly bump) → returns | Whoosh |
| **Defend / hit** | Defender **braces** (squash), then reacts (flinch/wobble), white flash, star burst "BONK!", **−N** floats up, HP bar drains with a lagging ghost bar, small screen shake scaled to damage | Bonk |
| **Simultaneous strike** | Both lunge, meet in the middle with a spark and a "CLASH!" | Clang |
| **Animal eliminated** | **No gore:** stars circle its head, it spins, goes "poof" into a cloud, then slides to the **hay-bale bench** with 💤. The queue closes the gap | Comic "poof" |
| **Next animal steps up** | Hops into the arena; new Speed comparison | Hoof/step |
| **Heal** (twist) | Green sparkles, HP bar refills | Chime |
| **Buff / nerf reveal** | Stat chip pulses green ▲ or red ▼ on each affected animal; background shifts to the round's theme | Rising / falling tone |
| **Captain / veteran** | Small crown / medal appears on that animal | Fanfare blip |
| **Match won** | Confetti, survivors bounce, banner "TEAM BLUE WINS" | Cheer |
| **Draw** | Both teams shake hands, "DRAW!" | Soft gong |
| **Hay awarded** | Hay bales fly to the winner's tally | Coin-like pops |

Tone rules: no red flashes or splatter; "out" = "tuckered out and resting"; damage numbers in friendly colours; HP bars green → amber → red only for the bar itself.

---

## 8. Art plan

The biggest quality lever. Options:

| Option | Look | Effort | Notes |
|--------|------|--------|-------|
| **1. I draw cartoon SVG animals** (flat style, chunky outlines, separate head / body / legs / tail for animation) | Cute, clean, consistent, animates well | Done in-repo | **My default for the first version.** Honest caveat: it will look like polished flat mascots, not hand-painted illustration |
| **2. Emoji placeholders** | Quick but generic | Trivial | Only for the very first prototype step |
| **3. You supply the art** (illustrator, stock pack, or AI-generated images) | Whatever you choose | Yours | I'd build the slot system: `assets/svg/cow.svg` or four PNGs (idle / attack / hurt / out), and everything else still works. **I can't produce painted or photoreal art myself** |
| **4. Rive / Lottie characters** | Smooth skeletal animation | Needs a designer | Can be dropped in later |

**Team identity:** each team gets a colour **and** an emblem, shown as a bandana/saddle blanket/collar on every animal (recolourable SVG), so teams are readable without relying on colour alone.

**Backdrops:** layered SVG scenery with per-round themes (meadow, mud, rain, snow, sunset, barn).

**Sound:** synthesised in the browser (whoosh, bonk, pop, cheer), no files needed. Optional background music if you give me a file (or a licence-free pack).

---

## 9. Host and Display (two screens)

- **Display** (`/display`): fullscreen on the projector. Never shows secrets. Press `F` for fullscreen.
- **Host** (`/host`): on your laptop. Shows the round, each team's herd, and **hidden pick entry** (counts per team). Buttons: *Show title · Lock in · Reveal lineups · Reveal twist · Next step · Skip fight · Speed · Next round*. Undo and a **save/restore** of the season (browser storage, plus export to a file).
- They communicate via the browser (BroadcastChannel) from the same local server. A **single-window mode** (Display + keyboard shortcuts) is the fallback if you only have one screen: `Space` next, `←/→` step, `S` skip, `1/2/3` speed.

---

## 10. Build plan (phases and what you'd see)

| Phase | What I build | You can then | How I verify |
|-------|--------------|--------------|--------------|
| **0. Restructure** | New folder layout above; engine into modules; **balance checker moved to `tools/balance.html`**; data files split; `./play` launcher; README | Run the old features from the new layout; edit `data/animals.js` | Engine tests + the same simulation numbers as today |
| **1. Battle prototype** | Stage, SVG animals (basic), stat cards, HP bars, **all battle animations from §7**, sound effects, a `demo` page that plays one battle, with speed control and a **slow-mo scrubber** | **Watch a full battle and tell me what feels wrong** (motion, pace, drama) | Screenshots of key frames in headless Chrome; you judge the motion |
| **2. Art and atmosphere** | Real animal art, backdrops, camera moves, particles, polish | See it as it will look on the big screen | Frame screenshots at 1080p and 4K |
| **3. Round flow** | Title, choose, lock-in, lineup reveal, **hidden twist reveal**, round-robin card, results, standings | Run a full round on a laptop with fake picks | Scripted run-through, screenshots per scene |
| **4. Season + host panel** | Herds that deplete, hay totals, host controls, two-window sync, save/restore | Run a whole season | Scripted multi-round test |
| **5. Twist system expansion** | The new effect types (§3.3), your round list in `data/rounds.js`, **balance tool shows "who wins" per round** | Add your own rounds in one block of code | Simulation per new effect before it ships |
| **6. Dress rehearsal polish** | Settings, offline check, projector checklist, error recovery | Present it | Dry run with 3–4 fake teams |

**Honest limits:** I can test the logic automatically and take screenshots of any frame, but I **can't watch motion in real time**. That's why phase 1 includes a slow-motion, frame-by-frame viewer, and why I'd want you to review the motion on a real screen after phases 1 and 2.

---

## 11. Risks

- **Art quality:** my SVG animals will be good flat mascots, not painted art. If the "wow" depends on illustration, you'd need to supply it (§8).
- **Pacing:** 6 fights per 4-team round could drag. Turbo mode and skip help; a split-screen "two fights at once" mode is possible if needed.
- **Big-swing rounds collapse into "everyone sends the hero"** unless we add levers (§3.2/3.3). That's a design call, not a code issue.
- **Projector surprises** (resolution, colour washout, sound routing, wifi): offline-first and a pre-show checklist.
- **Node isn't available** in my working environment, so I'm deliberately avoiding tooling that needs it.

---

## 12. Questions for you

1. **Art direction:** are you happy with **cartoon SVG animals drawn by me** for v1, or do you want to source/commission illustrations (I'd then build the slots first)?
2. **Screens:** a **second screen for the host** (laptop + projector), or a single window with keyboard shortcuts? (I'd build both.)
3. **Venue:** projector resolution (1080p? 4K?), is wifi **unreliable** (I'm assuming offline), do you have speakers, how many people in the room?
4. **Typical numbers:** how many animals does a team send per round, and how many teams? (This decides the line layout and how long fights are.)
5. **Time budget:** how long can one **round** take on screen (e.g. 3 min)? Should 4-team rounds show two fights at once?
6. **Hidden effects:** are you happy with **"guess the hero animal"** rounds (§3.1), or do you want me to build the **synergy rules** (§3.3) first so combos matter? Also: should the **hay multiplier** be public with the title?
7. **Information:** do you like **scouting** (spend 1 hay to learn one affected animal before choosing)?
8. **Look and tone:** cute storybook farm, or something more "esports arena" with dramatic lighting? Any name or theme for the event (it affects branding)?
9. **Sound:** effects only, or music too? Anyone else's licence-free tracks you'd like to use?
10. **Who runs it on the day:** you, with a laptop, or someone less technical? (This affects how much the Host panel needs to guide the operator.)

---

## 13. What I'll do once you approve

1. Run **Phase 0** and **Phase 1** first and stop for your feedback on the battle motion, since that's the riskiest and most subjective part.
2. In the same step, move the balance checker to `tools/balance.html` and split the stats and twists into `data/`.
3. Keep every number in `data/`; keep the engine free of screen code; add a test page for the engine.
4. Report what changed, what I verified (screenshots, tests), and what I couldn't (live motion).
