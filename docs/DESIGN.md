# Design notes

## What the game is about

One question, asked every vigil: **do we know enough yet?** Waiting brings more evidence and more Shadow. Guessing ends the game.

Everything else supports that question:

- **Evidence you can argue about.** The temple deals its own omen into every chamber, so a single Dark card always has an innocent explanation.
- **Everyone has a choice.** A Jedi picks between progress (Light) and information (Search). A Sith picks between sabotage, hiding and framing somebody.
- **Nobody sits out.** A conviction ends the game, so there is no elimination.
- **The record is public.** The table shows what turned up around each person, so the arguing is about what it means and not about who remembers it.

## How the rules got here

The balance came from bot-only simulations. Several early versions failed.

| Version | Result | What changed |
|---|---|---|
| Unlimited searches, several convictions allowed | Jedi won about 96% | Search always told the truth and never ran out |
| Search is spent, and returns when you are Warden | Jedi won 92 to 95% | Wrong convictions were still cheap, so the Jedi could keep guessing |
| Bots given hunches and imperfect judgement | Still about 74 to 98% | The rules were the problem, not the bots |
| **One conviction ends the game** | 38 to 77%, depending on settings | Balance became a matter of tuning |

## Where the balance is now

From `node tools/simulate.js 4000`, which plays 4,000 bot-only games per row:

| Players | Jedi win | Average vigils | Sith convicted | Light filled | Jedi framed | Shadow filled |
|---|---|---|---|---|---|---|
| 5 | 61.9% | 3.2 | 55.6% | 6.2% | 15.6% | 22.6% |
| 6 | 59.6% | 3.1 | 39.8% | 19.8% | 14.1% | 26.3% |
| 7 | 66.4% | 3.3 | 65.8% | 0.6% | 25.6% | 8.1% |
| 8 | 64.3% | 3.3 | 63.9% | 0.4% | 24.8% | 10.9% |

The Jedi are favoured on purpose. The bots weigh evidence more consistently than people do, so I expect human Jedi to win less often than this. That is a guess until people have played it.

Simple habits should lose to judgement. For the Sith they do:

| Habit | Jedi win, 6 players | Jedi win, 8 players |
|---|---|---|
| Normal play | 59.6% | 64.3% |
| Sith always sabotage | 78.9% | 85.0% |
| Sith never sabotage | 77.5% | 76.5% |
| Jedi never search | 62.6% | 24.7% |
| Jedi search whenever they can | 61.5% | 67.5% |

## Known weak spots

- **No human play-tests yet.** Every number here comes from bots.
- **At 6 players, Search is not pulling its weight.** Jedi bots that never search do about as well as ones that do.
- **At 7 and 8 players, the Light track almost never decides a game.** It still matters as a threat, because a Sith who never sabotages loses to it.

The numbers to adjust are at the top of [`js/engine.js`](../js/engine.js). Change them, then run the simulator again.

## How the bots think

Each bot considers every possible set of Sith and scores how well it explains the public record. It then blurs the answer with its own hunches and temperament, so bots disagree with each other. A bot only receives what a person in its seat could know, which is what `viewFor()` in the engine is for. A test checks that hidden roles and cards stay out of it.

## The look

The sky is the scoreboard. The moon covers a little more of the sun with every step of Shadow, and one lantern on the bridge lights for each step of Light, so the state of the game reads from across a room. The same numbers are written out under the picture.

Animation is saved for the moments that carry tension: turning your role over, opening the chambers one card at a time, counting the votes, and the pause before a conviction is shown to be right or wrong. All of it can be skipped, and none of it plays for people who ask their device for less motion.

## Theme and names

The premise uses two words from Star Wars, *Jedi* and *Sith*, which are trademarks of Lucasfilm. The rules, characters, temple, artwork and text were made for this game, and no characters, logos, images or quotes from the films are used. Please keep new contributions to that standard, and keep the project non-commercial.
