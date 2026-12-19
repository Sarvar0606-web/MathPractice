// MathBot Mini App — frontend logikasi (vanilla JS, SPA)

const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
if (tg) {
  tg.ready();
  tg.expand();
}

const INIT_DATA = tg ? tg.initData : "";

const appEl = document.getElementById("app");

const OP_EMOJI = {
  mixed_exam: "🎯", mistake_review: "🔁",
  add: "➕", sub: "➖", mul: "✖️", div: "➗", compare: "⚖️",
  frac_compare: "⚖️", frac_simplify: "↓", frac_add: "➕", frac_sub: "➖",
  frac_mul: "✖️", frac_div: "➗", frac_mixed: "🔄", frac_decimal: "🔢",
  percent_of: "💯", percent_find_whole: "🔎", percent_increase: "📈",
  percent_discount: "🏷️", percent_profit_loss: "⚖️", percent_successive: "🔁",
  algebra_equation: "🟰", algebra_inequality: "🔀", algebra_expand: "🧩",
  algebra_simplify: "✨", algebra_exponent: "🔟", algebra_root: "√",
  algebra_system: "🔗",
  geo_perimeter: "📏", geo_area: "🟩", geo_volume: "📦", geo_triangle: "🔺",
  geo_quad: "🔷", geo_circle: "⭕", geo_pythagoras: "📐", geo_angles: "∠",
  arith_order: "🧮", arith_remainder: "➗", arith_negative: "➖", frac_basic: "🍰",
  func_linear: "📈", func_quadratic: "🌐", func_graph: "🗺️", func_value: "🔣",
  func_zeros: "0️⃣",
  stat_mean: "📊", stat_median: "🎚️", stat_mode: "🏆", stat_probability: "🎲",
  stat_combinatorics: "🔢",
  logic_sequence: "🔢", logic_odd_one_out: "🧐", logic_age: "👤", logic_comparison: "⚖️",
  prim_count: "🍎", prim_add_sub: "➕", prim_mul_table: "✖️", prim_compare: "🐊",
  prim_clock: "🕒", prim_word: "📖", prim_shapes: "🔺", prim_sequence: "🐾",
};

// ---------- Boshlang'ich sinflar uchun umumiy ma'lumotlar ----------
// Indekslar backend (logic/primary_questions.py) bilan bir xil bo'lishi shart.
const PRIMARY_EMOJIS = ["🍎", "⭐", "🎈", "🐟", "🌸", "🚗", "🍬", "⚽", "🐥", "📚"];
const PRIMARY_SHAPES = ["circle", "triangle", "square", "rectangle", "pentagon", "hexagon"];
const PRIMARY_NAMES = ["Ali", "Malika", "Sardor", "Nodira"];
// Savoli katta harflar bilan, markazda ko'rsatiladigan (misol ko'rinishidagi) amallar
const KID_EXPR_OPS = new Set(["prim_add_sub", "prim_mul_table", "prim_compare", "prim_sequence"]);

const SUPERSCRIPT_DIGITS = { 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
function superscript(n) {
  return String(n).split("").map((d) => SUPERSCRIPT_DIGITS[d] !== undefined ? SUPERSCRIPT_DIGITS[d] : d).join("");
}

// ---------- Funksiyalar uchun til-neytral polinom formatlash ----------
function formatPolyTerm(value, suffix) {
  if (suffix === "") return String(Math.abs(value));
  const mag = Math.abs(value);
  return mag === 1 ? suffix : `${mag}${suffix}`;
}

function formatQuadraticExpr(a, b, c) {
  const terms = [];
  if (a !== 0) terms.push({ v: a, suf: "x²" });
  if (b !== 0) terms.push({ v: b, suf: "x" });
  if (c !== 0 || terms.length === 0) terms.push({ v: c, suf: "" });
  let out = "";
  terms.forEach((term, i) => {
    const body = formatPolyTerm(term.v, term.suf);
    if (i === 0) out += term.v < 0 ? `-${body}` : body;
    else out += term.v < 0 ? ` - ${body}` : ` + ${body}`;
  });
  return out;
}

function formatLinearExpr(k, b) {
  return formatQuadraticExpr(0, k, b);
}

// Bu amallarning javob variantlari bitta belgi/qisqa satr (masalan "<", ">", "=")
// bo'lgani uchun javob tugmalarida kattaroq shrift ishlatiladi.
const BIG_CHOICE_OPS = new Set(["compare", "frac_compare", "prim_compare"]);

// Bular to'liq gap (masala) shaklida so'raladi — matn kichikroq va chapga
// tekislangan holda ko'rsatiladi.
const WORD_PROBLEM_OPS = new Set([
  "percent_of", "percent_find_whole", "percent_increase",
  "percent_discount", "percent_profit_loss", "percent_successive",
  "geo_perimeter", "geo_area", "geo_volume", "geo_triangle",
  "geo_quad", "geo_circle", "geo_pythagoras", "geo_angles",
  "frac_basic",
  "func_linear", "func_quadratic", "func_graph", "func_value", "func_zeros",
  "stat_mean", "stat_median", "stat_mode", "stat_probability", "stat_combinatorics",
  "logic_age", "logic_comparison",
  "prim_count", "prim_clock", "prim_word", "prim_shapes",
]);

// "= ?" qo'shilmaydigan amallar (natija emas, aylantirish/qisqartirish so'raladi,
// javob solishtirish belgisi bo'ladi, yoki savol allaqachon "?" bilan tugaydi)
const NO_SUFFIX_OPS = new Set([
  "compare", "frac_compare", "frac_simplify", "frac_mixed", "frac_decimal",
  ...WORD_PROBLEM_OPS,
]);

// ============================================================
// TIL (i18n)
// ============================================================

const LANGS = ["uz", "ru", "en"];
const LANG_META = {
  uz: { flag: "🇺🇿", name: "O'zbekcha" },
  ru: { flag: "🇷🇺", name: "Русский" },
  en: { flag: "🇬🇧", name: "English" },
};
const LANG_STORAGE_KEY = "mathbot_lang";

let LANG = "uz";

// ============================================================
// TEMA (yorug' / tungi / tizim bo'yicha)
// ============================================================

const THEMES = ["auto", "light", "dark"];
const THEME_META = { auto: "🌓", light: "☀️", dark: "🌙" };
const THEME_STORAGE_KEY = "mathbot_theme";

function loadStoredTheme() {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return THEMES.includes(v) ? v : "auto";
  } catch (e) {
    return "auto";
  }
}

function storeTheme(theme) {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch (e) {}
}

