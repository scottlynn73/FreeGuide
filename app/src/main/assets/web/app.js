// FreeGuide – Freeview EPG for Android TV / Fire TV
var PX_MIN = 4, ROW_H = 46, CH_W = 150, MIN = 60e3, HALF = 30 * MIN;
var cfg, apps = [], chans = [], loadedTo = 0, viewStart, anchor, ci = 0, pi = 0, row0 = 0, busy = false;

var $ = function (id) { return document.getElementById(id); };
var floor30 = function (t) { return Math.floor(t / HALF) * HALF; };
var gone = function (e) { return e.e <= Date.now() && !e.od; }; // finished, no catch-up
var hm = function (t) { return new Date(t).toTimeString().slice(0, 5); };
var winMs = function () { return (innerWidth - 48 - CH_W) / PX_MIN * MIN; };
var rows = function () { return Math.floor((innerHeight - 32 - 130 - 22) / ROW_H); };
var parseT = function (s) { return Date.parse(s.replace(/([+-]\d\d)(\d\d)$/, '$1:$2')); };
function dur(d) {
  var m = /PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/.exec(d) || [];
  return ((+m[1] || 0) * 60 + (+m[2] || 0) + (+m[3] || 0) / 60) * MIN;
}

function toast(msg) {
  var t = $('toast'); t.textContent = msg; t.style.display = 'block';
  clearTimeout(toast.h); toast.h = setTimeout(function () { t.style.display = 'none'; }, 3000);
}

function load(start) {
  return fetch('api/tv-guide?nid=' + cfg.nid + '&start=' + start).then(function (r) { return r.json(); }).then(function (j) {
    j.data.programs.forEach(function (p) {
      var ch = chans.find(function (c) { return c.id === p.service_id; });
      if (!ch) {
        ch = { id: p.service_id, name: p.title, ev: [],
               map: cfg.channels.find(function (c) { return new RegExp(c.match, 'i').test(p.title); }) };
        chans.push(ch);
      }
      (p.events || []).forEach(function (e) {
        var s = parseT(e.start_time);
        if (ch.ev.some(function (x) { return x.s === s; })) return;
        ch.ev.push({ s: s, e: s + dur(e.duration), t: e.main_title, sub: e.secondary_title || '',
                     img: e.image_url || e.fallback_image_url, od: e.on_demand });
      });
      ch.ev.sort(function (a, b) { return a.s - b.s; });
    });
    loadedTo = Math.max(loadedTo, (start + 86400) * 1000);
  });
}

function idxAt(c, t) {
  var ev = chans[c].ev, i = ev.findIndex(function (x) { return x.e > t; });
  return i < 0 ? ev.length - 1 : i;
}

function resolveApp(key) {
  var a = cfg.apps[key], re = new RegExp(a.label, 'i');
  var hit = apps.find(function (x) { return a.packages.indexOf(x.pkg) >= 0; }) ||
            apps.find(function (x) { return re.test(x.label); });
  return hit && hit.pkg;
}

function catchup(od) {
  var link = (od && od.player_links && od.player_links.tv && od.player_links.tv.program_url) || '';
  for (var i = 0; i < cfg.catchup.length; i++) {
    var m = new RegExp(cfg.catchup[i].match).exec(link);
    if (m) return cfg.catchup[i].url.replace('$1', m[1]);
  }
  return '';
}

function play() {
  var ch = chans[ci], ev = ch.ev[pi], now = Date.now(), url;
  if (!ev) return;
  if (gone(ev)) { pi = idxAt(ci, now); render(); return toast('That show has finished'); }
  if (ev.s > now) return toast('Starts at ' + hm(ev.s));
  if (!ch.map) return toast('No player set for ' + ch.name);
  if (ev.e > now) url = ch.map.live || '';
  else if (ev.od) url = catchup(ev.od);
  else return toast('Not available on demand');
  var pkg = resolveApp(ch.map.app);
  if (!pkg) return toast(cfg.apps[ch.map.app].name + ' is not installed');
  if (!window.Android) return toast('Would open ' + pkg + ' ' + url);
  var err = Android.launch(pkg, url);
  if (err) toast(err);
}

