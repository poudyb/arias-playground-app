// Who comes to play in Animal Friends.
//
// `home` and `food` list every answer that is true, the one a small child is
// most likely to know first: a duck is right at home in the barn too, and
// nobody should get an X for that. `at` is its own place in the first home
// (FRIEND_SLOTS). `baby` is the word for its baby where there is one.
// `homeStep`, `foodStep` and `babyStep` say how soon it turns up in each game,
// 0 being the first she meets; without one it stays out of that game.
const ANIMAL_FRIENDS = {
  cow: { name: 'cow', many: 'cows', voice: 'cow', home: ['barn'], at: 0, homeStep: 0, food: ['grass', 'hay', 'corn', 'carrot'], foodStep: 0, baby: 'calf', babyStep: 0 },
  dog: { name: 'dog', many: 'dogs', voice: 'dog', home: ['house', 'barn'], at: 0, homeStep: 0, food: ['bone', 'meat', 'cheese', 'fish'], foodStep: 0, baby: 'puppy', babyStep: 0 },
  cat: { name: 'cat', many: 'cats', voice: 'cat', home: ['house', 'barn'], at: 1, homeStep: 1, food: ['fish', 'meat'], foodStep: 0, baby: 'kitten', babyStep: 0 },
  frog: { name: 'frog', many: 'frogs', voice: 'frog', home: ['pond'], at: 0, homeStep: 0, food: ['fly', 'worm'], foodStep: 1, baby: 'tadpole', babyStep: 3 },
  whale: { name: 'whale', many: 'whales', voice: 'whale', home: ['sea'], at: 0, homeStep: 0, baby: 'calf', babyStep: 1 },
  bird: { name: 'bird', many: 'birds', voice: 'tweet', home: ['tree'], at: 0, homeStep: 0, food: ['worm', 'fly', 'corn'], foodStep: 0, baby: 'chick', babyStep: 1 },
  penguin: { name: 'penguin', many: 'penguins', voice: 'honk', home: ['ice'], at: 0, homeStep: 0, food: ['fish'], foodStep: 1, baby: 'chick', babyStep: 1 },
  monkey: { name: 'monkey', many: 'monkeys', voice: 'chatter', home: ['jungle'], at: 0, homeStep: 0, food: ['banana', 'corn', 'acorn'], foodStep: 0, babyStep: 0 },
  rabbit: { name: 'rabbit', many: 'rabbits', voice: 'rabbit', home: ['burrow'], at: 0, homeStep: 0, food: ['carrot', 'grass', 'hay'], foodStep: 0, baby: 'bunny', babyStep: 0 },
  pig: { name: 'pig', many: 'pigs', voice: 'pig', home: ['barn'], at: 1, homeStep: 1, food: ['corn', 'acorn', 'carrot', 'banana', 'cheese', 'grass', 'hay', 'fish', 'meat', 'worm'], foodStep: 1, baby: 'piglet', babyStep: 0 },
  hen: { name: 'hen', many: 'hens', voice: 'cluck', home: ['barn'], at: 2, homeStep: 1, food: ['corn', 'worm', 'fly'], foodStep: 1, baby: 'chick', babyStep: 0 },
  horse: { name: 'horse', many: 'horses', voice: 'horse', home: ['barn'], at: 0, homeStep: 1, food: ['hay', 'grass', 'corn', 'carrot'], foodStep: 0, baby: 'foal', babyStep: 1 },
  sheep: { name: 'sheep', many: 'sheep', voice: 'sheep', home: ['barn'], at: 1, homeStep: 1, food: ['grass', 'hay', 'corn', 'carrot'], foodStep: 1, baby: 'lamb', babyStep: 1 },
  elephant: { name: 'elephant', many: 'elephants', voice: 'toot', home: ['jungle'], at: 1, homeStep: 1, food: ['banana', 'grass', 'hay', 'corn', 'carrot'], foodStep: 1, baby: 'calf', babyStep: 0 },
  owl: { name: 'owl', many: 'owls', voice: 'hoot', home: ['tree', 'barn'], at: 2, homeStep: 1, baby: 'owlet', babyStep: 2 },
  squirrel: { name: 'squirrel', many: 'squirrels', voice: 'chatter', home: ['tree'], at: 1, homeStep: 1, food: ['acorn', 'corn'], foodStep: 0, baby: 'kit', babyStep: 2 },
  duck: { name: 'duck', many: 'ducks', voice: 'duck', home: ['pond', 'barn'], at: 1, homeStep: 1, food: ['corn', 'worm', 'fly'], foodStep: 2, baby: 'duckling', babyStep: 1 },
  bear: { name: 'polar bear', many: 'polar bears', voice: 'roar', home: ['ice'], at: 1, homeStep: 1, food: ['fish', 'meat'], foodStep: 2, baby: 'cub', babyStep: 2 },
  octopus: { name: 'octopus', many: 'octopuses', voice: 'bubbles', home: ['sea'], at: 1, homeStep: 1, babyStep: 1 },
  tiger: { name: 'tiger', many: 'tigers', voice: 'roar', home: ['jungle'], at: 0, homeStep: 2, food: ['meat', 'fish'], foodStep: 2, baby: 'cub', babyStep: 1 },
  mouse: { name: 'mouse', many: 'mice', voice: 'squeak', home: ['burrow', 'house', 'barn'], at: 0, homeStep: 2, food: ['cheese', 'corn', 'acorn'], foodStep: 0, babyStep: 2 },
  fox: { name: 'fox', many: 'foxes', voice: 'yip', home: ['burrow'], at: 1, homeStep: 2, food: ['meat', 'fish', 'worm'], foodStep: 2, baby: 'cub', babyStep: 2 },
  turtle: { name: 'turtle', many: 'turtles', voice: 'bubbles', home: ['pond', 'sea'], at: 0, homeStep: 2, babyStep: 2 },
  seal: { name: 'seal', many: 'seals', voice: 'honk', home: ['ice', 'sea'], at: 1, homeStep: 2, food: ['fish'], foodStep: 2, baby: 'pup', babyStep: 3 },
  crab: { name: 'crab', many: 'crabs', voice: 'bubbles', home: ['sea'], at: 1, homeStep: 2, babyStep: 2 },
  fish: { name: 'fish', many: 'fish', voice: 'bubbles', home: ['sea', 'pond'], at: 0, homeStep: 1, babyStep: 1 },
  butterfly: { name: 'butterfly', many: 'butterflies', voice: 'twinkle', baby: 'caterpillar', babyStep: 3 }
};

