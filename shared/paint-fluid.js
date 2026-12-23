// The moving paint in Mix Paint's bowl, worked out on the graphics chip.
//
// It is a small fluid simulation. Everything happens on a round pool one unit in
// radius, whatever size the pool is on screen:
//
//   velocity   how the paint is moving. The spoon drags it along, the pour pushes
//              it aside, and after every step it is made to flow round things
//              instead of piling up (the pressure passes).
//   dye        what the paint is: the share of red, yellow, blue and white at
//              every point (black is the rest). It is carried by the velocity, so
//              two paints fold into stripes and swirls before they blend.
//   waves      the height of the surface: ripples from the stream, a wake behind
//              the spoon. Only the shine and the edge use it.
//
// Pouring makes room: paint comes out of a spot, and everything already there is
// pushed outward and squeezed to fit, so the shares stay right as it fills.
//
// createPaintFluid(canvas) returns null when the device can't do this; the page
// then uses createFlatPaint, which has the same functions and a plain surface.

const FLUID_MARGIN = 1.05;
// Finest first. `sharp` is the most screen pixels worth drawing per CSS pixel;
// `every` is how many frames share one drawing.
const FLUID_SIZES = [
  { dye: 640, flow: 128, wave: 160, solves: 16, sharp: 2, every: 1 },
  { dye: 448, flow: 96, wave: 128, solves: 12, sharp: 1.5, every: 1 },
  { dye: 256, flow: 64, wave: 96, solves: 10, sharp: 1, every: 1 },
  { dye: 128, flow: 48, wave: 64, solves: 6, sharp: 0.5, every: 2 }
];

const FLUID_VERTEX =
  'attribute vec2 a; varying vec2 uv; void main() { uv = a * 0.5 + 0.5; gl_Position = vec4(a, 0.0, 1.0); }';

const FLUID_HEAD =
  'precision highp float; varying vec2 uv;\n' +
  'const float M = ' + FLUID_MARGIN.toFixed(3) + ';\n' +
  'vec2 toPool(vec2 u) { return (u * 2.0 - 1.0) * M; }\n' +
  'vec2 toUv(vec2 p) { return p / (2.0 * M) + 0.5; }\n';

