/**
 * Builds src/shared/cases.ts from the hand-written case seeds below.
 *
 *   npx jiti tools/generate-cases.ts
 *
 * For each seed it rolls suspect traits and a true seating (seeded, so the
 * output is stable), lists every true clue, then searches for a set of
 * starting clues that (1) proves exactly one thief, (2) needs every one of
 * those clues, and (3) gives nothing away on its own. Hint clues are picked so
 * each one makes the answer easier to see. `cases.test.ts` re-checks all of it.
 */
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  COLORS,
  regionSpots,
  WEARABLES,
  type CaseFile,
  type Clue,
  type Color,
  type Mode,
  type Region,
  type Scene,
  type Suspect,
  type Trait,
  type Who,
} from '../src/shared/case';
import { clueText } from '../src/shared/clueText';
import {
  hasTrait,
  holds,
  solve,
  type SolveContext,
} from '../src/shared/solver';

type Seed = {
  id: string;
  title: string;
  story: string;
  item: string;
  itemEmoji: string;
  scene: Scene;
  crimeSpot: number;
  /** Starting clues: 3 is a weekday, 4 is a harder weekend case. */
  start: 3 | 4;
  people: [name: string, blurb: string][];
};

const LETTERS = ['A', 'B', 'C', 'D', 'E'];
const seat = (theme: Scene['theme'], noun: string): Scene => ({
  theme,
  spotNoun: noun,
  spotLabels: LETTERS,
  spotPrep:
    noun === 'towel' || noun === 'lounger' || noun === 'stool'
      ? 'on'
      : noun === 'place' || noun === 'desk'
        ? 'at'
        : 'in',
});

