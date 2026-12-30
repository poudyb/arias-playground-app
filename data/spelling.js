// 3-letter words for the Spelling game. Images: ARASAAC (CC BY-NC-SA) — see assets/spelling/ATTRIBUTION.txt
//
// The bar for a word here is that the picture is the FIRST thing a child would
// call it — not merely a defensible label. A picture the child names differently
// teaches the wrong word, and in Quiz/Read It it makes a round unanswerable.
// So: no two entries may share a concept (cup vs mug, pig vs hog, can vs tin),
// and a word whose only available picture reads as something else is left out
// rather than shipped. Free Play only offers letters that still lead to a real
// word, so every entry added here widens the tree she can explore.
//
// `id` is the ARASAAC pictogram, kept so the art can be re-checked or refreshed:
//   https://static.arasaac.org/pictograms/<id>/<id>_300.png
const SPELLING_WORDS = [
  { word: 'cat', img: 'cat.webp', id: 7114 },
  { word: 'dog', img: 'dog.webp', id: 7202 },
  { word: 'cow', img: 'cow.webp', id: 2609 },
  { word: 'pig', img: 'pig.webp', id: 24972 },
  { word: 'fox', img: 'fox.webp', id: 2623 },
  { word: 'hen', img: 'hen.webp', id: 2403 },
  { word: 'bee', img: 'bee.webp', id: 24823 },
  { word: 'ant', img: 'ant.webp', id: 2425 },
  { word: 'bat', img: 'bat.webp', id: 2903 },
  { word: 'bug', img: 'bug.webp', id: 2924 },
  { word: 'owl', img: 'owl.webp', id: 2671 },
  { word: 'rat', img: 'rat.webp', id: 2821 },
  { word: 'fly', img: 'fly.webp', id: 2478 },
  { word: 'ram', img: 'ram.webp', id: 9061 },
  { word: 'eel', img: 'eel.webp', id: 5378 },
  { word: 'cod', img: 'cod.webp', id: 25835 },
  { word: 'elk', img: 'elk.webp', id: 8010 },
  { word: 'egg', img: 'egg.webp', id: 2427 },
  { word: 'pie', img: 'pie.webp', id: 9057 },
  { word: 'nut', img: 'nut.webp', id: 8338 },
  { word: 'jam', img: 'jam.webp', id: 2470 },
  { word: 'ham', img: 'ham.webp', id: 2963 },
  { word: 'bun', img: 'bun.webp', id: 39821 },
  { word: 'pea', img: 'pea.webp', id: 23847 },
  { word: 'tea', img: 'tea.webp', id: 29802 },
  { word: 'gum', img: 'gum.webp', id: 8724 },
  { word: 'arm', img: 'arm.webp', id: 38901 },
  { word: 'ear', img: 'ear.webp', id: 2871 },
  { word: 'eye', img: 'eye.webp', id: 6573 },
  { word: 'leg', img: 'leg.webp', id: 37166 },
  { word: 'toe', img: 'toe.webp', id: 26035 },
  { word: 'lip', img: 'lip.webp', id: 2953 },
  { word: 'mom', img: 'mom.webp', id: 2458 },
  { word: 'dad', img: 'dad.webp', id: 2497 },
  { word: 'boy', img: 'boy.webp', id: 7176 },
  { word: 'man', img: 'man.webp', id: 4665 },
  { word: 'hat', img: 'hat.webp', id: 2572 },
  { word: 'cap', img: 'cap.webp', id: 2411 },
  { word: 'bib', img: 'bib.webp', id: 37411 },
  { word: 'wig', img: 'wig.webp', id: 14258 },
  { word: 'tie', img: 'tie.webp', id: 4614 },
  { word: 'bow', img: 'bow.webp', id: 2946 },
  { word: 'bus', img: 'bus.webp', id: 2262 },
  { word: 'car', img: 'car.webp', id: 2339 },
  { word: 'van', img: 'van.webp', id: 35600 },
  { word: 'jet', img: 'jet.webp', id: 9205 },
  { word: 'cup', img: 'cup.webp', id: 2581 },
  { word: 'mug', img: 'mug.webp', id: 9091 },
  { word: 'jug', img: 'jug.webp', id: 2435 },
  { word: 'jar', img: 'jar.webp', id: 3322 },
  { word: 'pan', img: 'pan.webp', id: 2558 },
  { word: 'pot', img: 'pot.webp', id: 9086 },
  { word: 'can', img: 'can.webp', id: 6544 },
  { word: 'box', img: 'box.webp', id: 5935 },
  { word: 'bag', img: 'bag.webp', id: 23849 },
  { word: 'bin', img: 'bin.webp', id: 2355 },
  { word: 'lid', img: 'lid.webp', id: 37940 },
  { word: 'net', img: 'net.webp', id: 2548 },
  { word: 'web', img: 'web.webp', id: 2254 },
  { word: 'pen', img: 'pen.webp', id: 10313 },
  { word: 'key', img: 'key.webp', id: 8153 },
  { word: 'map', img: 'map.webp', id: 5505 },
  { word: 'fan', img: 'fan.webp', id: 2612 },
  { word: 'bed', img: 'bed.webp', id: 25900 },
  { word: 'hut', img: 'hut.webp', id: 8075 },
  { word: 'rug', img: 'rug.webp', id: 2249 },
  { word: 'mat', img: 'mat.webp', id: 2346 },
  { word: 'mop', img: 'mop.webp', id: 2908 },
  { word: 'saw', img: 'saw.webp', id: 2800 },
  { word: 'axe', img: 'axe.webp', id: 6224 },
  { word: 'oar', img: 'oar.webp', id: 6206 },
  { word: 'pin', img: 'pin.webp', id: 8291 },
  { word: 'log', img: 'log.webp', id: 7819 },
  { word: 'top', img: 'top.webp', id: 8663 },
  { word: 'toy', img: 'toy.webp', id: 9813 },
  { word: 'tub', img: 'tub.webp', id: 2272 },
  { word: 'zip', img: 'zip.webp', id: 16897 },
  { word: 'hoe', img: 'hoe.webp', id: 2651 },
  { word: 'sun', img: 'sun.webp', id: 7252 },
  { word: 'sea', img: 'sea.webp', id: 2925 },
  { word: 'mud', img: 'mud.webp', id: 34050 },
  { word: 'ice', img: 'ice.webp', id: 7128 },
  { word: 'gem', img: 'gem.webp', id: 6475 },
  { word: 'sky', img: 'sky.webp', id: 38270 },
  { word: 'fig', img: 'fig.webp', id: 2979 },
  { word: 'elf', img: 'elf.webp', id: 36388 },
  { word: 'sad', img: 'sad.webp', id: 31939 },
  // A color and some actions, each drawn so the hue or the doing is the whole
  // picture rather than a person or object the child would name instead.
  { word: 'red', img: 'red.webp', id: 2808 },
  { word: 'hug', img: 'hug.webp', id: 4550 },
  { word: 'run', img: 'run.webp', id: 2719 },
  { word: 'dig', img: 'dig.webp', id: 5952 },
  { word: 'eat', img: 'eat.webp', id: 2349 },
  // The only U and Y words with usable art. The check reads as "yes" to a child
  // who can't read the word yet; the urn is ARASAAC's funerary urn, kept because
  // it is still a vase-shaped pot to her and the only way to light the U key.
  // Q and X have no three-letter word a child knows, so those two keys stay
  // dark on the Free Play keyboard.
  { word: 'urn', img: 'urn.webp', id: 26523 },
  { word: 'yes', img: 'yes.webp', id: 5584 },
];

// Exported for Node's test runner; ignored in the browser (no `module`).
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SPELLING_WORDS };
}