function render() {
  var now = Date.now(), vEnd = viewStart + winMs(), n = rows(), ch = chans[ci], ev = ch && ch.ev[pi];
  if (ci < row0) row0 = ci;
  if (ci >= row0 + n) row0 = ci - n + 1;

  if (ev) {
    var badge = ev.s <= now && ev.e > now ? '<span class="badge live">LIVE</span>'
              : ev.e <= now ? (ev.od ? '<span class="badge od">CATCH UP</span>' : '')
              : '<span class="badge soon">UPCOMING</span>';
    $('info').innerHTML = (ev.img ? '<img src="' + ev.img + '">' : '') +
      '<div><p>' + ch.name + '</p><h1>' + ev.t + '</h1><p>' + ev.sub + '</p><p>' +
      hm(ev.s) + ' – ' + hm(ev.e) + ' &nbsp;' + badge + '</p></div>';
  }

  var x = function (t) { return CH_W + (t - viewStart) / MIN * PX_MIN; }, h = '';
  for (var t = viewStart; t < vEnd; t += HALF) h += '<span style="left:' + (x(t) - CH_W) + 'px">' + hm(t) + '</span>';
  $('times').innerHTML = h;

  h = now > viewStart && now < vEnd ? '<div id="nowline" style="left:' + x(now) + 'px"></div>' : '';
  chans.slice(row0, row0 + n).forEach(function (c, r) {
    h += '<div class="row"><div class="ch' + (c.map ? '' : ' none') + '">' + c.name + '</div>';
    c.ev.forEach(function (e, i) {
      if (e.e <= viewStart || e.s >= vEnd) return;
      var l = Math.max(x(e.s), CH_W), w = Math.min(x(e.e), CH_W + winMs() / MIN * PX_MIN) - l;
      var cls = 'ev' + (row0 + r === ci && i === pi ? ' sel' : '') + (e.s <= now && e.e > now ? ' now' : '') + (gone(e) ? ' past' : '');
      h += '<div class="' + cls + '" data-c="' + (row0 + r) + '" data-i="' + i + '" style="left:' + l + 'px;width:' + w + 'px">' + e.t + '</div>';
    });
    h += '</div>';
  });
  $('grid').innerHTML = h;
}

function move(dc, dp) {
  if (busy) return;
  if (dc) {
    ci = Math.max(0, Math.min(chans.length - 1, ci + dc));
    pi = idxAt(ci, anchor);
    if (gone(chans[ci].ev[pi])) pi = idxAt(ci, Date.now());
  } else {
    var ev = chans[ci].ev;
    if (dp < 0 && pi > 0 && gone(ev[pi - 1])) return;
    if (dp > 0 && pi === ev.length - 1) { // past loaded data: fetch next day
      busy = true;
      return load(loadedTo / 1000).then(function () { busy = false; move(0, 1); });
    }
    pi = Math.max(0, Math.min(ev.length - 1, pi + dp));
    var e = ev[pi];
    if (e.s >= viewStart + winMs() || e.e <= viewStart) viewStart = floor30(e.s);
    anchor = Math.max(e.s, viewStart);
  }
  render();
}

document.addEventListener('keydown', function (k) {
  var map = { 37: [0, -1], 39: [0, 1], 38: [-1, 0], 40: [1, 0], 33: [-rows(), 0], 34: [rows(), 0] };
  if (map[k.keyCode]) { k.preventDefault(); move(map[k.keyCode][0], map[k.keyCode][1]); }
  else if (k.keyCode === 13 || k.keyCode === 23) { k.preventDefault(); play(); }
});

document.addEventListener('click', function (e) {
  var d = e.target.dataset;
  if (d && d.c) { ci = +d.c; pi = +d.i; anchor = chans[ci].ev[pi].s; render(); play(); }
});

fetch('config.json').then(function (r) { return r.json(); }).then(function (c) {
  cfg = c;
  apps = window.Android ? JSON.parse(Android.apps()) : [];
  var d = new Date(); d.setHours(0, 0, 0, 0);
  return load(d.getTime() / 1000);
}).then(function () {
  chans = chans.filter(function (c) { return c.ev.length; });
  anchor = Date.now();
  viewStart = floor30(anchor);
  ci = 0; pi = idxAt(0, anchor);
  render();
  setInterval(function () { if (gone(chans[ci].ev[pi])) pi = idxAt(ci, Date.now()); render(); }, MIN);
}).catch(function (e) { toast('Guide failed to load: ' + e); });