// Always all of them, always in the same places, so that she gets to know the
// land and only has to think about the animal.
const FRIEND_HOMES = {
  ice: { say: 'the ice', lives: 'on the ice', word: 'ice', lands: 'snow' },
  tree: { say: 'the tree', lives: 'in the tree', word: 'tree', lands: 'leaf' },
  jungle: { say: 'the jungle', lives: 'in the jungle', word: 'jungle', lands: 'leaf' },
  barn: { say: 'the barn', lives: 'in the barn', word: 'barn', lands: 'straw' },
  burrow: { say: 'the burrow', lives: 'in the burrow', word: 'burrow', lands: 'dust' },
  house: { say: 'the house', lives: 'in the house', word: 'house', lands: 'dust' },
  pond: { say: 'the pond', lives: 'in the pond', word: 'pond', lands: 'water' },
  sea: { say: 'the sea', lives: 'in the sea', word: 'sea', lands: 'water' }
};

const FRIEND_FOODS = {
  bone: { say: 'a bone', eat: 'bones', word: 'bone', crumb: '#f3ead2' },
  corn: { say: 'corn', eat: 'corn', word: 'corn', crumb: '#ffd23e' },
  fly: { say: 'a fly', eat: 'flies', word: 'fly', crumb: '#6b7a8f' },
  carrot: { say: 'a carrot', eat: 'carrots', word: 'carrot', crumb: '#ff8f2e' },
  banana: { say: 'a banana', eat: 'bananas', word: 'banana', crumb: '#ffd93b' },
  meat: { say: 'meat', eat: 'meat', word: 'meat', crumb: '#c56a3e' },
  fish: { say: 'a fish', eat: 'fish', word: 'fish', crumb: '#8cc4ea' },
  cheese: { say: 'cheese', eat: 'cheese', word: 'cheese', crumb: '#ffc933' },
  grass: { say: 'grass', eat: 'grass', word: 'grass', crumb: '#7cc94f' },
  hay: { say: 'hay', eat: 'hay', word: 'hay', crumb: '#f2cf5b' },
  acorn: { say: 'an acorn', eat: 'acorns', word: 'acorn', crumb: '#d08a3e' },
  worm: { say: 'a worm', eat: 'worms', word: 'worm', crumb: '#f58aa5' }
};

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { ANIMAL_FRIENDS, FRIEND_HOMES, FRIEND_FOODS };
}
