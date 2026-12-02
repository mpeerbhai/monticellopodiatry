// Animated walking directions over a building map.
// Plays each route as a trail of footsteps once the map scrolls into view,
// then stops with the first (preferred) route shown. A button replays it.
(function () {
  var fig = document.querySelector('[data-walk]');
  if (!fig) return;
  var data = JSON.parse(fig.querySelector('script[type="application/json"]').textContent);
  var routes = data.routes, doors = data.doors || [];
  var pop = fig.querySelector('.walk-pop');
  var DOOR_PAUSE = 2600;
  var svg = fig.querySelector('svg.walk');
  var img = fig.querySelector('img');
  var btn = fig.querySelector('.walk-replay');
  var NS = 'http://www.w3.org/2000/svg';
  var timers = [];

  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }
  function later(fn, ms) { timers.push(setTimeout(fn, ms)); }
  function hidePop() { if (pop) { pop.classList.remove('on'); pop.hidden = true; } }
  function showPop(door) {
    if (!pop) return;
    pop.style.left = (door[0] / 14) + '%';
    pop.style.top = (door[1] / 8.4) + '%';
    pop.hidden = false;
    requestAnimationFrame(function () { pop.classList.add('on'); });
  }
  // Index of the last footstep before the route reaches a locked door, or -1
  function doorStop(steps, L) {
    var best = -1, bestD = L * 2.5, door = null;
    doors.forEach(function (dr) {
      steps.forEach(function (s, i) {
        var d = Math.hypot(s.x - dr[0], s.y - dr[1]);
        if (d < bestD) { bestD = d; best = i; door = dr; }
      });
    });
    return best < 0 ? null : { i: best, door: door };
  }
  function reset() {
    hidePop();
    timers.forEach(clearTimeout); timers = [];
    while (svg.firstChild) svg.removeChild(svg.firstChild);
  }

  // Footprint size in map units, larger when the map is shown small (phones)
  function footLength() {
    var scale = (img.clientWidth || 1400) / 1400;
    return Math.max(24, 11 / scale);
  }

  // Positions of alternating left/right footprints along a polyline
  function stepsFor(points, L) {
    var out = [], gap = L * 1.15, carry = gap / 2, side = 1;
    for (var i = 0; i < points.length - 1; i++) {
      var x1 = points[i][0], y1 = points[i][1], x2 = points[i + 1][0], y2 = points[i + 1][1];
      var dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      for (var d = carry; d <= len; d += gap) {
        out.push({ x: x1 + ux * d - uy * side * L * 0.3, y: y1 + uy * d + ux * side * L * 0.3,
                   a: Math.atan2(dy, dx) * 180 / Math.PI + 90 });
        side = -side;
      }
      carry = d - len;
    }
    return out;
  }

  function footprint(parent, s, L, color, instant) {
    var g = el('g', { 'class': instant ? 'foot shown' : 'foot',
                      transform: 'translate(' + s.x.toFixed(1) + ' ' + s.y.toFixed(1) + ') rotate(' + s.a.toFixed(1) + ')' }, parent);
    var style = { fill: color, stroke: '#fff', 'stroke-width': (L * 0.08).toFixed(1) };
    el('ellipse', Object.assign({ cx: 0, cy: (-L * 0.14).toFixed(1), rx: (L * 0.24).toFixed(1), ry: (L * 0.3).toFixed(1) }, style), g);
    el('ellipse', Object.assign({ cx: 0, cy: (L * 0.33).toFixed(1), rx: (L * 0.17).toFixed(1), ry: (L * 0.16).toFixed(1) }, style), g);
    if (!instant) requestAnimationFrame(function () { g.classList.add('shown'); });
  }

  function highlight(route) {
    var c = route.card;
    el('rect', { 'class': 'walk-card', x: c[0], y: c[1], width: c[2], height: c[3], rx: 12,
                 stroke: route.color }, svg);
  }

  // Draw a whole route at once (end state, or reduced motion)
  function showRoute(route) {
    var L = footLength(), trail = el('g', {}, svg);
    highlight(route);
    stepsFor(route.points, L).forEach(function (s) { footprint(trail, s, L, route.color, true); });
  }

  function play() {
    reset();
    btn.disabled = true;
    var t = 0, L = footLength();
    routes.forEach(function (route) {
      var steps = stepsFor(route.points, L);
      var stepMs = Math.min(140, Math.max(60, 2600 / steps.length));
      var trail;
      later(function () {
        while (svg.firstChild) svg.removeChild(svg.firstChild);
        highlight(route);
        trail = el('g', {}, svg);
      }, t);
      var stop = doorStop(steps, L), extra = 0;
      steps.forEach(function (s, i) {
        later(function () { footprint(trail, s, L, route.color, false); }, t + 300 + i * stepMs + extra);
        if (stop && i === stop.i) {
          var at = t + 300 + i * stepMs + extra + stepMs;
          later(function () { showPop(stop.door); }, at);
          later(hidePop, at + DOOR_PAUSE - 250);
          extra += DOOR_PAUSE;
        }
      });
      t += 300 + steps.length * stepMs + extra + 1200;
    });
    later(function () {
      reset();
      showRoute(routes[0]);
      btn.disabled = false;
      btn.textContent = 'Replay walking directions';
    }, t);
  }

  btn.addEventListener('click', play);
  btn.hidden = false;

  // Always start on its own once the map is mostly on screen; the button is only for replays
  if (!('IntersectionObserver' in window)) { play(); return; }
  var io = new IntersectionObserver(function (entries) {
    if (entries[0].isIntersecting) { io.disconnect(); play(); }
  }, { threshold: 0.35 });
  io.observe(img);
})();
