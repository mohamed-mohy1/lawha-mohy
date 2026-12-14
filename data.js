// بيانات حراء — من شيت الحساب (نسخة يوم 14 ديسمبر 2026)
window.LAWHA = {
  updated: "2026-12-14",
  sheetUrl: "https://docs.google.com/spreadsheets/d/1XFOvB5kjKehnimuTvUwpWMpV9M5g2mATyznRHhFIjq8/edit",
  summary: {
    sales: 1198,
    collected: 250,
    withCustomers: 948,
    orders: 2,
    expenses: 1360,
    goodsCost: 730,
    consumables: 130,
    owed: 0,
    adPaid: 500,
    netNow: -1110,
    netIfAll: -162,
    avgOrder: 599,
    avgGoods: 365,
    avgContribution: 234,
    ordersToCoverAd: 3,
    shippingPassed: 130,
    ordersWithBalance: 2,
    adPerOrder: 250
  },
  orders: [
    {
      id: 1,
      date: "07/12/2026",
      customer: "رحمة كامل",
      area: "التجمع الثالث، القطامية",
      product: "طقم كامل — أزرق",
      total: 699,
      paid: 150,
      remaining: 499,
      shipping: 50,
      status: "لم يتم الشحن"
    },
    {
      id: 2,
      date: "12/12/2026",
      customer: "محمود سالمان",
      area: "العاشر من رمضان، الأردنية",
      product: "طقم كامل — بني",
      total: 629,
      paid: 100,
      remaining: 449,
      shipping: 80,
      status: "لم يتم الشحن"
    }
  ],
  transactions: [
    { date: "12/12/2026", label: "عربون أوردر 2 — محمود سالمان", type: "دخل", amount: 100, category: "عربون" },
    { date: "12/12/2026", label: "الشحن 80 — مكتب الشحن", type: "شحن مكتب", amount: 80, category: "شحن" },
    { date: "11/12/2026", label: "تكلفة شراء الطقم البني — أوردر 2", type: "مصروف", amount: 365, category: "بضاعة" },
    { date: "11/12/2026", label: "شراء سجادة للمخزون", type: "مخزون", amount: 205, category: "مخزون" },
    { date: "11/12/2026", label: "بنزين — مشوار شراء السجاد", type: "مصروف", amount: 100, category: "نقل ومواصلات" },
    { date: "07/12/2026", label: "عربون أوردر 1 — رحمة كامل", type: "دخل", amount: 150, category: "عربون" },
    { date: "07/12/2026", label: "شريط لاصق للتغليف", type: "مصروف", amount: 30, category: "تغليف" },
    { date: "07/12/2026", label: "إعلان فيسبوك — صفحة حراء", type: "مصروف", amount: 500, category: "إعلان" },
    { date: "07/12/2026", label: "الشحن 50 — مكتب الشحن", type: "شحن مكتب", amount: 50, category: "شحن" },
    { date: "07/12/2026", label: "تكلفة شراء الطقم — أوردر 1", type: "مصروف", amount: 365, category: "بضاعة" }
  ]
};