const SEEDS: Seed[] = [
  {
    id: 'premiere-statuette',
    title: 'The Premiere Prize',
    story:
      "At the premiere of a tiny indie film, the director's golden statuette sat on seat C while everyone watched the credits roll. When the lights came up, it was gone. Five guests had the five seats in Row F.",
    item: 'the golden statuette',
    itemEmoji: '🏆',
    scene: seat('theater', 'seat'),
    crimeSpot: 2,
    start: 3,
    people: [
      ['Ava', 'Film critic. Has opinions about the score.'],
      ['Bruno', 'Ate all his popcorn during the trailers.'],
      ['Cleo', "The lead actor's cousin. Says so a lot."],
      ['Dev', 'Fell asleep twice. Claims he was "resting his eyes".'],
      ['Esme', 'Wrote the film. Cried at her own jokes.'],
    ],
  },
  {
    id: 'night-bus-ticket',
    title: 'The Night Bus Jackpot',
    story:
      'On the last bus home, a winning lottery ticket was tucked into the seat pocket of seat D on the back bench. By the final stop it had vanished. Five passengers had squeezed onto that back row.',
    item: 'the winning lottery ticket',
    itemEmoji: '🎟️',
    scene: seat('bus', 'seat'),
    crimeSpot: 3,
    start: 3,
    people: [
      ['Felix', 'Night-shift baker. Smells like cinnamon.'],
      ['Gia', 'Was on a very loud phone call.'],
      ['Hugo', 'Carrying a suspiciously large backpack.'],
      ['Imani', 'Fell asleep on a stranger. Twice.'],
      ['Jonah', "Missed his stop. Won't say why."],
    ],
  },
  {
    id: 'beach-watch',
    title: 'Low Tide, High Stakes',
    story:
      "A gold watch was left on towel A while its owner went for a swim. Five sunbathers lay in a neat row of towels, and when the owner came back, the watch didn't.",
    item: 'the gold watch',
    itemEmoji: '⌚',
    scene: seat('beach', 'towel'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Kai', 'Building a sandcastle with an actual moat.'],
      ['Lena', 'Reading the same page for an hour.'],
      ['Milo', 'Sunburnt in the shape of a book.'],
      ['Nadia', 'Brought three coolers. Shared none.'],
      ['Omar', 'Insists the water is "not that cold".'],
    ],
  },
  {
    id: 'wedding-rings',
    title: 'Something Borrowed',
    story:
      'At the reception, the wedding rings sat in a little box at place E of the head table during the first dance. When the song ended, the box was empty. Five guests had been seated at that end of the table.',
    item: 'the wedding rings',
    itemEmoji: '💍',
    scene: seat('wedding', 'place'),
    crimeSpot: 4,
    start: 4,
    people: [
      ['Priya', 'Maid of honor. Wrote a 12-minute speech.'],
      ['Quinn', 'Best man. Lost the rings once already today.'],
      ['Rosa', "The groom's aunt. Knows everyone's business."],
      ['Sami', 'Plus-one. Nobody knows whose.'],
      ['Tess', 'The photographer. Saw everything, apparently.'],
    ],
  },
  {
    id: 'gate-passport',
    title: 'Final Boarding Call',
    story:
      'At gate 23, a passport was left on seat B while its owner grabbed a coffee. Boarding was called, five travelers in that row stood up, and the passport was nowhere to be seen.',
    item: 'the passport',
    itemEmoji: '📘',
    scene: seat('gate', 'seat'),
    crimeSpot: 1,
    start: 3,
    people: [
      ['Uma', 'Has been in the airport for 19 hours.'],
      ['Victor', 'Wearing a neck pillow like a scarf.'],
      ['Wren', 'Speed-walked to the gate. Is still panting.'],
      ['Xavi', 'Duty-free bag the size of a suitcase.'],
      ['Yara', 'Narrating her trip to her followers.'],
    ],
  },
  {
    id: 'campfire-marshmallows',
    title: "The S'mores Situation",
    story:
      'The last bag of marshmallows was left on camp chair C around the fire. Somebody yelled "bear!" (it was a raccoon), everyone jumped up, and when they sat back down the bag was gone.',
    item: 'the last bag of marshmallows',
    itemEmoji: '🍡',
    scene: seat('campfire', 'chair'),
    crimeSpot: 2,
    start: 4,
    people: [
      ['Zoe', 'Brought a guitar. Knows one song.'],
      ['Arlo', 'Swears he saw the bear first.'],
      ['Bea', 'Built the fire. Will tell you about it.'],
      ['Cyrus', 'Forgot his tent. And his sleeping bag.'],
      ['Dina', 'Has eaten eleven s’mores tonight.'],
    ],
  },
  {
    id: 'pool-trophy',
    title: 'Belly Flop Bandit',
    story:
      'The Belly Flop Champion trophy was sitting on lounger E by the pool. During the victory lap of the cannonball contest, it disappeared. Five swimmers had the five loungers in that row.',
    item: 'the belly flop trophy',
    itemEmoji: '🏆',
    scene: seat('pool', 'lounger'),
    crimeSpot: 4,
    start: 3,
    people: [
      ['Eli', 'Last year’s belly flop champion.'],
      ['Fern', 'Has not gotten her hair wet. Will not.'],
      ['Gus', 'Inflatable flamingo enthusiast.'],
      ['Hana', 'Lifeguard on her day off. Still whistling.'],
      ['Ivo', 'Did a cannonball. Got a 2 out of 10.'],
    ],
  },
  {
    id: 'theater-chocolates',
    title: 'The Matinee Munchies',
    story:
      'A box of fancy chocolates sat on seat D during a sleepy Sunday matinee. Halfway through the second act, the box was gone and only an empty wrapper remained. Five moviegoers had that row to themselves.',
    item: 'the box of chocolates',
    itemEmoji: '🍫',
    scene: seat('theater', 'seat'),
    crimeSpot: 3,
    start: 4,
    people: [
      ['Jade', 'Shushes people. Professionally.'],
      ['Kofi', 'Has seen this movie nine times.'],
      ['Luz', 'Brought her own pillow.'],
      ['Moe', 'Rustles every wrapper he can find.'],
      ['Nell', 'Here for the air conditioning.'],
    ],
  },
  {
    id: 'bus-cake',
    title: 'The Birthday Bus',
    story:
      'A birthday cake in a white box was riding on seat A of the back row of the 42 bus. Somewhere between the library and the park, the box went missing. Five passengers shared the back row.',
    item: 'the birthday cake',
    itemEmoji: '🎂',
    scene: seat('bus', 'seat'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Orla', 'Knitting a sweater for her cat.'],
      ['Pax', 'Practicing his karaoke song under his breath.'],
      ['Rhea', 'Late for a job interview. Again.'],
      ['Silas', 'Holding a balloon. Unexplained.'],
      ['Tova', 'Has a map of every bus route memorized.'],
    ],
  },
  {
    id: 'beach-map',
    title: 'X Marks the Towel',
    story:
      "A tourist's hand-drawn treasure map was weighed down with a shell on towel D. A gust of wind, a shriek, a splash, and the map was gone. Five beachgoers had the five towels in that row.",
    item: 'the treasure map',
    itemEmoji: '🗺️',
    scene: seat('beach', 'towel'),
    crimeSpot: 3,
    start: 4,
    people: [
      ['Ugo', 'Metal detector. Found three bottle caps.'],
      ['Vera', 'Buried her brother up to the neck.'],
      ['Wade', 'Has been "just dipping a toe" for an hour.'],
      ['Xena', 'Running a lemonade stand without a permit.'],
      ['Yusuf', 'Asleep under a newspaper.'],
    ],
  },
  {
    id: 'diner-tip-jar',
    title: 'The Tip Jar Job',
    story:
      'At the Starlight Diner, the tip jar sat on the counter in front of stool C. Somebody knocked over a milkshake, everyone grabbed napkins, and when the mess was cleaned up the jar was gone. Five regulars were on the five stools.',
    item: 'the tip jar',
    itemEmoji: '🫙',
    scene: seat('diner', 'stool'),
    crimeSpot: 2,
    start: 3,
    people: [
      ['Abe', 'Orders the same pie every night.'],
      ['Bree', 'Doing a crossword in pen. Showing off.'],
      ['Cal', 'Truck driver. Has been awake for 30 hours.'],
      ['Dora', 'Owns the diner across the street. Spying?'],
      ['Ezra', 'Asked for ketchup on his pancakes.'],
    ],
  },
  {
    id: 'library-first-edition',
    title: 'Overdue and Undercover',
    story:
      'A rare first edition was left open on desk A of the quiet study row while the librarian answered the phone. When she came back, the book had been checked out by nobody. Five readers had the five desks.',
    item: 'the first edition',
    itemEmoji: '📖',
    scene: seat('library', 'desk'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Flo', 'Highlighting every single line.'],
      ['Gabe', 'Asleep on a pile of law books.'],
      ['Hattie', 'Reading a cookbook. Hungry.'],
      ['Ike', 'Whispering at full volume.'],
      ['Jun', 'Building a fort out of encyclopedias.'],
    ],
  },
  {
    id: 'subway-violin',
    title: 'Off the Rails',
    story:
      'A busker set her violin case on seat E of the subway car to count her coins. Three stops later the case was gone. Five riders had the five seats on that bench.',
    item: 'the violin case',
    itemEmoji: '🎻',
    scene: seat('subway', 'seat'),
    crimeSpot: 4,
    start: 4,
    people: [
      ['Kit', 'Holding a houseplant like a baby.'],
      ['Lars', 'Eating soup. On the subway.'],
      ['Mina', 'Practicing a wedding speech out loud.'],
      ['Ned', 'Wearing sunglasses underground.'],
      ['Opal', 'Knitting at an alarming speed.'],
    ],
  },
  {
    id: 'theater-tiara',
    title: 'Opening Night Jitters',
    story:
      "The lead actress's tiara was resting on seat B in the front row during the dress rehearsal. At intermission it had vanished. Five crew members were sitting in that row.",
    item: 'the tiara',
    itemEmoji: '👑',
    scene: seat('theater', 'seat'),
    crimeSpot: 1,
    start: 3,
    people: [
      ['Piper', 'Stage manager. Has 4 walkie-talkies.'],
      ['Reggie', 'Lighting guy. Afraid of the dark.'],
      ['Saoirse', 'The understudy. Very, very ready.'],
      ['Theo', 'Wrote the music. Hums it constantly.'],
      ['Uri', 'In charge of props. Lost a sword today.'],
    ],
  },
  {
    id: 'bus-trophy-fish',
    title: 'Something Fishy',
    story:
      "A fisherman's prize-winning trophy fish (stuffed, thankfully) was propped on seat C of the bus's back row. It did not make it to the last stop. Five passengers shared the back row.",
    item: 'the trophy fish',
    itemEmoji: '🐟',
    scene: seat('bus', 'seat'),
    crimeSpot: 2,
    start: 4,
    people: [
      ['Vince', 'Has opinions about every bus route.'],
      ['Willa', 'Carrying a cake for a party she wasn’t invited to.'],
      ['Xander', 'Eating a tuna sandwich. Suspicious.'],
      ['Yvette', 'Wearing waders for no clear reason.'],
      ['Zed', 'Tried to pay with a coupon.'],
    ],
  },
  {
    id: 'beach-sandcastle-flag',
    title: 'Castle Under Siege',
    story:
      'The sandcastle contest winner left the golden shovel on towel B to grab an ice cream. When she returned, the shovel had been dug out of existence. Five beachgoers had the five towels.',
    item: 'the golden shovel',
    itemEmoji: '🏖️',
    scene: seat('beach', 'towel'),
    crimeSpot: 1,
    start: 3,
    people: [
      ['Ada', 'Came second in the sandcastle contest.'],
      ['Boyd', 'Has been reapplying sunscreen hourly.'],
      ['Coco', 'Collecting shells "for science".'],
      ['Duke', 'Brought a metal detector and a grudge.'],
      ['Elsa', 'Asleep. Or pretending.'],
    ],
  },
  {
    id: 'wedding-cake-topper',
    title: 'Topped Off',
    story:
      'The custom cake topper (two tiny ducks in a tux and a veil) sat at place C of the head table before the cake came out. When the cake arrived, the ducks did not. Five guests sat at that end of the table.',
    item: 'the duck cake topper',
    itemEmoji: '🦆',
    scene: seat('wedding', 'place'),
    crimeSpot: 2,
    start: 4,
    people: [
      ['Fay', "The bride's sister. Collects ducks."],
      ['Glen', 'DJ on his break. Requested his own songs.'],
      ['Hope', 'Flower girl, age 34. Long story.'],
      ['Ivan', 'Caterer. Counting the forks.'],
      ['Jill', 'The ex. Invited "to be mature".'],
    ],
  },
  {
    id: 'gate-snow-globe',
    title: 'Layover Larceny',
    story:
      'A souvenir snow globe sat on seat D at gate 9 during a three-hour delay. Boarding was called, and the globe was gone. Five travelers had been sitting in that row.',
    item: 'the snow globe',
    itemEmoji: '🔮',
    scene: seat('gate', 'seat'),
    crimeSpot: 3,
    start: 3,
    people: [
      ['Kip', 'Collects snow globes. Owns 212.'],
      ['Lou', 'Doing yoga on the airport carpet.'],
      ['Maya', 'Pilot, off duty, very tired.'],
      ['Nico', 'Brought his own pillow and blanket.'],
      ['Ona', 'Has been on hold with the airline for an hour.'],
    ],
  },
  {
    id: 'campfire-guitar-pick',
    title: 'Campfire Chorus',
    story:
      "The camp counselor's lucky guitar pick was resting on camp chair A. After a very long sing-along, the pick was nowhere to be found and nobody would admit they hated the song. Five campers sat in the five chairs.",
    item: 'the lucky guitar pick',
    itemEmoji: '🎸',
    scene: seat('campfire', 'chair'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Pia', 'Wants to sing something else. Anything else.'],
      ['Quill', 'Telling a ghost story nobody asked for.'],
      ['Ruby', 'Roasting her 9th marshmallow.'],
      ['Stu', 'Says he saw a UFO.'],
      ['Tamsin', 'Plays the kazoo. Badly.'],
    ],
  },
  {
    id: 'pool-goggles',
    title: 'Deep End Disappearance',
    story:
      "The swim coach's gold-plated stopwatch was left on lounger C during the relay race. When the race was over, so was the stopwatch's time at the pool. Five swimmers had the five loungers.",
    item: 'the gold stopwatch',
    itemEmoji: '⏱️',
    scene: seat('pool', 'lounger'),
    crimeSpot: 2,
    start: 4,
    people: [
      ['Ulla', 'Lost the relay by a fingernail.'],
      ['Vic', 'Has been floating on a pizza for hours.'],
      ['Wynn', 'Brought a book. Will not get it wet.'],
      ['Xia', 'The relay anchor. Very competitive.'],
      ['Yogi', 'Lifeguard. Supposedly on duty.'],
    ],
  },
  {
    id: 'diner-recipe',
    title: 'The Secret Sauce',
    story:
      "The diner's famous secret sauce recipe, on a stained index card, was left on the counter at stool E. During the dinner rush it disappeared. Five customers were on the five stools.",
    item: 'the secret recipe card',
    itemEmoji: '📇',
    scene: seat('diner', 'stool'),
    crimeSpot: 4,
    start: 3,
    people: [
      ['Zara', 'Food blogger. Photographs every bite.'],
      ['Alf', 'Retired chef. Critiques the fries.'],
      ['Bix', 'Owns the burger place across town.'],
      ['Cass', 'Just here for the free refills.'],
      ['Drew', 'Asked what the sauce is. Four times.'],
    ],
  },
  {
    id: 'library-bookmark',
    title: 'Silence Is Golden',
    story:
      "A golden bookmark, a gift from the library's founder, was tucked into a book on desk D. During a fire drill everyone filed out, and when they filed back in, the bookmark had filed off. Five readers had the five desks.",
    item: 'the golden bookmark',
    itemEmoji: '🔖',
    scene: seat('library', 'desk'),
    crimeSpot: 3,
    start: 4,
    people: [
      ['Eve', 'Returns books 3 weeks late, always.'],
      ['Finn', 'Writing a novel. About a library.'],
      ['Gwen', 'Shushed the fire alarm.'],
      ['Hal', 'Studying for his 11th driving test.'],
      ['Iris', 'Reading upside down. On purpose?'],
    ],
  },
  {
    id: 'subway-pizza',
    title: 'One Slice Short',
    story:
      'A whole pizza box was riding on seat A of the late-night train, warm and unguarded. Two stops later, the box was gone and the car smelled suspiciously of pepperoni. Five riders had the five seats.',
    item: 'the pizza',
    itemEmoji: '🍕',
    scene: seat('subway', 'seat'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Jax', 'Has crumbs on his jacket. Says they’re old.'],
      ['Kira', 'Vegan. Very loudly vegan.'],
      ['Leo', 'Delivery driver on his way home.'],
      ['Moxie', 'Hasn’t eaten since breakfast.'],
      ['Noor', 'Reading a book about pizza.'],
    ],
  },
  {
    id: 'theater-script',
    title: 'Plot Twist',
    story:
      "The only copy of the playwright's new ending was left on seat E during a table read in the empty theater. When the read was over, the ending was missing. Five actors sat in that row.",
    item: 'the new ending',
    itemEmoji: '📜',
    scene: seat('theater', 'seat'),
    crimeSpot: 4,
    start: 4,
    people: [
      ['Otto', 'Hates the new ending. Says so.'],
      ['Pru', 'Only has one line. Makes it count.'],
      ['Rafe', 'Method actor. Currently a tree.'],
      ['Sky', 'Already memorized everyone’s lines.'],
      ['Tobi', 'Wants a bigger part. Any part.'],
    ],
  },
  {
    id: 'bus-umbrella',
    title: 'Rainy Day Robbery',
    story:
      'A fancy umbrella with a duck-head handle leaned against seat B on the back row of the bus during a storm. When the rain stopped, so had the umbrella. Five passengers shared the back row.',
    item: 'the duck umbrella',
    itemEmoji: '☂️',
    scene: seat('bus', 'seat'),
    crimeSpot: 1,
    start: 3,
    people: [
      ['Una', 'Soaked to the bone. No umbrella.'],
      ['Vaughn', 'Carries two umbrellas at all times.'],
      ['Wim', 'Feeds ducks every Sunday.'],
      ['Xiomara', 'Weather forecaster. Got it wrong today.'],
      ['Yael', 'Selling raincoats out of a backpack.'],
    ],
  },
  {
    id: 'beach-sunhat',
    title: 'Hot Sand, Cold Case',
    story:
      'A cooler full of popsicles sat on towel E on the hottest day of the year. By noon, the cooler was gone and a trail of melted drips led nowhere. Five sunbathers had the five towels.',
    item: 'the popsicle cooler',
    itemEmoji: '🧊',
    scene: seat('beach', 'towel'),
    crimeSpot: 4,
    start: 4,
    people: [
      ['Zane', 'Has a purple tongue. Coincidence?'],
      ['Arden', 'Ice cream truck driver on vacation.'],
      ['Bella', 'Building a sand freezer. It doesn’t work.'],
      ['Cruz', 'Brought nothing to drink. Thirsty.'],
      ['Dell', 'Reading a mystery novel. Ironic.'],
    ],
  },
  {
    id: 'wedding-guestbook',
    title: 'Sign Here, Vanish There',
    story:
      'The guestbook, full of sweet notes and one very rude drawing, sat at place A. After the bouquet toss, it was gone. Five guests had been sitting at that end of the table.',
    item: 'the guestbook',
    itemEmoji: '📒',
    scene: seat('wedding', 'place'),
    crimeSpot: 0,
    start: 3,
    people: [
      ['Effie', 'Caught the bouquet. Did not want it.'],
      ['Gil', 'Drew the rude drawing. Allegedly.'],
      ['Hazel', 'The wedding planner. Has a clipboard.'],
      ['Igor', 'Plus-one of a plus-one.'],
      ['June', 'Cried through the whole ceremony.'],
    ],
  },
  {
    id: 'gate-duty-free',
    title: 'Duty-Free Getaway',
    story:
      'A bag of duty-free chocolate was left on seat C at gate 41 during a gate change. In the scramble, the chocolate made a getaway. Five travelers had been sitting in that row.',
    item: 'the duty-free chocolate',
    itemEmoji: '🍫',
    scene: seat('gate', 'seat'),
    crimeSpot: 2,
    start: 4,
    people: [
      ['Kai', 'Flying home for the holidays. Again.'],
      ['Lia', 'Has a 14-hour layover and no plans.'],
      ['Marco', 'Flight attendant, off duty, still smiling.'],
      ['Nell', 'Running a marathon through the terminal.'],
      ['Oz', 'Bought one of everything in duty-free.'],
    ],
  },
  {
    id: 'campfire-map',
    title: 'Lost in the Woods',
    story:
      'The only trail map was left on camp chair D while everyone went to look at the stars. When they came back, the map was gone and nobody knew the way home. Five hikers sat in the five chairs.',
    item: 'the trail map',
    itemEmoji: '🗺️',
    scene: seat('campfire', 'chair'),
    crimeSpot: 3,
    start: 3,
    people: [
      ['Paz', 'Insists she knows a shortcut.'],
      ['Rory', 'Brought a compass. It points south.'],
      ['Sid', 'Wants to stay out here forever.'],
      ['Tia', 'Ate all the trail mix.'],
      ['Ulysses', 'Named after an explorer. Gets lost a lot.'],
    ],
  },
  {
    id: 'pool-flamingo',
    title: 'The Flamingo Affair',
    story:
      'The pool party’s giant inflatable flamingo was deflated and folded on lounger A for safekeeping. When the music stopped, the flamingo had flown. Five swimmers had the five loungers.',
    item: 'the inflatable flamingo',
    itemEmoji: '🦩',
    scene: seat('pool', 'lounger'),
    crimeSpot: 0,
    start: 4,
    people: [
      ['Vala', 'Brought an inflatable swan. Jealous?'],
      ['Wolf', 'Has a bike pump in his bag.'],
      ['Xyla', 'DJ. Played the same song 6 times.'],
      ['Yuri', 'Afraid of birds, including fake ones.'],
      ['Zuri', 'Throwing the party. Very stressed.'],
    ],
  },
];

