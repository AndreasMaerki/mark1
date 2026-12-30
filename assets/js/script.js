var THEMES = ['dark', 'light', 'fire-devil'];
var THEME_LABELS = { dark: 'DARK', light: 'LIGHT', 'fire-devil': 'FIRE DEVIL' };

function savedTheme() {
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  return THEMES.indexOf(saved) === -1 ? 'dark' : saved;
}

function applyTheme(theme) {
  theme = THEMES.indexOf(theme) === -1 ? savedTheme() : theme;
  var root = document.documentElement;
  root.classList.toggle('dark', theme !== 'light');
  root.classList.toggle('fire-devil', theme === 'fire-devil');
  document.querySelectorAll('.theme-switcher').forEach(function (switcher) {
    var current = switcher.querySelector('.theme-current');
    var toggle = switcher.querySelector('.theme-toggle');
    if (current) current.textContent = THEME_LABELS[theme];
    if (toggle) toggle.setAttribute('aria-label', 'Color theme: ' + THEME_LABELS[theme]);
    switcher.querySelectorAll('.theme-option').forEach(function (option) {
      option.setAttribute('aria-checked', option.dataset.theme === theme ? 'true' : 'false');
    });
  });
}

function closeThemeMenu(switcher, focusToggle) {
  var menu = switcher.querySelector('.theme-menu');
  var toggle = switcher.querySelector('.theme-toggle');
  if (menu) menu.hidden = true;
  if (toggle) {
    toggle.setAttribute('aria-expanded', 'false');
    if (focusToggle) toggle.focus();
  }
}

function openThemeMenu(switcher) {
  var menu = switcher.querySelector('.theme-menu');
  var toggle = switcher.querySelector('.theme-toggle');
  if (!menu || !toggle) return;
  menu.hidden = false;
  toggle.setAttribute('aria-expanded', 'true');
  var current = menu.querySelector('[aria-checked="true"]') || menu.querySelector('.theme-option');
  if (current) current.focus();
}

function chooseTheme(switcher, theme) {
  if (THEMES.indexOf(theme) === -1) return;
  var toggle = switcher.querySelector('.theme-toggle');
  var update = function () {
    applyTheme(theme);
    try { localStorage.setItem('theme', theme); } catch (e) {}
    closeThemeMenu(switcher, true);
  };
  if (!toggle || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update();
    return;
  }
  var rect = toggle.getBoundingClientRect();
  var x = rect.left + rect.width / 2;
  var y = rect.top + rect.height / 2;
  var radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  var transition = document.startViewTransition(update);
  transition.ready.then(function () {
    document.documentElement.animate(
      { clipPath: ['circle(0px at ' + x + 'px ' + y + 'px)', 'circle(' + radius + 'px at ' + x + 'px ' + y + 'px)'] },
      { duration: 450, easing: 'ease-out', pseudoElement: '::view-transition-new(root)' }
    );
  }).catch(function () {});
}

function initThemeSwitcher() {
  document.querySelectorAll('.theme-switcher').forEach(function (switcher) {
    var toggle = switcher.querySelector('.theme-toggle');
    var menu = switcher.querySelector('.theme-menu');
    if (!toggle || !menu) return;

    THEMES.forEach(function (theme) {
      var option = document.createElement('button');
      option.type = 'button';
      option.className = 'theme-option';
      option.setAttribute('role', 'menuitemradio');
      option.setAttribute('aria-checked', 'false');
      option.dataset.theme = theme;
      option.textContent = THEME_LABELS[theme];
      menu.appendChild(option);
    });

    toggle.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menu.hidden) openThemeMenu(switcher);
      else closeThemeMenu(switcher);
    });

    toggle.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        openThemeMenu(switcher);
      } else if (e.key === 'Escape' && !menu.hidden) {
        e.preventDefault();
        closeThemeMenu(switcher, true);
      }
    });

    menu.addEventListener('click', function (e) {
      var option = e.target.closest('.theme-option');
      if (option && menu.contains(option)) chooseTheme(switcher, option.dataset.theme);
    });

    menu.addEventListener('keydown', function (e) {
      var options = Array.from(menu.querySelectorAll('.theme-option'));
      var index = options.indexOf(document.activeElement);
      if (e.key === 'Escape') {
        e.preventDefault();
        closeThemeMenu(switcher, true);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        var direction = e.key === 'ArrowDown' ? 1 : -1;
        var next = (index + direction + options.length) % options.length;
        options[next].focus();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        options[e.key === 'Home' ? 0 : options.length - 1].focus();
      } else if (e.key === 'Tab') {
        closeThemeMenu(switcher);
      }
    });
  });

  document.addEventListener('click', function (e) {
    document.querySelectorAll('.theme-switcher').forEach(function (switcher) {
      if (!switcher.contains(e.target)) closeThemeMenu(switcher);
    });
  });
}

