// Null-safe lookup: a missing element gets a detached stand-in instead of crashing the loader.
const $id = (id) => document.getElementById(id) || document.createElement("div");

/**
 * Pro Car Care - Frontend Application Logic
 * Senior Engineering Architecture
 */

const app = {
  carsCatalog: null,
  config: null,
  currentView: 'workshop-quick',
  allInvoices: [],

  async init() {
    this.initTheme();
    this.initLanguage();
    this.initMotionEngine();
    this.initNotifications();
    this.setupEventListeners();
    await this.loadConfig();
    await this.loadCarsCatalog();
    this.initQuickHubForm();
    await this.loadSummary();
    await this.loadInvoices();
    await this.loadWorkOrders();
    await this.loadSpareParts();
    await this.loadPurchases();
    await this.loadExpensesAndDebts();
    await this.loadEstimates();
    await this.loadInspections();
    await this.loadTowing();
    await this.loadCustomers();
    await this.loadDashboardOverview();
    await this.loadDepartments();
    await this.loadTemplates();
    await this.loadEmployees();

    // Close dropdowns on outside click
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.customer-autocomplete-wrap')) {
        const menu = document.getElementById('customer-dropdown-menu');
        if (menu) menu.style.display = 'none';
      }
      if (!e.target.closest('#notif-btn') && !e.target.closest('#notifications-dropdown')) {
        const notifMenu = document.getElementById('notifications-dropdown');
        if (notifMenu) notifMenu.style.display = 'none';
      }
    });

    // Listen for hash changes to navigate without reloading
    window.addEventListener('hashchange', () => {
      const hashView = window.location.hash ? window.location.hash.slice(1) : '';
      if (hashView && hashView !== this.currentView && document.getElementById(`view-${hashView}`)) {
        this.navigate(hashView);
      }
    });

    // Page Reload Persistence: navigate to hash or localStorage view instead of defaulting to dashboard
    let targetView = 'dashboard';
    const hash = window.location.hash ? window.location.hash.slice(1) : '';
    let stored = null;
    try {
      stored = localStorage.getItem('procar_active_view');
    } catch (e) {}

    if (hash && document.getElementById(`view-${hash}`)) {
      targetView = hash;
    } else if (stored && document.getElementById(`view-${stored}`)) {
      targetView = stored;
    }
    this.navigate(targetView);
  },

  // --- THEME MANAGEMENT (DARK / LIGHT MODE) ---
  currentTheme: 'dark',
  initTheme() {
    const saved = localStorage.getItem('procar_theme') || 'dark';
    this.setTheme(saved);
  },
  setTheme(theme) {
    this.currentTheme = theme;
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('procar_theme', theme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = theme === 'light' ? '☀️' : '🌙';
  },
  toggleTheme() {
    const next = this.currentTheme === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
    this.toast(next === 'light' ? 'تم تفعيل الوضع النهاري المريح للعين ☀️' : 'تم تفعيل الوضع الليلي الفاخر 🌙');
  },

  // --- NOTIFICATIONS CENTER ---
  notifications: [
    { id: 1, type: 'rose', icon: '🔍', title: 'فحص فني بانتظار الاعتماد', titleEn: 'Inspection Awaiting Approval', desc: 'سيارة هيونداي سوناتا (VED 8206) انتهى فحصها وتتطلب اعتماد المشرف.', descEn: 'Hyundai Sonata (VED 8206) inspection finished, needs supervisor sign-off.', time: 'منذ 10 د', timeEn: '10m ago', unread: true, actionView: 'inspections' },
    { id: 2, type: 'amber', icon: '⚠️', title: 'تنبيه نقص مخزون قطع الغيار', titleEn: 'Low Stock Spare Parts Alert', desc: 'فحمات فرامل نيسان باترول وصلت للحد الأدنى (متبقي 2 طقم فقط).', descEn: 'Nissan Patrol brake pads reached reorder level (2 sets remaining).', time: 'منذ 35 د', timeEn: '35m ago', unread: true, actionView: 'spare-parts' },
    { id: 3, type: 'blue', icon: '💰', title: 'استحقاق مديونية عميل', titleEn: 'Customer Debt Due Today', desc: 'العميل فهد التميمي لديه فاتورة مؤجلة بقيمة 1,250 ر.س استحقت اليوم.', descEn: 'Customer Fahad Al-Tamimi has a pending invoice of 1,250 SAR due today.', time: 'منذ ساعتين', timeEn: '2h ago', unread: true, actionView: 'debts' },
    { id: 4, type: 'green', icon: '🛻', title: 'طلب سطحة نشط', titleEn: 'Active Towing Request', desc: 'طلب سحب مركبة من حي النرجس تم قبوله، السائق في الطريق للمركز.', descEn: 'Towing request from Al-Narjis accepted, driver en route to workshop.', time: 'منذ 3 ساعات', timeEn: '3h ago', unread: true, actionView: 'towing' }
  ],

  initNotifications() {
    this.renderNotifications();
  },

  toggleNotifications(e) {
    if (e) e.stopPropagation();
    const dropdown = document.getElementById('notifications-dropdown');
    if (!dropdown) return;
    const isShown = dropdown.style.display === 'block';
    dropdown.style.display = isShown ? 'none' : 'block';
  },

  renderNotifications() {
    const list = document.getElementById('notif-list-container');
    const badge = document.getElementById('notif-count-badge');
    const dot = document.getElementById('header-notif-dot');
    if (!list) return;

    const unreadCount = this.notifications.filter(n => n.unread).length;
    if (badge) badge.textContent = this.currentLang === 'en' ? `${unreadCount} Alerts` : `${unreadCount} تنبيهات`;
    if (dot) dot.style.display = unreadCount > 0 ? 'block' : 'none';

    const isEn = this.currentLang === 'en';
    if (this.notifications.length === 0) {
      list.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1.5rem;">${isEn ? 'No notifications' : 'لا توجد إشعارات جديدة حالياً'}</div>`;
      return;
    }

    list.innerHTML = this.notifications.map(n => `
      <div class="notif-item ${n.unread ? 'unread' : ''}" onclick="app.clickNotification(${n.id})">
        <div class="notif-icon-box ${n.type}">${n.icon}</div>
        <div class="notif-text">
          <div class="notif-title">
            <span>${isEn ? n.titleEn : n.title}</span>
            <span class="notif-time">${isEn ? n.timeEn : n.time}</span>
          </div>
          <div class="notif-desc">${isEn ? n.descEn : n.desc}</div>
        </div>
      </div>
    `).join('');
  },

  clickNotification(id) {
    const n = this.notifications.find(item => item.id === id);
    if (!n) return;
    n.unread = false;
    this.renderNotifications();
    this.toggleNotifications();
    if (n.actionView) this.navigate(n.actionView);
  },

  markAllNotificationsRead(e) {
    if (e) e.stopPropagation();
    this.notifications.forEach(n => n.unread = false);
    this.renderNotifications();
    this.toast(this.currentLang === 'en' ? 'All notifications marked as read ✓' : 'تم تحديد كافة التنبيهات كمقروءة ✓');
  },

  // --- EXECUTIVE MOTION & MICRO-INTERACTIONS ENGINE ---
  initMotionEngine() {
    if (this._motionInitialized) return;
    this._motionInitialized = true;

    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // 1. Cursor-Tracking Spotlight Glow on Cards (Linear / Stripe Style)
    if (!prefersReduced) {
      // 2. Tactile Click Ripple on Interactive Buttons
      document.addEventListener('click', (e) => {
        const btn = e.target.closest('.quick-hub-btn, .submit-quick-hub-btn, .btn-action-coral, .btn-action-outline, .icon-btn, .date-filter-btn');
        if (!btn || btn.disabled) return;
        const rect = btn.getBoundingClientRect();
        const size = Math.max(rect.width, rect.height, 36);
        const ring = document.createElement('span');
        ring.className = 'ui-ripple-ring';
        ring.style.width = `${size}px`;
        ring.style.height = `${size}px`;
        ring.style.left = `${e.clientX - rect.left - size / 2}px`;
        ring.style.top = `${e.clientY - rect.top - size / 2}px`;
        const computedPos = getComputedStyle(btn).position;
        if (computedPos === 'static') btn.style.position = 'relative';
        btn.style.overflow = 'hidden';
        btn.appendChild(ring);
        setTimeout(() => ring.remove(), 580);
      });
    }

    // 3. Top Scroll Progress Bar
    const progressBar = document.getElementById('scroll-progress-bar');
    if (progressBar) {
      let ticking = false;
      const updateProgress = () => {
        const scrollTop = window.scrollY || document.documentElement.scrollTop || 0;
        const docHeight = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const ratio = Math.min(1, Math.max(0, scrollTop / docHeight));
        progressBar.style.transform = `scaleX(${ratio})`;
        ticking = false;
      };
      window.addEventListener('scroll', () => {
        if (!ticking) {
          requestAnimationFrame(updateProgress);
          ticking = true;
        }
      }, { passive: true });
    }
  },

  animateMetricNumber(el, targetVal, isMoney = false) {
    if (!el) return;
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const fmt = (n) => isMoney
      ? n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
      : Math.round(n).toLocaleString('en-US');

    if (prefersReduced) {
      el.textContent = fmt(targetVal);
      return;
    }

    const prevRaw = parseFloat(String(el.dataset.numVal || '0'));
    const startVal = Number.isFinite(prevRaw) ? prevRaw : 0;
    el.dataset.numVal = String(targetVal);

    if (Math.abs(targetVal - startVal) < 0.001) {
      el.textContent = fmt(targetVal);
      return;
    }

    const duration = 520;
    const startTime = performance.now();
    const step = (now) => {
      const progress = Math.min(1, (now - startTime) / duration);
      // Ease-out quartic spring feel
      const eased = 1 - Math.pow(1 - progress, 4);
      const current = startVal + (targetVal - startVal) * eased;
      el.textContent = fmt(current);
      if (progress < 1) {
        requestAnimationFrame(step);
      } else {
        el.textContent = fmt(targetVal);
      }
    };
    requestAnimationFrame(step);
  },

  // --- I18N LOCALIZATION (ARABIC / ENGLISH) ---
  currentLang: 'ar',
  I18N_DICT: {
    ar: {
      "brandSubtitle": "مركز صيانة السيارات",
      "brandLiveStatus": "متصل",
      "navCatDaily": "العمليات اليومية",
      "navDashboard": "لوحة البيانات",
      "navBadgeMain": "الرئيسية",
      "navCustomers": "العملاء",
      "navQuickHub": "الورشة السريعة",
      "navBadgeInvoices": "الفواتير",
      "navSuppliers": "الموردين",
      "navExpenses": "المصروفات",
      "navInventory": "المخزون",
      "invStockPageTitle": "إدارة المخزون والمنتجات 📦",
      "invStockPageDesc": "إضافة المنتجات والكميات وأسعار الشراء والبيع، مع الخصم التلقائي الفوري من المخزون عند إصدار أي فاتورة",
      "invAddProductBtn": "＋ إضافة منتج",
      "invKpiProducts": "إجمالي المنتجات بالمخزون",
      "invKpiProductsFoot": "أصناف ومنتجات مسجلة",
      "invKpiTotalQty": "إجمالي القطع المتوفرة",
      "invKpiTotalQtyFoot": "تتحدث تلقائياً بعد كل فاتورة",
      "invKpiValue": "قيمة المخزون (سعر التكلفة)",
      "invKpiValueFoot": "إجمالي تكلفة الكميات المتبقية",
      "invKpiLowStock": "أصناف منخفضة / نفدت",
      "invKpiLowStockFoot": "منتجات كميتها 5 قطع أو أقل",
      "invTableTitle": "📋 قائمة منتجات المخزون والكميات المتبقية",
      "invSearchPlaceholder": "ابحث باسم المنتج أو الكود (SKU)...",
      "thSku": "كود المنتج (SKU)",
      "thProductName": "اسم المنتج",
      "thSupplier": "المورد",
      "thCostPrice": "سعر الشراء (التكلفة)",
      "thSalePrice": "سعر البيع",
      "thProfitMargin": "هامش الربح",
      "thMarginPct": "النسبة %",
      "thRemainingQty": "الكمية المتبقية بالمخزون",
      "addProductModalTitle": "إضافة منتج جديد للمخزون 📦",
      "saveProductBtn": "💾 حفظ المنتج بالمخزون",
      "navCatAdmin": "الإدارة والتقارير",
      "navEmployees": "قسم الموظفين",
      "navReports": "التقارير والسجلات",
      "navSettings": "إعدادات الحساب",
      "newProcessBtn": "عملية ورشة جديدة",
      "notifTitle": "الإشعارات والتنبيهات",
      "notifMark": "تحديد الكل كمقروء ✓",
      "notifFooter": "عرض فحوصات الورشة المعلقة 🔍",
      "userRole": "مدير الورشة",
      "dashTodayRecords": "سجلات وعمليات اليوم",
      "dashFilterRecords": "فلترة السجلات:",
      "dashToday": "اليوم",
      "dashYesterday": "أمس",
      "dashWeek": "أسبوع",
      "dashMonth": "هذا الشهر",
      "dashAll": "الكل",
      "dashCustomDate": "يوم محدد:",
      "dashTitle": "ملخص اليوم",
      "dashDesc": "عرض بيانات وإحصائيات العمليات ليوم اليوم (الافتتاح من الصفر)",
      "dashAddCustomer": "＋ إضافة عميل",
      "dashAddVehicle": "＋ إضافة مركبة",
      "dashLiveRefresh": "تحديث",
      "dashTier1Title": "العملاء والخدمات",
      "dashTier1Badge": "التشغيل الفني",
      "dashTier1CustTitle": "عدد العملاء",
      "dashTier1CustBadge": "قاعدة البيانات",
      "dashTier1CustUnit": "عميل مسجل 👥",
      "dashTier1ServTitle": "عدد الخدمات",
      "dashTier1ServBadge": "الصيانة والفحص",
      "dashTier1ServUnit": "خدمة مكتملة 🛠️",
      "dashTier1LaborTitle": "إجمالي شغل اليد",
      "dashTier1LaborBadge": "صافي قبل الضريبة",
      "dashTier1LaborUnit": "ر.س 🔧",
      "dashTier2Title": "قطع الغيار وهامش الربح (قبل الضريبة)",
      "dashTier2Badge": "حركة المخزون",
      "dashTier2PurchTitle": "شراء قطع غيار (تكلفة المباع)",
      "dashTier2PurchBadge": "صافي التكلفة",
      "dashTier2PurchUnit": "ر.س 🛒",
      "dashTier2SoldTitle": "بيع قطع غيار",
      "dashTier2SoldBadge": "صافي قبل الضريبة",
      "dashTier2SoldUnit": "ر.س 📦",
      "dashTier2MarginTitle": "هامش ربح من البيع",
      "dashTier2MarginUnit": "ر.س (بيع − شراء صافي) 💹",
      "dashTier3Title": "الإيرادات والمصروفات والربح",
      "dashTier3Badge": "القوائم المالية",
      "dashTier3ExpTitle": "المصروفات",
      "dashTier3ExpBadge": "مصروفات المركز",
      "dashTier3ExpUnit": "ر.س 📉",
      "dashTier3RevTitle": "إيرادات كلية",
      "dashTier3RevBadge": "شغل اليد + هامش القطع",
      "dashTier3RevUnit": "ر.س 📈",
      "dashTier3ProfitTitle": "صافي الأرباح",
      "dashTier3ProfitBadge": "الإيرادات − المصروفات",
      "dashTier3ProfitUnit": "ر.س 💎",
      "dashTier4Title": "حسابات الموردين",
      "dashTier4Badge": "حسابات الموردين",
      "dashTier4DebtTitle": "مديونية الموردين",
      "dashTier4DebtBadge": "مستحقات واجبة",
      "dashTier4DebtUnit": "ر.س 🧾",
      "dashTier4PaidTitle": "الدفعات التي دفعتها للموردين",
      "dashTier4PaidBadge": "مسدد بنجاح",
      "dashTier4PaidUnit": "ر.س 💵",
      "dashTier4RemTitle": "المتبقي للموردين",
      "dashTier4RemBadge": "صافي الالتزام",
      "dashTier4RemUnit": "ر.س ⏳",
      "dashFinTitle": "ملخص المالية ونمو الإيرادات",
      "dashFinPeriodTitle": "حركة الفترة الحالية",
      "dashFinRevLabel": "إيرادات الفترة (الصافية)",
      "dashFinExpLabel": "مصروفات الفترة",
      "dashFinNetLabel": "صافي أرباح الفترة",
      "dashFinCashLabel": "ضريبة القيمة المضافة المحصّلة (منفصلة)",
      "dashWaitingTitle": "🔍 قائمة انتظار الفحص",
      "dashWaitingBadge": "في انتظار الموافقة",
      "dashViewAll": "عرض الكل ◀",
      "dashTechPerfTitle": "⚡ أداء وكفاءة الفنيين",
      "qhTitle": "إنشاء الفاتورة وعمليات الورشة 🧾",
      "qhDesc": "اختر العميل والمركبة، وأضف الخدمات وأجور اليد، واسحب قطع الغيار من المخزون مع التحكم في الأسعار",
      "qhViewInvoices": "عرض سجل الفواتير",
      "clearBtn": "مسح وتفريغ النموذج",
      "qhSmartRecallTitle": "تم التعرف على عميل سابق!",
      "qhSmartRecallDesc": "بيانات السيارة وتاريخ الزيارات السابقة جاهزة للاستيراد",
      "qhSmartRecallBtn": "⚡ استيراد وتعبئة البيانات تلقائياً",
      "qhCustSectionTitle": "بيانات العميل",
      "qhSelectOrNewCust": "اختر عميلاً مسجلاً أو أدخل عميلاً جديداً:",
      "qhWriteNewCust": "＋ كتابة عميل جديد",
      "qhSelectCustPlaceholder": "-- اضغط هنا لاختيار عميل من العملاء المضافين --",
      "commonCustomerName": "اسم العميل",
      "commonPhone": "رقم الجوال",
      "commonCustomerCode": "كود العميل (تلقائي)",
      "commonCustomerKind": "نوع العميل",
      "kindIndividual": "فرد",
      "kindCompany": "شركة",
      "qhVehicleSectionTitle": "بيانات المركبة",
      "qhSelectSavedVehicle": "🚗 اختر سيارة هذا العميل المسجلة مسبقاً (تعبئة فورية بنقرة واحدة):",
      "qhSelectVehiclePlaceholder": "-- اختر إحدى سيارات العميل أو اكتب سيارة جديدة بالأسفل --",
      "vehicleMake": "الماركة",
      "vehicleModel": "الموديل",
      "vehicleYear": "سنة الصنع",
      "vehiclePlate": "رقم اللوحة",
      "vehicleVIN": "رقم الشاسيه (VIN - 17 خانة)",
      "vehicleOdometer": "قراءة العداد (كم)",
      "vehicleSelectedColor": "لون السيارة المختار:",
      "qhCameraTitle": "تصوير المركبة واللوحة بالكاميرا المباشرة",
      "qhCameraDesc": "التقاط صورة حية للمركبة أو اختيار صورة لحفظها مع الفاتورة وأمر العمل",
      "qhCameraBtn": "فتح الكاميرا / تصوير السيارة",
      "qhServicesSectionTitle": "الخدمات وقطع الغيار المطلوبة (Services & Parts)",
      "qhAddService": "🛠️ ＋ إضافة خدمة / شغل يد",
      "qhAddPart": "⚙️ ＋ إضافة قطعة غيار من المخزون (سحب فوري)",
      "qhQuickPackagesHeader": "⚡ باقات صيانة سريعة بنقرة واحدة (من فواتير المركز الحقيقية):",
      "qhPkgOil": "🛢️ باقة زيت وفلتر BMW (456.55 ر.س)",
      "qhPkgBrakes": "🛑 باقة فحمات ومساعدات",
      "qhPkgInspection": "💻 فحص كمبيوتر وتصفية مكينة",
      "thType": "النوع",
      "thDescription": "بيان الخدمة أو قطعة الغيار من المخزون",
      "thQty": "الكمية",
      "thUnitPrice": "سعر الوحدة (ر.س)",
      "thTotal": "الإجمالي",
      "qhSummaryTitle": "ملخص الفاتورة 🧾",
      "qhSummaryDesc": "اختر نظام الضريبة للحساب الدقيق بدون ازدواجية",
      "qhTaxModeLabel": "🏛️ نظام الضريبة على الفاتورة:",
      "qhTaxOptExcl": "إضافة 15% ضريبة (الأسعار قبل الضريبة)",
      "qhTaxOptIncl": "الأسعار شاملة الضريبة 15% (بدون زيادة)",
      "qhTaxOptNone": "بدون ضريبة (0% - أسعار نهائية صافية)",
      "qhSubtotal": "المجموع الصافي (قبل الضريبة):",
      "qhTax": "ضريبة القيمة المضافة (15%):",
      "qhGrandTotal": "الإجمالي النهائي المطلوب:",
      "qhAutoWorkOrder": "إنشاء أمر عمل مرتبط تلقائياً",
      "qhAssignedTech": "الفني المعين",
      "qhSubmitBtn": "حفظ وإصدار الفاتورة المطبوعة PDF",
      "invPageTitle": "الفواتير والطباعة (Invoices & ZATCA e-Invoicing) 🧾",
      "invPageDesc": "سجل الفواتير النظامية وقوالب الطباعة المتوافقة مع متطلبات الزكاة والضريبة",
      "commonExportExcel": "📊 تصدير Excel",
      "invCreateNew": "＋ إنشاء فاتورة",
      "invPanelTitle": "قائمة فواتير Pro Car Care",
      "thInvoiceNo": "رقم الفاتورة",
      "thCustomer": "العميل",
      "thVehicle": "المركبة",
      "thIssueDate": "تاريخ الإصدار",
      "thTotalAmount": "المبلغ الإجمالي",
      "thVat15": "الضريبة 15%",
      "thStatus": "الحالة",
      "thActions": "إجراءات",
      "purchPageTitle": "الموردين وشراء وتسجيل قطع الغيار 🏢",
      "purchPageDesc": "سجل الموردين المعتمدين، شراء وتسجيل قطع الغيار والتحكم الكامل بأسعار التكلفة والبيع، وسداد الدفعات وتتبع المديونية",
      "purchAddPartBtn": "⚙️ ＋ تسجيل قطع الغيار",
      "purchAddPoBtn": "＋ فاتورة شراء من مورد",
      "purchAddSuppBtn": "＋ إضافة مورد جديد",
      "purchMetricDebtTitle": "إجمالي مديونية الموردين",
      "commonSAR": "ر.س",
      "purchMetricDebtFoot": "مستحقات آجلة للموردين",
      "purchMetricPaidTitle": "الدفعات المسددة للموردين",
      "purchMetricPaidFoot": "إجمالي المبالغ المسددة",
      "purchMetricRemTitle": "المتبقي الواجب سداده",
      "purchMetricRemFoot": "صافي الالتزام المالي",
      "purchMetricSuppTitle": "عدد الموردين المعتمدين",
      "purchMetricSuppUnit": "موردين",
      "purchMetricSuppFoot": "موردي قطع الغيار والزيوت",
      "suppDirTitle": "🏢 دليل الموردين والمديونيات والدفعات",
      "thSupplierName": "اسم المورد",
      "thPhone": "رقم الجوال",
      "thCRNo": "السجل التجاري",
      "thAddress": "العنوان",
      "thDueDebt": "المديونية المستحقة",
      "purchPartsStockTitle": "⚙️ مخزون قطع الغيار والتحكم بأسعار الشراء والبيع",
      "purchPartsAddBtn": "＋ تسجيل وشراء قطعة جديدة",
      "thPartSKU": "كود القطعة (SKU)",
      "thPartName": "اسم القطعة",
      "thApprovedSupplier": "المورد المعتمد",
      "thCostPrice": "سعر الشراء (التكلفة)",
      "thSalePrice": "سعر البيع للعميل",
      "thProfitMargin": "هامش الربح",
      "thProfitPct": "نسبة الربح %",
      "thStockQty": "الكمية بالمخزن",
      "thControlActions": "إجراءات التحكم",
      "purchLogTitle": "📦 فواتير الشراء وحركة التوريد",
      "thSupplier": "المورد",
      "thPurchaseDate": "تاريخ الشراء",
      "thItemsCount": "عدد الأصناف",
      "expPageTitle": "المصروفات وبنود الصرف والتقارير 💰",
      "expPageDesc": "تسجيل المصروفات التشغيلية تحت بنود واضحة، إضافة بنود جديدة، واستخراج تقرير التكاليف",
      "expNewCategoryBtn": "＋ بند جديد",
      "expReportBtn": "📊 تقرير البنود",
      "expAddExpenseBtn": "＋ إضافة مصروف",
      "expCustDebtTitle": "مديونيات العملاء للورشة",
      "expCustDebtFoot": "فواتير عملاء غير مسددة بالكامل",
      "expSuppDebtTitle": "مديونيات الموردين على الورشة",
      "expSuppDebtFoot": "فواتير قطع غيار مؤجلة أو جزئية",
      "expLogTitle": "سجل المصروفات التشغيلية",
      "thExpenseName": "اسم المصروف",
      "thCategory": "التصنيف",
      "thAmount": "المبلغ",
      "thDate": "التاريخ",
      "thNotes": "ملاحظات",
      "custPageTitle": "دليل العملاء والسيارات 👥",
      "custPageDesc": "سجل العملاء الشامل وسياراتهم وأرقام الجوالات وتاريخ الصيانات",
      "thCustomerName": "الاسم",
      "repPageTitle": "التقارير والسجلات والرقابة المالية 📈",
      "repPageDesc": "تتبع مفصل لكافة العمليات المالية، الفواتير، المصروفات، وسجلات التوريد محددة باليوم والتاريخ",
      "repRefreshBtn": "🔄 تحديث السجلات",
      "repRangeLabel": "تحديد الفترة والسجلات:",
      "repLast7Days": "آخر 7 أيام",
      "repAllRecords": "كافة السجلات",
      "commonFrom": "من:",
      "commonTo": "إلى:",
      "repApplyFilterBtn": "تطبيق الفلتر 🔍",
      "repTotalRevTitle": "إجمالي الإيرادات المسجلة",
      "repRevFoot": "فواتير مبيعات وخدمات الفترة",
      "repInvoicesCountTitle": "إجمالي عدد الفواتير",
      "repCountFoot": "عدد فواتير الصيانة المكتملة",
      "repExpensesTotalTitle": "إجمالي المصروفات التشغيلية",
      "repExpFoot": "سندات الصرف والتشغيل",
      "repNetProfitTitle": "صافي الربح للفترة",
      "repNetFoot": "الإيرادات مطروحاً منها المصروفات",
      "repLogsTitle": "📋 سجل العمليات والحركات المفصلة",
      "thDateTime": "التاريخ والتوقيت",
      "thOpType": "نوع العملية",
      "thRefNo": "الرقم المرجعي",
      "thPartyBeneficiary": "الطرف / المستفيد",
      "addCustModalTitle": "إضافة عميل جديد 👤",
      "commonTaxNoCompany": "الرقم الضريبي (للشركات فقط)",
      "commonCancel": "إلغاء",
      "saveCustomerBtn": "حفظ العميل",
      "custModalTitle": "👤 ملف العميل وسجل المركبات",
      "custModalPhoneLabel": "📱 رقم الجوال:",
      "custModalKindLabel": "🏷️ الفئة:",
      "custModalBalanceLabel": "الرصيد المتبقي (المديونية):",
      "custModalVehiclesHeader": "🚗 المركبات المسجلة باسم العميل:",
      "custModalAddVehicleBtn": "➕ إضافة مركبة جديدة",
      "custModalVehiclesLoading": "جاري تحميل مركبات العميل...",
      "custModalInvoicesHeader": "📋 سجل الفواتير وزيارات الصيانة السابقة:",
      "thAction": "إجراء",
      "custModalNoInvoices": "لا توجد فواتير سابقة",
      "commonClose": "إغلاق",
      "custModalEditBtn": "✏️ تعديل بيانات العميل",
      "acvModalTitle": "🚗 إضافة مركبة جديدة للعميل",
      "acvOwnerLabel": "اسم العميل المالك:",
      "vehicleColor": "لون السيارة:",
      "colorWhite": "⚪ أبيض",
      "colorBlack": "⚫ أسود",
      "colorSilver": "🔘 فضي",
      "colorGray": "🔘 رمادي",
      "colorBlue": "🔵 أزرق",
      "colorRed": "🔴 أحمر",
      "saveVehicleBtn": "💾 حفظ المركبة",
      "searchPlaceholder": "ابحث عن فاتورة، عميل، أو لوحة سيارة... (Ctrl+K)",
      "qhCustNamePlaceholder": "ابحث باسم العميل أو اكتب اسماً جديداً...",
      "vehicleMakePlaceholder": "مثال: تويوتا، لاند كروزر، شفروليه",
      "vehicleModelPlaceholder": "مثال: كامري، تاهو، سوناتا",
      "vehicleVINPlaceholder": "اختياري - 17 خانة",
      "invSearchPlaceholder": "ابحث برقم الفاتورة أو العميل...",
      "custSearchPlaceholder": "ابحث هنا باسم العميل، رقم الجوال، أو كود العميل...",
      "repLogsSearchPlaceholder": "ابحث برقم السجل أو الطرف أو البيان...",
      "nav": {
            "dashboard": "لوحة البيانات",
            "customers": "العملاء",
            "quickHub": "الورشة السريعة",
            "suppliers": "الموردين",
            "expenses": "المصروفات",
            "inventory": "المخزون",
            "employees": "قسم الموظفين",
            "reports": "التقارير والسجلات",
            "settings": "إعدادات الحساب"
      },
      "headers": {
            "dashboard": {
                  "title": "ملخص اليوم",
                  "desc": "الإيرادات والمصروفات وحركة الورشة لليوم المحدد"
            },
            "quickHub": {
                  "title": "إنشاء الفاتورة وعمليات الورشة 🧾",
                  "desc": "اختر العميل والمركبة، وأضف الخدمات وأجور اليد، واسحب قطع الغيار من المخزون مع التحكم في الأسعار"
            },
            "customers": {
                  "title": "دليل العملاء والسيارات 👥",
                  "desc": "سجل العملاء، إدارة سياراتهم، وتتبع فواتيرهم وعملياتهم المنجزة"
            },
            "suppliers": {
                  "title": "الموردين وشراء وتسجيل قطع الغيار 🏢",
                  "desc": "سجل الموردين المعتمدين، شراء وتسجيل قطع الغيار والتحكم الكامل بأسعار التكلفة والبيع، وسداد الدفعات وتتبع المديونية"
            },
            "expenses": {
                  "title": "تسجيل المصروفات وبنود الصرف والمديونيات 💰",
                  "desc": "إدارة وتسجيل كافة المصروفات التشغيلية، الرواتب، الإيجار، وتتبع سداد المديونيات"
            },
            "inventory": {
                  "title": "إدارة المخزون والمنتجات 📦",
                  "desc": "إضافة المنتجات والكميات وأسعار الشراء والبيع، مع الخصم التلقائي الفوري من المخزون عند إصدار أي فاتورة"
            },
            "employees": {
                  "title": "قسم الموظفين والفنيين 👷",
                  "desc": "إدارة الفنيين والمشرفين ومتابعة كفاءة العمل وتوزيع المهام"
            },
            "reports": {
                  "title": "التقارير والسجلات المالية 📈",
                  "desc": "سجلات العمليات والتقارير المالية المفصلة والإقفال اليومي"
            },
            "settings": {
                  "title": "إعدادات الحساب وبيانات الورشة ⚙️",
                  "desc": "إعدادات الحساب، بيانات الورشة، الرقم الضريبي، وشروط الضمان"
            }
      }
},
    en: {
      "brandSubtitle": "Integrated Auto Workshop ERP",
      "brandLiveStatus": "Online",
      "navCatDaily": "DAILY OPERATIONS",
      "navDashboard": "Dashboard",
      "navBadgeMain": "Main",
      "navCustomers": "Customers",
      "navQuickHub": "Quick Workshop",
      "navBadgeInvoices": "Billing",
      "navSuppliers": "Suppliers",
      "navExpenses": "Expenses",
      "navInventory": "Inventory",
      "invStockPageTitle": "Inventory & Products Management 📦",
      "invStockPageDesc": "Add products, quantities, cost & selling prices with automatic stock deduction on every invoice",
      "invAddProductBtn": "＋ Add Product",
      "invKpiProducts": "Total Products",
      "invKpiProductsFoot": "Registered inventory items",
      "invKpiTotalQty": "Total Units in Stock",
      "invKpiTotalQtyFoot": "Auto-updated after every invoice",
      "invKpiValue": "Inventory Value (Cost)",
      "invKpiValueFoot": "Total cost of remaining stock",
      "invKpiLowStock": "Low / Out of Stock",
      "invKpiLowStockFoot": "Items with 5 units or fewer",
      "invTableTitle": "📋 Inventory Products & Remaining Stock",
      "invSearchPlaceholder": "Search by product name or SKU...",
      "thSku": "Product Code (SKU)",
      "thProductName": "Product Name",
      "thSupplier": "Supplier",
      "thCostPrice": "Cost Price",
      "thSalePrice": "Selling Price",
      "thProfitMargin": "Profit Margin",
      "thMarginPct": "Margin %",
      "thRemainingQty": "Remaining Stock",
      "addProductModalTitle": "Add New Product to Inventory 📦",
      "saveProductBtn": "💾 Save Product to Inventory",
      "navCatAdmin": "ADMINISTRATION",
      "navEmployees": "Staff & Technicians",
      "navReports": "Reports & Audit Logs",
      "navSettings": "Workshop Settings",
      "newProcessBtn": "New Workshop Order",
      "notifTitle": "Notifications & Alerts",
      "notifMark": "Mark all as read ✓",
      "notifFooter": "View Pending Workshop Inspections 🔍",
      "userRole": "Workshop Manager",
      "dashTodayRecords": "Today's Operations & Records",
      "dashFilterRecords": "Filter Records:",
      "dashToday": "Today 🟢",
      "dashYesterday": "Yesterday ⏳",
      "dashWeek": "This Week",
      "dashMonth": "This Month",
      "dashAll": "All",
      "dashCustomDate": "Specific Day:",
      "dashTitle": "Today at a glance",
      "dashDesc": "Revenue, expenses and workshop activity for the selected day",
      "dashAddCustomer": "＋ Add Customer",
      "dashAddVehicle": "＋ Add Vehicle",
      "dashLiveRefresh": "Refresh",
      "dashTier1Title": "Customers & services",
      "dashTier1Badge": "Operations",
      "dashTier1CustTitle": "Total Customers",
      "dashTier1CustBadge": "Database",
      "dashTier1CustUnit": "Registered Clients 👥",
      "dashTier1ServTitle": "Completed Services",
      "dashTier1ServBadge": "Services & Diagnostic",
      "dashTier1ServUnit": "Completed Jobs 🛠️",
      "dashTier1LaborTitle": "Total Labor Earnings",
      "dashTier1LaborBadge": "Net Excl. VAT",
      "dashTier1LaborUnit": "SAR 🔧",
      "dashTier2Title": "Spare parts & margin (excl. VAT)",
      "dashTier2Badge": "Inventory Flow",
      "dashTier2PurchTitle": "Parts Cost (COGS)",
      "dashTier2PurchBadge": "Net Cost of Sold",
      "dashTier2PurchUnit": "SAR 🛒",
      "dashTier2SoldTitle": "Parts Sold (Net)",
      "dashTier2SoldBadge": "Net Excl. VAT",
      "dashTier2SoldUnit": "SAR 📦",
      "dashTier2MarginTitle": "Real Parts Profit Margin",
      "dashTier2MarginUnit": "SAR (Sold − Cost) 💹",
      "dashTier3Title": "Revenue, expenses & profit",
      "dashTier3Badge": "Financials",
      "dashTier3ExpTitle": "Operating Expenses",
      "dashTier3ExpBadge": "Workshop Overhead",
      "dashTier3ExpUnit": "SAR 📉",
      "dashTier3RevTitle": "Total Revenue",
      "dashTier3RevBadge": "Labor + Parts Margin",
      "dashTier3RevUnit": "SAR 📈",
      "dashTier3ProfitTitle": "Net Profit",
      "dashTier3ProfitBadge": "Revenue − Expenses",
      "dashTier3ProfitUnit": "SAR 💎",
      "dashTier4Title": "Supplier accounts",
      "dashTier4Badge": "Suppliers Ledger",
      "dashTier4DebtTitle": "Suppliers Debt",
      "dashTier4DebtBadge": "Outstanding Dues",
      "dashTier4DebtUnit": "SAR 🧾",
      "dashTier4PaidTitle": "Payments Paid to Suppliers",
      "dashTier4PaidBadge": "Settled",
      "dashTier4PaidUnit": "SAR 💵",
      "dashTier4RemTitle": "Remaining Payable",
      "dashTier4RemBadge": "Net Payable",
      "dashTier4RemUnit": "SAR ⏳",
      "dashFinTitle": "Financial Summary & Revenue Growth",
      "dashFinPeriodTitle": "Current Period Movement",
      "dashFinRevLabel": "Period Net Revenue",
      "dashFinExpLabel": "Period Expenses",
      "dashFinNetLabel": "Period Net Profit",
      "dashFinCashLabel": "Collected VAT (15% - Separate)",
      "dashWaitingTitle": "🔍 Inspections Waiting List",
      "dashWaitingBadge": "Awaiting Sign-off",
      "dashViewAll": "View All ▶",
      "dashTechPerfTitle": "⚡ Technicians Efficiency & Performance",
      "qhTitle": "Create Invoice & Workshop Hub 🧾",
      "qhDesc": "Select customer & vehicle, add services & labor, deduct inventory with full price control",
      "qhViewInvoices": "View Invoices Log",
      "clearBtn": "Clear & Reset Form",
      "qhSmartRecallTitle": "Previous customer detected!",
      "qhSmartRecallDesc": "Vehicle details and service history ready to import",
      "qhSmartRecallBtn": "⚡ Autofill Customer & Vehicle",
      "qhCustSectionTitle": "Customer Details",
      "qhSelectOrNewCust": "Select registered customer or enter a new customer:",
      "qhWriteNewCust": "＋ Enter New Customer",
      "qhSelectCustPlaceholder": "-- Click here to select a customer --",
      "commonCustomerName": "Customer Name",
      "commonPhone": "Saudi Mobile Number",
      "commonCustomerCode": "Customer Code (Auto)",
      "commonCustomerKind": "Customer Type",
      "kindIndividual": "Individual",
      "kindCompany": "Company",
      "qhVehicleSectionTitle": "Vehicle details",
      "qhSelectSavedVehicle": "🚗 Select previously saved vehicle for this customer (1-click fill):",
      "qhSelectVehiclePlaceholder": "-- Select saved vehicle or enter new below --",
      "vehicleMake": "Make",
      "vehicleModel": "Model",
      "vehicleYear": "Manufacturing Year",
      "vehiclePlate": "Plate Number",
      "vehicleVIN": "VIN (Chassis #)",
      "vehicleOdometer": "Odometer (KM)",
      "vehicleSelectedColor": "Selected Car Color:",
      "qhCameraTitle": "Capture Vehicle & Plate via Live Camera",
      "qhCameraDesc": "Capture live photo or upload image to save with invoice & work order",
      "qhCameraBtn": "Open Camera / Capture Vehicle",
      "qhServicesSectionTitle": "Services & Spare Parts Required",
      "qhAddService": "🛠️ ＋ Add Service",
      "qhAddPart": "⚙️ ＋ Add Spare Part from Stock",
      "qhQuickPackagesHeader": "⚡ 1-Click Quick Maintenance Packages:",
      "qhPkgOil": "🛢️ BMW Oil & Filter Package (456.55 SAR)",
      "qhPkgBrakes": "🛑 Brake Pads & Shocks Package",
      "qhPkgInspection": "💻 Computer Diagnostics & Engine Tune",
      "thType": "Type",
      "thDescription": "Service Description or Spare Part from Stock",
      "thQty": "Quantity",
      "thUnitPrice": "Unit Price (SAR)",
      "thTotal": "Total",
      "qhSummaryTitle": "Invoice Summary 🧾",
      "qhSummaryDesc": "Choose VAT mode for exact calculation (zero double-tax)",
      "qhTaxModeLabel": "🏛️ Invoice VAT Mode:",
      "qhTaxOptExcl": "Add 15% VAT (Prices Excl. VAT)",
      "qhTaxOptIncl": "Prices Include 15% VAT (No Extra Charge)",
      "qhTaxOptNone": "No VAT (0% - Final Net Prices)",
      "qhSubtotal": "Net Subtotal (Before VAT):",
      "qhTax": "Value Added Tax (15%):",
      "qhGrandTotal": "Grand Total Due:",
      "qhAutoWorkOrder": "Auto-create linked Work Order",
      "qhAssignedTech": "Assigned Technician",
      "qhSubmitBtn": "Save & Issue Printable Invoice PDF",
      "invPageTitle": "Invoices & Electronic Billing 🧾",
      "invPageDesc": "Browse and audit official tax invoices, print A4 PDF or send via WhatsApp",
      "commonExportExcel": "📊 Export Excel",
      "invCreateNew": "＋ New Invoice",
      "invPanelTitle": "All Workshop Invoices Directory",
      "thInvoiceNo": "Invoice #",
      "thCustomer": "Customer",
      "thVehicle": "Vehicle",
      "thIssueDate": "Issue Date",
      "thTotalAmount": "Total Amount",
      "thVat15": "VAT (15%)",
      "thStatus": "Status",
      "thActions": "Actions",
      "purchPageTitle": "Suppliers & Parts Purchases 🏢",
      "purchPageDesc": "Supplier directory, purchase invoices, inventory registration, and debt tracking",
      "purchAddPartBtn": "⚙️ ＋ Register Spare Parts",
      "purchAddPoBtn": "📦 ＋ Purchase Invoice from Supplier",
      "purchAddSuppBtn": "🏢 ＋ New Supplier",
      "purchMetricDebtTitle": "Suppliers Invoiced Debt",
      "commonSAR": "SAR",
      "purchMetricDebtFoot": "Outstanding Supplier Payables",
      "purchMetricPaidTitle": "Payments Paid to Suppliers",
      "purchMetricPaidFoot": "Total Settled Payments",
      "purchMetricRemTitle": "Remaining Payable",
      "purchMetricRemFoot": "Net Financial Obligation",
      "purchMetricSuppTitle": "Approved Suppliers",
      "purchMetricSuppUnit": "Suppliers",
      "purchMetricSuppFoot": "Parts & Oil Suppliers",
      "suppDirTitle": "🏢 Suppliers Directory, Debts & Payments",
      "thSupplierName": "Supplier Name",
      "thPhone": "Phone Number",
      "thCRNo": "Commercial Reg.",
      "thAddress": "Address",
      "thDueDebt": "Outstanding Debt",
      "purchPartsStockTitle": "⚙️ Spare Parts Inventory & Price Control",
      "purchPartsAddBtn": "＋ Register & Buy Part",
      "thPartSKU": "Part Code (SKU)",
      "thPartName": "Part Name",
      "thApprovedSupplier": "Approved Supplier",
      "thCostPrice": "Cost Price",
      "thSalePrice": "Selling Price",
      "thProfitMargin": "Gross Margin",
      "thProfitPct": "Profit %",
      "thStockQty": "In-Stock Qty",
      "thControlActions": "Actions",
      "purchLogTitle": "📦 Purchase Invoices & Supplies Log",
      "thSupplier": "Supplier",
      "thPurchaseDate": "Purchase Date",
      "thItemsCount": "Items Count",
      "expPageTitle": "Expenses & Receivables Registry 💰",
      "expPageDesc": "Record operational expenses, salaries, rent, and track supplier debt settlements",
      "expNewCategoryBtn": "＋ New Category",
      "expReportBtn": "📊 Category Report",
      "expAddExpenseBtn": "＋ Add Expense",
      "expCustDebtTitle": "Customer Receivables / Debts",
      "expCustDebtFoot": "Unpaid Customer Invoices",
      "expSuppDebtTitle": "Supplier Payables / Debts",
      "expSuppDebtFoot": "Deferred or Partial Parts Invoices",
      "expLogTitle": "Operating Expenses Ledger",
      "thExpenseName": "Expense Name",
      "thCategory": "Category",
      "thAmount": "Amount",
      "thDate": "Date",
      "thNotes": "Notes",
      "custPageTitle": "Customer Directory & Vehicles 👥",
      "custPageDesc": "Comprehensive customer registry, vehicles, phone numbers, and maintenance history",
      "thCustomerName": "Name",
      "repPageTitle": "Financial Reports & Audit Logs 📈",
      "repPageDesc": "Detailed accounting reports, daily closures, and activity logs",
      "repRefreshBtn": "🔄 Refresh Logs",
      "repRangeLabel": "Filter Range & Records:",
      "repLast7Days": "Last 7 Days",
      "repAllRecords": "All Records",
      "commonFrom": "From:",
      "commonTo": "To:",
      "repApplyFilterBtn": "Apply Filter 🔍",
      "repTotalRevTitle": "Total Recorded Revenue",
      "repRevFoot": "Period sales & services invoices",
      "repInvoicesCountTitle": "Total Invoices Count",
      "repCountFoot": "Completed maintenance invoices",
      "repExpensesTotalTitle": "Total Operating Expenses",
      "repExpFoot": "Expense vouchers & operations",
      "repNetProfitTitle": "Net Profit for Period",
      "repNetFoot": "Revenues minus expenses",
      "repLogsTitle": "📋 Operations & Audit Logs",
      "thDateTime": "Date & Time",
      "thOpType": "Operation Type",
      "thRefNo": "Reference #",
      "thPartyBeneficiary": "Party / Beneficiary",
      "addCustModalTitle": "Add New Customer 👤",
      "commonTaxNoCompany": "Tax Number (Companies)",
      "commonCancel": "Cancel",
      "saveCustomerBtn": "Save Customer",
      "custModalTitle": "Customer Profile & Vehicle History",
      "custModalPhoneLabel": "📱 Mobile:",
      "custModalKindLabel": "🏷️ Type:",
      "custModalBalanceLabel": "Remaining Balance / Debt:",
      "custModalVehiclesHeader": "🚗 Customer Registered Vehicles:",
      "custModalAddVehicleBtn": "➕ Add New Vehicle",
      "custModalVehiclesLoading": "Loading customer vehicles...",
      "custModalInvoicesHeader": "📋 Invoices & Service History:",
      "thAction": "Action",
      "custModalNoInvoices": "No previous invoices for this customer",
      "commonClose": "Close",
      "custModalEditBtn": "✏️ Edit Customer",
      "acvModalTitle": "Add Vehicle for Customer 🚗",
      "acvOwnerLabel": "Owner:",
      "vehicleColor": "Color",
      "colorWhite": "Pearl White",
      "colorBlack": "Glossy Black",
      "colorSilver": "Metallic Silver",
      "colorGray": "Dark Gray",
      "colorBlue": "Navy Blue",
      "colorRed": "Burgundy Red",
      "saveVehicleBtn": "💾 Save Vehicle",
      "searchPlaceholder": "Search invoice, client, or plate number... (Ctrl+K)",
      "qhCustNamePlaceholder": "Search by customer name or type new...",
      "vehicleMakePlaceholder": "Type make or select (e.g. Hyundai, BMW, Toyota)...",
      "vehicleModelPlaceholder": "Type model or select (e.g. Sonata, Elantra, X5)...",
      "vehicleVINPlaceholder": "Optional - 17 characters",
      "invSearchPlaceholder": "Filter invoices by number, client, or vehicle...",
      "custSearchPlaceholder": "Search by customer name, phone, or code...",
      "repLogsSearchPlaceholder": "Search by log #, party, or description...",
      "nav": {
            "dashboard": "Dashboard",
            "customers": "Customers",
            "quickHub": "Quick Workshop",
            "suppliers": "Suppliers",
            "expenses": "Expenses",
            "inventory": "Inventory",
            "employees": "Staff & Technicians",
            "reports": "Reports & Logs",
            "settings": "Account Settings"
      },
      "headers": {
            "dashboard": {
                  "title": "Dashboard & Operations Metrics 📊",
                  "desc": "Live monitoring of workshop operations, revenues, and expenses"
            },
            "quickHub": {
                  "title": "Create Invoice & Workshop Hub 🧾",
                  "desc": "Select customer & vehicle, add services & labor, deduct inventory with full price control"
            },
            "customers": {
                  "title": "Customer Directory & Vehicles 👥",
                  "desc": "Client database, vehicle profiles, and instant invoice generation"
            },
            "suppliers": {
                  "title": "Suppliers & Parts Purchases 🏢",
                  "desc": "Supplier directory, purchase invoices, inventory registration, and debt tracking"
            },
            "expenses": {
                  "title": "Expenses & Receivables Registry 💰",
                  "desc": "Record operational expenses, salaries, rent, and track supplier debt settlements"
            },
            "inventory": {
                  "title": "Inventory & Products Management 📦",
                  "desc": "Add products, quantities, cost & selling prices with automatic stock deduction on every invoice"
            },
            "employees": {
                  "title": "Staff & Technicians Management 👷",
                  "desc": "Manage mechanics, supervisors, task allocation, and daily efficiency"
            },
            "reports": {
                  "title": "Financial Reports & Audit Logs 📈",
                  "desc": "Detailed accounting reports, daily closures, and activity logs"
            },
            "settings": {
                  "title": "Account & Workshop Settings ⚙️",
                  "desc": "Workshop profile, VAT settings, invoice customization, and warranty terms"
            }
      }
}
  },

  initLanguage() {
    const saved = localStorage.getItem('procar_lang') || 'ar';
    this.applyLanguage(saved);
  },

  toggleLanguage() {
    const next = this.currentLang === 'ar' ? 'en' : 'ar';
    this.applyLanguage(next);
    this.toast(next === 'en' ? 'Switched language to English (LTR) 🌐' : 'تم تحويل لغة النظام إلى العربية 🌐');
  },

  applyLanguage(lang) {
    this.currentLang = lang;
    localStorage.setItem('procar_lang', lang);
    const html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'en' ? 'ltr' : 'rtl';

    const d = this.I18N_DICT[lang];
    if (!d) return;

    // Header updates
    const lbl = document.getElementById('lang-label');
    if (lbl) lbl.textContent = lang === 'en' ? 'عربي' : 'EN';
    const newProc = document.getElementById('nav-new-process-btn');
    if (newProc) newProc.textContent = d.newProcessBtn || (lang === 'en' ? 'New Workshop Order' : 'عملية ورشة جديدة');
    const searchInp = document.getElementById('global-search');
    if (searchInp) searchInp.placeholder = d.searchPlaceholder || (lang === 'en' ? 'Search invoice, client, or plate number... (Ctrl+K)' : 'ابحث عن فاتورة، عميل، أو لوحة سيارة... (Ctrl+K)');
    const nTitle = document.getElementById('notif-title-label');
    if (nTitle) nTitle.textContent = d.notifTitle || (lang === 'en' ? 'Notifications & Alerts' : 'الإشعارات والتنبيهات');
    const nMark = document.getElementById('notif-mark-btn');
    if (nMark) nMark.textContent = d.notifMark || (lang === 'en' ? 'Mark all as read ✓' : 'تحديد الكل كمقروء ✓');
    const nFoot = document.getElementById('notif-footer-link');
    if (nFoot) nFoot.textContent = d.notifFooter || (lang === 'en' ? 'View Pending Workshop Inspections 🔍' : 'عرض فحوصات الورشة المعلقة 🔍');
    const clearBtn = document.getElementById('qh-clear-btn-text');
    if (clearBtn) clearBtn.textContent = d.clearBtn || (lang === 'en' ? 'Clear & Reset Form' : 'مسح وتفريغ النموذج');
    const uRole = document.getElementById('user-badge-role');
    if (uRole) uRole.textContent = d.userRole || (lang === 'en' ? 'Workshop Manager' : 'مدير الورشة');

    const brandSub = document.querySelector('.brand-text p');
    if (brandSub && d.brandSubtitle) brandSub.textContent = d.brandSubtitle;

    // Translate all elements with data-i18n attribute
    document.querySelectorAll('[data-i18n]').forEach(el => {
      const k = el.getAttribute('data-i18n');
      if (d[k] !== undefined) {
        if (k === 'qhAddService') {
          if (el.id === 'qh-btn-add-service') {
            el.innerHTML = `<span>🛠️</span> ${lang === 'en' ? '＋ Add Labor / Service' : '＋ إضافة خدمة / شغل يد'}`;
          } else {
            el.textContent = d[k];
          }
        } else if (k === 'qhAddPart') {
          if (el.id === 'qh-btn-add-part') {
            el.innerHTML = `<span>⚙️</span> ${lang === 'en' ? '＋ Add Spare Part from Stock' : '＋ إضافة قطعة غيار من المخزون (سحب فوري)'}`;
          } else {
            el.textContent = d[k];
          }
        } else {
          el.textContent = d[k];
        }
      }
    });

    // Translate all elements with data-i18n-placeholder attribute
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const k = el.getAttribute('data-i18n-placeholder');
      if (d[k] !== undefined) {
        el.placeholder = d[k];
      }
    });

    // Navigation links
    const navMapping = [
      { view: 'dashboard', key: 'dashboard' },
      { view: 'customers', key: 'customers' },
      { view: 'workshop-quick', key: 'quickHub' },
      { view: 'purchases', key: 'suppliers' },
      { view: 'expenses-debts', key: 'expenses' },
      { view: 'spare-parts', key: 'inventory' },
      { view: 'employees', key: 'employees' },
      { view: 'reports', key: 'reports' },
      { view: 'settings', key: 'settings' }
    ];

    navMapping.forEach(item => {
      const link = document.querySelector(`.nav-link[data-view="${item.view}"]`);
      if (link) {
        const spanText = link.querySelector('span:nth-child(2)');
        if (spanText && d.nav[item.key]) spanText.textContent = d.nav[item.key];
      }
    });

    // Update section page headers
    const viewHeadings = [
      { view: 'dashboard', key: 'dashboard' },
      { view: 'workshop-quick', key: 'quickHub' },
      { view: 'customers', key: 'customers' },
      { view: 'purchases', key: 'suppliers' },
      { view: 'expenses-debts', key: 'expenses' },
      { view: 'spare-parts', key: 'inventory' },
      { view: 'employees', key: 'employees' },
      { view: 'reports', key: 'reports' },
      { view: 'settings', key: 'settings' }
    ];

    viewHeadings.forEach(item => {
      const sec = document.getElementById(`view-${item.view}`);
      if (sec && d.headers[item.key]) {
        const h2 = sec.querySelector('.page-title-row h2');
        const p = sec.querySelector('.page-title-row p');
        if (h2) h2.textContent = d.headers[item.key].title;
        if (p) p.textContent = d.headers[item.key].desc;
      }
    });

    // Re-render dynamic elements & tables
    this.updateDateBanner();
    this.calcQuickHubTotals();
    this.renderNotifications();

    if (this.allCustomers && Array.isArray(this.allCustomers)) {
      this.renderCustomersTable(this.allCustomers);
    }

    if (this.allPurchases && Array.isArray(this.allPurchases)) {
      this.renderPurchasesTable(this.allPurchases);
    }

    if (this.cachedSpareParts && Array.isArray(this.cachedSpareParts)) {
      this.loadSpareParts();
    }

    if (this.allExpenses && Array.isArray(this.allExpenses)) {
      this.loadExpensesAndDebts();
    }

    if (typeof this.loadDashboardOverview === 'function') {
      this.loadDashboardOverview();
    }

    if (this.currentView === 'reports' && typeof this.loadReportsData === 'function') {
      this.loadReportsData();
    }
  },

  setupEventListeners() {
    // Navigation items
    document.querySelectorAll('#nav-menu .nav-link').forEach(link => {
      link.addEventListener('click', (e) => {
        const view = link.getAttribute('data-view');
        if (view) this.navigate(view);
      });
    });

    // Sidebar collapse
    const toggleSidebarBtn = document.getElementById('toggle-sidebar');
    if (toggleSidebarBtn) {
      toggleSidebarBtn.addEventListener('click', () => {
        const sb = document.getElementById('sidebar');
        if (sb) sb.classList.toggle('collapsed');
      });
    }

    // Global shortcut Ctrl+K
    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        const searchInput = document.getElementById('global-search');
        searchInput.focus();
        searchInput.select();
      }
    });

    // Search bar filter
    document.getElementById('global-search').addEventListener('input', (e) => {
      const q = e.target.value.trim().toLowerCase();
      if (q.length > 0) {
        if (this.currentView !== 'invoices') {
          this.navigate('invoices');
        }
        document.getElementById('invoice-filter-input').value = q;
        this.filterInvoicesTable();
      }
    });
  },

  navigate(viewId) {
    if (!viewId) return;
    this.closeMobileMenu();
    this.currentView = viewId;

    // Page Reload Persistence
    try {
      localStorage.setItem('procar_active_view', viewId);
    } catch (e) {}
    if (window.location.hash !== '#' + viewId) {
      window.location.hash = '#' + viewId;
    }

    // Update nav links
    document.querySelectorAll('#nav-menu .nav-link').forEach(link => {
      if (link.getAttribute('data-view') === viewId) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Update views
    document.querySelectorAll('.page-view').forEach(view => {
      view.classList.remove('active');
    });
    const target = document.getElementById(`view-${viewId}`);
    if (target) {
      target.classList.add('active');
    }

    if (viewId === 'reports') {
      this.loadReportsData();
    } else if (viewId === 'spare-parts') {
      this.loadSpareParts();
    }
  },

  // Mobile Menu Controls
  toggleMobileMenu() {
    const sb = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (!sb) return;
    const isOpen = sb.classList.contains('mobile-open');
    if (isOpen) {
      this.closeMobileMenu();
    } else {
      sb.classList.add('mobile-open');
      if (backdrop) backdrop.classList.add('active');
      document.body.style.overflow = 'hidden';
    }
  },

  closeMobileMenu() {
    const sb = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebar-backdrop');
    if (sb) sb.classList.remove('mobile-open');
    if (backdrop) backdrop.classList.remove('active');
    document.body.style.overflow = '';
  },

  async copyLiveLink() {
    try {
      let url = window.location.origin;
      try {
        const res = await fetch('/api/tunnel-url');
        const data = await res.json();
        if (data.url) url = data.url;
      } catch (err) {}

      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(url);
      } else {
        const ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      this.toast(`تم نسخ رابط المشاركة الفعال بنجاح:\n${url} 📋`, 'success');
    } catch (e) {
      this.toast('تعذر نسخ الرابط تلقائياً', 'error');
    }
  },

  // Toast notification
  toast(message, type = 'success') {
    const t = document.getElementById('toast');
    t.innerHTML = `<span>${type === 'success' ? '✅' : '⚠️'}</span> <span>${message}</span>`;
    t.style.display = 'flex';
    t.style.borderColor = type === 'success' ? 'var(--primary)' : 'var(--accent-rose)';
    setTimeout(() => {
      t.style.display = 'none';
    }, 4000);
  },

  // Format currency
  formatSAR(minor) {
    const isEn = this.currentLang === 'en';
    return (Number(minor || 0) / 100).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    }) + (isEn ? ' SAR' : ' ر.س');
  },

  // 1. Load Cars Catalog (Makes, Models, Colors)
  async loadCarsCatalog() {
    try {
      const res = await fetch('/api/cars-catalog');
      this.carsCatalog = await res.json();
      
      const makeDatalist = document.getElementById('makes-datalist');
      if (makeDatalist) {
        makeDatalist.innerHTML = '';
        for (const make of Object.keys(this.carsCatalog.makes)) {
          const opt = document.createElement('option');
          opt.value = make;
          makeDatalist.appendChild(opt);
        }
      }

      // Populate Colors
      const swatchesContainer = document.getElementById('color-swatches-container');
      if (swatchesContainer) {
        swatchesContainer.innerHTML = '';
        this.carsCatalog.colors.forEach((col, idx) => {
          const item = document.createElement('div');
          item.className = `color-swatch-item ${idx === 0 ? 'selected' : ''}`;
          item.onclick = () => this.selectColor(col.name, item);
          item.innerHTML = `
            <span class="swatch-circle" style="background-color: ${col.hex}; border: 1px solid ${col.border};"></span>
            <span>${col.name}</span>
          `;
          swatchesContainer.appendChild(item);
        });
      }
    } catch (e) {
      console.error('Failed to load cars catalog:', e);
    }
  },

  selectColor(colorName, el) {
    document.querySelectorAll('.color-swatch-item').forEach(i => i.classList.remove('selected'));
    if (el) el.classList.add('selected');
    document.getElementById('qh-vehicle-color').value = colorName;
    $id('qh-selected-color-name').textContent = colorName;
  },

  onMakeInput() {
    const val = (document.getElementById('qh-vehicle-make').value || '').trim();
    const modelList = document.getElementById('models-datalist');
    if (!modelList) return;
    modelList.innerHTML = '';

    if (!val || !this.carsCatalog?.makes) return;

    // Search for matching make (case-insensitive substring or match)
    for (const [make, models] of Object.entries(this.carsCatalog.makes)) {
      if (make.toLowerCase().includes(val.toLowerCase()) || val.toLowerCase().includes(make.toLowerCase())) {
        models.forEach(model => {
          const opt = document.createElement('option');
          opt.value = model;
          modelList.appendChild(opt);
        });
        break;
      }
    }
  },

  // 2. Workshop Quick Hub Form Setup & Calculations
  initQuickHubForm() {
    // Generate fresh customer code
    const codeEl = document.getElementById('qh-customer-code');
    if (codeEl) codeEl.value = `CUST-${Math.floor(1050 + Math.random() * 8900)}`;

    // Restore saved VAT mode preference
    const taxSel = document.getElementById('qh-tax-mode');
    if (taxSel) {
      const savedMode = localStorage.getItem('procar_tax_mode');
      if (savedMode && ['exclusive', 'inclusive', 'none'].includes(savedMode)) {
        taxSel.value = savedMode;
      }
    }

    // Initial line items - start completely empty []
    const tbody = document.getElementById('qh-line-items-body');
    if (tbody) tbody.innerHTML = '';
    this.calcQuickHubTotals();
  },

  onTaxModeChange() {
    const taxSel = document.getElementById('qh-tax-mode');
    if (taxSel) {
      localStorage.setItem('procar_tax_mode', taxSel.value);
    }
    this.calcQuickHubTotals();
  },

  handleCarPhotoSelect(event) {
    const file = event.target.files && event.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const base64 = e.target.result;
      document.getElementById('qh-vehicle-photo-data').value = base64;
      document.getElementById('qh-photo-preview-img').src = base64;
      document.getElementById('qh-photo-preview-wrap').style.display = 'flex';
      this.toast('تم التقاط / إرفاق صورة السيارة بنجاح! 📸');
    };
    reader.readAsDataURL(file);
  },

  clearCarPhoto() {
    document.getElementById('qh-vehicle-photo-data').value = '';
    const fileInput = document.getElementById('qh-car-photo-input');
    if (fileInput) fileInput.value = '';
    document.getElementById('qh-photo-preview-img').src = '';
    document.getElementById('qh-photo-preview-wrap').style.display = 'none';
  },

  applyQuickPackage(pkgType) {
    const tbody = document.getElementById('qh-line-items-body');
    tbody.innerHTML = '';

    if (pkgType === 'bmw-oil') {
      document.getElementById('qh-vehicle-make').value = 'بي ام دبليو - BMW';
      this.onMakeInput();
      document.getElementById('qh-vehicle-model').value = '7-Series (الفئة السابعة 730/740)';

      this.addLineItem('خدمة', 'تبديل زيت مكينة وسيفون', 1, 130.00);
      this.addLineItem('قطعة غيار', 'زيت مكينة BMW أصلي (علبة 1 لتر)', 6, 32.00);
      this.addLineItem('قطعة غيار', 'فلتر زيت مكينة BMW أصلي', 1, 75.00);
      this.toast('تم تطبيق باقة زيت وسيفون BMW (456.55 ر.س شامل الضريبة) 🛢️');
    } else if (pkgType === 'audi-brakes') {
      document.getElementById('qh-vehicle-make').value = 'أودي - Audi';
      this.onMakeInput();
      document.getElementById('qh-vehicle-model').value = 'Q8';

      this.addLineItem('خدمة', 'تبديل فحمات ومساعدات أمامي وخلفي', 1, 450.00);
      this.addLineItem('قطعة غيار', 'فحمات أمامي أصلي مع حساس', 1, 1086.96);
      this.addLineItem('قطعة غيار', 'طقم هوبات ألماني أصلي', 2, 478.26);
      this.toast('تم تطبيق باقة فحمات ومساعدات أودي 🛑');
    } else if (pkgType === 'inspection') {
      document.getElementById('qh-vehicle-make').value = 'هونداي - Hyundai';
      this.onMakeInput();
      document.getElementById('qh-vehicle-model').value = 'Azera (أزيرا)';

      this.addLineItem('خدمة', 'أجور فحص كمبيوتر شامل وتصفية مكينة وبرمجة', 1, 250.00);
      this.toast('تم تطبيق باقة فحص كمبيوتر وتصفية مكينة 💻');
    }
    this.calcQuickHubTotals();
  },

  resetQuickForm() {
    document.getElementById('quick-hub-form').reset();
    this.clearCarPhoto();
    this.initQuickHubForm();
    if (this.carsCatalog) {
      const firstColor = this.carsCatalog.colors[0];
      if (firstColor) {
        this.selectColor(firstColor.name, document.querySelector('.color-swatch-item'));
      }
    }
    this.toast(this.currentLang === 'en' ? 'Form cleared and reset successfully ↺' : 'تم مسح وتفريغ جميع حقول النموذج بنجاح ↺');
  },

  addServiceItem(desc = '', qty = 1, price = 0) {
    const isEn = this.currentLang === 'en';
    this.addLineItem(isEn ? 'Labor / Service' : 'خدمة', desc || (isEn ? 'General maintenance and labor fees' : 'أجور فحص وصيانة شغل يد'), qty, price || 150);
    this.toast(isEn ? 'Service / labor item added 🛠️' : 'تمت إضافة بند خدمة / شغل يد 🛠️');
  },

  async addSparePartItem() {
    const isEn = this.currentLang === 'en';
    // Always fetch fresh inventory so zero-stock items are hidden immediately
    try {
      const res = await fetch('/api/spare-parts');
      const data = await res.json();
      if (Array.isArray(data)) this.cachedSpareParts = data;
    } catch (e) {
      if (!this.cachedSpareParts) this.cachedSpareParts = [];
    }

    // ONLY show products that actually have stock > 0!
    const availableParts = (this.cachedSpareParts || []).filter(p => (Number(p.stock_qty) || 0) > 0);
    if (availableParts.length === 0) {
      this.toast(
        isEn
          ? 'No in-stock spare parts available (all quantities are 0). Add stock in 6. Inventory first.'
          : 'عذراً، لا توجد قطع متوفرة حالياً في المخزون (كل الكميات صفر). أضف بضاعة من قسم 6. المخزون أولاً.',
        'error'
      );
      return;
    }

    const tbody = document.getElementById('qh-line-items-body');
    const tr = document.createElement('tr');
    tr.dataset.itemType = isEn ? 'Spare Part' : 'قطعة غيار';

    let options = `<option value="">${isEn ? '-- Select in-stock spare part --' : '-- اختر قطعة متوفرة من المخزون --'}</option>`;
    availableParts.forEach(p => {
      const sale = (p.sale_price_minor / 100).toFixed(2);
      options += `<option value="${p.id}" data-name="${p.name}" data-price="${sale}" data-stock="${p.stock_qty}">${p.name} (${isEn ? 'Available:' : 'المتوفر:'} ${p.stock_qty}) - ${sale} ${isEn ? 'SAR' : 'ر.س'}</option>`;
    });

    tr.innerHTML = `
      <td>
        <select class="input-field item-type" style="padding: 0.45rem;" onchange="app.calcQuickHubTotals()">
          <option value="${isEn ? 'Spare Part' : 'قطعة غيار'}" selected>${isEn ? 'Spare Part' : 'قطعة غيار'}</option>
          <option value="${isEn ? 'Labor / Service' : 'خدمة'}">${isEn ? 'Labor / Service' : 'خدمة / شغل يد'}</option>
        </select>
      </td>
      <td>
        <div style="display: flex; flex-direction: column; gap: 0.35rem;">
          <select class="input-field item-part-select" style="padding: 0.45rem; font-size: 0.85rem;" onchange="app.onPartDropdownSelect(this)">
            ${options}
          </select>
          <input type="text" class="input-field item-desc" placeholder="${isEn ? 'Part name or description' : 'اسم القطعة أو تعديل البيان'}" style="display: none;" required>
        </div>
      </td>
      <td>
        <input type="number" class="input-field item-qty" min="1" value="1" style="text-align: center;" oninput="app.onQuickQtyInput(this)" required>
      </td>
      <td>
        <input type="number" step="0.01" class="input-field item-price" placeholder="0.00" value="0.00" oninput="app.calcQuickHubTotals()" required title="${isEn ? 'You can adjust sale price' : 'يمكنك تعديل سعر البيع كما تشاء'}">
      </td>
      <td class="item-total" style="font-weight: 700; color: var(--text-main);">
        0.00 ${isEn ? 'SAR' : 'ر.س'}
      </td>
      <td>
        <button type="button" class="remove-line-btn" onclick="this.closest('tr').remove(); app.calcQuickHubTotals();" title="${isEn ? 'Remove item' : 'حذف البند'}">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
    this.calcQuickHubTotals();
    this.toast(isEn ? 'Select an in-stock spare part ⚙️' : 'اختر القطعة المتوفرة من المخزون (يتم إخفاء الأصناف الصفرية تلقائياً) ⚙️');
  },

  onQuickQtyInput(inp) {
    const tr = inp.closest('tr');
    const maxStock = tr && tr.dataset.maxStock ? Number(tr.dataset.maxStock) : 0;
    const val = parseInt(inp.value, 10) || 1;
    if (maxStock > 0 && val > maxStock) {
      inp.value = maxStock;
      const isEn = this.currentLang === 'en';
      this.toast(
        isEn
          ? `Maximum available stock for this item is ${maxStock}`
          : `الحد الأقصى المتوفر من هذه القطعة في المخزون هو (${maxStock})`,
        'error'
      );
    }
    this.calcQuickHubTotals();
  },

  onPartDropdownSelect(sel) {
    const tr = sel.closest('tr');
    const opt = sel.options[sel.selectedIndex];
    if (!opt || !opt.value) return;

    const name = opt.getAttribute('data-name');
    const price = opt.getAttribute('data-price');
    const stock = Number(opt.getAttribute('data-stock')) || 0;
    const partId = opt.value;

    tr.dataset.partId = partId;
    tr.dataset.maxStock = stock;
    const descInput = tr.querySelector('.item-desc');
    if (descInput) {
      descInput.value = name;
      descInput.style.display = 'block';
    }
    const priceInput = tr.querySelector('.item-price');
    if (priceInput) priceInput.value = price;
    const qtyInput = tr.querySelector('.item-qty');
    if (qtyInput && stock > 0) {
      qtyInput.max = stock;
      if ((parseInt(qtyInput.value, 10) || 1) > stock) qtyInput.value = stock;
    }

    this.calcQuickHubTotals();
  },

  addLineItem(type = 'خدمة', desc = '', qty = 1, unitPrice = 0, partId = null) {
    const isEn = this.currentLang === 'en';
    const tbody = document.getElementById('qh-line-items-body');
    const tr = document.createElement('tr');
    if (partId) tr.dataset.partId = partId;
    const isService = type === 'خدمة' || type === 'Service' || type === 'Labor / Service';
    tr.innerHTML = `
      <td>
        <select class="input-field item-type" style="padding: 0.45rem;" onchange="app.calcQuickHubTotals()">
          <option value="${isEn ? 'Labor / Service' : 'خدمة'}" ${isService ? 'selected' : ''}>${isEn ? 'Labor / Service' : 'خدمة / شغل يد'}</option>
          <option value="${isEn ? 'Spare Part' : 'قطعة غيار'}" ${!isService ? 'selected' : ''}>${isEn ? 'Spare Part' : 'قطعة غيار'}</option>
        </select>
      </td>
      <td>
        <input type="text" class="input-field item-desc" placeholder="${isEn ? 'Service or part description' : 'بيان الخدمة أو القطعة'}" value="${desc}" required>
      </td>
      <td>
        <input type="number" class="input-field item-qty" min="1" value="${qty}" style="text-align: center;" oninput="app.calcQuickHubTotals()" required>
      </td>
      <td>
        <input type="number" step="0.01" class="input-field item-price" placeholder="0.00" value="${unitPrice}" oninput="app.calcQuickHubTotals()" required>
      </td>
      <td class="item-total" style="font-weight: 700; color: #fff;">
        0.00 ${isEn ? 'SAR' : 'ر.س'}
      </td>
      <td>
        <button type="button" class="remove-line-btn" onclick="this.closest('tr').remove(); app.calcQuickHubTotals();" title="${isEn ? 'Remove item' : 'حذف البند'}">✕</button>
      </td>
    `;
    tbody.appendChild(tr);
    this.calcQuickHubTotals();
  },

  calcQuickHubTotals() {
    const isEn = this.currentLang === 'en';
    const curr = isEn ? ' SAR' : ' ر.س';
    const taxMode = document.getElementById('qh-tax-mode')?.value || 'exclusive';

    let rawSum = 0;
    const rows = document.querySelectorAll('#qh-line-items-body tr');
    rows.forEach(r => {
      const qty = parseFloat(r.querySelector('.item-qty').value) || 0;
      const price = parseFloat(r.querySelector('.item-price').value) || 0;
      const lineTotal = qty * price;
      r.querySelector('.item-total').textContent = lineTotal.toFixed(2) + curr;
      rawSum += lineTotal;
    });

    let netSubtotal = rawSum;
    let tax = 0;
    let grandTotal = rawSum;

    if (taxMode === 'exclusive') {
      netSubtotal = rawSum;
      tax = rawSum * 0.15;
      grandTotal = netSubtotal + tax;
    } else if (taxMode === 'inclusive') {
      grandTotal = rawSum;
      netSubtotal = rawSum / 1.15;
      tax = grandTotal - netSubtotal;
    } else {
      // 'none' — 0% VAT
      netSubtotal = rawSum;
      tax = 0;
      grandTotal = rawSum;
    }

    const elTaxLabel = document.getElementById('qh-tax-label');
    if (elTaxLabel) {
      if (taxMode === 'none') {
        elTaxLabel.textContent = isEn ? 'Value Added Tax (0%):' : 'ضريبة القيمة المضافة (0%):';
      } else if (taxMode === 'inclusive') {
        elTaxLabel.textContent = isEn ? 'Included VAT (15%):' : 'الضريبة المضمّنة (15%):';
      } else {
        elTaxLabel.textContent = isEn ? 'Value Added Tax (15%):' : 'ضريبة القيمة المضافة (15%):';
      }
    }

    const elSub = document.getElementById('qh-subtotal');
    if (elSub) elSub.textContent = netSubtotal.toFixed(2) + curr;
    const elTax = document.getElementById('qh-tax');
    if (elTax) elTax.textContent = tax.toFixed(2) + curr;
    const elGrand = document.getElementById('qh-grand-total');
    if (elGrand) elGrand.textContent = grandTotal.toFixed(2) + curr;
  },

  async submitQuickHub() {
    let custName = document.getElementById('qh-customer-name').value.trim();
    let custPhone = document.getElementById('qh-customer-phone').value.trim();
    const custCode = document.getElementById('qh-customer-code').value.trim();
    const custKind = document.getElementById('qh-customer-kind').value;

    let make = document.getElementById('qh-vehicle-make').value.trim();
    let model = document.getElementById('qh-vehicle-model').value.trim();
    const year = document.getElementById('qh-vehicle-year').value;
    let plate = document.getElementById('qh-vehicle-plate').value.trim();
    const vin = document.getElementById('qh-vehicle-vin').value.trim();
    const odo = document.getElementById('qh-vehicle-odometer').value;
    const color = document.getElementById('qh-vehicle-color').value;
    const photoUrl = document.getElementById('qh-vehicle-photo-data') ? document.getElementById('qh-vehicle-photo-data').value : '';

    const createWorkOrder = document.getElementById('qh-create-work-order').checked;
    const technician = document.getElementById('qh-technician-select').value;

    // Smart fallback: If user entered only the plate number, generate friendly defaults so it NEVER fails!
    if (!plate && !custName) {
      this.toast('يرجى إدخال رقم اللوحة أو اسم العميل على الأقل لحفظ الفاتورة', 'error');
      return;
    }
    if (!plate) plate = 'لوحة ' + Math.floor(1000 + Math.random() * 9000);
    if (!custName) custName = `عميل سيارة (${plate})`;
    if (!custPhone) custPhone = '0500000000';
    if (!make) make = 'عام';
    if (!model) model = 'مركبة';

    const items = [];
    document.querySelectorAll('#qh-line-items-body tr').forEach(r => {
      const type = r.querySelector('.item-type').value;
      let desc = r.querySelector('.item-desc').value.trim();
      const partSelect = r.querySelector('.item-part-select');
      let partId = r.dataset.partId ? Number(r.dataset.partId) : null;
      if (partSelect && partSelect.value) {
        partId = Number(partSelect.value);
        if (!desc) {
          const opt = partSelect.options[partSelect.selectedIndex];
          desc = opt ? opt.getAttribute('data-name') : '';
        }
      }
      const qty = Number(r.querySelector('.item-qty').value) || 1;
      const price = parseFloat(r.querySelector('.item-price').value) || 0;
      if (desc) {
        items.push({ type, description: desc, qty, unitPrice: price, partId });
      }
    });

    if (items.length === 0) {
      // Auto-add standard service line so invoice is issued without blocking
      items.push({ type: 'خدمة', description: 'أجور صيانة وفحص عام', qty: 1, unitPrice: 150 });
      this.addLineItem('خدمة', 'أجور صيانة وفحص عام', 1, 150);
    }

    const taxMode = document.getElementById('qh-tax-mode')?.value || 'exclusive';

    try {
      this.toast('جاري معالجة العملية وإصدار الفاتورة... 🧾');
      const res = await fetch('/api/workshop-quick/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: custName,
          customerPhone: custPhone,
          customerCode: custCode,
          customerKind: custKind,
          make, model, year, plate, vin,
          odometer: odo,
          color,
          photoUrl,
          items,
          taxMode,
          createWorkOrder,
          technicianName: technician
        })
      });

      const data = await res.json();
      if (!res.ok) {
        this.toast(data.error || 'حدث خطأ أثناء حفظ العملية', 'error');
        return;
      }

      this.toast(`تم حفظ العملية وإصدار الفاتورة رقم #${data.invoiceNo} بنجاح!`, 'success');

      // Refresh data (including live inventory stock after auto-deduction!)
      await this.loadSummary();
      await this.loadDashboardOverview();
      await this.loadSpareParts();
      await this.loadInvoices();
      await this.loadWorkOrders();
      await this.loadCustomers();

      // Open official printable invoice modal immediately!
      await this.openInvoicePrint(data.invoiceId);

      // Reset form for next entry
      this.resetQuickForm();

      // Direct Customer Redirection on Invoice Creation:
      // Navigate user directly to Customers directory view so they see the new customer immediately!
      this.navigate('customers');
    } catch (e) {
      console.error('submitQuickHub error:', e);
      this.toast('خطأ في الاتصال بالخادم: ' + e.message, 'error');
    }
  },

  viewInvoice(invoiceId) {
    this.openInvoicePrint(invoiceId);
  },

  // 3. Official A4 Printable Invoice Modal
  async openInvoicePrint(invoiceId) {
    try {
      const res = await fetch(`/api/invoices/${invoiceId}`);
      const data = await res.json();
      if (!res.ok) {
        alert('تعذر تحميل بيانات الفاتورة');
        return;
      }

      const inv = data.invoice;
      const lines = data.lines || [];
      const cfg = data.config || {};

      const subtotalSAR = (inv.subtotal_minor / 100).toFixed(2);
      const taxSAR = (inv.tax_minor / 100).toFixed(2);
      const totalSAR = (inv.total_minor / 100).toFixed(2);

      const isEn = this.currentLang === 'en';
      const curr = isEn ? ' SAR' : ' ر.س';

      // Render official printable A4 sheet
      const content = document.getElementById('print-sheet-content');
      content.innerHTML = `
        <div class="print-sheet-header">
          <div class="print-brand">
            <h2>${isEn ? (cfg.name || 'PRO CAR CARE') : (cfg.name_ar || 'مركز برو كار كير لصيانة السيارات')}</h2>
            <p>${isEn ? 'Integrated Auto Maintenance Workshop' : (cfg.name || 'PRO CAR CARE') + ' · ورشة متكاملة'}</p>
            <p style="font-size: 0.78rem; margin-top: 0.25rem;">${isEn ? 'CR No:' : 'سجل تجاري:'} ${cfg.cr_no} · ${isEn ? 'VAT No:' : 'الرقم الضريبي:'} ${cfg.tax_no}</p>
            <p style="font-size: 0.78rem;">${cfg.address}</p>
          </div>
          <div class="invoice-badge-box">
            <h1>${isEn ? 'Simplified Tax Invoice' : 'فاتورة ضريبية مبسطة'}</h1>
            <span>TAX INVOICE</span>
            <div style="font-size: 1.15rem; font-weight: 800; color: #0f172a; margin-top: 0.35rem;">
              ${isEn ? 'Invoice #:' : 'رقم الفاتورة:'} #${inv.invoice_no}
            </div>
            <div style="font-size: 0.8rem; color: #64748b;">${isEn ? 'Issue Date:' : 'تاريخ الإصدار:'} ${inv.issue_date}</div>
          </div>
        </div>

        <div class="print-meta-grid">
          <div class="meta-col">
            <h4 style="font-weight: 800; margin-bottom: 0.5rem; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 0.25rem;">${isEn ? 'Customer Details' : 'بيانات العميل (Customer)'}</h4>
            <p><span>${isEn ? 'Name:' : 'الاسم:'}</span> <b>${inv.customer_name}</b></p>
            <p><span>${isEn ? 'Phone:' : 'رقم الجوال:'}</span> <b dir="ltr">${inv.customer_phone || '-'}</b></p>
            <p><span>${isEn ? 'Code:' : 'كود العميل:'}</span> <b>${inv.customer_code || '-'}</b></p>
          </div>
          <div class="meta-col">
            <h4 style="font-weight: 800; margin-bottom: 0.5rem; color: #0f172a; border-bottom: 1px solid #cbd5e1; padding-bottom: 0.25rem;">${isEn ? 'Vehicle Details' : 'بيانات المركبة (Vehicle)'}</h4>
            <p><span>${isEn ? 'Car & Model:' : 'السيارة والموديل:'}</span> <b>${inv.make || '-'} ${inv.model || ''} (${inv.year || ''})</b></p>
            <p><span>${isEn ? 'Plate No:' : 'رقم اللوحة:'}</span> <b>${inv.plate || '-'}</b></p>
            <p><span>${isEn ? 'Color:' : 'اللون:'}</span> <b>${inv.color || '-'}</b></p>
            <p><span>${isEn ? 'VIN:' : 'الشاسيه (VIN):'}</span> <b style="font-family: monospace;">${inv.vin || '-'}</b></p>
            <p><span>${isEn ? 'Odometer:' : 'العداد:'}</span> <b>${inv.odometer ? Number(inv.odometer).toLocaleString() + (isEn ? ' KM' : ' كم') : '-'}</b></p>
          </div>
        </div>

        <table class="print-items-table">
          <thead>
            <tr>
              <th style="width: 40px; text-align: center;">#</th>
              <th>${isEn ? 'Description (Services & Parts)' : 'البيان (الوصف والخدمات)'}</th>
              <th style="width: 60px; text-align: center;">${isEn ? 'Qty' : 'الكمية'}</th>
              <th style="width: 110px;">${isEn ? 'Unit Price' : 'سعر الوحدة'}</th>
              <th style="width: 100px;">${inv.tax_minor > 0 ? (isEn ? 'VAT (15%)' : 'الضريبة (15%)') : (isEn ? 'VAT (0%)' : 'الضريبة (0%)')}</th>
              <th style="width: 120px;">${inv.tax_minor > 0 ? (isEn ? 'Total Incl. VAT' : 'الإجمالي شاملاً الضريبة') : (isEn ? 'Line Total' : 'الإجمالي')}</th>
            </tr>
          </thead>
          <tbody>
            ${lines.map((l, i) => `
              <tr>
                <td style="text-align: center;">${i + 1}</td>
                <td>
                  <b>${l.description}</b>
                  <small style="display: block; color: #64748b;">${l.item_type || (isEn ? 'Labor / Service' : 'خدمة')}</small>
                </td>
                <td style="text-align: center;">${l.quantity}</td>
                <td>${(l.unit_price_minor / 100).toFixed(2)}${curr}</td>
                <td>${(l.tax_minor / 100).toFixed(2)}${curr}</td>
                <td style="font-weight: 700;">${(l.total_minor / 100).toFixed(2)}${curr}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="print-totals-box">
          <div class="print-total-row">
            <span>${isEn ? 'Subtotal (Excl. VAT):' : 'المجموع الصافي (قبل الضريبة):'}</span>
            <b>${subtotalSAR}${curr}</b>
          </div>
          <div class="print-total-row">
            <span>${inv.tax_minor > 0 ? (isEn ? 'VAT (15%):' : 'ضريبة القيمة المضافة (15%):') : (isEn ? 'VAT (0%):' : 'ضريبة القيمة المضافة (0%):')}</span>
            <b>${taxSAR}${curr}</b>
          </div>
          <div class="print-total-row grand">
            <span>${inv.tax_minor > 0 ? (isEn ? 'Grand Total (Incl. VAT):' : 'الإجمالي النهائي شامل الضريبة:') : (isEn ? 'Grand Total:' : 'الإجمالي النهائي:')}</span>
            <b>${totalSAR}${curr}</b>
          </div>
        </div>

        <div class="print-footer-section">
          <div class="warranty-box">
            <b>${isEn ? 'Approved Warranty Terms:' : 'شروط الضمان المعتمدة (Warranty Terms):'}</b>
            <p>${isEn ? 'Labor is covered by warranty for 30 days from the invoice date. Spare parts are subject to authorized agent warranty terms.' : (cfg.warranty_terms || 'يسري الضمان على أجور اليد لمدة 30 يوماً من تاريخ الفاتورة. قطع الغيار خاضعة لضمان الوكيل المعتمد.')}</p>
          </div>
          <div class="qr-code-box">
            <!-- Stylized SVG ZATCA QR Code Preview -->
            <svg viewBox="0 0 100 100" fill="#0f172a">
              <rect x="0" y="0" width="30" height="30" />
              <rect x="5" y="5" width="20" height="20" fill="#fff" />
              <rect x="10" y="10" width="10" height="10" />
              <rect x="70" y="0" width="30" height="30" />
              <rect x="75" y="5" width="20" height="20" fill="#fff" />
              <rect x="80" y="10" width="10" height="10" />
              <rect x="0" y="70" width="30" height="30" />
              <rect x="5" y="75" width="20" height="20" fill="#fff" />
              <rect x="10" y="80" width="10" height="10" />
              <rect x="40" y="10" width="8" height="15" />
              <rect x="55" y="5" width="8" height="25" />
              <rect x="35" y="40" width="30" height="8" />
              <rect x="45" y="55" width="10" height="35" />
              <rect x="70" y="45" width="25" height="10" />
              <rect x="65" y="70" width="12" height="20" />
              <rect x="85" y="65" width="12" height="25" />
              <rect x="10" y="45" width="15" height="12" />
            </svg>
            <span style="font-size: 0.6rem; color: #64748b; font-weight: 700; margin-top: 2px;">${isEn ? 'ZATCA E-Invoice' : 'فاتورة إلكترونية ZATCA'}</span>
          </div>
        </div>

        <!-- Official Bilingual Terms & Conditions (from real invoices) -->
        <div style="margin-top: 1.5rem; display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; border: 1px solid #e2e8f0; border-radius: var(--radius-md); padding: 1rem; background: #f8fafc; font-size: 0.78rem; line-height: 1.6;">
          <div>
            <b style="color: #0f172a; display: block; margin-bottom: 0.35rem; font-size: 0.82rem;">الشروط والأحكام (Terms & Conditions):</b>
            <p style="margin-bottom: 0.25rem;">• المركز غير مسؤول عن فقدان أو تلف أي أغراض شخصية داخل المركبة.</p>
            <p style="margin-bottom: 0.25rem;">• يسمح لموظفي المركز بقيادة السيارة داخل وخارج المركز لغرض الفحص والتجربة.</p>
            <p style="margin-bottom: 0.25rem;">• يسمح لفريق المركز تصوير المركبة لغرض الجودة والتطوير وتوثيق الصيانة.</p>
            <p style="margin-bottom: 0.25rem;">• المركز غير مسؤول عن المركبات غير المستلمة بعد انتهاء فترة العمل المحددة.</p>
            <p style="margin-bottom: 0.25rem;">• في حال تأخير استلام المركبة يتم احتساب 50 ريال قيمة إيجار موقف عن كل يوم تأخير.</p>
          </div>
          <div dir="ltr" style="color: #475569;">
            <b style="color: #0f172a; display: block; margin-bottom: 0.35rem; font-size: 0.82rem;">Terms and Conditions:</b>
            <p style="margin-bottom: 0.25rem;">• The center is not responsible for the loss or damage of any personal items.</p>
            <p style="margin-bottom: 0.25rem;">• The center's employees are allowed to drive the vehicle inside and outside the center.</p>
            <p style="margin-bottom: 0.25rem;">• The center's team is allowed to photograph the vehicle for quality purposes.</p>
            <p style="margin-bottom: 0.25rem;">• The center is not responsible for vehicles not received after the work period.</p>
            <p style="margin-bottom: 0.25rem;">• In case of delayed vehicle delivery, a daily parking fee of 50 SAR will apply.</p>
          </div>
        </div>

        <div class="signatures-row">
          <div>توقيع المستلم: _______________________</div>
          <div>ختم وتوقيع المركز: _______________________</div>
        </div>
      `;

      document.getElementById('invoice-print-dialog').showModal();
    } catch (e) {
      alert('خطأ أثناء تجهيز الفاتورة للطباعة');
    }
  },

  // 4. Load Dashboard Summary & Invoices
  async loadSummary() {
    try {
      const res = await fetch('/api/summary');
      const data = await res.json();
      
      $id('badge-active-orders').textContent = data.activeOrders || 0;
      $id('rep-total-rev').innerHTML = this.formatSAR(data.totalRevenueMinor);
      $id('cust-debt-total').innerHTML = this.formatSAR(data.customerDebtMinor);
      $id('supp-debt-total').innerHTML = this.formatSAR(data.supplierDebtMinor);
      $id('parts-variety-count').innerHTML = `${data.partsVariety} <small>صنف</small>`;
      $id('parts-stock-total').innerHTML = `${data.totalStockQty} <small>قطعة</small>`;
    } catch (e) {
      console.error(e);
    }
  },

  async loadInvoices() {
    try {
      const res = await fetch('/api/invoices');
      this.allInvoices = await res.json();
      $id('badge-invoices-count').textContent = this.allInvoices.length;
      $id('invoices-total-badge').textContent = `${this.allInvoices.length} فاتورة`;
      $id('rep-invoices-count').textContent = this.allInvoices.length;
      this.renderInvoicesTable(this.allInvoices);
    } catch (e) {
      console.error(e);
    }
  },

  renderInvoicesTable(list) {
    const tbody = document.getElementById('invoices-table-body');
    tbody.innerHTML = list.map(inv => `
      <tr>
        <td><b>#${inv.invoice_no}</b></td>
        <td>
          <b>${inv.customer_name}</b>
          <small style="display:block; color: var(--text-muted);">${inv.customer_phone || ''}</small>
        </td>
        <td>
          <span>${inv.make || '-'} ${inv.model || ''}</span>
          <small style="display:block; color: var(--primary); font-weight: 700;">${inv.plate || ''}</small>
        </td>
        <td>${inv.issue_date}</td>
        <td style="font-weight: 800; color: #fff;">${this.formatSAR(inv.total_minor)}</td>
        <td style="color: var(--text-muted);">${this.formatSAR(inv.tax_minor)}</td>
        <td><span class="badge badge-green">${inv.status || 'مدفوعة'}</span></td>
        <td>
          <div style="display: flex; gap: 0.35rem; align-items: center;">
            <button class="icon-btn" onclick="app.openInvoicePrint(${inv.id})" title="عرض وطباعة الفاتورة" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.8rem; font-weight: 700; gap: 0.25rem;">
              <span>🖨️</span> طباعة
            </button>
            <button class="whatsapp-btn" onclick="app.sendWhatsAppInvoice('${inv.invoice_no}', '${inv.customer_phone || ''}', '${inv.customer_name}', '${(inv.total_minor/100).toFixed(2)} ر.س')" title="إرسال الفاتورة عبر الواتساب">
              <span>💬</span> واتساب
            </button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  filterInvoicesTable() {
    const q = document.getElementById('invoice-filter-input').value.trim().toLowerCase();
    if (!q) {
      this.renderInvoicesTable(this.allInvoices);
      return;
    }
    const filtered = this.allInvoices.filter(i => 
      String(i.invoice_no).includes(q) ||
      (i.customer_name && i.customer_name.toLowerCase().includes(q)) ||
      (i.plate && i.plate.toLowerCase().includes(q)) ||
      (i.make && i.make.toLowerCase().includes(q))
    );
    this.renderInvoicesTable(filtered);
  },

  exportInvoicesExcel() {
    // Generates a clean CSV with UTF-8 BOM so Excel opens Arabic smoothly
    let csv = '\uFEFFرقم الفاتورة,العميل,الجوال,الماركة,الموديل,اللوحة,التاريخ,الإجمالي,الضريبة 15%,الحالة\n';
    this.allInvoices.forEach(i => {
      csv += `"${i.invoice_no}","${i.customer_name}","${i.customer_phone || ''}","${i.make || ''}","${i.model || ''}","${i.plate || ''}","${i.issue_date}","${(i.total_minor / 100).toFixed(2)}","${(i.tax_minor / 100).toFixed(2)}","${i.status}"\n`;
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `Pro_Car_Care_Invoices_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    this.toast('تم تصدير ملف الإكسيل بنجاح!');
  },

  // 5. Work Orders (Wide Cards matching screenshot)
  allWorkOrders: [],
  async loadWorkOrders() {
    try {
      const res = await fetch('/api/work-orders');
      this.allWorkOrders = await res.json();
      this.renderWorkOrders(this.allWorkOrders);
      $id('badge-active-orders').textContent = this.allWorkOrders.filter(w => w.status !== 'مكتمل').length;
    } catch (e) {
      console.error(e);
    }
  },

  renderWorkOrders(orders) {
    const container = document.getElementById('work-orders-cards-container');
    if (!container) return;

    container.innerHTML = orders.map(wo => {
      let badgeClass = 'badge-green';
      let statusIcon = '✓';
      if (wo.status === 'قيد الانتظار') { badgeClass = 'badge-amber'; statusIcon = '⏳'; }
      else if (wo.status === 'جاري العمل') { badgeClass = 'badge-blue'; statusIcon = '⚙️'; }

      const avatarHtml = wo.photo_url 
        ? `<img src="${wo.photo_url}" class="wo-car-thumb">`
        : `<div class="wo-car-thumb">🚗</div>`;

      const progress = wo.progress_percent !== undefined ? wo.progress_percent : (wo.status === 'مكتمل' ? 100 : 0);
      const estHours = wo.estimated_hours || (wo.status === 'مكتمل' ? 2.4 : 4.1);

      return `
        <div class="wo-wide-card">
          <div class="wo-wide-head">
            <div class="wo-head-right">
              ${avatarHtml}
              <div class="wo-title-info">
                <b>
                  <span>#${wo.order_no ? String(wo.order_no).replace('WO-', '') : wo.id} ${wo.make} ${wo.model || ''} ${wo.year || ''}</span>
                  <span style="color: var(--text-muted); font-size: 0.9rem;">• ${wo.plate || ''}</span>
                  <span class="badge ${badgeClass}">${statusIcon} ${wo.status}</span>
                </b>
                <span class="customer-meta">${wo.customer_name} • رقم الجوال : <span dir="ltr">${wo.customer_phone || ''}</span></span>
              </div>
            </div>
            <div class="wo-head-left">
              <button class="btn-action-outline" style="border-color: ${wo.status === 'مكتمل' ? 'var(--accent-green)' : 'var(--border-subtle)'}; color: ${wo.status === 'مكتمل' ? 'var(--accent-green)' : 'var(--text-muted)'}; background: ${wo.status === 'مكتمل' ? 'rgba(16, 185, 129, 0.12)' : 'transparent'}; font-weight: 700; gap: 0.35rem; display: inline-flex; align-items: center;" onclick="app.viewWorkOrderInvoice(${wo.id})" title="${wo.status === 'مكتمل' ? 'عرض وطباعة فاتورة أمر العمل 🧾' : 'عرض تفاصيل وفاتورة أمر العمل'}">
                <span>👁️</span>
                ${wo.status === 'مكتمل' ? '<span style="font-size: 0.78rem;">الفاتورة</span>' : ''}
              </button>
            </div>
          </div>

          <div class="wo-details-grid">
            <div class="wo-col">
              <span class="lbl">الخدمات</span>
              <strong class="val">${wo.services_desc || 'صيانة عامة'}</strong>
            </div>

            <div class="wo-col">
              <span class="lbl">الفني</span>
              <strong class="val">👤 ${wo.technician_name || 'غير معين'}</strong>
            </div>

            <div class="wo-col">
              <span class="lbl">تاريخ البدء</span>
              <strong class="val">${wo.start_date || '24-11-2026 | 06:51 م'}</strong>
            </div>

            <div class="wo-col">
              <span class="lbl">المدة المتوقعة</span>
              <strong class="val">${estHours} ساعات</strong>
            </div>

            <div class="wo-col">
              <span class="lbl">نسبة الخدمات المكتملة</span>
              <div class="wo-progress-wrap">
                <strong class="val" style="font-size: 0.85rem;">${progress}%</strong>
                <div class="wo-progress-bar-bg">
                  <div class="wo-progress-bar-fill" style="width: ${progress}%;"></div>
                </div>
              </div>
            </div>

            <div class="wo-col" style="text-align: left;">
              <span class="lbl">التكلفة الإجمالية</span>
              <strong class="val price">${this.formatSAR(wo.total_minor)}</strong>
            </div>
          </div>

          <div class="wo-wide-foot">
            <div class="wo-foot-meta">
              <span>🕒 آخر تحديث: 24-11-2026 | 06:51 م</span>
              <span>🏢 مركز برو كار كير لصيانة السيارات</span>
              <span>🛣️ 156,834 كم</span>
            </div>
            <div style="display: flex; gap: 0.5rem; align-items: center;">
              <button class="btn-action-outline" style="font-size: 0.75rem;" onclick="app.updateOrderStatus(${wo.id}, 'جاري العمل', 50)">جاري العمل</button>
              <button class="btn-action-outline" style="font-size: 0.75rem; color: var(--accent-green);" onclick="app.updateOrderStatus(${wo.id}, 'مكتمل', 100)">مكتمل ✓</button>
              <button class="whatsapp-btn" style="padding: 0.25rem 0.6rem; font-size: 0.75rem;" onclick="app.sendWhatsAppOrder('${wo.order_no}', '${wo.customer_phone || ''}', '${wo.customer_name}', '${wo.make} ${wo.model || ''}', '${wo.status}')" title="مراسلة العميل بالواتساب">
                <span>💬</span> واتساب
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  },

  filterWorkOrders() {
    const q = (document.getElementById('wo-search-input')?.value || '').trim().toLowerCase();
    if (!q) return this.renderWorkOrders(this.allWorkOrders);
    const filtered = this.allWorkOrders.filter(w => 
      String(w.order_no).toLowerCase().includes(q) ||
      (w.customer_name && w.customer_name.toLowerCase().includes(q)) ||
      (w.make && w.make.toLowerCase().includes(q)) ||
      (w.plate && w.plate.toLowerCase().includes(q))
    );
    this.renderWorkOrders(filtered);
  },

  viewOrderDetails(id) {
    this.viewWorkOrderInvoice(id);
  },

  async viewWorkOrderInvoice(orderId) {
    try {
      this.toast('جاري تحميل فاتورة أمر العمل... 🧾');
      const res = await fetch(`/api/work-orders/${orderId}/invoice`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر تحميل فاتورة أمر العمل');
      await this.openInvoicePrint(data.invoiceId);
    } catch (err) {
      console.error('viewWorkOrderInvoice error:', err);
      this.toast(err.message, 'error');
    }
  },

  async updateOrderStatus(id, status, progress) {
    try {
      const res = await fetch(`/api/work-orders/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, progress })
      });
      const data = await res.json();
      this.toast(`تم تحديث حالة أمر العمل إلى: ${status} ✓`);
      await this.loadWorkOrders();
      await this.loadSummary();

      if (status === 'مكتمل' && data.invoiceId) {
        this.toast('اكتمل العمل بنجاح! جاري فتح الفاتورة المعتمدة الآن 🧾');
        await this.openInvoicePrint(data.invoiceId);
      }
    } catch (e) {
      alert('فشل تحديث الحالة: ' + e.message);
    }
  },

  openAddWorkOrderModal() {
    document.getElementById('add-work-order-form').reset();
    document.getElementById('add-work-order-modal').showModal();
  },

  onWOMakeInput() {
    const val = (document.getElementById('wo-veh-make').value || '').trim();
    const list = document.getElementById('wo-models-datalist');
    if (!list) return;
    list.innerHTML = '';
    if (!val || !this.carsCatalog?.makes) return;

    for (const [make, models] of Object.entries(this.carsCatalog.makes)) {
      if (make.toLowerCase().includes(val.toLowerCase()) || val.toLowerCase().includes(make.toLowerCase())) {
        models.forEach(m => {
          const opt = document.createElement('option');
          opt.value = m;
          list.appendChild(opt);
        });
        break;
      }
    }
  },

  async saveWorkOrder() {
    const customerName = document.getElementById('wo-cust-name').value.trim();
    const customerPhone = document.getElementById('wo-cust-phone').value.trim();
    const make = document.getElementById('wo-veh-make').value.trim();
    const model = document.getElementById('wo-veh-model').value.trim();
    const plate = document.getElementById('wo-veh-plate').value.trim();
    const technicianName = document.getElementById('wo-tech-name').value;
    const servicesDesc = document.getElementById('wo-services-desc').value.trim();
    const totalAmount = parseFloat(document.getElementById('wo-est-total').value) || 0;
    const status = document.getElementById('wo-init-status').value;

    if (!customerName || !customerPhone || !make || !model || !plate || !servicesDesc) {
      this.toast('يرجى تعبئة جميع الحقول المطلوبة للعميل والسيارة والخدمات', 'error');
      return;
    }

    try {
      const res = await fetch('/api/work-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName, customerPhone, make, model, plate,
          technicianName, servicesDesc, totalAmount, status
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل حفظ أمر العمل');

      this.toast(`تم إنشاء أمر العمل #${data.orderNo} بنجاح! 📋`, 'success');
      document.getElementById('add-work-order-modal').close();
      await this.loadWorkOrders();
      await this.loadSummary();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  // 6. Inventory & Spare Parts Engine (المخزون)
  async loadSpareParts() {
    try {
      const res = await fetch('/api/spare-parts');
      const parts = await res.json();
      this.cachedSpareParts = Array.isArray(parts) ? parts : [];

      this.updateInventoryKPIs(this.cachedSpareParts);
      this.renderSparePartsTables(this.cachedSpareParts);
    } catch (e) {
      console.error(e);
    }
  },

  updateInventoryKPIs(parts) {
    const isEn = this.currentLang === 'en';
    const totalProducts = parts.length;
    let totalQty = 0;
    let totalCostValueMinor = 0;
    let lowStockCount = 0;

    parts.forEach(p => {
      const qty = Number(p.stock_qty) || 0;
      const costMinor = Number(p.cost_price_minor) || 0;
      totalQty += qty;
      totalCostValueMinor += qty * costMinor;
      if (qty <= 5) lowStockCount++;
    });

    const elVar = document.getElementById('parts-variety-count');
    if (elVar) elVar.innerHTML = `${totalProducts.toLocaleString()} <small>${isEn ? 'items' : 'منتج'}</small>`;

    const elQty = document.getElementById('parts-stock-total');
    if (elQty) elQty.innerHTML = `${totalQty.toLocaleString()} <small>${isEn ? 'pcs' : 'قطعة'}</small>`;

    const elVal = document.getElementById('parts-inv-value');
    if (elVal) {
      const fmtVal = (totalCostValueMinor / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
      elVal.innerHTML = `${fmtVal} <small>${isEn ? 'SAR' : 'ر.س'}</small>`;
    }

    const elLow = document.getElementById('parts-low-stock-count');
    if (elLow) {
      elLow.innerHTML = `${lowStockCount.toLocaleString()} <small>${isEn ? 'items' : 'منتج'}</small>`;
      elLow.style.color = lowStockCount > 0 ? '#ef4444' : '#10b981';
    }
  },

  renderSparePartsTables(parts) {
    const isEn = this.currentLang === 'en';
    const curr = isEn ? ' SAR' : ' ر.س';

    const renderRows = (p) => {
      const costSAR = ((p.cost_price_minor || 0) / 100).toFixed(2);
      const saleSAR = ((p.sale_price_minor || 0) / 100).toFixed(2);
      const marginSAR = ((p.margin_minor || 0) / 100).toFixed(2);
      const qty = Number(p.stock_qty) || 0;
      const safeName = (p.name || '').replace(/'/g, "\\'");

      let qtyBadgeClass = 'badge-green';
      let qtyNote = isEn ? 'pcs' : 'قطعة';
      if (qty === 0) {
        qtyBadgeClass = 'badge-rose';
        qtyNote = isEn ? 'Out of stock' : 'نفد المخزون';
      } else if (qty <= 5) {
        qtyBadgeClass = 'badge-amber';
        qtyNote = isEn ? 'pcs (Low)' : 'قطعة (منخفض)';
      }

      return `
        <tr>
          <td><code style="color: var(--primary); font-weight: 700;">${p.sku}</code></td>
          <td><b style="color: var(--text-main);">${p.name}</b></td>
          <td>${p.supplier_name || (isEn ? 'Direct Stock' : 'مخزون مباشر')}</td>
          <td>${costSAR}${curr}</td>
          <td style="font-weight: 700; color: var(--text-main);">${saleSAR}${curr}</td>
          <td style="color: var(--accent-green); font-weight: 800;">+${marginSAR}${curr}</td>
          <td><span class="badge badge-green">${p.margin_percent || 0}%</span></td>
          <td>
            <span class="badge ${qtyBadgeClass}" style="font-size: 0.9rem; padding: 0.3rem 0.65rem; font-weight: 800;">
              ${qty} ${qtyNote}
            </span>
          </td>
          <td>
            <div style="display: flex; gap: 0.35rem; align-items: center; flex-wrap: wrap;">
              <button class="btn-action-coral" onclick="app.editPart(${p.id})" title="${isEn ? 'Edit product, price & stock' : 'تعديل المنتج والسعر والكمية'}">
                ✏️ ${isEn ? 'Edit' : 'تعديل'}
              </button>
              <button class="btn-action-coral" onclick="app.openPurchaseForPart(${p.id})" title="${isEn ? 'Buy more stock from supplier' : 'شراء كمية من المورد'}">
                📦 ${isEn ? 'Buy' : 'شراء'}
              </button>
              ${qty > 0
                ? `<button class="btn-action-outline" onclick="app.usePartInQuickHub('${safeName}', ${(p.sale_price_minor || 0) / 100}, ${p.id})" title="${isEn ? 'Sell in new invoice (auto-deducts stock)' : 'بيع في فاتورة جديدة (يخصم تلقائياً من المخزون)'}">🧾 + ${isEn ? 'Sell' : 'بيع'}</button>`
                : `<button class="btn-action-outline" disabled style="opacity: 0.45; cursor: not-allowed;" title="${isEn ? 'Out of stock — add quantity first' : 'نفد المخزون — أضف كمية أولاً'}">🚫 ${isEn ? 'Out' : 'نفد'}</button>`
              }
              <button class="btn-action-outline" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.35);" onclick="app.deletePart(${p.id}, '${safeName}')" title="${isEn ? 'Delete product' : 'مسح المنتج من المخزون'}">
                🗑️ ${isEn ? 'Delete' : 'مسح'}
              </button>
            </div>
          </td>
        </tr>
      `;
    };

    const emptyMsg1 = isEn
      ? 'No products in inventory yet — Click "+ Add Product" above to add your first item'
      : 'لا توجد منتجات بالمخزون بعد — اضغط على زر "＋ إضافة منتج" بالأعلى لإضافة أول منتج';

    const emptyMsg2 = isEn
      ? 'No spare parts registered yet — Click "＋ Register Spare Parts" above to configure cost and sale prices'
      : 'لا توجد قطع غيار مسجلة بعد — اضغط على زر ＋ تسجيل قطع الغيار بالأعلى لتحديد أسعار الشراء والبيع';

    const tbody = document.getElementById('spare-parts-table-body');
    if (tbody) {
      if (!parts || parts.length === 0) {
        tbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 2rem; font-weight: 600;">${emptyMsg1}</td></tr>`;
      } else {
        tbody.innerHTML = parts.map(renderRows).join('');
      }
    }

    // Also keep Suppliers view parts table synchronized
    const pTbody = document.getElementById('purchases-spare-parts-tbody');
    if (pTbody) {
      const fullList = this.cachedSpareParts || [];
      if (fullList.length === 0) {
        pTbody.innerHTML = `<tr><td colspan="9" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">${emptyMsg2}</td></tr>`;
      } else {
        pTbody.innerHTML = fullList.map(renderRows).join('');
      }
    }
  },

  filterSparePartsTable() {
    const q = (document.getElementById('inventory-search-input')?.value || '').trim().toLowerCase();
    const list = this.cachedSpareParts || [];
    if (!q) {
      this.renderSparePartsTables(list);
      return;
    }
    const filtered = list.filter(p =>
      (p.name && p.name.toLowerCase().includes(q)) ||
      (p.sku && p.sku.toLowerCase().includes(q)) ||
      (p.supplier_name && p.supplier_name.toLowerCase().includes(q))
    );
    this.renderSparePartsTables(filtered);
  },

  async deletePart(id, name) {
    const isEn = this.currentLang === 'en';
    const msg = isEn
      ? `Are you sure you want to delete "${name}" from inventory?`
      : `هل أنت متأكد من مسح المنتج "${name}" من المخزون؟`;
    if (!confirm(msg)) return;

    try {
      const res = await fetch(`/api/spare-parts/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل مسح المنتج');
      this.toast(isEn ? `Product "${name}" deleted ✓` : `تم مسح المنتج "${name}" من المخزون ✓`, 'success');
      await this.loadSpareParts();
      await this.loadSummary();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  async editPart(id) {
    const p = (this.cachedSpareParts || []).find(item => Number(item.id) === Number(id));
    if (!p) return;

    document.getElementById('edit-part-id').value = p.id;
    document.getElementById('edit-part-sku').value = p.sku;
    document.getElementById('edit-part-name').value = p.name;
    document.getElementById('edit-part-stock-qty').value = p.stock_qty || 0;
    document.getElementById('edit-part-cost-price').value = ((p.cost_price_minor || 0) / 100).toFixed(2);
    document.getElementById('edit-part-sale-price').value = ((p.sale_price_minor || 0) / 100).toFixed(2);

    // Populate suppliers dropdown
    const sel = document.getElementById('edit-part-supplier-id');
    if (sel) {
      sel.innerHTML = '<option value="">-- مورد عام --</option>';
      if (this.allSuppliers && this.allSuppliers.length > 0) {
        sel.innerHTML += this.allSuppliers.map(s => `
          <option value="${s.id}" ${s.id === p.supplier_id ? 'selected' : ''}>${s.name}</option>
        `).join('');
      } else {
        fetch('/api/suppliers').then(r => r.json()).then(sups => {
          this.allSuppliers = sups;
          sel.innerHTML = '<option value="">-- مورد عام --</option>' + sups.map(s => `
            <option value="${s.id}" ${s.id === p.supplier_id ? 'selected' : ''}>${s.name}</option>
          `).join('');
        });
      }
    }

    this.calcEditPartMarginModal();
    document.getElementById('edit-part-modal').showModal();
  },

  calcEditPartMarginModal() {
    const cost = parseFloat(document.getElementById('edit-part-cost-price')?.value) || 0;
    const sale = parseFloat(document.getElementById('edit-part-sale-price')?.value) || 0;
    const margin = Math.max(0, sale - cost);
    const percent = cost > 0 ? ((margin / cost) * 100).toFixed(1) : '0.0';

    const amtEl = document.getElementById('edit-modal-margin-amount');
    const pctEl = document.getElementById('edit-modal-margin-percent');
    if (amtEl) amtEl.textContent = `${margin.toFixed(2)} ر.س`;
    if (pctEl) pctEl.textContent = `${percent}%`;
  },

  async savePartUpdate() {
    const id = document.getElementById('edit-part-id').value;
    const name = document.getElementById('edit-part-name').value.trim();
    const supplier_id = document.getElementById('edit-part-supplier-id').value;
    const stock_qty = document.getElementById('edit-part-stock-qty').value;
    const cost_price = document.getElementById('edit-part-cost-price').value;
    const sale_price = document.getElementById('edit-part-sale-price').value;

    try {
      const res = await fetch(`/api/spare-parts/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, supplier_id, stock_qty, cost_price, sale_price })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تحديث القطعة');

      this.toast('تم تحديث سعر وبيانات قطعة الغيار بنجاح! ⚙️', 'success');
      document.getElementById('edit-part-modal').close();
      await this.loadSpareParts();
      await this.loadPurchases();
    } catch (err) {
      alert(err.message);
    }
  },

  usePartInQuickHub(name, price, id) {
    const isEn = this.currentLang === 'en';
    const part = (this.cachedSpareParts || []).find(p => Number(p.id) === Number(id));
    if (part && (Number(part.stock_qty) || 0) <= 0) {
      this.toast(isEn ? `"${name}" is out of stock (0). Add quantity first.` : `عذراً، "${name}" نفد من المخزون (الرصيد: 0). أضف كمية أولاً.`, 'error');
      return;
    }
    this.navigate('workshop-quick');
    this.addLineItem('قطعة غيار', name, 1, price, id);
    this.toast(isEn ? `Added [${name}] to invoice (auto-deducts stock)` : `تمت إضافة المنتج [${name}] للفاتورة (سيُخصم تلقائياً من المخزون)`);
  },

  openAddPartModal() {
    document.getElementById('add-part-form').reset();
    document.getElementById('part-sku').value = `PRT-${Date.now().toString().slice(-4)}`;
    this.calcPartMarginModal();
    // populate suppliers select
    const sel = document.getElementById('part-supplier-id');
    sel.innerHTML = '<option value="">-- اختر المورد --</option>';
    fetch('/api/suppliers').then(r => r.json()).then(sups => {
      sups.forEach(s => {
        sel.innerHTML += `<option value="${s.id}">${s.name}</option>`;
      });
    });
    document.getElementById('add-part-modal').showModal();
  },

  calcPartMarginModal() {
    const cost = parseFloat(document.getElementById('part-cost-price').value) || 0;
    const sale = parseFloat(document.getElementById('part-sale-price').value) || 0;
    const margin = Math.max(0, sale - cost);
    const percent = cost > 0 ? ((margin / cost) * 100).toFixed(1) : '0.0';

    $id('modal-margin-amount').textContent = `${margin.toFixed(2)} ر.س`;
    $id('modal-margin-percent').textContent = `${percent}%`;
  },

  async saveSparePart() {
    const name = document.getElementById('part-name').value.trim();
    const sku = document.getElementById('part-sku').value.trim();
    const supplier_id = document.getElementById('part-supplier-id').value;
    const stock_qty = document.getElementById('part-stock-qty').value;
    const cost_price = document.getElementById('part-cost-price').value;
    const sale_price = document.getElementById('part-sale-price').value;

    try {
      const res = await fetch('/api/spare-parts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, sku, supplier_id, stock_qty, cost_price, sale_price })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast('تمت إضافة قطعة الغيار بنجاح!');
      document.getElementById('add-part-modal').close();
      await this.loadSpareParts();
      await this.loadSummary();
    } catch (e) {
      alert(e.message);
    }
  },

  // 7. Purchases & Suppliers (Matches Screenshot 9)
  allPurchases: [],
  async loadPurchases() {
    try {
      const isEn = this.currentLang === 'en';
      const curr = isEn ? ' SAR' : ' ر.س';

      const res = await fetch('/api/purchases');
      this.allPurchases = await res.json();
      this.renderPurchasesTable(this.allPurchases);
      await this.loadSpareParts();

      // Fetch Supplier Debt Stats
      try {
        const statsRes = await fetch('/api/suppliers/stats');
        const st = await statsRes.json();
        const setM = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.innerHTML = `${((val || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} <small>${isEn ? 'SAR' : 'ر.س'}</small>`;
        };
        setM('po-stat-total-debt', st.totalDebtMinor || 0);
        setM('po-stat-total-paid', st.totalPaidMinor || 0);
        setM('po-stat-remaining', st.remainingMinor || 0);
        const cntEl = document.getElementById('po-stat-suppliers-count');
        if (cntEl) cntEl.innerHTML = `${st.totalSuppliers || 0} <small>${isEn ? 'Suppliers' : 'موردين'}</small>`;
      } catch (err) {
        const setM = (id) => {
          const el = document.getElementById(id);
          if (el) el.innerHTML = `0.00 <small>${isEn ? 'SAR' : 'ر.س'}</small>`;
        };
        setM('po-stat-total-debt');
        setM('po-stat-total-paid');
        setM('po-stat-remaining');
        const cntEl = document.getElementById('po-stat-suppliers-count');
        if (cntEl) cntEl.innerHTML = `0 <small>${isEn ? 'Suppliers' : 'موردين'}</small>`;
      }

      // Suppliers table with individual debt & actions
      const sRes = await fetch('/api/suppliers');
      const sups = await sRes.json();
      const sBody = document.getElementById('suppliers-table-body');
      if (sBody) {
        if (!sups || sups.length === 0) {
          sBody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">${isEn ? 'No registered suppliers found' : 'لا يوجد موردين مسجلين بعد'}</td></tr>`;
        } else {
          sBody.innerHTML = sups.map(s => `
            <tr>
              <td><b style="color: var(--text-main); font-size: 0.95rem;">${s.name}</b></td>
              <td dir="ltr" style="font-weight: 600; color: var(--text-muted);">${s.phone || '-'}</td>
              <td><code>${s.registration_no || '-'}</code></td>
              <td>${s.address || (isEn ? 'Riyadh' : 'الرياض')}</td>
              <td style="color: #fb923c; font-weight: 800; font-size: 0.95rem;">${this.formatSAR(s.balance_owed_minor)}</td>
              <td>
                <div style="display: flex; gap: 0.35rem; align-items: center; flex-wrap: wrap;">
                  <button class="btn-action-coral" onclick="app.openSupplierPaymentModal('${s.id}', '${s.name}', ${s.balance_owed_minor})" title="${isEn ? 'Record supplier payment' : 'تسجيل دفعة للمورد'}">💵 ${isEn ? 'Payment' : 'دفعة'}</button>
                  <button class="btn-action-coral" onclick="app.openAddPurchaseModalForSupplier('${s.id}')" title="${isEn ? 'New purchase invoice' : 'فاتورة شراء جديدة'}">+ ${isEn ? 'Buy' : 'شراء'}</button>
                  <button class="btn-action-outline" onclick="app.openSupplierStatementModal('${s.id}')" title="${isEn ? 'View statement of account' : 'كشف الحساب'}">👁️ ${isEn ? 'Statement' : 'كشف'}</button>
                  <button class="btn-action-outline" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.35);" onclick="app.deleteSupplier('${s.id}', '${(s.name || '').replace(/'/g, "\\'")}')" title="${isEn ? 'Delete supplier' : 'مسح اسم المورد'}">🗑️ ${isEn ? 'Delete' : 'مسح'}</button>
                </div>
              </td>
            </tr>
          `).join('');
        }
      }
    } catch (e) {
      console.error(e);
    }
  },

  renderPurchasesTable(list) {
    const isEn = this.currentLang === 'en';
    const tbody = document.getElementById('purchases-table-body');
    if (!tbody) return;
    if (!list || list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">${isEn ? 'No purchase invoices recorded yet' : 'لا توجد فواتير شراء مسجلة حالياً'}</td></tr>`;
      return;
    }
    tbody.innerHTML = list.map(p => {
      let badgeClass = 'badge-amber';
      let statusLabel = isEn ? 'Pending' : 'قيد الانتظار';
      if (p.payment_status === 'مدفوعة' || p.payment_status === 'Paid') {
        badgeClass = 'badge-green';
        statusLabel = isEn ? 'Paid' : 'مدفوعة';
      }

      return `
        <tr>
          <td><b style="color: #fff;">${p.supplier_name || (isEn ? 'United Auto Parts' : 'مؤسسة قطع الغيار المتحدة')}</b></td>
          <td><span>${isEn ? 'Pro Car Care Workshop Center' : 'مركز برو كار كير لصيانة السيارات'}</span></td>
          <td><b style="color: #fff;">${p.parts_count || 1}</b></td>
          <td style="font-weight: 700; color: #fff;">${this.formatSAR(p.total_amount_minor)}</td>
          <td><span class="badge ${badgeClass}">${statusLabel}</span></td>
          <td>
            <div style="display: flex; gap: 0.35rem; align-items: center;">
              <button class="btn-action-outline" onclick="app.editPurchase('${p.id}')">👁️ ${isEn ? 'View' : 'عرض'}</button>
              <button class="btn-action-outline" onclick="app.editPurchase('${p.id}')">✏️ ${isEn ? 'Edit' : 'تعديل'}</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async editPurchase(id) {
    const p = (this.allPurchases || []).find(item => String(item.id) === String(id) || item.reference === String(id));
    if (!p) return;
    document.getElementById('edit-po-id').value = p.id;
    document.getElementById('edit-po-ref').value = p.reference;

    if (!this.allSuppliers || this.allSuppliers.length === 0) {
      try {
        const sRes = await fetch('/api/suppliers');
        this.allSuppliers = await sRes.json();
      } catch (e) {}
    }
    const supSelect = document.getElementById('edit-po-supplier');
    if (supSelect && this.allSuppliers) {
      supSelect.innerHTML = this.allSuppliers.map(s => 
        `<option value="${s.id}" ${s.id === p.supplier_id ? 'selected' : ''}>${s.name}</option>`
      ).join('');
    }
    document.getElementById('edit-po-parts-count').value = p.parts_count || 1;
    document.getElementById('edit-po-total').value = ((p.total_amount_minor || 0) / 100).toFixed(2);
    document.getElementById('edit-po-status').value = p.payment_status || 'مدفوعة';
    document.getElementById('edit-po-notes').value = p.notes || '';
    document.getElementById('edit-purchase-modal').showModal();
  },

  async savePurchaseUpdate() {
    const id = document.getElementById('edit-po-id').value;
    const supplier_id = document.getElementById('edit-po-supplier').value;
    const parts_count = document.getElementById('edit-po-parts-count').value;
    const total_amount = document.getElementById('edit-po-total').value;
    const payment_status = document.getElementById('edit-po-status').value;
    const notes = document.getElementById('edit-po-notes').value.trim();

    try {
      const res = await fetch(`/api/purchases/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ supplier_id, parts_count, total_amount, payment_status, notes })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تحديث أمر الشراء');
      this.toast('تم تحديث أمر الشراء بنجاح! 📦');
      document.getElementById('edit-purchase-modal').close();
      await this.loadPurchases();
    } catch (err) {
      alert(err.message);
    }
  },

  filterPurchasesTable() {
    const q = (document.getElementById('purchases-search-input')?.value || '').trim().toLowerCase();
    if (!q) return this.renderPurchasesTable(this.allPurchases);
    const filtered = this.allPurchases.filter(p => 
      (p.supplier_name && p.supplier_name.toLowerCase().includes(q)) ||
      (p.reference && p.reference.toLowerCase().includes(q))
    );
    this.renderPurchasesTable(filtered);
  },

  openAddSupplierModal() {
    document.getElementById('add-supplier-form').reset();
    document.getElementById('add-supplier-modal').showModal();
  },

  async saveSupplier() {
    const name = document.getElementById('sup-name').value.trim();
    const phone = document.getElementById('sup-phone').value.trim();
    const registration_no = document.getElementById('sup-reg-no').value.trim();
    const address = document.getElementById('sup-address').value.trim();

    if (!name) {
      this.toast('يرجى إدخال اسم المورد', 'error');
      return;
    }

    try {
      const res = await fetch('/api/suppliers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, registration_no, address })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل حفظ المورد');

      this.toast('تمت إضافة المورد إلى الدليل بنجاح! 🏢', 'success');
      document.getElementById('add-supplier-modal').close();
      await this.loadPurchases();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  addPOPartRow(name = '', qty = 1, cost = '', sale = '') {
    const tbody = document.getElementById('po-parts-tbody');
    if (!tbody) return;
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><input type="text" class="input-field po-p-name" placeholder="اسم القطعة" value="${name}" required style="font-size: 0.82rem; padding: 0.35rem 0.5rem;"></td>
      <td><input type="number" class="input-field po-p-qty" min="1" value="${qty}" required style="font-size: 0.82rem; padding: 0.35rem 0.5rem; text-align: center;" oninput="app.calcPOTotalsFromParts()"></td>
      <td><input type="number" step="0.01" class="input-field po-p-cost" placeholder="0.00" value="${cost}" required style="font-size: 0.82rem; padding: 0.35rem 0.5rem;" oninput="app.calcPOTotalsFromParts()"></td>
      <td><input type="number" step="0.01" class="input-field po-p-sale" placeholder="0.00" value="${sale}" style="font-size: 0.82rem; padding: 0.35rem 0.5rem;"></td>
      <td><button type="button" class="remove-line-btn" onclick="this.closest('tr').remove(); app.calcPOTotalsFromParts();" style="width: 24px; height: 24px; font-size: 0.7rem;">✕</button></td>
    `;
    tbody.appendChild(tr);
    this.calcPOTotalsFromParts();
  },

  calcPOTotalsFromParts() {
    let total = 0;
    let count = 0;
    document.querySelectorAll('#po-parts-tbody tr').forEach(r => {
      const qty = parseInt(r.querySelector('.po-p-qty')?.value, 10) || 1;
      const cost = parseFloat(r.querySelector('.po-p-cost')?.value) || 0;
      total += qty * cost;
      count += 1;
    });
    if (total > 0) {
      document.getElementById('po-total').value = total.toFixed(2);
      document.getElementById('po-count').value = count;
      this.onPOTotalChange();
    }
  },

  openAddPurchaseModalForSupplier(supplierId) {
    this.openAddPurchaseModal();
    setTimeout(() => {
      const sel = document.getElementById('po-supplier-select');
      if (sel) sel.value = supplierId;
    }, 150);
  },

  async openPurchaseForPart(partId) {
    try {
      const [partsRes, suppRes] = await Promise.all([
        fetch('/api/spare-parts').then(r => r.json()),
        fetch('/api/suppliers').then(r => r.json())
      ]);
      const part = partsRes.find(p => p.id === partId);
      if (!part) { this.toast('لم يتم العثور على المنتج', 'error'); return; }

      document.getElementById('add-purchase-form').reset();
      document.getElementById('po-reference').value = `PO-${Date.now().toString().slice(-4)}`;

      const sel = document.getElementById('po-supplier-select');
      sel.innerHTML = '<option value="" disabled>-- اختر المورد --</option>';
      suppRes.forEach(s => {
        sel.innerHTML += `<option value="${s.id}"${s.id == part.supplier_id ? ' selected' : ''}>${s.name}</option>`;
      });

      const tbody = document.getElementById('po-parts-tbody');
      if (tbody) {
        tbody.innerHTML = '';
        const cost = (part.cost_price_minor || 0) / 100;
        const sale = (part.sale_price_minor || 0) / 100;
        this.addPOPartRow(part.name, 1, cost, sale);
      }

      document.getElementById('po-payment-status').value = 'مؤجلة';
      this.onPOStatusChange();
      this.calcPOTotalsFromParts();
      document.getElementById('add-purchase-modal').showModal();
    } catch (e) {
      this.toast('خطأ في تحميل البيانات', 'error');
    }
  },

  openAddPurchaseModal() {
    document.getElementById('add-purchase-form').reset();
    document.getElementById('po-reference').value = `PO-${Date.now().toString().slice(-4)}`;
    const tbody = document.getElementById('po-parts-tbody');
    if (tbody) {
      tbody.innerHTML = '';
      this.addPOPartRow('فلتر زيت مكينة أصلي', 10, 35, 60);
      this.addPOPartRow('زيت مكينة 5W-30 تخليقي', 24, 28, 45);
    }
    const sel = document.getElementById('po-supplier-select');
    sel.innerHTML = '<option value="" disabled selected>-- اختر المورد --</option>';
    fetch('/api/suppliers').then(r => r.json()).then(sups => {
      sups.forEach(s => {
        sel.innerHTML += `<option value="${s.id}">${s.name}</option>`;
      });
    });
    this.onPOStatusChange();
    document.getElementById('add-purchase-modal').showModal();
  },

  onPOStatusChange() {
    const status = document.getElementById('po-payment-status').value;
    const group = document.getElementById('po-paid-amount-group');
    if (status === 'مدفوعة جزئياً') {
      group.style.display = 'flex';
    } else {
      group.style.display = 'none';
    }
  },

  onPOTotalChange() {
    const total = parseFloat(document.getElementById('po-total').value) || 0;
    const status = document.getElementById('po-payment-status').value;
    if (status === 'مدفوعة جزئياً') {
      document.getElementById('po-paid-amount').value = (total / 2).toFixed(2);
    }
  },

  async savePurchaseInvoice() {
    const supplier_id = document.getElementById('po-supplier-select').value;
    const reference = document.getElementById('po-reference').value.trim();
    const total_amount = document.getElementById('po-total').value;
    const parts_count = document.getElementById('po-count').value;
    const payment_status = document.getElementById('po-payment-status').value;
    const paid_amount = document.getElementById('po-paid-amount').value;
    const notes = document.getElementById('po-notes').value.trim();

    if (!supplier_id) {
      this.toast('يرجى اختيار المورد أولاً', 'error');
      return;
    }

    // Read parts rows
    const parts = [];
    document.querySelectorAll('#po-parts-tbody tr').forEach(r => {
      const name = r.querySelector('.po-p-name')?.value.trim();
      const qty = parseInt(r.querySelector('.po-p-qty')?.value, 10) || 1;
      const cost_price = parseFloat(r.querySelector('.po-p-cost')?.value) || 0;
      const sale_price = parseFloat(r.querySelector('.po-p-sale')?.value) || Math.round(cost_price * 1.35);
      if (name && cost_price > 0) {
        parts.push({ name, qty, cost_price, sale_price });
      }
    });

    try {
      const res = await fetch('/api/purchases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          supplier_id, reference, total_amount, parts_count: parts.length || parts_count,
          payment_status, paid_amount, notes, parts
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast('تم تسجيل فاتورة الشراء وتحديث كميات المخزون ومديونية المورد بنجاح! 📦', 'success');
      document.getElementById('add-purchase-modal').close();
      await this.loadPurchases();
      await this.loadSpareParts();
      await this.loadDashboardOverview();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  openSupplierPaymentModal(id, name, balanceMinor) {
    const idInput = document.getElementById('spay-supplier-id');
    const nameLabel = document.getElementById('spay-supplier-name');
    const debtLabel = document.getElementById('spay-current-debt');
    const form = document.getElementById('supplier-payment-form');
    if (form) form.reset();
    if (idInput) idInput.value = id;
    if (nameLabel) nameLabel.textContent = name;
    if (debtLabel) debtLabel.textContent = this.formatSAR(balanceMinor);
    const dateInput = document.getElementById('spay-date');
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];
    const amountInput = document.getElementById('spay-amount');
    if (amountInput) amountInput.value = (balanceMinor / 100).toFixed(2);
    document.getElementById('modal-supplier-payment').showModal();
  },

  async saveSupplierPayment() {
    const id = document.getElementById('spay-supplier-id').value;
    const amount = parseFloat(document.getElementById('spay-amount').value) || 0;
    const payment_method = document.getElementById('spay-method').value;
    const payment_date = document.getElementById('spay-date').value;
    const reference = document.getElementById('spay-ref').value.trim();
    const notes = document.getElementById('spay-notes').value.trim();

    if (amount <= 0) {
      this.toast('يرجى إدخال مبلغ صحيح للدفعة', 'error');
      return;
    }

    try {
      const res = await fetch(`/api/suppliers/${id}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, payment_method, payment_date, reference, notes })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast('تم تسجيل دفعة المورد وتخفيض المديونية بنجاح! 💵', 'success');
      document.getElementById('modal-supplier-payment').close();
      await this.loadPurchases();
      await this.loadDashboardOverview();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  async openSupplierStatementModal(id) {
    try {
      const res = await fetch(`/api/suppliers/${id}/statement`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const s = data.supplier;
      $id('sstat-name').textContent = s.name;
      $id('sstat-phone').textContent = s.phone || '-';
      $id('sstat-address').textContent = s.address || 'الرياض';
      $id('sstat-reg-no').textContent = s.registration_no || `SUP-${s.id}`;
      $id('sstat-balance').textContent = this.formatSAR(s.balance_owed_minor);

      const pBody = document.getElementById('sstat-purchases-tbody');
      if (pBody) {
        if (!data.purchases || data.purchases.length === 0) {
          pBody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">لا توجد فواتير شراء لهذا المورد</td></tr>';
        } else {
          pBody.innerHTML = data.purchases.map(p => `
            <tr>
              <td><code>${p.reference}</code></td>
              <td>${p.invoice_date}</td>
              <td style="font-weight: 700; color: #fff;">${this.formatSAR(p.total_amount_minor)}</td>
              <td style="color: #4ade80;">${this.formatSAR(p.paid_amount_minor)}</td>
              <td style="color: #f87171;">${this.formatSAR(p.remaining_amount_minor)}</td>
              <td><span class="badge ${p.payment_status === 'مدفوعة' ? 'badge-green' : 'badge-amber'}">${p.payment_status}</span></td>
            </tr>
          `).join('');
        }
      }

      const payBody = document.getElementById('sstat-payments-tbody');
      if (payBody) {
        if (!data.payments || data.payments.length === 0) {
          payBody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">لا توجد دفعات مسجلة بعد</td></tr>';
        } else {
          payBody.innerHTML = data.payments.map(py => `
            <tr>
              <td><code>${py.reference || '-'}</code></td>
              <td>${py.payment_date}</td>
              <td><span class="badge badge-blue">${py.payment_method}</span></td>
              <td style="font-weight: 700; color: #4ade80;">${this.formatSAR(py.amount_minor)}</td>
              <td>${py.notes || '-'}</td>
            </tr>
          `).join('');
        }
      }

      document.getElementById('modal-supplier-statement').showModal();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  async deleteSupplier(id, name) {
    const isEn = this.currentLang === 'en';
    const confirmMsg = isEn 
      ? `Are you sure you want to permanently delete supplier "${name}"?` 
      : `هل أنت متأكد من مسح اسم المورد "${name}"؟`;
    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/suppliers/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete supplier');
      this.toast(isEn ? `Supplier "${name}" deleted successfully ✓` : `تم مسح المورد "${name}" بنجاح ✓`);
      await this.loadPurchases();
      if (typeof this.loadDashboardOverview === 'function') {
        this.loadDashboardOverview();
      }
    } catch (e) {
      console.error(e);
      this.toast(e.message || (isEn ? 'Error deleting supplier' : 'خطأ أثناء مسح المورد'), 'error');
    }
  },

  // 8. Expenses & Debts
  async loadExpensesAndDebts() {
    try {
      const isEn = this.currentLang === 'en';
      const res = await fetch('/api/expenses');
      const expenses = await res.json();
      const tbody = document.getElementById('expenses-table-body');
      if (!tbody) return;

      if (!expenses || expenses.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted); padding: 1.5rem;">${isEn ? 'No operating expenses recorded yet' : 'لا توجد مصروفات تشغيلية مسجلة حالياً'}</td></tr>`;
        return;
      }

      tbody.innerHTML = expenses.map(ex => `
        <tr>
          <td><b>${ex.expense_name}</b></td>
          <td><span class="badge badge-gray">${ex.category}</span></td>
          <td style="font-weight: 700; color: #fff;">${this.formatSAR(ex.amount_minor)}</td>
          <td>${ex.expense_date}</td>
          <td>${ex.notes || '-'}</td>
        </tr>
      `).join('');
    } catch (e) {
      console.error(e);
    }
  },

  async openAddExpenseModal() {
    const isEn = this.currentLang === 'en';
    const form = document.getElementById('add-expense-form');
    if (form) form.reset();
    const dateInput = document.getElementById('ex-date');
    if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

    // Populate categories dynamically
    const catSelect = document.getElementById('ex-category');
    if (catSelect) {
      catSelect.innerHTML = `<option value="" disabled selected>${isEn ? '-- Loading categories --' : '-- جاري تحميل البنود --'}</option>`;
      try {
        const res = await fetch('/api/expense-categories');
        const cats = await res.json();
        catSelect.innerHTML = cats.map(c => `<option value="${c.name}">${c.name}</option>`).join('');
      } catch (err) {
        catSelect.innerHTML = isEn 
          ? '<option value="Workshop Rent">Workshop Rent</option><option value="Technician Salaries & Wages">Technician Salaries & Wages</option><option value="General & Miscellaneous">General & Miscellaneous</option>'
          : '<option value="إيجار مقر الورشة">إيجار مقر الورشة</option><option value="رواتب وأجور الفنيين">رواتب وأجور الفنيين</option><option value="أخرى ونثريات">أخرى ونثريات</option>';
      }
    }

    document.getElementById('add-expense-modal').showModal();
  },

  openAddExpenseCategoryModal() {
    const form = document.getElementById('add-expense-category-form');
    if (form) form.reset();
    document.getElementById('modal-add-expense-category').showModal();
  },

  async saveExpenseCategory() {
    const isEn = this.currentLang === 'en';
    const nameInput = document.getElementById('new-ex-cat-name');
    const name = nameInput ? nameInput.value.trim() : '';
    if (!name) {
      this.toast(isEn ? 'Please enter a category name' : 'يرجى كتابة اسم البند الجديد', 'error');
      return;
    }

    try {
      const res = await fetch('/api/expense-categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast(isEn ? `Expense category [${name}] added successfully! 📂` : `تمت إضافة بند المصروف [${name}] بنجاح! 📂`, 'success');
      document.getElementById('modal-add-expense-category').close();

      const catSelect = document.getElementById('ex-category');
      if (catSelect) {
        const opt = document.createElement('option');
        opt.value = name;
        opt.textContent = name;
        opt.selected = true;
        catSelect.appendChild(opt);
      }
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  async openExpensesReportModal() {
    try {
      const isEn = this.currentLang === 'en';
      const res = await fetch('/api/expenses/report');
      const rows = await res.json();

      let grandTotalMinor = 0;
      rows.forEach(r => grandTotalMinor += (r.total_minor || 0));

      const grandTotalEl = document.getElementById('ex-rep-grand-total');
      if (grandTotalEl) grandTotalEl.textContent = this.formatSAR(grandTotalMinor);

      const tbody = document.getElementById('ex-rep-tbody');
      if (tbody) {
        if (!rows || rows.length === 0) {
          tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; color: var(--text-muted);">${isEn ? 'No expenses recorded to generate report' : 'لا توجد مصروفات مسجلة لإصدار التقرير'}</td></tr>`;
        } else {
          tbody.innerHTML = rows.map(r => {
            const pct = grandTotalMinor > 0 ? ((r.total_minor / grandTotalMinor) * 100).toFixed(1) : '0.0';
            return `
              <tr>
                <td><b>${r.category}</b></td>
                <td style="text-align: center;"><span class="badge badge-gray">${r.count} ${isEn ? 'vouchers' : 'سندات'}</span></td>
                <td style="font-weight: 700; color: #fff;">${this.formatSAR(r.total_minor)}</td>
                <td><b style="color: var(--primary);">%${pct}</b></td>
              </tr>
            `;
          }).join('');
        }
      }

      document.getElementById('modal-expenses-report').showModal();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  async saveExpense() {
    const expense_name = document.getElementById('ex-name').value.trim();
    const category = document.getElementById('ex-category').value;
    const amount = document.getElementById('ex-amount').value;
    const expense_date = document.getElementById('ex-date').value;

    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expense_name, category, amount, expense_date })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast('تم تسجيل المصروف بنجاح وتحديث الحسابات والأرباح!');
      document.getElementById('add-expense-modal').close();
      await this.loadExpensesAndDebts();
      await this.loadDashboardOverview();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  // 9. Estimates, Towing, Customers
  async loadEstimates() {
    try {
      const res = await fetch('/api/estimates');
      const estimates = await res.json();
      const tbody = document.getElementById('estimates-table-body');

      tbody.innerHTML = estimates.map(e => `
        <tr>
          <td><b>${e.estimate_no}</b></td>
          <td><b>${e.customer_name}</b></td>
          <td>${e.make} ${e.model} (${e.plate})</td>
          <td>${e.valid_until || '2026-12-15'}</td>
          <td style="font-weight: 800; color: var(--primary);">${this.formatSAR(e.total_minor)}</td>
          <td><span class="badge badge-green">${e.status}</span></td>
          <td>
            <button class="icon-btn" onclick="app.toast('تم تحويل التقدير إلى أمر عمل مباشر!')" style="width: auto; padding: 0.35rem 0.65rem; font-size: 0.78rem;">
              تحويل لأمر عمل
            </button>
          </td>
        </tr>
      `).join('');
    } catch (e) {
      console.error(e);
    }
  },

  // 8. Towing (Matches Screenshot 1)
  allTowing: [],
  async loadTowing() {
    try {
      const res = await fetch('/api/towing');
      this.allTowing = await res.json();
      this.renderTowingTable(this.allTowing);
    } catch (e) {
      console.error(e);
    }
  },

  renderTowingTable(list) {
    const tbody = document.getElementById('towing-table-body');
    if (!tbody) return;
    tbody.innerHTML = list.map(t => {
      let badgeClass = 'badge-green';
      if (t.status === 'تم القبول') badgeClass = 'badge-blue';
      else if (t.status === 'قيد الانتظار') badgeClass = 'badge-amber';

      return `
        <tr>
          <td><b style="color: #fff; font-size: 0.95rem;">${t.customer_name}</b></td>
          <td><b>${t.vehicle_desc}</b></td>
          <td>
            <button class="loc-pin-btn" onclick="app.openTowingMapLocation('${t.pickup_location}')">📍 عرض الموقع</button>
          </td>
          <td style="font-family: inherit;">${t.driver_name}</td>
          <td style="color: var(--text-muted);">${t.created_at ? t.created_at.slice(0, 16).replace(' ', ' | ') + ' م' : '14-07-2026 | 04:38 م'}</td>
          <td><span class="badge ${badgeClass}">${t.status}</span></td>
          <td>
            <div style="display: flex; gap: 0.35rem; align-items: center;">
              <button class="btn-action-outline" onclick="app.viewTowingDetails('${t.id}')">👁️ عرض</button>
              ${t.status !== 'تم التسليم' ? `<button class="btn-action-danger" onclick="app.cancelTowing(${t.id})">🚫 إلغاء</button>` : ''}
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  viewTowingDetails(id) {
    const t = (this.allTowing || []).find(item => String(item.id) === String(id));
    if (!t) return;
    document.getElementById('v-tow-id').value = t.id;
    document.getElementById('v-tow-cust').value = t.customer_name || 'عميل';
    document.getElementById('v-tow-phone').value = t.customer_phone || '-';
    document.getElementById('v-tow-vehicle').value = t.vehicle_desc || '-';
    document.getElementById('v-tow-driver').value = t.driver_name || 'حمدي إبراهيم';
    document.getElementById('v-tow-location').value = t.pickup_location || 'طريق الملك سلمان، الرياض';
    document.getElementById('v-tow-status').value = t.status || 'تم التسليم';
    const badge = document.getElementById('v-tow-badge');
    if (badge) {
      badge.textContent = t.status || 'تم التسليم';
      badge.className = `badge ${t.status === 'تم التسليم' ? 'badge-green' : t.status === 'تم القبول' ? 'badge-blue' : t.status === 'ملغي' ? 'badge-rose' : 'badge-amber'}`;
    }
    document.getElementById('view-towing-modal').showModal();
  },

  openTowingMapLocation(loc) {
    const q = encodeURIComponent(loc || 'الرياض، المملكة العربية السعودية');
    window.open(`https://www.google.com/maps/search/?api=1&query=${q}`, '_blank');
  },

  async saveTowingStatusUpdate() {
    const id = document.getElementById('v-tow-id').value;
    const status = document.getElementById('v-tow-status').value;
    const driver_name = document.getElementById('v-tow-driver').value.trim();
    const pickup_location = document.getElementById('v-tow-location').value.trim();

    try {
      const res = await fetch(`/api/towing/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, driver_name, pickup_location })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تحديث طلب السطحة');
      this.toast('تم تحديث بيانات وحالة طلب السطحة بنجاح! 🛻');
      document.getElementById('view-towing-modal').close();
      await this.loadTowing();
    } catch (err) {
      alert(err.message);
    }
  },

  filterTowingTable() {
    const q = (document.getElementById('towing-search-input')?.value || '').trim().toLowerCase();
    if (!q) return this.renderTowingTable(this.allTowing);
    const filtered = this.allTowing.filter(t => 
      (t.customer_name && t.customer_name.toLowerCase().includes(q)) ||
      (t.driver_name && t.driver_name.toLowerCase().includes(q)) ||
      (t.vehicle_desc && t.vehicle_desc.toLowerCase().includes(q))
    );
    this.renderTowingTable(filtered);
  },

  cancelTowing(id) {
    if (confirm('هل أنت متأكد من رغبتك في إلغاء طلب السطحة؟')) {
      this.toast(`تم إلغاء طلب السطحة #${id}`);
      this.allTowing = this.allTowing.map(t => t.id === id ? { ...t, status: 'ملغي' } : t);
      this.renderTowingTable(this.allTowing);
    }
  },

  // 9. Customers (Matches Screenshot 3)
  allCustomers: [],
  async loadCustomers() {
    try {
      const res = await fetch('/api/customers');
      this.allCustomers = await res.json();
      this.renderCustomersTable(this.allCustomers);
      this.populateInvoiceCustomerDropdown();
    } catch (e) {
      console.error(e);
    }
  },

  renderCustomersTable(list) {
    const tbody = document.getElementById('customers-table-body');
    if (!tbody) return;
    const isEn = this.currentLang === 'en';
    if (!list || list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align: center; padding: 2.5rem; color: var(--text-muted); font-weight: 600;">${isEn ? 'No customers registered yet. Click "+ New Customer" above to add your first customer.' : 'لا يوجد عملاء مسجلين حالياً. انقر على "＋ عميل جديد" للبدء.'}</td></tr>`;
      return;
    }
    tbody.innerHTML = list.map(c => {
      let phoneDisplay = c.phone || '';
      if (phoneDisplay.startsWith('+966')) phoneDisplay = '0' + phoneDisplay.slice(4);

      const safeName = (c.name || '').replace(/'/g, "\\'");
      const kindDisplay = c.kind === 'شركة' ? (isEn ? 'Company' : 'شركة') : (isEn ? 'Individual' : 'فرد');

      return `
        <tr>
          <td>
            <b style="color: var(--text-main); font-size: 0.95rem;">${c.name}</b>
            <span style="display: block; font-size: 0.75rem; color: var(--text-muted); font-family: monospace;">${c.code || ''}</span>
          </td>
          <td dir="ltr" style="font-weight: 600; color: var(--text-muted); font-size: 0.9rem;">${phoneDisplay}</td>
          <td><span class="badge badge-gray">${kindDisplay}</span></td>
          <td>
            <div style="display: flex; gap: 0.4rem; align-items: center; flex-wrap: wrap;">
              <button class="btn-action-coral" onclick="app.openAddVehicleForCustomer('${c.id}', '${safeName}')" title="${isEn ? 'Add vehicle for customer' : 'إضافة مركبة جديدة للعميل'}">🚗 + ${isEn ? 'Car' : 'سيارة'}</button>
              <button class="btn-action-coral" onclick="app.openAddInvoiceForCustomer('${c.id}', '${safeName}')" title="${isEn ? 'Create invoice for customer' : 'إصدار فاتورة جديدة للعميل'}">🧾 + ${isEn ? 'Invoice' : 'فاتورة'}</button>
              <button class="btn-action-outline" onclick="app.viewCustomerDetails('${c.id}')" title="${isEn ? 'View customer profile' : 'عرض ملف العميل وفواتيره'}">👁️ ${isEn ? 'View' : 'عرض'}</button>
              <button class="btn-action-outline" onclick="app.editCustomer('${c.id}')" title="${isEn ? 'Edit customer details' : 'تعديل بيانات العميل'}">✏️ ${isEn ? 'Edit' : 'تعديل'}</button>
              <button class="btn-action-outline" style="color: #ef4444; border-color: rgba(239, 68, 68, 0.35);" onclick="app.deleteCustomer('${c.id}', '${safeName}')" title="${isEn ? 'Delete customer' : 'مسح العميل بالكامل'}">🗑️ ${isEn ? 'Delete' : 'مسح'}</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  async deleteCustomer(id, name) {
    const isEn = this.currentLang === 'en';
    const confirmMsg = isEn 
      ? `Are you sure you want to permanently delete customer "${name}" and all associated records?`
      : `هل أنت متأكد تماماً من مسح العميل "${name}" وحذف كافة سياراته وسجلاته؟`;
    if (!confirm(confirmMsg)) return;

    try {
      const res = await fetch(`/api/customers/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to delete customer');
      this.toast(isEn ? `Customer "${name}" deleted successfully ✓` : `تم مسح العميل "${name}" بنجاح ✓`);
      await this.loadCustomers();
      if (typeof this.loadDashboardOverview === 'function') {
        this.loadDashboardOverview();
      }
    } catch (e) {
      console.error(e);
      this.toast(e.message || (isEn ? 'Error deleting customer' : 'خطأ أثناء مسح العميل'));
    }
  },

  filterCustomersTable() {
    const q = (document.getElementById('customers-search-input')?.value || '').trim().toLowerCase();
    if (!q) return this.renderCustomersTable(this.allCustomers);
    const filtered = this.allCustomers.filter(c => 
      (c.name && c.name.toLowerCase().includes(q)) ||
      (c.phone && c.phone.includes(q)) ||
      (c.code && c.code.toLowerCase().includes(q))
    );
    this.renderCustomersTable(filtered);
  },

  openAddVehicleForCustomer(id, name) {
    const idInput = document.getElementById('acv-customer-id');
    const nameLabel = document.getElementById('acv-customer-name');
    const form = document.getElementById('add-customer-vehicle-form');
    if (form) form.reset();
    if (idInput) idInput.value = id;
    if (nameLabel) nameLabel.textContent = name;
    const modal = document.getElementById('modal-add-customer-vehicle');
    if (modal) modal.showModal();
  },

  async saveCustomerVehicle() {
    const id = document.getElementById('acv-customer-id')?.value;
    const make = document.getElementById('acv-make')?.value.trim();
    const model = document.getElementById('acv-model')?.value.trim();
    const year = parseInt(document.getElementById('acv-year')?.value, 10) || 2024;
    const plate = document.getElementById('acv-plate')?.value.trim();
    const vin = document.getElementById('acv-vin')?.value.trim();
    const color = document.getElementById('acv-color')?.value.trim() || 'أبيض لؤلؤي';
    const odometer = parseInt(document.getElementById('acv-odometer')?.value, 10) || 0;

    if (!make || !model || !plate) {
      this.toast('يرجى إكمال الحقول المطلوبة (الماركة، الموديل، اللوحة)', 'error');
      return;
    }

    try {
      const res = await fetch(`/api/customers/${id}/vehicles`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ make, model, year, plate, vin, color, odometer })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast('تم إضافة المركبة للعميل بنجاح 🚗', 'success');
      document.getElementById('modal-add-customer-vehicle')?.close();
      await this.loadCustomers();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  async openAddInvoiceForCustomer(id, name) {
    this.navigate('workshop-quick');
    const custInput = document.getElementById('qh-customer-name');
    if (custInput) {
      custInput.value = name;
      await this.onCustomerNameType({ target: { value: name } });
    }
    this.toast(`تم تجهيز فاتورة جديدة للعميل: ${name} 🧾`);
  },

  openAddInspectionForCustomer(id, name) {
    this.navigate('workshop-quick');
    this.toast(`بدء فحص جديد للعميل: ${name}`);
  },

  async viewCustomerDetails(id) {
    try {
      const isEn = this.currentLang === 'en';
      const res = await fetch(`/api/customers/${id}/details`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const c = data.customer;
      $id('v-cust-code').textContent = c.code || `CUST-${c.id}`;
      $id('v-cust-name').textContent = c.name;
      $id('v-cust-phone').textContent = c.phone;
      $id('v-cust-kind').textContent = c.kind === 'شركة' ? (isEn ? 'Company' : 'شركة') : (isEn ? 'Individual' : 'فرد');
      $id('v-cust-balance').textContent = this.formatSAR(c.balance_minor || 0);

      // Wire actions
      document.getElementById('v-cust-add-veh-btn').onclick = () => {
        document.getElementById('view-customer-modal').close();
        this.openAddVehicleForCustomer(c.id, c.name);
      };
      document.getElementById('v-cust-edit-btn').onclick = () => {
        document.getElementById('view-customer-modal').close();
        this.editCustomer(c.id);
      };

      // Vehicles list
      const vList = document.getElementById('v-cust-vehicles-list');
      if (vList) {
        if (!data.vehicles || data.vehicles.length === 0) {
          vList.innerHTML = `<div style="color: var(--text-muted); padding: 0.5rem; text-align: center;">${isEn ? 'No vehicles registered for this customer yet' : 'لا توجد مركبات مسجلة لهذا العميل حالياً'}</div>`;
        } else {
          vList.innerHTML = data.vehicles.map(v => `
            <div style="background: rgba(30, 41, 59, 0.45); border: 1px solid rgba(255,255,255,0.06); border-radius: var(--radius-sm); padding: 0.65rem 0.85rem; display: flex; justify-content: space-between; align-items: center;">
              <div>
                <b style="color: #fff; font-size: 0.95rem;">${v.make} ${v.model} (${v.year || '-'})</b>
                <small style="display: block; color: var(--text-muted);">${isEn ? 'Color:' : 'اللون:'} ${v.color || (isEn ? 'Pearl White' : 'أبيض لؤلؤي')} · ${isEn ? 'VIN:' : 'الشاسيه:'} ${v.vin || (isEn ? 'Not recorded' : 'غير مسجل')}</small>
              </div>
              <div style="background: #0f172a; padding: 0.3rem 0.65rem; border-radius: 4px; border: 1px solid #334155; font-weight: 700; color: var(--primary);">
                ${v.plate}
              </div>
            </div>
          `).join('');
        }
      }

      // Invoices list
      const iBody = document.getElementById('v-cust-invoices-tbody');
      if (iBody) {
        if (!data.invoices || data.invoices.length === 0) {
          iBody.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">${isEn ? 'No previous invoices for this customer' : 'لا توجد فواتير سابقة لهذا العميل'}</td></tr>`;
        } else {
          iBody.innerHTML = data.invoices.map(inv => {
            const isPaid = inv.status === 'مدفوعة' || inv.status === 'Paid';
            const statusLabel = isEn ? (isPaid ? 'Paid' : (inv.status || 'Pending')) : (isPaid ? 'مدفوعة' : (inv.status || 'معلقة'));
            return `
            <tr>
              <td><b style="color: var(--primary);">#${inv.invoice_no}</b></td>
              <td style="color: var(--text-muted);">${inv.issue_date || '-'}</td>
              <td style="font-weight: 700; color: #fff;">${this.formatSAR(inv.total_minor)}</td>
              <td><span class="badge ${isPaid ? 'badge-green' : 'badge-amber'}">${statusLabel}</span></td>
              <td>
                <button class="btn-action-outline" style="padding: 0.2rem 0.5rem; font-size: 0.75rem;" onclick="app.viewInvoice(${inv.id})">👁️ ${isEn ? 'View' : 'عرض'}</button>
              </td>
            </tr>
          `;
          }).join('');
        }
      }

      document.getElementById('view-customer-modal').showModal();
    } catch (err) {
      console.error('viewCustomerDetails error:', err);
      this.toast(this.currentLang === 'en' ? 'Failed to open customer profile' : 'تعذر فتح ملف العميل', 'error');
    }
  },

  editCustomer(id) {
    const c = (this.allCustomers || []).find(item => String(item.id) === String(id));
    if (!c) return;
    document.getElementById('edit-cust-id').value = c.id;
    document.getElementById('edit-cust-name').value = c.name;
    document.getElementById('edit-cust-phone').value = c.phone;
    document.getElementById('edit-cust-kind').value = c.kind || 'فرد';
    document.getElementById('edit-cust-balance').value = ((c.balance_minor || 0) / 100).toFixed(2);
    document.getElementById('edit-customer-modal').showModal();
  },

  async saveCustomerEdit() {
    const id = document.getElementById('edit-cust-id').value;
    const name = document.getElementById('edit-cust-name').value.trim();
    const phone = document.getElementById('edit-cust-phone').value.trim();
    const kind = document.getElementById('edit-cust-kind').value;
    const balance = document.getElementById('edit-cust-balance').value;
    const balance_minor = Math.round((parseFloat(balance) || 0) * 100);

    try {
      const res = await fetch(`/api/customers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, kind, balance_minor })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تعديل العميل');
      this.toast('تم حفظ بيانات العميل بنجاح! 👤');
      document.getElementById('edit-customer-modal').close();
      await this.loadCustomers();
    } catch (err) {
      alert(err.message);
    }
  },

  // 9.5 Employees (Matches Screenshot 10)
  allEmployees: [],
  currentEmployee: null,
  async loadEmployees() {
    try {
      const res = await fetch('/api/employees');
      this.allEmployees = await res.json();
      if (!this.allEmployees || this.allEmployees.length === 0) return;

      const tabsContainer = document.getElementById('employee-tabs-container');
      if (tabsContainer) {
        tabsContainer.innerHTML = this.allEmployees.map((emp, i) => `
          <button class="btn-action-outline ${i === 0 ? 'active' : ''}" id="emp-tab-btn-${emp.id}" style="${i === 0 ? 'border-color: var(--primary); color: var(--primary); font-weight: 700;' : ''}" onclick="app.selectEmployee(${emp.id})">
            👤 ${emp.name}
          </button>
        `).join('');
      }

      this.selectEmployee(this.allEmployees[0].id);
    } catch (e) {
      console.error(e);
    }
  },

  selectEmployee(id) {
    const emp = this.allEmployees.find(e => e.id === id) || this.allEmployees[0];
    if (!emp) return;
    this.currentEmployee = emp;

    this.allEmployees.forEach(e => {
      const btn = document.getElementById(`emp-tab-btn-${e.id}`);
      if (btn) {
        if (e.id === emp.id) {
          btn.style.borderColor = 'var(--primary)';
          btn.style.color = 'var(--primary)';
          btn.style.fontWeight = '700';
          btn.classList.add('active');
        } else {
          btn.style.borderColor = 'var(--border-subtle)';
          btn.style.color = 'var(--text-main)';
          btn.style.fontWeight = '600';
          btn.classList.remove('active');
        }
      }
    });

    $id('emp-detail-name').textContent = emp.name;
    $id('emp-detail-phone').textContent = emp.phone;
    $id('emp-detail-branch').textContent = emp.branch;
    $id('emp-detail-dob').textContent = emp.dob;
    $id('emp-detail-role').textContent = emp.role;
  },

  editCurrentEmployee() {
    if (!this.currentEmployee) return;
    const emp = this.currentEmployee;
    document.getElementById('edit-emp-id').value = emp.id;
    document.getElementById('edit-emp-name').value = emp.name;
    document.getElementById('edit-emp-phone').value = emp.phone;
    document.getElementById('edit-emp-branch').value = emp.branch || 'مركز برو كار كير لصيانة السيارات';
    document.getElementById('edit-emp-dob').value = emp.dob || '1990-01-01';
    document.getElementById('edit-emp-role').value = emp.role || 'فني ميكانيكا';
    const title = document.querySelector('#edit-employee-modal .dialog-header h3');
    if (title) title.textContent = this.currentLang === 'en' ? '👤 Edit Employee' : '👤 تعديل بيانات الموظف';
    document.getElementById('edit-employee-modal').showModal();
  },

  async saveEmployeeEdit() {
    const id = document.getElementById('edit-emp-id').value;
    const name = document.getElementById('edit-emp-name').value.trim();
    const phone = document.getElementById('edit-emp-phone').value.trim();
    const branch = document.getElementById('edit-emp-branch').value.trim();
    const dob = document.getElementById('edit-emp-dob').value;
    const role = document.getElementById('edit-emp-role').value;

    try {
      const res = await fetch(id ? `/api/employees/${id}` : '/api/employees', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, branch, dob, role })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تحديث بيانات الموظف');
      this.toast(`تم حفظ وتحديث بيانات الموظف ${name} بنجاح! 👤`);
      document.getElementById('edit-employee-modal').close();
      await this.loadEmployees();
    } catch (err) {
      alert(err.message);
    }
  },

  openAddEmployeeModal() {
    const form = document.getElementById('edit-employee-form');
    if (form) form.reset();
    document.getElementById('edit-emp-id').value = '';
    document.getElementById('edit-emp-branch').value = (this.config && this.config.name_ar) || 'مركز برو كار كير لصيانة السيارات';
    const title = document.querySelector('#edit-employee-modal .dialog-header h3');
    if (title) title.textContent = this.currentLang === 'en' ? '👤 Add New Employee' : '👤 إضافة موظف جديد';
    document.getElementById('edit-employee-modal').showModal();
  },

  // 9.6 Customer Autocomplete Dropdown in Quick Hub (Matches Screenshot 4)
  onCustomerNameType(e) {
    const val = (e.target.value || '').trim().toLowerCase();
    const menu = document.getElementById('customer-dropdown-menu');
    if (!menu) return;

    if (!val) {
      menu.style.display = 'none';
      return;
    }

    const matches = (this.allCustomers || []).filter(c => 
      (c.name && c.name.toLowerCase().includes(val)) ||
      (c.phone && c.phone.includes(val))
    ).slice(0, 8);

    if (matches.length === 0) {
      menu.style.display = 'none';
      return;
    }

    menu.innerHTML = matches.map(c => `
      <div class="customer-dropdown-item" onclick="app.selectCustomerFromDropdown('${c.id}')">
        <div>
          <b>${c.name}</b>
          <small style="display: block; color: var(--text-muted);">${c.phone}</small>
        </div>
        <span class="badge badge-gray">${c.kind || 'فرد'}</span>
      </div>
    `).join('');
    menu.style.display = 'block';
  },

  showCustomerDropdown() {
    const val = (document.getElementById('qh-customer-name')?.value || '').trim();
    if (val) this.onCustomerNameType({ target: { value: val } });
  },

  selectCustomerFromDropdown(id) {
    const cust = (this.allCustomers || []).find(c => String(c.id) === String(id));
    if (!cust) return;

    document.getElementById('qh-customer-name').value = cust.name;
    document.getElementById('qh-customer-phone').value = cust.phone;
    document.getElementById('qh-customer-code').value = cust.code || `CUST-${cust.id}`;
    document.getElementById('qh-customer-kind').value = cust.kind || 'فرد';

    const menu = document.getElementById('customer-dropdown-menu');
    if (menu) menu.style.display = 'none';

    // Trigger smart recall to fetch vehicles & history
    this.onSmartRecallInput({ target: { value: cust.phone } });
    this.toast(`تم اختيار العميل [${cust.name}] واسترجاع بياناته تلقائياً ✓`);
  },

  // 10. Config
  async loadConfig() {
    try {
      const res = await fetch('/api/config');
      this.config = await res.json();
      if (this.config) {
        document.getElementById('cfg-name-ar').value = this.config.name_ar || '';
        document.getElementById('cfg-name-en').value = this.config.name || '';
        document.getElementById('cfg-cr-no').value = this.config.cr_no || '';
        document.getElementById('cfg-tax-no').value = this.config.tax_no || '';
        document.getElementById('cfg-address').value = this.config.address || '';
        document.getElementById('cfg-phone').value = this.config.phone || '';
        document.getElementById('cfg-warranty-terms').value = this.config.warranty_terms || '';
      }
    } catch (e) {
      console.error(e);
    }
  },

  async saveConfig() {
    const payload = {
      name_ar: document.getElementById('cfg-name-ar').value.trim(),
      name: document.getElementById('cfg-name-en').value.trim(),
      cr_no: document.getElementById('cfg-cr-no').value.trim(),
      tax_no: document.getElementById('cfg-tax-no').value.trim(),
      address: document.getElementById('cfg-address').value.trim(),
      phone: document.getElementById('cfg-phone').value.trim(),
      warranty_terms: document.getElementById('cfg-warranty-terms').value.trim()
    };

    try {
      const res = await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (res.ok) {
        this.toast('تم حفظ إعدادات الورشة والضمان بنجاح!');
        await this.loadConfig();
      }
    } catch (e) {
      alert('فشل حفظ الإعدادات');
    }
  },

  // 11. Innovative Daily Cash Reconciliation & Monthly Financial Pulse
  currentAuditData: null,

  async loadDailyAudit() {
    try {
      const res = await fetch('/api/daily-audit');
      this.currentAuditData = await res.json();
      const d = this.currentAuditData;

      $id('audit-total-sales').innerHTML = this.formatSAR(d.totalSalesMinor);
      $id('audit-invoices-count').textContent = `${d.invoicesCount} فواتير مسجلة اليوم`;
      $id('audit-pos-sales').innerHTML = this.formatSAR(d.posSalesMinor);
      $id('audit-transfer-sales').innerHTML = this.formatSAR(d.transferSalesMinor);
      $id('audit-daily-expenses').innerHTML = this.formatSAR(d.dailyExpensesMinor);
      $id('audit-expected-cash').innerHTML = this.formatSAR(d.expectedCashMinor);

      // Pre-fill actual cash with expected cash for convenience
      const actualInput = document.getElementById('audit-actual-cash-input');
      if (actualInput && !actualInput.value) {
        actualInput.value = (d.expectedCashMinor / 100).toFixed(2);
      }
      this.onActualCashInput();

      // Render closures history
      const historyTbody = document.getElementById('audit-closures-history-body');
      if (historyTbody) {
        historyTbody.innerHTML = (d.recentClosures && d.recentClosures.length > 0)
          ? d.recentClosures.map(c => {
              let badgeClass = 'badge-green';
              if (c.status === 'عجز') badgeClass = 'badge-rose';
              else if (c.status === 'زيادة') badgeClass = 'badge-blue';

              return `
                <tr>
                  <td><b>${c.closure_date}</b></td>
                  <td>${this.formatSAR(c.total_sales_minor)}</td>
                  <td>${this.formatSAR(c.expected_cash_minor)}</td>
                  <td style="font-weight: 700;">${this.formatSAR(c.actual_cash_minor)}</td>
                  <td style="font-weight: 800;">${(c.difference_minor / 100).toFixed(2)} ر.س</td>
                  <td><span class="badge ${badgeClass}">${c.status}</span></td>
                  <td>${c.closed_by || 'المدير'}</td>
                  <td><small style="color: var(--text-muted);">${c.notes || '-'}</small></td>
                </tr>
              `;
            }).join('')
          : '<tr><td colspan="8" style="text-align: center; color: var(--text-muted); padding: 1rem;">لا توجد إقفالات سابقة مسجلة</td></tr>';
      }

      await this.loadMonthlyPulse();
    } catch (e) {
      console.error(e);
    }
  },

  onActualCashInput() {
    if (!this.currentAuditData) return;
    const actualInput = document.getElementById('audit-actual-cash-input');
    if (!actualInput) return;
    const actual = parseFloat(actualInput.value) || 0;
    const expected = this.currentAuditData.expectedCashMinor / 100;
    const diff = actual - expected;
    const diffDisplay = document.getElementById('audit-diff-display');
    const badge = document.getElementById('audit-live-status-badge');

    if (Math.abs(diff) < 0.05) {
      diffDisplay.textContent = '0.00 ر.س (مطابق تماماً ✓)';
      diffDisplay.style.color = 'var(--accent-green)';
      badge.className = 'badge badge-green';
      badge.textContent = '✓ مطابق 100% بالريال والهلالات';
    } else if (diff < 0) {
      diffDisplay.textContent = `${diff.toFixed(2)} ر.س (عجز)`;
      diffDisplay.style.color = 'var(--accent-rose)';
      badge.className = 'badge badge-rose';
      badge.textContent = `⚠️ يوجد عجز في الصندوق: ${Math.abs(diff).toFixed(2)} ر.س`;
    } else {
      diffDisplay.textContent = `+${diff.toFixed(2)} ر.س (زيادة)`;
      diffDisplay.style.color = 'var(--accent-blue)';
      badge.className = 'badge badge-blue';
      badge.textContent = `ℹ️ يوجد زيادة في الصندوق: +${diff.toFixed(2)} ر.س`;
    }
  },

  async submitDailyAudit() {
    if (!this.currentAuditData) return;
    const actualCash = document.getElementById('audit-actual-cash-input').value;
    const closedBy = document.getElementById('audit-closed-by').value.trim();
    const notes = document.getElementById('audit-notes').value.trim();

    try {
      const res = await fetch('/api/daily-audit/close', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actualCash,
          totalSalesMinor: this.currentAuditData.totalSalesMinor,
          cashSalesMinor: this.currentAuditData.cashSalesMinor,
          posSalesMinor: this.currentAuditData.posSalesMinor,
          transferSalesMinor: this.currentAuditData.transferSalesMinor,
          dailyExpensesMinor: this.currentAuditData.dailyExpensesMinor,
          expectedCashMinor: this.currentAuditData.expectedCashMinor,
          closedBy,
          notes
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast(`تم اعتماد إقفال اليومية بنجاح! الحالة: [${data.status}] ⚖️`);
      await this.loadDailyAudit();
    } catch (e) {
      alert(e.message);
    }
  },

  async loadMonthlyPulse() {
    try {
      const res = await fetch('/api/monthly-pulse');
      const p = await res.json();
      const mName = document.getElementById('pulse-month-name');
      if (mName) mName.textContent = p.monthLabel || 'نوفمبر ٢٠٢٦';
      $id('pulse-labor-rev').innerHTML = this.formatSAR(p.laborRevenueMinor);
      $id('pulse-parts-profit').innerHTML = this.formatSAR(p.partsProfitMinor);
      $id('pulse-expenses').innerHTML = this.formatSAR(p.operatingExpensesMinor);
      $id('pulse-net-profit').innerHTML = this.formatSAR(p.netProfitMinor);
      $id('pulse-net-margin').textContent = `صافي هامش الربح الحقيقي: ${p.netProfitMarginPercent}%`;
    } catch (e) {
      console.error(e);
    }
  },

  openWhatsApp() {
    const phone = (this.config && this.config.phone) ? this.config.phone.replace(/\D/g, '') : '966500000000';
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent('مرحباً بك في مركز Pro Car Care لصيانة السيارات')}`, '_blank');
  },

  // 16. Dashboard Overview (لوحة البيانات والتحليلات الحية)
  currentTimeframe: '6months',
  currentTechFilter: 'today',

  setDashboardTimeframe(period) {
    this.currentTimeframe = period;
    document.querySelectorAll('.tf-btn').forEach(b => {
      b.classList.remove('active');
      b.style.background = 'transparent';
      b.style.color = '#fff';
    });
    const btn = document.getElementById(`tf-btn-${period}`);
    if (btn) {
      btn.classList.add('active');
      btn.style.background = 'var(--primary)';
      btn.style.color = '#fff';
    }

    this.filterDashboardByDate(period);
  },

  currentTimeframe: 'today',
  selectedDashboardDate: null,
  currentCustomerVehicles: [],

  updateDateBanner() {
    const el = document.getElementById('dash-current-date-display');
    if (!el) return;
    const isEn = this.currentLang === 'en';
    try {
      const today = new Date();
      const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      el.textContent = (isEn ? 'Today: ' : 'اليوم: ') + today.toLocaleDateString(isEn ? 'en-US' : 'ar-EG', options);
    } catch(e) {
      el.textContent = (isEn ? 'Today: ' : 'اليوم: ') + new Date().toISOString().split('T')[0];
    }
  },

  filterDashboardByDate(preset) {
    this.currentTimeframe = preset;
    this.selectedDashboardDate = null;
    const isEn = this.currentLang === 'en';
    
    // Update button styling
    document.querySelectorAll('.date-filter-btn').forEach(btn => {
      btn.style.background = 'transparent';
      btn.style.color = 'var(--text-muted)';
      btn.classList.remove('active');
    });
    const activeBtn = document.getElementById(`df-btn-${preset}`);
    if (activeBtn) {
      activeBtn.style.background = 'var(--primary)';
      activeBtn.style.color = '#fff';
      activeBtn.classList.add('active');
    }
    const dateInput = document.getElementById('dash-custom-datepicker');
    if (dateInput) dateInput.value = '';

    const descEl = document.getElementById('dash-filter-active-desc');
    const periodTitle = document.getElementById('dash-fin-period-title');
    let label = isEn ? 'Today' : 'اليوم';
    if (preset === 'yesterday') label = isEn ? 'Yesterday' : 'أمس';
    else if (preset === 'week') label = isEn ? 'This Week' : 'هذا الأسبوع';
    else if (preset === 'month') label = isEn ? 'This Month' : 'هذا الشهر';
    else if (preset === 'all') label = isEn ? 'All Records' : 'كل السجلات';

    if (descEl) descEl.textContent = isEn ? `Viewing operations data & statistics for: ${label}` : `عرض بيانات وإحصائيات العمليات لفترة: ${label}`;
    if (periodTitle) periodTitle.textContent = isEn ? `Activity for: ${label}` : `حركة فترة: ${label}`;

    this.toast(isEn ? `Showing statistics for: ${label} 📅` : `تم عرض إحصائيات: ${label} 📅`);
    this.loadDashboardOverview();
  },

  onCustomDatePicked(dateVal) {
    if (!dateVal) return;
    this.selectedDashboardDate = dateVal;
    const isEn = this.currentLang === 'en';
    
    // Unset preset buttons
    document.querySelectorAll('.date-filter-btn').forEach(btn => {
      btn.style.background = 'transparent';
      btn.style.color = 'var(--text-muted)';
      btn.classList.remove('active');
    });

    const descEl = document.getElementById('dash-filter-active-desc');
    const periodTitle = document.getElementById('dash-fin-period-title');
    if (descEl) descEl.textContent = isEn ? `Viewing operations data & statistics for date: ${dateVal}` : `عرض بيانات وإحصائيات العمليات ليوم: ${dateVal}`;
    if (periodTitle) periodTitle.textContent = isEn ? `Activity for date: ${dateVal}` : `حركة يوم: ${dateVal}`;

    this.toast(isEn ? `Fetched records and statistics for date: ${dateVal} 📅` : `تم جلب سجلات وإحصائيات يوم: ${dateVal} 📅`);
    this.loadDashboardOverview();
  },

  populateInvoiceCustomerDropdown() {
    const sel = document.getElementById('qh-customer-select');
    if (!sel) return;
    const isEn = this.currentLang === 'en';
    const currentVal = sel.value;
    sel.innerHTML = `<option value="">${isEn ? '-- Click here to select a customer --' : '-- اضغط هنا لاختيار عميل من المسجلين لديك --'}</option>` +
      (this.allCustomers || []).map(c => `
        <option value="${c.id}" ${String(c.id) === String(currentVal) ? 'selected' : ''}>
          ${c.name} (${c.phone || (isEn ? 'No phone' : 'بدون جوال')}) - ${c.code || ''}
        </option>
      `).join('');
  },

  async onInvoiceCustomerSelect(customerId) {
    if (!customerId) {
      this.setInvoiceNewCustomerMode();
      return;
    }
    const c = (this.allCustomers || []).find(item => String(item.id) === String(customerId));
    if (!c) return;

    // Fill customer fields
    document.getElementById('qh-customer-name').value = c.name;
    document.getElementById('qh-customer-phone').value = c.phone || '';
    document.getElementById('qh-customer-code').value = c.code || `CUST-${c.id}`;
    if (c.kind) document.getElementById('qh-customer-kind').value = c.kind;

    // Load vehicles for this customer
    try {
      const res = await fetch(`/api/customers/${customerId}/details`);
      const data = await res.json();
      const wrap = document.getElementById('qh-vehicle-selector-wrap');
      const vSel = document.getElementById('qh-customer-vehicles-select');
      
      this.currentCustomerVehicles = data.vehicles || [];

      if (this.currentCustomerVehicles.length > 0) {
        if (wrap) wrap.style.display = 'block';
        if (vSel) {
          vSel.innerHTML = '<option value="">-- اختر إحدى سيارات العميل المسجلة مسبقاً --</option>' +
            this.currentCustomerVehicles.map(v => `
              <option value="${v.id}">${v.make} ${v.model} (${v.year || ''}) - ${v.plate} - ${v.color || 'أبيض'}</option>
            `).join('');
          // Auto select first vehicle
          vSel.value = this.currentCustomerVehicles[0].id;
          this.onInvoiceVehicleSelect(this.currentCustomerVehicles[0].id);
        }
        this.toast(`تم اختيار العميل [${c.name}] وتعبئة سيارته تلقائياً 🚗`);
      } else {
        if (wrap) wrap.style.display = 'none';
        this.toast(`تم اختيار العميل [${c.name}] - لم تُسجل له سيارات بعد، يمكنك إدخال السيارة بالأسفل`);
      }
    } catch (e) {
      console.error(e);
    }
  },

  onInvoiceVehicleSelect(vehicleId) {
    if (!vehicleId || !this.currentCustomerVehicles) return;
    const v = this.currentCustomerVehicles.find(item => String(item.id) === String(vehicleId));
    if (!v) return;

    if (v.make) document.getElementById('qh-vehicle-make').value = v.make;
    if (v.model) document.getElementById('qh-vehicle-model').value = v.model;
    if (v.year) document.getElementById('qh-vehicle-year').value = v.year;
    if (v.plate) document.getElementById('qh-vehicle-plate').value = v.plate;
    if (v.vin) document.getElementById('qh-vehicle-vin').value = v.vin;
    if (v.odometer) document.getElementById('qh-vehicle-odometer').value = v.odometer;
    if (v.color) {
      document.getElementById('qh-vehicle-color').value = v.color;
      const colName = document.getElementById('qh-selected-color-name');
      if (colName) colName.textContent = v.color;
    }
  },

  setInvoiceNewCustomerMode() {
    const sel = document.getElementById('qh-customer-select');
    if (sel) sel.value = '';
    const vWrap = document.getElementById('qh-vehicle-selector-wrap');
    if (vWrap) vWrap.style.display = 'none';
    const vSel = document.getElementById('qh-customer-vehicles-select');
    if (vSel) vSel.innerHTML = '<option value="">-- اختر إحدى سيارات العميل --</option>';

    document.getElementById('qh-customer-name').value = '';
    document.getElementById('qh-customer-phone').value = '';
    document.getElementById('qh-customer-code').value = 'CUST-' + Math.floor(1000 + Math.random() * 9000);
    document.getElementById('qh-customer-kind').value = 'فرد';
    
    document.getElementById('qh-vehicle-make').value = '';
    document.getElementById('qh-vehicle-model').value = '';
    document.getElementById('qh-vehicle-year').value = '2024';
    document.getElementById('qh-vehicle-plate').value = '';
    document.getElementById('qh-vehicle-vin').value = '';
    document.getElementById('qh-vehicle-odometer').value = '0';

    const custNameInput = document.getElementById('qh-customer-name');
    if (custNameInput) custNameInput.focus();
    this.toast('تم تفعيل وضع إدخال عميل وسيارة جديدة 👤');
  },

  setTechFilter(period) {
    this.currentTechFilter = period;
    document.querySelectorAll('.tech-filter-btn').forEach(b => {
      b.classList.remove('active');
      b.style.background = 'transparent';
      b.style.color = '#fff';
    });
    const btn = document.getElementById(`tech-btn-${period}`);
    if (btn) {
      btn.classList.add('active');
      btn.style.background = 'var(--primary)';
      btn.style.color = '#fff';
    }

    this.toast(`تم تحديث تقارير الفنيين لـ: ${period === 'today' ? 'اليوم' : period === 'week' ? 'هذا الأسبوع' : 'هذا الشهر'} ⚡`);
    this.loadDashboardOverview(this.currentTimeframe, period);
  },

  async loadDashboardOverview(timeframe, techFilter) {
    try {
      this.updateDateBanner();
      let url = '/api/dashboard-overview?';
      const tech = techFilter || this.currentTechFilter || 'today';

      if (this.selectedDashboardDate) {
        url += `date=${encodeURIComponent(this.selectedDashboardDate)}&techFilter=${tech}`;
      } else {
        const tf = timeframe || this.currentTimeframe || 'today';
        url += `timeframe=${tf}&techFilter=${tech}`;
      }

      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) return;

      // Update 4 Tiers if available
      const tr = data.tiers;
      if (tr) {
        const setVal = (id, val) => {
          const el = document.getElementById(id);
          if (el) el.textContent = val;
        };
        const setCount = (id, num) => {
          const el = document.getElementById(id);
          if (el) this.animateMetricNumber(el, Number(num) || 0, false);
        };
        const setMoney = (id, minor) => {
          const el = document.getElementById(id);
          if (el) this.animateMetricNumber(el, (Number(minor) || 0) / 100, true);
        };

        // Tier 1
        setCount('dash-tier1-customers', tr.customersCount || 0);
        setCount('dash-tier1-services', tr.servicesCount || 0);
        setMoney('dash-tier1-labor', tr.laborTotalMinor || 0);

        // Tier 2
        setMoney('dash-tier2-parts-purchased', tr.partsPurchasedMinor || 0);
        setMoney('dash-tier2-parts-sold', tr.partsSoldMinor || 0);
        setMoney('dash-tier2-parts-margin', tr.partsMarginMinor || 0);
        setVal('dash-tier2-margin-pct', tr.partsMarginPercent || '0%');
        const invPurNote = document.getElementById('dash-tier2-inv-purchases-note');
        if (invPurNote) {
          const invPur = Number(tr.partsInventoryPurchasesMinor) || 0;
          const isEn = this.currentLang === 'en';
          if (invPur > 0) {
            const fmtInvPur = (invPur / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            invPurNote.textContent = isEn
              ? `Total stock purchases: ${fmtInvPur} SAR`
              : `إجمالي مشتريات المخزون بالفترة: ${fmtInvPur} ر.س`;
          } else {
            invPurNote.textContent = '';
          }
        }

        // Tier 3
        setMoney('dash-tier3-expenses', tr.totalExpensesMinor || 0);
        setMoney('dash-tier3-revenue', tr.totalRevenueMinor || 0);
        setMoney('dash-tier3-net-profit', tr.netProfitMinor || 0);
        const netEl = document.getElementById('dash-tier3-net-profit');
        if (netEl) {
          netEl.style.color = (tr.netProfitMinor || 0) >= 0 ? '#10b981' : '#ef4444';
        }

        // Tier 4
        setMoney('dash-tier4-suppliers-debt', tr.suppliersDebtMinor || 0);
        setMoney('dash-tier4-suppliers-paid', tr.suppliersPaidMinor || 0);
        setMoney('dash-tier4-suppliers-remaining', tr.suppliersRemainingMinor || 0);
      }

      // Update Legacy/Standard KPIs if present in DOM
      const k = data.kpis || {};
      const elAct = document.getElementById('kpi-active-orders');
      if (elAct) elAct.textContent = k.activeOrders || 0;
      const elPend = document.getElementById('kpi-pending-inspections');
      if (elPend) elPend.textContent = k.pendingInspections || 0;
      const elVeh = document.getElementById('kpi-vehicles-in-service');
      if (elVeh) elVeh.textContent = k.vehiclesInService || 0;
      const elCust = document.getElementById('kpi-total-customers');
      if (elCust) elCust.textContent = (k.totalCustomers || 0).toLocaleString();

      const elTotRev = document.getElementById('kpi-total-revenue');
      if (elTotRev) elTotRev.textContent = ((k.totalRevenueMinor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
      const elInvC = document.getElementById('kpi-invoices-count');
      if (elInvC) elInvC.textContent = k.invoicesCount || 0;
      const elPartsRev = document.getElementById('kpi-parts-revenue');
      if (elPartsRev) elPartsRev.textContent = ((k.partsRevenueMinor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });
      const elServRev = document.getElementById('kpi-services-revenue');
      if (elServRev) elServRev.textContent = ((k.servicesRevenueMinor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2 });

      // Financials
      const f = data.financials || {};
      const elMRev = document.getElementById('dash-month-revenue');
      if (elMRev) elMRev.innerHTML = this.formatSAR(f.monthRevenueMinor || 0);
      const elMExp = document.getElementById('dash-month-expenses');
      if (elMExp) elMExp.innerHTML = this.formatSAR(f.monthExpensesMinor || 0);
      const elMNet = document.getElementById('dash-month-net');
      if (elMNet) elMNet.innerHTML = this.formatSAR(f.netMonthMinor || 0);
      const elCash = document.getElementById('dash-cash-balance');
      if (elCash) elCash.innerHTML = this.formatSAR(f.cashBalanceMinor || 0);

      // Render Dynamic SVG Chart
      this.renderDashboardChart(data.trend || []);

      const isEn = this.currentLang === 'en';

      // Pending Inspections list widget
      const waitingList = document.getElementById('dash-waiting-inspections-list');
      if (waitingList && data.inspectionsWaiting) {
        if (data.inspectionsWaiting.length === 0) {
          waitingList.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 1rem;">${isEn ? 'No pending vehicles awaiting inspection currently' : 'لا توجد مركبات معلقة في انتظار الفحص حالياً'}</div>`;
        } else {
          waitingList.innerHTML = data.inspectionsWaiting.map(ins => `
            <div class="waiting-item">
              <div class="waiting-item-left">
                <div class="waiting-avatar">${ins.customer_name ? ins.customer_name.slice(0, 2) : (isEn ? 'IN' : 'ف.ص')}</div>
                <div class="waiting-meta">
                  <b>${ins.customer_name}</b>
                  <span>${ins.make} ${ins.model || ''} (${ins.year || '2024'}) · ${isEn ? 'Plate:' : 'لوحة:'} ${ins.plate}</span>
                </div>
              </div>
              <div class="waiting-right">
                <div class="waiting-price">${this.formatSAR(ins.total_minor)}</div>
                <button class="quick-hub-btn" style="padding: 0.35rem 0.75rem; font-size: 0.78rem;" onclick="app.convertInspectionToOrder(${ins.id})">${isEn ? 'Convert to Work Order ⚡' : 'تحويل لأمر عمل ⚡'}</button>
              </div>
            </div>
          `).join('');
        }
      }

      // Technicians widget
      const techsContainer = document.getElementById('dash-techs-container');
      if (techsContainer && data.technicians) {
        techsContainer.innerHTML = data.technicians.map(t => `
          <div class="tech-item">
            <div class="tech-header">
              <div class="tech-info-row">
                <div class="tech-avatar-circle">${t.avatar}</div>
                <div class="tech-labels">
                  <b>${t.name}</b>
                  <span>${t.role} · <span style="color: var(--primary); font-weight: 700;">${t.completed} ${isEn ? 'jobs completed' : 'وظيفة مكتملة'}</span> | ${t.active} ${isEn ? 'active' : 'نشط'}</span>
                </div>
              </div>
              <div class="tech-scores">
                <span class="tech-score-badge eff">%${t.efficiency} ${isEn ? 'Efficiency' : 'الكفاءة'}</span>
                <span class="tech-score-badge prod">%${t.productivity} ${isEn ? 'Productivity' : 'الإنتاجية'}</span>
              </div>
            </div>
            <div class="tech-progress-bar">
              <div class="tech-progress-fill" style="width: ${t.productivity}%;"></div>
            </div>
          </div>
        `).join('');
      }
    } catch (e) {
      console.error('loadDashboardOverview error:', e);
    }
  },

  renderDashboardChart(trend) {
    const container = document.getElementById('dash-chart-container');
    if (!container) return;
    const isEn = this.currentLang === 'en';
    const curr = isEn ? ' SAR' : ' ر.س';

    if (!trend || trend.length === 0) {
      container.innerHTML = `
        <div style="text-align: center; padding: 2.5rem 1rem; color: var(--text-muted); background: rgba(30, 41, 59, 0.2); border-radius: 12px; border: 1px dashed var(--border-subtle);">
          <div style="font-size: 2.2rem; margin-bottom: 0.5rem;">📊</div>
          <b style="color: #fff; font-size: 0.95rem;">${isEn ? 'No financial records found for this period yet' : 'لا توجد حركات مالية مسجلة لهذه الفترة حتى الآن'}</b>
          <p style="font-size: 0.82rem; margin-top: 0.25rem;">${isEn ? 'When maintenance invoices are issued or expenses recorded, dynamic trends will appear here.' : 'عند إصدار فواتير صيانة أو تسجيل مصروفات، سيظهر الرسم البياني وتدرج الإيرادات تلقائياً من الصفر.'}</p>
        </div>
      `;
      return;
    }

    const maxVal = Math.max(...trend.map(t => Math.max(t.rev || 0, t.exp || 0)), 1000);
    const w = 960;
    const h = 280;
    const padLeft = 40;
    const padRight = 100;
    const padTop = 30;
    const padBottom = 55;
    const chartW = w - padLeft - padRight;
    const chartH = h - padTop - padBottom;

    const points = trend.map((t, i) => {
      const x = padRight + (i / (trend.length - 1 || 1)) * chartW;
      const yRev = h - padBottom - ((t.rev || 0) / (maxVal * 1.15)) * chartH;
      const yExp = h - padBottom - ((t.exp || 0) / (maxVal * 1.15)) * chartH;
      return { 
        x: Math.round(x), 
        yRev: Math.round(yRev), 
        yExp: Math.round(yExp), 
        label: t.label || t.month, 
        rev: t.rev || 0, 
        exp: t.exp || 0 
      };
    });

    // Generate smooth cubic bezier SVG path for Revenue
    let pathD = `M ${points[0].x} ${points[0].yRev}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      pathD += ` C ${cx} ${p0.yRev}, ${cx} ${p1.yRev}, ${p1.x} ${p1.yRev}`;
    }

    // Revenue fill polygon
    const polyD = `${pathD} L ${points[points.length - 1].x} ${h - padBottom} L ${points[0].x} ${h - padBottom} Z`;

    // Expense path (dashed coral/red)
    let expPathD = `M ${points[0].x} ${points[0].yExp}`;
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i];
      const p1 = points[i + 1];
      const cx = (p0.x + p1.x) / 2;
      expPathD += ` C ${cx} ${p0.yExp}, ${cx} ${p1.yExp}, ${p1.x} ${p1.yExp}`;
    }

    // Y-axis grid markers
    const gridLevels = [0, 0.25, 0.5, 0.75, 1];

    container.innerHTML = `
      <div style="display: flex; justify-content: flex-end; gap: 1.5rem; font-size: 0.85rem; margin-bottom: 0.85rem; padding: 0 1rem;">
        <span style="display: flex; align-items: center; gap: 0.45rem; color: #10b981; font-weight: 700;">
          <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #10b981; box-shadow: 0 0 8px rgba(16, 185, 129, 0.4);"></span>
          ${isEn ? 'Workshop Revenues (SAR)' : 'إيرادات المركز (SAR)'}
        </span>
        <span style="display: flex; align-items: center; gap: 0.45rem; color: #f43f5e; font-weight: 700;">
          <span style="display: inline-block; width: 12px; height: 12px; border-radius: 50%; background: #f43f5e; box-shadow: 0 0 8px rgba(244, 63, 94, 0.4);"></span>
          ${isEn ? 'Operating Expenses (SAR)' : 'المصروفات التشغيلية (SAR)'}
        </span>
      </div>
      <svg class="chart-svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" style="width: 100%; height: 260px; display: block;">
        <defs>
          <linearGradient id="emeraldGlow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#10b981" stop-opacity="0.38"/>
            <stop offset="60%" stop-color="#10b981" stop-opacity="0.12"/>
            <stop offset="100%" stop-color="#10b981" stop-opacity="0.0"/>
          </linearGradient>
          <filter id="glowEffect" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        <!-- Horizontal Grid Lines & Y-Axis Labels -->
        ${gridLevels.map(lvl => {
          const yPos = Math.round(h - padBottom - lvl * chartH);
          const valLabel = Math.round(lvl * maxVal).toLocaleString() + curr;
          return `
            <line x1="${padRight - 5}" y1="${yPos}" x2="${w - padLeft + 5}" y2="${yPos}" stroke="#252d48" stroke-width="1" stroke-dasharray="3 3" />
            <text x="${padRight - 15}" y="${yPos + 4}" text-anchor="end" fill="#94a3b8" font-size="11.5" font-weight="600" font-family="${isEn ? 'IBM Plex Sans Arabic, sans-serif' : 'IBM Plex Sans Arabic, sans-serif'}">${valLabel}</text>
          `;
        }).join('')}

        <!-- Gradient Area Fill under Revenue -->
        <path d="${polyD}" fill="url(#emeraldGlow)" />

        <!-- Expenses Line -->
        <path d="${expPathD}" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="4 3" fill="none" opacity="0.85" />

        <!-- Revenue Curve Line -->
        <path d="${pathD}" stroke="#10b981" stroke-width="3.5" fill="none" stroke-linecap="round" stroke-linejoin="round" filter="url(#glowEffect)" />

        <!-- Points & Hover Tooltips -->
        ${points.map(p => `
          <!-- Expense Dot -->
          <circle cx="${p.x}" cy="${p.yExp}" r="4.5" fill="#f43f5e" stroke="#0f172a" stroke-width="2">
            <title>${isEn ? 'Operating Expenses' : 'المصروفات'} (${p.label}): ${p.exp.toLocaleString()}${curr}</title>
          </circle>

          <!-- Revenue Dot -->
          <circle cx="${p.x}" cy="${p.yRev}" r="6.5" fill="#10b981" stroke="#ffffff" stroke-width="2.5" style="cursor: pointer; transition: r 0.2s;">
            <title>${isEn ? 'Revenues' : 'الإيرادات'} (${p.label}): ${p.rev.toLocaleString()}${curr}</title>
          </circle>

          <!-- Peak Value Display Pill on points -->
          <text x="${p.x}" y="${p.yRev - 12}" text-anchor="middle" fill="#10b981" font-size="11.5" font-weight="800" font-family="${isEn ? 'IBM Plex Sans Arabic, sans-serif' : 'IBM Plex Sans Arabic, sans-serif'}">
            ${p.rev >= 1000 ? Math.round(p.rev / 1000) + 'k' : p.rev}
          </text>

          <!-- X Axis Label -->
          <text x="${p.x}" y="${h - 18}" text-anchor="middle" fill="#cbd5e1" font-size="12.5" font-weight="700" font-family="${isEn ? 'IBM Plex Sans Arabic, sans-serif' : 'IBM Plex Sans Arabic, sans-serif'}">
            ${p.label}
          </text>
        `).join('')}
      </svg>
    `;
  },

  // 16.5 Inspections Management (الفحوصات الشاملة)
  allInspections: [],
  currentInspection: null,
  async loadInspections() {
    try {
      const res = await fetch('/api/inspections');
      this.allInspections = await res.json();
      const badge = document.getElementById('inspections-count-badge');
      if (badge) badge.textContent = `${this.allInspections.length} فحوصات`;
      this.renderInspectionsTable(this.allInspections);
    } catch (e) {
      console.error(e);
    }
  },

  renderInspectionsTable(list) {
    const tbody = document.getElementById('inspections-table-body');
    if (!tbody) return;
    tbody.innerHTML = list.map(ins => {
      let badgeClass = 'badge-amber';
      if (ins.status === 'معتمد') badgeClass = 'badge-green';
      else if (ins.status === 'قيد الفحص') badgeClass = 'badge-blue';

      const costSAR = (ins.total_minor / 100).toFixed(2);
      return `
        <tr>
          <td><code style="color: var(--primary); font-weight: 700;">${ins.inspection_no}</code></td>
          <td>
            <b>${ins.customer_name}</b>
            <small style="display: block; color: var(--text-muted);">${ins.customer_phone || ''}</small>
          </td>
          <td>
            <b>${ins.make} ${ins.model || ''}</b>
            <small style="display: block; color: var(--primary); font-weight: 700;">${ins.plate || ''}</small>
          </td>
          <td><b>👤 ${ins.inspector_name || 'علي راس'}</b></td>
          <td style="color: var(--text-muted);">${ins.created_at ? ins.created_at.slice(0, 16) : '-'}</td>
          <td style="font-weight: 800; color: #fff;">${costSAR} ر.س</td>
          <td><span class="badge ${badgeClass}">${ins.status}</span></td>
          <td>
            <div style="display: flex; gap: 0.35rem; align-items: center; flex-wrap: wrap;">
              <button class="btn-action-outline" onclick="app.viewInspectionDetails('${ins.id}')">👁️ عرض</button>
              <button class="btn-action-coral" onclick="app.convertInspectionToOrder(${ins.id})">⚡ تحويل لأمر عمل</button>
              <button class="whatsapp-btn" style="padding: 0.25rem 0.55rem; font-size: 0.75rem;" onclick="app.sendWhatsAppOrder('${ins.inspection_no}', '${ins.customer_phone || ''}', '${ins.customer_name}', '${ins.make} ${ins.model || ''}', '${ins.status}')">💬 واتساب</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  },

  filterInspectionsTable() {
    const q = (document.getElementById('inspections-search-input')?.value || '').trim().toLowerCase();
    if (!q) return this.renderInspectionsTable(this.allInspections);
    const filtered = this.allInspections.filter(i => 
      String(i.inspection_no).toLowerCase().includes(q) ||
      (i.customer_name && i.customer_name.toLowerCase().includes(q)) ||
      (i.plate && i.plate.toLowerCase().includes(q)) ||
      (i.inspector_name && i.inspector_name.toLowerCase().includes(q))
    );
    this.renderInspectionsTable(filtered);
  },

  viewInspectionDetails(insId) {
    const ins = (this.allInspections || []).find(i => String(i.id) === String(insId) || i.inspection_no === String(insId));
    if (!ins) return;
    this.currentInspection = ins;
    $id('v-ins-no').textContent = ins.inspection_no;
    $id('v-ins-customer').textContent = ins.customer_name || 'عميل نقدي';
    $id('v-ins-phone').textContent = ins.customer_phone || '-';
    $id('v-ins-inspector').textContent = ins.inspector_name || 'علي راس';
    $id('v-ins-vehicle').textContent = `${ins.make || ''} ${ins.model || ''} (${ins.year || '2024'})`;
    $id('v-ins-plate').textContent = ins.plate || '-';
    $id('v-ins-vin').textContent = `رقم الشاسيه / VIN: ${ins.vin || 'WBA3A5C55FP' + Math.floor(100000 + Math.random()*900000)}`;
    $id('v-ins-desc').textContent = ins.services_desc || 'فحص كمبيوتر شامل، فحص تسريب السوائل، فحص منظومة الفرامل والشاسيه';
    $id('v-ins-total').textContent = this.formatSAR(ins.total_minor || 15000);
    
    const badge = document.getElementById('v-ins-badge');
    if (badge) {
      badge.textContent = ins.status || 'معتمد';
      badge.className = `badge ${ins.status === 'معتمد' ? 'badge-green' : ins.status === 'قيد الفحص' ? 'badge-blue' : 'badge-amber'}`;
    }
    document.getElementById('view-inspection-modal').showModal();
  },

  printInspectionReport() {
    if (!this.currentInspection) return;
    window.print();
  },

  convertCurrentInspectionToOrder() {
    if (!this.currentInspection) return;
    document.getElementById('view-inspection-modal').close();
    this.convertInspectionToOrder(this.currentInspection.id);
  },

  openAddInspectionModal() {
    const form = document.getElementById('add-inspection-form');
    if (form) form.reset();
    const modal = document.getElementById('add-inspection-modal');
    if (modal) modal.showModal();
  },

  async saveNewInspection() {
    const name = document.getElementById('ins-cust-name').value.trim();
    const phone = document.getElementById('ins-cust-phone').value.trim();
    const vehDesc = document.getElementById('ins-veh-desc').value.trim();
    const plate = document.getElementById('ins-veh-plate').value.trim();
    const inspectorName = document.getElementById('ins-inspector').value;
    const totalAmount = document.getElementById('ins-cost').value;
    const status = document.getElementById('ins-status').value;
    const servicesDesc = document.getElementById('ins-desc').value.trim();

    try {
      const res = await fetch('/api/inspections', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: 1,
          vehicleId: 1,
          inspectorName,
          servicesDesc: `${vehDesc} (${plate}) - ${servicesDesc}`,
          totalAmount,
          status
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast(`تم تسجيل الفحص #${data.inspectionNo} بنجاح! 🔍`);
      document.getElementById('add-inspection-modal').close();
      await this.loadInspections();
      await this.loadDashboardOverview();
    } catch (e) {
      alert(e.message);
    }
  },

  openAddVehicleModal() {
    this.navigate('workshop-quick');
    const makeInput = document.getElementById('qh-vehicle-make');
    if (makeInput) {
      makeInput.focus();
      makeInput.scrollIntoView({ behavior: 'smooth' });
    }
    this.toast('تم فتح الورشة السريعة لإضافة مركبة جديدة 🚗');
  },

  // 17. Creative Feature: Smart Vehicle History Auto-Recall
  cachedRecallData: null,
  _smartRecallTimer: null,
  onSmartRecallInput(e) {
    clearTimeout(this._smartRecallTimer);
    const q = (e.target.value || '').trim();
    if (q.length < 2) {
      const banner = document.getElementById('smart-recall-card');
      if (banner) banner.style.display = 'none';
      return;
    }

    this._smartRecallTimer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/smart-recall?q=${encodeURIComponent(q)}`);
        const data = await res.json();
        const banner = document.getElementById('smart-recall-card');
        if (!banner) return;

        if (data.found) {
          this.cachedRecallData = data;
          $id('smart-recall-title').textContent = `تم التعرف تلقائياً على العميل: ${data.customer.name} ✨`;
          $id('smart-recall-desc').textContent = `السيارة: ${data.vehicle.make || ''} ${data.vehicle.model || ''} (لوحة: ${data.vehicle.plate || ''}) · عدد الزيارات السابقة: ${data.history.visitsCount} (آخر صيانة: ${data.history.lastService})`;
          banner.style.display = 'flex';

          // Auto-fill form immediately if customer name input is currently empty
          const nameInput = document.getElementById('qh-customer-name');
          if (nameInput && !nameInput.value.trim()) {
            this.applySmartRecall();
          }
        } else {
          banner.style.display = 'none';
        }
      } catch (err) {
        console.error('Smart recall error:', err);
      }
    }, 250);
  },

  applySmartRecall() {
    if (!this.cachedRecallData) return;
    const d = this.cachedRecallData;
    document.getElementById('qh-customer-name').value = d.customer.name || '';
    document.getElementById('qh-customer-phone').value = d.customer.phone || '';
    document.getElementById('qh-customer-code').value = d.customer.code || '';
    document.getElementById('qh-customer-kind').value = d.customer.kind || 'فرد';
    
    document.getElementById('qh-vehicle-make').value = d.vehicle.make || '';
    this.onMakeInput();
    document.getElementById('qh-vehicle-model').value = d.vehicle.model || '';
    document.getElementById('qh-vehicle-plate').value = d.vehicle.plate || '';
    if (d.vehicle.year) document.getElementById('qh-vehicle-year').value = d.vehicle.year;
    if (d.vehicle.vin) document.getElementById('qh-vehicle-vin').value = d.vehicle.vin;
    if (d.vehicle.color) this.selectColor(d.vehicle.color);

    document.getElementById('smart-recall-card').style.display = 'none';
    this.toast(`تم استيراد وتعبئة بيانات ${d.customer.name} وسيارة ${d.vehicle.make} وتاريخ الصيانة بنجاح! ⚡`, 'success');
  },

  // 18. Creative Feature: 1-Click WhatsApp Dispatcher
  sendWhatsAppInvoice(invoiceNo, phone, customerName, totalSAR) {
    let cleanPhone = (phone || '').replace(/\D/g, '');
    if (cleanPhone.startsWith('05')) cleanPhone = '966' + cleanPhone.slice(1);
    if (!cleanPhone.startsWith('966')) cleanPhone = '966500000000';

    const msg = `مرحباً أستاذ ${customerName || ''}، نرحب بك في مركز برو كار كير لصيانة السيارات ⚙️. تم إصدار فاتورتكم الضريبية رقم #${invoiceNo} بإجمالي ${totalSAR}. نسعد بخدمتكم دائماً ولأي استفسار فريقنا في خدمتكم.`;
    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`, '_blank');
  },

  sendWhatsAppOrder(orderNo, phone, customerName, carInfo, status) {
    let cleanPhone = (phone || '').replace(/\D/g, '');
    if (cleanPhone.startsWith('05')) cleanPhone = '966' + cleanPhone.slice(1);
    if (!cleanPhone.startsWith('966')) cleanPhone = '966500000000';

    const msg = `مرحباً أستاذ ${customerName || ''}، إشعار من مركز برو كار كير لصيانة السيارات ⚙️: تم تحديث حالة أمر العمل #${orderNo} لسيارتكم (${carInfo}) إلى: [${status}]. نحن مستمرون في العناية بسيارتكم بأعلى معايير الجودة!`;
    window.open(`https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(msg)}`, '_blank');
  },

  convertInspectionToOrder(insId) {
    this.navigate('work-orders');
    this.openAddWorkOrderModal();
    this.toast('تم فتح إنشاء أمر العمل بنجاح بناءً على الفحص المختار 📋');
  },

  // 19. Departments (الأقسام ومسارات العمل)
  allDepartments: [],
  async loadDepartments() {
    try {
      const res = await fetch('/api/departments');
      const depts = await res.json();
      this.allDepartments = depts;
      this.renderDepartmentsTable(depts);

      // Populate department dropdowns in templates
      const templDeptSel = document.getElementById('templ-dept');
      if (templDeptSel) {
        templDeptSel.innerHTML = depts.map(d => `<option value="${d.code}">${d.name_ar} (${d.code})</option>`).join('');
      }
    } catch (e) {
      console.error(e);
    }
  },

  renderDepartmentsTable(list) {
    const tbody = document.getElementById('departments-table-body');
    if (!tbody) return;
    tbody.innerHTML = list.map(d => `
      <tr>
        <td>
          <b>${d.name_ar}</b>
          <small style="display:block; color: var(--text-muted);">${d.name_en || ''}</small>
        </td>
        <td><span style="font-family: monospace; font-weight: 700; color: var(--primary);">${d.code}</span></td>
        <td><b>${d.capacity || 4}</b> رافعات / سيارات</td>
        <td><span class="badge ${d.is_active ? 'badge-green' : 'badge-rose'}">${d.is_active ? 'متاح ومفعل' : 'مغلق مؤقتاً'}</span></td>
        <td>
          <button class="icon-btn" style="width: auto; padding: 0.35rem 0.75rem; font-size: 0.8rem; font-weight: 700;" onclick="app.openEditDepartmentModal(${d.id})">تعديل المسار</button>
        </td>
      </tr>
    `).join('');
  },

  openEditDepartmentModal(id) {
    const d = (this.allDepartments || []).find(item => item.id === id);
    if (!d) return;
    document.getElementById('edit-dept-id').value = d.id;
    document.getElementById('edit-dept-name-ar').value = d.name_ar;
    document.getElementById('edit-dept-name-en').value = d.name_en || '';
    document.getElementById('edit-dept-code').value = d.code;
    document.getElementById('edit-dept-capacity').value = d.capacity || 4;
    document.getElementById('edit-dept-active').value = d.is_active ? '1' : '0';
    document.getElementById('edit-department-modal').showModal();
  },

  async saveDepartmentEdit() {
    const id = document.getElementById('edit-dept-id').value;
    const name_ar = document.getElementById('edit-dept-name-ar').value.trim();
    const name_en = document.getElementById('edit-dept-name-en').value.trim();
    const capacity = document.getElementById('edit-dept-capacity').value;
    const is_active = document.getElementById('edit-dept-active').value;

    try {
      const res = await fetch(`/api/departments/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name_ar, name_en, capacity, is_active })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل حفظ المسار');
      this.toast('تم حفظ تعديلات مسار الصيانة بنجاح! 🛠️');
      document.getElementById('edit-department-modal').close();
      await this.loadDepartments();
    } catch (err) {
      alert(err.message);
    }
  },

  filterDepartmentsTable() {
    const q = (document.getElementById('dept-search-input')?.value || '').trim().toLowerCase();
    if (!q) {
      this.renderDepartmentsTable(this.allDepartments);
      return;
    }
    const filtered = this.allDepartments.filter(d => 
      d.name_ar.toLowerCase().includes(q) || 
      (d.name_en && d.name_en.toLowerCase().includes(q)) ||
      d.code.toLowerCase().includes(q)
    );
    this.renderDepartmentsTable(filtered);
  },

  openAddDepartmentModal() {
    document.getElementById('add-department-form').reset();
    document.getElementById('add-department-modal').showModal();
  },

  async saveDepartment() {
    const name_ar = document.getElementById('dept-name-ar').value.trim();
    const name_en = document.getElementById('dept-name-en').value.trim();
    const code = document.getElementById('dept-code').value.trim();
    const capacity = document.getElementById('dept-capacity').value;

    if (!name_ar || !code) {
      this.toast('يرجى كتابة اسم القسم والكود', 'error');
      return;
    }

    try {
      const res = await fetch('/api/departments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name_ar, name_en, code, capacity })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast(`تمت إضافة قسم [${name_ar}] بنجاح! 🏢`, 'success');
      document.getElementById('add-department-modal').close();
      await this.loadDepartments();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  // 20. Service Templates (قوالب وباقات الصيانة)
  allTemplates: [],
  async loadTemplates() {
    try {
      const res = await fetch('/api/templates');
      const templates = await res.json();
      this.allTemplates = templates;
      const tbody = document.getElementById('templates-table-body');
      if (!tbody) return;

      tbody.innerHTML = templates.map(t => {
        let servs = [];
        try { servs = JSON.parse(t.services_json || '[]'); } catch(e){}
        const servsText = servs.length > 0 ? servs.join(' + ') : 'صيانة عامة';

        return `
          <tr>
            <td>
              <b>${t.name_ar}</b>
              <small style="display:block; color: var(--text-muted);">${t.name_en || ''}</small>
            </td>
            <td><span class="badge badge-blue">${t.department_code || 'GEN'}</span></td>
            <td style="color: var(--text-main); font-size: 0.88rem;">${servsText}</td>
            <td style="font-weight: 800; color: var(--primary);">${this.formatSAR(t.estimated_cost_minor)}</td>
            <td>
              <button class="quick-hub-btn" style="padding: 0.35rem 0.85rem; font-size: 0.8rem;" onclick="app.applyTemplateToQuickHub(${t.id})">
                ⚡ تطبيق على الورشة السريعة
              </button>
            </td>
          </tr>
        `;
      }).join('');
    } catch (e) {
      console.error(e);
    }
  },

  openAddTemplateModal() {
    document.getElementById('add-template-form').reset();
    document.getElementById('add-template-modal').showModal();
  },

  async saveTemplate() {
    const name_ar = document.getElementById('templ-name-ar').value.trim();
    const name_en = document.getElementById('templ-name-en').value.trim();
    const department_code = document.getElementById('templ-dept').value;
    const estimated_cost = parseFloat(document.getElementById('templ-cost').value) || 0;
    const servInput = document.getElementById('templ-services').value.trim();
    const services = servInput.split(/[,،\n]+/).map(s => s.trim()).filter(Boolean);

    if (!name_ar || services.length === 0) {
      this.toast('يرجى إدخال اسم القالب والخدمات', 'error');
      return;
    }

    try {
      const res = await fetch('/api/templates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name_ar, name_en, department_code, services, estimated_cost })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast(`تم حفظ باقة الصيانة [${name_ar}] بنجاح! 📑`, 'success');
      document.getElementById('add-template-modal').close();
      await this.loadTemplates();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  applyTemplateToQuickHub(id) {
    const t = this.allTemplates.find(x => x.id === id);
    if (!t) return;
    this.navigate('workshop-quick');

    let servs = [];
    try { servs = JSON.parse(t.services_json || '[]'); } catch(e){}
    const costPerItem = servs.length > 0 ? (t.estimated_cost_minor / 100 / servs.length).toFixed(2) : (t.estimated_cost_minor / 100).toFixed(2);

    const tbody = document.getElementById('qh-line-items-body');
    tbody.innerHTML = '';
    servs.forEach(s => {
      this.addLineItem('خدمة', s, 1, parseFloat(costPerItem));
    });
    this.calcQuickHubTotals();
    this.toast(`تم تطبيق باقة [${t.name_ar}] على نموذج الورشة السريعة بنجاح! ⚡`);
  },

  // 21. Quick Add Customer Modal
  openAddCustomerModal() {
    document.getElementById('add-customer-form').reset();
    document.getElementById('add-customer-modal').showModal();
  },

  async saveQuickCustomer() {
    const name = document.getElementById('c-new-name').value.trim();
    const phone = document.getElementById('c-new-phone').value.trim();
    const kind = document.getElementById('c-new-kind').value;
    const vat = document.getElementById('c-new-vat').value.trim();

    if (!name || !phone) {
      this.toast('يرجى كتابة اسم العميل ورقم الجوال', 'error');
      return;
    }

    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, kind })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      this.toast(`تم حفظ العميل [${name}] بنجاح في قاعدة البيانات! 👤`, 'success');
      document.getElementById('add-customer-modal').close();
      await this.loadCustomers();
      await this.loadDashboardOverview();
    } catch (e) {
      this.toast(e.message, 'error');
    }
  },

  // --- REPORTS & AUDIT LOGS CENTRE ---
  reportsCurrentRange: 'today',
  reportsCustomFrom: null,
  reportsCustomTo: null,
  allReportsLogs: [],

  setReportsRange(range) {
    this.reportsCurrentRange = range;
    this.reportsCustomFrom = null;
    this.reportsCustomTo = null;

    document.querySelectorAll('#rep-preset-buttons .date-filter-btn').forEach(btn => {
      btn.classList.remove('active');
    });
    const activeBtn = document.getElementById(`rf-btn-${range}`);
    if (activeBtn) activeBtn.classList.add('active');

    this.loadReportsData();
  },

  applyCustomReportsRange() {
    const from = document.getElementById('rep-date-from')?.value;
    const to = document.getElementById('rep-date-to')?.value;
    if (!from || !to) {
      this.toast('يرجى تحديد تاريخ البداية والنهاية');
      return;
    }
    this.reportsCurrentRange = 'custom';
    this.reportsCustomFrom = from;
    this.reportsCustomTo = to;

    document.querySelectorAll('#rep-preset-buttons .date-filter-btn').forEach(btn => {
      btn.classList.remove('active');
    });

    this.loadReportsData();
  },

  async loadReportsData() {
    try {
      let url = `/api/reports/audit-logs?range=${this.reportsCurrentRange}`;
      if (this.reportsCurrentRange === 'custom' && this.reportsCustomFrom && this.reportsCustomTo) {
        url += `&from=${encodeURIComponent(this.reportsCustomFrom)}&to=${encodeURIComponent(this.reportsCustomTo)}`;
      }

      const res = await fetch(url);
      const data = await res.json();
      if (!res.ok) return;

      const m = data.metrics || {};
      const formatNum = (minor) => ((minor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      const isEn = this.currentLang === 'en';
      const curr = isEn ? ' SAR' : ' ر.س';

      const elRev = document.getElementById('rep-total-rev');
      if (elRev) elRev.innerHTML = `${formatNum(m.totalRevenueMinor)} <small>${isEn ? 'SAR' : 'ر.س'}</small>`;

      const elCount = document.getElementById('rep-invoices-count');
      if (elCount) elCount.textContent = (m.invoicesCount || 0).toLocaleString();

      const elExp = document.getElementById('rep-expenses-total');
      if (elExp) elExp.innerHTML = `${formatNum(m.totalExpensesMinor)} <small>${isEn ? 'SAR' : 'ر.س'}</small>`;

      const elNet = document.getElementById('rep-net-profit');
      if (elNet) {
        const net = m.netProfitMinor || 0;
        elNet.innerHTML = `${formatNum(net)} <small>${isEn ? 'SAR' : 'ر.س'}</small>`;
        elNet.style.color = net >= 0 ? '#10b981' : '#ef4444';
      }

      this.allReportsLogs = data.logs || [];
      const badge = document.getElementById('rep-logs-count-badge');
      if (badge) badge.textContent = isEn ? `${this.allReportsLogs.length} Records` : `${this.allReportsLogs.length} حركة`;

      this.renderReportsLogs(this.allReportsLogs);
    } catch (e) {
      console.error('loadReportsData error:', e);
    }
  },

  renderReportsLogs(logs) {
    const tbody = document.getElementById('rep-logs-tbody');
    if (!tbody) return;
    const isEn = this.currentLang === 'en';
    const curr = isEn ? ' SAR' : ' ر.س';

    if (!logs || logs.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 2.5rem; color: var(--text-muted); font-weight: 600;">
            📅 ${isEn ? 'No operations or transactions recorded for this period' : 'لا توجد عمليات أو حركات مالية مسجلة لهذه الفترة المحددة'}
          </td>
        </tr>
      `;
      return;
    }

    const typeMapping = {
      'فاتورة صيانة': isEn ? 'Maintenance Invoice' : 'فاتورة صيانة',
      'فاتورة شراء': isEn ? 'Purchase Invoice' : 'فاتورة شراء',
      'سند صرف': isEn ? 'Expense Voucher' : 'سند صرف',
      'invoice': isEn ? 'Maintenance Invoice' : 'فاتورة صيانة',
      'purchase': isEn ? 'Purchase Invoice' : 'فاتورة شراء',
      'expense': isEn ? 'Expense Voucher' : 'سند صرف'
    };

    const statusMapping = {
      'مدفوعة': isEn ? 'Paid' : 'مدفوعة',
      'مسدد': isEn ? 'Settled' : 'مسدد',
      'مكتمل': isEn ? 'Completed' : 'مكتمل',
      'معلق': isEn ? 'Pending' : 'معلق',
      'آجل': isEn ? 'Credit' : 'آجل'
    };

    tbody.innerHTML = logs.map(item => {
      let badgeClass = 'badge-blue';
      if (item.log_type === 'expense') badgeClass = 'badge-rose';
      if (item.log_type === 'purchase') badgeClass = 'badge-orange';

      const typeDisplay = typeMapping[item.type_ar] || typeMapping[item.log_type] || item.type_ar || item.log_type;
      const statusDisplay = statusMapping[item.status] || item.status || (isEn ? 'Completed' : 'مكتمل');
      const amountFormatted = ((item.total_minor || 0) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

      return `
        <tr>
          <td style="font-size: 0.85rem; font-weight: 600; color: var(--text-muted);">${item.date || '-'}</td>
          <td><span class="badge ${badgeClass}">${typeDisplay}</span></td>
          <td><b style="font-family: monospace; font-size: 0.9rem; color: var(--text-main);">${item.invoice_no || '-'}</b></td>
          <td style="font-weight: 700; color: var(--text-main); font-size: 0.92rem;">${item.party_name || '-'}</td>
          <td><b style="color: var(--text-main); font-size: 0.95rem;">${amountFormatted} <small>${curr.trim()}</small></b></td>
          <td><span class="badge ${item.status === 'مدفوعة' || item.status === 'مسدد' || item.status === 'Paid' ? 'badge-green' : 'badge-gray'}">${statusDisplay}</span></td>
        </tr>
      `;
    }).join('');
  },

  filterReportsLogs() {
    const q = (document.getElementById('rep-logs-search')?.value || '').trim().toLowerCase();
    if (!q) {
      this.renderReportsLogs(this.allReportsLogs);
      return;
    }
    const filtered = this.allReportsLogs.filter(l => 
      (l.invoice_no && l.invoice_no.toLowerCase().includes(q)) ||
      (l.party_name && l.party_name.toLowerCase().includes(q)) ||
      (l.type_ar && l.type_ar.toLowerCase().includes(q))
    );
    this.renderReportsLogs(filtered);
  }
};

window.addEventListener('DOMContentLoaded', () => (window.pccAuthReady || Promise.resolve()).then(() => app.init()));