const FLUID_SHADERS = {
  copy: 'uniform sampler2D from; void main() { gl_FragColor = texture2D(from, uv); }',

  curl:
    'uniform sampler2D velocity; uniform vec2 px;\n' +
    'void main() {\n' +
    '  float l = texture2D(velocity, uv - vec2(px.x, 0.0)).y, r = texture2D(velocity, uv + vec2(px.x, 0.0)).y;\n' +
    '  float b = texture2D(velocity, uv - vec2(0.0, px.y)).x, t = texture2D(velocity, uv + vec2(0.0, px.y)).x;\n' +
    '  gl_FragColor = vec4((r - l - t + b) / (4.0 * M * px.x), 0.0, 0.0, 1.0);\n' +
    '}',

  // Moves the velocity along itself, then adds what pushes the paint about.
  flow:
    'uniform sampler2D velocity, curl; uniform vec2 px; uniform float dt, drag, drain, confine;\n' +
    'uniform vec4 spoon; uniform vec2 spoonSpeed;\n' +
    'void main() {\n' +
    '  vec2 p = toPool(uv);\n' +
    '  float d = length(p);\n' +
    '  if (d > 1.0) { gl_FragColor = vec4(0.0); return; }\n' +
    '  vec2 v = texture2D(velocity, uv - dt * texture2D(velocity, uv).xy / (2.0 * M)).xy;\n' +
    '  v *= exp(-drag * dt);\n' +
    '  float cl = abs(texture2D(curl, uv - vec2(px.x, 0.0)).x), cr = abs(texture2D(curl, uv + vec2(px.x, 0.0)).x);\n' +
    '  float cb = abs(texture2D(curl, uv - vec2(0.0, px.y)).x), ct = abs(texture2D(curl, uv + vec2(0.0, px.y)).x);\n' +
    '  vec2 g = vec2(cr - cl, ct - cb); g /= length(g) + 0.0001;\n' +
    '  v += confine * dt * px.x * texture2D(curl, uv).x * vec2(g.y, -g.x);\n' +
    '  vec2 round = vec2(-p.y, p.x);\n' +
    '  v += drain * dt * (round / (d * d + 0.05) * 0.5 - p * 1.4);\n' +
    '  vec2 s = p - spoon.xy;\n' +
    '  v = mix(v, spoonSpeed, spoon.w * exp(-dot(s, s) / (spoon.z * spoon.z)));\n' +
    '  vec2 n = p / max(d, 0.001);\n' +
    '  v -= n * max(dot(v, n), 0.0) * smoothstep(0.88, 1.0, d);\n' +
    '  v *= 1.0 - 0.35 * smoothstep(0.9, 1.0, d);\n' +
    '  gl_FragColor = vec4(clamp(v, -9.0, 9.0), 0.0, 1.0);\n' +
    '}',

  divergence:
    'uniform sampler2D velocity; uniform vec2 px; uniform vec4 pour;\n' +
    'void main() {\n' +
    '  vec2 p = toPool(uv);\n' +
    '  if (length(p) > 1.0) { gl_FragColor = vec4(0.0); return; }\n' +
    '  float l = texture2D(velocity, uv - vec2(px.x, 0.0)).x, r = texture2D(velocity, uv + vec2(px.x, 0.0)).x;\n' +
    '  float b = texture2D(velocity, uv - vec2(0.0, px.y)).y, t = texture2D(velocity, uv + vec2(0.0, px.y)).y;\n' +
    '  vec2 s = p - pour.xy; float a2 = pour.z * pour.z;\n' +
    '  float source = pour.w * (exp(-dot(s, s) / a2) / a2 - 1.0);\n' +
    '  gl_FragColor = vec4((r - l + t - b) / (4.0 * M * px.x) - source, 0.0, 0.0, 1.0);\n' +
    '}',

  pressure:
    'uniform sampler2D pressure, divergence; uniform vec2 px;\n' +
    'float at(vec2 o, float c) { vec2 u = uv + o * px; return length(toPool(u)) > 1.0 ? c : texture2D(pressure, u).x; }\n' +
    'void main() {\n' +
    '  if (length(toPool(uv)) > 1.0) { gl_FragColor = vec4(0.0); return; }\n' +
    '  float c = texture2D(pressure, uv).x, h = 2.0 * M * px.x;\n' +
    '  float sum = at(vec2(-1.0, 0.0), c) + at(vec2(1.0, 0.0), c) + at(vec2(0.0, -1.0), c) + at(vec2(0.0, 1.0), c);\n' +
    '  gl_FragColor = vec4((sum - h * h * texture2D(divergence, uv).x) * 0.25, 0.0, 0.0, 1.0);\n' +
    '}',

  project:
    'uniform sampler2D pressure, velocity; uniform vec2 px;\n' +
    'float at(vec2 o, float c) { vec2 u = uv + o * px; return length(toPool(u)) > 1.0 ? c : texture2D(pressure, u).x; }\n' +
    'void main() {\n' +
    '  if (length(toPool(uv)) > 1.0) { gl_FragColor = vec4(0.0); return; }\n' +
    '  float c = texture2D(pressure, uv).x;\n' +
    '  vec2 g = vec2(at(vec2(1.0, 0.0), c) - at(vec2(-1.0, 0.0), c), at(vec2(0.0, 1.0), c) - at(vec2(0.0, -1.0), c));\n' +
    '  gl_FragColor = vec4(texture2D(velocity, uv).xy - g / (4.0 * M * px.x), 0.0, 1.0);\n' +
    '}',

  dye:
    'uniform sampler2D velocity, dye; uniform float dt, blend; uniform vec4 pour, paint, average;\n' +
    // Right at the edge the paint only slides along the bowl. Reading the speed a
    // little way in keeps the velocity's coarse squares from showing there.
    'vec2 moving(vec2 p) {\n' +
    '  float d = length(p); vec2 n = p / max(d, 0.001);\n' +
    '  vec2 v = texture2D(velocity, toUv(n * min(d, 0.95))).xy;\n' +
    '  return v - n * dot(v, n) * smoothstep(0.9, 1.0, d);\n' +
    '}\n' +
    'void main() {\n' +
    '  vec2 p = toPool(uv);\n' +
    '  vec2 v = moving(p);\n' +
    '  v = moving(p - 0.5 * dt * v);\n' +
    '  vec2 from = p - dt * v;\n' +
    '  from /= max(1.0, length(from) / 0.992);\n' +
    '  vec4 c = texture2D(dye, toUv(from));\n' +
    '  vec2 s = p - pour.xy; float a2 = pour.z * pour.z;\n' +
    '  c = mix(c, paint, 1.0 - exp(-dt * 1.3 * pour.w * exp(-dot(s, s) / a2) / a2));\n' +
    '  gl_FragColor = mix(c, average, blend);\n' +
    '}',

  waves:
    'uniform sampler2D waves; uniform vec2 px; uniform float dt; uniform vec4 drop, spoon; uniform vec2 spoonSpeed;\n' +
    'float at(vec2 o, float c) { vec2 u = uv + o * px; return length(toPool(u)) > 1.0 ? c : texture2D(waves, u).x; }\n' +
    'void main() {\n' +
    '  vec2 p = toPool(uv);\n' +
    '  if (length(p) > 1.0) { gl_FragColor = vec4(0.0); return; }\n' +
    '  vec2 w = texture2D(waves, uv).xy; float h = 2.0 * M * px.x;\n' +
    '  float around = at(vec2(-1.0, 0.0), w.x) + at(vec2(1.0, 0.0), w.x) + at(vec2(0.0, -1.0), w.x) + at(vec2(0.0, 1.0), w.x) - 4.0 * w.x;\n' +
    '  w.y += dt * (around / (h * h) - 2.0 * w.x);\n' +
    '  w.y *= exp(-1.9 * dt);\n' +
    '  vec2 s = p - drop.xy; w.y += drop.w * exp(-dot(s, s) / (drop.z * drop.z));\n' +
    '  vec2 q = p - spoon.xy; w.y += spoon.w * dt * 5.0 * dot(spoonSpeed, q) / spoon.z * exp(-dot(q, q) / (spoon.z * spoon.z));\n' +
    '  w.x = clamp(w.x + dt * w.y, -1.0, 1.0);\n' +
    '  gl_FragColor = vec4(w, 0.0, 1.0);\n' +
    '}',

  color:
    'uniform sampler2D dye;\n' + paintGlsl() +
    'void main() {\n' +
    '  vec3 light = clamp(paintLight(texture2D(dye, uv)), 0.0, 1.0);\n' +
    '  vec3 shown = mix(light * 12.92, 1.055 * pow(max(light, 0.00001), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, light));\n' +
    '  gl_FragColor = vec4(shown, dot(light, vec3(0.3, 0.55, 0.15)));\n' +
    '}',

  // The surface as she sees it: tipped by the slosh, bumped by the waves, with a
  // window shining in it.
  show:
    'uniform sampler2D color, waves; uniform vec2 px, wavePx, middle, radius, tip; uniform float fill, dim;\n' +
    'float window(vec2 q) {\n' +
    '  vec2 a = abs(q) - vec2(0.17, 0.12);\n' +
    '  float pane = 1.0 - smoothstep(-0.015, 0.02, max(a.x, a.y));\n' +
    '  return pane * smoothstep(0.004, 0.016, abs(q.x)) * smoothstep(0.004, 0.016, abs(q.y));\n' +
    '}\n' +
    'void main() {\n' +
    '  vec2 at = (uv - middle) / radius;\n' +
    '  at.y -= dot(at, tip);\n' +
    '  vec2 p = at / max(fill, 0.0001);\n' +
    '  float d = length(p);\n' +
    '  vec2 rim = p / max(d, 0.001) * min(d, 0.97);\n' +
    '  float height = texture2D(waves, toUv(rim)).x;\n' +
    '  float edge = 1.0 + 0.07 * height;\n' +
    '  float soft = 0.012 / max(fill, 0.05);\n' +
    '  float alpha = 1.0 - smoothstep(edge - soft, edge, d);\n' +
    '  if (alpha <= 0.0) { gl_FragColor = vec4(0.0); return; }\n' +
    '  vec2 u = toUv(rim);\n' +
    '  vec4 c = texture2D(color, u);\n' +
    '  float bx = texture2D(color, u + vec2(px.x * 1.5, 0.0)).a - texture2D(color, u - vec2(px.x * 1.5, 0.0)).a;\n' +
    '  float by = texture2D(color, u + vec2(0.0, px.y * 1.5)).a - texture2D(color, u - vec2(0.0, px.y * 1.5)).a;\n' +
    '  float wx = texture2D(waves, u + vec2(wavePx.x, 0.0)).x - texture2D(waves, u - vec2(wavePx.x, 0.0)).x;\n' +
    '  float wy = texture2D(waves, u + vec2(0.0, wavePx.y)).x - texture2D(waves, u - vec2(0.0, wavePx.y)).x;\n' +
    '  vec2 slope = vec2(wx, wy) * 5.5 + vec2(bx, by) * 0.9;\n' +
    '  float lip = smoothstep(0.9, 1.0, d / edge);\n' +
    '  slope += p * lip * lip * 0.9;\n' +
    '  float shade = 1.0 + 0.42 * dot(slope, vec2(0.6, -0.8)) - 0.2 * lip;\n' +
    '  vec3 paint = c.rgb * clamp(shade, 0.45, 1.5);\n' +
    '  vec2 mirror = p * 0.62 + slope * 0.55;\n' +
    '  float shine = window((mirror - vec2(-0.25, 0.34)) * mat2(0.97, 0.22, -0.22, 0.97));\n' +
    '  float sheen = smoothstep(0.35, 1.05, p.y + slope.y * 0.5) * 0.16;\n' +
    '  float glint = pow(max(0.0, 1.0 - length(slope - vec2(-0.42, 0.5)) * 1.3), 6.0) * 0.55;\n' +
    '  paint += (shine * 0.5 + sheen + glint) * (1.0 - 0.45 * c.a);\n' +
    '  gl_FragColor = vec4(paint * dim * alpha, alpha);\n' +
    '}'
};

