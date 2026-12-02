# Farm Wars — Mechanics Brainstorm (v4)

> Status: mechanics brainstorm **plus a working first version of the interface** (open `index.html`, see §11). You type in animal counts per team, pick a scenario, press **Run**, and see the battle + winner. A built-in balance checker lets you tune the stats yourself.
>
> Stat shorthand: **S** = Strength, **D** = Defence (also the animal's hit points in battles), **Sp** = Speed.

### What changed in v4 (latest): every round is a round-robin battle, with a twist

- **Your idea works, and it's built:** every round can be the same round-robin battle (A–B, B–C, A–C) with **one twist per round** that changes what the best army looks like. New section **§5.7** has the full analysis; the app has a **Round twist** dropdown (22 twists) and a **Compare all twists** table.
- **The big finding:** the stats are so finely balanced that most "obvious" twists (Cows +2 Strength, Horses +2 HP, double first strike, Heavy Rain…) **make one army win 83–100%**, so everyone just sends that and the round collapses into "who has more Horses". The twists that work **don't touch the animals' numbers**: *what you may send* (Pure Herd, Mixed Herd, Small Pen), *free guests*, *gentle field conditions* (Captains, Sheep Feast…), and *scoring* (Body Count).
- **A new warning about line order (§5.6, §10):** if every team uses the same fixed line order, one mix of animals wins 76–89% of the time. The app used to default everyone to the same order; it now defaults to shuffled lines.

### What changed in v3

- **Your two stat options (X and Y) are analysed in §5.3.** Both are lopsided with the battle rules: Sheep win 100% of the time and Horse loses to everything. A health multiplier or 1–2 number tweaks can't rescue them; the cause is structural (Speed only buys the first strike, so a 3/2 Horse is simply the weakest fighter).
- **Found a tweak of your Option Y that works (Y2):** Cow 7/6/4, Sheep 4/12/3, Horse 3/8/8 (Strength/Health/Speed). Same balance as the earlier retune, closer to your numbers. Several other balanced sets are listed in §5.3.
- **Two new tuning rules learned from the sensitivity test:** (1) in battles **only the order of Speeds matters**, and only **Horse > Cow > Sheep** works; (2) **Strength and Health are knife-edge**; ±1 on the wrong number breaks the balance.
- **The interface is built** (§11) with editable stats, a live balance check, a step-by-step battle viewer, 11 scenarios, and a preset comparison table. Your plan to build the interface first and tune from it is a good one; that's what it's set up for.

### What changed in v2

- **Turn order:** your "take turns while alive, re-check speed when a new animal steps up" idea is *exactly* what v1 already simulated, so it doesn't fix the Horse problem by itself. The real culprit was the **stat numbers** (a Horse hit of 3 one-shots a Cow with 3 Defence). Since the stats are tunable, I searched for numbers that fix it **without any randomness**. Found one (§5.3).
- **Speed-as-odds** (your other idea) is simulated too, in two flavours (§5.2). It works, but retuning the stats works better and stays fully deterministic.
- **Round-robin** is locked in as the multi-team battle format (§5.4).
- **Scenario visibility** is still open, with a decision aid and a hybrid option (§3.1).
- **New section §10 lists the concerns I'd flag**, the biggest being a tension between *balanced battles* and *spiky animal identities*.

---

## 0. TL;DR

1. Build a **toolbox of scoring engines** (total, target, multi-event, pairs, duel line…) and rotate them across rounds. A round = *engine + stat focus + hay value*.
2. **Battle rules (deterministic, no dice):** lines of animals; the faster front animal strikes first; then **strikes alternate** until one falls; the survivor stays (damage carries over); the next animal steps up and **speed is re-checked**; speed ties strike together.
3. **Stat sheets that make it work** (details and proof in §5.3). Your Options X and Y do **not** work as given. Two good ones:

   | Animal | **Y2** (near your Option Y): S / D (= HP) / Sp | **A**: S / D (= HP) / Sp |
   |--------|-----------------------------------------------|--------------------------|
   | Cow    | 7 / 6 / 4                                     | 8 / 8 / 6                |
   | Sheep  | 4 / 12 / 3                                    | 6 / 16 / 4               |
   | Horse  | 3 / 8 / 8                                     | 4 / 12 / 8               |

   Simulated: every animal has a counter, **but numbers can beat a counter** (the counter-picker needs about 2× the animals to flip a matchup), no mix of animals dominates (best 55%), and duels last 3–4 strikes instead of one.
4. **Multi-team battles = round-robin:** A vs B, B vs C, A vs C (and so on for 4 teams), 2 points per win, rank by points. **Every round can be a round-robin**, each with a different **twist** (§5.7): safest are send rules (Pure Herd / Mixed Herd / Small Pen), gentle field conditions (Captains, Sheep Feast), free guests and Body Count scoring. Avoid twists that change Strength or HP by a point or two: they usually let one army win 83–100%.
5. **Catch:** the retuned stats are *flatter*, which weakens "multiply two stats" scenarios (they collapse to "send the best animal"). §5.5 explains, and §6 has replacement scenarios that don't depend on the numbers.
6. Decisions for you are in §9. Concerns are in §10.

---

## 1. What the numbers tell us

Original tentative stats, for reference:

| Animal | S | D | Sp | Total |
|--------|---|---|----|-------|
| Cow    | 8 | 3 | 2  | 13    |
| Sheep  | 2 | 8 | 3  | 13    |
| Horse  | 3 | 2 | 8  | 13    |

- **Count is a resource, composition is the choice.** Animals are used up, so every round is also "how much of my herd do I burn here vs. save?" That tension is already built into your rules.
- **Big herds win linear scoring.** Animal counts come from a different game, so herds will likely be unequal. Any "total X" scenario favours the biggest herd. Mix in scenarios where size isn't everything (averages, targets, pairs, battles; see §4).
- **Spiky vs flat stats is a real trade-off** (§5.5): spiky stats (8/3/2) give strong animal identity and make "combine two stats" scenarios interesting, but make battles lopsided. Flatter stats balance battles but blur identity.

---

## 2. Design principles

1. **Each scenario should make a different animal the "obvious" pick, then make you doubt it.**
2. **Explainable in one breath**: one sentence + one example.
3. **Mix "who has more" rounds with "who thinks better" rounds.**
4. **Rank-based hay means 2nd and 3rd matter**, so scenarios should produce a spread, not a cliff.

---

## 3. Round-level knobs

### 3.1 When do teams learn the scenarios? *(still open)*

| Option | Feel | Good when | Risk |
|--------|------|-----------|------|
| **A. All revealed at the start** | Planning game: "where do I spend my herd?" (like Colonel Blotto) | Small number of rounds (4–5), a group that enjoys strategy, and time to think | Analysis paralysis. Clever teams "solve" it. Less surprise. Needs a planning phase before round 1 |
| **B. Revealed each round** | Reactive and fast | Larger groups, time-boxed sessions, mixed-experience players | No planning: you just play what you have. Saving animals is blind |
| **C. Current + 1-round preview** | Light planning | Most groups | A bit more to track |
| **D. Names upfront, details live** *(hybrid)* | Everyone knows the *type* of each round (e.g. "R3 = a Speed round, R5 = the Brawl") but not the numbers (target value, hay multiplier, special twist) until that round | Gets most of A's planning with B's surprise | Slightly more bookkeeping |

How to decide: ask whether you want the game to be **"thinking before it starts"** (A) or **"reacting as it goes"** (B). Because herd sizes come from an earlier game, A also means players arrive already knowing what they're saving for, which is dramatic for the finale. If you can't decide, **D** is the safest compromise, and the app can support A/B/C/D with one setting, so you can try both in playtests.

Whichever you choose, the app should show each team's **animals remaining** at all times.

### 3.2 Hay value per round
Rounds don't have to be equal. A rising scale (R1–R4 ×1, finale ×2) keeps the finale tense for everyone.

### 3.3 Send caps / minimums
- **Minimum 1 animal** per round, so nobody skips for free.
- **Optional cap** ("max 4 animals"), forcing quality over quantity.

### 3.4 Ties
Split the hay across the tied ranks. Add scenario-specific tiebreakers only where ties are likely (targets, battles).

### 3.5 Reveal
Simultaneous reveal (your rules) is what creates the bluffing. The "Run" animation *is* the reveal.

---

## 4. Scoring engines (the toolbox)

### E1. Total: "add it up"
`score = Σ stat` over animals sent. Trivial, favours big herds, fine as a teaching round. Variants: **Top-K only** (only your K best animals count) and **Average** (`Σ stat ÷ animals sent`, min 2 animals), which evens out big and small herds.

### E2. Formula: "combine the stats"
Score = a formula over stat totals. **Heads-up:** this only rewards *mixing* when the stats are spiky. On the retuned (flatter) sheet, "Strength × Speed" is won by six Cows (1728 vs 1296 for a 2/2/2 mix). See §5.5. If you keep spiky stats, this engine is excellent (§5.5, table).

### E3. Target: "closest without going over"
*"Get as close to 30 total Strength as you can without going over."* Over = bust. Works with **any** stats, helps small herds, creates bluffing. Ties → fewer animals used.

### E4. Olympics: multi-event round
One round is 3 mini-events (Strength total, Defence total, Speed total). Same animals count in all three. Rank in each → rank points → sum. Works with **any** stats. Specialise vs balance.

### E5. Pairs: "build teams"
Count-based and **independent of the stat numbers**: *"A Cow + a Horse make a plough team. Most plough teams wins."* (`pairs = min(cows, horses)`, tiebreak total Strength.) Forces you to hold *both* animal types, so it creates the mixing that flat stats no longer create on their own.

### E6. Lanes: positional
Slot 1 vs slot 1, etc. Each lane scored on a stat; order is a bluff. Needs order input (v2).

### E7. Duel line: the battle
See §5.

### Comparison

| Engine | Explain in | Big-herd advantage | Bluffing | Works on flat stats? | Needs order | Build |
|--------|-----------|--------------------|----------|----------------------|-------------|-------|
| E1 Total | 5 s | High | None | Yes | No | Trivial |
| E1 Average/Top-K | 10 s | Low | Low | Yes | No | Trivial |
| E2 Formula | 10 s | Medium | Low | **Weak** | No | Trivial |
| E3 Target | 15 s | **Low** | **High** | Yes | No | Easy |
| E4 Olympics | 15 s | Medium | Medium | Yes | No | Easy |
| E5 Pairs | 10 s | Medium | Medium | **Yes (ignores stats)** | No | Trivial |
| E6 Lanes | 20 s | Medium | **High** | Yes | **Yes** | Medium |
| E7 Duel line | 30 s | Medium | Medium | Needs tuning | Yes (default OK) | Medium |

---

## 5. The battle (duel line)

### 5.1 The rules (deterministic)

1. Each team lines its animals up in a row.
2. The two front animals face off. The one with higher **Speed** strikes first. **Equal Speed → both strike at the same time.**
3. A strike removes the attacker's **Strength** from the defender's **Defence** (its HP).
4. If the defender is still alive, it strikes back. **Strikes alternate** until one falls.
5. The fallen animal leaves; that team's next animal steps up. The survivor **stays, keeping its damage**.
6. The new pairing is a **new face-off: compare Speed again** to see who strikes first (it is *not* automatically the turn of the team that just lost an animal).
7. A team is out when its row is empty. Winner = team with animals left.

This is the "take turns" version you described. It's the right shape, but **on its own it doesn't stop the Horse winning every time**; the numbers do that (next section).

### 5.2 Fixing "the Horse always wins": three approaches I tested

All results are for **6-animal armies vs every other possible mix** (random line order, thousands of simulated battles). "Pure" = all one animal type. Best mix = the strongest composition found; closer to 50% = healthier (no dominant strategy).

| Approach | Pure Cow / Sheep / Horse | Even mix (2/2/2) | Best mix | Verdict |
|----------|--------------------------|------------------|----------|---------|
| **0. Original stats, faster always first** (v1) | 22% / **84%** / 46% | 52% | **84%** (Sheep) | Broken. Sheep dominate, and no number of Cows beats Horses |
| **1a. Speed as odds, rolled once per face-off** (original stats; chance to strike first = Sp ÷ (Sp₁+Sp₂)) | 36% / 48% / 29% | 57% | 61% | Much healthier. Horse beats Cow 80% of the time instead of 100%. Adds dice |
| **1b. Speed as odds, rolled every strike** (original stats) | 30% / 51% / **63%** | 53% | 63% (Horses) | Smoothest 1v1 triangle (65/62/79%), but Horses end up on top, and it's the hardest to explain |
| **2. Retune the stats** (no dice; see §5.3) | **51% / 44% / 46%** | 55% | **56%** | **Recommended.** Balanced, deterministic, easy to explain |

How the odds versions work, in case you want them as a house rule: *"Speed 6 vs Speed 3 → the faster animal strikes first with probability 6/(6+3) = 2/3."* It adds a dice roll to every face-off, and the same battle can end differently when re-run. Retuning avoids both.

**Why retuning works:** the problem was the *ratio of damage to HP*. With 3 damage vs 3 HP, the first strike is a kill and the speed advantage is everything. With HP several times larger than typical damage, the fast animal's first strike is just an advantage, not a win, so slower animals get to hit back.

### 5.3 Stat sheets: your options, and the ones that work

#### Your Option X and Option Y, analysed

| | Option X | Option Y |
|---|----------|----------|
| Stats (S/D/Sp) | Cow 7/4/2 · Sheep 2/8/3 · Horse 3/2/8 | Cow 7/4/2 · Sheep 4/6/3 · Horse 3/2/8 |
| 1v1 results | Sheep beats Cow (1 HP left) · Cow beats Horse (1 HP left) · Sheep beats Horse (5 HP left) | Sheep beats Cow in **one hit** (6 HP left) · Cow beats Horse (1 HP left) · Sheep beats Horse (3 HP left) |
| Rock-paper-scissors? | **No.** Sheep beat everything, Horse beats nothing | **No.** Same shape |
| 6 animals vs every other mix | Pure Cow 39% · **pure Sheep 100%** · pure Horse 4% | Pure Cow 22% · **pure Sheep 100%** · pure Horse 14% |
| Verdict | ❌ Lopsided | ❌ Lopsided |

**Why they fail:** in this battle model, Speed only buys the *first strike*. A Horse with Strength 3 and Defence 2 is therefore just the weakest fighter on the farm; the Cow survives its first hit (Defence 4 > 3) and kills it. Two things I tried to rescue them:

- **Health multiplier** (health = Defence × 2, ×3 or ×4): the Horse still wins 0% of the time. X turns into "Cows win everything", Y stays "Sheep win everything".
- **Tweak 1–2 numbers** (every combination, ±1 to ±2): out of ~500 variants of each, only 20 (X) and 14 (Y) even keep a rock-paper-scissors triangle, and the best of those still has a mix winning 72–82% of the time. Add a health multiplier on top and **none of ~1000 variants** kept the triangle.

So the fix isn't a small tweak: the Horse needs more Health (~8) and the Cow needs to stand up to a Horse hit but not a Sheep hit.

#### Sets that work (all simulated)

| Set | Cow (S/D/Sp) | Sheep (S/D/Sp) | Horse (S/D/Sp) | Pure Cow / Sheep / Horse | Even mix | Best mix | Counter-picker needs (vs 6) | Notes |
|-----|---------|-----------|-----------|--------------------------|----------|----------|-----------------------------|-------|
| **Y2** *(recommended: closest to your Option Y)* | 7 / 6 / 4 | 4 / 12 / 3 | 3 / 8 / 8 | 52% / 45% / 47% | 55% | 55% | 12 / 10 / 12 | Defence is the HP. Changes from Y: Cow D 4→3, Horse D 2→4, Cow Sp 2→4, then every Defence ×2 (so it reads as HP) |
| **A** | 8 / 8 / 6 | 6 / 16 / 4 | 4 / 12 / 8 | 52% / 44% / 47% | 55% | 55% | 12 / 10 / 12 | The same game as Y2 at a larger scale; more room between animals |
| **Flat** | 6 / 12 / 5 | 5 / 18 / 4 | 4 / 15 / 6 | 53% / 46% / 47% | 52% | 57% | 9 / 9 / 9 | Perfectly symmetric (1.5× to flip any matchup), but animals look alike |

Y2 detail: Horse beats Cow (4 HP left, 3 strikes) · Cow beats Sheep (2 HP left, 3 strikes) · Sheep beats Horse (6 HP left, 4 strikes). 3-animal armies: pure 50% / 47% / 46%, even mix 58%. Fights average 3.3 strikes.

#### Tuning rules learned from the sensitivity test

I changed **every single number by ±1** in Y2 and A and re-ran the balance check:

1. **Speed: only the order matters.** Changing any Speed by ±1 never broke anything, and a fresh test of all six orderings showed that **only Horse > Cow > Sheep works**; every other order gives a dominant Sheep or Cow. So you can set Speed values to whatever suits the *scoring scenarios* (Derby, Cattle Drive) as long as Horse is fastest and Sheep slowest. **Cows can't be slower than Sheep.**
2. **Strength and Health (Defence) are knife-edge.** In Y2, +1 on Cow Strength, +1 on Cow Health, −1 on Sheep Strength, or ±1 on Horse Strength or Health all break the balance (one army type then wins 80–100%). Safe: Sheep Health ±1, Cow Strength −1, Cow Health −1.
3. **Sheep need Strength ≥ 4.** Your Option X's Sheep Strength of 2 was part of what made it fail.
4. **Keep fights to 3+ strikes.** Fights of about one strike (Strength ≥ Health) make Speed decide everything. The balance checker prints the average fight length.

Use the **Compare all presets** button in the app to see these side by side, and the live quick check under the stat table to see the effect of each edit as you type.

#### The retuned stat sheet (sheet A) in detail

| Animal | S | D (= HP) | Sp | Role |
|--------|---|----------|----|------|
| **Cow**   | 8 | 8  | 6 | Hits hardest, lowest HP |
| **Sheep** | 6 | 16 | 4 | Tankiest, slowest |
| **Horse** | 4 | 12 | 8 | Fastest, hits softest |

Simulated results:

| Matchup | Result |
|---------|--------|
| Horse vs Cow | Horse strikes first, **but takes a hit back** → Horse wins with 4 HP left (3 strikes) |
| Cow vs Sheep | Cow strikes first → Cow wins with 2 HP left (3 strikes) |
| Sheep vs Horse | Horse strikes first, then trades → Sheep wins with 8 HP left (4 strikes) |
| Same vs same | Equal speed, so both strike together. The one with more HP left survives; two fresh animals knock each other out |
| **Counter-picker needed to flip a matchup** (vs 6) | Sheep need 12 to beat 6 Cows · Horses need 10 to beat 6 Sheep · Cows need 12 to beat 6 Horses |
| 6 animals vs every other mix | Pure Cow 51%, pure Sheep 44%, pure Horse 46%, even mix 55%, best 56%, worst 44% |
| 3 animals vs every other mix | Pure Cow 50%, pure Sheep 44%, pure Horse 46%, even 1/1/1 55% |

That last "needed to flip" line matters: **numbers can now overcome a counter** (roughly 2×), whereas before, Cows could *never* beat Horses at any size. So the question "how many of each do I send" really is the interesting one now.

**Example battle** (using your example, A = Horse, Sheep, Sheep; B = Sheep, Horse, Sheep):

```
A-Horse (12) vs B-Sheep (16):   Horse strikes first (Sp 8 > 4)
   Horse hits Sheep 4 → 12 · Sheep hits Horse 6 → 6 · Horse hits 4 → 8 · Sheep hits 6 → Horse falls
A-Sheep (16) vs B-Sheep (8):    equal Speed, both strike together
   16→10 / 8→2 · 10→4 / 2→0 → B-Sheep falls (A-Sheep left with 4)
A-Sheep (4) vs B-Horse (12):    speed re-checked: Horse first
   Horse hits Sheep 4 → A-Sheep falls
A-Sheep (16) vs B-Horse (12):   Horse first, trade blows... Sheep wins, B-Horse falls
A-Sheep (8) vs B-Sheep (16):    equal Speed, together → A-Sheep falls
RESULT: B wins with a single Sheep on 4 HP
```

That is a nail-biter, a good sign. It also shows why the **battle log** is the heart of the "Run" screen.

(The example log above is on sheet A. On Y2 the same lineup plays out with the same shape but smaller numbers.)

### 5.4 More than 2 teams: round-robin (locked in)

Every pair of teams fights once: 2 teams → 1 fight, 3 teams → 3 fights (A–B, B–C, A–C), 4 teams → 6 fights.

- Each fight uses a **fresh copy** of each team's sent army (so nobody fights "tired", and order of fights doesn't matter).
- **Win = 2 pts, tie = 1, loss = 0.** Rank by total points.
- **Tiebreaks:** total HP remaining across all fights → then total animals remaining.
- A three-way cycle (A beats B beats C beats A) is plausible with a triangle like this, and is thematically perfect, but means **tiebreakers will actually be used**.
- The UI shows each fight's log, then a standings table. More battles to watch, as you wanted.
- **Animals are used up in a round regardless of the result.** Fights are simulated on copies, and nothing in the herd is lost from a battle outcome.

