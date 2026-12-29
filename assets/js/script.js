function applyTheme() {
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  document.documentElement.classList.toggle('dark', saved !== 'light');
  var btn = document.querySelector('.theme-toggle');
  if (btn) btn.textContent = saved === 'light' ? 'DARK MODE' : 'LIGHT MODE';
}

// The Grid: a glossy black floor drawn by one WebGL fragment shader behind the
// content, dark mode only. No libraries; CSS draws a simple grid without WebGL.
var GRID_VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
var GRID_FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uCam;    // distance travelled, in grid cells
uniform vec3 uTrail[8]; // light cycle path, newest first: x, distance from
                        // camera, cells behind the cycle. All zero = no cycle.

const float HORIZON = 0.58;  // from the bottom, in screen heights
const float CAM = 1.45;      // camera height, in cells
const float FOCAL = 0.9;
const float TRAIL = 7.0;     // light wall length, in cells
const float WALL = 0.12;     // light wall height, in cells
const vec3 CYAN = vec3(0.0, 0.78, 1.0);
const vec3 HOT = vec3(0.72, 0.96, 1.0);

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// Light on the horizon. e = height above it, in screen heights.
vec3 sky(float x, float e) {
  float spread = mix(0.4, 1.0, exp(-x * x * 2.5));
  float band = 0.22 * exp(-e * 32.0) + 0.06 * exp(-e * 8.0);
  float source = 0.42 * exp(-x * x * 7.0 - e * 50.0);
  return CYAN * band * spread + HOT * source * 0.6;
}

// Distant skyline right of centre, between the headline and the portrait: one
// main tower with a light beam, lower blocks around it, fog at the base.
// solid = 1 for the city itself, less for its soft reflection in the floor.
vec3 city(vec3 col, float x, float e, float solid) {
  float size = clamp(uRes.x / uRes.y, 0.35, 1.0);
  float cx = x / size - 0.25;  // from the main tower, in skyline units
  float up = e / size;
  float pixel = 1.0 / (uRes.y * size);
  col += CYAN * (0.4 * exp(-abs(cx) * 700.0) + 0.05 * exp(-abs(cx) * 50.0)) * exp(-e * 3.5) * solid;
  float fog = exp(-up * 30.0);

  for (int i = 0; i < 3; i++) {
    float layer = float(i);                   // 0 = far and hazy, 2 = near and dark
    float n = 46.0 - layer * 12.0;            // blocks per unit
    float u = cx * n + 0.5 + layer * 0.31;
    float id = floor(u);
    float r = hash(vec2(id + 40.0, layer + 3.0));
    float r2 = hash(vec2(id + 40.0, layer + 9.0));
    float c = (id - layer * 0.31) / n;
    float cluster = exp(-c * c * 40.0);
    float top = 0.003 + 0.007 * r + cluster * (0.012 + 0.062 * r * r) * (1.0 - layer * 0.22);
    float off = (abs(fract(u) - 0.5) - 0.36 - 0.14 * r2) / n;  // < 0 inside
    // A narrower upper part on some blocks
    if (r2 > 0.5 && up > top * 0.72) off += 0.12 / n;
    float body = (1.0 - smoothstep(-pixel, pixel, off)) * (1.0 - smoothstep(-pixel, pixel, up - top));
    float roof = exp(-abs(up - top) * 900.0);
    float strip = step(0.72, r) * exp(-abs(fract(u) - 0.5) / n * 1600.0) * smoothstep(0.0, 0.02, up);
    vec3 block = CYAN * ((0.10 - layer * 0.035) + 0.16 * fog)
               + HOT * cluster * (0.20 * roof + 0.28 * strip) * solid;
    col = mix(col, block, body * solid);
  }

  // Main tower: three setbacks up to a thin mast, edges lit
  float halfWidth = up < 0.075 ? 0.017 : up < 0.115 ? 0.011 : up < 0.14 ? 0.0055 : 0.0009;
  float body = (1.0 - smoothstep(-pixel, pixel, abs(cx) - halfWidth)) * step(up, 0.185);
  float rim = exp(-abs(abs(cx) - halfWidth) * 1500.0) + 0.7 * exp(-abs(cx) * 1500.0);
  vec3 tower = CYAN * (0.02 + 0.14 * fog) + HOT * 0.42 * rim * (1.0 - 0.7 * fog);
  return mix(col, tower, body * solid);
}

