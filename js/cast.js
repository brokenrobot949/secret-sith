/*
 * Secret Sith: the people who keep the watch.
 * Each game draws its table from here. A character is a face (in art.js, under the same id),
 * a temperament that steers a bot, and a voice for the tribunal.
 * All original. Please keep it that way: no names, characters or lines from the films, shows, books or games.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else (root.SecretSith = root.SecretSith || {}).cast = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Temperament. None of it depends on being a Sith, so it never gives a role away.
  //   trust   how far the evidence moves them, from about 0.55 to 0.9
  //   nerve   how much surer than most they want to be before they convict. Below zero is hasty
  //   gut     how strong their hunches about people are. 1 is typical
  //   sway    how much an accusation from somebody else moves them. 1 is typical
  //   bold    how readily they sabotage when they are the Sith. 1 is typical
  //   dare    how readily they ask for a duel. 0 is typical
  //   likes   cards they play a little more or less often than they should
  // The averages should stay near 0.725, 0, 1, 1, 1 and 0, so that a random table is an ordinary one.
  //
  // Voice. {name} and {first} are the person they mean, {room} is a chamber, {count} is a number of vigils.
  //   wait     nobody to name yet          lean     a mild suspicion
  //   stained  near the Dark {count} times proof    more Dark in {room} than the omens allow
  //   eclipse  was there for an Eclipse    lie      reported sabotage where there was none
  //   found    I searched them myself      denied   they say my card was sabotage, and I say it was not
  const PEOPLE = [
    {
      id: 'ilen', name: 'Ilen Dray', about: 'New to the watch. Takes notes, and worries about being wrong.',
      trust: 0.8, nerve: 0.05, gut: 0.7, sway: 1.5, bold: 0.9, dare: -0.05, likes: { light: 0.03 },
      voice: {
        wait: ['I do not want to guess. Not with one chance.', 'I wrote it all down, and it still does not add up.', 'Can we have one more vigil? Please?'],
        lean: ['I might be wrong, but I keep looking at {name}.', 'Could somebody search {name}? I would feel better.', 'If I had to say a name, it would be {name}. Sorry, {first}.'],
        stained: ['My notes say {count} bad vigils for {name}. I checked twice.', '{name} keeps turning up where the Dark does. It is all in the record.'],
        proof: ['The omens cannot explain the {room}. {name} was in there.', 'I counted the Dark in the {room} twice. Somebody played it, and {name} was there.'],
        eclipse: ['Somebody played that Eclipse, and {name} was in the {room}. I felt sick.'],
        lie: ['{name} reported sabotage in the {room}, and nothing Dark turned up. I looked again to be sure.'],
        found: ['I searched {name}, and it was sabotage. I wish it had not been.'],
        denied: ['That is not true, {name}. My card was clean!'],
      },
    },
    {
      id: 'tamsin', name: 'Tamsin Orr', about: 'Loud laugh, louder opinions. Quick to accuse.',
      trust: 0.62, nerve: -0.08, gut: 1.5, sway: 1.1, bold: 1.25, dare: 0.1, likes: { search: 0.03, ward: -0.02 },
      voice: {
        wait: ['Fine, I have nothing. Enjoy it while it lasts.', 'Somebody give me a reason to shout.', 'I hate a quiet tribunal. Who wants to confess?'],
        lean: ['{name}. No reason. Look at that face, though.', 'I am saying {name}, and I am saying it loudly.', 'Somebody has to go first, so: {name}.'],
        stained: ['{count} times, {first}! How unlucky can one person be?', 'Wherever {name} goes, the lights go out. Am I the only one watching?'],
        proof: ['Do the sum! That much Dark in the {room} was no omen. It was {name}.', 'Somebody cheated us in the {room}, and {name} was standing right there.'],
        eclipse: ['An Eclipse! In the {room}! With {name} in it! What more do you people want?'],
        lie: ['Ha! {name} cried sabotage in the {room}, and there was none. Caught you!'],
        found: ['I turned over {name}\'s card with my own hand. Sabotage. We are done here.'],
        denied: ['{name}, you absolute liar. My card was clean!'],
      },
    },
    {
      id: 'bodrick', name: 'Bodrick Hale', about: 'A wall with a beard. Says little and guards everything.',
      trust: 0.72, nerve: 0.04, gut: 0.9, sway: 0.6, bold: 0.8, dare: 0, likes: { ward: 0.05, beacon: -0.03 },
      voice: {
        wait: ['No.', 'Not yet.', 'We hold. We watch.'],
        lean: ['{name}. Maybe.', 'I have an eye on {name}.', 'Put {name} beside me next time.'],
        stained: ['{name}. {count} bad nights. I can count.', 'Dark follows {name}. I follow {name}.'],
        proof: ['Too much Dark in the {room}. {name} was there.', 'That was no omen in the {room}. That was {name}.'],
        eclipse: ['Eclipse in the {room}. {name} was in the {room}. Simple.'],
        lie: ['{name} said sabotage. There was none. That is a lie.'],
        found: ['Searched {name}. Sabotage.'],
        denied: ['Wrong, {first}. My card was clean.'],
      },
    },
    {
      id: 'vesh', name: 'Vesh Tarnow', about: 'Nobody has seen the rest of that face. Trusts nobody back.',
      trust: 0.76, nerve: -0.02, gut: 1.4, sway: 0.7, bold: 1.1, dare: 0.02, likes: { search: 0.05, light: -0.02 },
      voice: {
        wait: ['You are all hiding something. I cannot say who hides the most.', 'Keep talking. Somebody will slip.', 'I trust nobody here. That is not the same as knowing.'],
        lean: ['{name} smiles too easily.', 'Ask {name} what went face down tonight. Then watch the hands.', 'I would not turn my back on {name}.'],
        stained: ['{count} times the Dark has stood beside {name}. I do not believe in luck.', 'Follow the stains. They lead to {name}.'],
        proof: ['A person darkened the {room}. {name} had the chance.', 'The {room} gave more Dark than the omens hold. {name} knows why.'],
        eclipse: ['The temple never deals an Eclipse. {name} was in the {room} when it fell.'],
        lie: ['{name} saw sabotage in the {room} that was never there. Liars should keep better count.'],
        found: ['I have seen {name}\'s card. It was sabotage, and I was not surprised.'],
        denied: ['Of course {name} points at me. My card was clean.'],
      },
    },
    {
      id: 'ophira', name: 'Ophira Lune', about: 'Moth-kin, awake all night anyway. Drawn to a good Beacon.',
      trust: 0.68, nerve: 0.02, gut: 1.1, sway: 1.2, bold: 0.95, dare: -0.05, likes: { beacon: 0.05, search: -0.02 },
      voice: {
        wait: ['The night has not told me yet.', 'So many lamps, and none of them pointing.', 'Hush. I am still listening.'],
        lean: ['The air goes cold around {name}. Only a little.', 'I flutter past {name} and I do not want to land.', 'Something about {name} is the wrong color.'],
        stained: ['{count} nights the dark has settled on {name}. It must like the taste.', 'The lamps gutter when {name} walks in. Have you noticed?'],
        proof: ['The {room} was darker than any omen. {name} was in it.', 'Someone breathed on the flame in the {room}. I think it was {name}.'],
        eclipse: ['The sun went out over the {room}, and {name} did not flinch.'],
        lie: ['{name} saw a shadow in the {room} that never was. Moths know shadows. There was none.'],
        found: ['I lifted {name}\'s card, and it was cold all the way through. Sabotage.'],
        denied: ['No, {first}. My card was clean as moonlight.'],
      },
    },
    {
      id: 'jorun', name: 'Jorun Pell', about: 'Tunes the temple bells and hears everything. In no hurry.',
      trust: 0.74, nerve: 0.05, gut: 0.8, sway: 0.9, bold: 0.9, dare: -0.03, likes: { light: 0.02, ward: 0.02 },
      voice: {
        wait: ['A bell rung too early only wakes the wrong people.', 'Nothing sounds off tonight. That bothers me.', 'Patience. A false note always comes round again.'],
        lean: ['{name} is a shade flat this evening.', 'I hear a wobble when {name} speaks.', 'Let us hear a little more from {name}.'],
        stained: ['Same sour note, {count} times over. Every time, {name} is in the choir.', 'I keep hearing the Dark and I keep seeing {name}.'],
        proof: ['I counted more Dark notes in the {room} than the omens can play. {name} was in there.', 'The {room} rang false. Somebody struck it, and I think {name} did.'],
        eclipse: ['An Eclipse makes no sound at all. I heard it in the {room}, with {name}.'],
        lie: ['{name} called sabotage in the {room}. I heard no such thing, and neither did you.'],
        found: ['I searched {name}. The card was sabotage, plain as a cracked bell.'],
        denied: ['You are out of tune, {first}. My card was clean.'],
      },
    },
    {
      id: 'nim', name: 'Nim Castellane', about: 'Broken once, mended with gold. Goes by the numbers.',
      trust: 0.9, nerve: 0.06, gut: 0.4, sway: 0.4, bold: 1, dare: -0.08, likes: { search: 0.02 },
      voice: {
        wait: ['Insufficient evidence. I will wait.', 'I have run it four ways and got four names.', 'A guess is a crack. I have had enough of those.'],
        lean: ['{name} is the likeliest. The margin is thin.', 'By a small amount, {name}.', 'My count tilts towards {name}. It may tilt back.'],
        stained: ['{name}: {count} stained vigils. I have logged each one.', 'The pattern has a center, and {name} is standing on it.'],
        proof: ['Omens do not account for the {room}. {name} might.', 'Subtract the omens from the {room}. What is left is a person. Perhaps {name}.'],
        eclipse: ['The omen deck holds no Eclipse. The {room} held {name}.'],
        lie: ['{name} reported sabotage in the {room}. The {room} had none. The report is false.'],
        found: ['I examined {name}\'s card. Result: sabotage.'],
        denied: ['Incorrect, {name}. My card was clean.'],
      },
    },
    {
      id: 'sabeth', name: 'Sabeth Quill', about: 'One eye, misses nothing. Would rather settle it with a duel.',
      trust: 0.78, nerve: -0.05, gut: 0.9, sway: 0.6, bold: 1.15, dare: 0.12, likes: { search: 0.03, light: -0.02 },
      voice: {
        wait: ['Not enough. When I strike, I strike once.', 'Plenty of stories, and no liar. Not yet.', 'Hold your blades. Somebody will overreach.'],
        lean: ['{name}. Stand where I can see you.', 'I have {name} on my blind side. I do not like it.', 'My eye keeps going back to {name}.'],
        stained: ['{count} vigils, {count} stains, one {name}.', '{name} walks away clean from every mess. I notice that sort of thing.'],
        proof: ['Somebody drew steel in the {room}. I say {name}.', 'The {room} was no accident. {name} was within reach.'],
        eclipse: ['That Eclipse was a blade in the back, and {name} was in the {room} to hold it.'],
        lie: ['{name} swore to sabotage in the {room}. I have one eye, and even I could see there was none.'],
        found: ['I looked {name}\'s card dead in the face. Sabotage.'],
        denied: ['Say that again, {name}, and say it slower. My card was clean.'],
      },
    },
    {
      id: 'wick', name: 'Wick Amberley', about: 'Lights the lamps, thinks the best of everyone.',
      trust: 0.6, nerve: 0.07, gut: 1.1, sway: 1.6, bold: 0.85, dare: 0.02, likes: { beacon: 0.05, light: 0.02, search: -0.03 },
      voice: {
        wait: ['Maybe it was all just bad luck? It could be!', 'I like everybody here. This is awful.', 'Let me light a few more lamps before we do anything mean.'],
        lean: ['I like {first}, I really do, but...', 'What if it is {name}? I hope it is not {name}.', 'Everyone keeps looking at {name}, so now I am too.'],
        stained: ['{first}, that is {count} times now! Please say it is a coincidence.', 'My lamps keep going out near {name}.'],
        proof: ['Lamps do not do that by themselves. Somebody in the {room} did it. Was it you, {first}?', 'I lit the {room} myself, and somebody put it out. {name} was in there.'],
        eclipse: ['Every lamp in the {room} died at once. {first}, you were right there!'],
        lie: ['But there was no sabotage in the {room}, {first}. Why would you say that?'],
        found: ['I peeked at {name}\'s card. It was sabotage. I did not want it to be.'],
        denied: ['I would never! My card was clean, {first}, honest!'],
      },
    },
    {
      id: 'oda', name: 'Oda Brindle', about: 'Keeps the temple garden. Kind, patient, very hard to fool twice.',
      trust: 0.82, nerve: 0.03, gut: 0.7, sway: 0.8, bold: 0.85, dare: -0.08, likes: { ward: 0.03, light: 0.03, search: -0.02 },
      voice: {
        wait: ['You do not pull up a plant to see if it is a weed, dear.', 'Give it time. Weeds always show themselves.', 'Sit down, all of you. Nobody is being thrown out tonight on a hunch.'],
        lean: ['{first}, dear, come and sit by me next vigil.', 'I have raised enough children to know that look, {first}.', 'I would like a quiet word with {name}.'],
        stained: ['{count} times now, {first}. I did notice, dear.', 'Something wilts whenever {name} has been by.'],
        proof: ['Somebody put salt in the {room}. {first} had the bucket, I think.', 'An omen is weather. What happened in the {room} was a person, and I fear it was {name}.'],
        eclipse: ['That was a cruel thing to do in the {room}. Look at me, {first}. Was it you?'],
        lie: ['There was no sabotage in the {room}, {first}. I will not be fibbed to.'],
        found: ['I looked at {name}\'s card. Sabotage, I am sorry to say.'],
        denied: ['Mind your manners, {first}. My card was clean.'],
      },
    },
    {
      id: 'casimir', name: 'Casimir Flint', about: 'A gambler in a very good coat. Bluffs for fun.',
      trust: 0.58, nerve: -0.07, gut: 1.4, sway: 1, bold: 1.3, dare: 0.12, likes: { beacon: 0.04, ward: -0.03 },
      voice: {
        wait: ['I would not put a copper on any of you tonight.', 'No tells, no bets. Next hand.', 'The odds are dreadful. I adore them, but no.'],
        lean: ['Three to one on {name}. Any takers?', '{name} just blinked. Did you all see that?', 'If this were cards, I would be calling {name}.'],
        stained: ['{count} losing hands in a row beside {name}. The deck is not that unkind.', 'I know a marked card when I see one. Hello, {first}.'],
        proof: ['Somebody slipped an extra card into the {room}. {name} has the sleeves for it.', 'The house deals fair. The {room} was not fair. {name}, turn out your pockets.'],
        eclipse: ['An Eclipse, in the {room}, in front of everyone! Bold play, {first}.'],
        lie: ['{name} just bluffed sabotage on a clean {room}. Terrible bluff.'],
        found: ['I called {name}\'s hand, and it was sabotage. Pay up.'],
        denied: ['A bluff, {first}, and a poor one. My card was clean.'],
      },
    },
    {
      id: 'isolde', name: 'Isolde Marrow', about: 'Tends the crypt. Finds the living harder to read.',
      trust: 0.8, nerve: 0.02, gut: 0.6, sway: 0.5, bold: 1.05, dare: -0.02, likes: { ward: 0.02, beacon: -0.03 },
      voice: {
        wait: ['The dead are never in a hurry. Nor am I.', 'I have buried people on better evidence than this. I regret it.', 'Nobody looks guilty. Everybody looks tired.'],
        lean: ['I have measured {name}. Only out of habit.', '{name} has gone rather pale. I would know.', 'If somebody must go, {name} would be missed least.'],
        stained: ['{count} dark vigils for {name}. In my trade we call that a trend.', 'Flowers die, lamps die, and {name} is always nearby.'],
        proof: ['The {room} did not die of natural causes. Ask {name}.', 'I have examined the {room}. It was done by a person. I suggest {name}.'],
        eclipse: ['Cause of death: Eclipse. Place: the {room}. Last seen nearby: {name}.'],
        lie: ['{name} reported a body in the {room}. There was no body.'],
        found: ['I lifted the sheet on {name}\'s card. Sabotage.'],
        denied: ['You have the wrong grave, {first}. My card was clean.'],
      },
    },
    {
      id: 'tolliver', name: 'Tolliver Reed', about: 'Toad-kin. Thinks slowly, and is annoyingly often right.',
      trust: 0.86, nerve: 0.07, gut: 0.6, sway: 0.7, bold: 0.8, dare: -0.1, likes: { light: 0.04, search: -0.02 },
      voice: {
        wait: ['Hmm. No. Hmm.', 'I am thinking. It is a deep pond, and I am still sinking.', 'Ask me again when the moon has moved.'],
        lean: ['Slowly, slowly, I come round to {name}.', 'There is a ripple, and {name} is in the middle of it.', 'I have been watching {name}. I have not blinked in an hour.'],
        stained: ['{count} ripples, and {name} beside the water each time.', 'Hmm. Dark again near {name}. That is a habit, not an accident.'],
        proof: ['A stone does not throw itself into the {room}. Hmm. {name}?', 'The {room} was muddied from inside. {name} has wet feet.'],
        eclipse: ['I sat very still when the {room} went dark. {name} did not sit still.'],
        lie: ['Hmm. {name} said sabotage. The {room} was clear to the bottom.'],
        found: ['I turned over {name}\'s card, slowly. It was sabotage.'],
        denied: ['No, {first}. Think it over again. My card was clean.'],
      },
    },
    {
      id: 'sorrel', name: 'Sorrel Vane', about: 'Fox-kin messenger. Jokes at everything, suspects everyone.',
      trust: 0.64, nerve: -0.06, gut: 1.4, sway: 1.3, bold: 1.2, dare: 0.05, likes: { search: 0.04, light: -0.03 },
      voice: {
        wait: ['For once it is not me, and I still cannot prove who it is.', 'I smell a rat. I also smell supper. Hard to tell them apart.', 'Nobody? Really? I ran all this way.'],
        lean: ['My nose says {name}. My nose has been wrong before.', 'I would chase {name} for a bit, just to see who runs.', '{name} is being very quiet, for {name}.'],
        stained: ['{count} times! {first}, even I get caught less than that.', 'The trail goes round and round and always ends at {name}.'],
        proof: ['Something got into the {room}, and it was not a draft. It was {name}.', 'Paw prints all over the {room}. They look like {name}\'s.'],
        eclipse: ['Who turns out the sun in the {room}? {name} does, that is who.'],
        lie: ['{name} yelled fox in the {room}. There was no fox. I checked with the fox.'],
        found: ['I sniffed out {name}\'s card. Sabotage. Whew.'],
        denied: ['Oh, very sly, {first}. My card was clean, and you know it.'],
      },
    },
    {
      id: 'zahra', name: 'Zahra Colm', about: 'Charts the stars and counts the odds. Wants to see your working.',
      trust: 0.9, nerve: -0.01, gut: 0.5, sway: 0.6, bold: 1.1, dare: -0.06, likes: { search: 0.03, beacon: 0.02 },
      voice: {
        wait: ['One omen in three is Dark. That is all tonight has shown us.', 'I need another observation before I name a star.', 'The error bars are wider than this table.'],
        lean: ['{name} sits slightly above the average. Slightly.', 'If you want a first estimate, it is {name}.', 'I would like more readings on {name}.'],
        stained: ['{count} dark readings for {name}. Chance alone would be generous.', 'Plot the Dark on a chart, and {name} is near the middle.'],
        proof: ['The omens have an upper limit, and the {room} passed it. {name} was present.', 'No arrangement of omens gives you the {room}. {name} might.'],
        eclipse: ['Eclipses can be predicted. That one in the {room} was played, and {name} was there.'],
        lie: ['{name} reported sabotage in the {room}. The observed value was zero.'],
        found: ['Direct observation: {name} played sabotage.'],
        denied: ['Your reading is false, {name}. My card was clean.'],
      },
    },
    {
      id: 'hollis', name: 'Hollis Tawny', about: 'Owl-kin archivist. Corrects the record, and also your grammar.',
      trust: 0.84, nerve: 0, gut: 0.7, sway: 0.9, bold: 1, dare: -0.04, likes: { search: 0.02, ward: 0.02 },
      voice: {
        wait: ['The record is incomplete. I refuse to cite it.', 'Whom do I suspect? Nobody. And it is "whom".', 'I have cross-checked every entry. It is maddeningly inconclusive.'],
        lean: ['A footnote on {name}: worth watching.', 'I have opened a file on {name}. A thin one.', '{name} merits a second reading.'],
        stained: ['See the entries for {name}. {count} of them concern the Dark.', '{name} has become a recurring theme.'],
        proof: ['Per the record, the {room} exceeded its omens. {name} is listed among those present.', 'The omens are not the author of what happened in the {room}. I propose {name}.'],
        eclipse: ['Filed under Eclipse: the {room}. See also: {name}.'],
        lie: ['Correction. {name} reported sabotage in the {room}, and there was none.'],
        found: ['For the record, I searched {name}, and it was sabotage.'],
        denied: ['Strike that from the record, {name}. My card was clean.'],
      },
    },
  ];
  const byId = (id) => PEOPLE.find((p) => p.id === id);

  const plain = (name) => (name || '').trim().replace(/\s+/g, ' ').toLowerCase();
  // Picks a table of n different people. `names` can ask for somebody by name: that seat gets them, and nobody else does.
  function draw(n, rng, names) {
    const asked = Array.from({ length: n }, (_, i) => PEOPLE.find((p) => names && plain(p.name) === plain(names[i])));
    const rest = PEOPLE.filter((p) => !asked.includes(p));
    return asked.map((p, i) => (p && asked.indexOf(p) === i ? p : rest.splice(Math.floor(rng() * rest.length), 1)[0]));
  }

  const COUNTS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  const capital = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  // Fills in a line of the script. `about` is { name, room, count }.
  function say(line, about) {
    const fill = { name: about.name, first: about.name && about.name.split(' ')[0], room: about.room, count: COUNTS[about.count] || 'many' };
    // A number that opens a sentence needs a capital.
    return capital(line.replace(/([.?!] )?\{(\w+)\}/g, (_, stop, key) => (stop ? stop + capital(fill[key]) : fill[key])));
  }

  return { PEOPLE, byId, draw, say };
});