### 5.5 The catch: flat stats weaken "multiply two stats" scenarios

| Scenario (6 animals) | Original spiky stats | Retuned stats |
|----------------------|----------------------|---------------|
| Strength × Speed: best composition | **2 Cows + 4 Horses = 1008** (pure Horses 864, pure Cows 576): mixing wins | **6 Cows = 1728** (2/2/2 = 1296): just send Cows |
| Defence × Speed | 4 Sheep + 2 Horses wins (mixing) | 6 Horses wins |
| Min of (S, D, Sp) | 2/2/2 wins clearly (26 vs 12) | 4 Cows + 2 Horses = 40 vs pure Cows 36: barely rewards mixing |
| S × D × Sp | 2/2/2 wins | 2/2/2 wins, but only by ~12% |

So you effectively choose between:

- **(a) Retuned single stat sheet** *(recommended)*. Battles are balanced. Nuance scenarios come from **Pairs, Olympics, Target, Average, Brawl** instead of stat-products (all of which work on any stats).
- **(b) Spiky stats + speed-as-odds (1a).** Keeps animal identity and the product scenarios; accepts dice in battles.
- **(c) Two stat layers.** Keep spiky "farm stats" for scoring scenarios and a separate "battle card" (Attack/Health/Initiative) used only in the Brawl. Most flexible, but players have to learn two sets of numbers.