// White-hot core plus tight and wide halos. q = distance to the line,
// px = size of one pixel; both in cells. Averages out when lines get subpixel.
vec3 gridLine(float q, float px) {
  float w = 0.0045;
  float ww = max(w, px * 0.6);
  float core = (1.0 - smoothstep(ww - px * 0.5, ww + px * 0.5, q)) * w / ww;
  float halo = 0.20 * exp(-q * 34.0) + 0.025 * exp(-q * 7.0);
  float far = smoothstep(0.12, 0.45, px);
  return HOT * mix(core, 2.0 * w, far) * 0.6 + CYAN * mix(halo, 0.019, far);
}

// One straight piece of the cycle's standing wall of light, from a to b, seen
// along the ray through this pixel. Below the floor it is the mirror image.
vec3 lightWall(vec3 a, vec3 b, vec2 ray, float mirror) {
  vec2 ab = b.xy - a.xy;
  float len = length(ab);
  float along; // cells from a
  float z;
  if (abs(ab.x) > abs(ab.y)) {
    z = a.y;
    along = (ray.x * z - a.x) * sign(ab.x);
  } else {
    if (abs(ray.x) < 0.0001) return vec3(0.0);
    z = a.x / ray.x;
    along = (z - a.y) * sign(ab.y);
  }
  if (len < 0.001 || z < 0.5 || along < 0.0 || along > len) return vec3(0.0);
  float h = CAM + ray.y * z;
  float px = z / (FOCAL * uRes.y);
  float age = a.z + along;
  float up = abs(h);
  float inside = 1.0 - smoothstep(WALL - px, WALL + px, up);
  float fade = pow(max(1.0 - age / TRAIL, 0.0), 1.6);
  float edge = exp(-abs(up - WALL) * 45.0);
  float head = exp(-age * 9.0);
  float seen = h > 0.0 ? 1.0 : (0.2 + mirror) * exp(-up * 4.0);
  return inside * fade * seen * (CYAN * 0.45 + HOT * (edge * 0.8 + head * 0.7));
}

