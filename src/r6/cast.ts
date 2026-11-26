// ============================================================
// ORDINANCE No. 13 — RECURRING CAST LIBRARY (15 named characters)
// ------------------------------------------------------------
// Spec style mirrors Arri's studio (animated-shorts): one entry
// per character with bodyColors + face + shirt + pants +
// accessories as CATALOG ids (slug + robloxId), exactly like
// studio preset JSONs / brief.r6.cast. The `spec` field is the
// R6Spec our R6Avatar engine consumes (see R6Avatar.ts).
//
// Usage in an episode:
//   const assets = await loadR6Assets();
//   const cast = instantiateCast(assets);          // all 15
//   const cast = instantiateCast(assets, ['jimmy', 'pete']);
//   scene.add(cast.jimmy.group);
//   cast.jimmy.setFace('creepy');                  // face swap per beat
// Face alts per character are in `faces` (first = default engine key).
// Provenance of every texture/mesh: src/r6/ASSETS.md.
// ============================================================
import {createR6Avatar, R6Assets, R6Avatar, R6Spec} from './R6Avatar';

export type CastTier = 'main' | 'supporting';

export type CastMember = {
  id: string;
  name: string;          // display name (cast sheet / CAST.md)
  role: string;          // what they are in the town
  personality: string;   // one line
  tier: CastTier;
  episodes: string;
  // — studio-style spec (catalog slugs + Roblox ids) —
  bodyColors: {head: string; torso: string; arms: string; legs: string};
  face: string;            // studio catalog face slug
  faceRobloxId: number;
  faces: string[];         // engine face keys, first = default
  shirt: string | null;    // studio catalog slug (null = body colour)
  shirtRobloxId: number | null;
  pants: string | null;
  pantsRobloxId: number | null;
  accessories: string[];   // studio catalog slugs
  accessoriesRobloxIds: number[];
  prop?: string;
  spec: R6Spec;            // engine spec for createR6Avatar
};

const Y = '#f5cd30';       // Bright yellow (classic)
const SKIN = '#eab892';    // Light orange (studio preset skin)
const NOUGAT = '#cc8e69'; // Nougat
const ROSE = '#da867a';    // Dusty rose skin (BrickColor 101)
const WARM = '#f2cd9e';    // Warm light skin
const BROWN = '#a05f35';   // Reddish brown skin (BrickColor 38)
const PASTEL = '#ffcc99';  // Pastel orange skin (BrickColor 1030) — pale elder tone
const DARK = '#1b2a35';    // Blackish blue
const WHITE = '#f2f3f3';   // White