/** The sixth suspect each Hard case adds, by seed order. */
const HARD_EXTRAS: [string, string][] = [
  ['Rocco', 'Usher. Has seen everything twice.'],
  ['Mabel', 'Bus driver on her break. Knows every rider.'],
  ['Teddy', 'Lifeguard trainee. Very serious about it.'],
  ['Lottie', 'Wedding singer. Will not stop humming.'],
  ['Gideon', 'Gate agent. Suspiciously calm.'],
  ['Sunny', 'Park ranger. Brought a whistle.'],
  ['Brock', 'Pool cleaner. Knows where everything ends up.'],
  ['Pearl', 'Projectionist. Watches from the booth.'],
  ['Ozzie', 'Has a briefcase. Never opens it.'],
  ['Wanda', 'Selling hot dogs. Excellent memory for faces.'],
  ['Basil', 'Short-order cook. Sees the whole counter.'],
  ['Clara', 'Librarian. Hears every whisper.'],
  ['Jett', 'Street magician. Things just vanish around him.'],
  ['Freya', 'Costume designer. Has many pockets.'],
  ['Monty', 'Retired fisherman. Tells long stories.'],
  ['Ines', 'Lifeguard. Bored.'],
  ['Barnaby', 'Ring bearer, age 41.'],
  ['Kenji', 'Plane spotter. Has binoculars.'],
  ['Matilda', 'Scout leader. Counting heads.'],
  ['Desmond', 'Pool party DJ. Takes requests.'],
  ['Flora', 'Waitress. Refills everyone, notices everything.'],
  ['Archie', 'Night janitor. Has keys to everything.'],
  ['Selma', 'Conductor. Punches every ticket.'],
  ['Vito', 'Prop master. Missing a fake mustache.'],
  ['Juno', 'Has a dog in her backpack.'],
  ['Pip', 'Lost and found volunteer. Convenient.'],
  ['Rosalind', "The bride's grandmother. Sees all."],
  ['Thaddeus', 'Pilot in a hurry. Or is he?'],
  ['Lyra', 'Stargazer. Was looking up the whole time.'],
  ['Cosmo', 'Pool inflatable salesman.'],
];