// The Grid: a glossy black floor drawn by one WebGL fragment shader behind the
// content; light mode shows the same scene in daylight. No libraries; CSS draws a simple grid without WebGL.
var GRID_VERTEX = 'attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }';
var GRID_FRAGMENT = `
precision highp float;
uniform vec2 uRes;
uniform float uCam;    // distance travelled, in grid cells
uniform vec3 uTrail[8]; // light cycle path, newest first: x, distance from
                        // camera, cells behind the cycle. All zero = no cycle.
uniform vec4 uShip;    // spaceship: x, height, distance from camera, 1 = shown
uniform vec3 uNose;    // way its nose points
uniform vec3 uUp;      // way its top points
uniform float uPulse;  // place of the bright spot gliding along its nose
uniform vec3 uTrace[10]; // foot of the ship's light wall, newest first: place on
                         // the screen, age from 0 to 1
uniform vec2 uTraceUp[10]; // from there to the top of the wall
uniform vec4 uTraceBox;  // left, bottom, right, top of the light wall
uniform float uShipClear; // how much of the ship shows above the fog: 1 = all
uniform vec3 uShipColor;
uniform float uLight;  // 1 = light mode
uniform vec2 uDir;     // way the light cycle faces: x, away from camera
uniform vec2 uPointer; // pointer position in screen UV, origin bottom-left
uniform float uPointerStrength;
uniform vec3 uGridAccent;
uniform vec3 uGridHighlight;
uniform vec3 uGridDayGlow;

const float HORIZON = 0.58;  // from the bottom, in screen heights
const float CAM = 1.45;      // camera height, in cells
const float FOCAL = 0.9;
const float TRAIL = 7.0;     // light wall length, in cells
const float BIKE = 0.68;     // light cycle size
const float WALL = 0.11;     // light wall height, in cells
const float SHIP = 3.8;      // spaceship size: half its length, in cells

// Adds a light to the picture. On white that would be invisible, so in light
// mode it tints towards a bright cyan instead.
vec3 shine(vec3 col, vec3 light) {
  return uLight > 0.5 ? mix(col, uGridDayGlow, clamp(light.b * 1.15, 0.0, 1.0)) : col + light;
}

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

// Light on the horizon. e = height above it, in screen heights.
vec3 sky(float x, float e) {
  if (uLight > 0.5) return mix(vec3(1.0), vec3(0.87, 0.93, 0.97), smoothstep(0.0, 0.5, e));
  float spread = mix(0.4, 1.0, exp(-x * x * 2.5));
  float band = 0.22 * exp(-e * 32.0) + 0.06 * exp(-e * 8.0);
  float source = 0.42 * exp(-x * x * 7.0 - e * 50.0);
  return uGridAccent * band * spread + uGridHighlight * source * 0.6;
}

// Distant skyline right of centre, between the headline and the portrait: one
// main tower with a light beam, lower blocks around it, fog at the base.
// solid = 1 for the city itself, less for its soft reflection in the floor.
vec3 city(vec3 col, float x, float e, float solid) {
  float size = clamp(uRes.x / uRes.y, 0.35, 1.0);
  float cx = x / size - 0.25;  // from the main tower, in skyline units
  float up = e / size;
  float pixel = 1.0 / (uRes.y * size);
  col = shine(col, uGridAccent * (0.4 * exp(-abs(cx) * 700.0) + 0.05 * exp(-abs(cx) * 50.0)) * exp(-e * 3.5) * solid);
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
    vec3 wall = uLight > 0.5 ? mix(vec3(0.80, 0.87, 0.92) - layer * vec3(0.10, 0.075, 0.055), vec3(1.0), 0.75 * fog)
                             : uGridAccent * ((0.10 - layer * 0.035) + 0.16 * fog);
    vec3 block = shine(wall, uGridHighlight * cluster * (0.20 * roof + 0.28 * strip) * solid);
    col = mix(col, block, body * solid);
  }

  // Main tower: three setbacks up to a thin mast, edges lit
  float halfWidth = up < 0.075 ? 0.017 : up < 0.115 ? 0.011 : up < 0.14 ? 0.0055 : 0.0009;
  float body = (1.0 - smoothstep(-pixel, pixel, abs(cx) - halfWidth)) * step(up, 0.185);
  float rim = exp(-abs(abs(cx) - halfWidth) * 1500.0) + 0.7 * exp(-abs(cx) * 1500.0);
  vec3 shaft = uLight > 0.5 ? mix(vec3(0.50, 0.63, 0.73), vec3(1.0), 0.7 * fog) : uGridAccent * (0.02 + 0.14 * fog);
  vec3 tower = shine(shaft, uGridHighlight * 0.42 * rim * (1.0 - 0.7 * fog));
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
  return uGridHighlight * mix(core, 2.0 * w, far) * 0.6 + uGridAccent * mix(halo, 0.019, far);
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
  if (age < 0.23 * BIKE) return vec3(0.0); // starts at the rear wheel
  float up = abs(h);
  float inside = 1.0 - smoothstep(WALL - px, WALL + px, up);
  float fade = pow(max(1.0 - age / TRAIL, 0.0), 1.6);
  float edge = exp(-abs(up - WALL) * 45.0);
  float seen = h > 0.0 ? 1.0 : (0.2 + mirror) * exp(-up * 4.0);
  return inside * fade * seen * (uGridAccent * 0.45 + uGridHighlight * edge * 0.8);
}

// Where the ray meets the upright plane through the cycle that runs along dir.
// Returns: place along dir, height above the floor, distance, pixel size; all
// but the distance in bike units, so BIKE scales the whole cycle.
vec4 bikePlane(vec2 dir, vec2 ray) {
  vec2 at = uTrail[0].xy;
  float turn = dir.x - ray.x * dir.y;
  if (abs(turn) < 0.02) return vec4(9.0);  // seen edge-on
  float s = (ray.x * at.y - at.x) / turn;
  float z = at.y + s * dir.y;
  return vec4(s, CAM + ray.y * z, z, z / (FOCAL * uRes.y)) / vec4(BIKE, BIKE, 1.0, BIKE);
}

// The light cycle: a long, low black shell over two glowing wheel rings, seen
// from the side, plus a narrow rear view for when it drives away from us.
vec3 lightCycle(vec3 col, vec2 ray, float mirror) {
  if (dot(uDir, uDir) < 0.5) return col;
  vec3 black = mix(vec3(0.004), vec3(0.07, 0.10, 0.15), uLight);
  vec2 view = normalize(uTrail[0].xy);
  float side = abs(uDir.x * view.y - uDir.y * view.x);  // 1 = seen side-on

  vec4 hit = bikePlane(vec2(-uDir.y, uDir.x), ray);
  float up = abs(hit.y), px = hit.w;
  float seen = hit.y > 0.0 ? 1.0 : (0.2 + mirror) * exp(-up * 4.0);
  float show = 1.0 - smoothstep(0.35, 0.75, side);
  if (abs(hit.x) < 0.2 && up < 0.4) {
    float q = length(vec2(hit.x, up - clamp(up, 0.05, 0.21)));
    float body = 1.0 - smoothstep(0.06 - px, 0.06 + px, q);
    float tyre = exp(-abs(hit.x) * 90.0) * (1.0 - smoothstep(0.2, 0.22, up));
    float rim = 0.35 * exp(-abs(q - 0.06) * 110.0);
    col = shine(mix(col, black, body * show * step(0.0, hit.y)), uGridHighlight * (tyre + rim) * show * seen);
  }

  hit = bikePlane(uDir, ray);
  up = abs(hit.y); px = hit.w;
  seen = hit.y > 0.0 ? 1.0 : (0.2 + mirror) * exp(-up * 4.0);
  show = smoothstep(0.1, 0.4, side);
  if (abs(hit.x) < 0.5 && up < 0.45) {
    float wheel = length(vec2(abs(hit.x) - 0.23, up - 0.115));
    float s = hit.x / 0.35;
    float roof = 0.06 + 0.21 * sqrt(max(1.0 - s * s, 0.0));
    float hull = (1.0 - smoothstep(roof - px, roof + px, up)) * smoothstep(0.06 - px, 0.06 + px, up)
               * (1.0 - smoothstep(0.35 - px, 0.35 + px, abs(hit.x)));
    float body = max(hull, 1.0 - smoothstep(0.115 - px, 0.115 + px, wheel));
    float ring = exp(-abs(wheel - 0.085) * 75.0) + 0.14 * exp(-abs(wheel - 0.085) * 16.0);
    float line = 0.6 * exp(-abs(up - roof) * 100.0) * (1.0 - smoothstep(0.2, 0.34, abs(hit.x)));
    vec3 shell = black + uGridAccent * 0.05 * smoothstep(0.08, 0.27, up);
    col = shine(mix(col, shell, body * show * step(0.0, hit.y)), uGridHighlight * (ring * 1.4 + line) * show * seen);
  }
  return col;
}

// Adds light in the spaceship's own colour
vec3 neon(vec3 col, float power) {
  return uLight > 0.5 ? mix(col, uShipColor, clamp(power, 0.0, 1.0)) : col + uShipColor * power;
}

// Cuts a ray with one tapering part of the spaceship. front and back: place
// along the ship, half width, top, bottom. mid: sideways centre at the front
// and back. lean: how much the sides close in towards the top. Returns where
// the ray enters and leaves and how far that is from the nearest edge.
vec3 hullPart(vec3 o, vec3 d, vec4 front, vec4 back, vec2 mid, float lean, out vec3 normal) {
  vec3 grow = (front.yzw - back.yzw) / (front.x - back.x);
  float drift = (mid.x - mid.y) / (front.x - back.x);
  float s[6]; float v[6];
  float enter = -1000.0, leave = 1000.0, face = 0.0;
  normal = vec3(0.0, 1.0, 0.0);
  for (int i = 0; i < 6; i++) {
    vec3 n; float base; // each side is flat: dot(n, p) + base, negative inside
    if (i == 0) { n = vec3(-drift - grow.x - lean * grow.z, lean, 1.0); base = -mid.y - back.y - lean * back.w; }
    else if (i == 1) { n = vec3(drift - grow.x - lean * grow.z, lean, -1.0); base = mid.y - back.y - lean * back.w; }
    else if (i == 2) { n = vec3(-grow.y, 1.0, 0.0); base = -back.z; }
    else if (i == 3) { n = vec3(grow.z, -1.0, 0.0); base = back.w; }
    else if (i == 4) { n = vec3(1.0, 0.0, 0.0); base = back.x - front.x; }
    else { n = vec3(-1.0, 0.0, 0.0); base = 0.0; }
    base -= back.x * n.x;
    float unit = 1.0 / length(n);
    n *= unit;
    s[i] = dot(n, o) + base * unit;
    v[i] = dot(n, d);
    if (abs(v[i]) < 0.00001) v[i] = 0.00001;
    float t = -s[i] / v[i];
    if (v[i] < 0.0) { if (t > enter) { enter = t; face = float(i); normal = n; } }
    else leave = min(leave, t);
  }
  float edge = 1000.0;
  for (int i = 0; i < 6; i++) {
    if (abs(float(i) - face) > 0.5) edge = min(edge, -(s[i] + v[i] * enter));
  }
  return vec3(enter, leave, edge);
}

// A drawn line: 1 on it, 0 beside it, with a soft glow. q = distance to it.
float stripe(float q, float wide, float px) {
  return 1.0 - smoothstep(max(wide, px * 0.7) - px * 0.5, max(wide, px * 0.7) + px, q) + 0.22 * exp(-q * 55.0);
}

// The spaceship: a long nose with a canopy, a broad tail, two side pods and
// two fins, all dark plates with a few light lines, and four engine trails.
// mirrored = 1 draws its reflection in the floor.
vec3 spaceship(vec3 col, vec2 ray, float mirrored, float seen) {
  float flip = 1.0 - 2.0 * mirrored;
  vec3 o = vec3(0.0, CAM * flip, 0.0) - uShip.xyz;
  vec3 d = vec3(ray.x, ray.y * flip, 1.0);
  // Turn into the ship's own axes: x = nose, y = up, z = side
  vec3 side = cross(uNose, uUp);
  o = vec3(dot(o, uNose), dot(o, uUp), dot(o, side)) / SHIP;
  d = vec3(dot(d, uNose), dot(d, uUp), dot(d, side)) / SHIP;
  float px = uShip.z / (FOCAL * uRes.y * SHIP);

  float solid = 1000.0;  // distance to the hull, if the ray hits it
  vec3 squash = vec3(1.0, 2.2, 1.0);
  vec3 near = o * squash, way = d * squash;
  near -= way * dot(near, way) / dot(way, way);
  if (dot(near, near) < 1.6) {
    vec3 hit = vec3(1000.0, 0.0, 0.0), normal = vec3(0.0, 1.0, 0.0), n;
    float part = 0.0, back = -1000.0, gap = 1000.0;
    for (int i = 0; i < 8; i++) {
      vec4 a = vec4(0.98, 0.035, 0.00, -0.05), b = vec4(-0.30, 0.19, 0.15, -0.09); // nose
      vec2 mid = vec2(0.0);
      float lean = 0.55;
      if (i == 1) { a = vec4(0.42, 0.03, 0.075, 0.03); b = vec4(-0.38, 0.13, 0.23, 0.08); }                // canopy
      if (i == 2) { a = vec4(0.06, 0.25, 0.09, -0.07); b = vec4(-0.88, 0.40, 0.12, -0.04); lean = 0.9; }   // tail
      if (i == 3) { a = vec4(-0.20, 0.48, 0.03, -0.02); b = vec4(-0.80, 0.70, 0.05, 0.00); lean = 0.3; }   // wings
      if (i > 3) {
        float hand = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0;
        if (i < 6) { a = vec4(0.36, 0.025, 0.01, -0.04); b = vec4(-0.76, 0.10, 0.09, -0.05); mid = vec2(0.60, 0.74) * hand; lean = 0.4; } // pods
        else { a = vec4(-0.38, 0.012, 0.11, 0.06); b = vec4(-0.96, 0.016, 0.31, 0.10); mid = vec2(0.30, 0.42) * hand; lean = 0.0; }      // fins
      }
      vec3 test = hullPart(o, d, a, b, mid, lean, n);
      gap = min(gap, test.x - test.y);  // how narrowly the ray misses
      if (test.x < test.y && test.x > 0.0) {
        back = max(back, test.y);
        if (test.x < hit.x) { hit = test; part = float(i); normal = n; }
      }
    }
    if (hit.x > 999.0) {
      col = neon(col, (uLight > 0.5 ? 0.15 : 0.30) * exp(-max(gap, 0.0) * length(d) * 16.0) * seen);  // bloom around the hull
    } else {
      solid = hit.x;
      vec3 p = o + d * hit.x;
      float z = abs(p.z);
      float top = step(0.7, normal.y);
      float flank = step(0.6, abs(normal.z));
      float cover = clamp((back - hit.x) * length(d) / (px * 2.5), 0.0, 1.0);

      float tone = clamp(0.28 + 0.55 * normal.y + 0.18 * normal.x + 0.12 * normal.z, 0.0, 1.0);
      tone *= 0.85 + 0.15 * hash(floor(vec2(p.x * 9.0, z * 9.0)) + part);  // plates
      if (part > 0.5 && part < 1.5) tone *= 0.45;                          // dark glass
      vec3 shell = uLight > 0.5 ? mix(vec3(0.13, 0.25, 0.35), vec3(0.40, 0.55, 0.67), tone)
                                : vec3(0.005) + uGridAccent * 0.15 * tone * tone;

      float line = 0.55 * stripe(hit.z, 0.003, px);  // glowing edges everywhere
      if (part < 0.5) {
        // Long line down each side of the nose, with one step in it
        float at = 0.005 + 0.045 * (1.0 - smoothstep(0.28, 0.34, p.x)) + 0.03 * (0.98 - p.x);
        float pulse = p.x - uPulse;
        line += flank * stripe(abs(p.y - at + 0.02), 0.006, px) * (0.8 + 0.9 * exp(-pulse * pulse * 30.0));
        line += 1.1 * smoothstep(0.90, 0.97, p.x);
      } else if (part < 1.5) {
        line += 0.55 * stripe(hit.z, 0.003, px);
      } else if (part < 2.5) {
        // Swept lines on the back, a round light on each side, engine glow
        line += top * 0.9 * stripe(abs(z - 0.17 - 0.22 * (-0.35 - p.x)), 0.006, px) * step(p.x, -0.35);
        line += (1.0 - top) * 0.9 * stripe(abs(length(p.xy - vec2(-0.08, 0.01)) - 0.042), 0.006, px) * step(0.0, normal.y);
        line += 1.0 * step(normal.x, -0.7);
      } else if (part < 3.5) {
        line += 0.6 * stripe(hit.z, 0.004, px);
      } else if (part < 5.5) {
        line += top * 0.8 * stripe(abs(z - 0.645 - 0.125 * (0.0 - p.x)), 0.006, px) * step(p.x, 0.12);
        line += 1.2 * smoothstep(0.27, 0.35, p.x) + step(normal.x, -0.7);
      } else {
        line += 0.8 * stripe(hit.z, 0.005, px);
      }
      // In daylight the dark hull has to show, also in the floor
      if (uLight > 0.5) line *= 0.32;
      else shell = mix(shell, col, mirrored);
      col = mix(col, neon(shell, line * seen), cover);
    }
  }

  // Engines: short flames behind the tail and the pods
  for (int i = 0; i < 4; i++) {
    float hand = mod(float(i), 2.0) < 0.5 ? 1.0 : -1.0;
    vec3 jet = i < 2 ? vec3(-0.88, 0.04, 0.24 * hand) : vec3(-0.76, 0.02, 0.74 * hand);
    float t = dot(jet.yz - o.yz, d.yz) / max(dot(d.yz, d.yz), 0.000001);
    float along = jet.x - (o.x + d.x * t);
    if (t < 0.0 || t > solid || along < -0.05) continue;
    float away = length(o.yz + d.yz * t - jet.yz);
    float fade = exp(-max(along, 0.0) * 6.0) * smoothstep(-0.05, 0.02, along);
    col = neon(col, (0.75 * exp(-away * 55.0) + 0.22 * exp(-away * 16.0)) * fade * seen);
  }
  return col;
}

// The wall of light the ship pulls along its path, lit like the one behind the
// light cycle. It stands on the ship's back, so it tilts as the ship banks.
// p = place on the screen, from the middle of the horizon, in screen heights.
vec3 shipTrace(vec3 col, vec2 p, float seen) {
  if (p.x < uTraceBox.x || p.x > uTraceBox.z || p.y < uTraceBox.y || p.y > uTraceBox.w) return col;
  float px = 1.0 / uRes.y;
  for (int i = 0; i < 9; i++) {
    vec2 along = uTrace[i + 1].xy - uTrace[i].xy;
    vec2 from = p - uTrace[i].xy;
    vec2 up = 0.5 * (uTraceUp[i] + uTraceUp[i + 1]);
    float t = 0.0, v = 0.0;
    // t = how far along this piece, v = how far up the wall. The wall twists,
    // so the second round uses the up direction found by the first.
    for (int k = 0; k < 2; k++) {
      float area = along.x * up.y - along.y * up.x;
      if (abs(area) < 0.00000001) area = 0.00000001;
      t = (from.x * up.y - from.y * up.x) / area;
      v = (along.x * from.y - along.y * from.x) / area;
      up = mix(uTraceUp[i], uTraceUp[i + 1], clamp(t, 0.0, 1.0));
    }
    if (t < 0.0 || t >= 1.0) continue;
    float soft = px / max(length(up), px);
    float inside = smoothstep(-soft, soft, v) * (1.0 - smoothstep(1.0 - soft, 1.0 + soft, v));
    float fade = pow(1.0 - mix(uTrace[i].z, uTrace[i + 1].z, t), 1.6);
    float edge = exp(-abs(1.0 - v) * 5.0);
    col = shine(col, inside * fade * seen * (uGridAccent * 0.45 + uGridHighlight * edge * 0.8));
  }
  return col;
}

// The sky with the ship in it; the city is drawn over both. e = height above
// the horizon. mirrored = 1 is the sky as the floor reflects it.
vec3 skyWithShip(vec3 col, float x, float e, float mirrored) {
  if (uShip.w < 0.5) return col;
  float drop = mirrored * 2.0 * CAM * FOCAL / uShip.z;
  vec2 p = vec2(x, e - drop);

  // Nothing to do away from the ship and its light wall
  float unit = FOCAL / uShip.z;
  bool atShip = length(p - vec2(uShip.x, uShip.y - CAM) * unit) < 1.7 * SHIP * unit;
  bool atWall = p.x > uTraceBox.x - 0.01 && p.x < uTraceBox.z + 0.01 && p.y > uTraceBox.y - 0.01 && p.y < uTraceBox.w + 0.01;
  if (!atShip && !atWall) return col;

  // The fog around the city: thickest at the horizon. It blurs the ship (five
  // soft samples) and lets less of it through.
  float fog = exp(-max(p.y, 0.0) / clamp(uRes.x / uRes.y, 0.35, 1.0) * 12.0);
  float blur = 0.0002 + 0.0005 * fog;
  vec3 ship = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    vec2 off = i == 0 ? vec2(0.0) : i == 1 ? vec2(1.0, 0.4) : i == 2 ? vec2(-0.4, 1.0) : i == 3 ? vec2(-1.0, -0.4) : vec2(0.4, -1.0);
    off *= blur;
    vec3 one = shipTrace(col, p + off, 1.0);
    float height = e + off.y;
    one = spaceship(one, vec2(x + off.x, mirrored > 0.5 ? -height : height) / FOCAL, mirrored, 1.0);
    ship += one * (i == 0 ? 0.28 : 0.18);
  }
  return mix(col, ship, uShipClear * (1.0 - 0.75 * fog));
}

void main() {
  float x = (gl_FragCoord.x - 0.5 * uRes.x) / uRes.y;
  float e = gl_FragCoord.y / uRes.y - HORIZON;
  vec3 col;

  if (e > 0.0) {
    col = city(skyWithShip(sky(x, e), x, e, 0.0), x, e, 1.0);
  } else {
    // Real projection: distance is one over the drop below the horizon.
    float d = max(-e, 0.0005);
    float z = CAM * FOCAL / d;
    vec2 world = vec2(x * z / FOCAL, z + uCam);
    vec2 px = vec2(z / FOCAL, z * z / (CAM * FOCAL)) / uRes.y;
    vec2 q = abs(fract(world - 0.5) - 0.5);
    vec2 pointerDelta = (gl_FragCoord.xy - uPointer * uRes) / uRes.y;
    float pointerDistance = length(pointerDelta);
    float pointerGlow = exp(-pointerDistance * pointerDistance * 18.0) * uPointerStrength;
    float haze = exp(-z * z * 0.005);

    // Glass: more mirror-like at grazing angles; panels differ very slightly.
    float mirror = 0.04 + 0.96 * pow(1.0 - d / sqrt(d * d + FOCAL * FOCAL), 4.0);
    float panel = mix(hash(floor(world)), 0.5, smoothstep(0.05, 0.3, px.y));
    vec3 reflection = city(skyWithShip(sky(x, d * 0.3), x, d, 1.0), x, d, 0.75 * exp(-d * 14.0));
    col = uLight > 0.5 ? mix(vec3(0.935, 0.955, 0.97) + 0.02 * panel, reflection, mirror)
                       : reflection * mirror * (0.7 + 0.6 * panel);
    col = shine(col, (gridLine(q.x, px.x) + gridLine(q.y, px.y)) * haze * (1.0 + pointerGlow * 1.8));

    // Light cycle: its wall, and the light that spills onto the floor
    vec2 ray = vec2(x, -d) / FOCAL;
    vec2 here = vec2(world.x, z);

    float spill = 0.0;
    for (int i = 0; i < 7; i++) {
      vec3 a = uTrail[i], b = uTrail[i + 1];
      vec2 ab = b.xy - a.xy;
      float len2 = dot(ab, ab);
      if (len2 < 0.000001) continue;
      col = shine(col, lightWall(a, b, ray, mirror));
      float t = clamp(dot(here - a.xy, ab) / len2, 0.0, 1.0);
      vec2 away = here - a.xy - ab * t;
      float power = pow(max(1.0 - mix(a.z, b.z, t) / TRAIL, 0.0), 1.6);
      spill = max(spill, power / (1.0 + 14.0 * dot(away, away)));
    }
    col = shine(col, uGridAccent * 0.22 * spill);
    col = lightCycle(col, ray, mirror);
  }

  float noise = (hash(gl_FragCoord.xy) - 0.5) / 255.0; // dither: no banding
  if (uLight > 0.5) {
    gl_FragColor = vec4(col + noise, 1.0);
  } else {
    col = max(1.0 - exp(-col * 1.25) + noise, 0.0);
    gl_FragColor = vec4(col, max(col.r, max(col.g, col.b)));
  }
}`;

