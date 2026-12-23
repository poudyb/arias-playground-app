// Who wants a colour in Mix Paint's Make It. `paint` is the part that gets
// painted, as SVG path data on a 200 by 200 card; `under` is drawn before it and
// `over` after it. Lines are the same dark blue-gray everywhere.

const THING_LINE = 'stroke="#37474f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"';

const PAINT_THINGS = [
  { key: 'snail', name: 'snail',
    under: '<path d="M22 160 Q40 172 172 160 Q190 158 184 122 Q180 96 162 100 Q146 104 150 126 Q150 140 128 140 L48 142 Q28 144 22 160 Z" fill="#ffe0b2" ' + THING_LINE + '/>' +
      '<path d="M160 102 L152 72 M174 104 L184 74" fill="none" ' + THING_LINE + '/><circle cx="151" cy="68" r="6" fill="#37474f"/><circle cx="185" cy="70" r="6" fill="#37474f"/>',
    paint: 'M88 36 C122 36 144 60 144 92 C144 126 120 148 88 148 C54 148 32 124 32 92 C32 60 54 36 88 36 Z',
    over: '<path d="M88 92 C88 82 104 82 104 96 C104 112 72 112 72 90 C72 66 122 62 122 98 C122 126 78 134 58 112" fill="none" stroke="#37474f" stroke-opacity="0.55" stroke-width="6" stroke-linecap="round"/>' +
      '<circle cx="168" cy="118" r="4.5" fill="#37474f"/><path d="M164 134 Q172 140 180 132" fill="none" ' + THING_LINE + '/>' },
  { key: 'car', name: 'car',
    under: '',
    paint: 'M14 128 Q14 100 42 98 L60 66 Q66 56 80 56 L126 56 Q138 56 146 66 L166 96 Q188 98 188 122 L188 138 Q188 146 178 146 L24 146 Q14 146 14 138 Z',
    over: '<path d="M70 72 Q73 67 80 67 L98 67 L98 95 L57 95 Z M108 67 L125 67 Q132 67 137 74 L150 95 L108 95 Z" fill="#e1f5fe" ' + THING_LINE + '/>' +
      '<circle cx="54" cy="146" r="21" fill="#455a64" ' + THING_LINE + '/><circle cx="54" cy="146" r="8" fill="#eceff1"/>' +
      '<circle cx="148" cy="146" r="21" fill="#455a64" ' + THING_LINE + '/><circle cx="148" cy="146" r="8" fill="#eceff1"/>' +
      '<path d="M176 112 h10" stroke="#ffd54f" stroke-width="9" stroke-linecap="round"/><path d="M98 110 h12" ' + THING_LINE + '/>' },
  { key: 'balloon', name: 'balloon',
    under: '<path d="M100 146 Q88 160 102 172 Q114 184 98 197" fill="none" ' + THING_LINE + '/>',
    paint: 'M100 12 C142 12 162 44 160 74 C158 108 126 136 108 140 L116 152 L84 152 L92 140 C74 136 42 108 40 74 C38 44 58 12 100 12 Z',
    over: '<path d="M62 62 Q64 40 82 32" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" opacity="0.8"/>' +
      '<circle cx="84" cy="80" r="5.5" fill="#37474f"/><circle cx="118" cy="80" r="5.5" fill="#37474f"/><path d="M88 98 Q101 110 114 98" fill="none" ' + THING_LINE + '/>' },
  { key: 'butterfly', name: 'butterfly',
    under: '<path d="M96 62 Q88 34 70 30 M104 62 Q112 34 130 30" fill="none" ' + THING_LINE + '/>',
    paint: 'M96 92 C70 34 14 36 14 74 C14 104 52 114 60 112 C36 122 30 164 60 168 C84 170 94 140 97 118 Z M104 92 C130 34 186 36 186 74 C186 104 148 114 140 112 C164 122 170 164 140 168 C116 170 106 140 103 118 Z',
    over: '<circle cx="48" cy="76" r="13" fill="#fff" opacity="0.75"/><circle cx="152" cy="76" r="13" fill="#fff" opacity="0.75"/><circle cx="62" cy="142" r="9" fill="#fff" opacity="0.75"/><circle cx="138" cy="142" r="9" fill="#fff" opacity="0.75"/>' +
      '<path d="M100 58 C112 58 112 78 107 96 C107 124 104 146 100 152 C96 146 93 124 93 96 C88 78 88 58 100 58 Z" fill="#6d4c41" ' + THING_LINE + '/>' +
      '<circle cx="95" cy="72" r="3" fill="#fff"/><circle cx="105" cy="72" r="3" fill="#fff"/>' },
  { key: 'dinosaur', name: 'dinosaur',
    under: '<path d="M44 88 L50 66 L66 76 L74 54 L90 68 L102 48 L112 66" fill="#fff59d" ' + THING_LINE + '/>',
    paint: 'M10 150 C22 150 30 122 44 104 C60 82 92 70 112 78 L118 50 C122 26 146 20 164 28 C184 36 188 58 174 66 C164 72 154 70 150 72 C146 92 150 112 140 128 L142 164 L118 164 L114 142 L76 142 L74 164 L50 164 L48 138 C38 150 24 160 10 150 Z',
    over: '<circle cx="154" cy="44" r="5.5" fill="#37474f"/><path d="M178 58 Q166 60 160 56" fill="none" ' + THING_LINE + '/><path d="M54 158 h4 M64 158 h3 M122 158 h4 M132 158 h3" ' + THING_LINE + '/>' +
      '<circle cx="82" cy="102" r="7" fill="#fff" opacity="0.5"/><circle cx="104" cy="112" r="6" fill="#fff" opacity="0.5"/><circle cx="64" cy="118" r="5" fill="#fff" opacity="0.5"/>' },
  { key: 'whale', name: 'whale',
    under: '<path d="M78 56 Q76 34 58 32 M78 56 Q80 34 98 32 M78 56 L78 38" fill="none" stroke="#4fc3f7" stroke-width="7" stroke-linecap="round"/>',
    paint: 'M16 112 C16 76 48 60 80 60 C124 60 132 100 156 98 C164 96 164 82 156 70 C168 68 176 76 177 84 C182 76 192 74 198 80 C194 100 186 108 178 114 C170 146 128 166 84 164 C42 162 16 146 16 112 Z',
    over: '<path d="M19 124 C44 140 92 138 118 130 C110 150 98 160 84 162 C46 160 24 148 19 124 Z" fill="#fff" opacity="0.8"/>' +
      '<circle cx="48" cy="104" r="6" fill="#37474f"/><path d="M26 122 Q38 132 54 124" fill="none" ' + THING_LINE + '/><path d="M96 126 Q112 128 118 146 Q100 148 92 134 Z" fill="none" ' + THING_LINE + '/>' },
  { key: 'umbrella', name: 'umbrella',
    under: '<path d="M100 40 L100 160 Q100 184 118 184 Q134 184 134 168" fill="none" stroke="#8d6e63" stroke-width="10" stroke-linecap="round"/>',
    paint: 'M100 26 C150 26 188 62 190 108 Q174 92 158 108 Q144 92 129 108 Q114 92 100 108 Q86 92 71 108 Q56 92 42 108 Q26 92 10 108 C12 62 50 26 100 26 Z',
    over: '<path d="M100 26 Q72 60 71 108 M100 26 Q128 60 129 108" fill="none" stroke="#37474f" stroke-opacity="0.5" stroke-width="5"/><path d="M100 26 V12" ' + THING_LINE + '/><path d="M34 72 Q48 46 72 38" fill="none" stroke="#fff" stroke-width="8" stroke-linecap="round" opacity="0.7"/>' },
  { key: 'rocket', name: 'rocket',
    under: '<path d="M88 164 Q92 192 100 198 Q108 192 112 164 Z" fill="#ffb300" ' + THING_LINE + '/><path d="M66 112 L38 146 L42 168 L74 150 Z M134 112 L162 146 L158 168 L126 150 Z" fill="#90a4ae" ' + THING_LINE + '/>',
    paint: 'M100 8 C130 34 142 72 138 114 C136 138 130 154 124 164 L76 164 C70 154 64 138 62 114 C58 72 70 34 100 8 Z',
    over: '<circle cx="100" cy="78" r="21" fill="#e1f5fe" ' + THING_LINE + '/><path d="M88 74 Q92 64 102 64" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M66 132 H134" stroke="#37474f" stroke-opacity="0.5" stroke-width="5"/>' }
];

function paintThingSvg(thing) {
  return '<svg viewBox="0 0 200 200" aria-hidden="true">' +
    '<defs><mask id="brush-mask" maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">' +
    '<path class="brush-stroke" d="M-6 34 L206 14 L-6 64 L206 48 L-6 96 L206 82 L-6 128 L206 116 L-6 160 L206 150 L-6 190 L206 184" fill="none" stroke="#fff" stroke-width="40" stroke-linejoin="round" pathLength="100"/>' +
    '</mask></defs>' +
    thing.under +
    '<path d="' + thing.paint + '" fill="#fff"/>' +
    '<g mask="url(#brush-mask)"><path class="thing-paint" d="' + thing.paint + '"/></g>' +
    '<path d="' + thing.paint + '" fill="none" ' + THING_LINE + '/>' +
    thing.over +
    '</svg>';
}
