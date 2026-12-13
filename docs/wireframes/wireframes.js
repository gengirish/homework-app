/* Wireframe state switcher. Each screen has panels marked data-state-panel="name".
   Links with href="#name" and buttons with data-goto="name" show that panel.
   Without JavaScript every panel is shown one after another. */
(function () {
  var doc = document;
  doc.documentElement.classList.add('js');
  var panels = Array.prototype.slice.call(doc.querySelectorAll('[data-state-panel]'));
  if (!panels.length) return;
  var names = panels.map(function (p) { return p.getAttribute('data-state-panel'); });
  var first = names[0];
  var status = doc.getElementById('wf-state-status');

  function show(name) {
    if (names.indexOf(name) === -1) name = first;
    panels.forEach(function (p) {
      var on = p.getAttribute('data-state-panel') === name;
      p.hidden = !on;
    });
    Array.prototype.forEach.call(doc.querySelectorAll('a[data-state-btn]'), function (a) {
      var on = a.getAttribute('href') === '#' + name;
      if (on) { a.setAttribute('aria-current', 'true'); } else { a.removeAttribute('aria-current'); }
    });
    Array.prototype.forEach.call(doc.querySelectorAll('.chips a[href^="#"]'), function (a) {
      if (a.getAttribute('href') === '#' + name) { a.setAttribute('aria-current', 'true'); }
      else { a.removeAttribute('aria-current'); }
    });
    if (status) {
      var btn = doc.querySelector('a[data-state-btn][href="#' + name + '"]');
      status.textContent = 'Showing state: ' + (btn ? btn.textContent : name);
    }
  }

  function fromHash() { return (location.hash || '').replace(/^#/, '') || first; }

  doc.addEventListener('click', function (e) {
    var t = e.target;
    while (t && t !== doc && !(t.matches && (t.matches('a[href^="#"]') || t.matches('[data-goto]')))) t = t.parentNode;
    if (!t || t === doc) return;
    var name = t.getAttribute('data-goto') || (t.getAttribute('href') || '').slice(1);
    if (names.indexOf(name) === -1) return;
    e.preventDefault();
    if (window.history && history.replaceState) history.replaceState(null, '', '#' + name);
    show(name);
    var main = doc.getElementById('content');
    if (main && main.getBoundingClientRect().top < 0) main.scrollIntoView();
  });

  window.addEventListener('hashchange', function () { show(fromHash()); });
  show(fromHash());
})();
