// Finn's Story — 5 chapters. One line is revealed for every set you clear.
// who: tile key of the speaker in the Coral Reef world (a = fish, d = octopus, e = shell, f = jellyfish, c = pufferfish, g = whale, h = crab)
export const CHAPTERS = [
  {
    title: 'The Storm', cfg: { types: 4, per: 4, pockets: 3, pocketReturn: true, reveal: 99, bubbles: 0 },
    intro: ['a', 'Finn', 'Last night\'s storm tossed the whole reef around… and my little sister Pip is gone!'],
    lines: [
      ['a', 'Finn', 'Everything is jumbled. If I tidy up, maybe I\'ll find a clue.'],
      ['e', 'Shelly', 'Finn! I saw a tiny striped fish swim past my shell at dawn.'],
      ['a', 'Finn', 'That\'s Pip! Which way did she go?'],
      ['e', 'Shelly', 'Toward the Kelp Forest. Hurry before the tide turns!'],
    ],
    outro: 'Finn swims off toward the Kelp Forest, following his sister\'s trail.',
  },
  {
    title: 'The Kelp Forest', cfg: { types: 4, per: 4, pockets: 2, pocketReturn: true, reveal: 2, bubbles: 0 },
    intro: ['a', 'Finn', 'The kelp is so tangled I can barely see my own fins.'],
    lines: [
      ['d', 'Inky', 'Psst! I\'m Inky. Tidy these piles and I\'ll tell you a secret.'],
      ['a', 'Finn', 'Deal! Did you see a little fish with a bent fin?'],
      ['d', 'Inky', 'She was playing hide-and-seek with the jellyfish!'],
      ['d', 'Inky', 'They drifted up toward the Glow Caves.'],
    ],
    outro: 'Inky points the way with a curly tentacle. The Glow Caves are near.',
  },
  {
    title: 'The Glow Caves', cfg: { types: 5, per: 4, pockets: 2, pocketReturn: true, reveal: 2, bubbles: 0 },
    intro: ['f', 'Jelly', 'Welcome to the Glow Caves! Mind the stingers… just kidding.'],
    lines: [
      ['a', 'Finn', 'Jelly, have you seen my sister Pip?'],
      ['f', 'Jelly', 'Pip? She giggled at our light show and swam deeper.'],
      ['c', 'Puff', 'Deeper?! It\'s dark down there. I\'m puffing up just thinking about it.'],
      ['a', 'Finn', 'Then I\'ll go. Pip must be scared.'],
      ['f', 'Jelly', 'Take some of our glow with you, Finn.'],
    ],
    outro: 'Glowing softly, Finn dives into the deep blue.',
  },
  {
    title: 'The Deep', cfg: { types: 5, per: 4, pockets: 2, pocketReturn: true, reveal: 1, bubbles: 1 },
    intro: ['a', 'Finn', 'It\'s so cold and quiet down here… and something big is moving.'],
    lines: [
      ['g', 'Wally', 'Hmmmm. Who goes there, small one?'],
      ['a', 'Finn', 'I\'m Finn. I\'m looking for my little sister!'],
      ['g', 'Wally', 'A little one asked me the way to the Sunken Ship.'],
      ['g', 'Wally', 'Climb onto my back. I\'ll swim you there.'],
      ['a', 'Finn', 'Thank you, Wally!'],
    ],
    outro: 'Wally\'s great tail sweeps them through the dark toward an old wreck.',
  },
  {
    title: 'The Sunken Ship', cfg: { types: 6, per: 4, pockets: 2, pocketReturn: true, reveal: 1, bubbles: 1 },
    intro: ['h', 'Clawdia', 'Halt! This ship belongs to me, Clawdia the crab.'],
    lines: [
      ['a', 'Finn', 'Please, I\'m looking for my sister Pip.'],
      ['h', 'Clawdia', 'The little striped one? She\'s been sorting my treasure all day!'],
      ['a', 'Finn', 'That sounds like Pip. She loves tidying things.'],
      ['a', 'Pip', 'FINN! You found me! I was making a treasure map to get home!'],
      ['h', 'Clawdia', 'Your sister\'s a fine sorter. Visit any time.'],
      ['a', 'Finn', 'Let\'s go home, Pip. Mum\'s waiting.'],
    ],
    outro: 'Finn and Pip swim home together as the morning sun lights up the reef. The End… for now!',
  },
];