// "auto" (tizim bo'yicha) tanlanganda qaysi tema ishlatilishini aniqlaydi:
// avval Telegram'ning o'z sxemasi (tg.colorScheme), u bo'lmasa brauzer/tizim
// sozlamasi (prefers-color-scheme).
function resolveTheme(theme) {
  if (theme === "light" || theme === "dark") return theme;
  if (tg && (tg.colorScheme === "dark" || tg.colorScheme === "light")) return tg.colorScheme;
  return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function applyTheme(theme) {
  // <html data-theme> DOIM aniq "light" yoki "dark" bo'ladi — CSS'dagi
  // barcha ranglar faqat shu atributga bog'liq (Telegram ranglari
  // aralashib, oq fonda oq matn chiqib qolmasligi uchun).
  const effective = resolveTheme(theme);
  document.documentElement.setAttribute("data-theme", effective);

  // Telegram'ning yuqori paneli va fonini ham ilova temasiga moslaymiz.
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  if (tg && bg) {
    try { tg.setHeaderColor && tg.setHeaderColor(bg); } catch (e) {}
    try { tg.setBackgroundColor && tg.setBackgroundColor(bg); } catch (e) {}
    try { tg.setBottomBarColor && tg.setBottomBarColor(bg); } catch (e) {}
  }
}

let THEME = loadStoredTheme();
applyTheme(THEME);

// "Tizim bo'yicha" rejimida Telegram yoki telefon temasi o'zgarsa —
// ilova ham darhol moslashadi.
if (tg && tg.onEvent) {
  tg.onEvent("themeChanged", () => { if (THEME === "auto") applyTheme(THEME); });
}
if (window.matchMedia) {
  const mq = window.matchMedia("(prefers-color-scheme: dark)");
  const onMq = () => { if (THEME === "auto") applyTheme(THEME); };
  if (mq.addEventListener) mq.addEventListener("change", onMq);
  else if (mq.addListener) mq.addListener(onMq);
}

function setTheme(theme) {
  THEME = theme;
  storeTheme(theme);
  applyTheme(theme);
}

const I18N = {
  uz: {
    genericError: "Xatolik yuz berdi",
    errors: {
      task_already_done: "Bu topshiriq allaqachon bajarilgan",
      task_not_found: "Topshiriq topilmadi",
      not_super_admin: "Faqat bosh admin uchun",
      invalid_task_items: "Topshiriqlar soni noto'g'ri (1–10)",
      user_not_found: "Foydalanuvchi topilmadi",
      invalid_birthdate: "Tug'ilgan sana noto'g'ri",
      missing_name_fields: "Ism, familiya va otasining ismini to'ldiring",
      invalid_birth_year: "Tug'ilgan yil noto'g'ri",
      invalid_birth_month: "Tug'ilgan oy noto'g'ri",
      invalid_birth_day: "Tug'ilgan kun noto'g'ri",
      invalid_language: "Noto'g'ri til",
      invalid_grade: "Sinf noto'g'ri",
      not_registered: "Avval ro'yxatdan o'ting",
      invalid_operation: "Noto'g'ri amal turi",
      invalid_params: "Noto'g'ri parametrlar",
      invalid_digits: "Noto'g'ri xonalar soni",
      invalid_time: "Noto'g'ri vaqt",
      test_not_found: "Test topilmadi",
      invalid_question_id: "Noto'g'ri savol ID",
      question_not_found: "Savol topilmadi",
      not_your_test: "Bu sizning testingiz emas",
      already_answered: "Bu savolga allaqachon javob berilgan",
      access_denied: "Ruxsat yo'q",
      admin_only: "Faqat admin uchun",
      user_not_found: "Foydalanuvchi topilmadi",
      not_enough_mistakes: "Hali xatolar tarixi yetarli emas — avval bir nechta test yeching",
      invalid_section: "Noto'g'ri bo'lim",
      certificate_not_available: "Sertifikat uchun hali yetarli natija yo'q",
      empty_broadcast_message: "Xabar matni bo'sh bo'lmasligi kerak",
      broadcast_message_too_long: "Xabar juda uzun",
      missing_group_name: "Guruh nomini kiriting",
      group_name_too_long: "Guruh nomi juda uzun",
      missing_join_code: "Qo'shilish kodini kiriting",
      group_not_found: "Bunday kod bilan guruh topilmadi",
      super_admin_no_group: "Bosh admin guruhlarda ishtirok etmaydi",
      question_not_answered: "Avval shu savolga javob bering",
      not_group_owner: "Faqat guruh egasi uy vazifasi bera oladi",
      invalid_question_count: "Savollar soni noto'g'ri",
      homework_not_found: "Uy vazifasi topilmadi",
      duel_not_found: "Bunday kod bilan duel topilmadi",
      duel_own: "O'zingiz yaratgan duelga qo'shila olmaysiz",
      duel_already_taken: "Bu duelga boshqa raqib allaqachon qo'shilgan",
      super_admin_only: "Bu amal faqat bosh admin uchun",
      reset_confirm_mismatch: "Tasdiqlash so'zi noto'g'ri",
      cannot_delete_self: "O'zingizni o'chira olmaysiz",
      cannot_delete_admin: "Boshqa adminni faqat bosh admin o'chira oladi",
      no_file: "Fayl yuborilmadi",
      invalid_image: "Fayl rasm (PNG) emas",
      icon_too_large: "Fayl hajmi 5 MB dan oshmasligi kerak",
      invalid_icon_slot: "Noma'lum ikonka joyi",
      icon_not_set: "Bu joy uchun moslashtirilgan ikonka topilmadi",
    },
    loading: "Yuklanmoqda...",
    openInTelegram: "Iltimos, botni Telegram ichida oching.",
    chooseLanguageTitle: "Tilni tanlang",
    chooseLanguageSubtitle: "Ilova tilini tanlang",
    chooseThemeTitle: "Temani tanlang",
    theme_auto: "Tizim bo'yicha",
    theme_light: "Yorug'",
    theme_dark: "Tungi",
    registerTitle: "Ro'yxatdan o'tish",
    registerSubtitle: "Testlarni boshlashdan oldin ma'lumotlaringizni kiriting",
    firstNameLabel: "Ism",
    firstNamePlaceholder: "Ismingiz",
    lastNameLabel: "Familiya",
    lastNamePlaceholder: "Familiyangiz",
    fatherNameLabel: "Otasining ismi (Sharif)",
    fatherNamePlaceholder: "Otangizning ismi",
    dayLabel: "Kun",
    monthLabel: "Oy",
    yearLabel: "Yil",
    fillAllFields: "Iltimos, barcha maydonlarni to'ldiring.",
    continueBtn: "Davom etish",
    mainGreeting: (name) => `Salom, ${name} 👋`,
    mainSubtitle: "Nima bilan shug'ullanamiz?",
    homeHello: "Salom,",
    heroPoints: "Reyting ballari",
    heroAccuracy: "O'rtacha aniqlik",
    quickActionsTitle: "Tezkor amallar",
    gradeChip: (n) => `🎓 ${n}-sinf`,
    gradeChipOther: "🎓 Sinf: —",
    gradeChipEmpty: "🎓 Sinfni tanlang",
    gradeAskTitle: "Nechanchi sinfda o'qiysan?",
    gradeAskSub: "Mashqlar va darajalarni sinfingga moslaymiz",
    gradeOther: "Maktab o'quvchisi emasman",
    gradeScreenTitle: "Mening sinfim",
    gradeScreenSub: "Sinfni istalgan vaqtda o'zgartirish mumkin",
    gradeBtn: (n) => `${n}-sinf`,
    kidPracticeTitle: (n) => `📚 ${n}-sinf mashqlari`,
    topicsTitle: "Mavzular",
    navHome: "Asosiy",
    navResults: "Natijalar",
    navStats: "Statistika",
    navRating: "Reyting",
    qaExam: "Imtihon",
    qaDuel: "Duel",
    qaGroups: "Guruhlar",
    qaMistakes: "Xatolar",
    heroStreak: (n) => `${n} kun`,
    heroRank: (n) => `${n}-o'rin`,
    mixedExamTitle: "Aralash / DTM imtihon",
    mixedExamDesc: "Turli mavzulardan aralash savollar — DTM uslubida",
    mixedExamTimeSubtitle: "Har bir savol uchun vaqtni tanlang",
    mistakeReviewTitle: "Xatolarni qayta ko'rish",
    mistakeReviewDesc: "Ko'proq xato qilgan mavzularingiz bo'yicha maxsus test",
    mistakeReviewTimeSubtitle: "Har bir savol uchun vaqtni tanlang",
    groupsTitle: "Guruhlar",
    groupsDesc: "Sinf yoki do'stlar guruhini yarating, uy vazifasi bering",
    createGroupBtn: "➕ Guruh yaratish",
    joinGroupBtn: "🔑 Guruhga qo'shilish",
    groupMemberCount: (n) => `${n} a'zo`,
    groupOwnerBadge: "sizniki",
    noGroupsYet: "Hali guruhingiz yo'q",
    groupNamePlaceholder: "Guruh nomi (masalan: 5-A sinf)",
    joinCodePlaceholder: "Kod (masalan: AB12CD)",
    groupDetailTitle: "Guruh",
    joinCodeLabel: "Qo'shilish kodi (a'zolarga ulashing)",
    groupMembersTitle: "A'zolar (to'g'ri javoblar bo'yicha)",
    groupHomeworkTitle: "Uy vazifalari",
    newHomeworkBtn: "➕ Uy vazifasi berish",
    noHomeworkYet: "Hali uy vazifasi yo'q",
    homeworkCompletionCount: (done, total) => `${done}/${total} a'zo bajardi`,
    homeworkDoneLabel: (c, t2) => `Bajarildi: ${c}/${t2} to'g'ri`,
    homeworkStartBtn: "▶️ Boshlash",
    homeworkOperationLabel: "Amal turi",
    homeworkLevelLabel: "Daraja",
    homeworkTimeLabel: "Vaqt (har bir savol uchun)",
    homeworkCountLabel: "Savollar soni",
    homeworkAssignBtn: "Uy vazifasi berish",
    duelTitle: "Do'stni chaqirish",
    duelDesc: "Do'stingiz bilan bir xil savollarga javob bering va natijalarni solishtiring",
    duelNewBtn: "🆕 Yangi duel yaratish",
    duelJoinBtn: "🔑 Kodni kiritish",
    duelCreateBtn: "Duel yaratish va boshlash",
    duelCreatedAlert: (code) => `Duel yaratildi! Do'stingizga shu kodni yuboring: ${code}`,
    duelResultTitle: "Duel natijasi",
    duelResultBtn: "🤝 Duel natijasini ko'rish",
    duelYou: "Siz",
    duelNotFinished: "hali tugatmadi",
    duelWaitingForFriend: "Do'stingiz hali qo'shilmadi",
    duelYouWon: "🎉 Siz yutdingiz!",
    duelYouLost: "😔 Siz yutqazdingiz",
    duelTie: "🤝 Durrang!",
    duelWaitingMsg: "Do'stingiz hali tugatmagan — natija tayyor bo'lganda qayta tekshiring",
    duelRefreshBtn: "🔄 Qayta tekshirish",
    myResultsTitle: "Natijalarim",
    myResultsDesc: "Yechilgan testlar tarixi",
    adminPanelTitle: "Admin panel",
    adminPanelDesc: "Barcha foydalanuvchilar natijalari",
    chooseOperationSubtitle: "Amal turini tanlang",
    chooseLevelSubtitle: "Murakkablik darajasini tanlang",
    chooseDigitsSubtitle: "Sonlar xonasini tanlang",
    chooseTimeSubtitle: (label) => `${label} — har bir savol uchun vaqtni tanlang`,
    finishTestBtn: "🏁 Testni tugatish",
    finishModalTitle: "Testni yakunlaysizmi?",
    finishModalBody: (answered, total) => `Hozirgacha ${answered} / ${total} savolga javob berdingiz. Qolgan savollar hisoblanmaydi.`,
    finishModalCancel: "Davom etish",
    finishModalConfirm: "🏁 Ha, tugatish",
    confirmModalTitle: (choice) => `Javobingiz: ${choice}`,
    confirmModalBody: "Tasdiqlaysizmi yoki qayta o'ylab ko'rasizmi?",
    rethinkBtn: "🔄 Qayta o'ylash",
    confirmBtn: "✅ Tasdiqlash",
    timedOutFeedback: (correct) => `⏰ Vaqt tugadi — javob berolmadingiz. To'g'ri javob: ${correct}`,
    correctFeedback: "✅ To'g'ri!",
    wrongFeedback: (chosen, correct) => `❌ Xato. Siz tanladingiz: ${chosen}. To'g'ri javob: ${correct}`,
    progressLine: (answered, total) => `${answered} / ${total} savol`,
    testFinishedTitle: "Test yakunlandi! 🎉",
    summaryEarly: (total, answered, correct, wrong) => `${total} tadan <b>${answered}</b> tasiga javob berdingiz — shundan <b>${correct}</b> ta to'g'ri, <b>${wrong}</b> ta noto'g'ri`,
    summaryFull: (total, correct, wrong) => `${total} tadan <b>${correct}</b> ta to'g'ri, <b>${wrong}</b> ta noto'g'ri`,
    detailBtn: "Batafsil ko'rish",
    homeBtn: "Bosh menyu",
    noTestsYet: "Hozircha testlar yo'q",
    errorTitle: "Xatolik",
    userTestsTitle: (name) => `${name} testlari`,
    noAnswer: "Javob berilmagan",
    timeoutLine: (correct) => `⏰ Vaqt tugadi — to'g'ri javob: ${correct}`,
    questionTimeTaken: (val) => `⏱ Javob vaqti: ${val}`,
    yourAnswerCorrect: (val) => `Javobingiz: ${val} ✔`,
    yourAnswerWrong: (chosen, correct) => `Javobingiz: ${chosen} — to'g'risi: ${correct}`,
    resultSummary: (total, correct, wrong) => `${total} tadan <b>${correct}</b> to'g'ri, <b>${wrong}</b> noto'g'ri`,
    noUsersYet: "Hozircha foydalanuvchilar yo'q",
    noUsername: "username yo'q",
    testsCountSuffix: (n) => `${n} ta test`,
    levelLabel: (d) => `${d}-daraja`,
    gradeLabel: (d) => `${d}-sinf`,
    adminTasksBtn: "📋 Topshiriqlar",
    tasksTitle: "Topshiriqlar",
    tasksAdminDesc: "Berilgan topshiriqlar va natijalar",
    newTaskBtn: "➕ Yangi topshiriq",
    adminHomeworkBtn: "📚 Uy vazifalari",
    allHomeworkTitle: "Barcha uy vazifalari",
    noHomeworkAll: "Hali hech bir guruhda uy vazifasi yo'q",
    homeworkDeleteConfirm: "Bu uy vazifasi o'chirilsinmi? O'quvchilarning bajargan testlari natijalarida qoladi.",
    hwGroupLine: (g, owner) => `👥 ${g} · 👤 ${owner}`,
    hwDoneOf: (d, n) => `✅ ${d}/${n} bajardi`,
    newTaskTitle: "Yangi topshiriq",
    taskUserLabel: "Kimga",
    taskChooseUser: "— Foydalanuvchini tanlang —",
    taskItemsLabel: "Testlar",
    taskSectionLabel: "Bo'lim",
    taskOperationLabel: "Mashq turi",
    taskLevelLabel: "Daraja",
    taskCountLabel: "Savollar soni",
    taskTimeLabel: "Har bir savolga vaqt",
    taskAddItemBtn: "➕ Ro'yxatga qo'shish",
    taskNoteLabel: "Izoh (ixtiyoriy)",
    taskNotePlaceholder: "Masalan: ertagacha bajaring",
    taskSendBtn: "📨 Yuborish",
    taskItemsEmpty: "Hali test qo'shilmadi. Yuqoridan tanlab, «Ro'yxatga qo'shish»ni bosing.",
    taskNeedUser: "Foydalanuvchini tanlang",
    taskNeedItems: "Kamida bitta test qo'shing",
    taskPending: "⏳ Bajarilmagan",
    taskStartBtn: "▶️ Boshlash",
    myTasksTitle: "Topshiriqlarim",
    myTasksDesc: "Admin bergan topshiriqlar",
    taskBannerSub: "Bajarish uchun bosing",
    noTasks: "Hozircha topshiriq yo'q 🎉",
    noTasksAdmin: "Hali topshiriq berilmagan",
    taskDeleteConfirm: "Bu topshiriq o'chirilsinmi?",
    taskFilterAll: "Hamma foydalanuvchilar",
    taskDoneLabel: "Bajarildi",
    taskBanner: (n) => `Sizga ${n} ta topshiriq berildi`,
    taskSentOk: (n, notified) => `✅ ${n} ta topshiriq yuborildi.${notified ? " Foydalanuvchiga bot orqali xabar ketdi." : " (Bot xabari yetkazilmadi — foydalanuvchi botni bloklagan bo'lishi mumkin.)"}`,
    taskQuestionsTime: (n, tl) => `${n} ta savol · ${tl}`,
    taskStatsLine: (done, total) => `Bajarilgan: ${done} / ${total}`,
    taskScore: (c, total, pct) => `${c}/${total} · ${pct}%`,
    chooseGradeSubtitle: "Nechanchi sinfda o'qiysan?",
    shapeNames: { circle: "Doira", triangle: "Uchburchak", square: "Kvadrat", rectangle: "To'g'ri to'rtburchak", pentagon: "Beshburchak", hexagon: "Oltiburchak" },
    primaryHints: {
      prim_count: "Qatorlab sana: har bir qatordagilarni qo'shib chiq.",
      prim_add_sub: "Barmoqlaringda yoki sonlar chizig'ida sanab ko'r.",
      prim_mul_table: "Ko'paytirish — bir xil sonni bir necha marta qo'shish: 3 × 4 = 3 + 3 + 3 + 3.",
      prim_compare: "Avval ikkala tomonni hisobla. Timsoh og'zi doim kattaroq son tomonga ochiladi 🐊",
      prim_clock: "Qisqa strelka — soatni, uzun strelka — daqiqani ko'rsatadi.",
      prim_word: "Masalani diqqat bilan o'qi: ko'paydimi yoki kamaydimi?",
      prim_shapes: "Burchaklarni (uchlarni) barmog'ing bilan sanab chiq.",
      prim_sequence: "Qo'shni sonlar orasidagi farqni top.",
    },
    starsTitle: ["Yana bir urinib ko'r! 💪", "Yaxshi! 👍", "Zo'r! 🎉", "Barakalla! 🏆"],
    digitLabel: (d) => `${d} xonali`,
    operations: {
      prim_count: "Sanash", prim_add_sub: "Qo'shish va ayirish", prim_mul_table: "Ko'paytirish jadvali",
      prim_compare: "Katta-kichik", prim_clock: "Soat", prim_word: "Matnli masalalar",
      prim_shapes: "Shakllar", prim_sequence: "Ketma-ketlik",
      mixed_exam: "Aralash / DTM imtihon", mistake_review: "Xatolarni qayta ko'rish",
      add: "Qo'shish", sub: "Ayirish", mul: "Ko'paytirish", div: "Bo'lish", compare: "Solishtirish",
      arith_order: "Amal tartibi", arith_remainder: "Qoldiqli bo'lish", arith_negative: "Manfiy sonlar",
      frac_compare: "Solishtirish", frac_simplify: "Qisqartirish", frac_add: "Qo'shish",
      frac_sub: "Ayirish", frac_mul: "Ko'paytirish", frac_div: "Bo'lish",
      frac_mixed: "Aralash kasr", frac_decimal: "O'nli kasr", frac_basic: "Oddiy kasr",
      percent_of: "Sonning foizini topish", percent_find_whole: "Foiz bo'yicha sonni topish",
      percent_increase: "Narx oshishi", percent_discount: "Chegirma",
      percent_profit_loss: "Foyda/zarar", percent_successive: "Ketma-ket foiz o'zgarishi",
      algebra_equation: "Tenglama", algebra_inequality: "Tengsizlik", algebra_expand: "Qavs ochish",
      algebra_simplify: "Soddalashtirish", algebra_exponent: "Darajalar", algebra_root: "Ildizlar",
      algebra_system: "Sistemalar",
      geo_perimeter: "Perimetr", geo_area: "Yuza", geo_volume: "Hajm", geo_triangle: "Uchburchak",
      geo_quad: "To'rtburchak", geo_circle: "Aylana", geo_pythagoras: "Pifagor teoremasi",
      geo_angles: "Burchaklar",
      func_linear: "Chiziqli funksiya", func_quadratic: "Kvadrat funksiya", func_graph: "Grafik",
      func_value: "Funksiya qiymatini topish", func_zeros: "Nol nuqtalar",
      stat_mean: "O'rtacha qiymat", stat_median: "Mediana", stat_mode: "Moda",
      stat_probability: "Ehtimollik", stat_combinatorics: "Kombinatorika",
      logic_sequence: "Ketma-ketlik", logic_odd_one_out: "Ortiqchasini toping",
      logic_age: "Yosh masalalari", logic_comparison: "Taqqoslash",
    },
    sections: {
      primary: { label: "Boshlang'ich sinflar", desc: "1–4-sinf: sanash, soat, jadval, matnli masalalar" },
      arithmetic: { label: "Arifmetika", desc: "Qo'shish, ayirish, ko'paytirish, bo'lish, solishtirish" },
      fractions: { label: "Kasrlar", desc: "Kasrlar ustida amallar" },
      percent: { label: "Foizlar", desc: "Foizlar bilan bog'liq masalalar" },
      algebra: { label: "Algebra", desc: "Tenglama, tengsizlik, ifodalar bilan ishlash" },
      geometry: { label: "Geometriya", desc: "Perimetr, yuza, hajm va boshqa masalalar" },
      functions: { label: "Funksiyalar", desc: "Chiziqli va kvadrat funksiyalar bilan ishlash" },
      statistics: { label: "Ehtimollik va statistika", desc: "O'rtacha qiymat, mediana, ehtimollik va boshqalar" },
      logic: { label: "Mantiqiy masalalar", desc: "Ketma-ketlik, ortiqchasini topish, yosh va taqqoslash masalalari" },
    },
    sectionCardDesc: {
      primary: "1–4-sinf uchun",
      fractions: "Kasrlar ustida", percent: "Foizlar ustida",
      algebra: "Algebraik ifodalar ustida", geometry: "Geometrik masalalar ustida",
      functions: "Funksiyalar ustida", statistics: "Ehtimollik va statistika ustida",
      logic: "Mantiqiy fikrlash ustida",
      default: "1–5 xonali sonlar ustida",
    },
    timeOptions: { 30: "30 soniya", 60: "1 daqiqa", 120: "2 daqiqa", 180: "3 daqiqa", 300: "5 daqiqa", 0: "Vaqtsiz" },
    instructions: {
      prim_add_sub: "Hisobla:",
      prim_mul_table: "Hisobla:",
      prim_compare: "Qaysi belgi to'g'ri: <, > yoki = ?",
      prim_sequence: "Qaysi son yashiringan?",
      frac_simplify: "Kasrni qisqartiring:",
      frac_mixed: "Aralash songa aylantiring:",
      frac_decimal: "O'nli kasrga aylantiring:",
      logic_sequence: "Ketma-ketlikni davom ettiring:",
      logic_odd_one_out: "Ortiqcha sonni toping:",
    },
    profitLossWords: { profit: "foyda", loss: "zarar" },
    remainderWord: "qoldiq",
    sentences: {
      prim_count: (q) => `Rasmda nechta ${PRIMARY_EMOJIS[q.extra[0]]} bor? Sanab ko'r!`,
      prim_clock: () => "Soat necha bo'ldi?",
      prim_shapes: (q) => q.a === 0 ? "Bu qanday shakl?"
        : q.a === 1 ? "Bu shaklning nechta burchagi bor?"
        : `Shaklning har bir tomoni <b>${q.c} sm</b>. Perimetri necha sm?`,
      prim_word: (q) => {
        const e = PRIMARY_EMOJIS[q.c] || "🍎";
        const n = PRIMARY_NAMES[q.c % 4];
        switch (q.d) {
          case 0: return `${n}da <b>${q.a}</b> ta ${e} bor edi. Unga yana <b>${q.b}</b> ta ${e} berishdi. Endi nechta ${e} bo'ldi?`;
          case 1: return `Savatda <b>${q.a}</b> ta ${e} bor edi. Shundan <b>${q.b}</b> tasini olishdi. Nechta ${e} qoldi?`;
          case 2: return `Har bir qutida <b>${q.a}</b> ta ${e} bor. <b>${q.b}</b> ta qutida jami nechta ${e} bor?`;
          case 3: return `<b>${q.a}</b> ta ${e}ni <b>${q.b}</b> ta bolaga teng bo'lishdi. Har biriga nechta ${e} tegdi?`;
          case 4: return `${n} do'kondan daftar (<b>${q.a}</b> so'm) va ruchka (<b>${q.b}</b> so'm) oldi. Hammasi bo'lib necha so'm to'ladi?`;
          default: return `${n}da <b>${q.a}</b> so'm bor edi. U <b>${q.b}</b> so'mlik kitob oldi. Necha so'm qoldi?`;
        }
      },
      frac_basic: (q) => `Butun narsa <b>${q.b}</b> ta teng bo'lakka bo'lingan, shundan <b>${q.a}</b> tasi olingan. Bu qanday kasr bilan ifodalanadi?`,
      func_linear: (q) => `y = ${formatLinearExpr(q.a, q.b)} funksiyasida x = ${q.c} bo'lganda, y ning qiymatini toping.`,
      func_quadratic: (q) => `y = ${formatQuadraticExpr(q.a, q.b, q.c)} funksiyasida x = ${q.d} bo'lganda, y ning qiymatini toping.`,
      func_graph: (q) => `y = ${formatLinearExpr(q.a, q.b)} chizig'ining grafigi Y o'qini qaysi nuqtada kesib o'tadi (y qiymati)?`,
      func_value: (q) => (q.d === null || q.d === undefined)
        ? `f(x) = ${formatLinearExpr(q.a, q.b)} bo'lsa, f(${q.c}) ni toping.`
        : `f(x) = ${formatQuadraticExpr(q.a, q.b, q.c)} bo'lsa, f(${q.d}) ni toping.`,
      func_zeros: (q) => `y = ${formatLinearExpr(q.a, q.b)} funksiyasining nol nuqtasini (grafigi X o'qini kesib o'tadigan x qiymatini) toping.`,
      stat_mean: (q) => `Quyidagi sonlarning o'rtacha qiymatini toping: ${q.extra.join(", ")}.`,
      stat_median: (q) => `Quyidagi sonlarning medianasini toping: ${q.extra.join(", ")}.`,
      stat_mode: (q) => `Quyidagi sonlarning modasini (eng ko'p uchraydigan qiymatini) toping: ${q.extra.join(", ")}.`,
      stat_probability: (q) => `Qutida <b>${q.b}</b> ta shar bor, shulardan <b>${q.a}</b> tasi qizil. Tasodifiy tanlangan sharning qizil bo'lish ehtimoli qancha?`,
      stat_combinatorics: (q) => `<b>${q.a}</b> ta kishini qatorga necha xil usul bilan tizish mumkin?`,
      percent_of: (q) => `${q.a} ning <b>${q.b}%</b> i nechiga teng?`,
      percent_find_whole: (q) => `Biror sonning <b>${q.b}%</b> i ${q.a} ga teng. O'sha son nechiga teng?`,
      percent_increase: (q) => `${q.a} so'm bo'lgan narx <b>${q.b}%</b> ga oshdi. Yangi narx nechiga teng?`,
      percent_discount: (q) => `${q.a} so'm bo'lgan mahsulotga <b>${q.b}%</b> chegirma qilindi. Chegirmadagi narx nechiga teng?`,
      percent_profit_loss: (q) => `Tannarxi ${q.a} so'm bo'lgan mahsulot ${q.b} so'mga sotildi. Foyda yoki zarar necha foiz bo'ldi?`,
      percent_successive: (q) => {
        const dir1 = q.b >= 0 ? "oshdi" : "kamaydi";
        const dir2 = q.c >= 0 ? "oshdi" : "kamaydi";
        return `${q.a} dastlab <b>${Math.abs(q.b)}%</b> ga ${dir1}, keyin <b>${Math.abs(q.c)}%</b> ga ${dir2}. Oxirgi qiymat nechiga teng?`;
      },
      geo_perimeter: (q) => `Tomonlari <b>${q.a}</b> va <b>${q.b}</b> bo'lgan to'g'ri to'rtburchakning perimetrini toping.`,
      geo_area: (q) => `Tomonlari <b>${q.a}</b> va <b>${q.b}</b> bo'lgan to'g'ri to'rtburchakning yuzasini toping.`,
      geo_volume: (q) => `O'lchamlari <b>${q.a}</b>, <b>${q.b}</b> va <b>${q.c}</b> bo'lgan to'g'ri burchakli parallelepipedning hajmini toping.`,
      geo_triangle: (q) => `Asosi <b>${q.a}</b> va balandligi <b>${q.b}</b> bo'lgan uchburchakning yuzasini toping.`,
      geo_quad: (q) => `Asoslari <b>${q.a}</b> va <b>${q.b}</b>, balandligi <b>${q.c}</b> bo'lgan trapetsiyaning yuzasini toping.`,
      geo_circle: (q) => q.c === 1
        ? `Radiusi <b>${q.a}</b> bo'lgan aylananing uzunligini toping (π ≈ 3.14).`
        : `Radiusi <b>${q.a}</b> bo'lgan doiraning yuzasini toping (π ≈ 3.14).`,
      geo_pythagoras: (q) => `Katetlari <b>${q.a}</b> va <b>${q.b}</b> bo'lgan to'g'ri burchakli uchburchakning gipotenuzasini toping.`,
      geo_angles: (q) => `Uchburchakning ikkita burchagi <b>${q.a}°</b> va <b>${q.b}°</b> ga teng. Uchinchi burchakni toping.`,
      logic_age: (q) => {
        const diffWord = q.b >= 0 ? "katta" : "kichik";
        const tail = `1-bolaning yoshi hozir <b>${q.a}</b>. 2-bola undan <b>${Math.abs(q.b)}</b> yosh ${diffWord}.`;
        if (q.d === 1) return `${tail} <b>${q.c}</b> yildan keyin ikkalasining yoshlari yig'indisi nechiga teng bo'ladi?`;
        return `${tail} <b>${q.c}</b> yildan keyin 2-bola necha yoshda bo'ladi?`;
      },
      logic_comparison: (q) => {
        const lines = q.extra.join("<br>");
        const question = q.a === 0 ? "Kim (yoki nima) eng katta?" : "Kim (yoki nima) eng kichik?";
        return `${lines}<br><br>${question}`;
      },
    },
    achievements: {
      first_test: { icon: "🎯", label: "Birinchi test" },
      streak_3: { icon: "🔥", label: "3 kunlik seriya" },
      streak_7: { icon: "🔥", label: "7 kunlik seriya" },
      streak_30: { icon: "🔥", label: "30 kunlik seriya" },
      correct_50: { icon: "⭐", label: "50 ta to'g'ri javob" },
      correct_200: { icon: "⭐", label: "200 ta to'g'ri javob" },
      correct_1000: { icon: "🏆", label: "1000 ta to'g'ri javob" },
      perfect_score: { icon: "💯", label: "Mukammal natija (20/20)" },
    },
    statsTitle: "Statistikam",
    statsDesc: "Seriya, yutuqlar va mavzular bo'yicha natijalar",
    streakCardTitle: "🔥 Kunlik seriya",
    streakCurrent: (n) => `Joriy seriya: <b>${n} kun</b>`,
    streakLongest: (n) => `Eng uzun seriya: <b>${n} kun</b>`,
    rankCardTitle: "🏆 Reyting",
    rankLine: (rank, points) => `Siz <b>${rank}-o'rin</b>dasiz (${points} ball)`,
    noRankYet: "Hali reytingga tushmadingiz — birinchi testingizni yakunlang!",
    viewLeaderboardBtn: "To'liq reytingni ko'rish",
    topicStatsTitle: "Mavzular bo'yicha natija",
    noTopicStatsYet: "Hali test yechilmagan",
    certificateBtn: "🎓 Sertifikatni yuklab olish",
    achievementsTitle: "Yutuqlar",
    referralCardTitle: "🎁 Do'stni taklif qiling",
    referralDesc: "Havolangiz orqali ro'yxatdan o'tgan har bir do'stingiz shu yerda hisoblanadi.",
    referralCount: (n) => `Taklif qilingan do'stlar: <b>${n}</b>`,
    referralCodeLabel: "Sizning kodingiz:",
    referralNoLink: "Havolani ulashish uchun botga BOT_USERNAME sozlanishi kerak — hozircha kodni ulashing.",
    copyBtn: "📋 Nusxalash",
    copiedMsg: "Nusxalandi!",
    leaderboardTitle: "Reyting",
    leaderboardDesc: "Eng ko'p to'g'ri javob bergan 10 nafar foydalanuvchi",
    noLeaderboardYet: "Hali reytingda hech kim yo'q",
    pointsSuffix: (n) => `${n} ball`,
    adminExportBtn: "📥 Excel formatida yuklab olish",
    adminAnalyticsBtn: "📊 Analitika",
    adminBroadcastBtn: "📢 Xabar yuborish",
    analyticsSummaryTitle: "Umumiy ko'rsatkichlar",
    analyticsTotalUsers: (n) => `👤 Jami foydalanuvchilar: ${n}`,
    analyticsTotalAttempts: (n) => `📝 Yakunlangan testlar: ${n}`,
    analyticsTotalQuestions: (n) => `❓ Javob berilgan savollar: ${n}`,
    analyticsDauTitle: "Kunlik faol foydalanuvchilar (oxirgi 7 kun)",
    analyticsPopularTitle: "Eng ommabop mavzular",
    broadcastDesc: "Barcha ro'yxatdan o'tgan foydalanuvchilarga Telegram orqali xabar yuboriladi",
    broadcastPlaceholder: "Xabar matnini shu yerga yozing...",
    broadcastSendBtn: "📤 Yuborish",
    broadcastConfirm: "Xabar BARCHA foydalanuvchilarga yuborilsinmi?",
    broadcastResult: (sent, failed, total) => `✅ Yuborildi: ${sent} / ${total}${failed ? ` (❌ xato: ${failed})` : ""}`,
    adminResetBtn: "🗑 Hammasini tozalash",
    resetWarningTitle: "DIQQAT — qaytarib bo'lmaydi!",
    resetWarningBody: "Bu amal barcha foydalanuvchilarni, testlarni, guruhlarni, uy vazifalarini va duellarni BUTUNLAY o'chiradi — bot xuddi yangi o'rnatilgandek bo'lib qoladi. Faqat sizning admin huquqingiz saqlanadi. O'chirishdan oldin avtomatik zaxira nusxa olinadi.",
    resetConfirmLabel: (phrase) => `Davom etish uchun "${phrase}" so'zini aniq yozing:`,
    resetConfirmPlaceholder: "Shu yerga yozing",
    resetConfirmBtn: "Ha, hammasini butunlay o'chir",
    resetSuccessMsg: (file) => `✅ Barcha ma'lumot o'chirildi. Zaxira nusxa saqlandi: ${file}`,
    deleteUserBtn: "Foydalanuvchini o'chirish",
    deleteUserConfirm: (name) => `${name} butunlay o'chirilsinmi? Uning barcha testlari, agar bo'lsa, guruhi va yutuqlari ham o'chadi. Bu amalni qaytarib bo'lmaydi.`,
    recommendedBadge: "✨ Tavsiya",
    newAchievementToast: (label) => `🎉 Yangi yutuq: ${label}!`,
    streakToast: (n) => `🔥 ${n} kunlik seriya!`,
    freezeUsedToast: "🧊 Seriyangiz muzlatildi — bir kun o'tkazib yuborsangiz ham seriya davom etadi!",
    freezeAvailable: "🧊 Muzlatish tayyor: 1 kun o'tkazib yuborsangiz ham seriya buzilmaydi",
    freezeUnavailable: "🧊 Muzlatish band (7 kunda 1 marta)",
    explanationLabel: "Yechim:",
    hintBtn: "💡 Yordam",
    hintLabel: "💡 Maslahat:",
    submitAnswerBtn: "Tekshirish",
    switchToTypedBtn: "⌨️ Yozib javob berish",
    switchToChoiceBtn: "🔢 Variantlardan tanlash",
    adminIconsBtn: "🖼 Ikonkalar sozlamalari",
    iconSettingsTitle: "Ikonkalar sozlamalari",
    iconSettingsDesc: "Mini appdagi istalgan ikonkani o'zingiz yuklagan rasm bilan almashtiring",
    iconSectionRowDesc: "Bu bo'lim va uning ichidagi amallar ikonkalarini sozlash",
    iconAchievementsGroup: "Yutuqlar ikonkalari",
    iconAchievementsGroupDesc: "Har bir yutuq uchun alohida ikonka",
    iconMiscGroup: "Boshqa ikonkalar",
    iconMiscGroupDesc: "Bosh menyudagi qolgan bo'limlar ikonkalari",
    iconUploadBtn: "🖼 Yuklash",
    iconResetBtn: "↺ Asl holatga qaytarish",
    iconResetConfirm: "Bu ikonkani asl (standart) holatiga qaytarasizmi?",
    iconUploadHint: "PNG format, orqa foni shaffof (transparent) bo'lsin. Tavsiya etilgan o'lcham: kvadrat, masalan 512×512 piksel. Yuklangan rasm avtomatik moslashtiriladi.",
    iconSectionOpsHeading: "Bo'lim ichidagi amallar",
    iconGroupOwnerLabel: "Guruh egasi belgisi",
    iconGroupMemberLabel: "Guruh a'zosi belgisi",
  },

  ru: {
    genericError: "Произошла ошибка",
    errors: {
      task_already_done: "Это задание уже выполнено",
      task_not_found: "Задание не найдено",
      not_super_admin: "Только для главного администратора",
      invalid_task_items: "Неверное количество заданий (1–10)",
      user_not_found: "Пользователь не найден",
      invalid_birthdate: "Неверная дата рождения",
      missing_name_fields: "Заполните имя, фамилию и отчество",
      invalid_birth_year: "Неверный год рождения",
      invalid_birth_month: "Неверный месяц рождения",
      invalid_birth_day: "Неверный день рождения",
      invalid_language: "Неверный язык",
      invalid_grade: "Неверный класс",
      not_registered: "Сначала зарегистрируйтесь",
      invalid_operation: "Неверный тип операции",
      invalid_params: "Неверные параметры",
      invalid_digits: "Неверное количество разрядов",
      invalid_time: "Неверное время",
      test_not_found: "Тест не найден",
      invalid_question_id: "Неверный ID вопроса",
      question_not_found: "Вопрос не найден",
      not_your_test: "Это не ваш тест",
      already_answered: "На этот вопрос уже дан ответ",
      access_denied: "Доступ запрещён",
      admin_only: "Только для администратора",
      user_not_found: "Пользователь не найден",
      not_enough_mistakes: "Пока недостаточно истории ошибок — сначала пройдите несколько тестов",
      invalid_section: "Неверный раздел",
      certificate_not_available: "Пока недостаточно результатов для сертификата",
      empty_broadcast_message: "Текст сообщения не может быть пустым",
      broadcast_message_too_long: "Сообщение слишком длинное",
      missing_group_name: "Введите название группы",
      group_name_too_long: "Название группы слишком длинное",
      missing_join_code: "Введите код присоединения",
      group_not_found: "Группа с таким кодом не найдена",
      super_admin_no_group: "Главный админ не участвует в группах",
      question_not_answered: "Сначала ответьте на этот вопрос",
      not_group_owner: "Только владелец группы может задавать домашнее задание",
      invalid_question_count: "Неверное количество вопросов",
      homework_not_found: "Домашнее задание не найдено",
      duel_not_found: "Дуэль с таким кодом не найдена",
      duel_own: "Нельзя присоединиться к своей же дуэли",
      duel_already_taken: "К этой дуэли уже присоединился другой соперник",
      super_admin_only: "Это действие доступно только главному администратору",
      reset_confirm_mismatch: "Неверное слово подтверждения",
      cannot_delete_self: "Вы не можете удалить себя",
      cannot_delete_admin: "Другого администратора может удалить только главный админ",
      no_file: "Файл не отправлен",
      invalid_image: "Файл не является изображением (PNG)",
      icon_too_large: "Размер файла не должен превышать 5 МБ",
      invalid_icon_slot: "Неизвестное место иконки",
      icon_not_set: "Для этого места не найдена настроенная иконка",
    },
    loading: "Загрузка...",
    openInTelegram: "Пожалуйста, откройте бота в Telegram.",
    chooseLanguageTitle: "Выберите язык",
    chooseLanguageSubtitle: "Выберите язык приложения",
    chooseThemeTitle: "Выберите тему",
    theme_auto: "Как в системе",
    theme_light: "Светлая",
    theme_dark: "Тёмная",
    registerTitle: "Регистрация",
    registerSubtitle: "Введите свои данные перед началом тестов",
    firstNameLabel: "Имя",
    firstNamePlaceholder: "Ваше имя",
    lastNameLabel: "Фамилия",
    lastNamePlaceholder: "Ваша фамилия",
    fatherNameLabel: "Отчество",
    fatherNamePlaceholder: "Имя отца",
    dayLabel: "День",
    monthLabel: "Месяц",
    yearLabel: "Год",
    fillAllFields: "Пожалуйста, заполните все поля.",
    continueBtn: "Продолжить",
    mainGreeting: (name) => `Привет, ${name} 👋`,
    mainSubtitle: "Чем займёмся?",
    homeHello: "Привет,",
    heroPoints: "Баллы рейтинга",
    heroAccuracy: "Средняя точность",
    quickActionsTitle: "Быстрые действия",
    gradeChip: (n) => `🎓 ${n} класс`,
    gradeChipOther: "🎓 Класс: —",
    gradeChipEmpty: "🎓 Выбрать класс",
    gradeAskTitle: "В каком ты классе?",
    gradeAskSub: "Подберём упражнения и уровни под твой класс",
    gradeOther: "Я не школьник",
    gradeScreenTitle: "Мой класс",
    gradeScreenSub: "Класс можно изменить в любое время",
    gradeBtn: (n) => `${n} класс`,
    kidPracticeTitle: (n) => `📚 Упражнения для ${n} класса`,
    topicsTitle: "Темы",
    navHome: "Главная",
    navResults: "Результаты",
    navStats: "Статистика",
    navRating: "Рейтинг",
    qaExam: "Экзамен",
    qaDuel: "Дуэль",
    qaGroups: "Группы",
    qaMistakes: "Ошибки",
    heroStreak: (n) => `${n} дн.`,
    heroRank: (n) => `${n}-е место`,
    mixedExamTitle: "Смешанный / DTM экзамен",
    mixedExamDesc: "Смешанные вопросы из разных тем — в стиле DTM",
    mixedExamTimeSubtitle: "Выберите время на каждый вопрос",
    mistakeReviewTitle: "Повторение ошибок",
    mistakeReviewDesc: "Специальный тест по темам, где вы чаще ошибались",
    mistakeReviewTimeSubtitle: "Выберите время на каждый вопрос",
    groupsTitle: "Группы",
    groupsDesc: "Создайте группу класса или друзей, задавайте домашние задания",
    createGroupBtn: "➕ Создать группу",
    joinGroupBtn: "🔑 Присоединиться к группе",
    groupMemberCount: (n) => `${n} участников`,
    groupOwnerBadge: "ваша",
    noGroupsYet: "У вас пока нет групп",
    groupNamePlaceholder: "Название группы (напр.: 5-А класс)",
    joinCodePlaceholder: "Код (напр.: AB12CD)",
    groupDetailTitle: "Группа",
    joinCodeLabel: "Код присоединения (поделитесь с участниками)",
    groupMembersTitle: "Участники (по правильным ответам)",
    groupHomeworkTitle: "Домашние задания",
    newHomeworkBtn: "➕ Задать домашнее задание",
    noHomeworkYet: "Пока нет домашних заданий",
    homeworkCompletionCount: (done, total) => `${done}/${total} участников выполнили`,
    homeworkDoneLabel: (c, t2) => `Выполнено: ${c}/${t2} правильно`,
    homeworkStartBtn: "▶️ Начать",
    homeworkOperationLabel: "Тип действия",
    homeworkLevelLabel: "Уровень",
    homeworkTimeLabel: "Время (на каждый вопрос)",
    homeworkCountLabel: "Количество вопросов",
    homeworkAssignBtn: "Задать домашнее задание",
    duelTitle: "Вызвать друга",
    duelDesc: "Отвечайте на одинаковые вопросы с другом и сравните результаты",
    duelNewBtn: "🆕 Создать новую дуэль",
    duelJoinBtn: "🔑 Ввести код",
    duelCreateBtn: "Создать дуэль и начать",
    duelCreatedAlert: (code) => `Дуэль создана! Отправьте другу этот код: ${code}`,
    duelResultTitle: "Результат дуэли",
    duelResultBtn: "🤝 Посмотреть результат дуэли",
    duelYou: "Вы",
    duelNotFinished: "ещё не закончил(а)",
    duelWaitingForFriend: "Друг ещё не присоединился",
    duelYouWon: "🎉 Вы выиграли!",
    duelYouLost: "😔 Вы проиграли",
    duelTie: "🤝 Ничья!",
    duelWaitingMsg: "Друг ещё не закончил — проверьте позже",
    duelRefreshBtn: "🔄 Проверить снова",
    myResultsTitle: "Мои результаты",
    myResultsDesc: "История пройденных тестов",
    adminPanelTitle: "Панель администратора",
    adminPanelDesc: "Результаты всех пользователей",
    chooseOperationSubtitle: "Выберите тип задания",
    chooseLevelSubtitle: "Выберите уровень сложности",
    chooseDigitsSubtitle: "Выберите разрядность чисел",
    chooseTimeSubtitle: (label) => `${label} — выберите время на каждый вопрос`,
    finishTestBtn: "🏁 Завершить тест",
    finishModalTitle: "Завершить тест?",
    finishModalBody: (answered, total) => `Вы ответили на ${answered} из ${total} вопросов. Оставшиеся вопросы не будут учтены.`,
    finishModalCancel: "Продолжить",
    finishModalConfirm: "🏁 Да, завершить",
    confirmModalTitle: (choice) => `Ваш ответ: ${choice}`,
    confirmModalBody: "Подтверждаете или хотите подумать ещё раз?",
    rethinkBtn: "🔄 Подумать ещё",
    confirmBtn: "✅ Подтвердить",
    timedOutFeedback: (correct) => `⏰ Время вышло — вы не успели ответить. Правильный ответ: ${correct}`,
    correctFeedback: "✅ Правильно!",
    wrongFeedback: (chosen, correct) => `❌ Неверно. Вы выбрали: ${chosen}. Правильный ответ: ${correct}`,
    progressLine: (answered, total) => `${answered} / ${total} вопрос(ов)`,
    testFinishedTitle: "Тест завершён! 🎉",
    summaryEarly: (total, answered, correct, wrong) => `Вы ответили на <b>${answered}</b> из ${total} — из них <b>${correct}</b> верно, <b>${wrong}</b> неверно`,
    summaryFull: (total, correct, wrong) => `Из ${total}: <b>${correct}</b> верно, <b>${wrong}</b> неверно`,
    detailBtn: "Подробнее",
    homeBtn: "Главное меню",
    noTestsYet: "Пока нет тестов",
    errorTitle: "Ошибка",
    userTestsTitle: (name) => `Тесты пользователя ${name}`,
    noAnswer: "Нет ответа",
    timeoutLine: (correct) => `⏰ Время вышло — правильный ответ: ${correct}`,
    questionTimeTaken: (val) => `⏱ Время ответа: ${val}`,
    yourAnswerCorrect: (val) => `Ваш ответ: ${val} ✔`,
    yourAnswerWrong: (chosen, correct) => `Ваш ответ: ${chosen} — правильно: ${correct}`,
    resultSummary: (total, correct, wrong) => `Из ${total}: <b>${correct}</b> верно, <b>${wrong}</b> неверно`,
    noUsersYet: "Пока нет пользователей",
    noUsername: "нет username",
    testsCountSuffix: (n) => `тестов: ${n}`,
    levelLabel: (d) => `${d}-уровень`,
    gradeLabel: (d) => `${d} класс`,
    adminTasksBtn: "📋 Задания",
    tasksTitle: "Задания",
    tasksAdminDesc: "Выданные задания и результаты",
    newTaskBtn: "➕ Новое задание",
    adminHomeworkBtn: "📚 Домашние задания",
    allHomeworkTitle: "Все домашние задания",
    noHomeworkAll: "Пока ни в одной группе нет домашних заданий",
    homeworkDeleteConfirm: "Удалить это домашнее задание? Выполненные тесты останутся в результатах учеников.",
    hwGroupLine: (g, owner) => `👥 ${g} · 👤 ${owner}`,
    hwDoneOf: (d, n) => `✅ выполнили ${d}/${n}`,
    newTaskTitle: "Новое задание",
    taskUserLabel: "Кому",
    taskChooseUser: "— Выберите пользователя —",
    taskItemsLabel: "Тесты",
    taskSectionLabel: "Раздел",
    taskOperationLabel: "Тип упражнения",
    taskLevelLabel: "Уровень",
    taskCountLabel: "Количество вопросов",
    taskTimeLabel: "Время на вопрос",
    taskAddItemBtn: "➕ Добавить в список",
    taskNoteLabel: "Комментарий (необязательно)",
    taskNotePlaceholder: "Например: выполните до завтра",
    taskSendBtn: "📨 Отправить",
    taskItemsEmpty: "Тесты ещё не добавлены. Выберите выше и нажмите «Добавить в список».",
    taskNeedUser: "Выберите пользователя",
    taskNeedItems: "Добавьте хотя бы один тест",
    taskPending: "⏳ Не выполнено",
    taskStartBtn: "▶️ Начать",
    myTasksTitle: "Мои задания",
    myTasksDesc: "Задания от администратора",
    taskBannerSub: "Нажмите, чтобы выполнить",
    noTasks: "Пока заданий нет 🎉",
    noTasksAdmin: "Заданий ещё нет",
    taskDeleteConfirm: "Удалить это задание?",
    taskFilterAll: "Все пользователи",
    taskDoneLabel: "Выполнено",
    taskBanner: (n) => `Вам выдано заданий: ${n}`,
    taskSentOk: (n, notified) => `✅ Отправлено заданий: ${n}.${notified ? " Пользователь получил сообщение от бота." : " (Сообщение бота не доставлено — возможно, бот заблокирован.)"}`,
    taskQuestionsTime: (n, tl) => `${n} вопр. · ${tl}`,
    taskStatsLine: (done, total) => `Выполнено: ${done} / ${total}`,
    taskScore: (c, total, pct) => `${c}/${total} · ${pct}%`,
    chooseGradeSubtitle: "В каком ты классе?",
    shapeNames: { circle: "Круг", triangle: "Треугольник", square: "Квадрат", rectangle: "Прямоугольник", pentagon: "Пятиугольник", hexagon: "Шестиугольник" },
    primaryHints: {
      prim_count: "Считай по рядам и сложи их.",
      prim_add_sub: "Посчитай на пальцах или на числовой прямой.",
      prim_mul_table: "Умножение — это сложение одинаковых чисел: 3 × 4 = 3 + 3 + 3 + 3.",
      prim_compare: "Сначала вычисли обе части. Пасть крокодила открыта к большему числу 🐊",
      prim_clock: "Короткая стрелка показывает часы, длинная — минуты.",
      prim_word: "Прочитай внимательно: стало больше или меньше?",
      prim_shapes: "Посчитай углы (вершины) пальцем.",
      prim_sequence: "Найди разницу между соседними числами.",
    },
    starsTitle: ["Попробуй ещё раз! 💪", "Хорошо! 👍", "Отлично! 🎉", "Молодец! 🏆"],
    digitLabel: (d) => `${d}-значные`,
    operations: {
      prim_count: "Счёт", prim_add_sub: "Сложение и вычитание", prim_mul_table: "Таблица умножения",
      prim_compare: "Больше-меньше", prim_clock: "Часы", prim_word: "Задачи",
      prim_shapes: "Фигуры", prim_sequence: "Последовательность",
      mixed_exam: "Смешанный / DTM экзамен", mistake_review: "Повторение ошибок",
      add: "Сложение", sub: "Вычитание", mul: "Умножение", div: "Деление", compare: "Сравнение",
      arith_order: "Порядок действий", arith_remainder: "Деление с остатком", arith_negative: "Отрицательные числа",
      frac_compare: "Сравнение", frac_simplify: "Сокращение", frac_add: "Сложение",
      frac_sub: "Вычитание", frac_mul: "Умножение", frac_div: "Деление",
      frac_mixed: "Смешанная дробь", frac_decimal: "Десятичная дробь", frac_basic: "Обычная дробь",
      percent_of: "Процент от числа", percent_find_whole: "Число по проценту",
      percent_increase: "Повышение цены", percent_discount: "Скидка",
      percent_profit_loss: "Прибыль/убыток", percent_successive: "Последовательное изменение процента",
      algebra_equation: "Уравнение", algebra_inequality: "Неравенство", algebra_expand: "Раскрытие скобок",
      algebra_simplify: "Упрощение", algebra_exponent: "Степени", algebra_root: "Корни",
      algebra_system: "Системы уравнений",
      geo_perimeter: "Периметр", geo_area: "Площадь", geo_volume: "Объём", geo_triangle: "Треугольник",
      geo_quad: "Четырёхугольник", geo_circle: "Окружность", geo_pythagoras: "Теорема Пифагора",
      geo_angles: "Углы",
      func_linear: "Линейная функция", func_quadratic: "Квадратичная функция", func_graph: "График",
      func_value: "Нахождение значения функции", func_zeros: "Нули функции",
      stat_mean: "Среднее значение", stat_median: "Медиана", stat_mode: "Мода",
      stat_probability: "Вероятность", stat_combinatorics: "Комбинаторика",
      logic_sequence: "Последовательность", logic_odd_one_out: "Найди лишнее",
      logic_age: "Задачи на возраст", logic_comparison: "Сравнение",
    },
    sections: {
      primary: { label: "Начальные классы", desc: "1–4 класс: счёт, часы, таблица, задачи" },
      arithmetic: { label: "Арифметика", desc: "Сложение, вычитание, умножение, деление, сравнение" },
      fractions: { label: "Дроби", desc: "Действия с дробями" },
      percent: { label: "Проценты", desc: "Задачи на проценты" },
      algebra: { label: "Алгебра", desc: "Уравнения, неравенства, работа с выражениями" },
      geometry: { label: "Геометрия", desc: "Периметр, площадь, объём и другие задачи" },
      functions: { label: "Функции", desc: "Работа с линейными и квадратичными функциями" },
      statistics: { label: "Вероятность и статистика", desc: "Среднее значение, медиана, вероятность и другое" },
      logic: { label: "Логические задачи", desc: "Последовательности, лишнее число, задачи на возраст и сравнение" },
    },
    sectionCardDesc: {
      primary: "Для 1–4 классов",
      fractions: "Действия с дробями", percent: "Задачи на проценты",
      algebra: "Алгебраические выражения", geometry: "Геометрические задачи",
      functions: "Работа с функциями", statistics: "Вероятность и статистика",
      logic: "Логическое мышление",
      default: "Числа от 1 до 5 разрядов",
    },
    timeOptions: { 30: "30 секунд", 60: "1 минута", 120: "2 минуты", 180: "3 минуты", 300: "5 минут", 0: "Без ограничения" },
    instructions: {
      prim_add_sub: "Вычисли:",
      prim_mul_table: "Вычисли:",
      prim_compare: "Какой знак верный: <, > или = ?",
      prim_sequence: "Какое число спряталось?",
      frac_simplify: "Сократите дробь:",
      frac_mixed: "Преобразуйте в смешанное число:",
      frac_decimal: "Преобразуйте в десятичную дробь:",
      logic_sequence: "Продолжите последовательность:",
      logic_odd_one_out: "Найдите лишнее число:",
    },
    profitLossWords: { profit: "прибыль", loss: "убыток" },
    remainderWord: "остаток",
    sentences: {
      prim_count: (q) => `Сколько ${PRIMARY_EMOJIS[q.extra[0]]} на картинке? Посчитай!`,
      prim_clock: () => "Который час?",
      prim_shapes: (q) => q.a === 0 ? "Как называется эта фигура?"
        : q.a === 1 ? "Сколько углов у этой фигуры?"
        : `Каждая сторона фигуры — <b>${q.c} см</b>. Чему равен периметр (в см)?`,
      prim_word: (q) => {
        const e = PRIMARY_EMOJIS[q.c] || "🍎";
        const n = PRIMARY_NAMES[q.c % 4];
        switch (q.d) {
          case 0: return `У ${n} было <b>${q.a}</b> ${e}. Ему дали ещё <b>${q.b}</b> ${e}. Сколько ${e} стало?`;
          case 1: return `В корзине было <b>${q.a}</b> ${e}. Из них взяли <b>${q.b}</b>. Сколько ${e} осталось?`;
          case 2: return `В каждой коробке <b>${q.a}</b> ${e}. Сколько ${e} в <b>${q.b}</b> коробках?`;
          case 3: return `<b>${q.a}</b> ${e} поровну разделили между <b>${q.b}</b> детьми. Сколько ${e} досталось каждому?`;
          case 4: return `${n} купил(а) тетрадь (<b>${q.a}</b> сум) и ручку (<b>${q.b}</b> сум). Сколько сумов он(а) заплатил(а)?`;
          default: return `У ${n} было <b>${q.a}</b> сум. Купили книгу за <b>${q.b}</b> сум. Сколько сумов осталось?`;
        }
      },
      frac_basic: (q) => `Целое разделено на <b>${q.b}</b> равных частей, из них взято <b>${q.a}</b>. Какой дробью это выражается?`,
      func_linear: (q) => `При y = ${formatLinearExpr(q.a, q.b)}, найдите значение y при x = ${q.c}.`,
      func_quadratic: (q) => `При y = ${formatQuadraticExpr(q.a, q.b, q.c)}, найдите значение y при x = ${q.d}.`,
      func_graph: (q) => `В какой точке график линии y = ${formatLinearExpr(q.a, q.b)} пересекает ось Y (значение y)?`,
      func_value: (q) => (q.d === null || q.d === undefined)
        ? `Если f(x) = ${formatLinearExpr(q.a, q.b)}, найдите f(${q.c}).`
        : `Если f(x) = ${formatQuadraticExpr(q.a, q.b, q.c)}, найдите f(${q.d}).`,
      func_zeros: (q) => `Найдите нуль функции y = ${formatLinearExpr(q.a, q.b)} (значение x, при котором график пересекает ось X).`,
      stat_mean: (q) => `Найдите среднее значение следующих чисел: ${q.extra.join(", ")}.`,
      stat_median: (q) => `Найдите медиану следующих чисел: ${q.extra.join(", ")}.`,
      stat_mode: (q) => `Найдите моду (наиболее часто встречающееся значение) следующих чисел: ${q.extra.join(", ")}.`,
      stat_probability: (q) => `В коробке <b>${q.b}</b> шаров, из них <b>${q.a}</b> красных. Какова вероятность вытащить красный шар наугад?`,
      stat_combinatorics: (q) => `Сколькими способами можно выстроить в ряд <b>${q.a}</b> человек?`,
      percent_of: (q) => `Чему равно <b>${q.b}%</b> от ${q.a}?`,
      percent_find_whole: (q) => `<b>${q.b}%</b> некоторого числа равны ${q.a}. Чему равно это число?`,
      percent_increase: (q) => `Цена ${q.a} сум выросла на <b>${q.b}%</b>. Чему равна новая цена?`,
      percent_discount: (q) => `На товар стоимостью ${q.a} сум сделали скидку <b>${q.b}%</b>. Чему равна цена со скидкой?`,
      percent_profit_loss: (q) => `Товар себестоимостью ${q.a} сум продали за ${q.b} сум. Сколько процентов составила прибыль или убыток?`,
      percent_successive: (q) => {
        const dir1 = q.b >= 0 ? "увеличилось" : "уменьшилось";
        const dir2 = q.c >= 0 ? "увеличилось" : "уменьшилось";
        return `Значение ${q.a} сначала <b>${dir1}</b> на ${Math.abs(q.b)}%, затем <b>${dir2}</b> на ${Math.abs(q.c)}%. Чему равно итоговое значение?`;
      },
      geo_perimeter: (q) => `Найдите периметр прямоугольника со сторонами <b>${q.a}</b> и <b>${q.b}</b>.`,
      geo_area: (q) => `Найдите площадь прямоугольника со сторонами <b>${q.a}</b> и <b>${q.b}</b>.`,
      geo_volume: (q) => `Найдите объём прямоугольного параллелепипеда с измерениями <b>${q.a}</b>, <b>${q.b}</b> и <b>${q.c}</b>.`,
      geo_triangle: (q) => `Найдите площадь треугольника с основанием <b>${q.a}</b> и высотой <b>${q.b}</b>.`,
      geo_quad: (q) => `Найдите площадь трапеции с основаниями <b>${q.a}</b> и <b>${q.b}</b> и высотой <b>${q.c}</b>.`,
      geo_circle: (q) => q.c === 1
        ? `Найдите длину окружности радиусом <b>${q.a}</b> (π ≈ 3.14).`
        : `Найдите площадь круга радиусом <b>${q.a}</b> (π ≈ 3.14).`,
      geo_pythagoras: (q) => `Найдите гипотенузу прямоугольного треугольника с катетами <b>${q.a}</b> и <b>${q.b}</b>.`,
      geo_angles: (q) => `Два угла треугольника равны <b>${q.a}°</b> и <b>${q.b}°</b>. Найдите третий угол.`,
      logic_age: (q) => {
        const diffWord = q.b >= 0 ? "старше" : "младше";
        const tail = `Возраст первого ребёнка сейчас <b>${q.a}</b>. Второй ребёнок на <b>${Math.abs(q.b)}</b> лет ${diffWord}.`;
        if (q.d === 1) return `${tail} Через <b>${q.c}</b> лет чему будет равна сумма их возрастов?`;
        return `${tail} Через <b>${q.c}</b> лет сколько лет будет второму ребёнку?`;
      },
      logic_comparison: (q) => {
        const lines = q.extra.join("<br>");
        const question = q.a === 0 ? "Кто (или что) самый большой?" : "Кто (или что) самый маленький?";
        return `${lines}<br><br>${question}`;
      },
    },
    achievements: {
      first_test: { icon: "🎯", label: "Первый тест" },
      streak_3: { icon: "🔥", label: "Серия 3 дня" },
      streak_7: { icon: "🔥", label: "Серия 7 дней" },
      streak_30: { icon: "🔥", label: "Серия 30 дней" },
      correct_50: { icon: "⭐", label: "50 верных ответов" },
      correct_200: { icon: "⭐", label: "200 верных ответов" },
      correct_1000: { icon: "🏆", label: "1000 верных ответов" },
      perfect_score: { icon: "💯", label: "Идеальный результат (20/20)" },
    },
    statsTitle: "Моя статистика",
    statsDesc: "Серия, достижения и результаты по темам",
    streakCardTitle: "🔥 Ежедневная серия",
    streakCurrent: (n) => `Текущая серия: <b>${n} дн.</b>`,
    streakLongest: (n) => `Самая длинная серия: <b>${n} дн.</b>`,
    rankCardTitle: "🏆 Рейтинг",
    rankLine: (rank, points) => `Вы на <b>${rank}-м месте</b> (${points} баллов)`,
    noRankYet: "Вы ещё не в рейтинге — завершите свой первый тест!",
    viewLeaderboardBtn: "Смотреть весь рейтинг",
    topicStatsTitle: "Результаты по темам",
    noTopicStatsYet: "Тестов пока не было",
    certificateBtn: "🎓 Скачать сертификат",
    achievementsTitle: "Достижения",
    referralCardTitle: "🎁 Пригласите друга",
    referralDesc: "Каждый друг, зарегистрировавшийся по вашей ссылке, учитывается здесь.",
    referralCount: (n) => `Приглашено друзей: <b>${n}</b>`,
    referralCodeLabel: "Ваш код:",
    referralNoLink: "Для ссылки нужно настроить BOT_USERNAME у бота — пока поделитесь кодом.",
    copyBtn: "📋 Копировать",
    copiedMsg: "Скопировано!",
    leaderboardTitle: "Рейтинг",
    leaderboardDesc: "10 пользователей с наибольшим числом верных ответов",
    noLeaderboardYet: "В рейтинге пока никого нет",
    pointsSuffix: (n) => `${n} баллов`,
    adminExportBtn: "📥 Скачать в Excel",
    adminAnalyticsBtn: "📊 Аналитика",
    adminBroadcastBtn: "📢 Отправить сообщение",
    analyticsSummaryTitle: "Общие показатели",
    analyticsTotalUsers: (n) => `👤 Всего пользователей: ${n}`,
    analyticsTotalAttempts: (n) => `📝 Завершённых тестов: ${n}`,
    analyticsTotalQuestions: (n) => `❓ Отвечено вопросов: ${n}`,
    analyticsDauTitle: "Активные пользователи по дням (последние 7 дней)",
    analyticsPopularTitle: "Самые популярные темы",
    broadcastDesc: "Сообщение будет отправлено всем зарегистрированным пользователям через Telegram",
    broadcastPlaceholder: "Введите текст сообщения...",
    broadcastSendBtn: "📤 Отправить",
    broadcastConfirm: "Отправить сообщение ВСЕМ пользователям?",
    broadcastResult: (sent, failed, total) => `✅ Отправлено: ${sent} / ${total}${failed ? ` (❌ ошибок: ${failed})` : ""}`,
    adminResetBtn: "🗑 Сбросить всё",
    resetWarningTitle: "ВНИМАНИЕ — нельзя отменить!",
    resetWarningBody: "Это действие ПОЛНОСТЬЮ удалит всех пользователей, тесты, группы, домашние задания и дуэли — бот станет как только что установленный. Сохранятся только ваши права администратора. Перед удалением автоматически создаётся резервная копия.",
    resetConfirmLabel: (phrase) => `Чтобы продолжить, введите точно слово "${phrase}":`,
    resetConfirmPlaceholder: "Введите здесь",
    resetConfirmBtn: "Да, удалить всё полностью",
    resetSuccessMsg: (file) => `✅ Все данные удалены. Резервная копия сохранена: ${file}`,
    deleteUserBtn: "Удалить пользователя",
    deleteUserConfirm: (name) => `Полностью удалить ${name}? Будут удалены все его тесты, а также группа и достижения, если они есть. Это действие нельзя отменить.`,
    recommendedBadge: "✨ Рекомендуем",
    newAchievementToast: (label) => `🎉 Новое достижение: ${label}!`,
    streakToast: (n) => `🔥 Серия ${n} дней!`,
    freezeUsedToast: "🧊 Серия заморожена — пропуск одного дня не собьёт серию!",
    freezeAvailable: "🧊 Заморозка готова: пропуск 1 дня не собьёт серию",
    freezeUnavailable: "🧊 Заморозка занята (1 раз в 7 дней)",
    explanationLabel: "Решение:",
    hintBtn: "💡 Подсказка",
    hintLabel: "💡 Подсказка:",
    submitAnswerBtn: "Проверить",
    switchToTypedBtn: "⌨️ Ввести ответ вручную",
    switchToChoiceBtn: "🔢 Выбрать из вариантов",
    adminIconsBtn: "🖼 Настройки иконок",
    iconSettingsTitle: "Настройки иконок",
    iconSettingsDesc: "Замените любую иконку в мини-приложении на свою загруженную картинку",
    iconSectionRowDesc: "Настроить иконки этого раздела и его операций",
    iconAchievementsGroup: "Иконки достижений",
    iconAchievementsGroupDesc: "Отдельная иконка для каждого достижения",
    iconMiscGroup: "Остальные иконки",
    iconMiscGroupDesc: "Иконки остальных пунктов главного меню",
    iconUploadBtn: "🖼 Загрузить",
    iconResetBtn: "↺ Вернуть стандартную",
    iconResetConfirm: "Вернуть эту иконку к стандартному виду?",
    iconUploadHint: "Формат PNG, прозрачный фон. Рекомендуемый размер: квадрат, например 512×512 пикселей. Загруженное изображение будет автоматически подогнано.",
    iconSectionOpsHeading: "Операции внутри раздела",
    iconGroupOwnerLabel: "Значок владельца группы",
    iconGroupMemberLabel: "Значок участника группы",
  },

  en: {
    genericError: "Something went wrong",
    errors: {
      task_already_done: "This assignment is already completed",
      task_not_found: "Assignment not found",
      not_super_admin: "Super admin only",
      invalid_task_items: "Invalid number of tests (1–10)",
      user_not_found: "User not found",
      invalid_birthdate: "Invalid birth date",
      missing_name_fields: "Please fill in first name, last name, and father's name",
      invalid_birth_year: "Invalid birth year",
      invalid_birth_month: "Invalid birth month",
      invalid_birth_day: "Invalid birth day",
      invalid_language: "Invalid language",
      invalid_grade: "Invalid grade",
      not_registered: "Please register first",
      invalid_operation: "Invalid operation type",
      invalid_params: "Invalid parameters",
      invalid_digits: "Invalid number of digits",
      invalid_time: "Invalid time",
      test_not_found: "Test not found",
      invalid_question_id: "Invalid question ID",
      question_not_found: "Question not found",
      not_your_test: "This is not your test",
      already_answered: "This question has already been answered",
      access_denied: "Access denied",
      admin_only: "Admins only",
      user_not_found: "User not found",
      not_enough_mistakes: "Not enough mistake history yet — try a few tests first",
      invalid_section: "Invalid section",
      certificate_not_available: "Not enough results yet for a certificate",
      empty_broadcast_message: "Message text cannot be empty",
      broadcast_message_too_long: "Message is too long",
      missing_group_name: "Please enter a group name",
      group_name_too_long: "Group name is too long",
      missing_join_code: "Please enter a join code",
      group_not_found: "No group found with that code",
      super_admin_no_group: "The main admin does not take part in groups",
      question_not_answered: "Answer this question first",
      not_group_owner: "Only the group owner can assign homework",
      invalid_question_count: "Invalid question count",
      homework_not_found: "Homework not found",
      duel_not_found: "No duel found with that code",
      duel_own: "You can't join your own duel",
      duel_already_taken: "Another opponent has already joined this duel",
      super_admin_only: "This action is only available to the super admin",
      reset_confirm_mismatch: "Confirmation word doesn't match",
      cannot_delete_self: "You can't delete yourself",
      cannot_delete_admin: "Only the super admin can delete another admin",
      no_file: "No file was sent",
      invalid_image: "File is not an image (PNG)",
      icon_too_large: "File size must not exceed 5 MB",
      invalid_icon_slot: "Unknown icon slot",
      icon_not_set: "No custom icon found for this slot",
    },
    loading: "Loading...",
    openInTelegram: "Please open the bot inside Telegram.",
    chooseLanguageTitle: "Choose language",
    chooseLanguageSubtitle: "Choose the app language",
    chooseThemeTitle: "Choose theme",
    theme_auto: "System",
    theme_light: "Light",
    theme_dark: "Dark",
    registerTitle: "Registration",
    registerSubtitle: "Enter your details before starting the tests",
    firstNameLabel: "First name",
    firstNamePlaceholder: "Your first name",
    lastNameLabel: "Last name",
    lastNamePlaceholder: "Your last name",
    fatherNameLabel: "Father's name",
    fatherNamePlaceholder: "Your father's name",
    dayLabel: "Day",
    monthLabel: "Month",
    yearLabel: "Year",
    fillAllFields: "Please fill in all the fields.",
    continueBtn: "Continue",
    mainGreeting: (name) => `Hi, ${name} 👋`,
    mainSubtitle: "What shall we work on?",
    homeHello: "Hello,",
    heroPoints: "Rating points",
    heroAccuracy: "Average accuracy",
    quickActionsTitle: "Quick actions",
    gradeChip: (n) => `🎓 Grade ${n}`,
    gradeChipOther: "🎓 Grade: —",
    gradeChipEmpty: "🎓 Choose grade",
    gradeAskTitle: "Which grade are you in?",
    gradeAskSub: "We'll match exercises and levels to your grade",
    gradeOther: "I'm not a school student",
    gradeScreenTitle: "My grade",
    gradeScreenSub: "You can change it any time",
    gradeBtn: (n) => `Grade ${n}`,
    kidPracticeTitle: (n) => `📚 Grade ${n} practice`,
    topicsTitle: "Topics",
    navHome: "Home",
    navResults: "Results",
    navStats: "Stats",
    navRating: "Rating",
    qaExam: "Exam",
    qaDuel: "Duel",
    qaGroups: "Groups",
    qaMistakes: "Mistakes",
    heroStreak: (n) => `${n} days`,
    heroRank: (n) => `Rank #${n}`,
    mixedExamTitle: "Mixed / DTM exam",
    mixedExamDesc: "Mixed questions from different topics — DTM-style",
    mixedExamTimeSubtitle: "Choose the time per question",
    mistakeReviewTitle: "Review mistakes",
    mistakeReviewDesc: "A focused test on topics you've missed the most",
    mistakeReviewTimeSubtitle: "Choose the time per question",
    groupsTitle: "Groups",
    groupsDesc: "Create a class or friends group and assign homework",
    createGroupBtn: "➕ Create group",
    joinGroupBtn: "🔑 Join a group",
    groupMemberCount: (n) => `${n} members`,
    groupOwnerBadge: "yours",
    noGroupsYet: "You don't have any groups yet",
    groupNamePlaceholder: "Group name (e.g. Class 5-A)",
    joinCodePlaceholder: "Code (e.g. AB12CD)",
    groupDetailTitle: "Group",
    joinCodeLabel: "Join code (share with members)",
    groupMembersTitle: "Members (by correct answers)",
    groupHomeworkTitle: "Homework",
    newHomeworkBtn: "➕ Assign homework",
    noHomeworkYet: "No homework yet",
    homeworkCompletionCount: (done, total) => `${done}/${total} members completed`,
    homeworkDoneLabel: (c, t2) => `Completed: ${c}/${t2} correct`,
    homeworkStartBtn: "▶️ Start",
    homeworkOperationLabel: "Operation type",
    homeworkLevelLabel: "Level",
    homeworkTimeLabel: "Time (per question)",
    homeworkCountLabel: "Number of questions",
    homeworkAssignBtn: "Assign homework",
    duelTitle: "Challenge a friend",
    duelDesc: "Answer the same questions as a friend and compare results",
    duelNewBtn: "🆕 Create a new duel",
    duelJoinBtn: "🔑 Enter code",
    duelCreateBtn: "Create duel and start",
    duelCreatedAlert: (code) => `Duel created! Send this code to your friend: ${code}`,
    duelResultTitle: "Duel result",
    duelResultBtn: "🤝 View duel result",
    duelYou: "You",
    duelNotFinished: "hasn't finished yet",
    duelWaitingForFriend: "Your friend hasn't joined yet",
    duelYouWon: "🎉 You won!",
    duelYouLost: "😔 You lost",
    duelTie: "🤝 It's a tie!",
    duelWaitingMsg: "Your friend hasn't finished yet — check back later",
    duelRefreshBtn: "🔄 Check again",
    myResultsTitle: "My results",
    myResultsDesc: "History of completed tests",
    adminPanelTitle: "Admin panel",
    adminPanelDesc: "Results of all users",
    chooseOperationSubtitle: "Choose a topic",
    chooseLevelSubtitle: "Choose the difficulty level",
    chooseDigitsSubtitle: "Choose the number of digits",
    chooseTimeSubtitle: (label) => `${label} — choose the time per question`,
    finishTestBtn: "🏁 Finish test",
    finishModalTitle: "Finish the test?",
    finishModalBody: (answered, total) => `So far you've answered ${answered} of ${total} questions. Remaining questions won't be counted.`,
    finishModalCancel: "Keep going",
    finishModalConfirm: "🏁 Yes, finish",
    confirmModalTitle: (choice) => `Your answer: ${choice}`,
    confirmModalBody: "Confirm your answer, or think again?",
    rethinkBtn: "🔄 Think again",
    confirmBtn: "✅ Confirm",
    timedOutFeedback: (correct) => `⏰ Time's up — you didn't answer in time. Correct answer: ${correct}`,
    correctFeedback: "✅ Correct!",
    wrongFeedback: (chosen, correct) => `❌ Wrong. You chose: ${chosen}. Correct answer: ${correct}`,
    progressLine: (answered, total) => `${answered} / ${total} questions`,
    testFinishedTitle: "Test finished! 🎉",
    summaryEarly: (total, answered, correct, wrong) => `You answered <b>${answered}</b> of ${total} — <b>${correct}</b> correct, <b>${wrong}</b> wrong`,
    summaryFull: (total, correct, wrong) => `Out of ${total}: <b>${correct}</b> correct, <b>${wrong}</b> wrong`,
    detailBtn: "View details",
    homeBtn: "Main menu",
    noTestsYet: "No tests yet",
    errorTitle: "Error",
    userTestsTitle: (name) => `${name}'s tests`,
    noAnswer: "No answer given",
    timeoutLine: (correct) => `⏰ Time's up — correct answer: ${correct}`,
    questionTimeTaken: (val) => `⏱ Answer time: ${val}`,
    yourAnswerCorrect: (val) => `Your answer: ${val} ✔`,
    yourAnswerWrong: (chosen, correct) => `Your answer: ${chosen} — correct: ${correct}`,
    resultSummary: (total, correct, wrong) => `Out of ${total}: <b>${correct}</b> correct, <b>${wrong}</b> wrong`,
    noUsersYet: "No users yet",
    noUsername: "no username",
    testsCountSuffix: (n) => `${n} test(s)`,
    levelLabel: (d) => `Level ${d}`,
    gradeLabel: (d) => `Grade ${d}`,
    adminTasksBtn: "📋 Assignments",
    tasksTitle: "Assignments",
    tasksAdminDesc: "Assigned tasks and results",
    newTaskBtn: "➕ New assignment",
    adminHomeworkBtn: "📚 Homework",
    allHomeworkTitle: "All homework",
    noHomeworkAll: "No homework in any group yet",
    homeworkDeleteConfirm: "Delete this homework? Finished tests stay in the students' results.",
    hwGroupLine: (g, owner) => `👥 ${g} · 👤 ${owner}`,
    hwDoneOf: (d, n) => `✅ ${d}/${n} done`,
    newTaskTitle: "New assignment",
    taskUserLabel: "Assign to",
    taskChooseUser: "— Choose a user —",
    taskItemsLabel: "Tests",
    taskSectionLabel: "Section",
    taskOperationLabel: "Exercise type",
    taskLevelLabel: "Level",
    taskCountLabel: "Number of questions",
    taskTimeLabel: "Time per question",
    taskAddItemBtn: "➕ Add to list",
    taskNoteLabel: "Note (optional)",
    taskNotePlaceholder: "E.g. finish by tomorrow",
    taskSendBtn: "📨 Send",
    taskItemsEmpty: "No tests yet. Pick one above and tap “Add to list”.",
    taskNeedUser: "Choose a user",
    taskNeedItems: "Add at least one test",
    taskPending: "⏳ Not done",
    taskStartBtn: "▶️ Start",
    myTasksTitle: "My assignments",
    myTasksDesc: "Assignments from the admin",
    taskBannerSub: "Tap to complete",
    noTasks: "No assignments yet 🎉",
    noTasksAdmin: "No assignments yet",
    taskDeleteConfirm: "Delete this assignment?",
    taskFilterAll: "All users",
    taskDoneLabel: "Done",
    taskBanner: (n) => `You have ${n} assignment(s)`,
    taskSentOk: (n, notified) => `✅ ${n} assignment(s) sent.${notified ? " The user was notified by the bot." : " (Bot message not delivered — the user may have blocked the bot.)"}`,
    taskQuestionsTime: (n, tl) => `${n} questions · ${tl}`,
    taskStatsLine: (done, total) => `Completed: ${done} / ${total}`,
    taskScore: (c, total, pct) => `${c}/${total} · ${pct}%`,
    chooseGradeSubtitle: "Which grade are you in?",
    shapeNames: { circle: "Circle", triangle: "Triangle", square: "Square", rectangle: "Rectangle", pentagon: "Pentagon", hexagon: "Hexagon" },
    primaryHints: {
      prim_count: "Count row by row, then add the rows together.",
      prim_add_sub: "Count on your fingers or along a number line.",
      prim_mul_table: "Multiplying is adding the same number again: 3 × 4 = 3 + 3 + 3 + 3.",
      prim_compare: "Work out both sides first. The crocodile always eats the bigger number 🐊",
      prim_clock: "The short hand shows the hour, the long hand shows the minutes.",
      prim_word: "Read carefully: did it get more or less?",
      prim_shapes: "Count the corners with your finger.",
      prim_sequence: "Find the difference between neighbouring numbers.",
    },
    starsTitle: ["Try again! 💪", "Good job! 👍", "Great! 🎉", "Excellent! 🏆"],
    digitLabel: (d) => `${d} digits`,
    operations: {
      prim_count: "Counting", prim_add_sub: "Add & subtract", prim_mul_table: "Times tables",
      prim_compare: "Bigger or smaller", prim_clock: "Telling time", prim_word: "Word problems",
      prim_shapes: "Shapes", prim_sequence: "Number patterns",
      mixed_exam: "Mixed / DTM exam", mistake_review: "Review mistakes",
      add: "Addition", sub: "Subtraction", mul: "Multiplication", div: "Division", compare: "Comparison",
      arith_order: "Order of operations", arith_remainder: "Division with remainder", arith_negative: "Negative numbers",
      frac_compare: "Comparison", frac_simplify: "Simplifying", frac_add: "Addition",
      frac_sub: "Subtraction", frac_mul: "Multiplication", frac_div: "Division",
      frac_mixed: "Mixed number", frac_decimal: "Decimal", frac_basic: "Basic fraction",
      percent_of: "Percentage of a number", percent_find_whole: "Find the whole from a percent",
      percent_increase: "Price increase", percent_discount: "Discount",
      percent_profit_loss: "Profit/loss", percent_successive: "Successive percent change",
      algebra_equation: "Equation", algebra_inequality: "Inequality", algebra_expand: "Expanding brackets",
      algebra_simplify: "Simplifying", algebra_exponent: "Exponents", algebra_root: "Roots",
      algebra_system: "Systems of equations",
      geo_perimeter: "Perimeter", geo_area: "Area", geo_volume: "Volume", geo_triangle: "Triangle",
      geo_quad: "Quadrilateral", geo_circle: "Circle", geo_pythagoras: "Pythagorean theorem",
      geo_angles: "Angles",
      func_linear: "Linear function", func_quadratic: "Quadratic function", func_graph: "Graph",
      func_value: "Finding a function's value", func_zeros: "Zeros of a function",
      stat_mean: "Mean", stat_median: "Median", stat_mode: "Mode",
      stat_probability: "Probability", stat_combinatorics: "Combinatorics",
      logic_sequence: "Sequence", logic_odd_one_out: "Find the odd one out",
      logic_age: "Age problems", logic_comparison: "Comparison",
    },
    sections: {
      primary: { label: "Primary school", desc: "Grades 1–4: counting, clocks, tables, word problems" },
      arithmetic: { label: "Arithmetic", desc: "Addition, subtraction, multiplication, division, comparison" },
      fractions: { label: "Fractions", desc: "Operations with fractions" },
      percent: { label: "Percentages", desc: "Percent-related problems" },
      algebra: { label: "Algebra", desc: "Equations, inequalities, working with expressions" },
      geometry: { label: "Geometry", desc: "Perimeter, area, volume and other problems" },
      functions: { label: "Functions", desc: "Working with linear and quadratic functions" },
      statistics: { label: "Probability & Statistics", desc: "Mean, median, probability and more" },
      logic: { label: "Logic problems", desc: "Sequences, odd one out, age and comparison problems" },
    },
    sectionCardDesc: {
      primary: "For grades 1–4",
      fractions: "Working with fractions", percent: "Working with percentages",
      algebra: "Algebraic expressions", geometry: "Geometry problems",
      functions: "Working with functions", statistics: "Probability and statistics",
      logic: "Logical thinking",
      default: "1–5 digit numbers",
    },
    timeOptions: { 30: "30 seconds", 60: "1 minute", 120: "2 minutes", 180: "3 minutes", 300: "5 minutes", 0: "No limit" },
    instructions: {
      prim_add_sub: "Work it out:",
      prim_mul_table: "Work it out:",
      prim_compare: "Which sign is right: <, > or = ?",
      prim_sequence: "Which number is hiding?",
      frac_simplify: "Simplify the fraction:",
      frac_mixed: "Convert to a mixed number:",
      frac_decimal: "Convert to a decimal:",
      logic_sequence: "Continue the sequence:",
      logic_odd_one_out: "Find the odd one out:",
    },
    profitLossWords: { profit: "profit", loss: "loss" },
    remainderWord: "remainder",
    sentences: {
      prim_count: (q) => `How many ${PRIMARY_EMOJIS[q.extra[0]]} are in the picture? Count them!`,
      prim_clock: () => "What time is it?",
      prim_shapes: (q) => q.a === 0 ? "What is this shape called?"
        : q.a === 1 ? "How many corners does this shape have?"
        : `Each side of the shape is <b>${q.c} cm</b>. What is its perimeter (cm)?`,
      prim_word: (q) => {
        const e = PRIMARY_EMOJIS[q.c] || "🍎";
        const n = PRIMARY_NAMES[q.c % 4];
        switch (q.d) {
          case 0: return `${n} had <b>${q.a}</b> ${e}. Then got <b>${q.b}</b> more ${e}. How many ${e} now?`;
          case 1: return `There were <b>${q.a}</b> ${e} in the basket. <b>${q.b}</b> were taken. How many ${e} are left?`;
          case 2: return `Each box has <b>${q.a}</b> ${e}. How many ${e} are in <b>${q.b}</b> boxes?`;
          case 3: return `<b>${q.a}</b> ${e} were shared equally among <b>${q.b}</b> children. How many ${e} did each get?`;
          case 4: return `${n} bought a notebook (<b>${q.a}</b> sum) and a pen (<b>${q.b}</b> sum). How much was paid in total?`;
          default: return `${n} had <b>${q.a}</b> sum and bought a book for <b>${q.b}</b> sum. How much is left?`;
        }
      },
      frac_basic: (q) => `A whole is divided into <b>${q.b}</b> equal parts, and <b>${q.a}</b> of them are taken. What fraction represents this?`,
      func_linear: (q) => `For y = ${formatLinearExpr(q.a, q.b)}, find the value of y when x = ${q.c}.`,
      func_quadratic: (q) => `For y = ${formatQuadraticExpr(q.a, q.b, q.c)}, find the value of y when x = ${q.d}.`,
      func_graph: (q) => `At what point does the line y = ${formatLinearExpr(q.a, q.b)} cross the Y-axis (the y-value)?`,
      func_value: (q) => (q.d === null || q.d === undefined)
        ? `If f(x) = ${formatLinearExpr(q.a, q.b)}, find f(${q.c}).`
        : `If f(x) = ${formatQuadraticExpr(q.a, q.b, q.c)}, find f(${q.d}).`,
      func_zeros: (q) => `Find the zero of the function y = ${formatLinearExpr(q.a, q.b)} (the x-value where the graph crosses the X-axis).`,
      stat_mean: (q) => `Find the mean of the following numbers: ${q.extra.join(", ")}.`,
      stat_median: (q) => `Find the median of the following numbers: ${q.extra.join(", ")}.`,
      stat_mode: (q) => `Find the mode (most frequent value) of the following numbers: ${q.extra.join(", ")}.`,
      stat_probability: (q) => `A box has <b>${q.b}</b> balls, <b>${q.a}</b> of which are red. What is the probability of picking a red ball at random?`,
      stat_combinatorics: (q) => `In how many ways can <b>${q.a}</b> people be arranged in a row?`,
      percent_of: (q) => `What is <b>${q.b}%</b> of ${q.a}?`,
      percent_find_whole: (q) => `<b>${q.b}%</b> of a number is ${q.a}. What is that number?`,
      percent_increase: (q) => `A price of ${q.a} increased by <b>${q.b}%</b>. What is the new price?`,
      percent_discount: (q) => `An item priced at ${q.a} got a <b>${q.b}%</b> discount. What is the discounted price?`,
      percent_profit_loss: (q) => `An item costing ${q.a} was sold for ${q.b}. What percent profit or loss was made?`,
      percent_successive: (q) => {
        const dir1 = q.b >= 0 ? "increased" : "decreased";
        const dir2 = q.c >= 0 ? "increased" : "decreased";
        return `${q.a} first <b>${dir1}</b> by ${Math.abs(q.b)}%, then <b>${dir2}</b> by ${Math.abs(q.c)}%. What is the final value?`;
      },
      geo_perimeter: (q) => `Find the perimeter of a rectangle with sides <b>${q.a}</b> and <b>${q.b}</b>.`,
      geo_area: (q) => `Find the area of a rectangle with sides <b>${q.a}</b> and <b>${q.b}</b>.`,
      geo_volume: (q) => `Find the volume of a rectangular prism with dimensions <b>${q.a}</b>, <b>${q.b}</b> and <b>${q.c}</b>.`,
      geo_triangle: (q) => `Find the area of a triangle with base <b>${q.a}</b> and height <b>${q.b}</b>.`,
      geo_quad: (q) => `Find the area of a trapezoid with bases <b>${q.a}</b> and <b>${q.b}</b> and height <b>${q.c}</b>.`,
      geo_circle: (q) => q.c === 1
        ? `Find the circumference of a circle with radius <b>${q.a}</b> (π ≈ 3.14).`
        : `Find the area of a circle with radius <b>${q.a}</b> (π ≈ 3.14).`,
      geo_pythagoras: (q) => `Find the hypotenuse of a right triangle with legs <b>${q.a}</b> and <b>${q.b}</b>.`,
      geo_angles: (q) => `Two angles of a triangle are <b>${q.a}°</b> and <b>${q.b}°</b>. Find the third angle.`,
      logic_age: (q) => {
        const diffWord = q.b >= 0 ? "older" : "younger";
        const tail = `The first child is currently <b>${q.a}</b> years old. The second child is <b>${Math.abs(q.b)}</b> years ${diffWord}.`;
        if (q.d === 1) return `${tail} In <b>${q.c}</b> years, what will the sum of their ages be?`;
        return `${tail} In <b>${q.c}</b> years, how old will the second child be?`;
      },
      logic_comparison: (q) => {
        const lines = q.extra.join("<br>");
        const question = q.a === 0 ? "Who (or what) is the biggest?" : "Who (or what) is the smallest?";
        return `${lines}<br><br>${question}`;
      },
    },
    achievements: {
      first_test: { icon: "🎯", label: "First test" },
      streak_3: { icon: "🔥", label: "3-day streak" },
      streak_7: { icon: "🔥", label: "7-day streak" },
      streak_30: { icon: "🔥", label: "30-day streak" },
      correct_50: { icon: "⭐", label: "50 correct answers" },
      correct_200: { icon: "⭐", label: "200 correct answers" },
      correct_1000: { icon: "🏆", label: "1000 correct answers" },
      perfect_score: { icon: "💯", label: "Perfect score (20/20)" },
    },
    statsTitle: "My stats",
    statsDesc: "Streak, achievements and results by topic",
    streakCardTitle: "🔥 Daily streak",
    streakCurrent: (n) => `Current streak: <b>${n} days</b>`,
    streakLongest: (n) => `Longest streak: <b>${n} days</b>`,
    rankCardTitle: "🏆 Leaderboard",
    rankLine: (rank, points) => `You're in <b>#${rank}</b> place (${points} points)`,
    noRankYet: "You're not ranked yet — finish your first test!",
    viewLeaderboardBtn: "View full leaderboard",
    topicStatsTitle: "Results by topic",
    noTopicStatsYet: "No tests taken yet",
    certificateBtn: "🎓 Download certificate",
    achievementsTitle: "Achievements",
    referralCardTitle: "🎁 Invite a friend",
    referralDesc: "Every friend who registers through your link is counted here.",
    referralCount: (n) => `Friends invited: <b>${n}</b>`,
    referralCodeLabel: "Your code:",
    referralNoLink: "A shareable link needs BOT_USERNAME configured on the bot — share the code for now.",
    copyBtn: "📋 Copy",
    copiedMsg: "Copied!",
    leaderboardTitle: "Leaderboard",
    leaderboardDesc: "Top 10 users by correct answers",
    noLeaderboardYet: "No one is on the leaderboard yet",
    pointsSuffix: (n) => `${n} points`,
    adminExportBtn: "📥 Download as Excel",
    adminAnalyticsBtn: "📊 Analytics",
    adminBroadcastBtn: "📢 Send message",
    analyticsSummaryTitle: "Overall stats",
    analyticsTotalUsers: (n) => `👤 Total users: ${n}`,
    analyticsTotalAttempts: (n) => `📝 Finished tests: ${n}`,
    analyticsTotalQuestions: (n) => `❓ Questions answered: ${n}`,
    analyticsDauTitle: "Daily active users (last 7 days)",
    analyticsPopularTitle: "Most popular topics",
    broadcastDesc: "The message will be sent to all registered users via Telegram",
    broadcastPlaceholder: "Type your message here...",
    broadcastSendBtn: "📤 Send",
    broadcastConfirm: "Send this message to ALL users?",
    broadcastResult: (sent, failed, total) => `✅ Sent: ${sent} / ${total}${failed ? ` (❌ failed: ${failed})` : ""}`,
    adminResetBtn: "🗑 Reset everything",
    resetWarningTitle: "WARNING — this cannot be undone!",
    resetWarningBody: "This will PERMANENTLY delete all users, tests, groups, homework and duels — the bot will go back to a freshly-installed state. Only your admin rights are kept. A backup is taken automatically before deleting.",
    resetConfirmLabel: (phrase) => `Type "${phrase}" exactly to continue:`,
    resetConfirmPlaceholder: "Type here",
    resetConfirmBtn: "Yes, delete everything",
    resetSuccessMsg: (file) => `✅ All data deleted. Backup saved: ${file}`,
    deleteUserBtn: "Delete user",
    deleteUserConfirm: (name) => `Permanently delete ${name}? All their tests, and their group and achievements if any, will be deleted too. This cannot be undone.`,
    recommendedBadge: "✨ Recommended",
    newAchievementToast: (label) => `🎉 New achievement: ${label}!`,
    streakToast: (n) => `🔥 ${n}-day streak!`,
    freezeUsedToast: "🧊 Your streak was frozen — missing one day won't break it!",
    freezeAvailable: "🧊 Freeze ready: missing 1 day won't break your streak",
    freezeUnavailable: "🧊 Freeze already used (1 per 7 days)",
    explanationLabel: "Solution:",
    hintBtn: "💡 Hint",
    hintLabel: "💡 Hint:",
    submitAnswerBtn: "Check",
    switchToTypedBtn: "⌨️ Type your answer",
    switchToChoiceBtn: "🔢 Choose from options",
    adminIconsBtn: "🖼 Icon settings",
    iconSettingsTitle: "Icon settings",
    iconSettingsDesc: "Replace any icon in the Mini App with your own uploaded image",
    iconSectionRowDesc: "Configure this section's icon and its operations' icons",
    iconAchievementsGroup: "Achievement icons",
    iconAchievementsGroupDesc: "A separate icon for each achievement",
    iconMiscGroup: "Other icons",
    iconMiscGroupDesc: "Icons for the remaining main menu items",
    iconUploadBtn: "🖼 Upload",
    iconResetBtn: "↺ Reset to default",
    iconResetConfirm: "Reset this icon back to its default?",
    iconUploadHint: "PNG format, transparent background. Recommended size: square, e.g. 512×512 pixels. The uploaded image will be auto-fitted.",
    iconSectionOpsHeading: "Operations in this section",
    iconGroupOwnerLabel: "Group owner badge",
    iconGroupMemberLabel: "Group member badge",
  },
};

function t(key, ...args) {
  const dict = I18N[LANG] || I18N.uz;
  const entry = dict[key] !== undefined ? dict[key] : I18N.uz[key];
  if (typeof entry === "function") {
    // Ba'zi joylarda t("key")(arg1, arg2) ko'rinishida chaqiriladi (funksiyani
    // qaytarib, keyin darhol chaqiradi), ba'zilarida esa t("key", arg1) — ikkalasi
    // ham ishlashi uchun: argument berilmagan bo'lsa funksiyaning o'zini qaytaramiz.
    return args.length > 0 ? entry(...args) : entry;
  }
  return entry;
}

// ---------- Moslashtirilgan ikonkalar (admin yuklagan) ----------
// Har bir ikonka ko'rsatiladigan joyda shu funksiya ishlatiladi: agar admin
// shu slot uchun rasm yuklagan bo'lsa (CONFIG.custom_icons xaritasida bor
// bo'lsa) o'sha rasm <img> sifatida, aks holda standart emoji+rangli
// doira (.icon-badge) ko'rsatiladi. extraStyle — o'lcham kabi qo'shimcha
// inline uslublar uchun (ixtiyoriy).
function iconHtml(slotKey, defaultEmoji, color, extraStyle) {
  const url = CONFIG && CONFIG.custom_icons && CONFIG.custom_icons[slotKey];
  const style = extraStyle || "";
  if (url) {
    return `<img class="icon-badge-img" src="${url}" alt="" style="${style}">`;
  }
  return `<div class="icon-badge" style="--c:${color};${style}">${defaultEmoji}</div>`;
}

// Bare variant — rangli .icon-badge "quti"siz joylar uchun (masalan yutuq
// belgilari): moslashtirilgan rasm bo'lsa <img>, bo'lmasa sodda emoji matni.
function iconOrEmoji(slotKey, defaultEmoji, extraStyle) {
  const url = CONFIG && CONFIG.custom_icons && CONFIG.custom_icons[slotKey];
  if (url) {
    return `<img class="icon-badge-img" src="${url}" alt="" style="${extraStyle || ""}">`;
  }
  return defaultEmoji;
}

function opLabel(key) {
  const dict = I18N[LANG] || I18N.uz;
  return (dict.operations && dict.operations[key])
    || (CONFIG && CONFIG.operations[key] && CONFIG.operations[key].label)
    || key;
}

function sectionLabel(key) {
  const dict = I18N[LANG] || I18N.uz;
  return (dict.sections[key] && dict.sections[key].label) || key;
}

function sectionDescText(key) {
  const dict = I18N[LANG] || I18N.uz;
  return (dict.sections[key] && dict.sections[key].desc) || "";
}

function sectionCardDesc(key) {
  const dict = I18N[LANG] || I18N.uz;
  return dict.sectionCardDesc[key] || dict.sectionCardDesc.default;
}

function timeLabel(seconds) {
  const dict = I18N[LANG] || I18N.uz;
  return (dict.timeOptions && dict.timeOptions[seconds]) || `${seconds}s`;
}

function instructionFor(op) {
  const dict = I18N[LANG] || I18N.uz;
  return dict.instructions[op];
}

function translateChoiceLabel(op, raw) {
  if (op === "prim_shapes" && typeof raw === "string" && PRIMARY_SHAPES.includes(raw)) {
    const names = (I18N[LANG] || I18N.uz).shapeNames;
    return (names && names[raw]) || raw;
  }
  if (op === "percent_profit_loss" && typeof raw === "string") {
    const words = (I18N[LANG] || I18N.uz).profitLossWords;
    return raw.replace("foyda", words.profit).replace("zarar", words.loss);
  }
  if (op === "arith_remainder" && typeof raw === "string") {
    const word = (I18N[LANG] || I18N.uz).remainderWord;
    return raw.replace("qoldiq", word);
  }
  return raw;
}

function loadStoredLanguage() {
  try {
    return localStorage.getItem(LANG_STORAGE_KEY);
  } catch (e) {
    return null;
  }
}

function storeLanguage(lang) {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch (e) {}
}

// ---------- Yozib javob berish rejimi (add/sub/mul/div uchun) ----------
const TYPED_INPUT_OPS = new Set(["add", "sub", "mul", "div", "prim_add_sub", "prim_mul_table", "prim_count", "prim_word", "prim_sequence"]);
const INPUT_MODE_STORAGE_KEY = "mathbot_input_mode";

function loadInputMode() {
  try {
    const v = localStorage.getItem(INPUT_MODE_STORAGE_KEY);
    return v === "typed" ? "typed" : "choice";
  } catch (e) {
    return "choice";
  }
}

function storeInputMode(mode) {
  try {
    localStorage.setItem(INPUT_MODE_STORAGE_KEY, mode);
  } catch (e) {}
}

async function setLanguage(newLang) {
  LANG = newLang;
  storeLanguage(LANG);
  document.documentElement.lang = LANG;
  if (ME && ME.registered) {
    try {
      await api("/api/language", { method: "POST", body: { language: LANG } });
    } catch (e) {}
  }
  render();
}

function showLanguageModal() {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.id = "lang-modal";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("chooseLanguageTitle")}</h3>
      <div class="lang-options">
        ${LANGS.map((code) => `
          <button class="lang-option-btn${code === LANG ? " active" : ""}" data-lang="${code}">
            <span class="flag">${LANG_META[code].flag}</span> ${LANG_META[code].name}
          </button>
        `).join("")}
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });
  modal.querySelectorAll(".lang-option-btn").forEach((btn) => {
    btn.onclick = async () => {
      const newLang = btn.dataset.lang;
      modal.remove();
      await setLanguage(newLang);
    };
  });
}

