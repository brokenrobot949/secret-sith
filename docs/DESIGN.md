# Design notes

## What the game is about

One question, asked every vigil: **do we know enough yet?** Waiting brings more evidence and more Shadow. Guessing ends the game.

Everything else supports that question:

- **Evidence you can argue about.** The temple deals its own omen into every chamber, so a single Dark card always has an innocent explanation.
- **Everyone has a choice.** A Jedi can bet on a calm night (Beacon), bet on a bad one (Ward), pay for information (Search) or save those for later (Light). A Sith picks between sabotage, hiding and framing somebody, and has two one-off tricks.
- **Nobody sits out.** A conviction ends the game, so there is no elimination. The optional [hunt for both Sith](#hunting-both-sith) is the one exception. Someone who loses an optional [duel](#duels) keeps playing cards, but has no vote.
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

From `node tools/simulate.js 4000`, which plays 4,000 bot-only games per row with room powers off:

| Players | Jedi win | Average vigils | Sith convicted | Light filled | Jedi framed | Shadow filled |
|---|---|---|---|---|---|---|
| 5 | 68.3% | 5.0 | 50.9% | 17.4% | 11.0% | 20.7% |
| 6 | 62.8% | 3.0 | 16.9% | 45.9% | 9.5% | 27.7% |
| 7 | 62.6% | 4.2 | 55.5% | 7.1% | 21.9% | 15.4% |
| 8 | 64.3% | 4.3 | 55.9% | 8.5% | 18.6% | 17.0% |

The Jedi are favoured on purpose. The bots weigh evidence more consistently than people do, so I expect human Jedi to win less often than this. That is a guess until more people have played it.

Simple habits should not beat judgement, and leaving a card out should not help. This is how often the Jedi win when one side sticks to a habit:

| Habit | 6 players | 8 players |
|---|---|---|
| Normal play | 62.8% | 64.3% |
| Sith always sabotage | 84.5% | 99.1% |
| Sith never sabotage | 84.8% | 98.5% |
| Sith never play Veil | 63.0% | 68.9% |
| Sith never play Eclipse | 68.2% | 68.8% |
| Sith play Eclipse at once | 69.6% | 87.1% |
| Jedi only play Light | 48.8% | 22.5% |
| Jedi never play Search | 63.1% | 32.4% |
| Jedi never play Ward | 53.9% | 52.4% |
| Jedi never play Beacon | 51.8% | 62.1% |
| Jedi play Beacon whenever they can | 57.6% | 62.0% |

## Rooms and their powers

Each game draws its rooms at random from nine, so the same table does not look the same twice. Room powers are on unless you switch them off on the start screen. With them off, the rooms are only pictures. Every number above this section was measured that way.

This is how often the Jedi win, from `node tools/simulate.js 12000 rooms`. Each room's row covers the games that drew it, whatever other rooms came with it. Those rows are good to about 2 points either way.

| | Power | 5 players | 6 players | 7 players | 8 players |
|---|---|---|---|---|---|
| **Powers off** | | 68.1% | 62.9% | 64.0% | 65.0% |
| **Powers on, all games** | | 66.2% | 63.8% | 67.7% | 68.5% |
| Lantern Stair | one Light kindles it | 71.6% | 66.1% | 68.8% | 69.1% |
| Still Pool | the omen is set apart | 64.1% | 60.8% | 65.8% | 66.0% |
| Long Archive | Search is not spent | 67.4% | 63.3% | 73.6% | 73.5% |
| Sunken Crypt | Dark counts double, Shadow track +1 | 52.0% | 58.0% | 56.0% | 55.9% |
| Shield Hall | a Ward is also a Light | 71.5% | 70.9% | 70.7% | 69.6% |
| Signal Tower | a Beacon works through a Dark | 68.8% | 69.2% | 72.1% | 77.4% |
| Moon Forge | gives back Ward and Beacon | 74.4% | 65.0% | 74.2% | 76.9% |
| Wind Gallery | two omens | 61.4% | 57.2% | 63.9% | 65.1% |
| Echo Chamber | no lying about a Search | 64.4% | 64.0% | 64.3% | 63.9% |

What the simulator changed:

- **The Sunken Crypt needed a longer Shadow track.** Counting Dark double and nothing else, the Jedi won only 45 to 51% of the games that drew it, which is 13 to 23 points below a game without powers. Asking for one more step of Shadow brings that gap down to 5 to 16.
- **The double has to cover the omen too.** If only played Dark cards counted double, the track would show which Dark came from a person, and there would be nothing left to argue about.
- **The Moon Forge gives back Ward and Beacon, but not Search.** With Search included, the Jedi won about 79% of the games that drew it with 7 or 8 players.
- **The Long Archive keeps your Search, and does not give you a second look.** With 6 players every chamber is a pair, so a second look would have nobody left to look at.

The bots know every power. They sabotage less where the omen is set apart and more where Dark counts double, and a loyal Warden steers a suspect towards the rooms where sabotage shows. How strongly is a guess, set in `HABITS` and `SEATING` in [`js/bots.js`](../js/bots.js).

To add a room, give it an entry in `ROOMS` in [`js/engine.js`](../js/engine.js) and a picture with the same id in [`js/art.js`](../js/art.js).

## Hunting both Sith

With 7 or 8 players, the start screen offers a longer game where the Jedi must convict both Sith. It is off by default, because "do we know enough yet?" is sharpest when one conviction settles everything.

On its own, the rule turns the game over to the Sith. With room powers on, the Jedi win rate fell from about 69% to 43% with 7 players and 46% with 8. Finding the second Sith takes longer, and the Shadow fills while they look. These were the ways to win it back:

| Change | Result with 7 and 8 players |
|---|---|
| The first wrong conviction costs 2 or 3 Shadow instead of the game | 42 to 47%. The Shadow finished those games instead |
| A Shadow track 3 steps longer | 64 and 72%, but the tables needed different amounts |
| Catching the first Sith pushes the Shadow back 3 | 57 and 60% |
| **That, and a Shadow track 1 step longer** | About level with the usual game at both sizes |

This is where it ended up, from `node tools/simulate.js 4000 both`:

| | Jedi win | Average vigils | Sith convicted | Light filled | Jedi framed | Shadow filled |
|---|---|---|---|---|---|---|
| 7 players, powers off | 63.3% | 5.9 | 21.4% | 42.0% | 20.6% | 16.1% |
| 7 players, powers on | 64.7% | 5.4 | 21.8% | 42.9% | 19.3% | 16.0% |
| 8 players, powers off | 65.5% | 5.8 | 21.3% | 44.3% | 19.1% | 15.3% |
| 8 players, powers on | 68.5% | 5.4 | 22.4% | 46.0% | 18.9% | 12.6% |

Two things to know about it:

- **The Light track decides more games than the Council does.** That is the reverse of the usual game with 7 or 8 players.
- **The first Sith caught sits out**, for about two vigils in the simulator. They still win if their partner does, and in a game against bots they can watch the rest or skip through it.

The bots do not read the voting record, and a Sith bot never votes against its partner to look loyal. People will do both, so these numbers are rougher than the rest. The settings are in `BOTH` in [`js/engine.js`](../js/engine.js).

## Duels

Duels are optional, and off by default. A duel is close to a coin flip, and this is a game about evidence.

The first idea was simpler: anyone could challenge anyone, once each per tribunal. The loser was knocked out, and a Jedi who lost cost one step of Shadow. In a prototype with 1,500 bot games per cell, that went wrong in four ways:

- **It gave the Sith a way out with 7 or 8 players.** Convicting either Sith won the game, but beating one in a duel only removed that one. A Sith about to be convicted did best to challenge somebody first, and the Jedi win rate fell from 68% to about 62%. Now a Sith who loses is as good as convicted.
- **Duels on a hunch took over.** When Jedi bots challenged anyone they were 35% sure of, duels decided about 70 to 85% of games. Now there is one duel a night for the whole table.
- **People sat out.** Now a Jedi who loses stays on watch, and only their vote goes.
- **Asking early cost next to nothing.** With a price of one step, a Jedi who challenged somebody early did about as well as one who never did. This is how many points challenging moved the Jedi win rate, where "early" means more than 3 steps of Shadow to go:

| Price of losing | Early challenges | Late challenges |
|---|---|---|
| 1 step | −3 to +4 | −3 to +6 |
| 2 steps | −15 to −1 | −7 to +3 |
| **2 steps for the challenger, 1 for the challenged** | −10 to −2 | −4 to +5 |

Two steps for everybody punished late duels too, and let a Sith go for the win from two steps out instead of one. Charging only the challenger keeps the late duel worth having.

This is where it ended up, from `node tools/simulate.js 4000 duels`, with room powers on:

| | Jedi win without duels | Jedi win with duels | Duels a game | Sith convicted | Sith beaten in a duel | Light filled | Jedi framed | Shadow filled |
|---|---|---|---|---|---|---|---|---|
| 5 players | 66.2% | 64.7% | 0.77 | 29.6% | 24.3% | 10.8% | 10.9% | 24.4% |
| 6 players | 63.6% | 59.9% | 0.52 | 15.5% | 12.0% | 32.5% | 19.6% | 20.5% |
| 7 players | 68.1% | 69.0% | 0.34 | 47.8% | 11.4% | 9.8% | 15.0% | 16.0% |
| 8 players | 68.5% | 70.5% | 0.31 | 48.1% | 10.0% | 12.4% | 15.3% | 14.1% |
| 7 players, hunting both | 64.7% | 64.3% | 0.46 | 20.0% | 6.1% | 38.1% | 17.2% | 18.5% |
| 8 players, hunting both | 68.5% | 67.3% | 0.40 | 19.9% | 4.8% | 42.7% | 17.4% | 15.3% |

Things to know about it:

- **With 6 players, duels cost the Jedi a few points**, whatever the price. The bots duel there anyway.
- **An early challenge is almost proof of a Jedi.** A lone Sith who challenges somebody risks the whole game. The bots do not read anything into it. In the prototype, Jedi who did gained up to about 4 points.
- **A duel is pure luck against a bot**, which picks its moves at random.

When a bot asks for a duel is set in `DARE` in [`js/bots.js`](../js/bots.js), and the prices are in `DUEL` in [`js/engine.js`](../js/engine.js).

## Known weak spots

- **Very little human play-testing.** Almost every number here comes from bots.
- **At 6 players, Search is not pulling its weight.** Jedi bots that never search do about as well as ones that do.
- **At 7 and 8 players, the Light track rarely decides a game.** It still matters as a threat, because Sith who never sabotage lose to it.
- **Room powers favour the Jedi a little with 7 and 8 players**, and have only been played by bots.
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