export const CAST: Record<string, CastMember> = {
  // ================= MAIN (5) =================
  jimmy: {
    id: 'jimmy', name: 'JIMMY', role: 'The kid protagonist',
    personality: 'Curious rule-tester — if a rule exists, he has to poke it.',
    tier: 'main', episodes: 'Ep1 (answers the phone) + most episodes',
    bodyColors: {head: SKIN, torso: SKIN, arms: SKIN, legs: SKIN},
    face: 'chill', faceRobloxId: 7074764, faces: ['animeHappy', 'animeHopeful', 'animeSad', 'animeCrying', 'animeShocked'],
    shirt: 'green-jersey', shirtRobloxId: 382538059,
    pants: 'jean-shorts-white-shoes', pantsRobloxId: 382537950,
    accessories: ['pal-hair'], accessoriesRobloxIds: [63690008],
    spec: {skin: SKIN, torsoColor: SKIN, legColor: SKIN, shirtKey: 'greenJersey', pantsKey: 'jeanShortsWhiteShoes', acc: 'palHair', face: 'animeHappy', scale: 0.8},
  },
  emma: {
    id: 'emma', name: 'EMMA', role: 'Jimmy\'s older sister',
    personality: 'Skeptical, deadpan — believes the rule, not her brother.',
    tier: 'main', episodes: 'Family episodes; Ep3 school scenes',
    bodyColors: {head: ROSE, torso: ROSE, arms: ROSE, legs: ROSE},
    face: 'annoyed', faceRobloxId: 20418518, faces: ['animeDeadpan', 'animeAnnoyed', 'animeSoft', 'animeGentle'],
    shirt: 'striped-denim', shirtRobloxId: 144076436,
    pants: 'ripped-skater', pantsRobloxId: 398635338,
    accessories: ['beautiful-brown-hair'], accessoriesRobloxIds: [17877340],
    spec: {skin: ROSE, torsoColor: ROSE, legColor: ROSE, shirtKey: 'stripedDenim', pantsKey: 'rippedSkater', acc: 'beautifulBrown', face: 'animeDeadpan', scale: 0.92},
  },
  frank: {
    id: 'frank', name: 'FRANK', role: 'The dad',
    personality: 'Practical fixer — solves the wrong problem, confidently, too late.',
    tier: 'main', episodes: 'Ep1 (cuts the cord) + home stories',
    bodyColors: {head: NOUGAT, torso: NOUGAT, arms: NOUGAT, legs: NOUGAT},
    face: 'chill', faceRobloxId: 7074764, faces: ['smile', 'worried'],
    shirt: 'roblox-shirt-simple-pattern', shirtRobloxId: 3670737444,
    pants: 'oakley-pants (ours)', pantsRobloxId: 301811432,
    accessories: [], accessoriesRobloxIds: [],
    spec: {skin: NOUGAT, torsoColor: NOUGAT, legColor: NOUGAT, shirtKey: 'frankShirt', pants: true, face: 'smile'},
  },
  grace: {
    id: 'grace', name: 'GRACE', role: 'The mom',
    personality: 'Calm enforcer — the rule is the rule, no exceptions, not even for family.',
    tier: 'main', episodes: 'Ep1 (tapes the phone) + home stories',
    bodyColors: {head: WARM, torso: WARM, arms: WARM, legs: WARM},
    face: 'chill', faceRobloxId: 7074764, faces: ['smile', 'worried'],
    shirt: 'roblox-jacket', shirtRobloxId: 607785314,
    pants: 'oakley-pants (ours)', pantsRobloxId: 301811432,
    accessories: ['auburn-hair (ours)'], accessoriesRobloxIds: [14129164],
    spec: {skin: WARM, torsoColor: WARM, legColor: WARM, shirt: true, pants: true, hair: 'auburn', face: 'smile'},
  },
  elias: {
    id: 'elias', name: 'ELIAS', role: 'The narrator — elder storyteller',
    personality: 'Greying resident who has seen every rule broken once — and remembers the cost.',
    tier: 'main', episodes: 'Narration host of every episode',
    bodyColors: {head: BROWN, torso: BROWN, arms: BROWN, legs: BROWN},
    face: 'chill', faceRobloxId: 7074764, faces: ['smile', 'worried', 'blank'],
    shirt: 'motorcycle-shirt', shirtRobloxId: 144076358,
    pants: 'black-jeans', pantsRobloxId: 382537569,
    accessories: ['politician-hair'], accessoriesRobloxIds: [12270145],
    spec: {skin: BROWN, torsoColor: BROWN, legColor: BROWN, shirtKey: 'motorcycle', pantsKey: 'blackJeans', acc: 'politician', face: 'smile'},
  },

  // ================= SUPPORTING (10) =================
  pete: {
    id: 'pete', name: 'PETE', role: 'The mailman',
    personality: 'Cheerful, punctual, and never — ever — opens a black envelope.',
    tier: 'supporting', episodes: 'Ep2 (delivers letters to people who haven\'t died yet)',
    bodyColors: {head: SKIN, torso: SKIN, arms: SKIN, legs: SKIN},
    face: 'toothy-grin', faceRobloxId: 7075434, faces: ['grin', 'worried'],
    shirt: 'blue-plaid', shirtRobloxId: 398635081,
    pants: 'jeans', pantsRobloxId: 129458426,
    accessories: ['red-roblox-cap'], accessoriesRobloxIds: [48474313],
    prop: 'white envelope (built box; gear slot in episodes)',
    spec: {skin: SKIN, torsoColor: SKIN, legColor: SKIN, shirtKey: 'plaid', pantsKey: 'jeans', acc: 'redCap', face: 'grin'},
  },
  gus: {
    id: 'gus', name: 'GUS', role: 'The school bus driver',
    personality: 'Counts his passengers twice every Friday. It never adds up.',
    tier: 'supporting', episodes: 'Ep3 (the extra kid on the bus)',
    bodyColors: {head: NOUGAT, torso: NOUGAT, arms: NOUGAT, legs: NOUGAT},
    face: 'not-amused', faceRobloxId: 7131886, faces: ['gruff', 'worried'],
    shirt: 'denim-hoodie', shirtRobloxId: 398633584,
    pants: 'black-jeans', pantsRobloxId: 382537569,
    accessories: ['fisherman-cap'], accessoriesRobloxIds: [125886373],
    spec: {skin: NOUGAT, torsoColor: NOUGAT, legColor: NOUGAT, shirtKey: 'denimHoodie', pantsKey: 'blackJeans', acc: 'fisherman', face: 'gruff'},
  },
  'extra-kid': {
    id: 'extra-kid', name: 'THE EXTRA KID', role: 'The mystery passenger (no name in-universe)',
    personality: 'Gets off at the stop where no houses are. Knocks twice. Waits.',
    tier: 'supporting', episodes: 'Ep3 (one extra kid every Friday)',
    bodyColors: {head: WHITE, torso: DARK, arms: DARK, legs: DARK},
    face: 'blank-:] (ours)', faceRobloxId: 18151826, faces: ['blank'],
    shirt: null, shirtRobloxId: null,
    pants: 'black-jeans', pantsRobloxId: 382537569,
    accessories: [], accessoriesRobloxIds: [],
    spec: {skin: WHITE, torsoColor: DARK, armColor: DARK, legColor: DARK, pantsKey: 'blackJeans', face: 'blank', scale: 0.8},
  },
  'mayor-harlow': {
    id: 'mayor-harlow', name: 'MAYOR HARLOW', role: 'Town clerk — keeper of the ordinance book',
    personality: 'Reads every rule aloud before it is posted. Never explains why it exists.',
    tier: 'supporting', episodes: 'Town-hall, rule-posting & announcement scenes',
    bodyColors: {head: SKIN, torso: SKIN, arms: SKIN, legs: SKIN},
    face: 'check-it', faceRobloxId: 7074786, faces: ['smug', 'gruff'],
    shirt: 'guitar-tee (black jacket)', shirtRobloxId: 382538295,
    pants: 'black-jeans', pantsRobloxId: 382537569,
    accessories: ['man-bun', 'nerd-glasses'], accessoriesRobloxIds: [343584973, 11884330],
    spec: {skin: SKIN, torsoColor: SKIN, legColor: SKIN, shirtKey: 'guitarTee', pantsKey: 'blackJeans', acc: 'manBun', faceAcc: 'nerdGlasses', glassesLift: 0.2, glassesZ: 0.25, face: 'smug'},
  },
  'miss-clara': {
    id: 'miss-clara', name: 'MISS CLARA', role: 'The school teacher',
    personality: 'Keeps a register with one name too many, and marks it present every day.',
    tier: 'supporting', episodes: 'School stories (Ep3 school, the classroom that doesn\'t exist)',
    bodyColors: {head: WARM, torso: WARM, arms: WARM, legs: WARM},
    face: 'smiling-girl', faceRobloxId: 209994875, faces: ['girl', 'worried'],
    shirt: 'starburst-top', shirtRobloxId: 398634295,
    pants: 'beautiful-you-jeans', pantsRobloxId: 398634487,
    accessories: ['chestnut-bun'], accessoriesRobloxIds: [62724852],
    spec: {skin: WARM, torsoColor: WARM, legColor: WARM, shirtKey: 'starburst', pantsKey: 'beautifulJeans', acc: 'chestnut', face: 'girl', scale: 0.95},
  },
  'grandma-rose': {
    id: 'grandma-rose', name: 'GRANDMA ROSE', role: 'The town elder',
    personality: 'Was there the night the first rule was written. Changes the subject when asked.',
    tier: 'supporting', episodes: 'Town-elder & flashback stories',
    bodyColors: {head: PASTEL, torso: PASTEL, arms: PASTEL, legs: PASTEL},
    face: 'woman-face', faceRobloxId: 86487766, faces: ['woman', 'worried'],
    shirt: 'teal-shirt', shirtRobloxId: 382537702,
    pants: 'dark-green-jeans', pantsRobloxId: 144076760,
    accessories: ['silver-bun (lavender-updo 451220849, local silver recolor)'], accessoriesRobloxIds: [451220849],
    spec: {skin: PASTEL, torsoColor: PASTEL, legColor: PASTEL, shirtKey: 'teal', pantsKey: 'greenJeans', acc: 'silverBun', face: 'woman', scale: 0.92},
  },
  'sheriff-doyle': {
    id: 'sheriff-doyle', name: 'SHERIFF DOYLE', role: 'The town lawman',
    personality: 'Enforces the ordinance without asking who wrote it. The shades never come off.',
    tier: 'supporting', episodes: 'Rule-enforcement & investigation scenes',
    bodyColors: {head: NOUGAT, torso: NOUGAT, arms: NOUGAT, legs: NOUGAT},
    face: 'skeptic', faceRobloxId: 31117267, faces: ['skeptic', 'gruff'],
    shirt: 'police-uniform (connector fetch)', shirtRobloxId: 1090150851,
    pants: 'black-jeans', pantsRobloxId: 382537569,
    accessories: ['biker-cap', 'orange-shades'], accessoriesRobloxIds: [14462497, 376527500],
    spec: {skin: NOUGAT, torsoColor: NOUGAT, legColor: NOUGAT, shirtKey: 'police', pantsKey: 'blackJeans', acc: 'bikerCap', faceAcc: 'shades', glassesLift: 0.13, glassesZ: 0.15, face: 'skeptic'},
  },
  tom: {
    id: 'tom', name: 'TOM', role: 'The baker / shopkeeper',
    personality: 'Warm, generous, and closes the shop at 5:59 sharp. No reason given.',
    tier: 'supporting', episodes: 'Shop & street scenes',
    bodyColors: {head: SKIN, torso: SKIN, arms: SKIN, legs: SKIN},
    face: 'joyful-smile', faceRobloxId: 209995366, faces: ['joyful', 'smile'],
    shirt: 'pizza-shirt', shirtRobloxId: 382537085,
    pants: 'jean-shorts', pantsRobloxId: 382537806,
    accessories: ['normal-boy-hair'], accessoriesRobloxIds: [13477818],
    spec: {skin: SKIN, torsoColor: SKIN, legColor: SKIN, shirtKey: 'pizza', pantsKey: 'jeanShorts', acc: 'normalBoy', face: 'joyful'},
  },
  'ms-finch': {
    id: 'ms-finch', name: 'MS. FINCH', role: 'The librarian',
    personality: 'Knows which book is missing from the shelf that doesn\'t exist. Says nothing.',
    tier: 'supporting', episodes: 'Library & quiet-creepy scenes',
    bodyColors: {head: SKIN, torso: '#6b327c', arms: '#6b327c', legs: SKIN},
    face: 'know-it-all', faceRobloxId: 26424652, faces: ['knowitall', 'blank'],
    shirt: null, shirtRobloxId: null,
    pants: 'black-jeans-white-shoes', pantsRobloxId: 398633812,
    accessories: ['black-anime-girl-hair', 'thick-glasses'], accessoriesRobloxIds: [164482468, 62690529],
    spec: {skin: SKIN, torsoColor: '#6b327c', armColor: '#6b327c', legColor: SKIN, shirtKey: undefined, pantsKey: 'blackJeansWhiteShoes', acc: 'blackAnime', faceAcc: 'thickGlasses', glassesLift: 0.05, glassesZ: 0.15, face: 'knowitall', scale: 0.95},
  },
  'dr-marsh': {
    id: 'dr-marsh', name: 'DR. MARSH', role: 'The town doctor',
    personality: 'Keeps two appointment books. One of them is for patients who haven\'t arrived yet.',
    tier: 'supporting', episodes: 'Clinic & injury-aftermath scenes',
    bodyColors: {head: SKIN, torso: SKIN, arms: SKIN, legs: SKIN},
    face: 'smile', faceRobloxId: 144075659, faces: ['default', 'worried'],
    shirt: 'doctor-scrubs (connector fetch)', shirtRobloxId: 11404691706,
    pants: 'black-jeans-sneakers', pantsRobloxId: 382538503,
    accessories: ['golden-hair'], accessoriesRobloxIds: [13476917],
    prop: 'blue medical scrubs shirt 11404691706 (template 11404691684) via connector; the famous white lab-coat shirt 7364559213 is ownership-locked (409) and catalog lab coats are layered accessories, not classic shirts',
    spec: {skin: SKIN, torsoColor: SKIN, legColor: SKIN, shirtKey: 'doctorScrubs', pantsKey: 'blackJeansSneakers', acc: 'golden', face: 'default'},
  },
};

export const CAST_ORDER = [
  'jimmy', 'emma', 'frank', 'grace', 'elias',
  'pete', 'gus', 'extra-kid', 'mayor-harlow', 'miss-clara',
  'grandma-rose', 'sheriff-doyle', 'tom', 'ms-finch', 'dr-marsh',
] as const;
export type CastId = (typeof CAST_ORDER)[number];

/** Instantiate the whole cast (or a subset) ready to add to a scene. */
export const instantiateCast = (
  assets: R6Assets,
  ids: readonly string[] = CAST_ORDER,
): Record<string, R6Avatar> => {
  const out: Record<string, R6Avatar> = {};
  for (const id of ids) out[id] = createR6Avatar(assets, CAST[id].spec);
  return out;
};