// ---------- Temani almashtirish (yorug' / tungi / tizim bo'yicha) ----------
function showThemeModal() {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.id = "theme-modal";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("chooseThemeTitle")}</h3>
      <div class="lang-options">
        ${THEMES.map((th) => `
          <button class="lang-option-btn${th === THEME ? " active" : ""}" data-theme="${th}">
            <span class="flag">${THEME_META[th]}</span> ${t("theme_" + th)}
          </button>
        `).join("")}
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.remove();
  });
  modal.querySelectorAll(".lang-option-btn").forEach((btn) => {
    btn.onclick = () => {
      setTheme(btn.dataset.theme);
      modal.remove();
      render();
    };
  });
}

let CONFIG = null;
let ME = null; // {telegram_id, registered, profile, is_admin}

const state = {
  screen: "loading",
  selection: { section: null, operation: null, digits: null, timePerQuestion: null },
  test: null, // {attempt_id, total_questions, time_per_question, question, progress}
  timer: { deadline: 0, raf: null, total: 0, unlimited: false, startedAt: 0 },
  pendingChoice: null, // tanlangan-lekin-hali-tasdiqlanmagan javob
  lastFeedback: null, // {isCorrect, correctAnswer, chosen, timedOut, operation}
  mistake: null, // xato javobdan keyin: {res, question} — test to'xtab, yechim ko'rsatiladi
  practice: null, // "O'xshash savol" mashqi: {q, answer, chosen, sourceId}
  viewAttemptId: null,
  viewUserId: null,
  viewGroupId: null,
  duelId: null,
  navStack: [],
  inputMode: loadInputMode(), // "choice" | "typed" — add/sub/mul/div uchun javob kiritish uslubi
};