function readGridPalette() {
  var styles = getComputedStyle(document.documentElement);

  function read(name) {
    var value = styles.getPropertyValue(name).trim();
    var match = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!match) return [0, 0, 0];
    var hex = match[1];
    if (hex.length === 3) hex = hex.replace(/./g, function (c) { return c + c; });
    var color = parseInt(hex, 16);
    return [
      ((color >> 16) & 255) / 255,
      ((color >> 8) & 255) / 255,
      (color & 255) / 255
    ];
  }

  return {
    accent: read('--grid-accent'),
    highlight: read('--grid-highlight'),
    dayGlow: read('--grid-day-glow'),
    ship: read('--ship'),
    shipClear: parseFloat(styles.getPropertyValue('--ship-clear')) || 0.6
  };
}

function initTronGrid() {
  var root = document.documentElement;
  // Full scene where there are cards, a calmer one behind long text.
  var calm = !document.querySelector('.project-grid, .blog-grid');
  var reading = !!document.querySelector('.prose');
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var canvas = document.createElement('canvas');
  canvas.className = 'tron-grid' + (calm ? ' calm' : '') + (reading ? ' reading' : '');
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
  var palette = readGridPalette();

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
      trail: gl.getUniformLocation(program, 'uTrail'),
      dir: gl.getUniformLocation(program, 'uDir'),
      ship: gl.getUniformLocation(program, 'uShip'),
      nose: gl.getUniformLocation(program, 'uNose'),
      up: gl.getUniformLocation(program, 'uUp'),
      pulse: gl.getUniformLocation(program, 'uPulse'),
      trace: gl.getUniformLocation(program, 'uTrace'),
      traceUp: gl.getUniformLocation(program, 'uTraceUp'),
      traceBox: gl.getUniformLocation(program, 'uTraceBox'),
      shipClear: gl.getUniformLocation(program, 'uShipClear'),
      shipColor: gl.getUniformLocation(program, 'uShipColor'),
      light: gl.getUniformLocation(program, 'uLight'),
      pointer: gl.getUniformLocation(program, 'uPointer'),
      pointerStrength: gl.getUniformLocation(program, 'uPointerStrength'),
      gridAccent: gl.getUniformLocation(program, 'uGridAccent'),
      gridHighlight: gl.getUniformLocation(program, 'uGridHighlight'),
      gridDayGlow: gl.getUniformLocation(program, 'uGridDayGlow')
    };
  }

  var CAMERA_SPEED = 0.14, CYCLE_SPEED = 1.6, TRAIL = 7; // cells per second, cells
  var raf = 0, last = 0, cam = 0;
  var trail = new Float32Array(8 * 3); // see uTrail
  var facing = [0, 0]; // see uDir
  var pointer = { x: 0.5, y: 0.5, targetX: 0.5, targetY: 0.5, strength: 0, targetStrength: 0 };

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
    facing = [dir, 0];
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

  // Swing the bike round to its new heading instead of snapping at the corner
  function steer(dt) {
    var step = Math.sign(cycle.goal - cycle[cycle.axis]);
    var ease = 1 - Math.exp(-dt * 14);
    var x = facing[0] + ((cycle.axis === 'x' ? step : 0) - facing[0]) * ease;
    var y = facing[1] + ((cycle.axis === 'y' ? step : 0) - facing[1]) * ease;
    var length = Math.hypot(x, y) || 1;
    facing = [x / length, y / length];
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

  // The spaceship flies wide arcs: in from one side, out towards the city, round
  // and back past us on the other side. Every pass is a little different.
  var SHIP_SPEED = 2.2, SHIP_TRACE = 34, SHIP_WALL = 2; // cells per second, cells, cells
  var ship = null;
  var trace = new Float32Array(10 * 3), traceUp = new Float32Array(10 * 2); // see uTrace, uTraceUp

  // Half the sky's visible width at distance z
  function shipEdge(z) { return 0.5 * canvas.width / canvas.height * z / 0.9; }

  function newShip() {
    // The skyline is smaller on narrow screens, so the ship is too
    var size = Math.max(0.6, Math.min(1, canvas.width / canvas.height));
    var near = (95 + Math.random() * 12) / size;
    var reach = shipEdge(near) + SHIP_TRACE + 6; // far enough for the light trace to leave too
    var first = !ship;
    ship = {
      dir: first ? 1 : -ship.dir,
      near: near,
      reach: reach,
      depth: reach * (0.36 + Math.random() * 0.1),
      weave: reach * (Math.random() - 0.5) * 0.06,
      height: 1.45 + near * (0.085 + Math.random() * 0.025),
      climb: Math.random() * 5 - 2.5,
      age: 0,
      at: 0
    };
    if (first) {
      // The first flight starts just left of the main tower (see city) and soon
      // passes behind it, which shows how far away the ship is
      var start = 0.14 * Math.max(0.35, Math.min(1, canvas.width / canvas.height));
      for (var q = shipPath(0); ship.at < 0.9 && 0.9 * q[0] / q[2] < start; q = shipPath(ship.at)) ship.at += 0.002;
      return;
    }
    // Skip the part of the arc before it reaches the edge of the screen
    for (var p = shipPath(0); ship.at < 0.5 && Math.abs(p[0]) > shipEdge(p[2]) + 5; p = shipPath(ship.at)) ship.at += 0.002;
  }

  // Place on the arc: t = 0 is the start, 1 the end
  function shipPath(t) {
    return [
      ship.dir * ship.reach * (2 * t - 1),
      ship.height + ship.climb * Math.sin((t - 0.5) * Math.PI),
      ship.near + ship.depth * 4 * t * (1 - t) + ship.weave * Math.sin(t * Math.PI * 2)
    ];
  }

  function shipLength(v) { return Math.hypot(v[0], v[1], v[2]); }

  function flyShip(dt) {
    if (!ship || ship.at >= 1) newShip();
    ship.age += dt;
    // Same speed all the way, however the arc bends
    var a = shipPath(ship.at - 0.001), b = shipPath(ship.at + 0.001);
    ship.at += SHIP_SPEED * dt * 0.002 / shipLength([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  }

  // How the ship lies at a place on the arc. The nose follows the path, and like
  // an aircraft the ship leans into its turns.
  function shipPose(t) {
    var step = 0.02;
    var a = shipPath(t - step), p = shipPath(t), b = shipPath(t + step);
    var way = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    var length = shipLength(way);
    var nose = way.map(function (v) { return v / length; });
    var bend = [0, 1, 2].map(function (i) { return (a[i] - 2 * p[i] + b[i]) * 4 / (length * length); });
    var lean = Math.min(120, 1.1 / (shipLength(bend) || 1));
    var up = [bend[0] * lean, 1 + bend[1] * lean, bend[2] * lean];
    var along = up[0] * nose[0] + up[1] * nose[1] + up[2] * nose[2];
    up = up.map(function (v, i) { return v - along * nose[i]; });
    var size = shipLength(up);
    up = up.map(function (v) { return v / size; });
    return { at: p, nose: nose, up: up, cell: 2 * step / length }; // cell = how much of the arc one cell is
  }

  function drawShip() {
    var pose = shipPose(ship.at);
    gl.uniform4f(uniforms.ship, pose.at[0], pose.at[1], pose.at[2], 1);
    gl.uniform3fv(uniforms.nose, pose.nose);
    gl.uniform3fv(uniforms.up, pose.up);

    // The light wall: where the ship was, from its tail backwards, standing the
    // way the ship was leaning there
    var box = [9, 9, -9, -9];
    function place(q, up, height) {
      var far = q[2] + up[2] * height;
      var x = 0.9 * (q[0] + up[0] * height) / far, y = 0.9 * (q[1] + up[1] * height - 1.45) / far;
      box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)];
      return [x, y];
    }
    for (var i = 0; i < 10; i++) {
      var old = shipPose(ship.at - pose.cell * (3 + SHIP_TRACE * i / 9));
      var foot = place(old.at, old.up, -0.3), top = place(old.at, old.up, SHIP_WALL - 0.3);
      trace.set([foot[0], foot[1], i / 9], i * 3);
      traceUp.set([top[0] - foot[0], top[1] - foot[1]], i * 2);
    }
    gl.uniform3fv(uniforms.trace, trace);
    gl.uniform2fv(uniforms.traceUp, traceUp);
    gl.uniform4f(uniforms.traceBox, box[0] - 0.005, box[1] - 0.005, box[2] + 0.005, box[3] + 0.005);
    gl.uniform1f(uniforms.pulse, 1.2 - ship.age * 0.5 % 2.4);
    gl.uniform3fv(uniforms.shipColor, palette.ship);
    gl.uniform1f(uniforms.shipClear, palette.shipClear);
  }

  function draw(dt) {
    cam += dt * CAMERA_SPEED;
    if (!calm && !reduced) {
      if (!cycle || cycle.x * cycle.dir - TRAIL > edge()) newCycle();
      driveCycle(dt * CYCLE_SPEED);
      steer(dt);
      updateTrail();
      flyShip(dt);
    }
    if (!reduced) {
      var pointerEase = 1 - Math.exp(-dt * 12);
      pointer.x += (pointer.targetX - pointer.x) * pointerEase;
      pointer.y += (pointer.targetY - pointer.y) * pointerEase;
      pointer.strength += (pointer.targetStrength - pointer.strength) * pointerEase;
    } else {
      pointer.strength = 0;
    }
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uniforms.res, canvas.width, canvas.height);
    gl.uniform1f(uniforms.cam, cam % 512);
    gl.uniform3fv(uniforms.trail, trail);
    gl.uniform2f(uniforms.dir, facing[0], facing[1]);
    if (ship) drawShip();
    gl.uniform2f(uniforms.pointer, pointer.x, pointer.y);
    gl.uniform1f(uniforms.pointerStrength, pointer.strength);
    gl.uniform3fv(uniforms.gridAccent, palette.accent);
    gl.uniform3fv(uniforms.gridHighlight, palette.highlight);
    gl.uniform3fv(uniforms.gridDayGlow, palette.dayGlow);
    gl.uniform1f(uniforms.light, root.classList.contains('dark') ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  function loop(now) {
    draw(Math.min((now - last) / 1000, 0.1));
    last = now;
    raf = requestAnimationFrame(loop);
  }

  function sync() {
    cancelAnimationFrame(raf);
    if (document.hidden || gl.isContextLost()) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var w = Math.floor(window.innerWidth * dpr), h = Math.floor(window.innerHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    palette = readGridPalette();
    draw(0);
    if (!reduced) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }

  function movePointer(e) {
    if (reduced || e.pointerType === 'touch') return;
    pointer.targetX = e.clientX / window.innerWidth;
    pointer.targetY = 1 - e.clientY / window.innerHeight;
    pointer.targetStrength = 1;
  }
  function hidePointer() { pointer.targetStrength = 0; }
  window.addEventListener('pointermove', movePointer, { passive: true });
  document.addEventListener('mouseleave', hidePointer);
  window.addEventListener('blur', hidePointer);

  canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); });
  canvas.addEventListener('webglcontextrestored', function () { uniforms = setup(); if (uniforms) sync(); });
  new MutationObserver(sync).observe(root, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', sync);
  document.addEventListener('visibilitychange', sync);
  sync();
}