### 5.6 Line order (needed for the battle)

| Option | Notes |
|--------|-------|
| **Auto, fixed** (e.g. Sheep → Cow → Horse) | No input, but a hidden default strategy |
| **Auto, random** (seeded for replay) | Fair, but luck decides close fights |
| **Team-chosen, secret** | Order is a bluff; costs one more input |

**New finding: line order is a first-class strategy, and a *shared fixed order is not neutral*.** With random orders (what the balance numbers use) the game is balanced. But when both teams are forced into the same fixed order, one composition wins 76–89%: e.g. everyone in Sheep → Cow → Horse order, **2 Cows + 4 Horses wins 89%**; Cow → Horse → Sheep, 4 Sheep + 2 Horses wins 83%. So a fixed default order quietly "solves" the round. The app now **defaults every team to shuffled lines** (seeded, so a run can be repeated); a team-chosen secret order would turn this into a bluffing game (decision 4 in §9).

### 5.7 Every round a round-robin: round twists

**Goal:** every round is the same round-robin battle, but each round has *one twist*, so a team can't reuse last round's mix. Animals being used up already forces some variety; twists make each round ask a different question.

**What makes a good twist** (and how I tested it): all on the Y2 stats, 6-animal armies against every other mix, random line order, ~20 fights per pairing, so ±3–5 points of noise.

