"""Bot xabarlarining (Telegram chatiga yuboriladigan matnlar) ko'p tilli
matnlari. Mini App'dagi I18N (static/app.js) dan mustaqil — chunki bot
xabarlari foydalanuvchi Mini App'ni birinchi marta ochib til tanlashidan
OLDIN ham yuborilishi mumkin (masalan /start). Shu sabab, agar foydalanuvchi
ro'yxatdan o'tgan bo'lsa uning saqlangan tilidan, aks holda standart (uz)
tildan foydalaniladi."""

from config import DEFAULT_LANGUAGE

BOT_TEXTS = {
    "uz": {
        "no_webapp": (
            "⚠️ Mini App manzili (WEBAPP_URL) sozlanmagan yoki HTTPS emas.\n"
            "Iltimos, .env faylida WEBAPP_URL ni to'g'ri HTTPS manzilga sozlang."
        ),
        "greeting": (
            "🎉 Xush kelibsiz, {name}!\n\n"
            "MathBot bilan matematik testlar yechib, bilimingizni mustahkamlang 🧮\n\n"
            "📚 Arifmetikadan Mantiqiy masalalargacha — 8 ta mavzu\n"
            "🔥 Kundalik seriya, yutuqlar va reyting\n"
            "🤝 Do'stlaringizni taklif qiling va duel qiling\n\n"
            "Boshlash uchun pastdagi tugmani bosing 👇"
        ),
        "greeting_default_name": "do'stim",
        "admin_suffix": "\n\n🛡 Siz admin sifatida barcha foydalanuvchilar natijalarini ko'ra olasiz.",
        "referral_welcome": "\n\n🎁 Do'stingiz taklifi orqali keldingiz!",
        "help": (
            "/start — Mini App'ni ochish uchun tugmani olish\n"
            "Barcha testlar va natijalar Mini App ichida ko'rsatiladi."
        ),
        "open_app_btn": "🧮 Mini App'ni ochish",
        "menu_btn": "Ochish",
        "task_assigned": "📋 Sizga yangi topshiriq berildi ({count} ta test)!{note}\n\nBajarish uchun Mini App'ni oching 👇",
        "task_open_btn": "📋 Topshiriqlarni ochish",
        "task_level": "{d}-daraja",
        "task_done_admin": "✅ {name} topshiriqni bajardi:\n{op} · {level}\nNatija: {correct}/{total} ({pct}%)",
        "reminder": (
            "👋 Salom{name}! Bugun MathBot'da bir nechta test yechib, "
            "bilimingizni mustahkamlab qo'ying 💪"
        ),
    },
    "ru": {
        "no_webapp": (
            "⚠️ Адрес Mini App (WEBAPP_URL) не настроен или не HTTPS.\n"
            "Пожалуйста, укажите корректный HTTPS-адрес в файле .env."
        ),
        "greeting": (
            "🎉 Добро пожаловать, {name}!\n\n"
            "С MathBot вы можете решать математические тесты и улучшать свои знания 🧮\n\n"
            "📚 8 тем — от арифметики до логических задач\n"
            "🔥 Ежедневные серии, достижения и рейтинг\n"
            "🤝 Приглашайте друзей и соревнуйтесь в дуэлях\n\n"
            "Нажмите кнопку ниже, чтобы начать 👇"
        ),
        "greeting_default_name": "друг",
        "admin_suffix": "\n\n🛡 Вы администратор и можете видеть результаты всех пользователей.",
        "referral_welcome": "\n\n🎁 Вы пришли по приглашению друга!",
        "help": (
            "/start — получить кнопку для открытия Mini App\n"
            "Все тесты и результаты отображаются внутри Mini App."
        ),
        "open_app_btn": "🧮 Открыть Mini App",
        "menu_btn": "Открыть",
        "task_assigned": "📋 Вам дано новое задание ({count} тест.)!{note}\n\nОткройте Mini App, чтобы выполнить 👇",
        "task_open_btn": "📋 Открыть задания",
        "task_level": "уровень {d}",
        "task_done_admin": "✅ {name} выполнил(а) задание:\n{op} · {level}\nРезультат: {correct}/{total} ({pct}%)",
        "reminder": (
            "👋 Привет{name}! Сегодня решите пару тестов в MathBot и "
            "закрепите свои знания 💪"
        ),
    },
    "en": {
        "no_webapp": (
            "⚠️ The Mini App address (WEBAPP_URL) is not set or is not HTTPS.\n"
            "Please set a valid HTTPS URL in the .env file."
        ),
        "greeting": (
            "🎉 Welcome, {name}!\n\n"
            "With MathBot you can practice math tests and sharpen your skills 🧮\n\n"
            "📚 8 topics — from arithmetic to logic problems\n"
            "🔥 Daily streaks, achievements and a leaderboard\n"
            "🤝 Invite friends and challenge them to duels\n\n"
            "Tap the button below to get started 👇"
        ),
        "greeting_default_name": "friend",
        "admin_suffix": "\n\n🛡 You are an admin and can see all users' results.",
        "referral_welcome": "\n\n🎁 You joined via a friend's invite!",
        "help": (
            "/start — get the button to open the Mini App\n"
            "All tests and results are shown inside the Mini App."
        ),
        "open_app_btn": "🧮 Open Mini App",
        "menu_btn": "Open",
        "task_assigned": "📋 You have a new assignment ({count} test(s))!{note}\n\nOpen the Mini App to complete it 👇",
        "task_open_btn": "📋 Open assignments",
        "task_level": "level {d}",
        "task_done_admin": "✅ {name} completed an assignment:\n{op} · {level}\nScore: {correct}/{total} ({pct}%)",
        "reminder": (
            "👋 Hi{name}! Solve a few tests in MathBot today and "
            "keep your skills sharp 💪"
        ),
    },
}


def bot_text(language: str, key: str) -> str:
    lang = language if language in BOT_TEXTS else DEFAULT_LANGUAGE
    return BOT_TEXTS[lang][key]
