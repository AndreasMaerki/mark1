function applyTheme() {
  var saved = null;
  try { saved = localStorage.getItem('theme'); } catch (e) {}
  document.documentElement.classList.toggle('dark', saved !== 'light');
  var btn = document.querySelector('.theme-toggle');
  if (btn) btn.textContent = saved === 'light' ? 'DARK MODE' : 'LIGHT MODE';
}

document.addEventListener('DOMContentLoaded', function () {
  applyTheme();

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
