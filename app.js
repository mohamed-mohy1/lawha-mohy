(function () {
  'use strict';

  var API = 'https://script.google.com/macros/s/AKfycby5-SMPhztKjgmbUzV9ebRSxyKpkZ-Ozjb8oTBLp2TkmLgbG6Er9kwA8EN55Nd1_r30-w/exec';
  var ST = { orders: [], customers: [], products: [], tasks: [], timeline: [], serverTime: '' };
  var KEY = '';
  var ready = false;

  /* ---------- أدوات ---------- */
  function $(id) { return document.getElementById(id); }
  function num(v) {
    if (v === '' || v === null || v === undefined) return 0;
    var n = Number(String(v).replace(/[^\d.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function fmt(n) { return Math.round(num(n)).toLocaleString('en-US'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function todayAr() {
    var d = new Date(), days = ['الأحد','الاتنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    return days[d.getDay()] + '، ' + d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function daysSince(dmy) {
    var p = String(dmy || '').split('/');
    if (p.length !== 3) return 0;
    var d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
    if (isNaN(d.getTime())) return 0;
    return Math.floor((Date.now() - d.getTime()) / 86400000);
  }
  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, 3000);
  }

  /* ---------- الشبكة ---------- */
  function load(done) {
    var s = document.createElement('script');
    var name = 'cb' + Date.now();
    window[name] = function (r) {
      delete window[name];
      if (s.parentNode) s.parentNode.removeChild(s);
      if (!r || !r.ok) { toast('مش قادر أجيب البيانات: ' + ((r && r.error) || 'خطأ')); return; }
      ST = r.data;
      ready = true;
      $('loading').hidden = true;
      renderAll();
      show('home');
      if (done) done();
    };
    s.src = API + '?key=' + encodeURIComponent(KEY) + '&callback=' + name + '&t=' + Date.now();
    s.onerror = function () { toast('مفيش نت — جرّب تاني'); };
    document.body.appendChild(s);
  }

  function write(action, payload) {
    var data = { action: action, key: KEY };
    for (var k in payload) data[k] = payload[k];
    var f = document.createElement('form');
    f.method = 'POST'; f.action = API; f.target = 'wpost'; f.style.display = 'none';
    var i = document.createElement('input');
    i.type = 'hidden'; i.name = 'payload'; i.value = JSON.stringify(data);
    f.appendChild(i); document.body.appendChild(f); f.submit();
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1500);
    toast('بيتحفظ في الشيت…');
    setTimeout(function () { load(); }, 2600);
  }

  /* ---------- حسابات ---------- */
  function calc(o) {
    var revenue = num(o.total) - num(o.shipping) - num(o.discount);
    var cost = num(o.cost) + num(o.packing) + num(o.fabric) + num(o.shipCost) + num(o.adCost);
    return { revenue: revenue, cost: cost, profit: revenue - cost };
  }
  function ordersSorted() {
    return ST.orders.slice().sort(function (a, b) { return num(b.id) - num(a.id); });
  }
  function money() {
    var sales = 0, collected = 0, due = 0, profit = 0, costs = 0;
    ST.orders.forEach(function (o) {
      sales += num(o.total) - num(o.shipping);
      collected += num(o.paid);
      due += num(o.remaining);
      var c = calc(o);
      profit += c.profit;
      costs += c.cost;
    });
    return { sales: sales, collected: collected, due: due, profit: profit, costs: costs };
  }

  /* ---------- البريفينج ---------- */
  function renderBrief() {
    var items = [];
    var waiting = ST.orders.filter(function (o) { return String(o.status) === 'لم يتم الشحن'; });
    if (waiting.length) {
      items.push({ c: 'g', t: waiting.length + ' أوردر مستني شحن', s: waiting.map(function (o) { return o.customer; }).slice(0, 3).join('، ') });
    }
    var late = waiting.filter(function (o) { return daysSince(o.date) >= 3; });
    if (late.length) {
      items.push({ c: 'r', t: late.length + ' منهم بقالهم ' + Math.max.apply(null, late.map(function (o) { return daysSince(o.date); })) + ' يوم', s: 'اتأخر شحنهم، ابدأ بيهم' });
    }
    var due = 0;
    ST.orders.forEach(function (o) { due += num(o.remaining); });
    if (due > 0) items.push({ c: 'y', t: 'فلوس عند العملاء: ' + fmt(due) + ' ج.م', s: 'هتتحصّل عند التسليم' });

    var low = ST.products.filter(function (p) { return String(p.stock) !== '' && num(p.stock) <= num(p.min || 2); });
    if (low.length) {
      items.push({ c: 'y', t: 'مخزون قليل: ' + low.length + ' منتج', s: low.map(function (p) { return p.name + (p.color ? ' ' + p.color : ''); }).join('، ') });
    }
    var openTasks = ST.tasks.filter(function (t) { return String(t.status) !== 'خلصت'; });
    if (openTasks.length) items.push({ c: 'g', t: openTasks.length + ' مهمة مفتوحة', s: openTasks[0].text });

    var html = '<h2>صباح الخير يا محمد</h2>';
    if (!items.length) {
      html += '<p class="none">مفيش حاجة مستنياك النهاردة — كل الأوردرات ماشية والمخزون تمام.</p>';
    } else {
      html += '<p class="lead">دي الحاجات اللي محتاجة منك النهاردة:</p><ul>';
      items.forEach(function (i) {
        html += '<li><span class="dot ' + i.c + '">!</span><div><b>' + esc(i.t) + '</b>' +
          (i.s ? '<div class="order-sub">' + esc(i.s) + '</div>' : '') + '</div></li>';
      });
      html += '</ul>';
    }
    $('brief').innerHTML = html;
  }

  /* ---------- الرئيسية ---------- */
  function renderHome() {
    renderBrief();
    var m = money();
    var stats = [
      { k: 'مبيعات (بدون شحن)', v: m.sales, c: 'green' },
      { k: 'المحصّل', v: m.collected, c: '' },
      { k: 'عند العملاء', v: m.due, c: m.due > 0 ? 'gold' : '' },
      { k: 'صافي الربح المتوقع', v: m.profit, c: m.profit < 0 ? 'warn' : 'green' }
    ];
    $('stats').innerHTML = stats.map(function (s) {
      return '<div class="stat ' + s.c + '"><span class="k">' + s.k + '</span><div class="v">' + fmt(s.v) + '<small>ج.م</small></div></div>';
    }).join('');

    var tl = ST.timeline.slice().reverse().slice(0, 6);
    $('recent').innerHTML = tl.length ? tl.map(function (e) {
      return '<div class="tx"><div><div class="t">' + esc(e.status) + '</div>' +
        '<div class="d">أوردر ' + esc(e.order) + ' · ' + esc(e.at) + '</div></div></div>';
    }).join('') : '<div class="empty">لسه مفيش حركة مسجلة.</div>';
  }

  /* ---------- الطلبات ---------- */
  function statusClass(s) {
    if (s === 'اتسلّم') return 'done';
    if (s === 'اتشحن') return 'sent';
    return 'new';
  }
  function renderOrders() {
    var list = ordersSorted();
    $('orders-count').textContent = list.length + ' أوردر';
    if (!list.length) { $('orders-list').innerHTML = '<div class="empty">مفيش أوردرات لسه.</div>'; return; }
    $('orders-list').innerHTML = list.map(function (o) {
      var c = calc(o);
      return '<div class="order" data-id="' + esc(o.id) + '">' +
        '<div class="order-top"><span class="order-id">أوردر #' + esc(o.id) + ' · ' + esc(o.date) + '</span>' +
        '<span class="chip ' + statusClass(o.status) + '">' + esc(o.status) + '</span></div>' +
        '<div class="order-name">' + esc(o.customer) + '</div>' +
        '<div class="order-sub">' + esc(o.product) + '</div>' +
        '<div class="order-nums">' +
        '<div class="onum"><span class="k">الإجمالي</span><div class="v">' + fmt(o.total) + '<small> ج.م</small></div></div>' +
        '<div class="onum rest"><span class="k">الباقي</span><div class="v">' + fmt(o.remaining) + '<small> ج.م</small></div></div>' +
        '<div class="onum profit ' + (c.profit < 0 ? 'loss' : '') + '"><span class="k">الربح</span><div class="v">' + fmt(c.profit) + '<small> ج.م</small></div></div>' +
        '</div></div>';
    }).join('');
  }

  function loadContact(id) {
    var s = document.createElement('script');
    var name = 'oc' + Date.now();
    window[name] = function (r) {
      delete window[name];
      if (s.parentNode) s.parentNode.removeChild(s);
      var box = document.getElementById('contact-box');
      if (!box) return;
      if (!r || !r.ok) { box.innerHTML = '<div class="empty">مش قادر أجيب بيانات التواصل دلوقتي.</div>'; return; }
      var d = r.data || {};
      box.innerHTML = '<div class="d-sec">بيانات التواصل</div><div class="d-grid">' +
        '<div class="d-box"><span class="k">الموبايل</span><div class="v" style="font-size:14px">' + esc(d.phone || '—') + '</div></div>' +
        '<div class="d-box" style="grid-column:1/-1"><span class="k">العنوان</span><div class="v" style="font-size:13px;font-weight:600">' + esc(d.address || '—') + '</div></div></div>' +
        (d.phone ? '<a class="btn-main" style="text-align:center;text-decoration:none;display:block" href="tel:' +
          esc(String(d.phone).split('/')[0].replace(/\s/g, '')) + '">اتصل بالعميل</a>' : '');
    };
    s.src = API + '?key=' + encodeURIComponent(KEY) + '&action=order&id=' + encodeURIComponent(id) + '&callback=' + name + '&t=' + Date.now();
    document.body.appendChild(s);
  }

  function openDetail(id) {
    var o = null;
    ST.orders.forEach(function (x) { if (String(x.id) === String(id)) o = x; });
    if (!o) return;
    var c = calc(o);
    var evs = ST.timeline.filter(function (e) { return String(e.order) === String(o.id); });
    var html = '<div class="sheet-head"><h2>أوردر #' + esc(o.id) + '</h2><button type="button" class="x" data-close="2">✕</button></div>' +
      '<div class="d-head"><div><div class="d-name">' + esc(o.customer) + '</div>' +
      '<div class="d-sub">' + esc(o.product) + '</div>' +
      '<div class="d-sub">' + esc(o.area || '') + '</div></div></div>' +
      '<div id="contact-box"></div>' +
      '<div class="status-row">' +
      ['لم يتم الشحن', 'اتشحن', 'اتسلّم'].map(function (s) {
        return '<button data-status="' + s + '" data-id="' + esc(o.id) + '" class="' + (o.status === s ? 'on' : '') + '">' + s + '</button>';
      }).join('') + '</div>' +
      '<div class="d-grid">' +
      '<div class="d-box"><span class="k">الإجمالي</span><div class="v">' + fmt(o.total) + ' ج.م</div></div>' +
      '<div class="d-box"><span class="k">المدفوع</span><div class="v">' + fmt(o.paid) + ' ج.م</div></div>' +
      '<div class="d-box neg"><span class="k">الباقي</span><div class="v">' + fmt(o.remaining) + ' ج.م</div></div>' +
      '<div class="d-box"><span class="k">الشحن للعميل</span><div class="v">' + fmt(o.shipping) + ' ج.م</div></div>' +
      '</div>' +
      '<div class="d-sec">حساب الربح</div>' +
      '<div class="d-grid">' +
      '<div class="d-box"><span class="k">الصافي بعد الشحن والخصم</span><div class="v">' + fmt(c.revenue) + '</div></div>' +
      '<div class="d-box neg"><span class="k">التكلفة</span><div class="v">' + fmt(c.cost) + '</div></div>' +
      '<div class="d-box"><span class="k">منتج</span><div class="v">' + fmt(o.cost) + '</div></div>' +
      '<div class="d-box"><span class="k">تغليف</span><div class="v">' + fmt(o.packing) + '</div></div>' +
      '<div class="d-box"><span class="k">قماش</span><div class="v">' + fmt(o.fabric) + '</div></div>' +
      '<div class="d-box"><span class="k">شحن عليّا</span><div class="v">' + fmt(o.shipCost) + '</div></div>' +
      '<div class="d-box"><span class="k">إعلان</span><div class="v">' + fmt(o.adCost) + '</div></div>' +
      '<div class="d-box ' + (c.profit < 0 ? 'neg' : 'pos') + '"><span class="k">الربح</span><div class="v">' + fmt(c.profit) + '</div></div>' +
      '</div>' +
      '<div class="d-sec">التايم لاين</div>' +
      (evs.length ? '<div class="tl">' + evs.map(function (e) {
        return '<div class="ev">' + esc(e.status) + '<span class="at">' + esc(e.at) + (e.note ? ' · ' + esc(e.note) : '') + '</span></div>';
      }).join('') + '</div>' : '<div class="empty">مفيش حركة مسجلة على الأوردر ده.</div>');

    $('detail-body').innerHTML = html;
    $('detail').hidden = false;
    loadContact(o.id);
  }

  /* ---------- العملاء ---------- */
  function renderCustomers() {
    var list = ST.customers.slice().reverse();
    $('customers-count').textContent = list.length + ' عميل';
    $('customers-list').innerHTML = list.length ? list.map(function (c) {
      return '<div class="prod"><div><div class="nm">' + esc(c.name) + '</div>' +
        '<div class="sub">' + esc(c.area || '') + (c.phone ? ' · ' + esc(c.phone) : '') + '</div></div>' +
        '<div class="qty"><div class="n">' + fmt(c.orders) + '</div><div class="l">أوردر · ' + fmt(c.total) + ' ج.م</div></div></div>';
    }).join('') : '<div class="empty">مفيش عملاء مسجلين.</div>';
  }

  /* ---------- المخزون ---------- */
  function renderProducts() {
    var list = ST.products;
    $('products-count').textContent = list.length + ' منتج';
    $('products-list').innerHTML = list.length ? list.map(function (p) {
      var unknown = String(p.stock) === '';
      var low = !unknown && num(p.stock) <= num(p.min || 2);
      return '<div class="prod ' + (low ? 'low' : '') + '">' +
        '<div><div class="nm">' + esc(p.name) + (p.color ? ' — ' + esc(p.color) : '') + '</div>' +
        '<div class="sub">بيع ' + fmt(p.price) + ' · تكلفة ' + fmt(p.cost) + '</div></div>' +
        '<div class="qty"><div class="n">' + (unknown ? '؟' : fmt(p.stock)) + '</div>' +
        '<div class="l">' + (unknown ? 'الكمية مش مسجلة' : (low ? 'قليل' : 'متاح')) + '</div>' +
        '<div class="stepper"><button data-stock="' + p._row + '" data-step="-1">−</button>' +
        '<button data-stock="' + p._row + '" data-step="1">+</button></div></div></div>';
    }).join('') : '<div class="empty">مفيش منتجات مسجلة. ضيف أول منتج.</div>';
  }

  /* ---------- المهام ---------- */
  function renderTasks() {
    var open = ST.tasks.filter(function (t) { return String(t.status) !== 'خلصت'; });
    $('tasks-count').textContent = open.length + ' مفتوحة';
    var list = ST.tasks.slice().reverse();
    $('tasks-list').innerHTML = list.length ? list.map(function (t) {
      var done = String(t.status) === 'خلصت';
      return '<div class="item ' + (done ? 'done' : '') + '">' +
        '<div class="box" data-task="' + t._row + '" data-done="' + (done ? '0' : '1') + '">' + (done ? '✓' : '') + '</div>' +
        '<div class="txt">' + esc(t.text) +
        (t.order ? '<span class="tag">مرتبطة بأوردر #' + esc(t.order) + '</span>' : '') + '</div></div>';
    }).join('') : '<div class="empty">مفيش مهام.</div>';
  }

  function renderAll() {
    renderHome(); renderOrders(); renderCustomers(); renderProducts(); renderTasks();
  }

  /* ---------- التابات ---------- */
  var VIEWS = ['home', 'orders', 'customers', 'products', 'tasks'];
  function show(v) {
    VIEWS.forEach(function (x) { $('view-' + x).hidden = (x !== v); });
    Array.prototype.forEach.call($('tabs').children, function (b) {
      b.classList.toggle('on', b.getAttribute('data-view') === v);
    });
    window.scrollTo(0, 0);
  }
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (b) show(b.getAttribute('data-view'));
  });

  /* ---------- شيتات ---------- */
  function closeSheets() { $('sheet').hidden = true; $('detail').hidden = true; $('psheet').hidden = true; }
  document.addEventListener('click', function (e) {
    var c = e.target.getAttribute && e.target.getAttribute('data-close');
    if (c) { closeSheets(); return; }
    var order = e.target.closest && e.target.closest('.order');
    if (order) { openDetail(order.getAttribute('data-id')); return; }
    var st = e.target.getAttribute && e.target.getAttribute('data-status');
    if (st) { write('setStatus', { id: e.target.getAttribute('data-id'), status: st }); closeSheets(); return; }
    var sk = e.target.getAttribute && e.target.getAttribute('data-stock');
    if (sk) {
      var row = Number(sk), step = Number(e.target.getAttribute('data-step'));
      var prod = null;
      ST.products.forEach(function (p) { if (Number(p._row) === row) prod = p; });
      if (prod) write('setStock', { row: row, stock: Math.max(num(prod.stock) + step, 0) });
      return;
    }
    var tk = e.target.getAttribute && e.target.getAttribute('data-task');
    if (tk) { write('toggleTask', { row: Number(tk), status: e.target.getAttribute('data-done') === '1' ? 'خلصت' : 'مفتوحة' }); return; }
  });

  $('add-order').addEventListener('click', function () { $('sheet').hidden = false; });
  $('add-product').addEventListener('click', function () { $('psheet').hidden = false; });

  var of = $('order-form');
  function profitPreview() {
    var v = function (n) { return num(of[n].value); };
    var revenue = v('total') - v('shipping') - v('discount');
    var cost = v('cost') + v('packing') + v('fabric') + v('shipCost') + v('adCost');
    $('form-profit').textContent = fmt(revenue - cost);
  }
  ['total', 'paid', 'shipping', 'discount', 'cost', 'packing', 'fabric', 'shipCost', 'adCost'].forEach(function (n) {
    of[n].addEventListener('input', profitPreview);
  });

  of.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new Date();
    var order = {
      date: ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(),
      customer: of.customer.value.trim(),
      phone: of.phone.value.trim(),
      area: of.area.value.trim(),
      address: of.address.value.trim(),
      product: of.product.value.trim(),
      total: num(of.total.value),
      paid: num(of.paid.value),
      shipping: num(of.shipping.value),
      discount: num(of.discount.value),
      cost: num(of.cost.value),
      packing: num(of.packing.value),
      fabric: num(of.fabric.value),
      shipCost: num(of.shipCost.value),
      adCost: num(of.adCost.value),
      status: 'لم يتم الشحن'
    };
    write('addOrder', { order: order });
    of.reset(); profitPreview(); closeSheets(); show('orders');
  });

  $('product-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var pf = $('product-form');
    write('addProduct', {
      product: {
        name: pf.name.value.trim(), color: pf.color.value.trim(),
        price: num(pf.price.value), cost: num(pf.cost.value),
        stock: pf.stock.value === '' ? '' : num(pf.stock.value),
        min: num(pf.min.value) || 2
      }
    });
    pf.reset(); closeSheets(); show('products');
  });

  $('task-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('task-input').value.trim();
    if (!v) return;
    write('addTask', { task: { text: v } });
    $('task-input').value = '';
  });

  /* ---------- تشغيل ---------- */
  $('today').textContent = todayAr();
  var hash = (location.hash || '').replace(/^#/, '');
  var m = hash.match(/k=([^&]+)/);
  if (m) {
    KEY = decodeURIComponent(m[1]);
    try { localStorage.setItem('lawha.key', KEY); } catch (e) {}
    history.replaceState(null, '', location.pathname + location.search);
  } else {
    try { KEY = localStorage.getItem('lawha.key') || ''; } catch (e) {}
  }

  if (!KEY) {
    $('loading').innerHTML = 'اللوحة محتاجة مفتاح التفعيل مرة واحدة.<br>افتح اللينك اللي فيه المفتاح من نفس الموبايل.';
    return;
  }
  load();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
  }
})();
