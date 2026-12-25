// Every game on the home page. The ones marked `below` go under the line. Above it
// they stand in the order they were made, so a new one goes last.
const ACTIVITIES = [
  {
    id: 'alphabets',
    href: 'alphabet.html',
    title: 'Learn ABCs',
    hint: 'Letters A to Z!',
    tileClass: '',
    artClasses: 'game-tile__art game-tile__art--letters',
    artHtml:
      '<span class="game-tile__art__emoji">🔤</span>' +
      '<span class="game-tile__art__emoji">✨</span>',
    sessionKey: 'ariaAlphabetSession',
    statsKey: 'ariaAlphabetStats',
    defaultStats: function() { return createModeStats('freeLetters'); }
  },
  {
    id: 'numbers',
    href: 'numbers.html',
    title: 'Learn Numbers',
    hint: '0 to 20',
    tileClass: 'game-tile--numbers',
    artClasses: 'game-tile__art game-tile__art--letters game-tile__art--numbers',
    artHtml:
      '<span class="game-tile__art__nums">' +
      '<span class="game-tile__art__n game-tile__art__n--0">0</span>' +
      '<span class="game-tile__art__n game-tile__art__n--1">1</span>' +
      '<span class="game-tile__art__n game-tile__art__n--2">2</span>' +
      '</span>',
    sessionKey: 'ariaNumbersSession',
    statsKey: 'ariaNumbersStats',
    defaultStats: function() { return createModeStats('freeNumbers'); }
  },
  {
    id: 'animals',
    href: 'animals.html',
    title: 'Learn Animals and Sounds',
    hint: 'Moos, quacks and more!',
    tileClass: 'game-tile--animals',
    artClasses: 'game-tile__art',
    artHtml: '🐄🔊🦆',
    sessionKey: 'ariaAnimalsSession',
    statsKey: 'ariaAnimalsStats',
    defaultStats: function() { return createModeStats('freeAnimals'); }
  },
  {
    id: 'shapes',
    href: 'shapes.html',
    title: 'Learn Shapes and Colors',
    hint: 'Circles, squares, and more!',
    tileClass: 'game-tile--shapes',
    artClasses: 'game-tile__art game-tile__art--shapes-icons',
    artHtml:
      '<span class="game-tile__art__shape">🔴</span>' +
      '<span class="game-tile__art__shape">🟦</span>' +
      '<span class="game-tile__art__shape">⭐</span>',
    sessionKey: 'ariaShapesSession',
    statsKey: 'ariaShapesStats',
    defaultStats: function() { return createModeStats('freeShapes'); }
  },
  {
    id: 'colors',
    href: 'colors.html',
    title: 'Learn Colors',
    hint: 'Red, blue, yellow and more!',
    tileClass: 'game-tile--colors',
    artClasses: 'game-tile__art game-tile__art--colors-dots',
    artHtml:
      '<span class="game-tile__art__dot game-tile__art__dot--red"></span>' +
      '<span class="game-tile__art__dot game-tile__art__dot--blue"></span>' +
      '<span class="game-tile__art__dot game-tile__art__dot--yellow"></span>' +
      '<span class="game-tile__art__dot game-tile__art__dot--green"></span>',
    sessionKey: 'ariaColorsSession',
    statsKey: 'ariaColorsStats',
    defaultStats: function() { return createModeStats('freeColors'); }
  },
  {
    id: 'same-as',
    href: 'same-as.html',
    title: 'Same As',
    hint: 'Pick the one that matches!',
    tileClass: 'game-tile--same',
    artClasses: 'game-tile__art game-tile__art--same-pair',
    artHtml:
      '<span class="game-tile__art__same-icon">🐸</span>' +
      '<span class="game-tile__art__same-icon">🟰</span>' +
      '<span class="game-tile__art__same-icon">🐸</span>',
    sessionKey: 'ariaSameAsSession',
    statsKey: 'ariaSameAsStats',
    defaultStats: function() { return createSameAsStats(); }
  },
  {
    id: 'clock',
    href: 'clock.html',
    title: 'Clock',
    hint: 'Watch the time tick!',
    tileClass: 'game-tile--clock',
    artClasses: 'game-tile__art game-tile__art--clock-digits',
    artHtml:
      '<span class="game-tile__art__digit">10</span>' +
      '<span class="game-tile__art__digit game-tile__art__digit--colon">:</span>' +
      '<span class="game-tile__art__digit">30</span>',
    sessionKey: 'ariaClockSession',
    statsKey: 'ariaClockStats',
    defaultStats: function() { return createClockStats(); }
  },
  {
    id: 'spelling',
    href: 'spelling.html',
    title: 'Spelling',
    hint: 'Spell three-letter words!',
    tileClass: 'game-tile--spelling',
    artClasses: 'game-tile__art game-tile__art--letters',
    artHtml:
      '<span class="game-tile__art__emoji">🔤</span>' +
      '<span class="game-tile__art__emoji">✏️</span>' +
      '<span class="game-tile__art__emoji">🐝</span>',
    sessionKey: 'ariaSpellingSession',
    statsKey: 'ariaSpellingStats',
    defaultStats: function() { return createSpellingStats(); }
  },
  {
    id: 'memory',
    href: 'memory.html',
    title: 'Memory',
    hint: 'Find the pairs!',
    tileClass: 'game-tile--memory',
    artClasses: 'game-tile__art game-tile__art--memory',
    artHtml:
      '<span class="game-tile__art__card">🐱</span>' +
      '<span class="game-tile__art__card game-tile__art__card--back"></span>' +
      '<span class="game-tile__art__card">🐱</span>',
    sessionKey: 'ariaMemorySession',
    statsKey: 'ariaMemoryStats',
    defaultStats: function() { return createMemoryStats(); }
  },
  {
    id: 'calculator',
    href: 'calculator.html',
    title: 'Calculator',
    hint: 'Plus and minus!',
    tileClass: 'game-tile--calc',
    artClasses: 'game-tile__art game-tile__art--calc',
    artHtml:
      '<span class="game-tile__art__calc-screen">' +
      '<span class="game-tile__art__calc-a">3</span>' +
      '<span class="game-tile__art__calc-op">+</span>' +
      '<span class="game-tile__art__calc-b">2</span>' +
      '</span>',
    sessionKey: 'ariaCalcSession',
    statsKey: 'ariaCalcStats',
    defaultStats: function() { return createCalcStats(); }
  },
  {
    id: 'walk',
    href: 'walk.html',
    title: 'Walk and Jump',
    hint: 'Walk to a friend!',
    tileClass: 'game-tile--walk',
    artClasses: 'game-tile__art game-tile__art--walk',
    artHtml: '🐱➡️🐶',
    sessionKey: 'ariaWalkSession',
    statsKey: 'ariaWalkStats',
    defaultStats: function() { return createWalkStats(); }
  },
  {
    id: 'maze',
    href: 'maze.html',
    title: 'Garden Maze',
    hint: 'Find the way round!',
    tileClass: 'game-tile--maze',
    artClasses: 'game-tile__art game-tile__art--maze',
    artHtml: '🐱🌳🐶',
    sessionKey: 'ariaMazeSession',
    statsKey: 'ariaMazeStats',
    defaultStats: function() { return createMazeStats(); }
  },
  {
    id: 'write',
    href: 'write.html',
    title: 'Write Letters',
    hint: 'Pick a marker and draw!',
    tileClass: 'game-tile--write',
    artClasses: 'game-tile__art game-tile__art--puzzle',
    artHtml:
      '<svg viewBox="0 0 120 92" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M46 16 L22 78 M46 16 L70 78 M32 57 L60 57" stroke="#263238" stroke-width="23"/>' +
      '<path d="M46 16 L22 78 M46 16 L70 78 M32 57 L60 57" stroke="#fff" stroke-width="17"/>' +
      '<path d="M46 15 C43 26 39 34 36 42 C33 52 26 62 23 77" stroke="#e53935" stroke-width="5.5"/>' +
      '<path d="M46 15 C51 25 52 32 56 41 C59 46 60 50 62 54" stroke="#e53935" stroke-width="5.5"/>' +
      '<g stroke="#263238" stroke-width="2.6"><path d="M62 54 L66 44 L73 49 Z" fill="#e53935"/>' +
      '<path d="M66 44 L68 36 L82 46 L73 49 Z" fill="#fff"/><path d="M68 36 L90 6 L104 16 L82 46 Z" fill="#e53935"/></g>' +
      '<path d="M76 34 L92 12" stroke="#fff" stroke-width="3" opacity="0.5"/></svg>',
    sessionKey: 'ariaWritingSession',
    statsKey: 'ariaWritingStats',
    defaultStats: function() { return createWritingStats(); }
  },
  {
    id: 'fishing',
    below: true,
    href: 'fishing.html',
    title: 'Go Fishing',
    hint: 'What will you catch?',
    tileClass: 'game-tile--fishing',
    artClasses: 'game-tile__art game-tile__art--puzzle',
    artHtml:
      '<svg viewBox="0 0 120 92" stroke="#263238" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M44 8 C62 2 80 4 84 14 L84 40" fill="none" stroke="#fff" stroke-width="3"/>' +
      '<path d="M84 34 L84 46 A6 6 0 0 1 72 46" fill="none" stroke="#263238" stroke-width="5.5"/><path d="M84 34 L84 46 A6 6 0 0 1 72 46" fill="none" stroke="#eceff1" stroke-width="2.6"/>' +
      '<circle cx="84" cy="28" r="6.5" fill="#fff"/><path d="M77.5 28 A6.5 6.5 0 0 1 90.5 28 Z" fill="#e53935"/>' +
      '<path d="M22 58 C14 48 6 46 3 42 C5 54 5 66 3 78 C8 74 16 70 22 64 Z" fill="#d9730a"/>' +
      '<path d="M34 46 C38 34 54 34 58 42 Z" fill="#d9730a"/>' +
      '<path d="M20 61 C28 40 60 36 72 58 C64 84 30 82 20 61 Z" fill="#fb8c00"/>' +
      '<path d="M34 47 C30 56 30 66 35 75 L41 77 C36 66 36 54 40 44 Z M49 41.5 C46 54 46 68 49 78.5 L55 77 C52 66 52 54 55 42 Z" fill="#fff3e0" stroke="none"/>' +
      '<path d="M20 61 C28 40 60 36 72 58 C64 84 30 82 20 61 Z" fill="none"/>' +
      '<circle cx="62" cy="55" r="4.6" fill="#fff" stroke-width="2"/><circle cx="63.5" cy="55" r="2.3" fill="#263238" stroke="none"/><path d="M69 64 C67 68 63 68 61 66" fill="none"/>' +
      '<g fill="none" stroke="#fff" stroke-width="2"><circle cx="100" cy="66" r="5"/><circle cx="108" cy="52" r="3.5"/><circle cx="96" cy="80" r="3"/></g></svg>',
    sessionKey: 'ariaFishingSession',
    statsKey: 'ariaFishingStats',
    defaultStats: function() { return createFishingStats(); }
  },
  {
    id: 'animal-friends',
    below: true,
    href: 'animal-friends.html',
    title: 'Animal Friends',
    hint: 'Homes, food and babies!',
    tileClass: 'game-tile--friends',
    artClasses: 'game-tile__art game-tile__art--puzzle',
    artHtml:
      '<svg viewBox="0 0 132 92" stroke="#5d4037" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">' +
      '<path d="M22 34 C10 24 2 28 0 38 C8 46 18 46 24 42 Z M78 34 C90 24 98 28 100 38 C92 46 82 46 76 42 Z" fill="#fffaf0"/>' +
      '<path d="M30 20 C28 8 24 6 21 4 C36 2 40 10 41 18 Z M70 20 C72 8 76 6 79 4 C64 2 60 10 59 18 Z" fill="#ffe082"/>' +
      '<ellipse cx="50" cy="46" rx="33" ry="31" fill="#fffaf0"/>' +
      '<path d="M25 26 C36 14 48 18 46 32 C44 46 30 54 18.5 50 C16 40 19 32 25 26 Z" fill="#4e342e" stroke="none"/><ellipse cx="50" cy="46" rx="33" ry="31" fill="none"/>' +
      '<ellipse cx="50" cy="61" rx="23" ry="14" fill="#f8a9b8"/><path d="M41 57 L41 60 M59 57 L59 60" stroke-width="4.5"/><path d="M43 67 C46 71 54 71 57 67" fill="none"/>' +
      '<g fill="#2b1d16" stroke="none"><ellipse cx="37" cy="40" rx="4.6" ry="5.6"/><ellipse cx="63" cy="40" rx="4.6" ry="5.6"/></g><g fill="#fff" stroke="none"><circle cx="35.4" cy="37.6" r="2"/><circle cx="61.4" cy="37.6" r="2"/></g>' +
      '<path d="M89 62 C82 56 77 58 76 64 C81 69 87 69 90 67 Z M119 62 C126 56 131 58 132 64 C127 69 121 69 118 67 Z" fill="#fff3e0"/>' +
      '<ellipse cx="104" cy="70" rx="20" ry="19" fill="#fff3e0"/><path d="M90 57 C96 51 103 53 102 62 C101 70 92 74 84.6 71 C84 66 86 61 90 57 Z" fill="#a1674a" stroke="none"/><ellipse cx="104" cy="70" rx="20" ry="19" fill="none"/>' +
      '<ellipse cx="104" cy="79" rx="13.5" ry="8.5" fill="#f8a9b8"/><path d="M99 77 L99 78.5 M109 77 L109 78.5" stroke-width="3.4"/>' +
      '<g fill="#2b1d16" stroke="none"><ellipse cx="96" cy="66" rx="3.6" ry="4.4"/><ellipse cx="112" cy="66" rx="3.6" ry="4.4"/></g><g fill="#fff" stroke="none"><circle cx="94.8" cy="64.2" r="1.6"/><circle cx="110.8" cy="64.2" r="1.6"/></g></svg>',
    sessionKey: 'ariaFriendsSession',
    statsKey: 'ariaFriendsStats',
    defaultStats: function() { return createFriendsStats(); }
  },
  {
    id: 'paint',
    below: true,
    href: 'paint.html',
    title: 'Mix Paint',
    hint: 'Pour, swirl and stir!',
    tileClass: 'game-tile--paint',
    artClasses: 'game-tile__art game-tile__art--paint',
    artHtml:
      '<svg viewBox="0 0 160 100">' +
      '<path d="M14 38 C18 78 44 94 80 94 S142 78 146 38 Z" fill="#fffaf0"/>' +
      '<ellipse cx="80" cy="38" rx="68" ry="30" fill="#fffaf0"/>' +
      '<ellipse cx="80" cy="40" rx="58" ry="23" fill="#1e88e5"/>' +
      '<path d="M24 34 C34 14 92 12 118 26 C142 40 108 58 84 54 C62 50 66 36 82 37 C96 38 92 47 84 46 C100 50 112 38 92 31 C66 22 42 38 60 53 C40 56 20 48 24 34 Z" fill="#ffd600"/>' +
      '<path d="M30 48 C46 62 100 68 130 48 C112 66 48 68 30 48 Z" fill="#43a047"/>' +
      '<path d="M42 28 L56 23 L58 30 L45 35 Z" fill="#fff" opacity="0.7"/>' +
      '</svg>',
    sessionKey: 'ariaPaintSession',
    statsKey: 'ariaPaintStats',
    defaultStats: function() { return createPaintStats(); }
  },
  {
    id: 'tangram',
    below: true,
    href: 'tangram.html',
    title: 'Tangrams',
    hint: 'Build it, then wake it up!',
    tileClass: 'game-tile--tangram',
    artClasses: 'game-tile__art game-tile__art--puzzle',
    artHtml:
      '<svg viewBox="-60 -44 112 88" stroke="#fff" stroke-width="2" stroke-linejoin="round">' +
      '<path d="M-28 0 L0 -28 L0 28 Z" fill="#ef5350"/><path d="M28 0 L0 28 L0 -28 Z" fill="#42a5f5"/>' +
      '<path d="M-28 0 L-48 20 L-48 -20 Z" fill="#ab47bc"/><path d="M0 -28 L-14 -14 L-42 -14 L-28 -28 Z" fill="#26c6da"/>' +
      '<path d="M0 28 L-14 14 L-28 28 Z" fill="#66bb6a"/><path d="M-14 14 L-28 28 L-42 14 Z" fill="#ffca28"/>' +
      '<circle cx="14" cy="-6" r="5" fill="#fff" stroke="#263238"/><circle cx="15" cy="-6" r="2.6" fill="#263238" stroke="none"/></svg>',
    sessionKey: 'ariaTangramSession',
    statsKey: 'ariaTangramStats',
    defaultStats: function() { return createTangramStats(); }
  },
  {
    id: 'dots',
    below: true,
    href: 'dots.html',
    title: 'Connect the Dots',
    hint: 'What will it be?',
    tileClass: 'game-tile--dots',
    artClasses: 'game-tile__art game-tile__art--puzzle',
    artHtml:
      '<svg viewBox="-8 -6 126 100" fill="none" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M94 58 C94 36 72 27 52 31 C38 34 30 43 24 46 C21 37 14 31 5 29" stroke="#fff" stroke-width="10"/>' +
      '<path d="M94 58 C94 36 72 27 52 31" stroke="#ff7043" stroke-width="6"/><path d="M52 31 C38 34 30 43 24 46" stroke="#ffca28" stroke-width="6"/>' +
      '<path d="M24 46 C21 37 14 31 5 29" stroke="#66bb6a" stroke-width="6"/>' +
      '<g fill="#fff" stroke="#4527a0" stroke-width="3"><circle cx="94" cy="58" r="5.5"/><circle cx="52" cy="31" r="5.5"/><circle cx="24" cy="46" r="5.5"/>' +
      '<circle cx="5" cy="29" r="5.5"/><circle cx="4" cy="68" r="5.5"/><circle cx="50" cy="81" r="5.5"/></g>' +
      '<g fill="currentColor" font-family="Andika, sans-serif" font-weight="700" font-size="20" text-anchor="middle">' +
      '<text x="109" y="65">1</text><text x="55" y="20">2</text><text x="35" y="64">3</text><text x="6" y="17">4</text></g></svg>',
    sessionKey: 'ariaDotsSession',
    statsKey: 'ariaDotsStats',
    defaultStats: function() { return createDotsStats(); }
  }
];
