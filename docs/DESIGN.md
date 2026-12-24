# Design notes

## What the game is about

One question, asked every vigil: **do we know enough yet?** Waiting brings more evidence and more Shadow. Guessing ends the game.

Everything else supports that question:

- **Evidence you can argue about.** The temple deals its own omen into every chamber, so a single Dark card always has an innocent explanation.
- **Everyone has a choice.** A Jedi can bet on a calm night (Beacon), bet on a bad one (Ward), pay for information (Search) or save those for later (Light). A Sith picks between sabotage, hiding and framing somebody, and has two one-off tricks.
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

## Why there are one-use cards

In the first version a Jedi held only Light and Search. In play that felt flat, and the simulator agreed: once Search was spent there was nothing to choose. Three shared cards and two for the Sith fixed it.

| Jedi turns | Light and Search only | With Ward and Beacon |
|---|---|---|
| With no choice at all | 22 to 37% | 1 to 12% |
| Spent playing Light | 69 to 79% | 28 to 34% |

Beacon took several tries. As a gamble that kindled a chamber twice but backfired on a Dark, it was either a trap or a way to win on the first night if everyone played it at once. The version that worked is the simplest: it kindles a chamber alone.

Ward and Beacon are face down and turn up without a name. An earlier version played them face up, which cleared too many people and let the Jedi win about 80 to 90% of games.

## Where the balance is now

From `node tools/simulate.js 4000`, which plays 4,000 bot-only games per row:

| Players | Jedi win | Average vigils | Sith convicted | Light filled | Jedi framed | Shadow filled |
|---|---|---|---|---|---|---|
| 5 | 66.7% | 4.9 | 48.5% | 18.2% | 11.4% | 21.9% |
| 6 | 63.8% | 3.0 | 17.7% | 46.0% | 9.7% | 26.6% |
| 7 | 65.1% | 4.2 | 57.8% | 7.3% | 20.1% | 14.8% |
| 8 | 65.0% | 4.3 | 55.6% | 9.3% | 17.8% | 17.2% |

The Jedi are favoured on purpose. The bots weigh evidence more consistently than people do, so I expect human Jedi to win less often than this. That is a guess until more people have played it.

Simple habits should not beat judgement, and leaving a card out should not help. This is how often the Jedi win when one side sticks to a habit:

| Habit | 6 players | 8 players |
|---|---|---|
| Normal play | 63.8% | 65.0% |
| Sith always sabotage | 85.5% | 99.0% |
| Sith never sabotage | 84.7% | 98.5% |
| Sith never play Veil | 65.0% | 70.5% |
| Sith never play Eclipse | 69.1% | 69.4% |
| Sith play Eclipse at once | 68.7% | 87.5% |
| Jedi only play Light | 49.3% | 20.6% |
| Jedi never play Search | 63.3% | 32.8% |
| Jedi never play Ward | 52.2% | 52.5% |
| Jedi never play Beacon | 51.5% | 62.6% |
| Jedi play Beacon whenever they can | 59.1% | 60.5% |

## Known weak spots

- **Very little human play-testing.** Almost every number here comes from bots.
- **At 6 players, Search is not pulling its weight.** Jedi bots that never search do about as well as ones that do.
- **At 7 and 8 players, the Light track rarely decides a game.** It still matters as a threat, because Sith who never sabotage lose to it.
- **The table version is untested.** It uses paper slips and leaves out the Veil.

The numbers to adjust are at the top of [`js/engine.js`](../js/engine.js). Change them, then run the simulator again. If people start playing cards at different rates, update `MODEL` in [`js/bots.js`](../js/bots.js) too, because the bots use it to weigh evidence.

## How the bots think

Each bot considers every possible set of Sith and scores how well it explains the public record. It then blurs the answer with its own hunches and temperament, so bots disagree with each other. A bot only receives what a person in its seat could know, which is what `viewFor()` in the engine is for. A test checks that hidden roles and cards stay out of it.

## Experience and achievements

Titles should come early and then slow down. The first game often makes you a Padawan, and Grand Master takes a little over a hundred. These are the middle results from 60 simulated players, each a bot in seat 1:

| Games finished | Level | Title | Achievements |
|---|---|---|---|
| 1 | 2 | Padawan | 3 |
| 5 | 4 | Padawan | 6 |
| 10 | 6 | Knight | 11 |
| 25 | 10 | Master | 17 |
| 50 | 14 | Master | 22 |
| 100 | 19 | Council Master | 23 |
| 150 | 23 | Grand Master | 24 |

A win as a Sith pays more than a win as a Jedi, because the Sith win less often. A loss still pays a little. The small bonuses go to playing well (a Ward that held, a vote that named a Sith) and never to just playing a card, so there is no reason to waste one. A Sith gets no bonus for Jedi work, such as voting for a fellow Sith.

Achievements are worked out from the list of finished games, so a new one added to `MEDALS` in [`js/profile.js`](../js/profile.js) is also given for games already played. In the simulation every one of the 25 was earned by somebody within 150 games. The two hardest, Clean Hands and Sharp Eyes, were still missing for about a third of the players.

Only finished games count. When people share a device, the start screen asks whose records the game is for, because the browser holds one player.

## The look

The sky is the scoreboard. The moon covers a little more of the sun with every step of Shadow, and one lantern on the bridge lights for each step of Light, so the state of the game reads from across a room. The same numbers are written out under the picture.

Animation is saved for the moments that carry tension: turning your role over, opening the chambers one card at a time, counting the votes, and the pause before a conviction is shown to be right or wrong. A Ward throws a shield over its chamber, and an Eclipse puts out the whole screen except for its own card. All of it can be skipped, and none of it plays for people who ask their device for less motion.

## Theme and names

The game uses four words from Star Wars: *Jedi*, *Sith*, *Padawan* and *Holocron*. They belong to Lucasfilm. The rules, characters, temple, artwork and text were made for this game, and no characters, logos, images or quotes from the films are used. Please keep new contributions to that standard, and keep the project non-commercial.
