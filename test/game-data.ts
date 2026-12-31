import type {
  ANIMAL_FRIENDS,
  FRIEND_FOODS,
  FRIEND_HOMES,
} from '../data/animal-friends.js';
import type {
  DIGIT_STROKES,
  FIFTEEN_WORDS,
  LETTER_STROKES,
  WRITING_WORDS,
} from '../data/letter-strokes.js';
import type { SPELLING_WORDS } from '../data/spelling.js';
import type { TANGRAM_FIGURES } from '../data/tangram-figures.js';

type Checked<Contract, Data extends Contract> = Data;

type Home = { say: string; lives: string; word: string; lands: string };
type Food = { say: string; eat: string; word: string; crumb: string };
type HomeRound =
  | { home: string[]; at: number; homeStep: number }
  | { home?: never; at?: never; homeStep?: never };
type FoodRound =
  | { food: string[]; foodStep: number }
  | { food?: never; foodStep?: never };
type Animal = HomeRound & FoodRound & {
  name: string;
  many: string;
  voice: string;
  baby?: string;
  babyStep?: number;
};

type Word = { word: string };
type Picture = { img: string; emoji?: never } | { emoji: string; img?: never };
type SpellingWord = Word & { img: string; id: number };
type WritingWord = Word & Picture & { hers?: boolean };
type Glyph = { w: number; face: number[]; strokes: { d: string }[] };
type Letter = Glyph & Word & Picture & { atEnd?: boolean };

type Target = number | string;
type Bone = { at: number[]; on: Target[]; hz: number; phase?: number; kind?: string } &
  ({ swing: number; dir?: never; reach?: never } | { swing: number; dir: number[]; reach: number } | { axis: number[]; fold: number });
type Eye = { at: number[]; r: number; on?: Target };
type Detail = { d: string; on?: Target; joins?: boolean; lit?: string; blinks?: number } &
  ({ fill: string; line?: never; w?: never } | { fill?: string; line: string; w: number });
type Tangram = {
  key: string;
  name: string;
  act: string;
  place: string;
  faces: number;
  sound: string;
  pieces: (string | number)[][];
  details: Detail[];
  bones?: Bone[];
  eyes?: Eye[];
  sink?: number;
  chimney?: number[];
  size?: number;
  heavy?: boolean;
};

export type GameData = {
  animals: Checked<Record<string, Animal>, typeof ANIMAL_FRIENDS>;
  homes: Checked<Record<string, Home>, typeof FRIEND_HOMES>;
  foods: Checked<Record<string, Food>, typeof FRIEND_FOODS>;
  digits: Checked<Record<1 | 5, Glyph>, typeof DIGIT_STROKES>;
  letters: Checked<Record<string, Letter>, typeof LETTER_STROKES>;
  fifteen: Checked<WritingWord[], typeof FIFTEEN_WORDS>;
  words: Checked<WritingWord[], typeof WRITING_WORDS>;
  spelling: Checked<SpellingWord[], typeof SPELLING_WORDS>;
  figures: Checked<Tangram[], typeof TANGRAM_FIGURES>;
};
