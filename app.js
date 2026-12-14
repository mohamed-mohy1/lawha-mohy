(function () {
  'use strict';

  var D = window.LAWHA || { summary: {}, orders: [], transactions: [], sheetUrl: '' };

  /* ---------- تخزين على الموبايل ---------- */
  function load(key, fallback) {
    try {
      var v = localStorage.getItem('lawha.' + key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) { return fallback; }
  }
  function save(key, val) {
    try { localStorage.setItem('lawha.' + key, JSON.stringify(val)); } catch (e) {}
  }

  var S = {
    status: load('status', {}),
    orders: load('orders', []),
    tasks: load('tasks', [
      { id: 1, text: 'شحن أوردر رحمة كامل', done: false },
      { id: 2, text: 'شحن أوردر محمود سالمان', done: false },
      { id: 3, text: 'قفل صفحة فيسبوك حراء', done: false }
    ]),
    ideas: load('ideas', [
      { id: 1, text: 'فيديو كل يوم بفكرة مختلفة — من الكريديت المجاني', date: '14 ديسمبر' }
    ])
  };

  /* ---------- أدوات ---------- */
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];

  function num(n) {
    n = Math.round(Number(n) || 0);
    return n.toLocaleString('en-US');
  }
  function shortDate(d) {
    var p = String(d || '').split('/');
    if (p.length === 3) {
      var m = parseInt(p[1], 10);
      if (m >= 1 && m <= 12) return parseInt(p[0], 10) + ' ' + MONTHS[m - 1];
    }
    return d || '';
  }
  function todayAr() {
    var d = new Date();
    var days = ['الأحد','الاتنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    return days[d.getDay()] + '، ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function $(id) { return document.getElementById(id); }
  function make(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  var toastTimer = null;
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }

  /* ---------- الحالة ---------- */
  var STATUSES = ['لم يتم الشحن', 'اتشحن', 'اتسلّم'];
  function statusClass(s) {
    if (s === 'اتسلّم') return 'done';
    if (s === 'اتشحن') return 'sent';
    return 'new';
  }
  function allOrders() {
    var base = (D.orders || []).map(function (o) {
      var copy = {};
      for (var k in o) copy[k] = o[k];
      copy.status = S.status['s' + o.id] || o.status;
      copy.local = false;
      return copy;
    });
    return base.concat(S.orders);
  }

  /* ---------- الرئيسية ---------- */
  function renderHome() {
    var sm = D.summary || {};
    var stats = [
      { k: 'المحصّل في إيدك', v: sm.collected, c: 'green' },
      { k: 'عند العملاء (هيوصلك)', v: sm.withCustomers, c: 'gold' },
      { k: 'مصاريف مدفوعة', v: sm.expenses, c: '' },
      { k: 'المكسب لو الكل اتحصّل', v: sm.netIfAll, c: sm.netIfAll < 0 ? 'warn' : 'green' }
    ];
    var box = $('stats');
    box.innerHTML = '';
    stats.forEach(function (s) {
      var d = make('div', 'stat ' + s.c,
        '<span class="k">' + s.k + '</span>' +
        '<div class="v">' + num(s.v) + '<small>ج.م</small></div>');
      box.appendChild(d);
    });

    var orders = allOrders();
    var notShipped = orders.filter(function (o) { return o.status === 'لم يتم الشحن'; }).length;
    $('mini-orders').innerHTML =
      '<div><div class="m-t">الطلبات</div><div class="m-v">' + orders.length + ' أوردر</div></div>' +
      '<div><div class="m-t">لسه ما اتحنش</div><div class="m-v">' + notShipped + '</div></div>' +
      '<div><div class="m-t">متوسط الأوردر</div><div class="m-v">' + num(sm.avgOrder) + ' ج.م</div></div>';

    var list = $('tx-list');
    list.innerHTML = '';
    (D.transactions || []).slice(0, 6).forEach(function (t) {
      var cls = t.type === 'دخل' ? 'in' : (t.type === 'شحن مكتب' ? 'neutral' : 'out');
      var sign = t.type === 'دخل' ? '+' : (t.type === 'شحن مكتب' ? '' : '−');
      var row = make('div', 'tx',
        '<div class="l"><div class="t">' + t.label + '</div>' +
        '<div class="d">' + shortDate(t.date) + ' · ' + t.category + '</div></div>' +
        '<div class="a ' + cls + '">' + sign + num(t.amount) + '</div>');
      list.appendChild(row);
    });

    var link = $('sheet-link');
    if (D.sheetUrl) link.href = D.sheetUrl;
  }

  /* ---------- الطلبات ---------- */
  function renderOrders() {
    var wrap = $('orders-list');
    var orders = allOrders();
    $('orders-count').textContent = orders.length + ' أوردر';
    wrap.innerHTML = '';

    if (!orders.length) {
      wrap.appendChild(make('div', 'empty', 'مفيش أوردرات لسه. اضغط «أوردر جديد» وسجّل أول واحد.'));
      return;
    }

    orders.forEach(function (o) {
      var card = make('div', 'order');
      var chip = make('button', 'chip ' + statusClass(o.status), o.status);
      chip.type = 'button';
      chip.addEventListener('click', function () {
        var next = STATUSES[(STATUSES.indexOf(o.status) + 1) % STATUSES.length];
        if (o.local) {
          S.orders.forEach(function (x) { if (x.id === o.id) x.status = next; });
          save('orders', S.orders);
        } else {
          S.status['s' + o.id] = next;
          save('status', S.status);
        }
        renderOrders();
        renderHome();
        toast('الحالة بقت: ' + next);
      });

      var top = make('div', 'order-top');
      top.appendChild(make('span', 'order-id', 'أوردر #' + o.id + ' · ' + shortDate(o.date)));
      top.appendChild(chip);
      card.appendChild(top);

      card.appendChild(make('div', 'order-name',
        o.customer + (o.local ? '<span class="local-tag">جديد</span>' : '')));
      card.appendChild(make('div', 'order-sub', [o.product, o.area].filter(Boolean).join(' · ')));

      var nums = make('div', 'order-nums',
        '<div class="onum"><span class="k">الإجمالي</span><div class="v">' + num(o.total) + '<small> ج.م</small></div></div>' +
        '<div class="onum"><span class="k">المدفوع</span><div class="v">' + num(o.paid) + '<small> ج.م</small></div></div>' +
        '<div class="onum rest"><span class="k">الباقي</span><div class="v">' + num(o.remaining) + '<small> ج.م</small></div></div>');
      card.appendChild(nums);

      var foot = make('div', 'order-foot');
      if (o.phone) {
        var call = make('a', 'call', 'اتصل بالعميل');
        call.href = 'tel:' + String(o.phone).replace(/\s/g, '');
        foot.appendChild(call);
      }
      if (o.local) {
        var send = make('button', '', 'ابعت نسخة');
        send.type = 'button';
        send.addEventListener('click', function () {
          var txt = 'أوردر جديد — ' + o.customer + '\n' +
            'المنطقة: ' + (o.area || '-') + '\n' +
            'المنتج: ' + (o.product || '-') + '\n' +
            'الإجمالي: ' + num(o.total) + ' ج.م، المدفوع: ' + num(o.paid) + '، الباقي: ' + num(o.remaining) +
            (o.phone ? '\nالموبايل: ' + o.phone : '') +
            (o.note ? '\nملاحظات: ' + o.note : '');
          copyText(txt);
        });
        foot.appendChild(send);

        var del = make('button', '', 'حذف');
        del.type = 'button';
        del.addEventListener('click', function () {
          if (!confirm('تحذف الأوردر ده؟')) return;
          S.orders = S.orders.filter(function (x) { return x.id !== o.id; });
          save('orders', S.orders);
          renderOrders(); renderHome();
        });
        foot.appendChild(del);
      }
      if (foot.children.length) card.appendChild(foot);
      wrap.appendChild(card);
    });
  }

  function copyText(txt) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(function () {
        toast('اتنسخ — ابعته لإنستنكت على واتساب');
      }, function () { fallbackCopy(txt); });
    } else { fallbackCopy(txt); }
  }
  function fallbackCopy(txt) {
    var ta = document.createElement('textarea');
    ta.value = txt;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); toast('اتنسخ — ابعته لإنستنكت على واتساب'); }
    catch (e) { toast('مش عارف أنسخ، اكتبه بيدك'); }
    document.body.removeChild(ta);
  }

  /* ---------- المهام ---------- */
  function renderTasks() {
    var wrap = $('tasks-list');
    wrap.innerHTML = '';
    var open = S.tasks.filter(function (t) { return !t.done; }).length;
    $('tasks-count').textContent = open + ' مفتوحة';

    if (!S.tasks.length) {
      wrap.appendChild(make('div', 'empty', 'مفيش مهام. اكتب مهمة فوق وابدأ.')); return;
    }
    S.tasks.forEach(function (t) {
      var row = make('div', 'item' + (t.done ? ' done' : ''));
      var box = make('div', 'box', t.done ? '✓' : '');
      box.addEventListener('click', function () {
        t.done = !t.done; save('tasks', S.tasks); renderTasks();
      });
      var txt = make('div', 'txt', t.text);
      var del = make('button', 'del', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'حذف');
      del.addEventListener('click', function () {
        S.tasks = S.tasks.filter(function (x) { return x.id !== t.id; });
        save('tasks', S.tasks); renderTasks();
      });
      row.appendChild(box); row.appendChild(txt); row.appendChild(del);
      wrap.appendChild(row);
    });
  }

  /* ---------- الأفكار ---------- */
  function renderIdeas() {
    var wrap = $('ideas-list');
    wrap.innerHTML = '';
    $('ideas-count').textContent = S.ideas.length + ' فكرة';
    if (!S.ideas.length) {
      wrap.appendChild(make('div', 'empty', 'مفيش أفكار مسجلة. أي فكرة تيجي في بالك اكتبها هنا.')); return;
    }
    S.ideas.forEach(function (i) {
      var card = make('div', 'idea-card', '<div class="t">' + escapeHtml(i.text) + '</div><div class="d">' + (i.date || '') + '</div>');
      var del = make('button', 'del', '✕');
      del.type = 'button';
      del.setAttribute('aria-label', 'حذف');
      del.style.cssText = 'float:left;border:none;background:none;color:#b8bfb8;font-size:16px;cursor:pointer';
      del.addEventListener('click', function () {
        S.ideas = S.ideas.filter(function (x) { return x.id !== i.id; });
        save('ideas', S.ideas); renderIdeas();
      });
      card.appendChild(del);
      wrap.appendChild(card);
    });
  }
  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- التابات ---------- */
  var VIEWS = ['home', 'orders', 'tasks', 'ideas'];
  function show(view) {
    VIEWS.forEach(function (v) { $('view-' + v).hidden = (v !== view); });
    Array.prototype.forEach.call($('tabs').children, function (b) {
      b.classList.toggle('on', b.getAttribute('data-view') === view);
    });
    window.scrollTo(0, 0);
  }
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (b) show(b.getAttribute('data-view'));
  });

  /* ---------- شاشة الأوردر ---------- */
  var sheet = $('sheet');
  function openSheet() { sheet.hidden = false; }
  function closeSheet() { sheet.hidden = true; }
  $('add-order').addEventListener('click', openSheet);
  sheet.addEventListener('click', function (e) {
    if (e.target.getAttribute('data-close')) closeSheet();
  });

  var form = $('order-form');
  function recalc() {
    var t = Number(form.total.value) || 0;
    var p = Number(form.paid.value) || 0;
    $('form-remaining').textContent = num(Math.max(t - p, 0));
  }
  form.total.addEventListener('input', recalc);
  form.paid.addEventListener('input', recalc);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var total = Number(form.total.value) || 0;
    var paid = Number(form.paid.value) || 0;
    var maxId = 0;
    allOrders().forEach(function (o) { if (o.id > maxId) maxId = o.id; });
    var d = new Date();
    var o = {
      id: maxId + 1,
      date: ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(),
      customer: form.customer.value.trim(),
      area: form.area.value.trim(),
      product: form.product.value.trim(),
      total: total,
      paid: paid,
      remaining: Math.max(total - paid, 0),
      phone: form.phone.value.trim(),
      note: form.note.value.trim(),
      status: 'لم يتم الشحن',
      local: true
    };
    S.orders.push(o);
    save('orders', S.orders);
    form.reset();
    recalc();
    closeSheet();
    show('orders');
    renderOrders(); renderHome();
    toast('اتحفظ على الموبايل — ابعت نسخة عشان يتسجل في الشيت');
  });

  /* ---------- مهام وأفكار ---------- */
  $('task-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('task-input').value.trim();
    if (!v) return;
    var maxId = 0;
    S.tasks.forEach(function (t) { if (t.id > maxId) maxId = t.id; });
    S.tasks.unshift({ id: maxId + 1, text: v, done: false });
    save('tasks', S.tasks);
    $('task-input').value = '';
    renderTasks();
  });

  $('idea-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('idea-input').value.trim();
    if (!v) return;
    var maxId = 0;
    S.ideas.forEach(function (i) { if (i.id > maxId) maxId = i.id; });
    var d = new Date();
    S.ideas.unshift({ id: maxId + 1, text: v, date: d.getDate() + ' ' + MONTHS[d.getMonth()] });
    save('ideas', S.ideas);
    $('idea-input').value = '';
    renderIdeas();
  });

  /* ---------- تشغيل ---------- */
  $('today').textContent = todayAr();
  renderHome();
  renderOrders();
  renderTasks();
  renderIdeas();
  recalc();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