function pushScreen(screen, extra) {
  state.navStack.push({ screen: state.screen, selection: { ...state.selection } });
  Object.assign(state, extra || {});
  state.screen = screen;
  render();
}

function goBack() {
  const prev = state.navStack.pop();
  if (!prev) {
    state.screen = "main";
  } else {
    state.screen = prev.screen;
    state.selection = prev.selection;
  }
  render();
}

// ---------- API helper ----------
async function api(path, options = {}) {
  const res = await fetch(path, {
    method: options.method || "GET",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Init-Data": INIT_DATA,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!res.ok) {
    // Aniq sabab topilmasa HTTP kodi ham ko'rsatiladi (masalan "(404)") —
    // serverdagi muammoni masofadan aniqlashni osonlashtiradi.
    let msg = `${t("genericError")} (${res.status})`;
    try {
      const j = await res.json();
      const errs = I18N[LANG] && I18N[LANG].errors;
      msg = (j.code && errs && errs[j.code]) || j.detail || msg;
    } catch (e) {}
    throw new Error(msg);
  }
  return res.json();
}

async function downloadCertificate(sectionKey, btnEl) {
  const originalText = btnEl ? btnEl.textContent : "";
  if (btnEl) { btnEl.disabled = true; btnEl.textContent = t("loading"); }
  try {
    const res = await fetch(`/api/certificate/${encodeURIComponent(sectionKey)}`, {
      headers: { "X-Telegram-Init-Data": INIT_DATA },
    });
    if (!res.ok) {
      let msg = t("genericError");
      try {
        const j = await res.json();
        const errs = I18N[LANG] && I18N[LANG].errors;
        msg = (j.code && errs && errs[j.code]) || j.detail || msg;
      } catch (e) {}
      throw new Error(msg);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `mathbot_sertifikat_${sectionKey}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (e) {
    alert(e.message);
  } finally {
    if (btnEl) { btnEl.disabled = false; btnEl.textContent = originalText; }
  }
}

// ---------- Bootstrap ----------
async function init() {
  try {
    CONFIG = await api("/api/config");
    ME = await api("/api/me");

    if (ME.registered && ME.profile && ME.profile.language && LANGS.includes(ME.profile.language)) {
      LANG = ME.profile.language;
      storeLanguage(LANG);
      state.screen = "main";
    } else {
      const stored = loadStoredLanguage();
      if (stored && LANGS.includes(stored)) {
        LANG = stored;
        state.screen = ME.registered ? "main" : "register";
      } else {
        state.screen = "language";
      }
    }
    document.documentElement.lang = LANG;
  } catch (e) {
    appEl.innerHTML = `<div class="empty-state">${escapeHtml(t("genericError"))}: ${escapeHtml(e.message)}<br/>${escapeHtml(t("openInTelegram"))}</div>`;
    return;
  }
  render();
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

function dash(v) {
  return v === null || v === undefined ? "—" : escapeHtml(String(v));
}

// ---------- Kasr ko'rinishi (numerator ustida, denominator ostida) ----------
function fracHtml(n, d) {
  return `<span class="frac"><span class="num">${dash(n)}</span><span class="den">${dash(d)}</span></span>`;
}

// ---------- Geometriya uchun oddiy SVG diagramma (javobni oshkor qilmaydi) ----------
const GEO_DIAGRAM_OPS = new Set(["geo_perimeter", "geo_area", "geo_triangle", "geo_quad", "geo_circle", "geo_pythagoras"]);

function geoDiagramSvg(q) {
  if (!GEO_DIAGRAM_OPS.has(q.operation)) return "";
  const wrap = (inner) => `<div class="geo-diagram"><svg viewBox="0 0 220 140" width="100%" height="130" xmlns="http://www.w3.org/2000/svg">${inner}</svg></div>`;

  switch (q.operation) {
    case "geo_perimeter":
    case "geo_area": {
      const x = 30, y = 20, w = 160, h = 85;
      return wrap(`
        <rect x="${x}" y="${y}" width="${w}" height="${h}" class="geo-shape" stroke-width="3"/>
        <text x="${x + w / 2}" y="${y - 8}" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.a))}</text>
        <text x="${x - 14}" y="${y + h / 2 + 5}" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.b))}</text>
      `);
    }
    case "geo_triangle": {
      const base = [[20, 115], [190, 115]];
      const apex = [105, 20];
      return wrap(`
        <polygon points="${base[0].join(",")} ${base[1].join(",")} ${apex.join(",")}" class="geo-shape" stroke-width="3"/>
        <line x1="${apex[0]}" y1="${apex[1]}" x2="${apex[0]}" y2="115" class="geo-line" stroke-width="1.5" stroke-dasharray="4,3"/>
        <text x="105" y="132" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.a))}</text>
        <text x="${apex[0] + 14}" y="70" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.b))}</text>
      `);
    }
    case "geo_quad": {
      return wrap(`
        <polygon points="60,20 160,20 200,115 20,115" class="geo-shape" stroke-width="3"/>
        <line x1="60" y1="20" x2="60" y2="115" class="geo-line" stroke-width="1.5" stroke-dasharray="4,3"/>
        <text x="110" y="12" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.a))}</text>
        <text x="110" y="132" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.b))}</text>
        <text x="46" y="70" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.c))}</text>
      `);
    }
    case "geo_circle": {
      return wrap(`
        <circle cx="110" cy="70" r="55" class="geo-shape" stroke-width="3"/>
        <line x1="110" y1="70" x2="165" y2="70" class="geo-line" stroke-width="2"/>
        <circle cx="110" cy="70" r="2.5" class="geo-dot"/>
        <text x="137" y="62" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.a))}</text>
      `);
    }
    case "geo_pythagoras": {
      return wrap(`
        <polygon points="30,115 190,115 30,25" class="geo-shape" stroke-width="3"/>
        <polyline points="30,100 45,100 45,115" class="geo-line" stroke-width="1.5"/>
        <text x="110" y="132" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.a))}</text>
        <text x="14" y="72" text-anchor="middle" font-size="15" class="geo-label">${escapeHtml(String(q.b))}</text>
      `);
    }
    default:
      return "";
  }
}

// ---------- Savol ifodasi (test ekrani va natija tafsiloti uchun umumiy) ----------
function questionExprHtml(q) {
  if (q.display_text) {
    return escapeHtml(q.display_text).replace(/\n/g, "<br>");
  }
  const dict = I18N[LANG] || I18N.uz;
  const sentenceFn = dict.sentences[q.operation];
  if (sentenceFn) return sentenceFn(q);
  switch (q.operation) {
    case "add": case "sub": case "mul": case "div": case "arith_remainder": {
      const symbol = CONFIG.operations[q.operation].symbol;
      return `${q.a} <span class="op-symbol">${symbol}</span> ${q.b}`;
    }
    case "compare":
      return `${q.a} <span class="op-symbol">⚖</span> ${q.b}`;
    case "frac_compare":
      return `${fracHtml(q.a, q.b)} <span class="op-symbol">⚖</span> ${fracHtml(q.c, q.d)}`;
    case "frac_add": case "frac_sub": case "frac_mul": case "frac_div": {
      const symbol = CONFIG.operations[q.operation].symbol;
      return `${fracHtml(q.a, q.b)} <span class="op-symbol">${symbol}</span> ${fracHtml(q.c, q.d)}`;
    }
    case "frac_simplify": case "frac_mixed": case "frac_decimal":
      return fracHtml(q.a, q.b);
    case "algebra_exponent":
      return `${q.a}${superscript(q.b)}`;
    case "algebra_root":
      return `${q.b === 3 ? "∛" : "√"}${q.a}`;
    default:
      return `${q.a} ? ${q.b}`;
  }
}

function questionSuffix(q) {
  if (q.display_text) return "";
  return NO_SUFFIX_OPS.has(q.operation) ? "" : " = ?";
}

// ---------- Xato/to'g'ri javobdan keyin ko'rsatiladigan qisqa yechim
// (til-neytral — faqat sonlar va matematik belgilardan iborat) ----------
const EXPLANATIONS = {
  arith_remainder: (q, ans) => {
    const parts = String(ans).split(" ");
    return `${q.a} = ${parts[0]} × ${q.b} + ${parts[2]}`;
  },
  percent_of: (q, ans) => `${q.a} × ${q.b} ÷ 100 = ${ans}`,
  percent_find_whole: (q, ans) => `${q.a} ÷ ${q.b} × 100 = ${ans}`,
  percent_increase: (q, ans) => `${q.a} + (${q.a} × ${q.b} ÷ 100) = ${ans}`,
  percent_discount: (q, ans) => `${q.a} − (${q.a} × ${q.b} ÷ 100) = ${ans}`,
  percent_profit_loss: (q, ans) => `(${q.b} − ${q.a}) ÷ ${q.a} × 100% = ${translateChoiceLabel("percent_profit_loss", ans)}`,
  percent_successive: (q, ans) => `${q.a} → ×(100${q.b >= 0 ? "+" : ""}${q.b})/100 → ×(100${q.c >= 0 ? "+" : ""}${q.c})/100 = ${ans}`,
  algebra_exponent: (q, ans) => `${q.a}${superscript(q.b)} = ${Array(q.b).fill(q.a).join(" × ")} = ${ans}`,
  algebra_root: (q, ans) => `${ans}${superscript(q.b)} = ${q.a}`,
  geo_perimeter: (q, ans) => `P = 2×(${q.a}+${q.b}) = ${ans}`,
  geo_area: (q, ans) => `S = ${q.a}×${q.b} = ${ans}`,
  geo_volume: (q, ans) => `V = ${q.a}×${q.b}×${q.c} = ${ans}`,
  geo_triangle: (q, ans) => `S = (${q.a}×${q.b})÷2 = ${ans}`,
  geo_quad: (q, ans) => `S = ((${q.a}+${q.b})×${q.c})÷2 = ${ans}`,
  geo_circle: (q, ans) => q.c === 1 ? `L = 2×π×${q.a} ≈ ${ans}` : `S = π×${q.a}² ≈ ${ans}`,
  geo_pythagoras: (q, ans) => `c = √(${q.a}² + ${q.b}²) = ${ans}`,
  geo_angles: (q, ans) => `180° − ${q.a}° − ${q.b}° = ${ans}`,
  func_linear: (q, ans) => `${q.a}×(${q.c}) + (${q.b}) = ${ans}`,
  func_quadratic: (q, ans) => `${q.a}×(${q.d})² + ${q.b}×(${q.d}) + (${q.c}) = ${ans}`,
  func_graph: (q, ans) => `x=0 → y = ${ans}`,
  func_value: (q, ans) => (q.d === null || q.d === undefined)
    ? `${q.a}×(${q.c}) + (${q.b}) = ${ans}`
    : `${q.a}×(${q.d})² + ${q.b}×(${q.d}) + (${q.c}) = ${ans}`,
  func_zeros: (q, ans) => `${q.a}x + ${q.b} = 0 → x = ${ans}`,
  stat_mean: (q, ans) => `(${q.extra.join(" + ")}) ÷ ${q.extra.length} = ${ans}`,
  stat_median: (q, ans) => `${[...q.extra].sort((x, y) => x - y).join(", ")} → Me = ${ans}`,
  stat_mode: (q, ans) => `Mo = ${ans}`,
  stat_probability: (q, ans) => `${q.a}/${q.b} = ${ans}`,
  stat_combinatorics: (q, ans) => `${q.a}! = ${Array.from({ length: q.a }, (_, i) => i + 1).join("×")} = ${ans}`,
  logic_sequence: (q, ans) => `${(q.display_text || "").replace(/,\s*\?$/, "")}, ${ans}`,
  logic_age: (q, ans) => (q.d === 1)
    ? `(${q.a}+${q.c}) + (${q.a}${q.b >= 0 ? "+" : ""}${q.b}+${q.c}) = ${ans}`
    : `${q.a}${q.b >= 0 ? "+" : ""}${q.b}+${q.c} = ${ans}`,
  algebra_equation: (q, ans) => `${q.display_text} → x = ${ans}`,
  algebra_inequality: (q, ans) => `${q.display_text} → ${ans}`,
  algebra_expand: (q, ans) => `${q.display_text} = ${ans}`,
  algebra_simplify: (q, ans) => `${q.display_text} = ${ans}`,
  algebra_system: (q, ans) => `${(q.display_text || "").split("\n").join("; ")} → x = ${ans}`,
  arith_order: (q, ans) => `${q.display_text} = ${ans}`,
  arith_negative: (q, ans) => `${q.display_text} = ${ans}`,
  frac_basic: (q, ans) => `${q.a}/${q.b} = ${ans}`,
  logic_odd_one_out: (q, ans) => `${q.display_text} → ${ans}`,
  logic_comparison: (q, ans) => `${(q.extra || []).join(", ")} → ${ans}`,
  prim_count: (q, ans) => {
    const rows = (q.extra || []).slice(1);
    const same = rows.length > 1 && rows.every((r) => r === rows[0]);
    if (same) return `${rows.length} × ${rows[0]} = ${ans}`;
    return rows.length > 1 ? `${rows.join(" + ")} = ${ans}` : `${PRIMARY_EMOJIS[(q.extra || [0])[0]]} × ${ans}`;
  },
  prim_add_sub: (q, ans) => (q.display_text || "").replace("?", `<b>${ans}</b>`),
  prim_mul_table: (q, ans) => (q.display_text || "").replace("?", `<b>${ans}</b>`),
  prim_compare: (q, ans) => {
    const filled = (q.display_text || "").replace("◯", `<b>${ans}</b>`);
    return (q.display_text || "").includes("+") ? `${filled} → ${q.a} ${ans} ${q.b}` : filled;
  },
  prim_clock: (q, ans) => `🕒 ${ans}`,
  prim_word: (q, ans) => {
    const sign = { 0: "+", 1: "−", 2: "×", 3: ":", 4: "+", 5: "−" }[q.d];
    return `${q.a} ${sign} ${q.b} = ${ans}`;
  },
  prim_shapes: (q, ans) => {
    if (q.a === 2) return `${PRIMARY_SHAPES[q.b] === "square" ? 4 : 3} × ${q.c} = ${ans}`;
    if (q.a === 1) return `${ans}`;
    return null;
  },
  prim_sequence: (q, ans) => {
    const step = q.b === 1 ? `× ${q.a}` : `${q.a > 0 ? "+" : "−"} ${Math.abs(q.a)}`;
    return `${(q.display_text || "").replace("?", `<b>${ans}</b>`)}  (${step})`;
  },
};

// ---------- Boshlang'ich sinflar: rasmli savollar (SVG / emoji) ----------
function primaryVisualHtml(q, compact) {
  switch (q.operation) {
    case "prim_count": {
      const ex = q.extra || [];
      const e = PRIMARY_EMOJIS[ex[0]] || "🍎";
      const rows = ex.slice(1).map((n) => `<div class="kid-count-row">${Array(n).fill(`<span>${e}</span>`).join("")}</div>`).join("");
      return `<div class="kid-visual kid-count${compact ? " compact" : ""}">${rows}</div>`;
    }
    case "prim_clock":
      return `<div class="kid-visual${compact ? " compact" : ""}">${clockSvg(q.a, q.b)}</div>`;
    case "prim_shapes":
      return `<div class="kid-visual${compact ? " compact" : ""}">${shapeSvg(PRIMARY_SHAPES[q.b], q.a === 2 ? q.c : null)}</div>`;
    default:
      return "";
  }
}

function clockSvg(h, m) {
  let ticks = "";
  for (let i = 0; i < 60; i++) {
    const ang = (i / 60) * 2 * Math.PI;
    const big = i % 5 === 0;
    const r1 = big ? 80 : 85, r2 = 90;
    ticks += `<line x1="${100 + r1 * Math.sin(ang)}" y1="${100 - r1 * Math.cos(ang)}" x2="${100 + r2 * Math.sin(ang)}" y2="${100 - r2 * Math.cos(ang)}" class="${big ? "clk-tick-big" : "clk-tick"}"/>`;
  }
  let nums = "";
  for (let n = 1; n <= 12; n++) {
    const ang = (n / 12) * 2 * Math.PI;
    nums += `<text x="${100 + 66 * Math.sin(ang)}" y="${100 - 66 * Math.cos(ang) + 7}" text-anchor="middle" class="clk-num">${n}</text>`;
  }
  const minAng = m * 6;
  const hourAng = (h % 12) * 30 + m * 0.5;
  return `<svg viewBox="0 0 200 200" width="190" height="190" class="kid-clock" aria-hidden="true">
    <circle cx="100" cy="100" r="96" class="clk-face"/>
    ${ticks}${nums}
    <line x1="100" y1="100" x2="100" y2="52" class="clk-hour" transform="rotate(${hourAng} 100 100)"/>
    <line x1="100" y1="108" x2="100" y2="26" class="clk-min" transform="rotate(${minAng} 100 100)"/>
    <circle cx="100" cy="100" r="6" class="clk-center"/>
  </svg>`;
}

function shapeSvg(shape, side) {
  const poly = (n, r, rot) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = rot + (i / n) * 2 * Math.PI;
      pts.push(`${(100 + r * Math.cos(a)).toFixed(1)},${(95 + r * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(" ")}" class="kid-shape"/>`;
  };
  let body = "";
  let labelPos = null;
  switch (shape) {
    case "circle": body = `<circle cx="100" cy="95" r="70" class="kid-shape"/>`; break;
    case "triangle": body = `<polygon points="100,20 180,160 20,160" class="kid-shape"/>`; labelPos = [100, 182]; break;
    case "square": body = `<rect x="35" y="30" width="130" height="130" rx="4" class="kid-shape"/>`; labelPos = [100, 182]; break;
    case "rectangle": body = `<rect x="15" y="50" width="170" height="95" rx="4" class="kid-shape"/>`; break;
    case "pentagon": body = poly(5, 75, -Math.PI / 2); break;
    case "hexagon": body = poly(6, 75, 0); break;
  }
  const label = side && labelPos
    ? `<text x="${labelPos[0]}" y="${labelPos[1]}" text-anchor="middle" class="kid-shape-label">${side} sm</text>` : "";
  return `<svg viewBox="0 0 200 195" width="180" height="175" aria-hidden="true">${body}${label}</svg>`;
}

