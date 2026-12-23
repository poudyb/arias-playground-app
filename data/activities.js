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
    id: 'paint',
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
  }
];
