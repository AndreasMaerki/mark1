function applyTheme() {
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  document.documentElement.classList.toggle('dark', saved !== 'light');
  var btn = document.querySelector('.theme-toggle');
  if (btn) btn.textContent = saved === 'light' ? 'DARK MODE' : 'LIGHT MODE';
}

// Perspective Grid: canvas behind the content, dark mode only.
// Horizontals rush toward the viewer; one light cycle races along a grid line.
function initTronGrid() {
  var canvas = document.createElement('canvas');
  canvas.className = 'tron-grid';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var raf = 0, running = false, start = performance.now();

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function draw(now) {
    var w = window.innerWidth, h = window.innerHeight;
    var horizon = h * 0.42, cx = w / 2;
    var t = (now - start) / 1000;
    ctx.clearRect(0, 0, w, h);

    var glow = ctx.createLinearGradient(0, horizon - 60, 0, horizon + 60);
    glow.addColorStop(0, 'rgba(0, 229, 255, 0)');
    glow.addColorStop(0.5, 'rgba(0, 229, 255, 0.12)');
    glow.addColorStop(1, 'rgba(0, 229, 255, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, horizon - 60, w, 120);

    // Alpha and width fall to zero at the horizon (z = 0), so the grid
    // dissolves instead of converging on a visible point.
    function depthStyle(z) {
      return {
        alpha: 0.6 * Math.pow(z, 1.8),
        width: 2.0 * Math.pow(z, 1.2)
      };
    }

    var rows = 14;
    var offset = reduced ? 0 : (t * 0.14) % 1;
    for (var k = 0; k < rows; k++) {
      var z = (k + offset) / rows;
      var y = horizon + (h - horizon) * Math.pow(z, 3.5);
      var hs = depthStyle(z);
      ctx.strokeStyle = 'rgba(0, 229, 255, ' + hs.alpha + ')';
      ctx.lineWidth = hs.width;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Verticals from the horizon, fanning wide enough to exit the left/right edges.
    // Segmented in depth (z), not screen space, so each segment uses the same
    // depth mapping as the horizontals and fades out toward the horizon.
    var segs = 32;
    for (var i = -45; i <= 45; i++) {
      var topX = cx + i * 10, bottomX = cx + i * (w / 4);
      var centerFactor = 1 - Math.min(0.4, Math.abs(i) * 0.08);
      for (var s = 0; s < segs; s++) {
        var z0 = s / segs, z1 = (s + 1) / segs;
        var f0 = Math.pow(z0, 3.5), f1 = Math.pow(z1, 3.5);
        var vs = depthStyle((z0 + z1) / 2);
        ctx.strokeStyle = 'rgba(0, 229, 255, ' + (vs.alpha * centerFactor) + ')';
        ctx.lineWidth = vs.width;
        ctx.beginPath();
        ctx.moveTo(topX + (bottomX - topX) * f0, horizon + (h - horizon) * f0);
        ctx.lineTo(topX + (bottomX - topX) * f1, horizon + (h - horizon) * f1);
        ctx.stroke();
      }
    }

    if (!reduced) {
      var bikeY = horizon + (h - horizon) * Math.pow(0.72, 3.5);
      var bikeX = ((t * 0.0875) % 1.3 - 0.15) * w;
      var trail = ctx.createLinearGradient(bikeX - 140, 0, bikeX, 0);
      trail.addColorStop(0, 'rgba(0, 229, 255, 0)');
      trail.addColorStop(1, 'rgba(0, 229, 255, 0.9)');
      ctx.strokeStyle = trail;
      ctx.lineWidth = 2.5;
      ctx.shadowColor = 'rgba(0, 229, 255, 0.9)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(bikeX - 140, bikeY);
      ctx.lineTo(bikeX, bikeY);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }
  }

  function loop(now) { draw(now); raf = requestAnimationFrame(loop); }
  function startLoop() { if (running) return; running = true; start = performance.now(); raf = requestAnimationFrame(loop); }
  function stopLoop() { running = false; cancelAnimationFrame(raf); }

  function sync() {
    if (document.documentElement.classList.contains('dark')) {
      resize();
      if (reduced) draw(performance.now()); else startLoop();
    } else {
      stopLoop();
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
  }

  new MutationObserver(sync).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', sync);
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopLoop(); else sync(); });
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
