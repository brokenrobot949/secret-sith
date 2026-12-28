# Secret Sith

One of the Jedi on watch tonight is a Sith. Find out who before the Shadow covers the temple.

**[Play it in your browser](https://brokenrobot949.github.io/secret-sith/)**

Secret Sith is a hidden-traitor deduction game for 5 to 8 players. Play alone against bots, or pass one device around the table. It runs in any modern browser with nothing to install.

![Three chambers after the reveal: a Ward holds in the first, a Dark card stains the second, and the third glows, with the public record beside them and a partly eclipsed sun above](docs/screenshot.jpg)

## How it works

- Each vigil, the Warden sends everyone to guard the temple in small groups.
- Everyone secretly plays a card. **Light** keeps watch, **Search** looks at a chambermate's card, **Ward** holds back the Shadow, and **Beacon** lights a chamber alone.
- A Sith can also play **Dark** to sabotage, a **Veil** that fools a searcher, or an **Eclipse** that does double damage and gives the game away.
- Playing alone, you can choose to be a Jedi or a Sith, or leave it to chance.
- The temple adds one random omen to every chamber, so a Dark card might be a traitor or just bad luck.
- Each game picks its rooms at random from nine, and every room bends one rule. The Long Archive lets you keep your Search, and in the Sunken Crypt every Dark counts double. You can turn these **room powers** off for a plainer game.
- Then the Council argues. It gets **one conviction**, and that ends the game, right or wrong. With 7 or 8 players you can choose a longer game, where the Jedi have to convict both Sith.
- For more drama, turn on **duels**. Before each vote, one player can challenge another to three secret moves of Strike, Guard and Push. The loser has to show their role, and a Jedi who picks a fight and loses it hands the Shadow two steps.

When it is over, a **recap** shows how guilty everyone looked after each vigil, and what the Sith were really doing.

The [full rules](docs/RULES.md) include how to play at a table with pens and paper. The [design notes](docs/DESIGN.md) cover how the game was balanced and what still needs work.

## Who keeps the watch

Every game draws its players at random from 16 characters. Each has a face, a way of talking and a way of playing: Casimir Flint bets on a hunch, Isolde Marrow waits for proof, and Bodrick Hale would rather hold a shield than ask questions. You can meet them all on the start screen. To play against somebody in particular, type their name in a bot's seat when you pass one device around.

Their habits say nothing about which side they are on, because roles are dealt separately.

## Your player

Every finished game goes into your Holocron: games played, how often you win as a Jedi and as a Sith, how many times you have played each card, and more. Games also earn experience. You start as an Initiate and rise through Padawan, Knight, Master and Council Master to Grand Master, with 25 achievements to find on the way.

Your player name stays the same from game to game. Your Jedi's name can change every time.

Records are kept in your browser and are never sent anywhere. They do not follow you to another device, and clearing the site's data erases them.

## Sound

The game has short sound effects and no music. The speaker button at the top turns them off, and your browser remembers the choice. When you pass one device around, every role, card and search sounds the same, so listening tells you nothing.

## Play it

Go to **https://brokenrobot949.github.io/secret-sith/**, or download the project and open `index.html` to play offline.

The site is served by GitHub Pages from the `main` branch, so anything pushed there goes live.

## Work on it

The game is plain HTML, CSS and JavaScript with no dependencies. Node 22 or newer runs the tests and the simulator.

| File | What it does |
|---|---|
| `js/engine.js` | Rules and balance numbers |
| `js/bots.js` | How computer players think |
| `js/cast.js` | The 16 characters: who they are, how they play and what they say |
| `js/recap.js` | Works out the recap at the end of a game |
| `js/names.js` | Random name generator |
| `js/profile.js` | Records, experience, titles and achievements |
| `js/ui.js`, `css/style.css` | The browser table |
| `js/art.js` | Every picture, drawn as SVG in code |
| `js/fx.js` | Sparks and smoke |
| `js/sound.js` | Every sound effect, built from tones and noise in code |
| `icons/`, `manifest.webmanifest` | The picture phones use on the home screen. `icon.svg` is the original, and the PNG files are copies of it |
| `tools/simulate.js` | Plays thousands of bot games to check balance. Add `rooms` to see what each room power does, `both` for the hunt for both Sith, `duels` for duels, or `cast` to compare the characters |

When you change a script or the stylesheet, raise the `?v=` numbers in `index.html` so returning players do not get a mix of old and new files.

```
node --test
node tools/simulate.js 2000
node tools/simulate.js 8000 rooms
node tools/simulate.js 4000 both
node tools/simulate.js 4000 duels
node tools/simulate.js 2400 cast
```

## Legal

This is an unofficial, non-commercial fan game. It is not affiliated with or endorsed by Lucasfilm or Disney, who own the names Jedi, Sith, Padawan and Holocron. The rules, characters, art and text are original.