// ---------- Xatoni qadamma-qadam tushuntirish ("Keling, birga yechamiz") ----------
// Xato javobdan keyin test to'xtaydi: yechim bosqichlari ko'rsatiladi va
// "O'xshash savol" bilan darhol shu turdagi yangi misolni mashq qilish
// mumkin (mashq savoli testga yozilmaydi, ballga ta'sir qilmaydi).
// Qadamlar faqat sonlardan tuziladi (foydalanuvchi matni yo'q) — HTML xavfsiz.
const STEP_TEXT = {
  uz: {
    title: "Keling, birga yechamiz",
    places: ["Birliklar", "O'nliklar", "Yuzliklar", "Minglar", "O'n minglar", "Yuz minglar"],
    colAdd: (p, x, y, c, s) => `${p}: ${x} + ${y}${c ? ` + ${c}` : ""} = ${s}`,
    write: (d) => `${d} ni yozamiz`,
    carry: (c) => `${c} ni keyingi xonaga o'tkazamiz`,
    lent: (d, x) => `(${d} dan 1 ni berganmiz → ${x})`,
    colSub: (p, x, y, s) => `${p}: ${x} − ${y} = ${s}`,
    borrow: (p, x, y) => `${p}: ${x} dan ${y} ni ayirib bo'lmaydi → qo'shni xonadan 1 o'nlik olamiz`,
    makeTen: (a, k) => `${a} ni 10 gacha to'ldiramiz: ${a} + ${k} = 10`,
    rest: (b, k, r) => `${b} dan ${k} ni ishlatdik, qoldi: ${b} − ${k} = ${r}`,
    countOn: (a, seq) => `${a} dan keyin sanaymiz: ${seq}`,
    countBack: (a, seq) => `${a} dan orqaga sanaymiz: ${seq}`,
    subToTen: (a, k) => `Avval 10 gacha ayiramiz: ${a} − ${k} = 10`,
    subRest: (b, k, r) => `${b} ning ${k} tasini ayirdik, yana ${r} ta qoldi`,
    answer: (x) => `Javob: <b>${x}</b>`,
    check: (expr) => `Tekshiramiz: ${expr} ✔`,
    repeatAdd: (n, x) => `${x} ni ${n} marta qo'shamiz`,
    splitFive: (a, b) => `${b} ni 5 va ${b - 5} ga ajratamiz`,
    splitMul: (x, parts) => `${x} ni xonalarga ajratamiz: ${x} = ${parts}`,
    sumParts: "Natijalarni qo'shamiz",
    divAsMul: (b, a) => `Savol: qaysi son ${b} ga ko'paytirilsa, ${a} chiqadi?`,
    missingAddend: "Noma'lum qo'shiluvchi = yig'indi − ma'lum qo'shiluvchi",
    missingSubtrahend: "Noma'lum ayriluvchi = kamayuvchi − ayirma",
    missingMinuend: "Noma'lum kamayuvchi = ayirma + ayriluvchi",
    missingFactor: "Noma'lum ko'paytuvchi = ko'paytma : ma'lum ko'paytuvchi",
    wordKinds: [
      "\"Hammasi nechta?\" deb so'ralyapti — qo'shamiz",
      "\"Nechta qoldi?\" deb so'ralyapti — ayiramiz",
      "Bir xil guruhlar — ko'paytiramiz",
      "Teng bo'lib chiqyapmiz — bo'lamiz",
      "Jami narx — qo'shamiz",
      "Qaytim = berilgan pul − narx",
    ],
    hourHand: (h) => `Qisqa strelka ${h} ni ko'rsatyapti → soat ${h}`,
    hourHandBetween: (h, h2) => `Qisqa strelka ${h} bilan ${h2} orasida → soat hali ${h}`,
    minuteHand: (n, m) => `Uzun strelka ${n} raqamida → ${n} × 5 = ${m} daqiqa`,
    minuteRaw: (m) => `Uzun strelka ${m} daqiqani ko'rsatyapti`,
    minuteZero: "Uzun strelka 12 da → 0 daqiqa (to'liq soat)",
    countRows: "Har bir qatorni sanab, qo'shamiz",
    countEqualRows: (r, n) => `${r} ta qator, har birida ${n} tadan`,
    countOne: "Har birini barmoq bilan bittadan sanaymiz",
    seqLook: (x, y) => `Qo'shni sonlarga qaraymiz: ${x} → ${y}`,
    seqRule: (rule) => `Qoida: har safar ${rule}`,
    calcFirst: "Avval misolni hisoblaymiz",
    cmpLine: (x, s, y) => (s === "=" ? `${x} va ${y} teng` : s === ">" ? `${x} soni ${y} dan katta` : `${x} soni ${y} dan kichik`),
    cmpDigits: "Xonasi ko'p bo'lgan son katta bo'ladi",
    cmpLeft: "Chapdan boshlab raqamlarni birma-bir solishtiramiz",
    perimeter: "Perimetr — barcha tomonlar uzunliklarining yig'indisi",
    sides: (name, n) => `${name}ning ${n} ta tomoni teng`,
    orMul: (expr) => `yoki qisqasi: ${expr}`,
    corners: (name, n) => (n ? `${name}ning ${n} ta burchagi bor` : `${name}da burchak yo'q`),
    shapeIs: (name, n) => (n ? `${n} ta tomon, ${n} ta burchak → ${name}` : `Burchagi yo'q, yumaloq → ${name}`),
    percentOne: (a, v) => `1% = ${a} : 100 = ${v}`,
    percentMul: (b, v, r) => `${b}% = ${v} × ${b} = ${r}`,
    remFit: (b, q, p, a) => `${b} × ${q} = ${p} — bu ${a} dan oshmaydigan eng katta son`,
    remLess: (r, b) => `${r} < ${b} — qoldiq bo'luvchidan kichik bo'lishi shart`,
    similarBtn: "🔁 O'xshash savol",
    continueBtn: "Davom etish ➡",
    practiceTitle: "🔁 Endi o'zing sinab ko'r",
    practiceNote: "Bu mashq — ballga ta'sir qilmaydi",
    practiceCorrect: "✅ To'g'ri! Barakalla 🎉",
    practiceWrong: (c) => `❌ Bu safar ham xato. To'g'ri javob: ${c}`,
    anotherBtn: "🔁 Yana bittasi",
    backToTestBtn: "Testni davom ettirish ➡",
  },
  ru: {
    title: "Давай решим вместе",
    places: ["Единицы", "Десятки", "Сотни", "Тысячи", "Десятки тысяч", "Сотни тысяч"],
    colAdd: (p, x, y, c, s) => `${p}: ${x} + ${y}${c ? ` + ${c}` : ""} = ${s}`,
    write: (d) => `пишем ${d}`,
    carry: (c) => `${c} переносим в следующий разряд`,
    lent: (d, x) => `(${d} отдал 1 → ${x})`,
    colSub: (p, x, y, s) => `${p}: ${x} − ${y} = ${s}`,
    borrow: (p, x, y) => `${p}: из ${x} нельзя вычесть ${y} → занимаем 1 десяток у соседнего разряда`,
    makeTen: (a, k) => `Дополняем ${a} до 10: ${a} + ${k} = 10`,
    rest: (b, k, r) => `Из ${b} взяли ${k}, осталось: ${b} − ${k} = ${r}`,
    countOn: (a, seq) => `Считаем дальше от ${a}: ${seq}`,
    countBack: (a, seq) => `Считаем назад от ${a}: ${seq}`,
    subToTen: (a, k) => `Сначала вычитаем до 10: ${a} − ${k} = 10`,
    subRest: (b, k, r) => `Из ${b} уже вычли ${k}, осталось вычесть ${r}`,
    answer: (x) => `Ответ: <b>${x}</b>`,
    check: (expr) => `Проверка: ${expr} ✔`,
    repeatAdd: (n, x) => `Складываем ${x} ${n} раз(а)`,
    splitFive: (a, b) => `Разбиваем ${b} на 5 и ${b - 5}`,
    splitMul: (x, parts) => `Раскладываем ${x} по разрядам: ${x} = ${parts}`,
    sumParts: "Складываем результаты",
    divAsMul: (b, a) => `Вопрос: какое число нужно умножить на ${b}, чтобы получить ${a}?`,
    missingAddend: "Неизвестное слагаемое = сумма − известное слагаемое",
    missingSubtrahend: "Неизвестное вычитаемое = уменьшаемое − разность",
    missingMinuend: "Неизвестное уменьшаемое = разность + вычитаемое",
    missingFactor: "Неизвестный множитель = произведение : известный множитель",
    wordKinds: [
      "Спрашивают «сколько всего?» — складываем",
      "Спрашивают «сколько осталось?» — вычитаем",
      "Одинаковые группы — умножаем",
      "Делим поровну — делим",
      "Общая цена — складываем",
      "Сдача = данные деньги − цена",
    ],
    hourHand: (h) => `Короткая стрелка указывает на ${h} → ${h} часов`,
    hourHandBetween: (h, h2) => `Короткая стрелка между ${h} и ${h2} → ещё ${h} часов`,
    minuteHand: (n, m) => `Длинная стрелка на ${n} → ${n} × 5 = ${m} минут`,
    minuteRaw: (m) => `Длинная стрелка показывает ${m} минут`,
    minuteZero: "Длинная стрелка на 12 → 0 минут (ровно)",
    countRows: "Считаем каждый ряд и складываем",
    countEqualRows: (r, n) => `${r} ряда(ов), в каждом по ${n}`,
    countOne: "Считаем по одному, показывая пальцем",
    seqLook: (x, y) => `Смотрим на соседние числа: ${x} → ${y}`,
    seqRule: (rule) => `Правило: каждый раз ${rule}`,
    calcFirst: "Сначала вычисляем пример",
    cmpLine: (x, s, y) => (s === "=" ? `${x} и ${y} равны` : s === ">" ? `${x} больше, чем ${y}` : `${x} меньше, чем ${y}`),
    cmpDigits: "Больше то число, у которого больше разрядов",
    cmpLeft: "Сравниваем цифры по очереди слева направо",
    perimeter: "Периметр — сумма длин всех сторон",
    sides: (name, n) => `${name}: ${n} равные стороны`,
    orMul: (expr) => `или короче: ${expr}`,
    corners: (name, n) => (n ? `${name}: ${n} угла(ов)` : `${name}: углов нет`),
    shapeIs: (name, n) => (n ? `${n} стороны(н), ${n} угла(ов) → ${name}` : `Нет углов, круглая → ${name}`),
    percentOne: (a, v) => `1% = ${a} : 100 = ${v}`,
    percentMul: (b, v, r) => `${b}% = ${v} × ${b} = ${r}`,
    remFit: (b, q, p, a) => `${b} × ${q} = ${p} — наибольшее, не больше ${a}`,
    remLess: (r, b) => `${r} < ${b} — остаток всегда меньше делителя`,
    similarBtn: "🔁 Похожий пример",
    continueBtn: "Дальше ➡",
    practiceTitle: "🔁 Теперь попробуй сам",
    practiceNote: "Это тренировка — на баллы не влияет",
    practiceCorrect: "✅ Правильно! Молодец 🎉",
    practiceWrong: (c) => `❌ Снова неверно. Правильный ответ: ${c}`,
    anotherBtn: "🔁 Ещё один",
    backToTestBtn: "Продолжить тест ➡",
  },
  en: {
    title: "Let's solve it together",
    places: ["Ones", "Tens", "Hundreds", "Thousands", "Ten thousands", "Hundred thousands"],
    colAdd: (p, x, y, c, s) => `${p}: ${x} + ${y}${c ? ` + ${c}` : ""} = ${s}`,
    write: (d) => `write ${d}`,
    carry: (c) => `carry ${c} to the next place`,
    lent: (d, x) => `(${d} gave away 1 → ${x})`,
    colSub: (p, x, y, s) => `${p}: ${x} − ${y} = ${s}`,
    borrow: (p, x, y) => `${p}: can't take ${y} from ${x} → borrow 1 ten from the next place`,
    makeTen: (a, k) => `Make ${a} up to 10: ${a} + ${k} = 10`,
    rest: (b, k, r) => `We used ${k} of ${b}, left: ${b} − ${k} = ${r}`,
    countOn: (a, seq) => `Count on from ${a}: ${seq}`,
    countBack: (a, seq) => `Count back from ${a}: ${seq}`,
    subToTen: (a, k) => `First subtract down to 10: ${a} − ${k} = 10`,
    subRest: (b, k, r) => `We took ${k} of ${b}, ${r} more to take away`,
    answer: (x) => `Answer: <b>${x}</b>`,
    check: (expr) => `Check: ${expr} ✔`,
    repeatAdd: (n, x) => `Add ${x} ${n} times`,
    splitFive: (a, b) => `Split ${b} into 5 and ${b - 5}`,
    splitMul: (x, parts) => `Split ${x} by place value: ${x} = ${parts}`,
    sumParts: "Add the results",
    divAsMul: (b, a) => `Question: what number times ${b} makes ${a}?`,
    missingAddend: "Missing addend = sum − known addend",
    missingSubtrahend: "Missing subtrahend = minuend − difference",
    missingMinuend: "Missing minuend = difference + subtrahend",
    missingFactor: "Missing factor = product : known factor",
    wordKinds: [
      "It asks \"how many in total?\" — we add",
      "It asks \"how many are left?\" — we subtract",
      "Equal groups — we multiply",
      "Sharing equally — we divide",
      "Total price — we add",
      "Change = money given − price",
    ],
    hourHand: (h) => `The short hand points to ${h} → ${h} o'clock`,
    hourHandBetween: (h, h2) => `The short hand is between ${h} and ${h2} → still ${h}`,
    minuteHand: (n, m) => `The long hand is on ${n} → ${n} × 5 = ${m} minutes`,
    minuteRaw: (m) => `The long hand shows ${m} minutes`,
    minuteZero: "The long hand is on 12 → 0 minutes (o'clock)",
    countRows: "Count each row and add them up",
    countEqualRows: (r, n) => `${r} rows with ${n} in each`,
    countOne: "Count them one by one, pointing with a finger",
    seqLook: (x, y) => `Look at neighbouring numbers: ${x} → ${y}`,
    seqRule: (rule) => `Rule: each time ${rule}`,
    calcFirst: "First work out the sum",
    cmpLine: (x, s, y) => (s === "=" ? `${x} and ${y} are equal` : s === ">" ? `${x} is greater than ${y}` : `${x} is less than ${y}`),
    cmpDigits: "The number with more digits is greater",
    cmpLeft: "Compare digits one by one from the left",
    perimeter: "Perimeter — the sum of all side lengths",
    sides: (name, n) => `A ${name.toLowerCase()} has ${n} equal sides`,
    orMul: (expr) => `or shorter: ${expr}`,
    corners: (name, n) => (n ? `A ${name.toLowerCase()} has ${n} corners` : `A ${name.toLowerCase()} has no corners`),
    shapeIs: (name, n) => (n ? `${n} sides, ${n} corners → ${name}` : `No corners, round → ${name}`),
    percentOne: (a, v) => `1% = ${a} : 100 = ${v}`,
    percentMul: (b, v, r) => `${b}% = ${v} × ${b} = ${r}`,
    remFit: (b, q, p, a) => `${b} × ${q} = ${p} — the largest not over ${a}`,
    remLess: (r, b) => `${r} < ${b} — the remainder must be less than the divisor`,
    similarBtn: "🔁 Similar question",
    continueBtn: "Continue ➡",
    practiceTitle: "🔁 Now you try",
    practiceNote: "Practice only — doesn't affect your score",
    practiceCorrect: "✅ Correct! Well done 🎉",
    practiceWrong: (c) => `❌ Not quite. Correct answer: ${c}`,
    anotherBtn: "🔁 One more",
    backToTestBtn: "Back to the test ➡",
  },
};

function stepT() {
  return STEP_TEXT[LANG] || STEP_TEXT.uz;
}

function digitsRev(n) {
  return String(Math.abs(n)).split("").reverse().map(Number);
}

function placeName(i) {
  const p = stepT().places;
  return p[i] || p[p.length - 1];
}

function addSteps(a, b) {
  const S = stepT();
  const sum = a + b;
  if (a < 10 && b < 10) {
    const big = Math.max(a, b), small = Math.min(a, b);
    if (sum > 10 && big < 10 && small >= 2) {
      const k = 10 - big, r = small - k;
      return [S.makeTen(big, k), S.rest(small, k, r), `10 + ${r} = ${sum}`, S.answer(sum)];
    }
    if (small >= 1 && small <= 5) {
      const seq = Array.from({ length: small }, (_, i) => big + i + 1).join(", ");
      return [S.countOn(big, seq), S.answer(sum)];
    }
    return [`${a} + ${b} = ${sum}`, S.answer(sum)];
  }
  if (sum >= 1e6) return null;
  const A = digitsRev(a), B = digitsRev(b);
  const n = Math.max(A.length, B.length);
  const steps = [];
  let carry = 0;
  for (let i = 0; i < n; i++) {
    const x = A[i] || 0, y = B[i] || 0;
    const s = x + y + carry;
    let line = S.colAdd(placeName(i), x, y, carry, s);
    if (i < n - 1 && s >= 10) {
      line += ` → ${S.write(s % 10)}, ${S.carry(1)}`;
      carry = 1;
    } else {
      line += ` → ${S.write(s)}`;
      carry = 0;
    }
    steps.push(line);
  }
  steps.push(S.answer(sum));
  steps.push(S.check(`${sum} − ${b} = ${a}`));
  return steps;
}

function subSteps(a, b) {
  const S = stepT();
  const res = a - b;
  if (a <= 20 && b < 10) {
    const ones = a % 10;
    if (a > 10 && a < 20 && ones < b) {
      const r = b - ones;
      return [S.subToTen(a, ones), S.subRest(b, ones, r), `10 − ${r} = ${10 - r}`, S.answer(res)];
    }
    if (b >= 1 && b <= 5) {
      const seq = Array.from({ length: b }, (_, i) => a - i - 1).join(", ");
      return [S.countBack(a, seq), S.answer(res), S.check(`${res} + ${b} = ${a}`)];
    }
    return [`${a} − ${b} = ${res}`, S.answer(res), S.check(`${res} + ${b} = ${a}`)];
  }
  if (a >= 1e6 || res < 0) return null;
  const A = digitsRev(a), B = digitsRev(b);
  const steps = [];
  let lent = 0;
  for (let i = 0; i < A.length; i++) {
    const orig = A[i];
    const x = orig - lent;
    const y = B[i] || 0;
    // Yuqori xonalarda ayiriladigan raqam qolmagan bo'lsa — shunchaki tushiramiz
    if (i >= B.length && !lent) {
      if (i === A.length - 1 && x === 0) break;
      steps.push(S.colSub(placeName(i), x, 0, x));
      continue;
    }
    if (x < 0) {
      // 0 o'zi ham qo'shni xonadan olib, 1 ni berdi: 10 − 1 = 9 (zanjirli qarz)
      steps.push(S.colSub(placeName(i), "(10 − 1)", y, 9 - y));
      lent = 1;
      continue;
    }
    // Eng yuqori xona nolga aylansa, uni yozmaymiz
    if (i === A.length - 1 && i > 0 && x - y === 0 && x >= y) break;
    const prefix = lent ? `${S.lent(orig, x)} ` : "";
    if (x < y) {
      steps.push(`${prefix}${S.borrow(placeName(i), x, y)}: ${x + 10} − ${y} = ${x + 10 - y}`);
      lent = 1;
    } else {
      steps.push(`${prefix}${S.colSub(placeName(i), x, y, x - y)}`);
      lent = 0;
    }
  }
  steps.push(S.answer(res));
  steps.push(S.check(`${res} + ${b} = ${a}`));
  return steps;
}

function placeParts(x) {
  const d = digitsRev(x);
  const parts = [];
  for (let i = d.length - 1; i >= 0; i--) {
    if (d[i]) parts.push(d[i] * 10 ** i);
  }
  return parts;
}

function mulSteps(a, b) {
  const S = stepT();
  const p = a * b;
  if (a < 10 && b < 10) {
    const n = Math.min(a, b), x = Math.max(a, b);
    if (n <= 1) return [`${a} × ${b} = ${p}`, S.answer(p)];
    if (n <= 5) {
      return [S.repeatAdd(n, x), `${Array(n).fill(x).join(" + ")} = ${p}`, S.answer(p)];
    }
    // ikkalasi ham 5 dan katta: x × n = x × 5 + x × (n − 5)
    return [S.splitFive(x, n), `${x} × 5 = ${x * 5}`, `${x} × ${n - 5} = ${x * (n - 5)}`,
      `${x * 5} + ${x * (n - 5)} = ${p}`, S.answer(p)];
  }
  // Ko'p xonali: kichikroq sonni xonalarga ajratamiz (qismlar soni kam bo'lsin)
  const split = placeParts(b).length <= placeParts(a).length ? b : a;
  const other = split === b ? a : b;
  const parts = placeParts(split);
  if (parts.length > 4) return null;
  if (parts.length === 1) return [`${a} × ${b} = ${p}`, S.answer(p)];
  const steps = [S.splitMul(split, parts.join(" + "))];
  const prods = parts.map((pt) => {
    steps.push(`${other} × ${pt} = ${other * pt}`);
    return other * pt;
  });
  steps.push(`${S.sumParts}: ${prods.join(" + ")} = ${p}`);
  steps.push(S.answer(p));
  return steps;
}

function divSteps(a, b, q) {
  const S = stepT();
  return [S.divAsMul(b, a), `${b} × ${q} = ${a}`, S.answer(q)];
}

function cmpSteps(left, right, sign, leftExpr, rightExpr) {
  const S = stepT();
  const steps = [];
  if (leftExpr || rightExpr) {
    steps.push(S.calcFirst);
    if (leftExpr) steps.push(`${leftExpr} = ${left}`);
    if (rightExpr) steps.push(`${rightExpr} = ${right}`);
  } else if (String(left).length !== String(right).length) {
    steps.push(S.cmpDigits);
  } else if (left >= 10) {
    steps.push(S.cmpLeft);
  }
  steps.push(S.cmpLine(left, sign, right));
  steps.push(S.answer(`${left} ${escapeHtml(sign)} ${right}`));
  return steps;
}

const STEPS = {
  add: (q) => addSteps(q.a, q.b),
  sub: (q) => subSteps(q.a, q.b),
  mul: (q) => mulSteps(q.a, q.b),
  div: (q, ans) => divSteps(q.a, q.b, ans),
  compare: (q, ans) => cmpSteps(q.a, q.b, ans),
  arith_remainder: (q, ans) => {
    const S = stepT();
    const parts = String(ans).split(" ");
    const qt = Number(parts[0]), r = Number(parts[2]);
    if (!Number.isFinite(qt) || !Number.isFinite(r)) return null;
    return [S.remFit(q.b, qt, q.b * qt, q.a), `${q.a} − ${q.b * qt} = ${r}`, S.remLess(r, q.b),
      S.answer(translateChoiceLabel("arith_remainder", ans))];
  },
  percent_of: (q, ans) => {
    const S = stepT();
    const one = Number((q.a / 100).toFixed(4));
    return [S.percentOne(q.a, one), S.percentMul(q.b, one, ans), S.answer(ans)];
  },
  prim_add_sub: (q, ans) => {
    const S = stepT();
    const dt = q.display_text || "";
    const isAdd = q.d === 0;
    const a = q.a, b = q.b, c = q.c;
    if (dt.trim().endsWith("= ?")) return isAdd ? addSteps(a, b) : subSteps(a, b);
    if (dt.trim().startsWith("?")) {
      return isAdd
        ? [S.missingAddend, `${c} − ${b} = ${a}`, S.check(`${a} + ${b} = ${c}`), S.answer(ans)]
        : [S.missingMinuend, `${c} + ${b} = ${a}`, S.check(`${a} − ${b} = ${c}`), S.answer(ans)];
    }
    return isAdd
      ? [S.missingAddend, `${c} − ${a} = ${b}`, S.check(`${a} + ${b} = ${c}`), S.answer(ans)]
      : [S.missingSubtrahend, `${a} − ${c} = ${b}`, S.check(`${a} − ${b} = ${c}`), S.answer(ans)];
  },
  prim_mul_table: (q, ans) => {
    const S = stepT();
    const dt = (q.display_text || "").trim();
    const x = q.a, y = q.b, prod = q.c;
    if (dt.startsWith("?")) {
      return [S.missingFactor, `${prod} : ${y} = ${x}`, S.check(`${x} × ${y} = ${prod}`), S.answer(ans)];
    }
    if (dt.includes(":")) return [S.divAsMul(x, prod), `${x} × ${y} = ${prod}`, S.answer(ans)];
    return mulSteps(x, y);
  },
  prim_word: (q, ans) => {
    const S = stepT();
    const sign = { 0: "+", 1: "−", 2: "×", 3: ":", 4: "+", 5: "−" }[q.d];
    const steps = [S.wordKinds[q.d] || "", `${q.a} ${sign} ${q.b} = ${ans}`];
    if (q.d === 3) steps.push(S.check(`${q.b} × ${ans} = ${q.a}`));
    steps.push(S.answer(ans));
    return steps.filter(Boolean);
  },
  prim_clock: (q, ans) => {
    const S = stepT();
    const h = q.a, m = q.b;
    if (!m) return [S.hourHand(h), S.minuteZero, S.answer(ans)];
    const minuteLine = m % 5 === 0 ? S.minuteHand(m / 5, m) : S.minuteRaw(m);
    return [S.hourHandBetween(h, (h % 12) + 1), minuteLine, S.answer(ans)];
  },
  prim_count: (q, ans) => {
    const S = stepT();
    const rows = (q.extra || []).slice(1);
    if (rows.length > 1 && rows.every((r) => r === rows[0])) {
      return [S.countEqualRows(rows.length, rows[0]), `${rows.length} × ${rows[0]} = ${ans}`, S.answer(ans)];
    }
    if (rows.length > 1) return [S.countRows, `${rows.join(" + ")} = ${ans}`, S.answer(ans)];
    const n = Number(ans);
    const seq = n <= 10 ? Array.from({ length: n }, (_, i) => i + 1).join(", ") : `1, 2, 3, … ${n}`;
    return [S.countOne, seq, S.answer(ans)];
  },
  prim_shapes: (q, ans) => {
    const S = stepT();
    const corners = { circle: 0, triangle: 3, square: 4, rectangle: 4, pentagon: 5, hexagon: 6 };
    const shape = PRIMARY_SHAPES[q.b];
    const names = (I18N[LANG] || I18N.uz).shapeNames || {};
    const name = names[shape] || shape;
    const n = corners[shape];
    if (q.a === 0) return [S.shapeIs(name, n), S.answer(name)];
    if (q.a === 1) return [S.corners(name, n), S.answer(ans)];
    return [S.sides(name, n), S.perimeter, `${Array(n).fill(q.c).join(" + ")} = ${ans}`,
      S.orMul(`${n} × ${q.c} = ${ans}`), S.answer(ans)];
  },
  prim_sequence: (q, ans) => {
    const S = stepT();
    const terms = (q.display_text || "").split(",").map((s) => s.trim());
    const hole = terms.indexOf("?");
    const nums = terms.map((s) => (s === "?" ? null : Number(s)));
    const geometric = q.b === 1;
    const step = q.a;
    const rule = geometric ? `× ${step}` : `${step > 0 ? "+" : "−"} ${Math.abs(step)}`;
    let i = 0;
    while (i < nums.length - 1 && (nums[i] === null || nums[i + 1] === null)) i++;
    const steps = [];
    if (i < nums.length - 1) steps.push(S.seqLook(nums[i], nums[i + 1]));
    steps.push(S.seqRule(rule));
    if (hole > 0 && nums[hole - 1] !== null) {
      steps.push(`${nums[hole - 1]} ${rule} = ${ans}`);
    } else if (hole === 0 && nums[1] !== null) {
      steps.push(geometric ? `${nums[1]} : ${step} = ${ans}` : `${nums[1]} ${step > 0 ? "−" : "+"} ${Math.abs(step)} = ${ans}`);
    }
    steps.push(S.answer(ans));
    return steps;
  },
  prim_compare: (q, ans) => {
    const sides = (q.display_text || "").split("◯").map((s) => s.trim());
    const leftExpr = sides[0] && sides[0].includes("+") ? sides[0] : null;
    const rightExpr = sides[1] && sides[1].includes("+") ? sides[1] : null;
    return cmpSteps(q.a, q.b, ans, leftExpr, rightExpr);
  },
};

// Qadamlar ro'yxati; maxsus qadamlar bo'lmasa — mavjud bir qatorli yechim
function stepsFor(op, q, ans) {
  const fn = STEPS[op];
  if (fn) {
    try {
      const s = fn(q, ans);
      if (s && s.length) return s;
    } catch (e) { /* zaxira variantga o'tamiz */ }
  }
  const ex = EXPLANATIONS[op];
  if (!ex) return null;
  try {
    const line = ex(q, ans);
    return line ? [line] : null;
  } catch (e) {
    return null;
  }
}

function stepsBoxHtml(op, q, ans) {
  const steps = stepsFor(op, q, ans);
  if (!steps) return "";
  return `
    <div class="steps-box">
      <div class="steps-title">🧑‍🏫 ${stepT().title}</div>
      <ol class="steps-list">${steps.map((s) => `<li>${s}</li>`).join("")}</ol>
    </div>`;
}

function lockedChoicesHtml(q, correct, chosen) {
  const big = BIG_CHOICE_OPS.has(q.operation);
  return `
    <div class="answer-grid">
      ${q.choices.map((c) => {
        const cls = c === String(correct) ? " correct" : (c === chosen ? " wrong" : "");
        return `<button class="answer-btn${big ? " compare-btn" : ""}${cls}" disabled>${escapeHtml(translateChoiceLabel(q.operation, c))}</button>`;
      }).join("")}
    </div>`;
}

function questionCardHtml(q) {
  const instruction = instructionFor(q.operation);
  const kidExpr = KID_EXPR_OPS.has(q.operation);
  const wordProblem = !kidExpr && (WORD_PROBLEM_OPS.has(q.operation) || !!q.display_text);
  return `
    <div class="question-card${wordProblem ? " word-problem" : ""}${kidExpr ? " kid-expr" : ""}">
      ${instruction ? `<div class="question-instruction">${instruction}</div>` : ""}
      <div>${questionExprHtml(q)}${questionSuffix(q)}</div>
      ${geoDiagramSvg(q)}
      ${primaryVisualHtml(q)}
    </div>`;
}

// Xato javobdan keyingi ekran: test to'xtaydi, yechim qadamlari ko'rinadi
function renderMistakeView() {
  const m = state.mistake;
  const fb = state.lastFeedback;
  const q = m.question;
  const S = stepT();
  const t_ = state.test;
  const correctDisplay = dash(translateChoiceLabel(q.operation, fb.correctAnswer));
  const chosenDisplay = dash(translateChoiceLabel(q.operation, fb.chosen));
  const banner = fb.timedOut
    ? t("timedOutFeedback")(correctDisplay)
    : t("wrongFeedback")(chosenDisplay, correctDisplay);
  appEl.innerHTML = `
    <div class="test-topbar">
      <div class="progress-line">
        <span>${t("progressLine")(t_.progress.answered, t_.total_questions)}</span>
        <span><span class="stat-correct">✔ ${t_.progress.correct}</span> &nbsp; <span class="stat-wrong">✘ ${t_.progress.wrong}</span></span>
      </div>
    </div>
    <div class="feedback-banner wrong">${banner}</div>
    ${questionCardHtml(q)}
    ${lockedChoicesHtml(q, fb.correctAnswer, fb.chosen)}
    ${stepsBoxHtml(q.operation, q, fb.correctAnswer)}
    <div class="mistake-actions">
      <button class="btn btn-outline" id="btn-similar">${S.similarBtn}</button>
      <button class="btn btn-primary" id="btn-mistake-continue">${S.continueBtn}</button>
    </div>
  `;
  document.getElementById("btn-similar").onclick = () => loadSimilarQuestion(q.id);
  document.getElementById("btn-mistake-continue").onclick = continueAfterMistake;
}

async function loadSimilarQuestion(questionId) {
  const btn = document.getElementById("btn-similar");
  if (btn) { btn.disabled = true; btn.textContent = t("loading"); }
  try {
    const res = await api("/api/tests/similar", { method: "POST", body: { question_id: questionId } });
    state.practice = { q: res.question, answer: res.answer, chosen: null, sourceId: questionId };
    render();
    window.scrollTo(0, 0);
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = stepT().similarBtn; }
    alert(e.message);
  }
}

// "O'xshash savol" mashqi: tasdiqlash oynasisiz, darhol tekshiriladi
function renderPracticeView() {
  const p = state.practice;
  const q = p.q;
  const S = stepT();
  const answered = p.chosen !== null;
  const correct = answered && p.chosen === p.answer;
  const big = BIG_CHOICE_OPS.has(q.operation);
  const choices = answered
    ? lockedChoicesHtml(q, p.answer, p.chosen)
    : `<div class="answer-grid">
        ${q.choices.map((c) => `<button class="answer-btn${big ? " compare-btn" : ""} practice-choice" data-c="${escapeHtml(c)}">${escapeHtml(translateChoiceLabel(q.operation, c))}</button>`).join("")}
      </div>`;
  let after = "";
  if (answered && correct) {
    after = `
      <div class="feedback-banner correct">${S.practiceCorrect}</div>
      <div class="mistake-actions">
        <button class="btn btn-outline" id="btn-similar">${S.anotherBtn}</button>
        <button class="btn btn-primary" id="btn-practice-back">${S.backToTestBtn}</button>
      </div>`;
  } else if (answered) {
    after = `
      <div class="feedback-banner wrong">${S.practiceWrong(dash(translateChoiceLabel(q.operation, p.answer)))}</div>
      ${stepsBoxHtml(q.operation, q, p.answer)}
      <div class="mistake-actions">
        <button class="btn btn-outline" id="btn-similar">${S.anotherBtn}</button>
        <button class="btn btn-primary" id="btn-practice-back">${S.backToTestBtn}</button>
      </div>`;
  }
  appEl.innerHTML = `
    <div class="practice-head">
      <div class="practice-title">${S.practiceTitle}</div>
      <div class="practice-note">${S.practiceNote}</div>
    </div>
    ${questionCardHtml(q)}
    ${choices}
    ${after}
    ${answered ? "" : `<button class="btn btn-outline" id="btn-practice-back" style="margin-top:14px;">${S.backToTestBtn}</button>`}
  `;
  document.querySelectorAll(".practice-choice").forEach((el) => {
    el.onclick = () => {
      state.practice.chosen = el.dataset.c;
      render();
    };
  });
  const sim = document.getElementById("btn-similar");
  if (sim) sim.onclick = () => loadSimilarQuestion(p.sourceId);
  document.getElementById("btn-practice-back").onclick = continueAfterMistake;
}

function continueAfterMistake() {
  const res = state.mistake && state.mistake.res;
  state.mistake = null;
  state.practice = null;
  state.lastFeedback = null; state.mistake = null; state.practice = null;
  state.pendingChoice = null;
  state.hintShown = false;
  answerLocked = false;
  if (!res) { render(); return; }
  if (res.finished) {
    state.test.finished = true;
    state.screen = "test_result";
    render();
  } else {
    state.test.question = res.next_question;
    render();
    startTimer();
  }
  window.scrollTo(0, 0);
}

// HINTS: EXPLANATIONS'dan hosil qilingan, javobni oshkor qilmaydigan maslahat
// (formulaning oxirgi "= javob" yoki "→ javob" qismini olib tashlaydi).
const NO_HINT_OPS = new Set(["frac_basic"]); // javob formula bilan emas, to'g'ridan-to'g'ri aniqlanadi
function hintFor(op, q) {
  const primaryHints = (I18N[LANG] || I18N.uz).primaryHints;
  if (primaryHints && primaryHints[op]) return primaryHints[op];
  if (NO_HINT_OPS.has(op)) return null;
  const fn = EXPLANATIONS[op];
  if (!fn) return null;
  try {
    const full = fn(q, "???");
    const stripped = full.replace(/[=→]\s*\?\?\?\s*%?$/, "").trim();
    if (!stripped || stripped === full.trim()) return null;
    return stripped;
  } catch (e) {
    return null;
  }
}

// ---------- Render dispatch ----------
function render() {
  const out = renderScreen();
  updateBottomNav();
  return out;
}

function renderScreen() {
  switch (state.screen) {
    case "language": return renderLanguageSelect();
    case "register": return renderRegister();
    case "main": return renderMain();
    case "grade_select": return renderGradeSelect();
    case "section": return renderSection();
    case "digits": return renderDigits();
    case "time": return renderTime();
    case "mixed_time": return renderMixedTime();
    case "review_time": return renderReviewTime();
    case "groups": return renderGroups();
    case "group_detail": return renderGroupDetail();
    case "group_homework_new": return renderGroupHomeworkNew();
    case "duel_menu": return renderDuelMenu();
    case "duel_new": return renderDuelNew();
    case "duel_result": return renderDuelResult();
    case "test": return renderTest();
    case "test_result": return renderTestResult();
    case "my_results": return renderResultsList(false, null);
    case "admin_attempts": return renderResultsList(true, state.viewUserId);
    case "result_detail": return renderResultDetail();
    case "admin_users": return renderAdminUsers();
    case "admin_analytics": return renderAdminAnalytics();
    case "admin_broadcast": return renderAdminBroadcast();
    case "admin_reset": return renderAdminReset();
    case "admin_icons": return renderAdminIcons();
    case "admin_icons_section": return renderAdminIconsSection();
    case "admin_icons_achievements": return renderAdminIconsAchievements();
    case "admin_icons_misc": return renderAdminIconsMisc();
    case "stats": return renderStats();
    case "leaderboard": return renderLeaderboard();
    case "admin_tasks": return renderAdminTasks();
    case "admin_homework": return renderAdminHomework();
    case "admin_task_new": return renderAdminTaskNew();
    case "my_tasks": return renderMyTasks();
    default: return renderMain();
  }
}

// Chiziqli (outline) SVG ikonkalar — dizayndagi ingichka ikonkalar uslubida.
const SVG_ICONS = {
  back: '<path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/>',
  home: '<path d="M3 10.5L12 3l9 7.5"/><path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5"/>',
  results: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6"/><path d="M9 12h6"/><path d="M9 16h4"/>',
  stats: '<path d="M4 20V10"/><path d="M10 20V4"/><path d="M16 20v-7"/><path d="M21 20H3"/>',
  rating: '<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0V4z"/><path d="M17 5h3v2a3 3 0 0 1-3 3"/><path d="M7 5H4v2a3 3 0 0 0 3 3"/>',
};
function svgIcon(name, size) {
  const sz = size || 22;
  return `<svg class="svg-icon" width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SVG_ICONS[name] || ""}</svg>`;
}

function headerControls() {
  return `
      <button class="theme-btn" id="btn-theme" title="${t("chooseThemeTitle")}">${THEME_META[THEME]}</button>
      <button class="lang-btn" id="btn-lang">${LANG_META[LANG].flag}</button>`;
}

function header(title, subtitle, showBack) {
  return `
    <div class="header">
      ${showBack ? `<button class="back-btn" id="btn-back" aria-label="Back">${svgIcon("back", 22)}</button>` : ""}
      <div class="header-text">
        <h1>${title}</h1>
        ${subtitle ? `<p class="subtitle">${subtitle}</p>` : ""}
      </div>
      ${headerControls()}
    </div>`;
}