document.addEventListener('DOMContentLoaded', function () {
  initThemeSwitcher();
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

  var buttons = document.querySelectorAll('.filter-btn');
  if (!buttons.length) return;
  var cards = document.querySelectorAll('.project-card');
  var noResults = document.querySelector('.no-results');
  var filterTransitionId = 0;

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

  function animateFilters() {
    if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      applyFilters();
      return;
    }

    var id = ++filterTransitionId;
    var namedCards = [];
    cards.forEach(function (card, index) {
      var name = 'filter-card-' + id + '-' + index;
      card.style.viewTransitionName = name;
      namedCards.push({ card: card, name: name });
    });

    var cleanup = function () {
      namedCards.forEach(function (item) {
        if (item.card.style.viewTransitionName === item.name) {
          item.card.style.viewTransitionName = '';
        }
      });
    };

    var transition;
    try {
      transition = document.startViewTransition(applyFilters);
    } catch (e) {
      cleanup();
      applyFilters();
      return;
    }
    transition.ready.then(cleanup, cleanup);
  }

  buttons.forEach(function (b) {
    b.addEventListener('click', function () {
      b.classList.toggle('active');
      animateFilters();
    });
  });

  var clear = document.getElementById('clear-filters');
  if (clear) {
    clear.addEventListener('click', function () {
      buttons.forEach(function (b) { b.classList.remove('active'); });
      animateFilters();
    });
  }
});