// ---------------------------------------------------------------------------

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const hashStr = (s: string) => {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};

const SKINS = [
  '#f6d3b3',
  '#e8b48f',
  '#c98d63',
  '#9c6644',
  '#6e4630',
  '#f1c7a8',
];
const HAIRS = [
  '#2b1d14',
  '#5a3825',
  '#a0522d',
  '#d9a441',
  '#1f1f2e',
  '#8a8a8a',
  '#c0392b',
];
const STYLES: Suspect['hairStyle'][] = [
  'short',
  'long',
  'bun',
  'curly',
  'bald',
];

function shuffle<T>(rnd: () => number, a: T[]): T[] {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [b[i], b[j]] = [b[j]!, b[i]!];
  }
  return b;
}

function rollSuspects(
  rnd: () => number,
  people: [string, string][]
): Suspect[] {
  const n = people.length;
  const idx = [...Array(n).keys()];
  for (;;) {
    // n-1 colors (some repeated) so color clues can talk about groups
    const base = shuffle(rnd, [...COLORS]).slice(0, n - 1);
    const colors: Color[] = shuffle(rnd, [...base, base[0]!]);
    const wear: Record<string, boolean[]> = {};
    for (const w of WEARABLES) {
      const k = rnd() < 0.5 ? 2 : rnd() < 0.5 ? 1 : 3;
      const on = shuffle(rnd, idx).slice(0, k);
      wear[w] = idx.map((i) => on.includes(i));
    }
    const styles =
      n > 5 ? shuffle(rnd, [...STYLES, ...STYLES]) : shuffle(rnd, STYLES);
    const suspects = people.map(([name, blurb], i): Suspect => ({
      id: name.toLowerCase(),
      name,
      blurb,
      color: colors[i]!,
      hat: wear.hat![i]!,
      glasses: wear.glasses![i]!,
      scarf: wear.scarf![i]!,
      skin: SKINS[Math.floor(rnd() * SKINS.length)]!,
      hair: HAIRS[Math.floor(rnd() * HAIRS.length)]!,
      hairStyle: styles[i]!,
    }));
    const sigs = new Set(
      suspects.map((s) => `${s.color}${+s.hat}${+s.glasses}${+s.scarf}`)
    );
    if (sigs.size === n) return suspects;
  }
}