1. **Same fight rules underneath**, plus one sentence to explain.
2. **It shifts which armies do well**, so the best mix this round differs from last round.
3. **No dominant army**: the best army wins ≤ ~65% of the time. If one army wins 80–100%, everyone sends it and the round collapses into "who has more of that animal", the Tug-of-War problem you wanted to avoid.

#### The big finding: numeric twists are switches, not dials

The triangle is balanced on a knife edge (§5.3), so nudging a stat by one or two doesn't "tilt" the round, it **flips** it:

| Twist (on Y2) | What happens | Best army |
|---------------|--------------|-----------|
| Muddy Field: no first strike, everyone strikes together | Sheep win | 6 Sheep **89%** |
| Cavalry Charge: first strike hits for double (×1.5 gives the same) | Horses win | 6 Horses **83%** |
| Backwards Day: the *slower* animal strikes first | Sheep win | 6 Sheep **100%** |
| Frenzy: everyone hits +25% (rounded up) | Cows win | 6 Cows **100%** |
| Heavy Rain: every strike −1 or −2 damage | Cows win | 6 Cows **100%** |
| Cow Day: Cow Strength +1 or +2 | Cows win | 6 Cows **100%** |
| Horse Feast: Horse HP +1 or +2 | Horses win | 6 Horses **82–83%** |
| Horse HP −1 / Cow HP +1 | Cows win | 6 Cows **100%** |
| Forced identical line order (§5.6) | one specific mix wins | **76–89%** |

