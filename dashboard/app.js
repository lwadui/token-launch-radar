// Token Launch Radar — board, filters, detail view and live-token view.
// Reads window.RADAR, written by main.ts from the sealed snapshot. No network.
(function () {
  'use strict';
  var R = window.RADAR;
  if (!R) { document.body.textContent = 'Radar data failed to load.'; return; }

  var PAGE = 25;
  var state = { q: '', cat: '', chain: '', sort: 'implied', minTvl: 0, watchOnly: false, page: 0 };

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function money(n) {
    if (n == null) return '—';
    if (n >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (n >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (n >= 1e3) return '$' + (n / 1e3).toFixed(1) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n == null) return '—';
    var v = (Math.round(n * 100) / 100).toFixed(1) + '%';
    return '<span class="' + (n > 0 ? 'pos' : n < 0 ? 'neg' : '') + '">' + (n > 0 ? '+' : '') + v + '</span>';
  }
  function ageText(days) {
    if (days == null) return '—';
    if (days < 30) return days + 'd';
    if (days < 365) return Math.floor(days / 30) + 'mo';
    var y = Math.floor(days / 365), m = Math.floor((days % 365) / 30);
    return y + 'y' + (m ? ' ' + m + 'mo' : '');
  }

  // ---- header stats -------------------------------------------------------
  var noToken = R.rows.length;
  $('stats').innerHTML =
    '<div class="stat"><b>' + R.board_size + '</b><span>protocols ranked</span></div>' +
    '<div class="stat"><b>' + R.watchlist_size + '</b><span>on the watchlist</span></div>' +
    '<div class="stat"><b>' + R.early_size + '</b><span>early finds below the floor</span></div>' +
    '<div class="stat"><b>' + R.live_size + '</b><span>live tokens set aside</span></div>';
  $('asOf').textContent = R.as_of;
  $('modelVer').textContent = R.model_version;

  // ---- filter controls ----------------------------------------------------
  var cats = [], chains = [];
  R.rows.forEach(function (r) {
    if (r.category && cats.indexOf(r.category) < 0) cats.push(r.category);
    r.chains.forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  cats.sort(); chains.sort();
  cats.forEach(function (c) { $('cat').appendChild(new Option(c, c)); });
  chains.forEach(function (c) { $('chain').appendChild(new Option(c, c)); });

  function readHash() {
    var h = location.hash.replace(/^#/, '');
    var out = {};
    h.split('&').forEach(function (part) {
      var kv = part.split('=');
      if (kv[0]) out[kv[0]] = decodeURIComponent(kv[1] || '');
    });
    return out;
  }
  function applyHash() {
    var h = readHash();
    if (h.detail) { showDetail(h.detail); return; }
    if (h.cat) { state.cat = h.cat; $('cat').value = h.cat; }
    if (h.chain) { state.chain = h.chain; $('chain').value = h.chain; }
    if (h.watchlist === '1') { state.watchOnly = true; $('watchOnly').checked = true; }
    if (h.q) { state.q = h.q; $('q').value = h.q; }
    state.page = 0;
    showTab('board');
    renderBoard();
  }

  // ---- tabs ---------------------------------------------------------------
  var tabs = { board: 'view-board', live: 'view-live', method: 'view-method' };
  function showTab(name) {
    Object.keys(tabs).forEach(function (k) { $(tabs[k]).hidden = k !== name; });
    $('view-detail').hidden = true;
    document.querySelectorAll('#tabs button').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tab') === name);
    });
    if (name === 'live') renderLive();
  }
  document.querySelectorAll('#tabs button').forEach(function (b) {
    b.addEventListener('click', function () { history.replaceState(null, '', '#'); showTab(b.getAttribute('data-tab')); });
  });

  // ---- board --------------------------------------------------------------
  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = R.rows.filter(function (r) {
      if (state.watchOnly && !r.watchlist) return false;
      if (state.cat && r.category !== state.cat) return false;
      if (state.chain && r.chains.indexOf(state.chain) < 0) return false;
      if (r.tvl_usd < state.minTvl) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    var by = {
      implied: function (a, b) { return a.rank - b.rank; },
      tvl: function (a, b) { return b.tvl_usd - a.tvl_usd; },
      growth: function (a, b) { return (b.change_7d == null ? -1e9 : b.change_7d) - (a.change_7d == null ? -1e9 : a.change_7d); },
      age: function (a, b) { return (b.age_days == null ? -1 : b.age_days) - (a.age_days == null ? -1 : a.age_days); },
      name: function (a, b) { return a.name < b.name ? -1 : a.name > b.name ? 1 : 0; },
    }[state.sort];
    return rows.sort(by);
  }

  function renderBoard() {
    var rows = filtered();
    var pages = Math.max(1, Math.ceil(rows.length / PAGE));
    if (state.page >= pages) state.page = pages - 1;
    var slice = rows.slice(state.page * PAGE, state.page * PAGE + PAGE);
    $('count').textContent = rows.length + ' of ' + R.board_size + ' ranked protocols' +
      (state.watchOnly ? ' · watchlist only' : '') +
      (state.cat ? ' · ' + state.cat : '') +
      (state.chain ? ' · ' + state.chain : '');
    $('rows').innerHTML = slice.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '">' +
        '<td>' + r.rank + '</td>' +
        '<td class="name"><b>' + esc(r.name) + (r.watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '</b><span>' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 2).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td>' +
        '<td class="num">' + ageText(r.age_days) + '</td>' +
        '<td class="num value">' + money(r.implied_value_usd) + '</td>' +
        '<td><button type="button" data-detail="' + esc(r.slug) + '">Farm →</button></td>' +
        '</tr>';
    }).join('') || '<tr><td colspan="9">No protocols match these filters.</td></tr>';
    $('pageinfo').textContent = 'Page ' + (state.page + 1) + ' of ' + pages;
    $('prev').disabled = state.page === 0;
    $('next').disabled = state.page >= pages - 1;
  }

  $('rows').addEventListener('click', function (e) {
    var b = e.target.closest('[data-detail]');
    var tr = e.target.closest('tr[data-slug]');
    var slug = b ? b.getAttribute('data-detail') : tr ? tr.getAttribute('data-slug') : null;
    if (slug) { location.hash = '#detail=' + slug; }
  });
  $('prev').addEventListener('click', function () { if (state.page > 0) { state.page--; renderBoard(); } });
  $('next').addEventListener('click', function () { state.page++; renderBoard(); });
  $('q').addEventListener('input', function () { state.q = this.value; state.page = 0; renderBoard(); });
  $('cat').addEventListener('change', function () { state.cat = this.value; state.page = 0; renderBoard(); });
  $('chain').addEventListener('change', function () { state.chain = this.value; state.page = 0; renderBoard(); });
  $('sort').addEventListener('change', function () { state.sort = this.value; renderBoard(); });
  $('minTvl').addEventListener('change', function () { state.minTvl = +this.value; state.page = 0; renderBoard(); });
  $('watchOnly').addEventListener('change', function () { state.watchOnly = this.checked; state.page = 0; renderBoard(); });
  $('reset').addEventListener('click', function () {
    state = { q: '', cat: '', chain: '', sort: 'implied', minTvl: 0, watchOnly: false, page: 0 };
    $('q').value = ''; $('cat').value = ''; $('chain').value = ''; $('sort').value = 'implied';
    $('minTvl').value = '0'; $('watchOnly').checked = false;
    history.replaceState(null, '', '#');
    renderBoard();
  });

  // ---- detail -------------------------------------------------------------
  function splitStep(s) {
    var m = s.match(/^(.*?)\s*Cost:\s*(.*?)\s*Time:\s*(.*?)\.?$/);
    if (!m) return { text: s, cost: '', time: '' };
    return { text: m[1], cost: m[2], time: m[3] };
  }
  function factor(label, mult, max) {
    var w = Math.max(4, Math.min(100, (mult / max) * 100));
    return '<div class="factor"><span>' + label + '</span>' +
      '<div class="bar"><i style="width:' + w.toFixed(0) + '%"></i></div>' +
      '<b>×' + mult.toFixed(2) + '</b></div>';
  }
  function showDetail(slug) {
    var r = null;
    R.rows.forEach(function (x) { if (x.slug === slug) r = x; });
    if (!r) { showTab('board'); renderBoard(); return; }
    Object.keys(tabs).forEach(function (k) { $(tabs[k]).hidden = true; });
    $('view-detail').hidden = false;
    document.querySelectorAll('#tabs button').forEach(function (b) { b.classList.remove('active'); });
    var steps = r.farm_steps.map(function (s) {
      var p = splitStep(s);
      return '<li>' + esc(p.text) +
        (p.cost || p.time ? '<div class="cost">Cost: ' + esc(p.cost) + ' · Time: ' + esc(p.time) + '</div>' : '') + '</li>';
    }).join('');
    $('detail').innerHTML =
      '<div class="detail"><h2>#' + r.rank + ' ' + esc(r.name) + (r.watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '</h2>' +
      '<p class="meta">' + esc(r.slug) + ' · ' + esc(r.category || 'Uncategorised') + ' · ' + esc(r.chains.join(', ') || '—') +
      ' · tracked since ' + esc(r.listed_at || 'unknown') + ' · records no token</p>' +
      '<div class="grid">' +
      '<div class="kv"><span>Implied value</span><b>' + money(r.implied_value_usd) + '</b></div>' +
      '<div class="kv"><span>TVL</span><b>' + money(r.tvl_usd) + '</b></div>' +
      '<div class="kv"><span>7-day change</span><b>' + (r.change_7d == null ? '—' : (r.change_7d > 0 ? '+' : '') + r.change_7d.toFixed(1) + '%') + '</b></div>' +
      '<div class="kv"><span>Age</span><b>' + ageText(r.age_days) + '</b></div>' +
      '</div>' +
      '<h3>How the value is worked out</h3>' +
      '<div class="breakdown">' +
      '<div class="factor"><span>Base: TVL × ' + r.category_multiple.toFixed(2) + '</span><div class="bar"><i style="width:100%"></i></div><b>' + money(r.tvl_usd * r.category_multiple) + '</b></div>' +
      factor('Growth', r.growth_multiplier, 1.9) +
      factor('Maturity', r.maturity_multiplier, 1.2) +
      factor('Chains', r.chain_multiplier, 1.2) +
      '</div>' +
      '<p class="note">Base ' + money(r.tvl_usd) + ' × ' + r.category_multiple.toFixed(2) + ' (category multiple for ' + esc(r.category || 'uncategorised') + ')' +
      ' × ' + r.growth_multiplier.toFixed(2) + ' (growth) × ' + r.maturity_multiplier.toFixed(2) + ' (maturity) × ' + r.chain_multiplier.toFixed(2) +
      ' (chains) = ' + money(r.implied_value_usd) + '.</p>' +
      '<h3>How to farm it</h3><ol class="steps">' + steps + '</ol>' +
      '<p class="note">This radar does not predict whether or when ' + esc(r.name) + ' issues a token. “Records no token” means DefiLlama’s record carries none — the protocol may still have one its record does not carry. Never pay to claim anything.</p></div>';
    window.scrollTo(0, 0);
  }
  $('back').addEventListener('click', function () { history.replaceState(null, '', '#'); showTab('board'); renderBoard(); });

  // ---- live ---------------------------------------------------------------
  function renderLive() {
    $('liveRows').innerHTML = R.live.map(function (r) {
      return '<tr><td class="name"><b>' + esc(r.name) + '</b><span>' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || '—') + '</td>' +
        '<td>' + esc(r.chains.slice(0, 2).join(', ') || '—') + '</td>' +
        '<td class="num">' + money(r.tvl_usd) + '</td>' +
        '<td class="num value">' + money(r.mcap_usd) + '</td>' +
        '<td class="num">' + pct(r.change_7d) + '</td></tr>';
    }).join('');
  }

  window.addEventListener('hashchange', applyHash);
  applyHash();
})();