function createPaintFluid(canvas, startAt) {
  const gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
  if (!gl) return null;

  let programs = null;
  let targets = null;
  let quality = Math.max(0, Math.min(FLUID_SIZES.length - 1, Math.floor(startAt) || 0));
  let halfFloat = 0;
  let lost = false;

  function build() {
    const half = gl.getExtension('OES_texture_half_float');
    gl.getExtension('EXT_color_buffer_half_float');
    if (!half || !gl.getExtension('OES_texture_half_float_linear')) return false;
    halfFloat = half.HALF_FLOAT_OES;

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    gl.disable(gl.DEPTH_TEST);

    programs = {};
    const vertex = compile(gl.VERTEX_SHADER, FLUID_VERTEX);
    return Object.keys(FLUID_SHADERS).every(function(name) {
      const program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FLUID_HEAD + FLUID_SHADERS[name]));
      gl.bindAttribLocation(program, 0, 'a');
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;
      const uniforms = {};
      const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < count; i++) {
        const info = gl.getActiveUniform(program, i);
        uniforms[info.name] = { at: gl.getUniformLocation(program, info.name), type: info.type };
      }
      programs[name] = { program: program, uniforms: uniforms };
      return true;
    }) && makeTargets();
  }

  function compile(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  }

  function target(size, type) {
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, type, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    const works = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    gl.viewport(0, 0, size, size);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    return { texture: texture, frame: frame, size: size, px: [1 / size, 1 / size], works: works };
  }

  // Two copies: a pass reads one and writes the other.
  function pair(size) {
    return { now: target(size, halfFloat), next: target(size, halfFloat) };
  }

  function swap(two) {
    const was = two.now;
    two.now = two.next;
    two.next = was;
  }

  function dropTargets() {
    if (!targets) return;
    [targets.velocity, targets.pressure, targets.dye, targets.waves].forEach(function(two) {
      [two.now, two.next].forEach(dropTarget);
    });
    [targets.curl, targets.divergence, targets.color].forEach(dropTarget);
    targets = null;
  }

  function dropTarget(one) {
    gl.deleteTexture(one.texture);
    gl.deleteFramebuffer(one.frame);
  }

  function makeTargets() {
    const size = FLUID_SIZES[quality];
    dropTargets();
    targets = {
      velocity: pair(size.flow),
      pressure: pair(size.flow),
      dye: pair(size.dye),
      waves: pair(size.wave),
      curl: target(size.flow, halfFloat),
      divergence: target(size.flow, halfFloat),
      color: target(size.dye, gl.UNSIGNED_BYTE)
    };
    return targets.velocity.now.works && targets.color.works;
  }

  function run(name, into, values) {
    const one = programs[name];
    gl.useProgram(one.program);
    let unit = 0;
    Object.keys(values).forEach(function(key) {
      const uniform = one.uniforms[key];
      if (!uniform) return;
      const value = values[key];
      if (uniform.type === gl.SAMPLER_2D) {
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, value.texture);
        gl.uniform1i(uniform.at, unit);
        unit += 1;
      } else if (uniform.type === gl.FLOAT) {
        gl.uniform1f(uniform.at, value);
      } else if (uniform.type === gl.FLOAT_VEC2) {
        gl.uniform2f(uniform.at, value[0], value[1]);
      } else {
        gl.uniform4f(uniform.at, value[0], value[1], value[2], value[3]);
      }
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, into ? into.frame : null);
    gl.viewport(0, 0, into ? into.size : canvas.width, into ? into.size : canvas.height);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function step(dt, now) {
    if (lost) return;
    const t = targets;
    const flowPx = t.velocity.now.px;
    run('curl', t.curl, { velocity: t.velocity.now, px: flowPx });
    run('flow', t.velocity.next, {
      velocity: t.velocity.now, curl: t.curl, px: flowPx, dt: dt, drag: now.drag, drain: now.drain,
      confine: 9, spoon: now.spoon, spoonSpeed: now.spoonSpeed
    });
    swap(t.velocity);
    run('divergence', t.divergence, { velocity: t.velocity.now, px: flowPx, pour: now.pour });
    for (let i = 0; i < FLUID_SIZES[quality].solves; i++) {
      run('pressure', t.pressure.next, { pressure: t.pressure.now, divergence: t.divergence, px: flowPx });
      swap(t.pressure);
    }
    run('project', t.velocity.next, { pressure: t.pressure.now, velocity: t.velocity.now, px: flowPx });
    swap(t.velocity);
    run('dye', t.dye.next, {
      velocity: t.velocity.now, dye: t.dye.now, dt: dt, blend: now.blend, pour: now.pour, paint: now.paint, average: now.average
    });
    swap(t.dye);
    for (let i = 0; i < 2; i++) {
      run('waves', t.waves.next, {
        waves: t.waves.now, px: t.waves.now.px, dt: dt * 0.36, drop: i ? [0, 0, 1, 0] : now.drop, spoon: now.spoon, spoonSpeed: now.spoonSpeed
      });
      swap(t.waves);
    }
  }

  function show(view) {
    if (lost) return;
    run('color', targets.color, { dye: targets.dye.now });
    run('show', null, {
      color: targets.color, waves: targets.waves.now, px: targets.color.px, wavePx: targets.waves.now.px,
      middle: view.middle, radius: view.radius, tip: view.tip, fill: view.fill, dim: view.dim
    });
  }

  // The whole pool one paint, lying still.
  function flood(paint) {
    if (lost) return;
    [targets.dye.now, targets.dye.next].forEach(function(one) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, one.frame);
      gl.viewport(0, 0, one.size, one.size);
      gl.clearColor(paint[0], paint[1], paint[2], paint[3]);
      gl.clear(gl.COLOR_BUFFER_BIT);
    });
    [targets.velocity, targets.pressure, targets.waves].forEach(function(two) {
      [two.now, two.next].forEach(function(one) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, one.frame);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      });
    });
  }

  if (!build()) return null;

  canvas.addEventListener('webglcontextlost', function(event) {
    event.preventDefault();
    lost = true;
    targets = null;
  });

  return {
    step: step,
    show: show,
    flood: flood,
    level: function() { return FLUID_SIZES[quality]; },
    // The page asks for this when frames are coming too slowly. The paint keeps
    // its pattern; only its motion starts again. Returns the new level, or null.
    ease: function() {
      if (lost || quality >= FLUID_SIZES.length - 1) return null;
      quality += 1;
      const was = targets.dye.now;
      const size = FLUID_SIZES[quality].dye;
      const kept = target(size, halfFloat);
      run('copy', kept, { from: was });
      makeTargets();
      run('copy', targets.dye.now, { from: kept });
      dropTarget(kept);
      return quality;
    },
    onRestored: function(refill) {
      canvas.addEventListener('webglcontextrestored', function() {
        lost = !build();
        if (!lost) refill();
      });
    }
  };
}

// Paint for a device with no graphics chip to spare: one flat colour that
// changes as it blends.
function createFlatPaint(canvas, hexOf) {
  const ctx = canvas.getContext('2d');
  let paint = [0, 0, 0, 1];
  return {
    step: function(dt, now) {
      const toward = Math.min(1, dt * 2);
      paint = paint.map(function(p, i) { return p + (now.average[i] - p) * toward; });
    },
    show: function(view) {
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      if (view.fill <= 0) return;
      ctx.fillStyle = hexOf(paint);
      ctx.beginPath();
      ctx.ellipse(view.middle[0] * w, (1 - view.middle[1]) * h, view.radius[0] * view.fill * w, view.radius[1] * view.fill * h, 0, 0, Math.PI * 2);
      ctx.fill();
    },
    flood: function(to) { paint = to.slice(); },
    level: function() { return { sharp: 1, every: 1 }; },
    ease: function() { return null; },
    onRestored: function() {}
  };
}
