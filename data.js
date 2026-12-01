/* Loads the editable content (content/*.json, edited through /admin), fills the page texts, then starts main.js.
   The texts already written in index.html stay as defaults: anything left empty in the admin keeps them. */
(function () {
  var ver = (document.currentScript && document.currentScript.src.split('?')[1]) || '';
  var get = function (u) {
    return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
  };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };
  var rel = function (p) { return String(p || '').trim().replace(/^\/+/, ''); };
  var str = function (v) { return v == null ? '' : String(v).trim(); };
  var has = function (v) { return v != null && String(v).trim() !== ''; };
  var list = function (v) { return Array.isArray(v) ? v.filter(Boolean) : []; };
  var $ = function (s) { return document.querySelector(s); };
  var $$ = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };

  function text(sel, v) { if (has(v)) $$(sel).forEach(function (e) { e.textContent = str(v); }); }

  function applySite(s) {
    if (!s) return;
    text('.hero-intro', s.heroIntro);
    text('.feat .head-r p', s.featuredIntro);
    text('.state-t', s.statement);
    text('#index .head > p', s.indexIntro);
    text('.ab-side > p', s.aboutIntro);
    text('.ct-k', s.contactPrompt);

    var sk = list(s.skills).filter(function (x) { return has(x.title); });
    if (sk.length && $('.skills')) $('.skills').innerHTML = sk.map(function (x) {
      return '<div><b>' + esc(str(x.title)) + '</b><p>' + esc(str(x.text)) + '</p></div>';
    }).join('');

    var it = list(s.interests).filter(function (x) { return has(x.title); });
    if (it.length && $('.ints')) $('.ints').innerHTML = it.map(function (x) {
      return '<li><b>' + esc(str(x.title)) + '</b><span>' + esc(str(x.text)) + '</span></li>';
    }).join('');

    var jobs = list(s.jobs).filter(function (x) { return has(x.org); });
    var j0 = $('.job');
    if (jobs.length && j0) {
      var blk = j0.parentNode;
      $$('.job').forEach(function (e) { e.remove(); });
      blk.insertAdjacentHTML('beforeend', jobs.map(function (x) {
        var pts = list(x.points).map(str).filter(Boolean);
        return '<div class="job"><span class="job-d">' + esc(str(x.date)) + '</span><h4>' + esc(str(x.org)) +
          (has(x.role) ? '<small>' + esc(str(x.role)) + '</small>' : '') + '</h4>' +
          (pts.length ? '<ul>' + pts.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul>' : '') + '</div>';
      }).join(''));
    }

    var edu = list(s.education).filter(function (x) { return has(x.school); });
    var e0 = $('.edu');
    if (edu.length && e0) {
      var eb = e0.parentNode;
      $$('.edu').forEach(function (e) { e.remove(); });
      eb.insertAdjacentHTML('beforeend', edu.map(function (x) {
        return '<div class="edu"><span class="job-d">' + esc(str(x.date)) + '</span><div><h4>' + esc(str(x.school)) + '</h4>' +
          (has(x.detail) ? '<p>' + esc(str(x.detail)) + '</p>' : '') + '</div></div>';
      }).join(''));
    }

    if (has(s.email)) {
      var em = str(s.email);
      $$('a[href^="mailto:"]').forEach(function (a) {
        a.href = 'mailto:' + em;
        if (a.closest('.marq')) a.setAttribute('aria-label', '发邮件给 ' + em); else a.textContent = em;
      });
    }
    if (has(s.phone)) $$('a[href^="tel:"]').forEach(function (a) {
      a.href = 'tel:' + str(s.phone).replace(/[^\d+]/g, ''); a.textContent = str(s.phone);
    });
    if (has(s.location)) {
      var clock = $('.clock');
      if (clock && clock.previousSibling) clock.previousSibling.nodeValue = str(s.location) + '，当地时间 ';
    }
    if (has(s.cv)) $$('a[href="cv.pdf"]').forEach(function (a) { a.setAttribute('href', rel(s.cv)); });
  }

  function toWork(w, sizes) {
    var o = {};
    ['id', 'title', 'cat', 'year', 'date', 'medium', 'size', 'desc', 'video', 'more'].forEach(function (k) { o[k] = str(w[k]); });
    o.cover = rel(w.cover);
    o.imgs = list(w.images).map(function (p) { var r = rel(p); return [r, sizes['/' + r]]; });
    o.boards = list(w.boards).map(function (p) { return [rel(p)]; });
    o.featured = parseInt(w.featured, 10) || 0;
    return o;
  }

  Promise.all([
    get('content/works.json'),
    get('content/site.json').catch(function () { return null; }),
    get('content/image-sizes.json').catch(function () { return {}; })
  ]).then(function (r) {
    try { applySite(r[1]); } catch (e) { console.error(e); }
    var seen = {};
    window.WORKS = list(r[0] && r[0].works).filter(function (w) {
      var ok = has(w.id) && has(w.cover) && !seen[w.id];
      seen[w.id] = true;
      return ok;
    }).map(function (w) { return toWork(w, r[2] || {}); });
  }).catch(function (e) {
    console.error('作品数据读取失败', e);
    window.WORKS = window.WORKS || [];
  }).then(function () {
    var s = document.createElement('script');
    s.src = 'main.js' + (ver ? '?' + ver : '');
    document.body.appendChild(s);
  });
})();