Two more things I checked: **scaling all the numbers up** (×2 or ×4) does *not* make buffs gentler (a small buff does nothing, the next step flips the same cliff), and the only **soft dial is Sheep HP** (±1 or ±2 is a gentle tilt, ±3 breaks it, because Sheep need many hits to kill). These "wild" twists are in the app so you can see them, flagged red.

#### Twists that work

| Family | Twist | Rule | Result on Y2 (pure Cow / Sheep / Horse armies · best army) | What it makes teams think about |
|--------|-------|------|------------------------------------------------------------|--------------------------------|
| **What you may send** (never touches the stats, so it can't break the balance) | **Pure Herd** | Send exactly one animal type | 50 / 50 / 50% (a perfect rock-paper-scissors) | Pure guessing and bluffing: which type will the others send, and do I have enough of it? |
| | **Mixed Herd** | At least one of each | best 1 Cow + 2 Sheep + 3 Horse, 56% | Keeping all three types in the barn |
| | **Small Pen** | Max 4 animals | 50 / 46 / 44% · best 1 Cow + 1 Sheep + 2 Horse, 55–60% | Quality over quantity; which 4? |
| **Field conditions** (tested gentle) | **Sheep Feast** | Sheep +2 HP | 50 / 49 / **35%** · best ≈ 2 Cow + 4 Sheep, 59% | Horses become the weak pick; counter-picks reshuffle |
| | **Shearing Day** | Sheep −2 HP | 51 / **29%** / 47% · best ≈ 61–66% (even mixes) | Sheep armies become a trap (a strong tilt) |
| | **Sheepdogs** | Sheep +1 Strength | 51 / 37 / 47% · best ≈ 59–61% | Mixed armies edge ahead |
| | **Captains** | Front animal of every line +50% HP | 58 / 48 / 42% · best 3 Cow + 2 Sheep + 1 Horse, 57–61% | Who leads your line now matters; longer fights (5 strikes) |
| | **Anchor** | Last animal of every line +50% HP | 57 / 48 / 40% · best ≈ 58–60% | Same idea at the back |
| | **Spring Water** | Winners heal to full after each face-off | **22 / 22 / 22%** · even mix **72–73%** | "Mix or die": pure armies lose to everything (a strong tilt) |
| **Free guests** | **Reinforcements** | Every team gets one free animal at the back of its line (not from your herd) | Cow: 57 / 35 / 56% (Sheep suffer) · Sheep: 55 / 46 / 45% · Horse: 47 / 48 / 51%; best armies 55–60% | Mild; everyone adapts to a known extra animal |
| **Scoring** (doesn't change fights) | **Body Count** | 1 point per enemy animal felled instead of win/lose | Pure armies earn 5.0 / 5.0 / 5.2 kills per fight; best mix 5.5 | Fighting well matters even in a loss; fewer ties |

(Extra guests beyond the first almost never change who wins: 0 differences in 3,000 test fights going from 1 to 2 guest Horses.)

#### How I'd use them

- **One field-condition or send-rule twist per round.** Optionally add Body Count, since scoring is independent of the fights. I haven't tested stacking two stat/rule twists; the one stack I tried (Captains + Anchor) gave 64% best and 7.7-strike fights, borderline.
- **Avoid "wild" twists** unless you *want* a round decided by who has the most of one animal.
- **Re-run "Compare all twists" in the app every time you change the stats.** The twists were tuned on Y2; on other stat sets the same twist can flip.
- A twist is a great fit for the **hybrid visibility mode (§3.1-D)**: teams know a round is a battle round from the start, and the twist is revealed with the round.

#### Sample 5-round season (every round a round-robin)

| Round | Twist | Hay | The question the round asks |
|-------|-------|-----|-----------------------------|
| 1 | **Standard** | ×1 | Learn the triangle: what's my mix? |
| 2 | **Small Pen** (max 4) | ×1 | Which 4 of my animals? Quality over quantity |
| 3 | **Sheep Feast** | ×1 | Sheep are tough today, Horses suffer: who goes heavy Sheep, who counters with Cows? |
| 4 | **Pure Herd** | ×1 | Pure guessing game: which type will the others send? Do I have enough of it left? |
| 5 | **Captains** (or **Mixed Herd**) | **×2** | Finale: longest, most dramatic fights, with whatever is left in the barn |

Because animals are used up, round 3 and 4 interact: heavy Sheep use in R3 leaves you short in R4.

---

## 6. Scenario catalogue

★ = good starter-pack candidate. Written for the retuned sheet, but only scenarios marked **stat-free** are guaranteed to behave the same if you change numbers.

### Single-stat rounds (teaching rounds)

| # | Scenario | Engine | Rule | Pushes you toward |
|---|----------|--------|------|-------------------|
| 1★ | **Tug of War** | E1, Strength | Highest total Strength. | Cows (8 each vs 6 Sheep, 4 Horses) |
| 2★ | **Storm Shelter** | E1, Defence | Highest total Defence. | Sheep (16 each) |
| 3 | **The Derby** | E1, Speed | Highest total Speed. | Horses (8 each) |
| 4 | **Prize Show** | E1 Average | Highest *average* stat per animal sent (min 2 animals). | Sending only your best specialists; evens out herd sizes |

### Combo and thinking rounds

| # | Scenario | Engine | Rule | Pushes you toward |
|---|----------|--------|------|-------------------|
| 5★ | **Plough Teams** *(stat-free)* | E5 Pairs | Each Cow + Horse = one plough team. Most teams wins (tiebreak: total Strength). | Holding both Cows *and* Horses; replaces the Strength × Speed idea |
| 6★ | **Fill the Silo** *(stat-free)* | E3 Target | Get as close to the target (the app defaults to **40**, editable) total Strength as possible without going over; over = 0. | Precision, bluffing what others send |
| 7★ | **Farm Olympics** *(stat-free)* | E4 | Three events (S, D, Sp totals), rank points summed. | Specialise vs balance |
| 8 | **Cattle Drive** | E2 Min | Score = (slowest animal's Speed) × (animals sent). One slow animal ruins the herd. | **Only** Horses (8 × n) |
| 9 | **Fox Raid** | threshold | A Fox with 40 Attack arrives: teams under 40 total Defence **lose hay**; the rest ranked by Defence. | "Don't get caught short": hay can go *down* |
| 10 | **Stampede** *(stat-free)* | Auction | Most animals sent wins (ties → total Speed). | All-in bluff |
| 11 | **Shepherd's Day** *(stat-free)* | E5 Pairs | Each Sheep + Horse = a herding team; most teams wins. | A second pairs round, with a different mix |

### Positional and battle rounds

| # | Scenario | Engine | Rule | Pushes you toward |
|---|----------|--------|------|-------------------|
| 12 | **Five Pens** | E6 Lanes | Lane by lane, highest Strength wins each. | Order as a bluff |
| 13★ | **Grand Brawl** | E7 Duel line + round-robin | The battle from §5. Every round can be a Brawl with a different twist (§5.7). | Mixed armies, counter-picking |

*(If you go with spiky stats instead (§5.5 b/c), add back **Plough the Field** = Strength × Speed and **Mud Run** = Defence × Speed.)*

### Twist cards (stackable)

| Twist | Effect |
|-------|--------|
| **Double hay** | Hay ×2 |
| **Heavy rain** | Max 3 animals this round |
| **Hidden** | Scenario revealed only after sending |
| **Reverse** | Lowest score wins. Risk: everyone sends 1 Cow. Low value |

---

## 7. Sample 5-round season

| Round | Scenario | Hay | Purpose |
|-------|----------|-----|---------|
| 1 | **Tug of War** (Strength total) | ×1 | Teaching round; how much to commit |
| 2 | **Plough Teams** (Cow + Horse pairs) | ×1 | Forces both types; Cows spent in R1 now hurt |
| 3 | **Fill the Silo** (target ≈ 40 Strength) | ×1 | Precision; small herds compete |
| 4 | **Farm Olympics** (S / D / Sp) | ×1 | Balanced herds shine; Sheep matter |
| 5 | **Grand Brawl** (battle, round-robin) | **×2** | Finale: what's left in your barn is your army |

---

## 8. Hay by rank (strawman)

| Teams | 1st | 2nd | 3rd | 4th |
|-------|-----|-----|-----|-----|
| 2 | 3 | 1 | | |
| 3 | 5 | 3 | 1 | |
| 4 | 6 | 4 | 2 | 1 |

Multiply by the round's hay value. Ties split the hay. Placeholders.

---

## 9. Decisions I need from you

1. **Scenario visibility:** A (all upfront) / B (each round) / C (1-round preview) / D (names upfront, details live). Not urgent: the app can support all four with one setting, so you can playtest both.
2. **Stats: try Y2 (or A / Flat) in the app and tune from there, or move to spiky stats + speed-as-odds / two stat layers?** Y2 is the app's default. This is still the biggest decision, because it shapes which scenarios work (§5.5). The balance checker is there to help you decide by playing with it.
3. **Do you want dice at all?** My recommendation is no (deterministic is replayable and explainable). Speed-as-odds is **not** in the app yet; I can add it as a toggle if you want to compare.
4. **Line order:** team-chosen (secret) or shuffled? A shared fixed order is *not* neutral (§5.6). The app defaults to shuffled; team-chosen would make order a bluff.
4b. **Round format:** do you want *every* round to be a Brawl-with-twist (as you described), or a mix of Brawl rounds and the quick scoring scenarios (Tug of War, Silo, Olympics…)? Both are in the app.
4c. **Send-rule violations** (e.g. sending Cows and Sheep in Pure Herd): the app currently makes the team **forfeit** the round (no animals fight). Too harsh? Alternatives: auto-trim to the allowed animals, or a warning before Run.
4d. **Twist selection:** pick a fixed twist per round up front, deal a random twist each round, or let teams vote? One twist per round is assumed.
5. **Round-robin scope:** I've assumed round-robin applies to **every battle round** (each pair fights each round). Confirm, and say whether you expect **more than one** battle round per game (it matters for how many animals people hold back).
6. **Game size:** number of rounds, and roughly how many animals per team (so I can sanity-check the target scenario and caps).
7. **Hay values:** is §8 about right, or do you have a total hay budget?

---

## 10. Concerns I'd flag

Ordered by how much they could hurt the game.

1. **Balance vs identity (biggest).** Balanced battles need flatter stats; "this animal is the speed one" needs spiky stats. Y2 is a middle ground: Strength 7/4/3, Defence 6/12/8, Speed 4/3/8 (Cow/Sheep/Horse). Identity is mostly intact, but **the Cow is no longer slow** (its Speed has to beat the Sheep's), and Cow vs Horse Speed differs less than in your original. Decision 2 in §9.
2. **The triangle is knife-edge.** One stat point can flip it. Example: in Y2, Cow Strength 7→8 or Cow Health 6→7 makes the triangle collapse and one army type win 100%. So the stats live in a config file and the app has a **built-in balance checker** (quick check under the stat table, full check and preset comparison below) that re-runs the army simulation whenever you edit a number.
2b. **Speed must stay Horse > Cow > Sheep** for the battle to work (§5.3). If a *scoring* scenario ever wants a different Speed order (e.g. a slow Cow for flavour), it will conflict with the Brawl.
2c. **Numeric twists are cliffs.** Because the balance is knife-edge, most stat or rule twists make one army win 83–100% (§5.7). The safe twists don't touch the numbers. Always re-run "Compare all twists" after tuning stats.
2d. **Line order.** A shared fixed order lets one mix win 76–89% (§5.6). The balance checker assumes random order, so its verdicts don't carry over to a fixed or chosen order. Needs a decision (§9, #4) and playtesting with real chosen orders.
2e. **Twists add rules to explain.** One twist per round max; each is a single sentence, but over 5 rounds that's 5 sentences on top of the battle rules.
3. **Formula scenarios lose punch on flat stats** (§5.5). Mitigated with stat-free scenarios (Pairs, Target, Olympics), but you lose "multiply two stats" unless you keep spiky stats.
4. **Dice vs replayability.** If we add speed-as-odds, a "Run" button gives different results each press, and groups will re-run until they like the answer. Needs a seed or a single-run lock. Another reason to prefer deterministic.
5. **Line order dominates the battle.** With alternating strikes and damage carried over, who stands first matters a lot (the counter animal appears when you least want it). Not yet tested systematically, only with random orders. Needs playtesting, and affects decision 4.
6. **Round-robin ties.** A three-way cycle leaves everyone with the same points, so the HP-remaining tiebreaker will decide hay often. Make sure it feels fair.
7. **Same-type mirror fights end in mutual knockouts** (equal speed → strike together). Fine, but the last two animals can both fall, making a battle a draw. Needs a rule for *both teams empty at once* (I'd call it a tie).
8. **Extra rule to explain.** "Face-off, speed re-checked" is simple on paper but easy to misread. The UI must show the battle log step by step. Fights are 3–4 strikes now, so logs get longer.
9. **Herd size is unknown**, which affects Target values, caps, and how much animals are worth. We should size scenarios once we know typical counts.
10. **Visibility choice interacts with pairs and battles.** If all scenarios are known upfront, teams can plan "keep 2 Horses + 2 Cows for Plough Teams"; with a hidden round, they can't. Fine either way, but it changes how much the Brawl is a surprise.
11. **Total hay budget undefined**, so scenario values can't be sanity-checked yet.

---

## 11. The interface (v1, built)

> **Note (v5):** this section describes the first form-based prototype, now archived in `archive/prototype-v1/`. The current big-screen show is described in the root [README.md](../README.md); the balance checker is `tools/balance.html`.


**To run it: open [index.html](../archive/prototype-v1/index.html) in a browser.** No install, no server, no internet needed.

| File | What it is |
|------|-----------|
| [index.html](../archive/prototype-v1/index.html) | The page and styling |
| [app.js](../archive/prototype-v1/app.js) | The UI: forms, results, battle viewer, balance panel |
| [engine.js](../archive/prototype-v1/engine.js) | The rules: battle, round-robin, every scenario, hay, balance checker. Pure functions with no UI code |
| [config.js](../archive/prototype-v1/config.js) | **The file to edit for tuning:** stat presets, scenarios (and their defaults), **round twists**, hay table, default teams |

**What you can do in it**

1. **Edit the stats** (table at top left) or pick a preset. A **live quick check** under the table tells you whether your numbers are balanced as you type, with the main reason when they are not.
2. **Set 2–4 teams**: names, how many Cows / Sheep / Horses each sends, and each team's line order for battles (6 fixed orders, or shuffled with a seed).
3. **Pick a scenario** (11 of them, §6), set its parameters (target, stat), the hay multiplier, then **▶ Run**. For the **Grand Brawl** a **Round twist** dropdown appears (22 twists in groups: Field conditions, What you may send, Free guests, Scoring, Wild), each tagged *balanced tilt / strong tilt / one army dominates*. The results show "Today's stats" when a twist changes numbers, and teams that break a send rule forfeit with a note.
4. **Read the result**: winner, ranking, hay awarded (ties split), and for the Brawl a **step-by-step battle viewer** (play / pause / step / slider, HP bars, "Horse hits Cow for 4…") for each pairing.
5. **Balance checker** (bottom): for the current stats, a full report (1v1 table, win rates of all-one-type / even / best / worst armies, how many counter-animals flip a matchup, strongest and weakest mixes). **Compare all twists** runs every twist on your current stats and tells you which keep the game balanced (best army ≤ 65%), which tilt it strongly, and which let one army dominate. **Compare all presets** shows every preset side by side, which is the quickest way to see how a change compares with Y2 / A / Flat / your X and Y.

Your settings are remembered in the browser between visits.

**Default line order is now "shuffled"** for every team (see §5.6).

**Checked so far:** the engine reproduces the Python simulation numbers (same win rates, counter-picker counts and the example fight); every scenario ran with 2, 3 and 4 teams, every preset and every control was driven through headless Chrome with no JavaScript errors.

**Not in v1 yet** (say the word):
- Multi-round **season tracker** (running hay total and "animals remaining" across rounds). Right now each Run is independent.
- The **visibility modes** (§3.1: all upfront / each round / preview) since those need the season tracker.
- **Speed-as-odds** as a toggle, for comparing against the deterministic rules.
- Drag-to-reorder battle lines.
- Per-team custom orderings beyond the six fixed ones and shuffle.

### Appendix: how the numbers were produced

Throwaway Python simulations (not in the repo): the duel rules above run on thousands of random line orders, every 6-animal (and 3-animal) composition against every other. Variants covered: original stats, odds-based initiative (rolled once per face-off or every strike), winner-heals, overflow damage, a parameter search over rotated stat sets with hit points = Defence × 1–3, an exhaustive search of every 1–2 number tweak of your Options X and Y, a ±1 sensitivity test of every number in the recommended sets, and the round-twist simulations in §5.7 (run in the app's own JavaScript engine in headless Chrome). The JavaScript engine in the app was then checked against those numbers. All figures are Monte Carlo estimates (a few percentage points of noise), so the shape is reliable and the decimals aren't.
