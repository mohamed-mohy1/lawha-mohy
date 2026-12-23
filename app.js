(function () {
  'use strict';

  var API = 'https://script.google.com/macros/s/AKfycbyitSq5L473lLK9J828YHpA6f1MTPtuWHHmgT-JIDuKSgRKJkowROTbcibWyBoYIfU0GQ/exec';
  var ST = { orders: [], customers: [], products: [], tasks: [], timeline: [], messages: [], team: [] };
  var BUILD = '23/12-02';
  var KEY = '';
  var ME = 'محمد';

  /* ===== تخزين على الموبايل (الطلاب والعبادة) ===== */
  function lsGet(k, dflt) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function dkey(d) {
    d = d || new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function uid() { return String(Date.now()) + '-' + Math.floor(Math.random() * 10000); }
  var STU = lsGet('lawha.students.v1', { students: [], lessons: [] });
  var WOR = lsGet('lawha.worship.v1', { days: {} });
  if (!STU.students) STU.students = [];
  if (!STU.lessons) STU.lessons = [];
  if (!WOR.days) WOR.days = {};
  function saveStu() { lsSet('lawha.students.v1', STU); }
  function saveWor() { lsSet('lawha.worship.v1', WOR); }

  function $(id) { return document.getElementById(id); }
  function num(v) {
    if (v === '' || v === null || v === undefined) return 0;
    var n = Number(String(v).replace(/[^\d.\-]/g, ''));
    return isNaN(n) ? 0 : n;
  }
  function fmt(n) { return Math.round(num(n)).toLocaleString('en-US'); }
  function neg(x){ return '<bdi dir="ltr">' + String(x).replace('-', '\u2212') + '</bdi>'; }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function todayAr() {
    var d = new Date(), days = ['الأحد','الاتنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
    return days[d.getDay()] + '، ' + d.getDate() + ' ' + MONTHS[d.getMonth()];
  }
  function daysSince(dmy) {
    var p = String(dmy || '').split('/');
    if (p.length !== 3) return 0;
    var d = new Date(Number(p[2]), Number(p[1]) - 1, Number(p[0]));
    if (isNaN(d.getTime())) return 0;
    return Math.floor((Date.now() - d.getTime()) / 86400000);
  }
  var tt;
  function toast(m) {
    var t = $('toast'); t.textContent = m; t.hidden = false;
    clearTimeout(tt); tt = setTimeout(function () { t.hidden = true; }, 3200);
  }

  /* شبكة */
  var LOADING = false, VIEW = 'home';
  function load(done, quiet) {
    if (LOADING) return;
    LOADING = true;
    var s = document.createElement('script');
    var name = 'cb' + Date.now();
    window[name] = function (r) {
      LOADING = false;
      delete window[name];
      if (s.parentNode) s.parentNode.removeChild(s);
      if (!r || !r.ok) { toast('مش قادر أجيب البيانات'); return; }
      ST = r.data;
      $('loading').hidden = true;
      renderAll();
      if (!quiet) show('home');
      else if (VIEW === 'chat') setTimeout(scrollChat, 60);
      if (done) done();
    };
    s.src = API + '?key=' + encodeURIComponent(KEY) + '&callback=' + name + '&t=' + Date.now();
    document.body.appendChild(s);
  }
  function write(action, payload, msg, skipReload) {
    var data = { action: action, key: KEY };
    for (var k in payload) data[k] = payload[k];
    var f = document.createElement('form');
    f.method = 'POST'; f.action = API; f.target = 'wpost'; f.style.display = 'none';
    var i = document.createElement('input');
    i.type = 'hidden'; i.name = 'payload'; i.value = JSON.stringify(data);
    f.appendChild(i); document.body.appendChild(f); f.submit();
    setTimeout(function () { if (f.parentNode) f.parentNode.removeChild(f); }, 1500);
    toast(msg || 'بيتحفظ في الشيت…');
    if (!skipReload) setTimeout(function () { load(); }, 2600);
  }

  /* تغيير حالة الأوردر: بنحفظ وبنتأكد من الشيت إنها اتخزنت فعلًا */
  function writeStatus(id, status) {
    write('setStatus', { id: id, status: status }, 'بتتحفظ الحالة…', true);
    setTimeout(function () {
      load(function () {
        var o = null;
        ST.orders.forEach(function (x) { if (String(x.id) === String(id)) o = x; });
        openDetail(id);
        if (o && String(o.status) === status) toast('اتحفظت: ' + status);
        else toast('الحالة ما اتحفظتش — جرب تاني');
      }, true);
    }, 2800);
  }

  /* حساب */
  function calc(o) {
    var revenue = num(o.total) - num(o.shipping) - num(o.discount);
    var cost = num(o.cost) + num(o.packing) + num(o.fabric) + num(o.shipCost);
    return { revenue: revenue, cost: cost, profit: revenue - cost, ad: num(o.adCost) };
  }
  function ordersSorted() { return ST.orders.slice().sort(function (a, b) { return num(b.id) - num(a.id); }); }
  function money() {
    var sales = 0, collected = 0, due = 0, contribution = 0, ads = 0;
    ST.orders.forEach(function (o) {
      sales += num(o.total) - num(o.shipping);
      collected += num(o.paid); due += num(o.remaining);
      var c = calc(o);
      contribution += c.profit;
      ads += c.ad;
    });
    /* فلوس العميل = أوردر لسه ما اتسلّمش. فلوس شركة الشحن = اتسلّم والفلوس ما وصلتش ليّا. */
    var custOwed = 0, courOwed = 0, custRem = 0, courRem = 0, custCount = 0, courCount = 0;
    var courFee = 0, courFeeUnknown = 0;
    ST.orders.forEach(function (o) {
      var owed = num(o.total) - num(o.paid);
      if (owed <= 0) return;
      if (isDelivered(o.status)) {
        courOwed += owed; courRem += num(o.remaining); courCount++;
        var fee = num(o.shipping);
        if (fee > 0) courFee += fee; else courFeeUnknown++;
      }
      else { custOwed += owed; custRem += num(o.remaining); custCount++; }
    });
    var ex = ST.expenses || null;
    var bizAds = (ex && num(ex.ads) > 0) ? num(ex.ads) : ads;
    var fuel = ex ? num(ex.fuel) : 0;
    var other = ex ? num(ex.other) : 0;
    var inventory = ex ? num(ex.inventory) : 0;
    var spend = bizAds + fuel + other;
    return { sales: sales, collected: collected, due: due, contribution: contribution,
             custOwed: custOwed, courOwed: courOwed, custRem: custRem, courRem: courRem,
             custCount: custCount, courCount: courCount,
             courFee: courFee, courFeeUnknown: courFeeUnknown,
             ourHeld: courOwed - courFee, ourCash: collected,
             ads: bizAds, fuel: fuel, other: other, inventory: inventory, spend: spend,
             profit: contribution - spend };
  }

  /* الرئيسية */
  function renderHome() {
    var m = money();
    var waiting = ST.orders.filter(function (o) { return String(o.status) === 'لم يتم الشحن'; });
    var line = 'أرباح الأوردرات ' + fmt(m.contribution);
    if (m.ads) line += ' − إعلان ' + fmt(m.ads);
    if (m.fuel) line += ' − بنزين ' + fmt(m.fuel);
    if (m.other) line += ' − مصاريف ' + fmt(m.other);
    line += ' = ' + fmt(m.profit).replace('-', '\u2212') + ' ج.م';
    $('hero').innerHTML =
      '<div class="eyebrow">الربح بعد كل المصاريف</div>' +
      '<div class="big"><bdi dir="ltr">' + fmt(m.profit).replace('-', '\u2212') + '</bdi><small> ج.م</small></div>' +
      '<div class="sub">' + (ST.orders.length ? line : 'لسه مفيش أوردرات') + '</div>' +
      (m.inventory ? '<div class="sub2">مخزون اتدفع ' + fmt(m.inventory) + ' ج.م — بضاعة، مش مصروف</div>' : '') +
      '<div class="split">' +
      '<div><div class="k">مبيعات</div><div class="v">' + fmt(m.sales) + '</div></div>' +
      '<div><div class="k">محصّل</div><div class="v">' + fmt(m.collected) + '</div></div>' +
      '<div><div class="k">عند العملاء</div><div class="v">' + fmt(m.custOwed) + '</div></div>' +
      '<div><div class="k">عند شركة الشحن</div><div class="v">' + fmt(m.courOwed) + '</div></div>' +
      '</div>';

    var items = [];
    var owing = ST.orders.filter(function (o) { return num(o.remaining) > 0; });
    var mc = document.getElementById('moneycard');
    if (mc) {
      mc.innerHTML = '<h2>الفلوس</h2>' +
        '<div class="split">' +
        '<div><div class="k">عند شركة الشحن</div><div class="v">' + fmt(m.courOwed) + '</div></div>' +
        '<div><div class="k">حق شركة الشحن</div><div class="v">' + fmt(m.courFee) + '</div></div>' +
        '<div><div class="k">فلوسنا معاهم</div><div class="v">' + fmt(m.ourHeld) + '</div></div>' +
        '</div>' +
        '<div class="sub" style="margin-top:10px">' +
        'اتحصّل في إيدنا ' + fmt(m.ourCash) + ' ج.م · عند العملاء ' + fmt(m.custOwed) + ' ج.م في ' + m.custCount + ' أوردر' +
        '</div>' +
        '<div class="sub2">إجمالي فلوسنا: ' + fmt(m.ourHeld + m.ourCash) + ' ج.م</div>' +
        (m.courFeeUnknown > 0 ? '<div class="sub2" style="color:#e0b34a">' + m.courFeeUnknown + ' أوردر شحنه مش معروف — مش محسوب في حق شركة الشحن</div>' : '');
    }
    if (waiting.length) items.push({ c: '', t: waiting.length + ' أوردر مستني شحن', s: waiting.map(function (o) { return o.customer; }).slice(0, 3).join('، ') });
    var late = waiting.filter(function (o) { return daysSince(o.date) >= 3; });
    if (late.length) items.push({ c: 'r', t: late.length + ' منهم متأخر ' + Math.max.apply(null, late.map(function (o) { return daysSince(o.date); })) + ' يوم', s: 'ابدأ بيهم النهاردة' });
    if (m.custOwed > 0) items.push({ c: '', t: 'فلوس عند العملاء ' + fmt(m.custOwed) + ' ج.م', s: 'في ' + m.custCount + ' أوردر لسه ما اتسلّمش' });
    if (m.courOwed > 0) items.push({ c: '', t: 'فلوس عند شركة الشحن ' + fmt(m.courOwed) + ' ج.م', s: 'في ' + m.courCount + ' أوردر اتسلّم — تتحصّل منهم' });
    var low = ST.products.filter(function (p) { return String(p.stock) !== '' && num(p.stock) <= num(p.min || 2); });
    if (low.length) items.push({ c: '', t: 'مخزون قليل: ' + low.length + ' منتج', s: low.map(function (p) { return p.name + (p.color ? ' ' + p.color : ''); }).join('، ') });
    var openT = ST.tasks.filter(function (t) { return String(t.status) !== 'خلصت'; });
    if (openT.length) items.push({ c: '', t: openT.length + ' مهمة مفتوحة', s: openT[0].text });

    var html = '<h2>النهاردة</h2>';
    if (!items.length) html += '<p class="none">مفيش حاجة مستنياك — كله ماشي تمام.</p>';
    else {
      html += '<p class="lead">اللي محتاج منك وقفة:</p><ul>';
      items.forEach(function (i) {
        html += '<li><span class="dot ' + i.c + '">!</span><div><b>' + esc(i.t) + '</b>' +
          (i.s ? '<div class="order-sub">' + esc(i.s) + '</div>' : '') + '</div></li>';
      });
      html += '</ul>';
    }
    $('brief').innerHTML = html;

    $('quick').innerHTML =
      '<button data-go="customers">العملاء (' + ST.customers.length + ')</button>' +
      '<button data-go="tasks">المهام (' + ST.tasks.filter(function (t) { return String(t.status) !== 'خلصت'; }).length + ')</button>';

    var tl = ST.timeline.slice().reverse().slice(0, 5);
    $('recent').innerHTML = tl.length ? tl.map(function (e) {
      return '<div class="tx"><div><div class="t">' + esc(e.status) + '</div><div class="d">أوردر ' + esc(e.order) + ' · ' + esc(e.at) + '</div></div></div>';
    }).join('') : '<div class="empty">لسه مفيش حركة.</div>';
  }

  /* الطلبات */
  function statusClass(s) {
    if (s === 'اتسلّم') return 'done';
    if (s === 'اتشحن') return 'sent';
    return 'new';
  }
  function renderOrders() {
    var list = ordersSorted();
    $('orders-count').textContent = list.length + ' أوردر';
    $('orders-list').innerHTML = list.length ? list.map(function (o) {
      var c = calc(o);
      return '<div class="order" data-id="' + esc(o.id) + '">' +
        '<div class="order-top"><span class="order-id">أوردر #' + esc(o.id) + ' · ' + esc(o.date) + '</span>' +
        '<span class="chip ' + statusClass(o.status) + '">' + esc(o.status) + '</span>' +
        (isDelivered(o.status) && num(o.remaining) > 0 ? '<span class="chip">الفلوس لسه</span>' : '') +
        (num(o.shipping) <= 0 ? '<span class="chip">شحن مش معروف</span>' : '') + '</div>' +
        '<div class="order-name">' + esc(o.customer) + '</div>' +
        '<div class="order-sub">' + esc(o.product) + '</div>' +
        '<div class="order-nums">' +
        '<div class="onum"><span class="k">الإجمالي</span><div class="v">' + fmt(o.total) + '<small> ج.م</small></div></div>' +
        '<div class="onum rest"><span class="k">الباقي</span><div class="v">' + neg(fmt(o.remaining)) + '<small> ج.م</small></div></div>' +
        '<div class="onum profit ' + (c.profit < 0 ? 'loss' : '') + '"><span class="k">الربح</span><div class="v">' + neg(fmt(c.profit)) + '<small> ج.م</small></div></div>' +
        '</div></div>';
    }).join('') : '<div class="empty">مفيش أوردرات.</div>';
  }

  function waMessage(o) {
    var n = o.customer || '';
    if (String(o.status) === 'تم التسليم') return 'أهلاً ' + n + '، أتمنى طقم حراء يكون عجبك. لو في أي حاجة كلمني وأنا أظبطها.';
    if (String(o.status) === 'تم الشحن') return 'أهلاً ' + n + '، أوردرك من حراء اتحرك مع شركة الشحن وهيوصلك قريب. لو محتاج أي حاجة أنا معاك.';
    return 'أهلاً ' + n + '، أوردرك من حراء اتسجل وبيتجهز دلوقتي. هبلغك أول ما يطلع للشحن إن شاء الله.';
  }

  function renderMoneyBox(o, addr) {
    var mb = document.getElementById('money-box');
    if (!mb) return;
    var owed = num(o.remaining) + num(o.shipping);
    var delivered = isDelivered(o.status);
    var label = delivered
      ? (owed > 0 ? 'اتسلّم — الفلوس عند شركة الشحن' : 'اتسلّم والفلوس اتحصّلت')
      : (owed > 0 ? 'لسه ما اتسلّمش' : 'الفلوس كاملة');
    var fee = num(o.shipping);
    var gov = govOf({ address: addr || '' });
    var feeLine = fee > 0
      ? 'حق شركة الشحن: ' + fmt(fee) + ' ج.م' + (gov ? ' (' + esc(gov) + ')' : ' — المحافظة مش مكتوبة، الرقم من الشيت')
      : 'شحن مش معروف — محتاج المحافظة';
    mb.innerHTML = '<div class="d-sec">الفلوس</div><div class="d-grid">' +
      '<div class="d-box ' + (owed > 0 ? 'neg' : 'pos') + '"><span class="k">' + (owed > 0 ? 'لسه على العميل' : 'اتحصّلت بالكامل') + '</span><div class="v">' + neg(fmt(owed)) + ' ج.م</div></div>' +
      '<div class="d-box"><span class="k">حالة الفلوس</span><div class="v" style="font-size:13px">' + esc(label) + '</div></div>' +
      '<div class="d-box" style="grid-column:1/-1"><span class="k">شركة الشحن</span><div class="v" style="font-size:13px">' + feeLine + '</div></div>' +
      '</div>' +
      (owed > 0 ? '<button type="button" class="btn-main" data-collect="' + esc(o.id) + '" data-amount="' + owed + '" style="margin-top:10px">' + (delivered ? 'استلمت الفلوس من شركة الشحن (' : 'استلمت الفلوس من العميل (') + fmt(owed) + ' ج.م)</button>' : '');
  }

  function collectMoney(id, amount) {
    write('addPayment', { id: id, amount: num(amount) }, 'بنسجل إن الفلوس اتحصّلت…', true);
    setTimeout(function () {
      load(function () {
        var o = null;
        ST.orders.forEach(function (x) { if (String(x.id) === String(id)) o = x; });
        openDetail(id);
        if (o && num(o.remaining) === 0) toast('اتسجلت: الفلوس اتحصّلت');
        else toast('ما اتحفظتش — جرب تاني');
      }, true);
    }, 2800);
  }

  var GOV50 = ['القاهرة', 'القاهره', 'الجيزة', 'الجيزه', 'الجيزة'];
  var GOV80 = ['الإسكندرية', 'الاسكندرية', 'الشرقية', 'الشرقيه', 'الدقهلية', 'الدقهليه', 'الغربية', 'الغربيه',
    'المنوفية', 'المنوفيه', 'القليوبية', 'القليوبيه', 'البحيرة', 'البحيره', 'كفر الشيخ', 'دمياط', 'بورسعيد',
    'الإسماعيلية', 'الاسماعيليه', 'السويس', 'شمال سيناء', 'جنوب سيناء', 'الفيوم', 'بني سويف', 'المنيا',
    'أسيوط', 'اسيوط', 'سوهاج', 'قنا', 'الأقصر', 'الاقصر', 'أسوان', 'اسوان', 'البحر الأحمر', 'الوادي الجديد',
    'مطروح', 'العاشر من رمضان', 'العبور', 'السادس من أكتوبر', 'مدينة السادات', 'برج العرب', 'العين السخنة'];

  function govOf(o) {
    var t = String(o.address || '') + ' ' + String(o.area || '');
    var i;
    for (i = 0; i < GOV50.length; i++) if (t.indexOf(GOV50[i]) >= 0) return 'القاهرة أو الجيزة';
    for (i = 0; i < GOV80.length; i++) if (t.indexOf(GOV80[i]) >= 0) return GOV80[i];
    return '';
  }

  function isDelivered(st) {
    var t = String(st || '');
    return t.indexOf('تم التسليم') >= 0 || t.indexOf('اتسلّم') >= 0 || t.indexOf('اتسلم') >= 0;
  }

  function waNumber(phone) {
    var first = String(phone || '').split('/')[0];
    var d = first.replace(/[^\d]/g, '');
    if (!d) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.indexOf('20') === 0 && d.length >= 12) return d;
    if (d.charAt(0) === '0') return '20' + d.slice(1);
    if (d.length === 10) return '20' + d;
    return d;
  }

  function loadContact(id, cb) {
    var s = document.createElement('script');
    var name = 'oc' + Date.now();
    window[name] = function (r) {
      delete window[name];
      if (s.parentNode) s.parentNode.removeChild(s);
      cb(r && r.ok ? r.data : null);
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
      '<div class="d-head"><div><div class="d-name">' + esc(o.customer) + '</div><div class="d-sub">' + esc(o.product) + '</div></div></div>' +
      '<div class="status-row">' +
      ['لم يتم الشحن', 'تم الشحن', 'تم التسليم'].map(function (s) {
        var on = (o.status === s) || (s === 'تم التسليم' && isDelivered(o.status));
        return '<button data-status="' + s + '" data-id="' + esc(o.id) + '" class="' + (on ? 'on' : '') + '">' + s + '</button>';
      }).join('') + '</div>' +
      '<div id="contact-box"></div>' +
      '<div class="d-grid">' +
      '<div class="d-box"><span class="k">الإجمالي</span><div class="v">' + fmt(o.total) + ' ج.م</div></div>' +
      '<div class="d-box"><span class="k">المدفوع</span><div class="v">' + fmt(o.paid) + ' ج.م</div></div>' +
      '<div class="d-box neg"><span class="k">الباقي</span><div class="v">' + neg(fmt(o.remaining)) + ' ج.م</div></div>' +
      '<div class="d-box"><span class="k">الشحن للعميل</span><div class="v">' + fmt(o.shipping) + ' ج.م</div></div>' +
      '</div>' +
      '<div id="money-box"></div>' +
      '<div class="d-sec">حساب الربح</div>' +
      '<div class="d-grid">' +
      '<div class="d-box"><span class="k">الصافي</span><div class="v">' + fmt(c.revenue) + '</div></div>' +
      '<div class="d-box neg"><span class="k">التكلفة</span><div class="v">' + fmt(c.cost) + '</div></div>' +
      '<div class="d-box"><span class="k">منتج</span><div class="v">' + fmt(o.cost) + '</div></div>' +
      '<div class="d-box"><span class="k">إعلان (على البيزنس)</span><div class="v">' + fmt(o.adCost) + '</div></div>' +
      '<div class="d-box"><span class="k">تغليف</span><div class="v">' + fmt(o.packing) + '</div></div>' +
      '<div class="d-box ' + (c.profit < 0 ? 'neg' : 'pos') + '"><span class="k">الربح</span><div class="v">' + neg(fmt(c.profit)) + '</div></div>' +
      '</div>' +
      '<div id="wa-box"></div>' +
      '<div class="d-sec">التايم لاين</div>' +
      (evs.length ? '<div class="tl">' + evs.map(function (e) {
        return '<div class="ev">' + esc(e.status) + '<span class="at">' + esc(e.at) + (e.note ? ' · ' + esc(e.note) : '') + '</span></div>';
      }).join('') + '</div>' : '<div class="empty">مفيش حركة على الأوردر ده.</div>');

    $('detail-body').innerHTML = html;
    $('detail').hidden = false;
    renderMoneyBox(o);

    loadContact(o.id, function (d) {
      var box = document.getElementById('contact-box');
      var wab = document.getElementById('wa-box');
      if (!box) return;
      if (!d) { box.innerHTML = ''; if (wab) wab.innerHTML = ''; return; }
      renderMoneyBox(o, d.address);
      var first = String(d.phone || '').split('/')[0].trim();
      box.innerHTML = '<div class="d-sec">بيانات التواصل</div><div class="d-grid">' +
        '<div class="d-box"><span class="k">الموبايل</span><div class="v" style="font-size:14px">' + esc(d.phone || '—') + '</div></div>' +
        '<div class="d-box" style="grid-column:1/-1"><span class="k">العنوان</span><div class="v" style="font-size:13px;font-weight:600">' + esc(d.address || '—') + '</div></div></div>' +
        (first ? '<a class="btn-ghost" style="text-align:center;text-decoration:none" href="tel:' + esc(first.replace(/\s/g, '')) + '">اتصال</a>' : '');
      if (!wab) return;
      var phones = String(d.phone || '').split('/').map(function (s) { return s.trim(); }).filter(Boolean);
      var valid = [], short = [], enc = encodeURIComponent(waMessage(o));
      phones.forEach(function (p) {
        var n = waNumber(p);
        if (!n || n.length < 11) { short.push(p); return; }
        valid.push({ p: p, n: n });
      });
      var tail = (short.length ? '<div class="wa-note">رقم ناقص في الشيت ومش هينفع يفتح: ' + esc(short.join('، ')) + '</div>' : '') +
        '<div class="wa-note">رقمك انت (المتجر): 01555933869</div>';
      if (!valid.length) {
        wab.innerHTML = '<div class="wa-row"><div class="wa-note">مفيش رقم موبايل كامل متسجل للأوردر ده في الشيت.</div>' + tail + '</div>';
        return;
      }
      if (valid.length === 1) {
        wab.innerHTML = '<div class="wa-row"><a class="wa" href="https://wa.me/' + valid[0].n + '?text=' + enc + '" target="_blank" rel="noopener">واتساب العميل · ' + esc(valid[0].p) + '</a>' +
          '<div class="wa-note">الزرار بيفتح على رقم العميل، مش على رقمك.</div>' + tail + '</div>';
        return;
      }
      wab.innerHTML = '<div class="wa-row"><a class="wa" href="#" data-wa-pick="1">واتساب العميل · فيه ' + valid.length + ' أرقام</a>' +
        '<div id="wa-pick" hidden>' + valid.map(function (v) {
          return '<a class="wa" style="margin-top:8px" href="https://wa.me/' + v.n + '?text=' + enc + '" target="_blank" rel="noopener">' + esc(v.p) + '</a>';
        }).join('') + '</div>' +
        '<div class="wa-note">دوس على الزرار واختار الرقم اللي عايز تكلّمه.</div>' + tail + '</div>';
    });
  }

  /* العملاء */
  function renderCustomers() {
    var list = ST.customers.slice().reverse();
    $('customers-count').textContent = list.length + ' عميل';
    $('customers-list').innerHTML = list.length ? list.map(function (c) {
      return '<div class="prod"><div><div class="nm">' + esc(c.name) + '</div><div class="sub">' + esc(c.area || '') + '</div></div>' +
        '<div class="qty"><div class="n">' + fmt(c.orders) + '</div><div class="l">أوردر · ' + fmt(c.total) + ' ج.م</div></div></div>';
    }).join('') : '<div class="empty">مفيش عملاء.</div>';
  }

  /* المخزون */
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
        '<div class="l">' + (unknown ? 'مش مسجلة' : (low ? 'قليل' : 'متاح')) + '</div>' +
        '<div class="stepper"><button data-stock="' + p._row + '" data-step="-1">−</button><button data-stock="' + p._row + '" data-step="1">+</button></div></div></div>';
    }).join('') : '<div class="empty">مفيش منتجات. ضيف أول منتج.</div>';
  }

  /* المهام */
  function renderTasks() {
    var open = ST.tasks.filter(function (t) { return String(t.status) !== 'خلصت'; });
    $('tasks-count').textContent = open.length + ' مفتوحة';
    var list = ST.tasks.slice().reverse();
    $('tasks-list').innerHTML = list.length ? list.map(function (t) {
      var done = String(t.status) === 'خلصت';
      return '<div class="item ' + (done ? 'done' : '') + '"><div class="box" data-task="' + t._row + '" data-done="' + (done ? '0' : '1') + '">' + (done ? '✓' : '') + '</div>' +
        '<div class="txt">' + esc(t.text) + (t.order ? '<span class="tag">أوردر #' + esc(t.order) + '</span>' : '') + '</div></div>';
    }).join('') : '<div class="empty">مفيش مهام.</div>';
  }

  /* الفريق */
  function renderTeam() {
    var list = ST.team.slice().reverse();
    var open = ST.team.filter(function (t) { return String(t.status) !== 'خلصت'; });
    $('team-count').textContent = open.length + ' شغالة';
    $('team-list').innerHTML = list.length ? list.map(function (t) {
      var done = String(t.status) === 'خلصت';
      var late = !done && daysSince(t.created) >= 2;
      return '<div class="item ' + (done ? 'done' : '') + '"><div class="box" data-team="' + t._row + '" data-done="' + (done ? '0' : '1') + '">' + (done ? '✓' : '') + '</div>' +
        '<div class="txt">' + esc(t.text) +
        '<span class="tag">' + esc(t.who || 'من غير مسؤول') + ' · ' + (done ? 'خلصت ' + esc(t.done || '') : (late ? 'متأخرة ' + daysSince(t.created) + ' يوم' : 'مفتوحة')) + '</span></div></div>';
    }).join('') : '<div class="empty">مفيش مهام للفريق. اكتب اسم الشخص والمهمة فوق.</div>';
  }

  /* المساعد */
  function renderChat() {
    var list = ST.messages.slice(-40);
    $('chat-list').innerHTML = list.length ? list.map(function (m) {
      var mine = String(m.dir) !== 'رد';
      return '<div class="msg ' + (mine ? 'me' : 'them') + '">' + esc(m.text) +
        '<span class="meta">' + esc(m.from || (mine ? ME : 'إنستنكت')) + ' · ' + esc(m.at) + '</span></div>';
    }).join('') : '<div class="empty">اكتب أول رسالة وأنا هرد عليك.</div>';

  }

  /* ===== الشغل ===== */
  function renderWork() {
    var moving = ST.orders.filter(function (o) { return !isDelivered(o.status); }).length;
    var openT = ST.tasks.filter(function (t) { return String(t.status) !== 'خلصت'; }).length;
    var openTeam = ST.team.filter(function (t) { return String(t.status) !== 'خلصت'; }).length;
    var low = ST.products.filter(function (p) { return String(p.stock) !== '' && num(p.stock) <= num(p.min || 2); }).length;
    var rows = [
      { go: 'orders', t: 'الطلبات', s: moving + ' لسه ماشي · ' + ST.orders.length + ' الكل' },
      { go: 'products', t: 'المخزون', s: ST.products.length + ' منتج' + (low ? ' · ' + low + ' قرب يخلص' : '') },
      { go: 'customers', t: 'العملاء', s: ST.customers.length + ' عميل' },
      { go: 'tasks', t: 'المهام', s: openT + ' مهمة مفتوحة' },
      { go: 'team', t: 'الفريق', s: openTeam + ' شغلة مفتوحة' }
    ];
    $('work-list').innerHTML = rows.map(function (r) {
      return '<button type="button" class="hub-row" data-go="' + r.go + '">' +
        '<span class="hub-main"><span class="hub-t">' + r.t + '</span><span class="hub-s">' + esc(r.s) + '</span></span>' +
        '<span class="hub-a">\u203a</span></button>';
    }).join('');
  }

  /* ===== الطلاب ===== */
  function stuOf(id) { var r = null; STU.students.forEach(function (s) { if (s.id === id) r = s; }); return r; }
  function academyOf(l) {
    if (l.academy) return l.academy;
    var s = stuOf(l.student);
    return (s && s.academy) || 'بدون أكاديمية';
  }
  function renderStudents() {
    var perStudent = {}, perAcademy = {};
    STU.students.forEach(function (s) { perStudent[s.id] = 0; });
    STU.lessons.forEach(function (l) {
      if (perStudent[l.student] === undefined) perStudent[l.student] = 0;
      perStudent[l.student]++;
      var a = academyOf(l);
      perAcademy[a] = (perAcademy[a] || 0) + 1;
    });
    var acads = Object.keys(perAcademy);
    $('academy-totals').innerHTML = acads.length ? acads.map(function (a) {
      return '<button type="button" class="chip tally">' + esc(a) + ' <b>' + perAcademy[a] + '</b> حصة</button>';
    }).join('') : '';
    $('students-count').textContent = STU.students.length ? STU.students.length + ' طالب \u00b7 ' + STU.lessons.length + ' حصة' : '';
    $('students-list').innerHTML = STU.students.length ? STU.students.map(function (s) {
      var n = perStudent[s.id] || 0;
      return '<div class="tx stu">' +
        '<div class="stu-top">' +
          '<div><div class="t">' + esc(s.name) + '</div><div class="d">' + esc(s.academy || 'بدون أكاديمية') + '</div></div>' +
          '<div class="stu-n"><span class="n">' + n + '</span><span class="l">حصة</span></div>' +
        '</div>' +
        '<div class="stu-actions">' +
          '<button type="button" class="mini" data-lesson="' + s.id + '">+ حصة النهاردة</button>' +
          (n ? '<button type="button" class="mini ghost" data-unlesson="' + s.id + '">تراجع عن آخر حصة</button>' : '') +
          '<button type="button" class="mini ghost" data-delstudent="' + s.id + '">شيل الطالب</button>' +
        '</div>' +
      '</div>';
    }).join('') : '<div class="empty">لسه مفيش طلاب. اكتب اسم أول طالب فوق.</div>';
  }

  /* ===== العبادة ===== */
  var PRAYERS = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
  function dayRec(k) { if (!WOR.days[k]) WOR.days[k] = {}; return WOR.days[k]; }
  function worToggle(field, label, on) {
    return '<button type="button" class="tog' + (on ? ' on' : '') + '" data-wor="' + field + '">' + label + '</button>';
  }
  function worSummary(d) {
    var pDone = 0; PRAYERS.forEach(function (p) { if (d[p[0]]) pDone++; });
    return pDone + '/5 صلاة \u00b7 ' + num(d.quran) + ' صفحة \u00b7 ' + ((d.morning ? 1 : 0) + (d.evening ? 1 : 0)) + '/2 أذكار';
  }
  function renderWorship() {
    var k = dkey(), d = WOR.days[k] || {};
    $('worship-count').textContent = worSummary(d);
    var html = '<h2>النهاردة</h2>';
    html += '<div class="grid5">' + PRAYERS.map(function (p) { return worToggle(p[0], p[1], !!d[p[0]]); }).join('') + '</div>';
    html += '<div class="grid2">' + worToggle('morning', 'أذكار الصباح', !!d.morning) + worToggle('evening', 'أذكار المساء', !!d.evening) + '</div>';
    html += '<div class="quran-row"><span>ورد القرآن</span>' +
      '<input id="quran-input" type="number" inputmode="numeric" min="0" step="1" value="' + (d.quran === undefined || d.quran === '' ? '' : num(d.quran)) + '" placeholder="0">' +
      '<span>صفحة</span></div>';
    $('worship-today').innerHTML = html;

    var days = [], i, dt, kk, dd, pc, q;
    for (i = 6; i >= 0; i--) {
      dt = new Date(); dt.setDate(dt.getDate() - i);
      kk = dkey(dt); dd = WOR.days[kk] || {};
      pc = 0;
      PRAYERS.forEach(function (p) { if (dd[p[0]]) pc++; });
      q = num(dd.quran);
      days.push('<div class="day' + (kk === k ? ' today' : '') + (pc || q ? ' has' : '') + '">' +
        '<div class="day-d">' + dt.getDate() + '/' + (dt.getMonth() + 1) + '</div>' +
        '<div class="day-p">' + pc + '/5</div>' +
        '<div class="day-q">' + (q ? q + ' ص' : '\u2014') + '</div></div>');
    }
    $('worship-week').innerHTML = days.join('');
  }

  function renderAll() { renderHome(); renderOrders(); renderCustomers(); renderProducts(); renderTasks(); renderTeam(); renderWork(); renderStudents(); renderWorship(); renderChat(); }

  /* التابات */
  var VIEWS = ['home', 'work', 'students', 'worship', 'orders', 'customers', 'products', 'tasks', 'team', 'chat'];
  var WORK_SUB = { orders: 1, customers: 1, products: 1, tasks: 1, team: 1 };
  function scrollChat() { window.scrollTo(0, document.body.scrollHeight); }
  var CHAT_TIMER = null;
  function stopChatTimer() { if (CHAT_TIMER) { clearInterval(CHAT_TIMER); CHAT_TIMER = null; } }
  function startChatTimer() {
    stopChatTimer();
    CHAT_TIMER = setInterval(function () {
      if (document.visibilityState === 'visible') load(null, true);
    }, 25000);
  }
  function show(v) {
    VIEW = v;
    if (v === 'chat') startChatTimer(); else stopChatTimer();
    VIEWS.forEach(function (x) { $('view-' + x).hidden = (x !== v); });
    var tabOn = WORK_SUB[v] ? 'work' : v;
    Array.prototype.forEach.call($('tabs').children, function (b) {
      b.classList.toggle('on', b.getAttribute('data-view') === tabOn);
    });
    window.scrollTo(0, 0);
    if (v === 'chat') setTimeout(scrollChat, 80);
  }
  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('button[data-view]');
    if (b) {
      var v = b.getAttribute('data-view');
      show(v);
      if (v === 'chat' || v === 'team') load(null, true);
    }
  });

  document.addEventListener('click', function (e) {
    var c = e.target.getAttribute && e.target.getAttribute('data-close');
    if (c) { $('sheet').hidden = true; $('detail').hidden = true; $('psheet').hidden = true; return; }
    var goEl = e.target.closest && e.target.closest('[data-go]');
    if (goEl) { show(goEl.getAttribute('data-go')); return; }
    var worEl = e.target.closest && e.target.closest('[data-wor]');
    if (worEl) {
      var wd = dayRec(dkey()), wf = worEl.getAttribute('data-wor');
      wd[wf] = !wd[wf]; saveWor(); renderWorship(); return;
    }
    var lessEl = e.target.closest && e.target.closest('[data-lesson]');
    if (lessEl) {
      var lid = lessEl.getAttribute('data-lesson'), lst = stuOf(lid);
      STU.lessons.push({ id: uid(), student: lid, academy: (lst && lst.academy) || '', date: dkey() });
      saveStu(); renderStudents(); toast('اتسجلت حصة' + (lst ? ' لـ ' + lst.name : '')); return;
    }
    var unEl = e.target.closest && e.target.closest('[data-unlesson]');
    if (unEl) {
      var sid = unEl.getAttribute('data-unlesson'), last = -1, ii;
      for (ii = STU.lessons.length - 1; ii >= 0; ii--) { if (STU.lessons[ii].student === sid) { last = ii; break; } }
      if (last >= 0) { STU.lessons.splice(last, 1); saveStu(); renderStudents(); toast('اتشالت آخر حصة'); }
      return;
    }
    var delEl = e.target.closest && e.target.closest('[data-delstudent]');
    if (delEl) {
      var did = delEl.getAttribute('data-delstudent'), ds = stuOf(did);
      if (ds && window.confirm('أشيل ' + ds.name + ' وكل حصصه؟')) {
        STU.students = STU.students.filter(function (x) { return x.id !== did; });
        STU.lessons = STU.lessons.filter(function (l) { return l.student !== did; });
        saveStu(); renderStudents(); toast('اتشال');
      }
      return;
    }
    var order = e.target.closest && e.target.closest('.order');
    if (order) { openDetail(order.getAttribute('data-id')); return; }
    var st = e.target.getAttribute && e.target.getAttribute('data-status');
    if (st) { writeStatus(e.target.getAttribute('data-id'), st); return; }
    var cl = e.target.getAttribute && e.target.getAttribute('data-collect');
    if (cl) { collectMoney(cl, e.target.getAttribute('data-amount')); return; }
    var wp = e.target.getAttribute && e.target.getAttribute('data-wa-pick');
    if (wp) { e.preventDefault(); var wb = $('wa-pick'); if (wb) wb.hidden = !wb.hidden; return; }
    var sk = e.target.getAttribute && e.target.getAttribute('data-stock');
    if (sk) {
      var row = Number(sk), step = Number(e.target.getAttribute('data-step')), prod = null;
      ST.products.forEach(function (p) { if (Number(p._row) === row) prod = p; });
      if (prod) write('setStock', { row: row, stock: Math.max(num(prod.stock) + step, 0) });
      return;
    }
    var tk = e.target.getAttribute && e.target.getAttribute('data-task');
    if (tk) { write('toggleTask', { row: Number(tk), status: e.target.getAttribute('data-done') === '1' ? 'خلصت' : 'مفتوحة' }); return; }
    var tm = e.target.getAttribute && e.target.getAttribute('data-team');
    if (tm) { write('setTeamStatus', { row: Number(tm), status: e.target.getAttribute('data-done') === '1' ? 'خلصت' : 'مفتوحة' }); return; }
  });

  $('add-order').addEventListener('click', function () { $('sheet').hidden = false; });
  $('add-product').addEventListener('click', function () { $('psheet').hidden = false; });

  var of = $('order-form');
  function preview() {
    var v = function (n) { return num(of[n].value); };
    $('form-profit').textContent = fmt(v('total') - v('shipping') - v('discount') - (v('cost') + v('packing') + v('fabric') + v('shipCost') + v('adCost')));
  }
  ['total','paid','shipping','discount','cost','packing','fabric','shipCost','adCost'].forEach(function (n) { of[n].addEventListener('input', preview); });

  of.addEventListener('submit', function (e) {
    e.preventDefault();
    var d = new Date();
    write('addOrder', { order: {
      date: ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(),
      customer: of.customer.value.trim(), phone: of.phone.value.trim(), address: of.address.value.trim(),
      product: of.product.value.trim(), total: num(of.total.value), paid: num(of.paid.value),
      shipping: num(of.shipping.value), discount: num(of.discount.value), cost: num(of.cost.value),
      packing: num(of.packing.value), fabric: num(of.fabric.value), shipCost: num(of.shipCost.value),
      adCost: num(of.adCost.value), status: 'لم يتم الشحن'
    } }, 'الأوردر بيتسجل في الشيت…');
    of.reset(); preview(); $('sheet').hidden = true; show('orders');
  });

  $('product-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var pf = $('product-form');
    write('addProduct', { product: {
      name: pf.name.value.trim(), color: pf.color.value.trim(),
      price: num(pf.price.value), cost: num(pf.cost.value),
      stock: pf.stock.value === '' ? '' : num(pf.stock.value), min: num(pf.min.value) || 2
    } });
    pf.reset(); $('psheet').hidden = true; show('products');
  });

  $('task-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('task-input').value.trim();
    if (!v) return;
    write('addTask', { task: { text: v } });
    $('task-input').value = '';
  });

  $('team-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var who = $('team-who').value.trim(), txt = $('team-text').value.trim();
    if (!txt) return;
    write('addTeamTask', { task: { text: txt, who: who } });
    $('team-text').value = '';
  });

  $('student-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var nm = $('student-name').value.trim(), ac = $('student-academy').value.trim();
    if (!nm) return;
    STU.students.push({ id: uid(), name: nm, academy: ac });
    saveStu(); renderStudents();
    $('student-name').value = ''; $('student-name').focus();
    toast('اتضاف ' + nm);
  });

  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'quran-input') {
      var v = e.target.value.trim(), d = dayRec(dkey());
      d.quran = v === '' ? '' : Math.max(0, Math.round(num(v)));
      saveWor();
      $('worship-count').textContent = worSummary(d);
      var cells = document.querySelectorAll('#worship-week .day');
      if (cells.length) {
        var lastCell = cells[cells.length - 1], qEl = lastCell.querySelector('.day-q');
        if (qEl) qEl.textContent = num(d.quran) ? num(d.quran) + ' ص' : '\u2014';
        if (num(d.quran)) lastCell.classList.add('has');
      }
    }
  });

  $('chat-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var v = $('chat-input').value.trim();
    if (!v) return;
    write('addMessage', { message: { from: ME, text: v, dir: 'داخل' } }, 'رسالتك وصلت…');
    $('chat-input').value = '';
  });

  /* تحديث الردود لما يرجع للأبلكيشن */
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && KEY) load(null, true);
  });

  /* تشغيل */
  $('today').textContent = todayAr() + ' · نسخة ' + BUILD;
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
    $('loading').innerHTML = 'الأبلكيشن محتاج مفتاح التفعيل مرة واحدة.<br>افتح لينك التفعيل من نفس الموبايل.';
    return;
  }
  load();

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        try { reg.update(); } catch (e) {}
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          if (!w) return;
          w.addEventListener('statechange', function () {
            if (w.state === 'activated' && navigator.serviceWorker.controller) {
              try {
                if (sessionStorage.getItem('lawha.reloaded')) return;
                sessionStorage.setItem('lawha.reloaded', '1');
              } catch (e) {}
              location.reload();
            }
          });
        });
      }).catch(function () {});
    });
  }
})();