// ---------- Pastki navigatsiya paneli ----------
const TAB_SCREENS = [
  { screen: "main", icon: "home", labelKey: "navHome" },
  { screen: "my_results", icon: "results", labelKey: "navResults" },
  { screen: "stats", icon: "stats", labelKey: "navStats" },
  { screen: "leaderboard", icon: "rating", labelKey: "navRating" },
];

function updateBottomNav() {
  let nav = document.getElementById("bottom-nav");
  const visible = !!ME && ME.registered && TAB_SCREENS.some((tb) => tb.screen === state.screen);
  document.body.classList.toggle("has-bottom-nav", visible);
  if (!visible) {
    if (nav) nav.remove();
    return;
  }
  if (!nav) {
    nav = document.createElement("nav");
    nav.id = "bottom-nav";
    nav.className = "bottom-nav";
    document.body.appendChild(nav);
  }
  nav.innerHTML = TAB_SCREENS.map((tb) => `
    <button class="bottom-nav-item${tb.screen === state.screen ? " active" : ""}" data-screen="${tb.screen}">
      <span class="bottom-nav-icon">${svgIcon(tb.icon, 22)}</span>
      <span class="bottom-nav-label">${t(tb.labelKey)}</span>
    </button>`).join("");
  nav.querySelectorAll(".bottom-nav-item").forEach((btn) => {
    btn.onclick = () => {
      const target = btn.dataset.screen;
      if (target === state.screen) return;
      // Tab'lar orasida o'tish — "orqaga" tarixi asosiy ekrandan boshlanadi.
      state.navStack = target === "main" ? [] : [{ screen: "main", selection: { ...state.selection } }];
      state.screen = target;
      render();
      window.scrollTo(0, 0);
    };
  });
}

function bindHeaderControls() {
  const back = document.getElementById("btn-back");
  if (back) back.onclick = goBack;
  const langBtn = document.getElementById("btn-lang");
  if (langBtn) langBtn.onclick = showLanguageModal;
  const themeBtn = document.getElementById("btn-theme");
  if (themeBtn) themeBtn.onclick = showThemeModal;
}

// ---------- Tilni tanlash (birinchi kirishda) ----------
function renderLanguageSelect() {
  appEl.innerHTML = `
    <div class="header" style="padding-top:24px;">
      <div>
        <h1>Tilni tanlang / Выберите язык / Choose language</h1>
      </div>
    </div>
    <div class="lang-select-grid">
      ${LANGS.map((code) => `
        <div class="lang-select-card" data-lang="${code}">
          <div class="flag-big">${LANG_META[code].flag}</div>
          <div class="lang-name">${LANG_META[code].name}</div>
          <div class="chevron">›</div>
        </div>
      `).join("")}
    </div>
  `;
  document.querySelectorAll(".lang-select-card").forEach((el) => {
    el.onclick = () => {
      LANG = el.dataset.lang;
      storeLanguage(LANG);
      document.documentElement.lang = LANG;
      state.screen = ME.registered ? "main" : "register";
      render();
    };
  });
}

// ---------- Ro'yxatdan o'tish ----------
function renderRegister() {
  appEl.innerHTML = `
    ${header(t("registerTitle"), t("registerSubtitle"))}
    <div class="form-group">
      <label>${t("firstNameLabel")}</label>
      <input id="f_first" type="text" placeholder="${t("firstNamePlaceholder")}" />
    </div>
    <div class="form-group">
      <label>${t("lastNameLabel")}</label>
      <input id="f_last" type="text" placeholder="${t("lastNamePlaceholder")}" />
    </div>
    <div class="form-group">
      <label>${t("fatherNameLabel")}</label>
      <input id="f_father" type="text" placeholder="${t("fatherNamePlaceholder")}" />
    </div>
    <div class="form-row">
      <div class="form-group">
        <label>${t("dayLabel")}</label>
        <select id="f_day">${optionsRange(1, 31)}</select>
      </div>
      <div class="form-group">
        <label>${t("monthLabel")}</label>
        <select id="f_month">${optionsRange(1, 12)}</select>
      </div>
      <div class="form-group">
        <label>${t("yearLabel")}</label>
        <select id="f_year">${optionsRange(2025, 1950, true)}</select>
      </div>
    </div>
    <div id="reg-error" style="color:var(--red-text);font-size:13px;margin-bottom:10px;"></div>
    <button class="btn btn-primary" id="btn-register">${t("continueBtn")}</button>
  `;
  bindHeaderControls();
  document.getElementById("btn-register").onclick = onRegisterSubmit;
}

function optionsRange(start, end, desc) {
  const arr = [];
  if (desc) {
    for (let i = start; i >= end; i--) arr.push(i);
  } else {
    for (let i = start; i <= end; i++) arr.push(i);
  }
  return arr.map((v) => `<option value="${v}">${v}</option>`).join("");
}

async function onRegisterSubmit() {
  const first_name = document.getElementById("f_first").value.trim();
  const last_name = document.getElementById("f_last").value.trim();
  const father_name = document.getElementById("f_father").value.trim();
  const birth_day = parseInt(document.getElementById("f_day").value, 10);
  const birth_month = parseInt(document.getElementById("f_month").value, 10);
  const birth_year = parseInt(document.getElementById("f_year").value, 10);
  const errEl = document.getElementById("reg-error");

  if (!first_name || !last_name || !father_name) {
    errEl.textContent = t("fillAllFields");
    return;
  }
  try {
    const res = await api("/api/register", {
      method: "POST",
      body: { first_name, last_name, father_name, birth_day, birth_month, birth_year, language: LANG },
    });
    ME = { ...ME, registered: true, profile: res.profile };
    state.navStack = [];
    state.screen = "main";
    render();
  } catch (e) {
    errEl.textContent = e.message;
  }
}

// ---------- Asosiy menyu ----------
// ---------- O'quvchi sinfi (profil) ----------
// grade: null/undefined — hali tanlanmagan, 0 — maktab o'quvchisi emas, 1..11.
const MAX_GRADE = 11;
function userGrade() {
  const g = ME && ME.profile ? ME.profile.grade : null;
  return g === undefined ? null : g;
}
function gradeChipText(g) {
  if (g === null) return t("gradeChipEmpty");
  return g === 0 ? t("gradeChipOther") : t("gradeChip")(g);
}
function gradeButtonsHtml(current) {
  const btns = [];
  for (let g = 1; g <= MAX_GRADE; g++) {
    btns.push(`<button class="grade-pick${current === g ? " active" : ""}" data-grade="${g}">${g}</button>`);
  }
  return `
    <div class="grade-pick-grid">${btns.join("")}</div>
    <button class="grade-pick-other${current === 0 ? " active" : ""}" data-grade="0">${t("gradeOther")}</button>`;
}
async function saveGrade(g) {
  await api("/api/profile/grade", { method: "POST", body: { grade: g } });
  if (ME.profile) ME.profile.grade = g;
}
function bindGradeButtons(onSaved) {
  document.querySelectorAll("[data-grade]").forEach((el) => {
    el.onclick = async () => {
      try {
        await saveGrade(parseInt(el.dataset.grade, 10));
        onSaved();
      } catch (e) {
        alert(e.message);
      }
    };
  });
}
function renderGradeSelect() {
  appEl.innerHTML = `
    ${header(t("gradeScreenTitle"), t("gradeScreenSub"), true)}
    <div class="grade-ask">${gradeButtonsHtml(userGrade())}</div>
  `;
  bindHeaderControls();
  bindGradeButtons(goBack);
}

// 1–4-sinf o'quvchisi uchun bosh sahifadagi tezkor mashqlar: bosilsa,
// daraja (sinf) avtomatik qo'yiladi va to'g'ridan-to'g'ri vaqt tanlashga o'tadi.
function kidPracticeHtml(g) {
  const ops = Object.keys(CONFIG.operations).filter((k) => CONFIG.operations[k].section === "primary");
  if (!ops.length) return "";
  const tiles = ops.map((key) => {
    const op = CONFIG.operations[key];
    return `
      <button class="kid-tile" data-kid-op="${key}">
        ${iconHtml(`operation__${key}`, OP_EMOJI[key] || op.symbol, op.color)}
        <span class="kid-tile-label">${opLabel(key)}</span>
      </button>`;
  }).join("");
  return `
    <div class="section-heading">${t("kidPracticeTitle")(g)}</div>
    <div class="kid-tiles">${tiles}</div>`;
}

function renderMain() {
  const name = ME.profile ? `${ME.profile.first_name}` : "";
  const grade = userGrade();
  // 5-sinfdan yuqori (yoki o'quvchi emas) bo'lsa, boshlang'ich sinflar
  // bo'limi ro'yxat oxiriga tushadi; 1–4-sinf uchun u birinchi turadi.
  const sections = CONFIG.sections.slice();
  if (grade !== null && (grade === 0 || grade >= 5)) {
    sections.sort((a, b) => (a.key === "primary") - (b.key === "primary"));
  }
  const askGrade = grade === null && !ME.is_super_admin;
  const gradeAskHtml = askGrade ? `
    <div class="grade-ask">
      <div class="grade-ask-title">${t("gradeAskTitle")}</div>
      <div class="grade-ask-sub">${t("gradeAskSub")}</div>
      ${gradeButtonsHtml(null)}
    </div>` : "";
  const kidHtml = grade >= 1 && grade <= 4 ? kidPracticeHtml(grade) : "";

  const topicRows = sections.map((s) => `
    <div class="list-row" data-section="${s.key}">
      ${iconHtml(`section__${s.key}`, s.icon, s.color)}
      <div class="list-row-text">
        <div class="title">${sectionLabel(s.key)}</div>
        <div class="desc">${sectionDescText(s.key)}</div>
      </div>
      <div class="chevron">›</div>
    </div>
  `).join("");

  const quick = [
    { id: "row-mixed-exam", slot: "misc__mixed_exam", emoji: "🎯", color: "#dc2626", label: t("qaExam") },
    { id: "row-duel", slot: "misc__duel", emoji: "🤝", color: "#db2777", label: t("qaDuel") },
    { id: "row-groups", slot: "misc__groups", emoji: "👥", color: "#0891b2", label: t("qaGroups") },
    { id: "row-mistake-review", slot: "misc__mistake_review", emoji: "🔁", color: "#ea580c", label: t("qaMistakes") },
  ].map((q) => `
    <button class="quick-action" id="${q.id}">
      <span class="quick-action-icon">${iconHtml(q.slot, q.emoji, q.color)}</span>
      <span class="quick-action-label">${q.label}</span>
    </button>`).join("");

  const adminRow = ME.is_admin ? `
    <div class="list-card" style="margin-top:12px;">
      <div class="list-row" id="row-admin">
        ${iconHtml("misc__admin_panel", "🛡", "#4f46e5")}
        <div class="list-row-text">
          <div class="title">${t("adminPanelTitle")}</div>
          <div class="desc">${t("adminPanelDesc")}</div>
        </div>
        <div class="chevron">›</div>
      </div>
    </div>` : "";

  appEl.innerHTML = `
    <div class="home-header">
      <div class="header-text">
        <div class="home-hello">${t("homeHello")}</div>
        <h1 class="home-name">${escapeHtml(name)}</h1>
        <button class="grade-chip" id="btn-grade">${gradeChipText(grade)}</button>
      </div>
      ${headerControls()}
    </div>

    <div class="hero-card" id="hero-card">
      <div class="hero-top">
        <div>
          <div class="hero-label">${t("heroPoints")}</div>
          <div class="hero-value" id="hero-points">—</div>
        </div>
        <div class="hero-chips">
          <span class="hero-chip" id="hero-streak">🔥 —</span>
          <span class="hero-chip hero-chip-ghost" id="hero-rank" hidden></span>
        </div>
      </div>
      <div class="hero-progress-line">
        <span>${t("heroAccuracy")}</span>
        <span id="hero-acc-pct">—</span>
      </div>
      <div class="hero-progress-track"><div class="hero-progress-fill" id="hero-acc-fill" style="width:0%"></div></div>
    </div>

    <div id="task-banner-slot">${taskBannerHtml(ME.pending_tasks || 0)}</div>
    ${gradeAskHtml}
    ${kidHtml}

    <div class="section-heading">${t("quickActionsTitle")}</div>
    <div class="quick-actions">${quick}</div>

    <div class="section-heading">${t("topicsTitle")}</div>
    <div class="list-card">${topicRows}</div>
    ${adminRow}
  `;
  bindHeaderControls();
  document.querySelectorAll(".list-row[data-section]").forEach((el) => {
    el.onclick = () => {
      state.selection = { section: el.dataset.section, operation: null, digits: null, timePerQuestion: null };
      pushScreen("section");
    };
  });
  document.getElementById("row-mixed-exam").onclick = () => pushScreen("mixed_time");
  document.getElementById("row-mistake-review").onclick = () => pushScreen("review_time");
  document.getElementById("row-groups").onclick = () => pushScreen("groups");
  document.getElementById("row-duel").onclick = () => pushScreen("duel_menu");
  document.getElementById("hero-card").onclick = () => pushScreen("stats");
  document.getElementById("btn-grade").onclick = () => pushScreen("grade_select");
  if (askGrade) bindGradeButtons(render);
  document.querySelectorAll("[data-kid-op]").forEach((el) => {
    el.onclick = () => {
      state.selection = { section: "primary", operation: el.dataset.kidOp, digits: grade, timePerQuestion: null };
      pushScreen("time");
    };
  });
  const adminEl = document.getElementById("row-admin");
  if (adminEl) adminEl.onclick = () => pushScreen("admin_users");

  bindTaskBanner();
  loadHeroStats();
  refreshTaskBanner();
}

// ---------- Bosh sahifa: "sizga topshiriq berildi" kartasi ----------
function taskBannerHtml(n) {
  if (!n) return "";
  return `
    <div class="task-banner" id="task-banner">
      <div class="task-banner-icon">📋</div>
      <div class="task-banner-text">
        <div class="title">${t("taskBanner")(n)}</div>
        <div class="desc">${t("taskBannerSub")}</div>
      </div>
      <div class="task-banner-count">${n}</div>
    </div>`;
}
function bindTaskBanner() {
  const el = document.getElementById("task-banner");
  if (el) el.onclick = () => pushScreen("my_tasks");
}
async function refreshTaskBanner() {
  try {
    const res = await api("/api/tasks");
    if (state.screen !== "main") return;
    ME.pending_tasks = res.pending;
    const slot = document.getElementById("task-banner-slot");
    if (slot) { slot.innerHTML = taskBannerHtml(res.pending); bindTaskBanner(); }
  } catch (e) {}
}

// Bosh sahifadagi binafsha kartani statistikalar bilan to'ldiradi (fon
// rejimida — sahifa kutib turmaydi, ma'lumot kelganda yangilanadi).
async function loadHeroStats() {
  try {
    const res = await api("/api/stats");
    if (state.screen !== "main") return;
    const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    const points = res.rank ? res.rank.points : 0;
    set("hero-points", Number(points).toLocaleString("ru-RU"));
    set("hero-streak", `🔥 ${t("heroStreak")((res.streak && res.streak.current) || 0)}`);
    if (res.rank && res.rank.rank) {
      const rk = document.getElementById("hero-rank");
      if (rk) { rk.hidden = false; rk.textContent = `🏆 ${t("heroRank")(res.rank.rank)}`; }
    }
    let total = 0, weighted = 0;
    (res.topic_stats || []).forEach((ts) => { total += ts.total || 0; weighted += (ts.accuracy || 0) * (ts.total || 0); });
    const acc = total ? Math.round(weighted / total) : 0;
    set("hero-acc-pct", `${acc}%`);
    const fill = document.getElementById("hero-acc-fill");
    if (fill) fill.style.width = `${acc}%`;
  } catch (e) {
    // statistika yuklanmasa ham bosh sahifa ishlayveradi
  }
}

// ---------- Bo'lim ichidagi amallar (Arifmetika / Kasrlar / ...) ----------
function renderSection() {
  const sectionKey = state.selection.section;
  const opKeys = Object.keys(CONFIG.operations).filter((k) => CONFIG.operations[k].section === sectionKey);
  const cards = opKeys.map((key) => {
    const op = CONFIG.operations[key];
    return `
      <div class="section-card" data-op="${key}" style="border-color:${op.color}22">
        ${iconHtml(`operation__${key}`, OP_EMOJI[key] || op.symbol, op.color)}
        <div class="title">${opLabel(key)}</div>
        <div class="desc">${sectionCardDesc(sectionKey)}</div>
      </div>`;
  }).join("");

  appEl.innerHTML = `
    ${header(sectionLabel(sectionKey), t("chooseOperationSubtitle"), true)}
    <div class="card-grid">${cards}</div>
  `;
  bindHeaderControls();
  document.querySelectorAll(".section-card").forEach((el) => {
    el.onclick = () => {
      state.selection.operation = el.dataset.op;
      pushScreen("digits");
    };
  });
}

// ---------- Xona / daraja tanlash ----------
// Bo'lim sozlamasi: boshlang'ich sinflarda "daraja" o'rniga "sinf" (1-4).
function sectionMeta(sectionKey) {
  return (CONFIG.sections || []).find((x) => x.key === sectionKey) || {};
}
function levelText(op, d) {
  const meta = sectionMeta(op.section);
  if (meta.level_kind === "grade") return t("gradeLabel")(d);
  return op.section !== "arithmetic" ? t("levelLabel")(d) : t("digitLabel")(d);
}

async function renderDigits() {
  const op = CONFIG.operations[state.selection.operation];
  const useLevelWording = op.section !== "arithmetic";
  const meta = sectionMeta(op.section);
  const isGrade = meta.level_kind === "grade";
  const maxLevel = meta.max_level || CONFIG.max_digits;

  const renderButtons = (recommended) => {
    const buttons = [];
    for (let d = CONFIG.min_digits; d <= maxLevel; d++) {
      const label = levelText(op, d);
      const badge = d === recommended ? `<div class="recommend-badge">${t("recommendedBadge")}</div>` : "";
      buttons.push(`<button class="choice-btn${d === recommended ? " recommended" : ""}" data-d="${d}">${badge}${label}</button>`);
    }
    appEl.innerHTML = `
      ${header(opLabel(state.selection.operation), isGrade ? t("chooseGradeSubtitle") : (useLevelWording ? t("chooseLevelSubtitle") : t("chooseDigitsSubtitle")), true)}
      <div class="choice-grid${isGrade ? " grade-grid" : ""}">${buttons.join("")}</div>
    `;
    bindHeaderControls();
    document.querySelectorAll(".choice-btn").forEach((el) => {
      el.onclick = () => {
        state.selection.digits = parseInt(el.dataset.d, 10);
        pushScreen("time");
      };
    });
  };

  renderButtons(null);
  try {
    const rec = await api(`/api/recommend?operation=${encodeURIComponent(state.selection.operation)}`);
    if (rec.suggested_level && state.screen === "digits") {
      renderButtons(rec.suggested_level);
    }
  } catch (e) {
    // tavsiya ixtiyoriy — xato bo'lsa jim o'tkazib yuboriladi
  }
}

// ---------- Vaqt tanlash ----------
function renderTime() {
  const op = CONFIG.operations[state.selection.operation];
  const levelText_ = levelText(op, state.selection.digits);
  const buttons = CONFIG.time_options
    .map((tOpt) => `<button class="choice-btn" data-s="${tOpt.seconds}">${timeLabel(tOpt.seconds)}</button>`)
    .join("");
  appEl.innerHTML = `
    ${header(opLabel(state.selection.operation), t("chooseTimeSubtitle")(levelText_), true)}
    <div class="choice-grid">${buttons}</div>
  `;
  bindHeaderControls();
  document.querySelectorAll(".choice-btn").forEach((el) => {
    el.onclick = async () => {
      state.selection.timePerQuestion = parseInt(el.dataset.s, 10);
      await startTest();
    };
  });
}

// ---------- Aralash/DTM imtihon: vaqt tanlash ----------
function renderMixedTime() {
  const buttons = CONFIG.time_options
    .map((tOpt) => `<button class="choice-btn" data-s="${tOpt.seconds}">${timeLabel(tOpt.seconds)}</button>`)
    .join("");
  appEl.innerHTML = `
    ${header(t("mixedExamTitle"), t("mixedExamTimeSubtitle"), true)}
    <div class="choice-grid">${buttons}</div>
  `;
  bindHeaderControls();
  document.querySelectorAll(".choice-btn").forEach((el) => {
    el.onclick = async () => {
      await startMixedTest(parseInt(el.dataset.s, 10));
    };
  });
}

async function startMixedTest(timePerQuestion) {
  try {
    const res = await api("/api/tests/start-mixed", {
      method: "POST",
      body: { time_per_question: timePerQuestion },
    });
    state.test = res;
    state.pendingChoice = null;
    state.lastFeedback = null; state.mistake = null; state.practice = null;
    state.hintShown = false;
    state.duelId = null;
    state.navStack = [];
    state.screen = "test";
    render();
    startTimer();
  } catch (e) {
    alert(e.message);
  }
}

// ---------- Xatolarni qayta ko'rish: vaqt tanlash ----------
function renderReviewTime() {
  const buttons = CONFIG.time_options
    .map((tOpt) => `<button class="choice-btn" data-s="${tOpt.seconds}">${timeLabel(tOpt.seconds)}</button>`)
    .join("");
  appEl.innerHTML = `
    ${header(t("mistakeReviewTitle"), t("mistakeReviewTimeSubtitle"), true)}
    <div class="choice-grid">${buttons}</div>
  `;
  bindHeaderControls();
  document.querySelectorAll(".choice-btn").forEach((el) => {
    el.onclick = async () => {
      await startReviewTest(parseInt(el.dataset.s, 10));
    };
  });
}

async function startReviewTest(timePerQuestion) {
  try {
    const res = await api("/api/tests/start-review", {
      method: "POST",
      body: { time_per_question: timePerQuestion },
    });
    state.test = res;
    state.pendingChoice = null;
    state.lastFeedback = null; state.mistake = null; state.practice = null;
    state.hintShown = false;
    state.duelId = null;
    state.navStack = [];
    state.screen = "test";
    render();
    startTimer();
  } catch (e) {
    alert(e.message);
    state.screen = "main";
    render();
  }
}

// ---------- Test boshlash ----------
async function startTest() {
  try {
    const res = await api("/api/tests/start", {
      method: "POST",
      body: {
        operation: state.selection.operation,
        digits: state.selection.digits,
        time_per_question: state.selection.timePerQuestion,
      },
    });
    state.test = res;
    state.pendingChoice = null;
    state.lastFeedback = null; state.mistake = null; state.practice = null;
    state.hintShown = false;
    state.duelId = null;
    state.navStack = [];
    state.screen = "test";
    render();
    startTimer();
  } catch (e) {
    alert(e.message);
  }
}

// ---------- Test ekrani ----------
function renderTest() {
  if (state.practice) return renderPracticeView();
  if (state.mistake) return renderMistakeView();
  const t_ = state.test;
  const q = t_.question;
  const correctPct = t_.total_questions ? (t_.progress.correct / t_.total_questions) * 100 : 0;
  const wrongPct = t_.total_questions ? (t_.progress.wrong / t_.total_questions) * 100 : 0;
  const instruction = instructionFor(q.operation);
  const bigChoices = BIG_CHOICE_OPS.has(q.operation);
  const kidExpr = KID_EXPR_OPS.has(q.operation);
  const wordProblem = !kidExpr && (WORD_PROBLEM_OPS.has(q.operation) || !!q.display_text);

  appEl.innerHTML = `
    <div class="test-topbar">
      <div class="progress-line">
        <span>${t("progressLine")(t_.progress.answered, t_.total_questions)}</span>
        <span><span class="stat-correct">✔ ${t_.progress.correct}</span> &nbsp; <span class="stat-wrong">✘ ${t_.progress.wrong}</span></span>
      </div>
      <div class="progress-bar-track">
        <div class="progress-bar-fill-correct" style="width:${correctPct}%"></div>
        <div class="progress-bar-fill-wrong" style="width:${wrongPct}%"></div>
      </div>
      <div class="timer-wrap">
        <div class="timer-bar-track"><div class="timer-bar-fill" id="timer-fill"></div></div>
        <div class="timer-label" id="timer-label">--</div>
      </div>
    </div>
    ${state.lastFeedback ? renderFeedbackBanner() : ""}
    <div class="question-card${wordProblem ? " word-problem" : ""}${kidExpr ? " kid-expr" : ""}">
      ${instruction ? `<div class="question-instruction">${instruction}</div>` : ""}
      <div>${questionExprHtml(q)}${questionSuffix(q)}</div>
      ${geoDiagramSvg(q)}
      ${primaryVisualHtml(q)}
    </div>
    ${renderHintArea(q)}
    ${renderAnswerArea(q, bigChoices)}
    <button class="btn btn-danger-outline" id="btn-finish-test" style="margin-top:18px;">${t("finishTestBtn")}</button>
  `;

  document.querySelectorAll(".answer-btn").forEach((el) => {
    el.onclick = () => onChooseAnswer(el.dataset.c);
  });
  document.getElementById("btn-finish-test").onclick = showFinishConfirmModal;
  const hintBtn = document.getElementById("btn-hint");
  if (hintBtn) {
    hintBtn.onclick = () => {
      state.hintShown = true;
      render();
    };
  }
  bindAnswerAreaControls(q);
}

function renderAnswerArea(q, bigChoices) {
  const typedEligible = TYPED_INPUT_OPS.has(q.operation);
  if (typedEligible && state.inputMode === "typed") {
    return `
      <div class="typed-answer-wrap">
        <input type="number" inputmode="numeric" class="typed-answer-input" id="typed-answer-input" placeholder="?" autocomplete="off" />
        <button class="btn btn-success" id="btn-typed-submit">${t("submitAnswerBtn")}</button>
      </div>
      <button class="input-mode-toggle" id="btn-toggle-input-mode" type="button">${t("switchToChoiceBtn")}</button>
    `;
  }
  const choiceGrid = `
    <div class="answer-grid" id="answer-grid">
      ${q.choices.map((c, i) => `<button class="answer-btn${bigChoices ? " compare-btn" : ""}" data-c="${escapeHtml(c)}" data-i="${i}">${escapeHtml(translateChoiceLabel(q.operation, c))}</button>`).join("")}
    </div>
  `;
  if (typedEligible) {
    return `${choiceGrid}<button class="input-mode-toggle" id="btn-toggle-input-mode" type="button">${t("switchToTypedBtn")}</button>`;
  }
  return choiceGrid;
}

function bindAnswerAreaControls(q) {
  const toggleBtn = document.getElementById("btn-toggle-input-mode");
  if (toggleBtn) {
    toggleBtn.onclick = () => {
      state.inputMode = state.inputMode === "typed" ? "choice" : "typed";
      storeInputMode(state.inputMode);
      render();
    };
  }
  const typedInput = document.getElementById("typed-answer-input");
  const typedSubmit = document.getElementById("btn-typed-submit");
  if (typedInput && typedSubmit) {
    typedInput.focus();
    const submitTyped = () => {
      const val = typedInput.value.trim();
      if (!val) {
        typedInput.focus();
        return;
      }
      onChooseAnswer(val);
    };
    typedSubmit.onclick = submitTyped;
    typedInput.onkeydown = (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        submitTyped();
      }
    };
  }
}

function renderHintArea(q) {
  const hint = hintFor(q.operation, q);
  if (!hint) return "";
  if (state.hintShown) {
    return `<div class="hint-box"><b>${t("hintLabel")}</b> ${escapeHtml(hint)}</div>`;
  }
  return `<button class="btn btn-outline hint-btn" id="btn-hint" type="button">${t("hintBtn")}</button>`;
}

function showFinishConfirmModal() {
  const t_ = state.test;
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.id = "finish-modal";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("finishModalTitle")}</h3>
      <p>${t("finishModalBody")(t_.progress.answered, t_.total_questions)}</p>
      <div class="btn-row">
        <button class="btn btn-outline" id="btn-finish-cancel">${t("finishModalCancel")}</button>
        <button class="btn btn-danger-outline" id="btn-finish-confirm">${t("finishModalConfirm")}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  document.getElementById("btn-finish-cancel").onclick = () => modal.remove();
  document.getElementById("btn-finish-confirm").onclick = async () => {
    modal.remove();
    await finishTestEarly();
  };
}

async function finishTestEarly() {
  stopTimer();
  try {
    const res = await api(`/api/tests/${state.test.attempt_id}/finish`, { method: "POST" });
    state.test.progress = res.progress;
    state.test.finished = true;
    state.test.streak = res.streak;
    state.test.newAchievements = res.new_achievements || [];
    state.lastFeedback = null; state.mistake = null; state.practice = null;
    state.screen = "test_result";
    render();
  } catch (e) {
    alert(e.message);
  }
}

function explanationHtml(fb) {
  const fn = EXPLANATIONS[fb.operation];
  if (!fn || !fb.question) return "";
  try {
    const text = fn(fb.question, fb.correctAnswer);
    if (!text) return "";
    return `<div class="explanation-box"><b>${t("explanationLabel")}</b> ${text}</div>`;
  } catch (e) {
    return "";
  }
}

function renderFeedbackBanner() {
  const fb = state.lastFeedback;
  const correctDisplay = dash(translateChoiceLabel(fb.operation, fb.correctAnswer));
  const chosenDisplay = dash(translateChoiceLabel(fb.operation, fb.chosen));
  if (fb.timedOut) {
    return `<div class="feedback-banner wrong">${t("timedOutFeedback")(correctDisplay)}</div>${explanationHtml(fb)}`;
  }
  if (fb.isCorrect) {
    return `<div class="feedback-banner correct">${t("correctFeedback")}</div>`;
  }
  return `<div class="feedback-banner wrong">${t("wrongFeedback")(chosenDisplay, correctDisplay)}</div>${explanationHtml(fb)}`;
}

function onChooseAnswer(value) {
  state.pendingChoice = value;
  showConfirmModal();
}

function showConfirmModal() {
  const op = state.test.question.operation;
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.id = "confirm-modal";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("confirmModalTitle")(dash(translateChoiceLabel(op, state.pendingChoice)))}</h3>
      <p>${t("confirmModalBody")}</p>
      <div class="btn-row">
        <button class="btn btn-outline" id="btn-rethink">${t("rethinkBtn")}</button>
        <button class="btn btn-success" id="btn-confirm">${t("confirmBtn")}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  document.getElementById("btn-rethink").onclick = () => {
    state.pendingChoice = null;
    modal.remove();
  };
  document.getElementById("btn-confirm").onclick = () => {
    modal.remove();
    confirmAnswer(false);
  };
}

let answerLocked = false;

async function confirmAnswer(timedOut) {
  if (answerLocked) return;
  answerLocked = true;
  stopTimer();

  const t_ = state.test;
  const q = t_.question;
  const chosen = timedOut ? null : state.pendingChoice;
  const timeTaken = state.timer.unlimited
    ? Date.now() - state.timer.startedAt
    : t_.time_per_question * 1000 - Math.max(0, state.timer.deadline - Date.now());

  // javob tugmalarini vizual belgilash
  document.querySelectorAll(".answer-btn").forEach((el) => {
    el.disabled = true;
    if (el.dataset.c === chosen) el.classList.add("selected");
  });

  try {
    const res = await api("/api/tests/answer", {
      method: "POST",
      body: {
        question_id: q.id,
        selected_answer: chosen,
        time_taken_ms: Math.max(0, Math.round(timeTaken)),
        timed_out: timedOut,
      },
    });

    // to'g'ri/xato ranglarni ko'rsatish
    document.querySelectorAll(".answer-btn").forEach((el) => {
      if (el.dataset.c === String(res.correct_answer)) el.classList.add("correct");
      else if (el.dataset.c === chosen) el.classList.add("wrong");
    });

    state.lastFeedback = {
      isCorrect: res.is_correct,
      correctAnswer: res.correct_answer,
      chosen,
      timedOut,
      operation: q.operation,
      question: q,
    };

    t_.progress = res.progress;
    if (res.finished) {
      state.test.streak = res.streak;
      state.test.newAchievements = res.new_achievements || [];
    }

    if (!res.is_correct) {
      // Xato: avtomatik o'tib ketmaymiz — qisqa pauzadan so'ng
      // "Keling, birga yechamiz" ekrani (qadamlar + o'xshash savol)
      setTimeout(() => {
        // Yechim ekranida javob tugmalari yo'q — qulfni darhol bo'shatamiz
        // (foydalanuvchi orqaga chiqib ketsa ham keyingi test bloklanmaydi)
        answerLocked = false;
        state.mistake = { res, question: q };
        render();
        window.scrollTo(0, 0);
      }, 700);
      return;
    }

    setTimeout(() => {
      answerLocked = false;
      state.pendingChoice = null;
      if (res.finished) {
        state.test.finished = true;
        state.screen = "test_result";
        render();
      } else {
        state.test.question = res.next_question;
        state.lastFeedback = null; state.mistake = null; state.practice = null;
        state.hintShown = false;
        render();
        startTimer();
      }
    }, 1400);
  } catch (e) {
    answerLocked = false;
    alert(e.message);
  }
}

// ---------- Timer ----------
function startTimer() {
  stopTimer();
  const seconds = state.test.time_per_question;
  state.timer.unlimited = !seconds;
  if (state.timer.unlimited) {
    // "Vaqtsiz" rejim: hisoblagich orqaga sanamaydi, faqat sarflangan
    // vaqtni statistikaga yozish uchun boshlanish vaqti saqlanadi.
    state.timer.startedAt = Date.now();
  } else {
    state.timer.total = seconds * 1000;
    state.timer.deadline = Date.now() + seconds * 1000;
  }
  tick();
}

function stopTimer() {
  if (state.timer.raf) {
    cancelAnimationFrame(state.timer.raf);
    state.timer.raf = null;
  }
}