void main() {
  float x = (gl_FragCoord.x - 0.5 * uRes.x) / uRes.y;
  float e = gl_FragCoord.y / uRes.y - HORIZON;
  vec3 col;

  if (e > 0.0) {
    col = city(sky(x, e), x, e, 1.0);
  } else {
    // Real projection: distance is one over the drop below the horizon.
    float d = max(-e, 0.0005);
    float z = CAM * FOCAL / d;
    vec2 world = vec2(x * z / FOCAL, z + uCam);
    vec2 px = vec2(z / FOCAL, z * z / (CAM * FOCAL)) / uRes.y;
    vec2 q = abs(fract(world - 0.5) - 0.5);
    float haze = exp(-z * z * 0.005);

    col = (gridLine(q.x, px.x) + gridLine(q.y, px.y)) * haze;

    // Glass: more mirror-like at grazing angles; panels differ very slightly.
    float mirror = 0.04 + 0.96 * pow(1.0 - d / sqrt(d * d + FOCAL * FOCAL), 4.0);
    float panel = mix(hash(floor(world)), 0.5, smoothstep(0.05, 0.3, px.y));
    col += city(sky(x, d * 0.3), x, d, 0.75 * exp(-d * 14.0)) * mirror * (0.7 + 0.6 * panel);

    // Light cycle: its wall, and the light that spills onto the floor
    vec2 ray = vec2(x, -d) / FOCAL;
    vec2 here = vec2(world.x, z);
    float spill = 0.0;
    for (int i = 0; i < 7; i++) {
      vec3 a = uTrail[i], b = uTrail[i + 1];
      vec2 ab = b.xy - a.xy;
      float len2 = dot(ab, ab);
      if (len2 < 0.000001) continue;
      col += lightWall(a, b, ray, mirror);
      float t = clamp(dot(here - a.xy, ab) / len2, 0.0, 1.0);
      vec2 away = here - a.xy - ab * t;
      float power = pow(max(1.0 - mix(a.z, b.z, t) / TRAIL, 0.0), 1.6);
      spill = max(spill, power / (1.0 + 14.0 * dot(away, away)));
    }
    col += CYAN * 0.22 * spill;
  }

  col = 1.0 - exp(-col * 1.25);
  col = max(col + (hash(gl_FragCoord.xy) - 0.5) / 255.0, 0.0); // dither: no banding
  gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
}`;

function initTronGrid() {
  var root = document.documentElement;
  // Full scene where there are project cards, a calmer one behind long text.
  var calm = !document.querySelector('.project-grid');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.createElement('canvas');
  canvas.className = 'tron-grid' + (calm ? ' calm' : '');
  canvas.setAttribute('aria-hidden', 'true');

  var gl = canvas.getContext('webgl', { antialias: false, depth: false, failIfMajorPerformanceCaveat: true });
  var uniforms = gl && setup();
  if (!uniforms) {
    var fallback = document.createElement('div');
    fallback.className = canvas.className + ' css-grid';
    fallback.setAttribute('aria-hidden', 'true');
    document.body.appendChild(fallback);
    return;
  }
  document.body.appendChild(canvas);

  function setup() {
    var program = gl.createProgram();
    [[gl.VERTEX_SHADER, GRID_VERTEX], [gl.FRAGMENT_SHADER, GRID_FRAGMENT]].forEach(function (part) {
      var shader = gl.createShader(part[0]);
      gl.shaderSource(shader, part[1]);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      if (!gl.isContextLost()) console.warn('Grid shader failed', gl.getProgramInfoLog(program));
      return null;
    }
    gl.useProgram(program);
    // One triangle that covers the whole screen
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return {
      res: gl.getUniformLocation(program, 'uRes'),
      cam: gl.getUniformLocation(program, 'uCam'),
      trail: gl.getUniformLocation(program, 'uTrail')
    };
  }

  var CAMERA_SPEED = 0.14, CYCLE_SPEED = 1.6, TRAIL = 7; // cells per second, cells
  var raf = 0, last = 0, cam = 0;
  var trail = new Float32Array(8 * 3); // see uTrail

  // The light cycle drives along grid lines: x is the column, y the row.
  // corners holds the turns behind it, newest first.
  var cycle = null;

  // Half the floor's visible width at the farthest lane (10 cells away)
  function edge() { return Math.ceil(0.5 * canvas.width / canvas.height * 10 / 0.9 + 0.5); }

  function newCycle() {
    var dir = Math.random() < 0.5 ? 1 : -1;
    var row = Math.ceil(cam + 8);
    cycle = { x: -dir * edge(), y: row, dir: dir, axis: 'x', corners: [{ x: -dir * edge(), y: row }] };
    cycle.goal = cycle.x + dir * 3;
  }

  // At a crossing: turn 90 degrees if there is room, otherwise carry on across.
  function chooseWay() {
    var rows = [-2, -1, 1, 2].filter(function (step) {
      var ahead = cycle.y + step - cam;
      return ahead > 6 && ahead < 10;
    });
    // Column 0 is seen edge-on, so a wall there would be invisible.
    var canTurn = cycle.axis === 'x' && cycle.x !== 0 && Math.abs(cycle.x) < edge() - 1 && rows.length;
    if (canTurn) {
      cycle.corners.unshift({ x: cycle.x, y: cycle.y });
      cycle.axis = 'y';
      cycle.goal = cycle.y + rows[Math.floor(Math.random() * rows.length)];
    } else {
      if (cycle.axis === 'y') cycle.corners.unshift({ x: cycle.x, y: cycle.y });
      cycle.axis = 'x';
      cycle.goal = cycle.x + cycle.dir * (2 + Math.floor(Math.random() * 3));
    }
    cycle.corners.length = Math.min(cycle.corners.length, 7);
  }

  function driveCycle(distance) {
    while (distance > 0) {
      var left = cycle.goal - cycle[cycle.axis];
      if (Math.abs(left) > distance) { cycle[cycle.axis] += Math.sign(left) * distance; return; }
      cycle[cycle.axis] = cycle.goal;
      distance -= Math.abs(left);
      chooseWay();
    }
  }

  // Cycle and corners as shader points, cut off where the light wall ends
  function updateTrail() {
    var from = cycle, age = 0, i = 0;
    function put(x, y) { trail[i++] = x; trail[i++] = y - cam; trail[i++] = age; }
    put(cycle.x, cycle.y);
    cycle.corners.forEach(function (corner) {
      var length = Math.abs(corner.x - from.x) + Math.abs(corner.y - from.y);
      if (!length || age >= TRAIL) return;
      var part = Math.min(1, (TRAIL - age) / length);
      age += length * part;
      put(from.x + (corner.x - from.x) * part, from.y + (corner.y - from.y) * part);
      from = corner;
    });
    // Repeat the last point: zero-length pieces are skipped by the shader
    for (; i < trail.length; i++) trail[i] = trail[i - 3];
  }

  function draw(dt) {
    cam += dt * CAMERA_SPEED;
    if (!calm && !reduced) {
      if (!cycle || cycle.x * cycle.dir - TRAIL > edge()) newCycle();
      driveCycle(dt * CYCLE_SPEED);
      updateTrail();
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.cam, cam % 512);
    gl.uniform3fv(uniforms.trail, trail);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    draw(Math.min((now - last) / 1000, 0.1));
    last = now;
    raf = requestAnimationFrame(loop);
  }

  function sync() {
    cancelAnimationFrame(raf);
    if (document.hidden || !root.classList.contains('dark') || gl.isContextLost()) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.floor(window.innerWidth * dpr), h = Math.floor(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    draw(0);
    if (!reduced) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); });
  canvas.addEventListener('webglcontextrestored', function () { uniforms = setup(); if (uniforms) sync(); });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}

document.addEventListener('DOMContentLoaded', function () {
  applyTheme();
  initTronGrid();

  // Expanding ring on click
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.addEventListener('click', function (e) {
      var ring = document.createElement('span');
      ring.className = 'click-ring';
      ring.style.left = e.clientX + 'px';
      ring.style.top = e.clientY + 'px';
      document.body.appendChild(ring);
      setTimeout(function () { ring.remove(); }, 650);
    });
  }

  var toggle = document.querySelector('.theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var isDark = document.documentElement.classList.toggle('dark');
      try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch (e) {}
      toggle.textContent = isDark ? 'LIGHT MODE' : 'DARK MODE';
    });
  }

  var buttons = document.querySelectorAll('.filter-btn');
  if (!buttons.length) return;
  var cards = document.querySelectorAll('.project-card');
  var noResults = document.querySelector('.no-results');

  function applyFilters() {
    var selected = [];
    buttons.forEach(function (b) { if (b.classList.contains('active')) selected.push(b.dataset.filter); });
    var visible = 0;
    cards.forEach(function (card) {
      var techs = (card.dataset.tech || '').split('|');
      var show = selected.every(function (f) { return techs.indexOf(f) !== -1; });
      card.style.display = show ? '' : 'none';
      if (show) visible++;
    });
    if (noResults) noResults.classList.toggle('show', visible === 0);
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      b.classList.toggle('active');
      applyFilters();
    });
  });

  var clear = document.getElementById('clear-filters');
  if (clear) {
    clear.addEventListener('click', function () {
      buttons.forEach(function (b) { b.classList.remove('active'); });
      applyFilters();
    });
  }
});