function allTraits(): Trait[] {
  return [
    ...COLORS.map((color): Trait => ({ kind: 'color', color })),
    ...WEARABLES.map((item): Trait => ({ kind: 'wears', item })),
    ...WEARABLES.map((item): Trait => ({ kind: 'without', item })),
  ];
}

/** Every true clue about this seating, with some obviously dull ones removed. */
function candidateClues(ctx: SolveContext, pos: number[]): Clue[] {
  const { suspects } = ctx;
  const n = suspects.length;
  const hard = n > 5;
  const traits = allTraits();
  const whos: Who[] = suspects.map((s) => ({ kind: 'suspect', id: s.id }));
  for (const t of traits) {
    const m = suspects.filter((s) => hasTrait(s, t));
    if (m.length === 1 && t.kind !== 'without')
      whos.push({ kind: 'unique', trait: t });
  }
  const people = whos;
  const withThief: Who[] = [...people, { kind: 'thief' }];
  const out: Clue[] = [];
  for (const who of people) {
    for (let spot = 0; spot < n; spot++) {
      if (spot === ctx.crimeSpot) continue; // "X was in seat C" names the thief
      out.push({ type: 'at', who, spot, not: false });
      out.push({ type: 'at', who, spot, not: true });
    }
    for (const region of (
      ['end', 'middle', 'inner', 'left2', 'right2'] as Region[]
    ).filter((r) => regionSpots(r, n).length > 0))
      for (const not of [false, true])
        out.push({ type: 'region', who, region, not });
  }
  for (const a of withThief)
    for (const b of withThief) {
      if (a === b) continue;
      if (a.kind === 'thief' && b.kind === 'thief') continue;
      out.push({ type: 'nextTo', a, b, not: false });
      out.push({ type: 'nextTo', a, b, not: true });
      out.push({ type: 'leftOf', a, b, direct: true });
      out.push({ type: 'leftOf', a, b, direct: false });
      for (const gap of [1, 2]) out.push({ type: 'gap', a, b, gap });
    }
  for (const t of traits) {
    const m = suspects.filter((s) => hasTrait(s, t)).length;
    if (m >= 2 && m <= 3) {
      for (const region of ['end', 'inner', 'left2', 'right2'] as Region[])
        for (const all of [true, false])
          out.push({ type: 'group', trait: t, region, all });
      out.push({ type: 'pairNextTo', trait: t, not: false });
      out.push({ type: 'pairNextTo', trait: t, not: true });
    }
    if (m >= 2 && m <= 3) out.push({ type: 'thiefIs', trait: t });
    if (hard && m >= 2 && m <= 3)
      for (const of of withThief)
        for (let count = 0; count <= m; count++)
          out.push({ type: 'countLeft', trait: t, of, count });
  }
  if (hard)
    for (const who of withThief)
      for (const a of withThief)
        for (const b of withThief) {
          const ids = [who, a, b].map((x) => JSON.stringify(x));
          if (new Set(ids).size < 3 || ids[1]! > ids[2]!) continue;
          out.push({ type: 'between', who, a, b });
        }
  // keep only true clues, drop symmetric duplicates of nextTo/gap
  const seen = new Set<string>();
  return out.filter((c) => {
    if (!holds(ctx, pos, c)) return false;
    let key = JSON.stringify(c);
    if ((c.type === 'nextTo' || c.type === 'gap') && 'a' in c) {
      const k1 = JSON.stringify([c.a, c.b]);
      const k2 = JSON.stringify([c.b, c.a]);
      key = c.type + (k1 < k2 ? k1 : k2) + JSON.stringify(c);
      key = `${c.type}${k1 < k2 ? k1 : k2}${'not' in c ? c.not : ''}${'gap' in c ? c.gap : ''}`;
    }
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const thiefCount = (ctx: SolveContext, cs: Clue[]) =>
  solve(ctx, cs).thieves.length;

/** How "direct" a clue is; hints prefer direct clues, puzzles prefer relational ones. */
const directness = (c: Clue): number =>
  c.type === 'at' && !c.not
    ? 3
    : c.type === 'thiefIs' || c.type === 'at'
      ? 2
      : c.type === 'region'
        ? 1
        : 0;

const mentionsThief = (c: Clue) => JSON.stringify(c).includes('"thief"');

function pickStart(
  rnd: () => number,
  ctx: SolveContext,
  cands: Clue[],
  k: number
): Clue[] | null {
  const hard = ctx.suspects.length > 5;
  const pool = cands.filter(
    (c) =>
      thiefCount(ctx, [c]) >= (hard ? 4 : 3) && !(c.type === 'at' && !c.not)
  );
  let best: { clues: Clue[]; score: number } | null = null;
  for (let tries = 0; tries < 60000; tries++) {
    const pick = shuffle(rnd, pool).slice(0, k);
    const types = new Set(pick.map((c) => c.type));
    if (types.size < k - 1) continue;
    if (pick.filter(mentionsThief).length > 1) continue;
    if (pick.filter((c) => c.type === 'thiefIs').length > 0 && k === 3)
      continue;
    if (
      hard &&
      !pick.some((c) => c.type === 'between' || c.type === 'countLeft')
    )
      continue;
    if (thiefCount(ctx, pick) !== 1) continue;
    let needed = true;
    for (let i = 0; i < k && needed; i++)
      if (
        thiefCount(
          ctx,
          pick.filter((_, j) => j !== i)
        ) === 1
      )
        needed = false;
    if (!needed) continue;
    // prefer relational, varied clues; and a decent amount of work to do
    const score =
      types.size * 3 -
      pick.reduce((s, c) => s + directness(c), 0) +
      (pick.some((c) => c.type === 'group' || c.type === 'pairNextTo')
        ? 2
        : 0) +
      rnd();
    if (!best || score > best.score) best = { clues: pick, score };
    if (tries > 8000 && best) break;
  }
  return best?.clues ?? null;
}

/** Three hints. On their own they narrow the suspects to 4, then 3, then 2. */
function pickExtras(
  rnd: () => number,
  ctx: SolveContext,
  cands: Clue[],
  start: Clue[]
): Clue[] | null {
  const startKeys = new Set(start.map((c) => JSON.stringify(c)));
  const pool = cands.filter((c) => !startKeys.has(JSON.stringify(c)));
  for (let tries = 0; tries < 50000; tries++) {
    const pick = shuffle(rnd, pool).slice(0, 3);
    const t1 = thiefCount(ctx, pick.slice(0, 1));
    const t2 = thiefCount(ctx, pick.slice(0, 2));
    const t3 = thiefCount(ctx, pick);
    const n = ctx.suspects.length;
    if (
      n === 5
        ? !(t1 === 4 && t2 === 3 && t3 === 2)
        : !(t1 < n && t2 < t1 && t3 < t2 && t3 === 2)
    )
      continue;
    // each hint should also make the full puzzle tighter
    const s0 = solve(ctx, start).seatings.length;
    const s1 = solve(ctx, [...start, ...pick.slice(0, 1)]).seatings.length;
    const s2 = solve(ctx, [...start, ...pick.slice(0, 2)]).seatings.length;
    if (s0 > 1 && !(s1 < s0)) continue;
    if (s1 > 1 && !(s2 < s1)) continue;
    if (new Set(pick.map((c) => c.type)).size < 2) continue;
    return pick;
  }
  return null;
}

/** Hard cases have six people and their own crime spot; fix the story to match. */
function hardStory(story: string, scene: Scene, spot: number): string {
  const re = new RegExp(`(${scene.spotNoun}) [A-E]\\b`);
  return story
    .replace(re, `$1 ${scene.spotLabels[spot]}`)
    .replace(/\bFive\b/g, 'Six')
    .replace(/\bfive\b/g, 'six');
}

function build(seed: Seed, mode: Mode, index: number): CaseFile {
  const hard = mode === 'hard';
  const people: [string, string][] = hard
    ? [...seed.people, HARD_EXTRAS[index % HARD_EXTRAS.length]!]
    : seed.people;
  const n = people.length;
  const scene: Scene = hard
    ? { ...seed.scene, spotLabels: ['A', 'B', 'C', 'D', 'E', 'F'] }
    : seed.scene;
  const crimeSpot = hard ? (hashStr(seed.id) % 4) + 1 : seed.crimeSpot;
  for (let attempt = 0; attempt < 50; attempt++) {
    const rnd = mulberry32(
      hashStr(hard ? `${seed.id}:hard` : seed.id) + attempt * 7919
    );
    const suspects = rollSuspects(rnd, people);
    const pos = shuffle(rnd, [...Array(n).keys()]); // pos[suspect] = spot
    const ctx: SolveContext = { suspects, crimeSpot };
    const cands = candidateClues(ctx, pos);
    const start =
      pickStart(rnd, ctx, cands, hard ? 4 : seed.start) ??
      (hard ? pickStart(rnd, ctx, cands, 5) : null);
    if (!start) continue;
    const extras = pickExtras(rnd, ctx, cands, start);
    if (!extras) continue;
    const seating: string[] = [];
    pos.forEach((spot, i) => (seating[spot] = suspects[i]!.id));
    const thief = suspects[pos.indexOf(crimeSpot)]!;
    const full = solve(ctx, start);
    const where = `${scene.spotPrep} ${scene.spotNoun} ${scene.spotLabels[crimeSpot]}`;
    const explanation =
      full.seatings.length === 1
        ? `The clues only fit one seating, and it puts ${thief.name} ${where}, right where ${seed.item} was.`
        : `The clues leave a little wiggle room in the seating, but every arrangement that fits them puts ${thief.name} ${where}, right where ${seed.item} was.`;
    return {
      id: hard ? `${seed.id}-hard` : seed.id,
      mode,
      title: seed.title,
      story: hard ? hardStory(seed.story, scene, crimeSpot) : seed.story,
      item: seed.item,
      itemEmoji: seed.itemEmoji,
      scene,
      suspects,
      crimeSpot,
      startClues: start,
      extraClues: extras,
      seating,
      explanation,
    };
  }
  throw new Error(`Could not build ${seed.id}`);
}

const cases = SEEDS.map((s, i) => build(s, 'easy', i));
const hardCases = SEEDS.map((s, i) => build(s, 'hard', i));
for (const c of [...cases, ...hardCases]) {
  console.log(
    `\n# ${c.title} (${c.startClues.length} clues) thief=${c.seating[c.crimeSpot]}`
  );
  console.log(
    '  ',
    c.suspects
      .map(
        (s) =>
          `${s.name}:${s.color}${s.hat ? '+hat' : ''}${s.glasses ? '+glasses' : ''}${s.scarf ? '+scarf' : ''}`
      )
      .join('  ')
  );
  console.log('   seating:', c.seating.join(' '));
  for (const cl of c.startClues) console.log('  *', clueText(c, cl));
  for (const cl of c.extraClues) console.log('  +', clueText(c, cl));
}

const out = `// Generated by tools/generate-cases.ts. Edit the seeds there, not this file.
// Checked by src/shared/cases.test.ts: every case has exactly one possible thief.
import type { CaseFile } from './case';

export const CASES: readonly CaseFile[] = ${JSON.stringify(cases, null, 2)};

export const HARD_CASES: readonly CaseFile[] = ${JSON.stringify(hardCases, null, 2)};
`;
const target = fileURLToPath(
  new URL('../src/shared/cases.ts', import.meta.url)
);
writeFileSync(target, out);
console.log(
  `\nWrote ${cases.length} easy + ${hardCases.length} hard cases to ${target}`
);