function tick() {
  const fillEl = document.getElementById("timer-fill");
  const labelEl = document.getElementById("timer-label");
  if (!fillEl || !labelEl) return;

  if (state.timer.unlimited) {
    // Orqaga sanoq yo'q — shunchaki sarflangan vaqt ko'rsatiladi, hech
    // qachon avtomatik javob (timeout) bo'lmaydi.
    const elapsedSec = Math.floor((Date.now() - state.timer.startedAt) / 1000);
    fillEl.style.width = "100%";
    fillEl.style.background = "var(--green)";
    labelEl.classList.remove("warn", "danger");
    labelEl.textContent = formatSeconds(elapsedSec);
    state.timer.raf = requestAnimationFrame(tick);
    return;
  }

  const remainingMs = Math.max(0, state.timer.deadline - Date.now());
  const pct = (remainingMs / state.timer.total) * 100;
  const remainingSec = Math.ceil(remainingMs / 1000);

  fillEl.style.width = pct + "%";
  labelEl.textContent = formatSeconds(remainingSec);

  labelEl.classList.remove("warn", "danger");
  fillEl.style.background = "var(--green)";
  if (pct <= 50 && pct > 20) {
    fillEl.style.background = "var(--yellow)";
    labelEl.classList.add("warn");
  } else if (pct <= 20) {
    fillEl.style.background = "var(--red)";
    labelEl.classList.add("danger");
  }

  if (remainingMs <= 0) {
    confirmAnswer(true);
    return;
  }
  state.timer.raf = requestAnimationFrame(tick);
}

function formatSeconds(total) {
  const m = Math.floor(total / 60);
  const s = total % 60;
  if (m > 0) return `${m}:${String(s).padStart(2, "0")}`;
  return `${s}s`;
}

