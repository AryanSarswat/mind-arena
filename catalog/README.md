# Game catalog

_Generated from `catalog.json` by `node scripts/build-catalog.js`. Do not edit by hand._

Catalog of reasoning-game formats from strategy game shows. status=playable means a generator exists in games/<id>.js; status=idea is researched backlog for future daily runs. Descriptions are our own summaries of mechanics; no show assets are reproduced.

## By skill

- **Mental math**: [Target Equation](#target-equation), [Closest Call](#closest-call), [Hex Lines](#hex-lines), [Sum Grid Reveal](#sum-grid-reveal), [Take or Wait](#open-pass), [Equal Lines](#magic-square-fill)
- **Pattern recognition**: [Triad Hunt](#triad-hunt), [Repeat Spotter](#repeat-spotter), [Letter Swap Cipher](#pair-cipher), [Symmetry Grid](#symmetry-grid)
- **Spatial reasoning**: [Hex Lines](#hex-lines), [Square Tiling](#square-tiling), [Toggle Grid](#toggle-grid), [Cup Swap Tracker](#cup-shuffle-track), [Symmetry Grid](#symmetry-grid), [Trail Recall](#path-memory-grid)
- **Deduction & inference**: [Balance Order](#balance-order), [Code Breaker](#code-breaker), [Black & White](#black-white), [Take-Away Duel](#take-away-duel), [Toggle Grid](#toggle-grid), [Odd Coin Out](#odd-coin), [Hat Reasoning](#hat-reasoning), [Sum Grid Reveal](#sum-grid-reveal), [Counter Hand](#counter-hand), [Suspect Statements](#liar-deduction), [River Crossing Planner](#river-crossing), [Door Switch Odds](#monty-doors), [Letter Swap Cipher](#pair-cipher), [Equal Lines](#magic-square-fill), [Higher-Lower Budget](#secret-number-bisect)
- **Working memory**: [Hex Lines](#hex-lines), [Repeat Spotter](#repeat-spotter), [Cup Swap Tracker](#cup-shuffle-track), [Trail Recall](#path-memory-grid)
- **Strategy & game theory**: [Closest Call](#closest-call), [Balance Order](#balance-order), [Black & White](#black-white), [Take-Away Duel](#take-away-duel), [Odd Coin Out](#odd-coin), [Forehead Card Odds](#forehead-odds), [Counter Hand](#counter-hand), [Lowest Unique Bid](#lowest-unique), [River Crossing Planner](#river-crossing), [Dice Duel](#dice-race), [Hidden Card Ladder](#number-sort-memory), [Trust Rounds](#prisoner-rounds), [Higher-Lower Budget](#secret-number-bisect)
- **Probability**: [Black & White](#black-white), [Forehead Card Odds](#forehead-odds), [Take or Wait](#open-pass), [Lowest Unique Bid](#lowest-unique), [Door Switch Odds](#monty-doors), [Dice Duel](#dice-race), [Hidden Card Ladder](#number-sort-memory), [Trust Rounds](#prisoner-rounds)

## Playable games (30)

### Triad Hunt
<a id="triad-hunt"></a>

- **Skills:** Pattern recognition
- **Inspired by:** The Genius S1: Combination (Hap & Gyul)
- **Mechanic:** From 9 tiles with 3 three-valued attributes, find all trios where each attribute is all-same or all-different; then call that none remain.
- **How to get better:** Any two tiles imply exactly one completing tile: generate it mentally and scan. Enumerate pairs systematically.
- **Play:** `index.html#/triad-hunt` · code: [`games/triad-hunt.js`](../games/triad-hunt.js)

### Target Equation
<a id="target-equation"></a>

- **Skills:** Mental math
- **Inspired by:** The Genius S1: Expression Auction; The Devil's Plan S1: Equation Hi-Lo
- **Mechanic:** Use every number exactly once with + - x / and brackets to reach a target.
- **How to get better:** Work backwards from factors of the target; approximate with a large product and correct with small numbers.
- **Play:** `index.html#/target-equation` · code: [`games/target-equation.js`](../games/target-equation.js)

### Closest Call
<a id="closest-call"></a>

- **Skills:** Mental math, Strategy & game theory
- **Inspired by:** The Devil's Plan S1: Equation Hi-Lo
- **Mechanic:** Arrange all number and operator cards in a row, no brackets, normal precedence, to land as close as possible to 1 and to 20.
- **How to get better:** Division fine-tunes toward 1; find a product near 20 and fix the error with +/-. Mind operator precedence.
- **Play:** `index.html#/closest-call` · code: [`games/closest-call.js`](../games/closest-call.js)

### Hex Lines
<a id="hex-lines"></a>

- **Skills:** Mental math, Working memory, Spatial reasoning
- **Inspired by:** The Devil's Plan S1: Hexagon (final)
- **Mechanic:** 19-cell hex board; find every straight line of three adjacent cells summing to the target, optionally after the numbers are hidden.
- **How to get better:** Chunk rows for memory; fix the middle cell and look for ends summing to target - middle.
- **Play:** `index.html#/hex-lines` · code: [`games/hex-lines.js`](../games/hex-lines.js)

### Balance Order
<a id="balance-order"></a>

- **Skills:** Deduction & inference, Strategy & game theory
- **Inspired by:** The Devil's Plan S1: The Scale Game (prize match)
- **Mechanic:** Sort N hidden distinct weights using a limited number of left/right/balance weighings.
- **How to get better:** Budget equals ceil(log2 N!); use merge-insertion: pair, order winners, binary-insert losers.
- **Play:** `index.html#/balance-order` · code: [`games/balance-order.js`](../games/balance-order.js)

### Code Breaker
<a id="code-breaker"></a>

- **Skills:** Deduction & inference
- **Inspired by:** The Devil's Plan S1: Secret Numbers; Various Korean variety shows: Number baseball
- **Mechanic:** Guess a code of distinct digits; feedback gives strikes (right place) and balls (wrong place).
- **How to get better:** Open with disjoint digit sets; choose guesses that split the remaining candidates evenly.
- **Play:** `index.html#/code-breaker` · code: [`games/code-breaker.js`](../games/code-breaker.js)

### Black & White
<a id="black-white"></a>

- **Skills:** Deduction & inference, Strategy & game theory, Probability
- **Inspired by:** The Genius S2: Black and White (death match)
- **Mechanic:** 9-round duel with tiles 0-8 where only the opponent's tile colour is visible; higher tile wins the round.
- **How to get better:** Each result bounds the opponent's tile; track colour counts; spend low tiles on expected losses.
- **Play:** `index.html#/black-white` · code: [`games/black-white.js`](../games/black-white.js)

### Square Tiling
<a id="square-tiling"></a>

- **Skills:** Spatial reasoning
- **Inspired by:** The Devil's Plan S1: Laying Grass
- **Mechanic:** Rotate/flip polyomino pieces to exactly fill a k x k square.
- **How to get better:** Corners and edges first, awkward pieces early; check that pocket sizes stay fillable.
- **Play:** `index.html#/square-tiling` · code: [`games/square-tiling.js`](../games/square-tiling.js)

### Repeat Spotter
<a id="repeat-spotter"></a>

- **Skills:** Working memory, Pattern recognition
- **Inspired by:** The Devil's Plan S1: Montage (prize match)
- **Mechanic:** Stream of symbols; flag each symbol that appeared earlier, with near-miss lures on harder levels.
- **How to get better:** Verbal labelling of each item; be wary of one-feature-different lures.
- **Play:** `index.html#/repeat-spotter` · code: [`games/repeat-spotter.js`](../games/repeat-spotter.js)

### Take-Away Duel
<a id="take-away-duel"></a>

- **Skills:** Strategy & game theory, Deduction & inference
- **Inspired by:** The Genius: Last-move-wins take-away matches
- **Mechanic:** One or two piles; players alternately remove an allowed amount from a pile and whoever takes the last token wins. You move first from a position that wins with perfect play, against an AI that never blunders. Generator varies pile sizes and the allowed move set.
- **How to get better:** Work backwards to label pile sizes win/lose; with two piles compute Grundy numbers (mex) and move so their XOR is 0.
- **Play:** `index.html#/take-away-duel` · code: [`games/take-away-duel.js`](../games/take-away-duel.js)

### Toggle Grid
<a id="toggle-grid"></a>

- **Skills:** Deduction & inference, Spatial reasoning
- **Inspired by:** The Devil's Plan: Switch/lamp style logic rooms
- **Mechanic:** Grid of lamps where each press flips the cell and a fixed neighbour pattern (plus or diagonal); generated by scrambling a solved board with random presses, par computed by GF(2) elimination. Medium/hard impose a press budget.
- **How to get better:** Presses commute and cancel in pairs, so each cell is pressed 0 or 1 times; solve row by row (light chasing) and try the few possible top rows.
- **Play:** `index.html#/toggle-grid` · code: [`games/toggle-grid.js`](../games/toggle-grid.js)

### Odd Coin Out
<a id="odd-coin"></a>

- **Skills:** Deduction & inference, Strategy & game theory
- **Inspired by:** The Devil's Plan S1: The Scale Game (S1, weighing deduction)
- **Mechanic:** One coin of N is heavier or lighter. Use a balance scale with a weighing limit (easy: direction known, 2 weighings; medium/hard: direction unknown, 3 weighings, name the coin and its direction). Solvability is verified by an exhaustive planner over (unknown, maybe-heavy, maybe-light) counts.
- **How to get better:** Each weighing has three outcomes, so k weighings separate at most 3^k cases; split suspects into thirds and mix heavy-if-odd and light-if-odd coins in later weighings.
- **Play:** `index.html#/odd-coin` · code: [`games/odd-coin.js`](../games/odd-coin.js)

### Forehead Card Odds
<a id="forehead-odds"></a>

- **Skills:** Probability, Strategy & game theory
- **Inspired by:** The Genius: Indian Poker (death match)
- **Mechanic:** Hidden own card vs visible rival card with face-up discards. Compute P(win) from the unseen pool (ties count half), compare with the pot odds, and call or fold over several hands. Generator rejects near-zero-EV hands; easy lists the pool, medium/hard make you count it with more discards and tighter margins.
- **How to get better:** Count beating cards over unseen cards, then call only if p > risk/(risk+prize); update for every discard.
- **Play:** `index.html#/forehead-odds` · code: [`games/forehead-odds.js`](../games/forehead-odds.js)

### Hat Reasoning
<a id="hat-reasoning"></a>

- **Skills:** Deduction & inference
- **Inspired by:** The Genius: Hat/colour inference matches (generic)
- **Mechanic:** Players wear dark or light hats and see everyone's but their own. An announcement gives a minimum number of dark hats; each round everyone says whether they know their own colour. Given the other players' answers per round, deduce your own hat. Generator simulates the possible-worlds reasoning exactly and keeps cases where you first know on a chosen round; harder levels have more players and later rounds.
- **How to get better:** Treat each 'I don't know' as eliminating worlds: ask what you would see in the other players' answers if your hat were dark vs light, and find the round where those two stories differ.
- **Play:** `index.html#/hat-reasoning` · code: [`games/hat-reasoning.js`](../games/hat-reasoning.js)

### Sum Grid Reveal
<a id="sum-grid-reveal"></a>

- **Skills:** Deduction & inference, Mental math
- **Inspired by:** The Genius: Hidden-number grid deduction (idea: sum clues, buy reveals)
- **Mechanic:** A 3x3 to 5x5 grid of hidden digits 0-9 shows every row and column sum. The player pays one reveal per cell shown, then fills the rest and submits once. Par is (n-1)^2 reveals, achieved by leaving a spanning tree of row/column links hidden; the generator picks a random tree and the validator proves uniqueness with a separate backtracking solver. Easy/medium allow 2/1 spare reveals, hard none.
- **How to get better:** Think of rows and columns as nodes and hidden cells as links: hidden cells that form no loop can be peeled off one by one. Look for extreme sums (0 or 9n) that force whole lines for free.
- **Play:** `index.html#/sum-grid-reveal` · code: [`games/sum-grid-reveal.js`](../games/sum-grid-reveal.js)

### Counter Hand
<a id="counter-hand"></a>

- **Skills:** Strategy & game theory, Deduction & inference
- **Inspired by:** The Genius S1: 1,2,3 Game
- **Mechanic:** Both sides hold cards 1..n; each round both play one and the higher card wins. The AI's order is fully shown (easy), or follows a stated reactive rule (smallest card above yours on medium, closest to the mirror of yours on hard). The generator brute-forces every order to set the target to the true maximum and rejects instances where simply ascending or descending already reaches it; the validator re-derives the optimum with a separate recursive search.
- **How to get better:** Match cards to rounds: feed unwinnable rounds your weakest card and beat the rest with just-enough cards. Against a reactive AI, predict its reply to each of your plays and plan the chain backwards from the last round.
- **Play:** `index.html#/counter-hand` · code: [`games/counter-hand.js`](../games/counter-hand.js)

### Take or Wait
<a id="open-pass"></a>

- **Skills:** Mental math, Probability
- **Inspired by:** The Genius S1: Open, Pass
- **Mechanic:** A known deck is revealed one card at a time. Keep the card (its value is your score) or pass, paying a fee on hard, with a limited number of offers. The generator solves the stopping problem exactly by backward induction over the unseen cards and rejects near-ties; easy/medium list the unseen cards, hard hides them and adds a pass fee.
- **How to get better:** Work backwards: with one card left waiting is worth the average of the unseen cards; keep a card only if it beats the value of waiting, and update the average as cards are shown.
- **Play:** `index.html#/open-pass` · code: [`games/open-pass.js`](../games/open-pass.js)

### Lowest Unique Bid
<a id="lowest-unique"></a>

- **Skills:** Strategy & game theory, Probability
- **Inspired by:** The Genius: Unique-number minority games (various seasons)
- **Mechanic:** Each round you and several bots with fixed habits pick a number from 1 to max; the lowest unique pick wins. Habits are listed (easy), hinted (medium) or hidden and inferred from revealed picks (hard). Graded on exact winning chance vs the best number.
- **How to get better:** Level-k thinking, opponent modelling and exact probability of 'empty and unblocked' numbers.
- **Play:** `index.html#/lowest-unique` · code: [`games/lowest-unique.js`](../games/lowest-unique.js)

### Suspect Statements
<a id="liar-deduction"></a>

- **Skills:** Deduction & inference
- **Inspired by:** The Genius various: Truth/lie statement deduction matches
- **Mechanic:** Each suspect makes one statement about others (or the group); honest ones speak truth, liars lie. Exactly one assignment fits; on hard the liar count is hidden.
- **How to get better:** Case split on one speaker and propagate contradictions.
- **Play:** `index.html#/liar-deduction` · code: [`games/liar-deduction.js`](../games/liar-deduction.js)

### River Crossing Planner
<a id="river-crossing"></a>

- **Skills:** Deduction & inference, Strategy & game theory
- **Inspired by:** Great Escape / puzzle-room shows: Classic transport-constraint puzzles (generic)
- **Mechanic:** Ferry N lettered items across a river in a boat holding the rower plus 1-2 items; forbidden pairs may not share a bank without the boat. Generator picks random conflict graphs and keeps those whose BFS minimum falls in a level-specific range; medium/hard cap the number of crossings.
- **How to get better:** Draw the conflicts as a graph, track the full state (positions + boat side), and expect to carry something back; avoid revisiting states.
- **Play:** `index.html#/river-crossing` · code: [`games/river-crossing.js`](../games/river-crossing.js)

### Door Switch Odds
<a id="monty-doors"></a>

- **Skills:** Probability, Deduction & inference
- **Inspired by:** The Genius: Probability-based elimination matches (generic)
- **Mechanic:** Rounds of a host-opens-empty-doors problem with varying door counts and stated host behaviours (knowing, ignorant, lowest-numbered, only-when-wrong, only-when-right). Pick the best remaining door or 'no difference'; exact posteriors come from enumerating host choices per prize position and are re-checked with closed forms.
- **How to get better:** Condition on what the host could have done, not only on what they did: compare how likely the exact observation is under each prize position.
- **Play:** `index.html#/monty-doors` · code: [`games/monty-doors.js`](../games/monty-doors.js)

### Letter Swap Cipher
<a id="pair-cipher"></a>

- **Skills:** Pattern recognition, Deduction & inference
- **Inspired by:** The Devil's Plan: Code and cipher rounds (generic)
- **Mechanic:** A short message from a fixed vocabulary is encoded with a random derangement of the alphabet. The generator guarantees a unique decoding with a backtracking solver (word patterns + one-to-one letter map), reveals a few letters, and gives limited hint tokens. Easy shows a word bank; hard hides frequency counts.
- **How to get better:** Start with word shapes (repeated-letter patterns) and long words, then propagate each fixed letter through every other word; never let two coded letters share a plain letter.
- **Play:** `index.html#/pair-cipher` · code: [`games/pair-cipher.js`](../games/pair-cipher.js)

### Dice Duel
<a id="dice-race"></a>

- **Skills:** Probability, Strategy & game theory
- **Inspired by:** The Genius: Dice and chance-based matches (generic)
- **Mechanic:** The AI claims one of 3-4 custom dice; reply with the die that has the highest exact win chance against it. Medium/hard add a lure: the highest-average die is not the best reply.
- **How to get better:** Enumerate the 36 face pairs and count wins (draws as half) instead of comparing averages; remember dice can beat each other in a cycle.
- **Play:** `index.html#/dice-race` · code: [`games/dice-race.js`](../games/dice-race.js)

### Hidden Card Ladder
<a id="number-sort-memory"></a>

- **Skills:** Probability, Strategy & game theory
- **Inspired by:** The Devil's Plan: Card/number ordering rounds (generic)
- **Mechanic:** Cards from a 1..M deck are dealt one at a time; place each in an empty slot of a strictly rising row (final) or discard it. Fill enough slots. Hard hides the seen-card list.
- **How to get better:** Give each slot a target band of the range, place only cards near the band centre, and keep room for the middle slots.
- **Play:** `index.html#/number-sort-memory` · code: [`games/number-sort-memory.js`](../games/number-sort-memory.js)

### Equal Lines
<a id="magic-square-fill"></a>

- **Skills:** Mental math, Deduction & inference
- **Inspired by:** The Genius: Number-grid deduction matches (generic)
- **Mechanic:** Complete a partially filled 3x3/4x4 grid using each number once so all lines share the same sum.
- **How to get better:** Compute the line sum first, then fill from the most constrained line.
- **Play:** `index.html#/magic-square-fill` · code: [`games/magic-square-fill.js`](../games/magic-square-fill.js)

### Cup Swap Tracker
<a id="cup-shuffle-track"></a>

- **Skills:** Working memory, Spatial reasoning
- **Inspired by:** The Genius: Memory/tracking matches (generic)
- **Mechanic:** Several marked balls sit under cups, then the cups are covered and shuffled by a seeded sequence of swaps (and on hard, three-cup rotations). Name the final cup of every ball.
- **How to get better:** Keep a running mapping (ball -> position) and update it per move instead of following cups with your eyes; chunk swaps and watch for swaps that don't touch your balls.
- **Play:** `index.html#/cup-shuffle-track` · code: [`games/cup-shuffle-track.js`](../games/cup-shuffle-track.js)

### Trust Rounds
<a id="prisoner-rounds"></a>

- **Skills:** Strategy & game theory, Probability
- **Inspired by:** The Genius: Cooperate/betray style negotiation matches
- **Mechanic:** Fixed number of share/betray rounds against an AI following one hidden rule (mirror, grudge, win-stay, swing...). Easy names the rule, medium and hard list 3 or 5 candidates. Reach a target close to the best achievable total.
- **How to get better:** Opponent modelling: probe early, exploit forgiving rules, and betray on the last round where no punishment follows.
- **Play:** `index.html#/prisoner-rounds` · code: [`games/prisoner-rounds.js`](../games/prisoner-rounds.js)

### Higher-Lower Budget
<a id="secret-number-bisect"></a>

- **Skills:** Deduction & inference, Strategy & game theory
- **Inspired by:** The Genius: Number-guessing matches (generic)
- **Mechanic:** A hidden number in 1..n is found by guessing with higher/lower feedback; each wrong guess costs a price (its own value on easy/medium, a random visible price on hard). The budget is the exact minimax worst-case cost (interval DP) plus slack 3/1/0, so only near-optimal play is guaranteed to fit; the validator recomputes it with a separate memoised recursion and replays the optimal strategy.
- **How to get better:** Do not simply halve the range: weigh each guess price(k) + max(cost of left side, cost of right side), and build the plan from small ranges upwards. Expensive numbers are best probed rarely.
- **Play:** `index.html#/secret-number-bisect` · code: [`games/secret-number-bisect.js`](../games/secret-number-bisect.js)

### Symmetry Grid
<a id="symmetry-grid"></a>

- **Skills:** Spatial reasoning, Pattern recognition
- **Inspired by:** The Devil's Plan: Pattern/symmetry rooms (generic)
- **Mechanic:** A coloured grid obeys one hidden mirror (left-right, top-bottom, diagonal, anti-diagonal) or rotation (half or quarter turn). Cells are blanked only where a visible partner remains, and the generator keeps grids where exactly one candidate symmetry fits the visible cells. Easy announces the symmetry; medium and hard make you identify it first, with more colours and larger grids on hard.
- **How to get better:** Refute candidates by finding two visible cells a symmetry would pair that differ in colour; ignore cells on a mirror line; then fill each blank from its partner, following rotation chains.
- **Play:** `index.html#/symmetry-grid` · code: [`games/symmetry-grid.js`](../games/symmetry-grid.js)

### Trail Recall
<a id="path-memory-grid"></a>

- **Skills:** Working memory, Spatial reasoning
- **Inspired by:** The Devil's Plan: Memory/path rooms (generic)
- **Mechanic:** A random self-avoiding trail of connected cells, starting on the left edge, is shown once and must be re-entered in order. Easy numbers the cells, medium shows the unnumbered trail briefly, hard reveals it one cell at a time with decoy flashes and a single life.
- **How to get better:** Chunk the trail into straight runs and turns ("right 3, down 2") instead of remembering cells; ignore off-colour decoy flashes.
- **Play:** `index.html#/path-memory-grid` · code: [`games/path-memory-grid.js`](../games/path-memory-grid.js)

## Backlog (researched, not built yet)

| Idea | Skills | Source | Mechanic |
|---|---|---|---|
| Blind Five-in-a-Row | memory, spatial, strategy | The Devil's Plan S1: Blind five-in-a-row (hidden prison game) | Play coordinates on a hidden board against an AI; only move announcements are shown. |
| Last Stone Loses | strategy | The Genius: Elimination-style stone/pile games (generic) | Misere Nim against an AI: the player taking the last object loses; generator varies heap sizes and allowed moves. |
| Sequence Memory Relay | memory, pattern-recognition | The Devil's Plan: Memory-based rooms (generic) | A rule-generated sequence of symbols is shown briefly; replay it and then apply the rule to predict the next items. |
| Secret Ballot Majority | strategy, probability | The Devil's Plan: Voting/alliance rounds (generic) | Several AI voters with hidden preference rules; pick votes or offers to secure a majority. |
| Sealed Bid Pot | strategy, probability | The Devil's Plan: Auction-style rounds (generic) | Each round, bid chips on a prize of known value against AI bidders with hidden profiles; the highest unique bid wins. |
| Weighted Coalition Vote | strategy, deduction | The Genius: Alliance and voting matches (generic) | Choose a minimal winning coalition among players with unequal vote weights, anticipating AI players' counter-offers. |
| Diagonal Sum Grid | deduction, mental-math | The Genius: Number-clue deduction matches | Hidden digit grid with row, column, diagonal and 2x2 block sums; find the cheapest reveal set using a linear-dependence argument. |
| Sealed Split | strategy, probability | The Devil's Plan: Resource allocation rounds (generic) | Distribute N tokens over K prizes; the higher allocation takes each prize. The AI repeats a pattern across rounds that the player can learn. |
| Mirror Move Grid | spatial, pattern-recognition | The Devil's Plan: Spatial/pattern rooms (generic) | A trail is shown, and the player must re-enter it mirrored or rotated by a stated transform. |
| Sealed Split | strategy, probability | The Genius: Resource-splitting negotiation matches (generic) | Propose a split of a pot; AIs with hidden minimum-acceptance thresholds vote to accept or reject over several rounds. |
| Rolling Ledger | mental-math, memory | The Devil's Plan: Number memory rooms (generic) | A stream of +/- amounts flashes by; report the running total at random checkpoints. |