// Statistikada (test tafsilotlarida) bitta savolga sarflangan vaqtni
// o'qish uchun qulay shaklga o'tkazadi: soniya, daqiqa:soniya yoki
// (juda uzoq — masalan "vaqtsiz" rejimda) soat:daqiqa:soniya.
function formatDuration(ms) {
  if (ms === null || ms === undefined) return "";
  const totalSec = Math.round(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  if (m > 0) return `${m}:${String(s).padStart(2, "0")}`;
  return `${s}s`;
}

// ---------- Test yakuni ----------
function renderTestResult() {
  const t_ = state.test;
  const total = t_.total_questions;
  const answered = t_.progress.answered;
  const correct = t_.progress.correct;
  const wrong = t_.progress.wrong;
  const early = answered < total;
  const good = answered > 0 && correct / answered >= 0.7;
  const summaryLine = early
    ? t("summaryEarly")(total, answered, correct, wrong)
    : t("summaryFull")(total, correct, wrong);

  let toasts = "";
  if (t_.streak && t_.streak.current > 1) {
    toasts += `<div class="toast-banner streak">${t("streakToast")(t_.streak.current)}</div>`;
  }
  if (t_.streak && t_.streak.freeze_used) {
    toasts += `<div class="toast-banner streak">${t("freezeUsedToast")}</div>`;
  }
  const dict = I18N[LANG] || I18N.uz;
  (t_.newAchievements || []).forEach((key) => {
    const meta = dict.achievements[key];
    if (meta) toasts += `<div class="toast-banner achievement">${t("newAchievementToast")(`${meta.icon} ${meta.label}`)}</div>`;
  });

  const lastOp = (t_.question && t_.question.operation) || state.selection.operation || "";
  let starsHtml = "";
  if (String(lastOp).startsWith("prim_") && total > 0) {
    const pct = correct / total;
    const stars = pct >= 0.9 ? 3 : pct >= 0.7 ? 2 : pct >= 0.4 ? 1 : 0;
    const titles = (I18N[LANG] || I18N.uz).starsTitle;
    starsHtml = `
      <div class="kid-stars">
        <div class="kid-stars-row">${[0, 1, 2].map((i) => `<span class="kid-star${i < stars ? " on" : ""}" style="animation-delay:${i * 0.18}s">★</span>`).join("")}</div>
        <div class="kid-stars-title">${titles[stars]}</div>
      </div>`;
  }

  appEl.innerHTML = `
    ${header(t("testFinishedTitle"))}
    ${starsHtml}
    <div class="feedback-banner ${good ? "correct" : "wrong"}" style="font-size:18px;padding:22px;">
      ${summaryLine}
    </div>
    ${toasts}
    ${state.duelId ? `<button class="btn btn-success" id="btn-duel-result" style="margin-bottom:10px;">${t("duelResultBtn")}</button>` : ""}
    <button class="btn btn-primary" id="btn-detail">${t("detailBtn")}</button>
    <div style="height:10px"></div>
    <button class="btn btn-outline" id="btn-home">${t("homeBtn")}</button>
  `;
  bindHeaderControls();
  const duelBtn = document.getElementById("btn-duel-result");
  if (duelBtn) {
    duelBtn.onclick = () => {
      state.navStack = [];
      pushScreen("duel_result");
    };
  }
  document.getElementById("btn-detail").onclick = () => {
    state.viewAttemptId = t_.attempt_id;
    state.navStack = [];
    pushScreen("result_detail");
  };
  document.getElementById("btn-home").onclick = () => {
    state.navStack = [];
    state.screen = "main";
    render();
  };
}

// ---------- Natijalar ro'yxati (o'zim / admin) ----------
async function renderResultsList(isAdminView, userId) {
  appEl.innerHTML = `${header(isAdminView ? t("adminPanelTitle") : t("myResultsTitle"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = isAdminView
      ? await api(`/api/admin/users/${userId}/attempts`)
      : await api("/api/results");
    const attempts = res.attempts;
    const title = isAdminView
      ? t("userTestsTitle")(`${res.user.last_name} ${res.user.first_name}`)
      : t("myResultsTitle");

    if (!attempts.length) {
      appEl.innerHTML = `${header(title, null, true)}<div class="empty-state">${t("noTestsYet")}</div>`;
      bindHeaderControls();
      return;
    }

    const rows = attempts.map((a) => {
      const ratio = a.total_questions ? a.correct_count / a.total_questions : 0;
      const scoreClass = ratio >= 0.7 ? "good" : ratio >= 0.4 ? "mid" : "bad";
      const op = CONFIG.operations[a.operation] || {};
      const date = (a.finished_at || a.started_at || "").replace("T", " ").slice(0, 16);
      return `
        <div class="result-row" data-id="${a.id}">
          ${iconHtml(`operation__${a.operation}`, OP_EMOJI[a.operation] || "❓", op.color || "#6366f1", "width:40px;height:40px;font-size:18px;")}
          <div class="meta">
            <div class="title">${opLabel(a.operation)}</div>
            <div class="date">${date}</div>
          </div>
          <div class="score ${scoreClass}">${a.correct_count}/${a.total_questions}</div>
        </div>`;
    }).join("");

    appEl.innerHTML = `${header(title, null, true)}<div>${rows}</div>`;
    bindHeaderControls();
    document.querySelectorAll(".result-row").forEach((el) => {
      el.onclick = () => {
        state.viewAttemptId = parseInt(el.dataset.id, 10);
        pushScreen("result_detail");
      };
    });
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Natija tafsiloti ----------
async function renderResultDetail() {
  appEl.innerHTML = `${header(t("detailBtn"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api(`/api/results/${state.viewAttemptId}`);
    const a = res.attempt;
    const ownerLine = ME.is_admin && res.owner
      ? `<p class="subtitle">${res.owner.last_name} ${res.owner.first_name} ${res.owner.father_name}</p>`
      : "";

    const rows = res.questions.map((q) => {
      let statusClass = "wrong";
      let line;
      const correctDisplay = dash(translateChoiceLabel(q.operation, q.correct_answer));
      const selectedDisplay = dash(translateChoiceLabel(q.operation, q.selected_answer));
      if (q.status === "pending") {
        statusClass = "";
        line = `<span class="ans-line">${t("noAnswer")}</span>`;
      } else if (q.status === "timeout") {
        line = `<span class="ans-line">${t("timeoutLine")(`<span class="correct-val">${correctDisplay}</span>`)}</span>`;
      } else if (q.is_correct) {
        statusClass = "correct";
        line = `<span class="ans-line">${t("yourAnswerCorrect")(`<span class="chosen-correct">${selectedDisplay}</span>`)}</span>`;
      } else {
        statusClass = "wrong";
        line = `<span class="ans-line">${t("yourAnswerWrong")(`<span class="chosen-wrong">${selectedDisplay}</span>`, `<span class="correct-val">${correctDisplay}</span>`)}</span>`;
      }
      const timeLine = (q.status !== "pending" && q.time_taken_ms != null)
        ? `<div class="q-time">${t("questionTimeTaken")(formatDuration(q.time_taken_ms))}</div>`
        : "";
      return `
        <div class="detail-q-row ${statusClass}">
          <div class="expr">${q.order_index + 1}) ${questionExprHtml(q)}${questionSuffix(q)}</div>
          ${primaryVisualHtml(q, true)}
          ${line}
          ${timeLine}
        </div>`;
    }).join("");

    appEl.innerHTML = `
      ${header(opLabel(a.operation), null, true)}
      ${ownerLine}
      <div class="feedback-banner correct" style="margin-bottom:16px;">
        ${t("resultSummary")(a.total_questions, a.correct_count, a.wrong_count)}
      </div>
      ${rows}
    `;
    bindHeaderControls();
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Admin: foydalanuvchilar ----------
async function renderAdminUsers() {
  appEl.innerHTML = `${header(t("adminPanelTitle"), t("adminPanelDesc"), true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/admin/users");
    const topBtns = `
      <div class="btn-row" style="margin-bottom:14px;flex-wrap:wrap;gap:8px;">
        <button class="btn btn-outline" id="btn-admin-export">${t("adminExportBtn")}</button>
        <button class="btn btn-outline" id="btn-admin-analytics">${t("adminAnalyticsBtn")}</button>
        <button class="btn btn-outline" id="btn-admin-broadcast">${t("adminBroadcastBtn")}</button>
        <button class="btn btn-outline" id="btn-admin-icons">${t("adminIconsBtn")}</button>
        ${ME.is_super_admin ? `<button class="btn btn-primary" id="btn-admin-tasks">${t("adminTasksBtn")}</button>` : ""}
        ${ME.is_super_admin ? `<button class="btn btn-outline" id="btn-admin-homework">${t("adminHomeworkBtn")}</button>` : ""}
        ${ME.is_super_admin ? `<button class="btn btn-danger-outline" id="btn-admin-reset">${t("adminResetBtn")}</button>` : ""}
      </div>`;
    if (!res.users.length) {
      appEl.innerHTML = `${header(t("adminPanelTitle"), t("adminPanelDesc"), true)}${topBtns}<div class="empty-state">${t("noUsersYet")}</div>`;
      bindHeaderControls();
      bindAdminExportBtn();
      bindAdminTopBtns();
      return;
    }
    const rows = res.users.map((u) => `
      <div class="admin-user-row" data-id="${u.telegram_id}">
        <div class="admin-user-row-main" data-id="${u.telegram_id}">
          <div class="name">${u.last_name} ${u.first_name} ${u.father_name}${u.is_admin ? " 🛡" : ""}</div>
          <div class="sub">${u.username ? "@" + u.username : t("noUsername")} · ${t("testsCountSuffix")(u.attempts_count)}</div>
          <div class="stats"><span class="c">✔ ${u.total_correct}</span><span class="w">✘ ${u.total_wrong}</span></div>
        </div>
        ${u.telegram_id === ME.telegram_id ? "" : `<button class="admin-user-delete-btn" data-id="${u.telegram_id}" data-name="${escapeHtml(`${u.last_name} ${u.first_name}`)}" type="button" title="${t("deleteUserBtn")}">🗑</button>`}
      </div>`).join("");
    appEl.innerHTML = `${header(t("adminPanelTitle"), t("adminPanelDesc"), true)}${topBtns}<div>${rows}</div>`;
    bindHeaderControls();
    bindAdminExportBtn();
    bindAdminTopBtns();
    document.querySelectorAll(".admin-user-row-main").forEach((el) => {
      el.onclick = () => {
        state.viewUserId = parseInt(el.dataset.id, 10);
        pushScreen("admin_attempts");
      };
    });
    document.querySelectorAll(".admin-user-delete-btn").forEach((el) => {
      el.onclick = async (ev) => {
        ev.stopPropagation();
        const uid = parseInt(el.dataset.id, 10);
        if (!confirm(t("deleteUserConfirm")(el.dataset.name))) return;
        el.disabled = true;
        try {
          await api(`/api/admin/users/${uid}`, { method: "DELETE" });
          const rowEl = el.closest(".admin-user-row");
          if (rowEl) rowEl.remove();
        } catch (e) {
          alert(e.message);
          el.disabled = false;
        }
      };
    });
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

function bindAdminTopBtns() {
  const analyticsBtn = document.getElementById("btn-admin-analytics");
  if (analyticsBtn) analyticsBtn.onclick = () => pushScreen("admin_analytics");
  const broadcastBtn = document.getElementById("btn-admin-broadcast");
  if (broadcastBtn) broadcastBtn.onclick = () => pushScreen("admin_broadcast");
  const resetBtn = document.getElementById("btn-admin-reset");
  if (resetBtn) resetBtn.onclick = () => pushScreen("admin_reset");
  const iconsBtn = document.getElementById("btn-admin-icons");
  if (iconsBtn) iconsBtn.onclick = () => pushScreen("admin_icons");
  const tasksBtn = document.getElementById("btn-admin-tasks");
  if (tasksBtn) tasksBtn.onclick = () => pushScreen("admin_tasks");
  const hwBtn = document.getElementById("btn-admin-homework");
  if (hwBtn) hwBtn.onclick = () => pushScreen("admin_homework");
}

// ---------- Admin: analitika (DAU + ommabop mavzular) ----------
async function renderAdminAnalytics() {
  appEl.innerHTML = `${header(t("adminAnalyticsBtn"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/admin/analytics");
    const dauMax = Math.max(1, ...res.daily_active.map((d) => d.active_users));
    const dauRows = res.daily_active.map((d) => `
      <div class="topic-stat-row">
        <div class="topic-stat-label">${d.day.slice(5)}</div>
        <div class="topic-stat-bar-track"><div class="topic-stat-bar-fill" style="width:${(d.active_users / dauMax) * 100}%"></div></div>
        <div class="topic-stat-pct">${d.active_users}</div>
      </div>`).join("");

    const topicsMax = Math.max(1, ...res.popular_topics.map((tp) => tp.total));
    const topicRows = res.popular_topics.map((tp) => `
      <div class="topic-stat-row">
        <div class="topic-stat-label">${opLabel(tp.operation)}</div>
        <div class="topic-stat-bar-track"><div class="topic-stat-bar-fill" style="width:${(tp.total / topicsMax) * 100}%"></div></div>
        <div class="topic-stat-pct">${tp.total}</div>
      </div>`).join("") || `<div class="empty-state">${t("noTopicStatsYet")}</div>`;

    appEl.innerHTML = `
      ${header(t("adminAnalyticsBtn"), null, true)}
      <div class="stat-card">
        <div class="stat-card-title">${t("analyticsSummaryTitle")}</div>
        <div>${t("analyticsTotalUsers")(res.total_users)}</div>
        <div style="margin-top:4px;">${t("analyticsTotalAttempts")(res.total_attempts)}</div>
        <div style="margin-top:4px;">${t("analyticsTotalQuestions")(res.total_questions_answered)}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">${t("analyticsDauTitle")}</div>
        ${dauRows}
      </div>
      <div class="stat-card">
        <div class="stat-card-title">${t("analyticsPopularTitle")}</div>
        ${topicRows}
      </div>
    `;
    bindHeaderControls();
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Admin: barcha foydalanuvchilarga xabar yuborish ----------
function renderAdminBroadcast() {
  appEl.innerHTML = `
    ${header(t("adminBroadcastBtn"), t("broadcastDesc"), true)}
    <textarea id="broadcast-text" class="broadcast-textarea" rows="6" placeholder="${t("broadcastPlaceholder")}"></textarea>
    <button class="btn btn-success" id="btn-broadcast-send" style="margin-top:12px;">${t("broadcastSendBtn")}</button>
    <div id="broadcast-result" style="margin-top:12px;"></div>
  `;
  bindHeaderControls();
  document.getElementById("btn-broadcast-send").onclick = async () => {
    const textarea = document.getElementById("broadcast-text");
    const resultEl = document.getElementById("broadcast-result");
    const message = textarea.value.trim();
    if (!message) {
      textarea.focus();
      return;
    }
    if (!confirm(t("broadcastConfirm"))) return;
    const btn = document.getElementById("btn-broadcast-send");
    btn.disabled = true;
    resultEl.innerHTML = `<div class="empty-state">${t("loading")}</div>`;
    try {
      const res = await api("/api/admin/broadcast", { method: "POST", body: { message } });
      resultEl.innerHTML = `<div class="feedback-banner correct">${t("broadcastResult")(res.sent, res.failed, res.total)}</div>`;
      textarea.value = "";
    } catch (e) {
      resultEl.innerHTML = `<div class="feedback-banner wrong">${escapeHtml(e.message)}</div>`;
    } finally {
      btn.disabled = false;
    }
  };
}

// ---------- Admin (bosh admin): barcha ma'lumotni tozalash (reset) ----------
const RESET_CONFIRM_PHRASE = "TOZALASH"; // backenddagi RESET_CONFIRM_PHRASE bilan bir xil bo'lishi SHART

function renderAdminReset() {
  appEl.innerHTML = `
    ${header(t("adminResetBtn"), null, true)}
    <div class="feedback-banner wrong" style="margin-bottom:16px;">
      <b>${t("resetWarningTitle")}</b><br/>${t("resetWarningBody")}
    </div>
    <div class="form-group">
      <label>${t("resetConfirmLabel")(RESET_CONFIRM_PHRASE)}</label>
      <input type="text" id="reset-confirm-input" placeholder="${t("resetConfirmPlaceholder")}" autocomplete="off" autocapitalize="off" spellcheck="false" />
    </div>
    <button class="btn btn-danger" id="btn-reset-confirm" disabled>${t("resetConfirmBtn")}</button>
    <div id="reset-result" style="margin-top:12px;"></div>
  `;
  bindHeaderControls();

  const input = document.getElementById("reset-confirm-input");
  const btn = document.getElementById("btn-reset-confirm");
  input.oninput = () => {
    btn.disabled = input.value.trim() !== RESET_CONFIRM_PHRASE;
  };
  btn.onclick = async () => {
    btn.disabled = true;
    const resultEl = document.getElementById("reset-result");
    resultEl.innerHTML = `<div class="empty-state">${t("loading")}</div>`;
    try {
      const res = await api("/api/admin/reset-all", {
        method: "POST",
        body: { confirm_text: input.value.trim() },
      });
      resultEl.innerHTML = `<div class="feedback-banner correct">${t("resetSuccessMsg")(res.backup_file || "-")}</div>`;
      input.disabled = true;
      setTimeout(async () => {
        // Reset tufayli admin o'zining ro'yxatdan o'tish yozuvi ham
        // o'chdi (faqat .env'dagi admin huquqi saqlandi) — ilovani
        // boshidan yuklaymiz, shunda qayta ro'yxatdan o'tish ekrani chiqadi.
        state.navStack = [];
        state.viewAttemptId = null;
        state.viewUserId = null;
        state.viewGroupId = null;
        state.duelId = null;
        try {
          ME = await api("/api/me");
        } catch (e) { /* e'tiborsiz — pastdagi fallback ishlaydi */ }
        state.screen = ME && ME.registered ? "main" : "register";
        render();
      }, 1800);
    } catch (e) {
      resultEl.innerHTML = `<div class="feedback-banner wrong">${escapeHtml(e.message)}</div>`;
      btn.disabled = input.value.trim() !== RESET_CONFIRM_PHRASE;
    }
  };
}

// ---------- Admin: Ikonkalarni sozlash ----------
// Admin mini app ichidagi istalgan ikonkani (bo'lim, amal, yutuq yoki
// boshqa UI belgisi) qo'lda PNG rasm bilan almashtirishi mumkin. Slot
// ro'yxati CONFIG.sections / CONFIG.operations'dan avtomatik hosil
// bo'ladi — backendga yangi bo'lim/amal qo'shilsa, bu yerda ham qo'shimcha
// kod yozmasdan avtomatik paydo bo'ladi. Faqat MISC_ICON_ITEMS (bosh
// menyudagi alohida qatorlar) qo'lda ro'yxatlanadi.
const MISC_ICON_ITEMS = [
  { key: "mixed_exam", emoji: "🎯", color: "#dc2626", labelKey: "mixedExamTitle" },
  { key: "duel", emoji: "🤝", color: "#db2777", labelKey: "duelTitle" },
  { key: "groups", emoji: "👥", color: "#0891b2", labelKey: "groupsTitle" },
  { key: "mistake_review", emoji: "🔁", color: "#ea580c", labelKey: "mistakeReviewTitle" },
  { key: "my_results", emoji: "📊", color: "#14b8a6", labelKey: "myResultsTitle" },
  { key: "stats", emoji: "🔥", color: "#7c3aed", labelKey: "statsTitle" },
  { key: "admin_panel", emoji: "🛡", color: "#0f172a", labelKey: "adminPanelTitle" },
  { key: "group_owner", emoji: "🎓", color: "#0891b2", labelKey: "iconGroupOwnerLabel" },
  { key: "group_member", emoji: "👥", color: "#0891b2", labelKey: "iconGroupMemberLabel" },
];

let _pendingIconUploadSlot = null;

function iconUploadInputEl() {
  let input = document.getElementById("icon-upload-input");
  if (!input) {
    input = document.createElement("input");
    input.type = "file";
    input.accept = "image/png";
    input.id = "icon-upload-input";
    input.style.display = "none";
    document.body.appendChild(input);
    input.onchange = async () => {
      const file = input.files && input.files[0];
      const slotKey = _pendingIconUploadSlot;
      input.value = "";
      _pendingIconUploadSlot = null;
      if (!file || !slotKey) return;
      await doIconUpload(slotKey, file);
    };
  }
  return input;
}

function triggerIconUpload(slotKey) {
  _pendingIconUploadSlot = slotKey;
  iconUploadInputEl().click();
}

async function doIconUpload(slotKey, file) {
  const rowEl = document.querySelector(`.icon-slot-row[data-slot="${slotKey}"]`);
  const btns = rowEl ? rowEl.querySelectorAll("button") : [];
  btns.forEach((b) => (b.disabled = true));
  try {
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch(`/api/admin/icons/${encodeURIComponent(slotKey)}`, {
      method: "POST",
      headers: { "X-Telegram-Init-Data": INIT_DATA },
      body: fd,
    });
    if (!res.ok) {
      let msg = t("genericError");
      try {
        const j = await res.json();
        const errs = I18N[LANG] && I18N[LANG].errors;
        msg = (j.code && errs && errs[j.code]) || j.detail || msg;
      } catch (e) { /* e'tiborsiz */ }
      throw new Error(msg);
    }
    CONFIG = await api("/api/config");
    render();
  } catch (e) {
    alert(e.message);
    btns.forEach((b) => (b.disabled = false));
  }
}

async function doIconReset(slotKey) {
  try {
    await api(`/api/admin/icons/${encodeURIComponent(slotKey)}`, { method: "DELETE" });
    CONFIG = await api("/api/config");
    render();
  } catch (e) {
    alert(e.message);
  }
}

function renderIconSlotRow(slotKey, defaultEmoji, color, label) {
  const hasCustom = !!(CONFIG.custom_icons && CONFIG.custom_icons[slotKey]);
  return `
    <div class="icon-slot-row" data-slot="${slotKey}">
      ${iconHtml(slotKey, defaultEmoji, color)}
      <div class="icon-slot-label">${escapeHtml(label)}</div>
      <div class="icon-slot-actions">
        <button class="btn btn-outline icon-upload-btn" data-slot="${slotKey}" type="button">${t("iconUploadBtn")}</button>
        ${hasCustom ? `<button class="btn btn-danger-outline icon-reset-btn" data-slot="${slotKey}" type="button">${t("iconResetBtn")}</button>` : ""}
      </div>
    </div>`;
}

function bindIconSlotRows() {
  document.querySelectorAll(".icon-upload-btn").forEach((el) => {
    el.onclick = () => triggerIconUpload(el.dataset.slot);
  });
  document.querySelectorAll(".icon-reset-btn").forEach((el) => {
    el.onclick = async () => {
      if (!confirm(t("iconResetConfirm"))) return;
      await doIconReset(el.dataset.slot);
    };
  });
}

function iconUploadHintHtml() {
  return `<div style="margin:6px 0 14px;font-size:13px;color:var(--hint);">${t("iconUploadHint")}</div>`;
}

function renderAdminIcons() {
  const sectionRows = CONFIG.sections.map((s) => `
    <div class="menu-row" data-icon-section="${s.key}">
      ${iconHtml(`section__${s.key}`, s.icon, s.color)}
      <div>
        <div class="title">${sectionLabel(s.key)}</div>
        <div class="desc">${t("iconSectionRowDesc")}</div>
      </div>
      <div class="chevron">›</div>
    </div>`).join("");

  appEl.innerHTML = `
    ${header(t("iconSettingsTitle"), t("iconSettingsDesc"), true)}
    ${sectionRows}
    <div class="menu-row" id="row-icon-achievements">
      <div class="icon-badge" style="--c:#f59e0b">🏅</div>
      <div>
        <div class="title">${t("iconAchievementsGroup")}</div>
        <div class="desc">${t("iconAchievementsGroupDesc")}</div>
      </div>
      <div class="chevron">›</div>
    </div>
    <div class="menu-row" id="row-icon-misc">
      <div class="icon-badge" style="--c:#64748b">✨</div>
      <div>
        <div class="title">${t("iconMiscGroup")}</div>
        <div class="desc">${t("iconMiscGroupDesc")}</div>
      </div>
      <div class="chevron">›</div>
    </div>
  `;
  bindHeaderControls();
  document.querySelectorAll(".menu-row[data-icon-section]").forEach((el) => {
    el.onclick = () => {
      state.iconSectionKey = el.dataset.iconSection;
      pushScreen("admin_icons_section");
    };
  });
  document.getElementById("row-icon-achievements").onclick = () => pushScreen("admin_icons_achievements");
  document.getElementById("row-icon-misc").onclick = () => pushScreen("admin_icons_misc");
}

function renderAdminIconsSection() {
  const sectionKey = state.iconSectionKey;
  const s = CONFIG.sections.find((x) => x.key === sectionKey);
  if (!s) { pushScreen("admin_icons"); return; }
  const opKeys = Object.keys(CONFIG.operations).filter((k) => CONFIG.operations[k].section === sectionKey);
  const ownRow = renderIconSlotRow(`section__${sectionKey}`, s.icon, s.color, sectionLabel(sectionKey));
  const opRows = opKeys.map((k) =>
    renderIconSlotRow(`operation__${k}`, OP_EMOJI[k] || CONFIG.operations[k].symbol, CONFIG.operations[k].color, opLabel(k))
  ).join("");

  appEl.innerHTML = `
    ${header(sectionLabel(sectionKey), t("iconSettingsDesc"), true)}
    ${iconUploadHintHtml()}
    ${ownRow}
    <div style="margin:18px 0 8px;font-weight:800;font-size:14px;">${t("iconSectionOpsHeading")}</div>
    ${opRows}
  `;
  bindHeaderControls();
  bindIconSlotRows();
}

function renderAdminIconsAchievements() {
  const dict = I18N[LANG] || I18N.uz;
  const keys = Object.keys((I18N.uz && I18N.uz.achievements) || {});
  const rows = keys.map((key) => {
    const meta = dict.achievements[key] || { icon: "🏅", label: key };
    return renderIconSlotRow(`achievement__${key}`, meta.icon, "#f59e0b", meta.label);
  }).join("");

  appEl.innerHTML = `
    ${header(t("iconAchievementsGroup"), t("iconSettingsDesc"), true)}
    ${iconUploadHintHtml()}
    ${rows}
  `;
  bindHeaderControls();
  bindIconSlotRows();
}

function renderAdminIconsMisc() {
  const rows = MISC_ICON_ITEMS.map((it) =>
    renderIconSlotRow(`misc__${it.key}`, it.emoji, it.color, t(it.labelKey))
  ).join("");

  appEl.innerHTML = `
    ${header(t("iconMiscGroup"), t("iconSettingsDesc"), true)}
    ${iconUploadHintHtml()}
    ${rows}
  `;
  bindHeaderControls();
  bindIconSlotRows();
}

function bindAdminExportBtn() {
  const btn = document.getElementById("btn-admin-export");
  if (!btn) return;
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const res = await fetch("/api/admin/export", {
        headers: { "X-Telegram-Init-Data": INIT_DATA },
      });
      if (!res.ok) throw new Error(t("genericError"));
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "mathbot_foydalanuvchilar.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (e) {
      alert(e.message);
    } finally {
      btn.disabled = false;
    }
  };
}

// ---------- Statistikam: seriya, yutuqlar, mavzular, referral ----------
async function renderStats() {
  appEl.innerHTML = `${header(t("statsTitle"), t("statsDesc"), true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/stats");
    const dict = I18N[LANG] || I18N.uz;

    const rankHtml = res.rank
      ? `${t("rankLine")(res.rank.rank, res.rank.points)}<button class="btn btn-outline" id="btn-view-leaderboard" style="margin-top:10px;">${t("viewLeaderboardBtn")}</button>`
      : `${t("noRankYet")}`;

    const topicRows = res.topic_stats.length
      ? res.topic_stats.map((ts) => `
          <div class="topic-stat-row">
            <div class="topic-stat-label">${sectionLabel(ts.section)}</div>
            <div class="topic-stat-bar-track"><div class="topic-stat-bar-fill" style="width:${ts.accuracy}%"></div></div>
            <div class="topic-stat-pct">${ts.accuracy}%</div>
          </div>
          ${ts.certificate_available ? `<button class="btn btn-outline certificate-btn" data-section="${ts.section}" style="margin:2px 0 10px 0;font-size:12.5px;padding:6px 12px;">${t("certificateBtn")}</button>` : ""}
        `).join("")
      : `<div class="empty-state">${t("noTopicStatsYet")}</div>`;

    const achievementCards = res.achievements.map((a) => {
      const meta = dict.achievements[a.key] || { icon: "🏅", label: a.key };
      return `<div class="achievement-card${a.earned ? " earned" : ""}">
        <div class="ach-icon">${iconOrEmoji(`achievement__${a.key}`, meta.icon, "width:26px;height:26px;filter:none;")}</div>
        <div class="ach-label">${meta.label}</div>
      </div>`;
    }).join("");

    const referralLinkHtml = res.referral.link
      ? `<div class="referral-code" id="referral-copy-target">${escapeHtml(res.referral.link)}</div>`
      : `<div class="referral-code" id="referral-copy-target">${escapeHtml(res.referral.code)}</div><div style="font-size:12px;color:var(--hint);margin-top:6px;">${t("referralNoLink")}</div>`;

    appEl.innerHTML = `
      ${header(t("statsTitle"), t("statsDesc"), true)}
      <div class="stat-card">
        <div class="stat-card-title">${t("streakCardTitle")}</div>
        <div>${t("streakCurrent")(res.streak.current)}</div>
        <div style="margin-top:4px;">${t("streakLongest")(res.streak.longest)}</div>
        <div style="margin-top:6px;font-size:12px;color:var(--hint);">${res.streak.freeze_available ? t("freezeAvailable") : t("freezeUnavailable")}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">${t("rankCardTitle")}</div>
        <div>${rankHtml}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">${t("topicStatsTitle")}</div>
        ${topicRows}
      </div>
      <div class="stat-card">
        <div class="stat-card-title">${t("achievementsTitle")}</div>
        <div class="achievement-grid">${achievementCards}</div>
      </div>
      <div class="stat-card">
        <div class="stat-card-title">${t("referralCardTitle")}</div>
        <div style="font-size:13px;color:var(--hint);margin-bottom:8px;">${t("referralDesc")}</div>
        <div style="margin-bottom:8px;">${t("referralCount")(res.referral.count)}</div>
        <div style="font-size:12px;color:var(--hint);margin-bottom:4px;">${t("referralCodeLabel")}</div>
        ${referralLinkHtml}
        <button class="btn btn-outline" id="btn-copy-referral" style="margin-top:10px;">${t("copyBtn")}</button>
      </div>
    `;
    bindHeaderControls();
    const lbBtn = document.getElementById("btn-view-leaderboard");
    if (lbBtn) lbBtn.onclick = () => pushScreen("leaderboard");
    document.querySelectorAll(".certificate-btn").forEach((el) => {
      el.onclick = () => downloadCertificate(el.dataset.section, el);
    });
    const copyBtn = document.getElementById("btn-copy-referral");
    if (copyBtn) {
      copyBtn.onclick = async () => {
        const text = document.getElementById("referral-copy-target").textContent;
        try {
          await navigator.clipboard.writeText(text);
          copyBtn.textContent = t("copiedMsg");
          setTimeout(() => { copyBtn.textContent = t("copyBtn"); }, 1500);
        } catch (e) {
          alert(text);
        }
      };
    }
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Do'stni chaqirish (async duel) ----------
function renderDuelMenu() {
  appEl.innerHTML = `
    ${header(t("duelTitle"), t("duelDesc"), true)}
    <button class="btn btn-success" id="btn-duel-new" style="margin-bottom:12px;">${t("duelNewBtn")}</button>
    <button class="btn btn-outline" id="btn-duel-join">${t("duelJoinBtn")}</button>
  `;
  bindHeaderControls();
  document.getElementById("btn-duel-new").onclick = () => pushScreen("duel_new");
  document.getElementById("btn-duel-join").onclick = showJoinDuelModal;
}

function showJoinDuelModal() {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("duelJoinBtn")}</h3>
      <input type="text" class="typed-answer-input" id="duel-code-input" placeholder="${t("joinCodePlaceholder")}" style="width:100%;box-sizing:border-box;text-align:center;font-size:20px;letter-spacing:2px;margin:10px 0;text-transform:uppercase;" maxlength="8" />
      <div class="btn-row">
        <button class="btn btn-outline" id="btn-modal-cancel">${t("rethinkBtn")}</button>
        <button class="btn btn-success" id="btn-modal-confirm">${t("duelJoinBtn")}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  const input = document.getElementById("duel-code-input");
  input.focus();
  document.getElementById("btn-modal-cancel").onclick = () => modal.remove();
  document.getElementById("btn-modal-confirm").onclick = async () => {
    const code = input.value.trim();
    if (!code) { input.focus(); return; }
    try {
      const res = await api("/api/duels/join", { method: "POST", body: { join_code: code } });
      modal.remove();
      state.test = res;
      state.pendingChoice = null;
      state.lastFeedback = null; state.mistake = null; state.practice = null;
      state.hintShown = false;
      state.duelId = res.duel_id;
      state.navStack = [];
      state.screen = "test";
      render();
      startTimer();
    } catch (e) {
      alert(e.message);
    }
  };
}

function renderDuelNew() {
  const opOptions = Object.keys(CONFIG.operations)
    .map((key) => `<option value="${key}">${escapeHtml(opLabel(key))}</option>`)
    .join("");
  const digitOptions = [];
  for (let d = CONFIG.min_digits; d <= CONFIG.max_digits; d++) {
    digitOptions.push(`<option value="${d}">${t("levelLabel")(d)}</option>`);
  }
  const timeOptions = CONFIG.time_options
    .map((tOpt) => `<option value="${tOpt.seconds}">${timeLabel(tOpt.seconds)}</option>`)
    .join("");

  appEl.innerHTML = `
    ${header(t("duelNewBtn"), null, true)}
    <div class="stat-card">
      <div class="stat-card-title">${t("homeworkOperationLabel")}</div>
      <select id="duel-operation" class="typed-answer-input" style="width:100%;box-sizing:border-box;margin-bottom:12px;">${opOptions}</select>
      <div class="stat-card-title">${t("homeworkLevelLabel")}</div>
      <select id="duel-digits" class="typed-answer-input" style="width:100%;box-sizing:border-box;margin-bottom:12px;">${digitOptions.join("")}</select>
      <div class="stat-card-title">${t("homeworkTimeLabel")}</div>
      <select id="duel-time" class="typed-answer-input" style="width:100%;box-sizing:border-box;margin-bottom:12px;">${timeOptions}</select>
      <div class="stat-card-title">${t("homeworkCountLabel")}</div>
      <input type="number" id="duel-count" class="typed-answer-input" style="width:100%;box-sizing:border-box;" value="10" min="5" max="50" />
    </div>
    <button class="btn btn-success" id="btn-duel-create" style="margin-top:14px;">${t("duelCreateBtn")}</button>
  `;
  bindHeaderControls();
  document.getElementById("btn-duel-create").onclick = async () => {
    const operation = document.getElementById("duel-operation").value;
    const digits = parseInt(document.getElementById("duel-digits").value, 10);
    const time_per_question = parseInt(document.getElementById("duel-time").value, 10);
    const question_count = parseInt(document.getElementById("duel-count").value, 10);
    try {
      const res = await api("/api/duels", {
        method: "POST",
        body: { operation, digits, time_per_question, question_count },
      });
      state.test = res;
      state.pendingChoice = null;
      state.lastFeedback = null; state.mistake = null; state.practice = null;
      state.hintShown = false;
      state.duelId = res.duel_id;
      state.navStack = [];
      state.pendingDuelCode = res.join_code;
      state.screen = "test";
      render();
      startTimer();
      alert(t("duelCreatedAlert")(res.join_code));
    } catch (e) {
      alert(e.message);
    }
  };
}

async function renderDuelResult() {
  appEl.innerHTML = `${header(t("duelResultTitle"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api(`/api/duels/${state.duelId}`);
    const side = (p, isMe) => {
      if (!p) {
        return `<div class="stat-card"><div class="stat-card-title">${t("duelWaitingForFriend")}</div></div>`;
      }
      const label = isMe ? t("duelYou") : `${escapeHtml(p.first_name)} ${escapeHtml(p.last_name)}`;
      const scoreText = p.finished ? `${p.correct_count}/${p.total_questions}` : t("duelNotFinished");
      return `<div class="stat-card"><div class="stat-card-title">${label}</div><div style="font-size:20px;font-weight:700;">${scoreText}</div></div>`;
    };
    const myId = ME.telegram_id;
    const creatorIsMe = res.creator && res.creator.telegram_id === myId;
    const meSide = creatorIsMe ? res.creator : res.opponent;
    const otherSide = creatorIsMe ? res.opponent : res.creator;

    let resultBanner = "";
    if (res.both_finished) {
      if (meSide.correct_count > otherSide.correct_count) resultBanner = `<div class="feedback-banner correct">${t("duelYouWon")}</div>`;
      else if (meSide.correct_count < otherSide.correct_count) resultBanner = `<div class="feedback-banner wrong">${t("duelYouLost")}</div>`;
      else resultBanner = `<div class="feedback-banner">${t("duelTie")}</div>`;
    } else {
      resultBanner = `<div class="empty-state">${t("duelWaitingMsg")}</div>`;
    }

    appEl.innerHTML = `
      ${header(t("duelResultTitle"), null, true)}
      ${resultBanner}
      ${side(meSide, true)}
      ${side(otherSide, false)}
      ${!res.both_finished ? `<button class="btn btn-outline" id="btn-duel-refresh" style="margin-top:10px;">${t("duelRefreshBtn")}</button>` : ""}
    `;
    bindHeaderControls();
    const refreshBtn = document.getElementById("btn-duel-refresh");
    if (refreshBtn) refreshBtn.onclick = () => render();
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Guruh/sinf va uy vazifasi ----------
async function renderGroups() {
  appEl.innerHTML = `${header(t("groupsTitle"), t("groupsDesc"), true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/groups");
    const actionBtns = `
      <div class="btn-row" style="margin-bottom:14px;flex-wrap:wrap;gap:8px;">
        <button class="btn btn-success" id="btn-create-group">${t("createGroupBtn")}</button>
        <button class="btn btn-outline" id="btn-join-group">${t("joinGroupBtn")}</button>
      </div>`;
    const rows = res.groups.length
      ? res.groups.map((g) => `
          <div class="menu-row" data-id="${g.id}">
            ${g.is_owner
              ? iconHtml("misc__group_owner", "🎓", "#0891b2")
              : iconHtml("misc__group_member", "👥", "#0891b2")}
            <div>
              <div class="title">${escapeHtml(g.name)}</div>
              <div class="desc">${t("groupMemberCount")(g.member_count)}${g.is_owner ? " · " + t("groupOwnerBadge") : ""}</div>
            </div>
            <div class="chevron">›</div>
          </div>`).join("")
      : `<div class="empty-state">${t("noGroupsYet")}</div>`;
    appEl.innerHTML = `${header(t("groupsTitle"), t("groupsDesc"), true)}${actionBtns}<div>${rows}</div>`;
    bindHeaderControls();
    document.querySelectorAll(".menu-row[data-id]").forEach((el) => {
      el.onclick = () => {
        state.viewGroupId = parseInt(el.dataset.id, 10);
        pushScreen("group_detail");
      };
    });
    document.getElementById("btn-create-group").onclick = showCreateGroupModal;
    document.getElementById("btn-join-group").onclick = showJoinGroupModal;
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

function showCreateGroupModal() {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("createGroupBtn")}</h3>
      <input type="text" class="typed-answer-input" id="group-name-input" placeholder="${t("groupNamePlaceholder")}" style="width:100%;box-sizing:border-box;text-align:left;font-size:16px;margin:10px 0;" maxlength="60" />
      <div class="btn-row">
        <button class="btn btn-outline" id="btn-modal-cancel">${t("rethinkBtn")}</button>
        <button class="btn btn-success" id="btn-modal-confirm">${t("createGroupBtn")}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  const input = document.getElementById("group-name-input");
  input.focus();
  document.getElementById("btn-modal-cancel").onclick = () => modal.remove();
  document.getElementById("btn-modal-confirm").onclick = async () => {
    const name = input.value.trim();
    if (!name) { input.focus(); return; }
    try {
      const res = await api("/api/groups", { method: "POST", body: { name } });
      modal.remove();
      state.viewGroupId = res.group.id;
      pushScreen("group_detail");
    } catch (e) {
      alert(e.message);
    }
  };
}

function showJoinGroupModal() {
  const modal = document.createElement("div");
  modal.className = "modal-backdrop";
  modal.innerHTML = `
    <div class="modal-sheet">
      <h3>${t("joinGroupBtn")}</h3>
      <input type="text" class="typed-answer-input" id="join-code-input" placeholder="${t("joinCodePlaceholder")}" style="width:100%;box-sizing:border-box;text-align:center;font-size:20px;letter-spacing:2px;margin:10px 0;text-transform:uppercase;" maxlength="8" />
      <div class="btn-row">
        <button class="btn btn-outline" id="btn-modal-cancel">${t("rethinkBtn")}</button>
        <button class="btn btn-success" id="btn-modal-confirm">${t("joinGroupBtn")}</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  const input = document.getElementById("join-code-input");
  input.focus();
  document.getElementById("btn-modal-cancel").onclick = () => modal.remove();
  document.getElementById("btn-modal-confirm").onclick = async () => {
    const code = input.value.trim();
    if (!code) { input.focus(); return; }
    try {
      const res = await api("/api/groups/join", { method: "POST", body: { join_code: code } });
      modal.remove();
      state.viewGroupId = res.group_id;
      pushScreen("group_detail");
    } catch (e) {
      alert(e.message);
    }
  };
}

async function renderGroupDetail() {
  appEl.innerHTML = `${header(t("groupDetailTitle"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api(`/api/groups/${state.viewGroupId}`);
    const g = res.group;
    state.currentGroupIsOwner = g.is_owner;

    const memberRows = res.members.map((m, i) => `
      <div class="leaderboard-row">
        <div class="lb-rank">${i + 1}</div>
        <div class="lb-name">${escapeHtml(m.first_name)} ${escapeHtml(m.last_name)}</div>
        <div class="lb-points">${t("pointsSuffix")(m.total_correct)}</div>
      </div>`).join("");

    const homeworkRows = res.homework.length
      ? res.homework.map((hw) => {
          const opText = opLabel(hw.operation);
          if (g.is_owner) {
            const doneCount = hw.completion.filter((c) => c.completed).length;
            const hwDel = ME.is_super_admin
              ? `<button class="task-delete-btn hw-delete-btn" data-hw="${hw.id}" type="button" aria-label="delete">🗑</button>` : "";
            return `
              <div class="stat-card" style="margin-bottom:10px;">
                <div class="hw-card-top">
                  <div class="stat-card-title">${opText} · ${CONFIG.operations[hw.operation] ? levelText(CONFIG.operations[hw.operation], hw.digits) : t("levelLabel")(hw.digits)}</div>
                  ${hwDel}
                </div>
                <div style="font-size:13px;color:var(--hint);">${t("homeworkCompletionCount")(doneCount, hw.completion.length)}</div>
              </div>`;
          }
          const done = hw.my_status.completed;
          return `
            <div class="stat-card" style="margin-bottom:10px;">
              <div class="stat-card-title">${opText} · ${CONFIG.operations[hw.operation] ? levelText(CONFIG.operations[hw.operation], hw.digits) : t("levelLabel")(hw.digits)}</div>
              ${done
                ? `<div style="color:var(--green-text);font-size:13.5px;font-weight:600;">✅ ${t("homeworkDoneLabel")(hw.my_status.correct_count, hw.my_status.total_questions)}</div>`
                : `<button class="btn btn-success homework-start-btn" data-hw="${hw.id}" style="margin-top:6px;">${t("homeworkStartBtn")}</button>`}
            </div>`;
        }).join("")
      : `<div class="empty-state">${t("noHomeworkYet")}</div>`;

    const ownerBtn = g.is_owner
      ? `<button class="btn btn-outline" id="btn-new-homework" style="margin-bottom:14px;">${t("newHomeworkBtn")}</button>`
      : "";
    const joinCodeBox = g.is_owner
      ? `<div class="stat-card"><div class="stat-card-title">${t("joinCodeLabel")}</div><div class="referral-code" id="group-code-copy">${escapeHtml(g.join_code)}</div></div>`
      : "";

    appEl.innerHTML = `
      ${header(escapeHtml(g.name), null, true)}
      ${joinCodeBox}
      ${ownerBtn}
      <div class="stat-card">
        <div class="stat-card-title">${t("groupMembersTitle")}</div>
        ${memberRows}
      </div>
      <div class="stat-card-title" style="margin:16px 4px 8px 4px;font-weight:700;">${t("groupHomeworkTitle")}</div>
      ${homeworkRows}
    `;
    bindHeaderControls();
    const newHwBtn = document.getElementById("btn-new-homework");
    if (newHwBtn) newHwBtn.onclick = () => pushScreen("group_homework_new");
    const codeBox = document.getElementById("group-code-copy");
    if (codeBox) {
      codeBox.onclick = async () => {
        try { await navigator.clipboard.writeText(g.join_code); } catch (e) {}
      };
    }
    bindHomeworkDeleteBtns();
    document.querySelectorAll(".homework-start-btn").forEach((el) => {
      el.onclick = () => startHomeworkTest(parseInt(el.dataset.hw, 10));
    });
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

async function startHomeworkTest(homeworkId) {
  try {
    const res = await api(`/api/homework/${homeworkId}/start`, { method: "POST" });
    state.test = res;
    state.pendingChoice = null;
    state.lastFeedback = null; state.mistake = null; state.practice = null;
    state.hintShown = false;
    state.duelId = null;
    state.navStack = [];
    state.screen = "test";
    render();
    startTimer();
  } catch (e) {
    alert(e.message);
  }
}

function renderGroupHomeworkNew() {
  const opOptions = Object.keys(CONFIG.operations)
    .map((key) => `<option value="${key}">${escapeHtml(opLabel(key))}</option>`)
    .join("");
  const digitOptions = [];
  for (let d = CONFIG.min_digits; d <= CONFIG.max_digits; d++) {
    digitOptions.push(`<option value="${d}">${t("levelLabel")(d)}</option>`);
  }
  const timeOptions = CONFIG.time_options
    .map((tOpt) => `<option value="${tOpt.seconds}">${timeLabel(tOpt.seconds)}</option>`)
    .join("");

  appEl.innerHTML = `
    ${header(t("newHomeworkBtn"), null, true)}
    <div class="stat-card">
      <div class="stat-card-title">${t("homeworkOperationLabel")}</div>
      <select id="hw-operation" class="typed-answer-input" style="width:100%;box-sizing:border-box;margin-bottom:12px;">${opOptions}</select>
      <div class="stat-card-title">${t("homeworkLevelLabel")}</div>
      <select id="hw-digits" class="typed-answer-input" style="width:100%;box-sizing:border-box;margin-bottom:12px;">${digitOptions.join("")}</select>
      <div class="stat-card-title">${t("homeworkTimeLabel")}</div>
      <select id="hw-time" class="typed-answer-input" style="width:100%;box-sizing:border-box;margin-bottom:12px;">${timeOptions}</select>
      <div class="stat-card-title">${t("homeworkCountLabel")}</div>
      <input type="number" id="hw-count" class="typed-answer-input" style="width:100%;box-sizing:border-box;" value="20" min="5" max="50" />
    </div>
    <button class="btn btn-success" id="btn-hw-create" style="margin-top:14px;">${t("homeworkAssignBtn")}</button>
  `;
  bindHeaderControls();
  document.getElementById("btn-hw-create").onclick = async () => {
    const operation = document.getElementById("hw-operation").value;
    const digits = parseInt(document.getElementById("hw-digits").value, 10);
    const time_per_question = parseInt(document.getElementById("hw-time").value, 10);
    const question_count = parseInt(document.getElementById("hw-count").value, 10);
    try {
      await api(`/api/groups/${state.viewGroupId}/homework`, {
        method: "POST",
        body: { operation, digits, time_per_question, question_count },
      });
      goBack();
    } catch (e) {
      alert(e.message);
    }
  };
}

// ============================================================
// TOPSHIRIQLAR (bosh admin -> foydalanuvchi)
// ============================================================
function taskLevelText(task) {
  const op = CONFIG.operations[task.operation];
  return op ? levelText(op, task.digits) : t("levelLabel")(task.digits);
}

function taskScoreClass(pct) {
  return pct >= 70 ? "good" : pct >= 40 ? "mid" : "bad";
}

// ---------- Bosh admin: barcha uy vazifalari (ko'rish va o'chirish) ----------
function bindHomeworkDeleteBtns() {
  document.querySelectorAll(".hw-delete-btn").forEach((el) => {
    el.onclick = async (ev) => {
      ev.stopPropagation();
      if (!confirm(t("homeworkDeleteConfirm"))) return;
      el.disabled = true;
      try {
        await api(`/api/admin/homework/${el.dataset.hw}`, { method: "DELETE" });
        render();
      } catch (e) {
        el.disabled = false;
        alert(e.message);
      }
    };
  });
}

async function renderAdminHomework() {
  appEl.innerHTML = `${header(t("allHomeworkTitle"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/admin/homework");
    const cards = res.homework.length
      ? res.homework.map((hw) => {
          const op = CONFIG.operations[hw.operation] || {};
          const icon = iconHtml(`operation__${hw.operation}`, OP_EMOJI[hw.operation] || op.symbol || "📚", op.color || "#6d3fe0", "width:44px;height:44px;font-size:20px;");
          const level = CONFIG.operations[hw.operation] ? levelText(CONFIG.operations[hw.operation], hw.digits) : t("levelLabel")(hw.digits);
          const owner = `${hw.owner.last_name} ${hw.owner.first_name}`.trim() || "—";
          return `
            <div class="task-card">
              <div class="task-card-top">
                ${icon}
                <div class="task-card-text">
                  <div class="title">${escapeHtml(opLabel(hw.operation))}</div>
                  <div class="desc">${escapeHtml(level)} · ${t("taskQuestionsTime")(hw.question_count, timeLabel(hw.time_per_q))}</div>
                </div>
                <button class="task-delete-btn hw-delete-btn" data-hw="${hw.id}" type="button" aria-label="delete">🗑</button>
              </div>
              <div class="task-user">${escapeHtml(t("hwGroupLine")(hw.group.name, owner))}</div>
              <div class="task-status"><span class="task-done-meta">${t("hwDoneOf")(hw.done_count, hw.member_count)}</span></div>
            </div>`;
        }).join("")
      : `<div class="empty-state">${t("noHomeworkAll")}</div>`;
    appEl.innerHTML = `${header(t("allHomeworkTitle"), null, true)}${cards}`;
    bindHeaderControls();
    bindHomeworkDeleteBtns();
  } catch (e) {
    appEl.innerHTML = `${header(t("allHomeworkTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

function taskCardHtml(task, forAdmin) {
  const op = CONFIG.operations[task.operation] || {};
  const icon = iconHtml(`operation__${task.operation}`, OP_EMOJI[task.operation] || op.symbol || "📋", op.color || "#6d3fe0", "width:44px;height:44px;font-size:20px;");
  const meta = `${t("taskQuestionsTime")(task.question_count, timeLabel(task.time_per_question))}`;
  const userLine = forAdmin
    ? `<div class="task-user">👤 ${escapeHtml(`${task.user.last_name} ${task.user.first_name}`.trim())}${task.user.username ? ` · @${escapeHtml(task.user.username)}` : ""}</div>`
    : "";
  const note = task.note ? `<div class="task-note">💬 ${escapeHtml(task.note)}</div>` : "";
  let status;
  if (task.done) {
    const r = task.result;
    const dur = r.duration_sec != null ? ` · ⏱ ${formatSeconds(r.duration_sec)}` : "";
    status = `<div class="task-status">
        <span class="task-score ${taskScoreClass(r.pct)}">${t("taskScore")(r.correct, r.total, r.pct)}</span>
        <span class="task-done-meta">✅ ${t("taskDoneLabel")}${dur}</span>
      </div>`;
  } else if (forAdmin) {
    status = `<div class="task-status"><span class="task-pending">${t("taskPending")}</span></div>`;
  } else {
    status = `<button class="btn btn-primary task-start-btn" data-task="${task.id}">${t("taskStartBtn")}</button>`;
  }
  const del = forAdmin ? `<button class="task-delete-btn" data-task="${task.id}" type="button" aria-label="delete">🗑</button>` : "";
  return `
    <div class="task-card${task.done ? " done" : ""}" data-task="${task.id}" data-attempt="${task.done ? task.result.attempt_id : ""}">
      <div class="task-card-top">
        ${icon}
        <div class="task-card-text">
          <div class="title">${escapeHtml(opLabel(task.operation))}</div>
          <div class="desc">${escapeHtml(taskLevelText(task))} · ${meta}</div>
        </div>
        ${del}
      </div>
      ${userLine}${note}${status}
    </div>`;
}

function bindTaskCards() {
  document.querySelectorAll(".task-card.done").forEach((el) => {
    el.onclick = (ev) => {
      if (ev.target.closest(".task-delete-btn")) return;
      const aid = parseInt(el.dataset.attempt, 10);
      if (!aid) return;
      state.viewAttemptId = aid;
      pushScreen("result_detail");
    };
  });
  document.querySelectorAll(".task-start-btn").forEach((el) => {
    el.onclick = (ev) => { ev.stopPropagation(); startTaskTest(parseInt(el.dataset.task, 10)); };
  });
  document.querySelectorAll(".task-delete-btn").forEach((el) => {
    el.onclick = async (ev) => {
      ev.stopPropagation();
      if (!confirm(t("taskDeleteConfirm"))) return;
      el.disabled = true;
      try {
        await api(`/api/admin/tasks/${el.dataset.task}`, { method: "DELETE" });
        render();
      } catch (e) {
        el.disabled = false;
        alert(e.message);
      }
    };
  });
}

async function startTaskTest(taskId) {
  try {
    const res = await api(`/api/tasks/${taskId}/start`, { method: "POST" });
    state.test = res;
    state.pendingChoice = null;
    state.lastFeedback = null; state.mistake = null; state.practice = null;
    state.hintShown = false;
    state.duelId = null;
    state.navStack = [];
    state.screen = "test";
    render();
    startTimer();
  } catch (e) {
    alert(e.message);
  }
}

// ---------- Foydalanuvchi: mening topshiriqlarim ----------
async function renderMyTasks() {
  appEl.innerHTML = `${header(t("myTasksTitle"), t("myTasksDesc"), true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/tasks");
    if (state.screen !== "my_tasks") return;
    const body = res.tasks.length
      ? res.tasks.map((tk) => taskCardHtml(tk, false)).join("")
      : `<div class="empty-state">${t("noTasks")}</div>`;
    appEl.innerHTML = `${header(t("myTasksTitle"), t("myTasksDesc"), true)}${body}`;
    bindHeaderControls();
    bindTaskCards();
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Bosh admin: topshiriqlar ro'yxati ----------
async function renderAdminTasks() {
  appEl.innerHTML = `${header(t("tasksTitle"), t("tasksAdminDesc"), true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const filter = state.taskFilterUserId || "";
    const [tasksRes, usersRes] = await Promise.all([
      api(`/api/admin/tasks${filter ? `?user_id=${filter}` : ""}`),
      api("/api/admin/users"),
    ]);
    if (state.screen !== "admin_tasks") return;
    const users = usersRes.users || [];
    const userOpts = users.map((u) => `<option value="${u.telegram_id}"${String(u.telegram_id) === String(filter) ? " selected" : ""}>${escapeHtml(`${u.last_name} ${u.first_name}`)}</option>`).join("");
    const done = tasksRes.tasks.filter((x) => x.done).length;
    const list = tasksRes.tasks.length
      ? tasksRes.tasks.map((tk) => taskCardHtml(tk, true)).join("")
      : `<div class="empty-state">${t("noTasksAdmin")}</div>`;
    appEl.innerHTML = `
      ${header(t("tasksTitle"), t("tasksAdminDesc"), true)}
      <button class="btn btn-primary" id="btn-new-task" style="margin-bottom:14px;">${t("newTaskBtn")}</button>
      <div class="task-toolbar">
        <select id="task-filter" class="typed-answer-input">
          <option value="">${t("taskFilterAll")}</option>${userOpts}
        </select>
        <div class="task-toolbar-stat">${t("taskStatsLine")(done, tasksRes.tasks.length)}</div>
      </div>
      ${list}`;
    bindHeaderControls();
    bindTaskCards();
    document.getElementById("btn-new-task").onclick = () => {
      state.taskDraft = { userId: filter || "", items: [], note: "" };
      pushScreen("admin_task_new");
    };
    document.getElementById("task-filter").onchange = (ev) => {
      state.taskFilterUserId = ev.target.value;
      render();
    };
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

// ---------- Bosh admin: yangi topshiriq (bir nechta test bir yo'la) ----------
async function renderAdminTaskNew() {
  if (!state.taskDraft) state.taskDraft = { userId: "", items: [], note: "" };
  const draft = state.taskDraft;
  appEl.innerHTML = `${header(t("newTaskTitle"), null, true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  let users = [];
  try {
    users = (await api("/api/admin/users")).users || [];
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
    return;
  }
  if (state.screen !== "admin_task_new") return;

  const userOpts = users.map((u) => `<option value="${u.telegram_id}"${String(u.telegram_id) === String(draft.userId) ? " selected" : ""}>${escapeHtml(`${u.last_name} ${u.first_name}`)}${u.username ? ` (@${escapeHtml(u.username)})` : ""}</option>`).join("");
  const sectionOpts = CONFIG.sections.map((sec) => `<option value="${sec.key}">${escapeHtml(sectionLabel(sec.key))}</option>`).join("");
  const timeOpts = CONFIG.time_options.map((o) => `<option value="${o.seconds}">${timeLabel(o.seconds)}</option>`).join("");

  const itemsHtml = draft.items.length
    ? draft.items.map((it, i) => {
        const op = CONFIG.operations[it.operation] || {};
        return `
          <div class="task-draft-item">
            <span class="task-draft-emoji">${OP_EMOJI[it.operation] || op.symbol || "📋"}</span>
            <div class="task-draft-text">
              <div class="title">${escapeHtml(opLabel(it.operation))}</div>
              <div class="desc">${escapeHtml(levelText(op, it.digits))} · ${t("taskQuestionsTime")(it.question_count, timeLabel(it.time_per_question))}</div>
            </div>
            <button class="task-draft-remove" data-i="${i}" type="button" aria-label="remove">✕</button>
          </div>`;
      }).join("")
    : `<div class="task-draft-empty">${t("taskItemsEmpty")}</div>`;

  appEl.innerHTML = `
    ${header(t("newTaskTitle"), null, true)}
    <div class="stat-card">
      <div class="form-group">
        <label>${t("taskUserLabel")}</label>
        <select id="task-user"><option value="">${t("taskChooseUser")}</option>${userOpts}</select>
      </div>
    </div>

    <div class="stat-card">
      <div class="form-group"><label>${t("taskSectionLabel")}</label><select id="task-section">${sectionOpts}</select></div>
      <div class="form-group"><label>${t("taskOperationLabel")}</label><select id="task-operation"></select></div>
      <div class="form-row">
        <div class="form-group"><label>${t("taskLevelLabel")}</label><select id="task-level"></select></div>
        <div class="form-group"><label>${t("taskCountLabel")}</label><input type="number" id="task-count" value="10" min="5" max="50" inputmode="numeric"></div>
      </div>
      <div class="form-group"><label>${t("taskTimeLabel")}</label><select id="task-time">${timeOpts}</select></div>
      <button class="btn btn-outline" id="btn-task-add" type="button">${t("taskAddItemBtn")}</button>
    </div>

    <div class="section-heading">${t("taskItemsLabel")} (${draft.items.length}/10)</div>
    <div class="list-card task-draft-list">${itemsHtml}</div>

    <div class="form-group" style="margin-top:14px;">
      <label>${t("taskNoteLabel")}</label>
      <textarea id="task-note" class="broadcast-textarea" maxlength="300" placeholder="${t("taskNotePlaceholder")}">${escapeHtml(draft.note || "")}</textarea>
    </div>
    <div id="task-send-result" style="margin-bottom:10px;"></div>
    <button class="btn btn-primary" id="btn-task-send"${draft.items.length ? "" : " disabled"}>${t("taskSendBtn")}</button>
  `;
  bindHeaderControls();

  const secEl = document.getElementById("task-section");
  const opEl = document.getElementById("task-operation");
  const lvEl = document.getElementById("task-level");
  const fillOps = () => {
    const keys = Object.keys(CONFIG.operations).filter((k) => CONFIG.operations[k].section === secEl.value);
    opEl.innerHTML = keys.map((k) => `<option value="${k}">${OP_EMOJI[k] || ""} ${escapeHtml(opLabel(k))}</option>`).join("");
    fillLevels();
  };
  const fillLevels = () => {
    const op = CONFIG.operations[opEl.value];
    if (!op) { lvEl.innerHTML = ""; return; }
    const max = sectionMeta(op.section).max_level || CONFIG.max_digits;
    let html = "";
    for (let d = CONFIG.min_digits; d <= max; d++) html += `<option value="${d}">${escapeHtml(levelText(op, d))}</option>`;
    lvEl.innerHTML = html;
  };
  if (draft.lastSection) secEl.value = draft.lastSection;
  fillOps();
  secEl.onchange = () => { draft.lastSection = secEl.value; fillOps(); };
  opEl.onchange = fillLevels;

  // Forma qiymatlari qayta chizishda yo'qolmasligi uchun
  const keepInputs = () => {
    draft.userId = document.getElementById("task-user").value;
    draft.note = document.getElementById("task-note").value;
  };
  document.getElementById("task-user").onchange = keepInputs;
  document.getElementById("task-note").oninput = keepInputs;

  document.getElementById("btn-task-add").onclick = () => {
    keepInputs();
    if (draft.items.length >= 10) return;
    const count = Math.max(5, Math.min(50, parseInt(document.getElementById("task-count").value, 10) || 10));
    draft.items.push({
      operation: opEl.value,
      digits: parseInt(lvEl.value, 10),
      question_count: count,
      time_per_question: parseInt(document.getElementById("task-time").value, 10),
    });
    render();
  };
  document.querySelectorAll(".task-draft-remove").forEach((el) => {
    el.onclick = () => {
      keepInputs();
      draft.items.splice(parseInt(el.dataset.i, 10), 1);
      render();
    };
  });
  document.getElementById("btn-task-send").onclick = async (ev) => {
    keepInputs();
    const out = document.getElementById("task-send-result");
    if (!draft.userId) { out.innerHTML = `<div class="feedback-banner wrong">${t("taskNeedUser")}</div>`; return; }
    if (!draft.items.length) { out.innerHTML = `<div class="feedback-banner wrong">${t("taskNeedItems")}</div>`; return; }
    ev.target.disabled = true;
    try {
      const res = await api("/api/admin/tasks", {
        method: "POST",
        body: { user_id: parseInt(draft.userId, 10), items: draft.items, note: draft.note },
      });
      const sentCount = res.task_ids.length;
      state.taskDraft = { userId: draft.userId, items: [], note: "" };
      state.taskFilterUserId = draft.userId;
      alert(t("taskSentOk")(sentCount, res.notified));
      goBack();
    } catch (e) {
      ev.target.disabled = false;
      out.innerHTML = `<div class="feedback-banner wrong">${escapeHtml(e.message)}</div>`;
    }
  };
}

// ---------- Reyting (leaderboard) ----------
async function renderLeaderboard() {
  appEl.innerHTML = `${header(t("leaderboardTitle"), t("leaderboardDesc"), true)}<div class="empty-state">${t("loading")}</div>`;
  bindHeaderControls();
  try {
    const res = await api("/api/leaderboard");
    if (!res.top.length) {
      appEl.innerHTML = `${header(t("leaderboardTitle"), t("leaderboardDesc"), true)}<div class="empty-state">${t("noLeaderboardYet")}</div>`;
      bindHeaderControls();
      return;
    }
    const medals = ["🥇", "🥈", "🥉"];
    const rows = res.top.map((r, i) => `
      <div class="leaderboard-row">
        <div class="lb-rank">${medals[i] || (i + 1)}</div>
        <div class="lb-name">${escapeHtml(r.first_name)} ${escapeHtml(r.last_name)}</div>
        <div class="lb-points">${t("pointsSuffix")(r.points)}</div>
      </div>`).join("");
    const myRankLine = res.my_rank
      ? `<div class="stat-card">${t("rankLine")(res.my_rank.rank, res.my_rank.points)}</div>`
      : "";
    appEl.innerHTML = `${header(t("leaderboardTitle"), t("leaderboardDesc"), true)}${myRankLine}<div>${rows}</div>`;
    bindHeaderControls();
  } catch (e) {
    appEl.innerHTML = `${header(t("errorTitle"), null, true)}<div class="empty-state">${escapeHtml(e.message)}</div>`;
    bindHeaderControls();
  }
}

init();
