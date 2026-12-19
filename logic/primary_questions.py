"""Boshlang'ich sinflar (1-4-sinf) uchun savollar generatori.

Bu bo'limda "digits" (daraja) qiymati SINF sifatida ishlatiladi:
1 -> 1-sinf, 2 -> 2-sinf, 3 -> 3-sinf, 4 -> 4-sinf (5 kelsa ham 4 deb olinadi).

Savollar boshqa bo'limlardagi kabi lug'at shaklida qaytadi:
    {"a", "b", "c", "d", "operation", "answer", "choices",
     "display_text" (ixtiyoriy), "extra" (ixtiyoriy)}
`answer` va `choices` doim matn. Matnli masalalar va rasmli savollarning
gaplari frontendda (app.js, I18N.sentences) 3 tilda yig'iladi — backend
faqat sonlar va "shablon" raqamlarini beradi.
"""
import random

PRIMARY_OPS = {
    "prim_count", "prim_add_sub", "prim_mul_table", "prim_compare",
    "prim_clock", "prim_word", "prim_shapes", "prim_sequence",
}

# Sanash va matnli masalalarda ishlatiladigan "narsalar" (emoji).
# Indeksi savolda saqlanadi — frontend ham xuddi shu ro'yxatdan oladi.
COUNT_EMOJIS = ["🍎", "⭐", "🎈", "🐟", "🌸", "🚗", "🍬", "⚽", "🐥", "📚"]

# Shakllar: kalit -> burchaklar soni (doira — 0)
SHAPES = ["circle", "triangle", "square", "rectangle", "pentagon", "hexagon"]
SHAPE_CORNERS = {"circle": 0, "triangle": 3, "square": 4, "rectangle": 4, "pentagon": 5, "hexagon": 6}


def _grade(level: int) -> int:
    return max(1, min(4, int(level or 1)))


def _int_choices(correct: int, spread: int = None, low: int = 0) -> list:
    """To'g'ri javob + unga yaqin 3 ta noto'g'ri variant (manfiy emas)."""
    spread = spread or max(3, abs(correct) // 8 + 3)
    opts = {correct}
    attempts = 0
    while len(opts) < 4 and attempts < 200:
        attempts += 1
        cand = correct + random.randint(-spread, spread)
        if cand >= low:
            opts.add(cand)
    filler = 1
    while len(opts) < 4:
        opts.add(correct + filler)
        filler += 1
    out = [str(v) for v in opts]
    random.shuffle(out)
    return out


def _q(op, answer, choices, a=None, b=None, c=None, d=None, display_text=None, extra=None) -> dict:
    q = {"a": a, "b": b, "c": c, "d": d, "operation": op,
         "answer": str(answer), "choices": choices}
    if display_text is not None:
        q["display_text"] = display_text
    if extra is not None:
        q["extra"] = extra
    return q


# ---------- 1. Sanash (rasm bo'yicha) ----------
def _prim_count(level: int) -> dict:
    g = _grade(level)
    emoji = random.randrange(len(COUNT_EMOJIS))
    if g == 1:
        total = random.randint(2, 10)
        rows = [min(5, total)] + ([total - 5] if total > 5 else [])
    elif g == 2:
        total = random.randint(8, 20)
        rows = []
        left = total
        while left > 0:
            rows.append(min(5, left))
            left -= 5
    else:
        # 3-4-sinf: teng qatorlar — ko'paytirish orqali sanashga o'rgatadi
        n_rows = random.randint(2, 5) if g == 3 else random.randint(3, 6)
        per_row = random.randint(2, 6) if g == 3 else random.randint(4, 8)
        rows = [per_row] * n_rows
        total = n_rows * per_row
    # extra = [emoji_indeksi, 1-qator, 2-qator, ...] — ro'yxat (tuple qilib
    # takrorlanishni tekshirish mumkin bo'lishi uchun)
    return _q("prim_count", total, _int_choices(total, spread=3, low=1),
              d=g, extra=[emoji] + rows)


# ---------- 2. Qo'shish va ayirish (tushirib qoldirilgan son bilan ham) ----------
_ADD_LIMIT = {1: 20, 2: 100, 3: 1000, 4: 10000}


def _prim_add_sub(level: int) -> dict:
    g = _grade(level)
    limit = _ADD_LIMIT[g]
    if g == 1 and random.random() < 0.6:
        limit = 10
    is_add = random.random() < 0.5
    if is_add:
        a = random.randint(1, limit - 1)
        b = random.randint(1, limit - a)
        res = a + b
    else:
        a = random.randint(2, limit)
        b = random.randint(1, a - 1)
        res = a - b
    sign = "+" if is_add else "−"

    forms = ["result", "missing_b"]
    if g >= 2:
        forms.append("missing_a")
    form = random.choice(forms) if random.random() < 0.45 else "result"

    if form == "result":
        text, answer = f"{a} {sign} {b} = ?", res
    elif form == "missing_b":
        text, answer = f"{a} {sign} ? = {res}", b
    else:
        text, answer = f"? {sign} {b} = {res}", a
    return _q("prim_add_sub", answer, _int_choices(answer, low=0),
              a=a, b=b, c=res, d=0 if is_add else 1, display_text=text)


# ---------- 3. Ko'paytirish jadvali (va jadval bo'yicha bo'lish) ----------
def _prim_mul_table(level: int) -> dict:
    g = _grade(level)
    if g == 1:
        x, y = random.randint(2, 3), random.randint(1, 5)
    elif g == 2:
        x, y = random.randint(2, 5), random.randint(1, 10)
    else:
        x, y = random.randint(2, 9), random.randint(2, 10)
    if random.random() < 0.5:
        x, y = y, x
    prod = x * y

    kinds = ["mul"]
    if g >= 3:
        kinds += ["div", "div"]
    if g >= 4:
        kinds.append("missing")
    kind = random.choice(kinds)

    if kind == "mul":
        text, answer = f"{x} × {y} = ?", prod
    elif kind == "div":
        text, answer = f"{prod} : {x} = ?", y
    else:
        text, answer = f"? × {y} = {prod}", x
    # jadval xatolariga o'xshash chalg'ituvchilar: qo'shni ko'paytmalar
    wrong = {prod + x, prod - x, prod + y, prod - y, (x + 1) * (y + 1)} if kind == "mul" else set()
    wrong = [w for w in wrong if w > 0 and w != answer]
    random.shuffle(wrong)
    if kind == "mul" and len(wrong) >= 3:
        choices = [str(answer)] + [str(w) for w in wrong[:3]]
        random.shuffle(choices)
    else:
        choices = _int_choices(answer, spread=3, low=1)
    return _q("prim_mul_table", answer, choices, a=x, b=y, c=prod, display_text=text)


# ---------- 4. Solishtirish (>, <, =) ----------
_CMP_LIMIT = {1: 20, 2: 100, 3: 1000, 4: 10000}


def _cmp_sign(left: int, right: int) -> str:
    return "<" if left < right else (">" if left > right else "=")


def _prim_compare(level: int) -> dict:
    g = _grade(level)
    limit = _CMP_LIMIT[g]
    use_expr = g >= 2 and random.random() < 0.5
    if not use_expr:
        a = random.randint(0, limit)
        b = a if random.random() < 0.2 else random.randint(0, limit)
        text, left, right = f"{a}  ◯  {b}", a, b
    else:
        a = random.randint(1, limit // 2)
        b = random.randint(1, limit // 2)
        left = a + b
        if random.random() < 0.25:
            right = left
        else:
            right = max(0, left + random.randint(-max(3, limit // 20), max(3, limit // 20)))
        if g >= 4 and right >= 2 and random.random() < 0.5:
            c = random.randint(1, right - 1)
            d = right - c
            text = f"{a} + {b}  ◯  {c} + {d}"
        else:
            text = f"{a} + {b}  ◯  {right}"
    choices = ["<", ">", "="]
    random.shuffle(choices)
    return _q("prim_compare", _cmp_sign(left, right), choices, a=left, b=right, display_text=text)


# ---------- 5. Soat ----------
def _fmt_time(h: int, m: int) -> str:
    return f"{h}:{m:02d}"


def _prim_clock(level: int) -> dict:
    g = _grade(level)
    h = random.randint(1, 12)
    if g == 1:
        m = 0
    elif g == 2:
        m = random.choice([0, 30])
    elif g == 3:
        m = random.choice([0, 15, 30, 45])
    else:
        m = random.randrange(0, 60, 5)
    answer = _fmt_time(h, m)

    def wrap(x):
        return (x - 1) % 12 + 1

    cands = [
        _fmt_time(wrap(h + 1), m), _fmt_time(wrap(h - 1), m),
        # soat va daqiqa strelkalarini adashtirish (masalan 3:00 <-> 12:15)
        _fmt_time(wrap(m // 5 if m else 12), (h % 12) * 5),
        _fmt_time(h, (m + 30) % 60), _fmt_time(h, (m + 15) % 60),
        _fmt_time(wrap(h + 1), (m + 30) % 60),
    ]
    wrong = []
    for c in cands:
        if c != answer and c not in wrong:
            wrong.append(c)
    random.shuffle(wrong)
    choices = [answer] + wrong[:3]
    random.shuffle(choices)
    return _q("prim_clock", answer, choices, a=h, b=m)


# ---------- 6. Matnli masalalar ----------
# d — masala shabloni:
#   0 — qo'shish ("yana berishdi"),     1 — ayirish ("... tasi yeyildi/berildi"),
#   2 — ko'paytirish ("har bir qutida"), 3 — bo'lish ("teng bo'lishdi"),
#   4 — pul: ikki narsa birga,          5 — pul: qaytim
# c — narsa (COUNT_EMOJIS indeksi) yoki ism indeksi (pul masalalarida)
_WORD_LIMIT = {1: 10, 2: 50, 3: 200, 4: 1000}


def _prim_word(level: int) -> dict:
    g = _grade(level)
    kinds = [0, 1]
    if g >= 2:
        kinds += [2, 4]
    if g >= 3:
        kinds += [3, 5]
    kind = random.choice(kinds)
    item = random.randrange(len(COUNT_EMOJIS))
    limit = _WORD_LIMIT[g]

    if kind == 0:
        a = random.randint(1, limit - 1)
        b = random.randint(1, limit - a)
        answer = a + b
    elif kind == 1:
        a = random.randint(2, limit)
        b = random.randint(1, a - 1)
        answer = a - b
    elif kind == 2:
        hi = 5 if g == 2 else 9
        a, b = random.randint(2, hi), random.randint(2, hi if g > 2 else 5)
        answer = a * b
    elif kind == 3:
        b = random.randint(2, 9)
        answer = random.randint(2, 9)
        a = b * answer
    else:
        step = 100 if g == 2 else 500
        top = {2: 10, 3: 20, 4: 60}[g]
        if kind == 4:
            a = random.randint(1, top) * step
            b = random.randint(1, top) * step
            answer = a + b
        else:
            b = random.randint(1, top) * step               # narsaning narxi
            a = b + random.randint(1, top) * step           # berilgan pul
            answer = a - b
        item = random.randrange(4)  # pul masalalarida — ism indeksi
    if kind < 4:
        choices = _int_choices(answer, spread=max(3, answer // 6), low=1)
    else:
        choices = _money_choices(answer, 100 if g == 2 else 500)
    return _q("prim_word", answer, choices, a=a, b=b, c=item, d=kind)


def _money_choices(answer: int, step: int) -> list:
    opts = {answer}
    while len(opts) < 4:
        cand = answer + random.choice([-3, -2, -1, 1, 2, 3]) * step
        if cand > 0:
            opts.add(cand)
    out = [str(v) for v in opts]
    random.shuffle(out)
    return out


# ---------- 7. Shakllar ----------
# a — savol turi: 0 — "bu qanday shakl?", 1 — "nechta burchagi bor?",
#                 2 — perimetr (kvadrat / teng tomonli uchburchak)
# b — SHAPES indeksi, c — tomon uzunligi (faqat perimetrda)
def _prim_shapes(level: int) -> dict:
    g = _grade(level)
    pool = SHAPES[:4] if g == 1 else SHAPES
    kinds = [0] if g == 1 else ([0, 1] if g == 2 else [0, 1, 2, 2])
    kind = random.choice(kinds)

    if kind == 0:
        shape = random.choice(pool)
        others = [s for s in pool if s != shape]
        random.shuffle(others)
        choices = [shape] + others[:3]
        random.shuffle(choices)
        return _q("prim_shapes", shape, choices, a=0, b=SHAPES.index(shape))
    if kind == 1:
        shape = random.choice([s for s in pool if s != "circle"] if g < 3 else pool)
        answer = SHAPE_CORNERS[shape]
        choices = [str(v) for v in random.sample([v for v in [0, 3, 4, 5, 6, 8] if v != answer], 3)] + [str(answer)]
        random.shuffle(choices)
        return _q("prim_shapes", answer, choices, a=1, b=SHAPES.index(shape))
    shape = random.choice(["square", "triangle"])
    side = random.randint(2, 12 if g == 3 else 25)
    answer = side * (4 if shape == "square" else 3)
    return _q("prim_shapes", answer, _int_choices(answer, spread=max(3, side), low=1),
              a=2, b=SHAPES.index(shape), c=side)


# ---------- 8. Ketma-ketlik ----------
def _prim_sequence(level: int) -> dict:
    g = _grade(level)
    geometric = False
    if g == 1:
        step = random.choice([1, 2])
        start = random.randint(0, 10)
        if random.random() < 0.25:
            step = -step
            start = random.randint(8, 20)
    elif g == 2:
        step = random.choice([2, 5, 10, 3])
        start = random.randint(0, 30)
        if random.random() < 0.3:
            step = -step
            start = random.randint(40, 100)
    elif g == 3:
        step = random.randint(3, 9) * random.choice([1, 1, 10])
        start = random.randint(0, 100)
        if random.random() < 0.3:
            step = -step
            start = random.randint(abs(step) * 6, abs(step) * 6 + 200)
    else:
        if random.random() < 0.3:
            geometric = True
            step = 2
            start = random.randint(1, 6)
        else:
            step = random.choice([25, 50, 100, 11, 12, 15])
            start = random.randint(0, 500)

    terms = [start]
    for _ in range(4):
        terms.append(terms[-1] * step if geometric else terms[-1] + step)

    # 3-sinfdan boshlab "?" o'rtada ham bo'lishi mumkin
    hole = 4 if g < 3 or random.random() < 0.6 else random.randint(1, 3)
    answer = terms[hole]
    shown = [("?" if i == hole else str(v)) for i, v in enumerate(terms)]
    text = ", ".join(shown)
    spread = max(2, abs(step) if not geometric else answer // 3)
    return _q("prim_sequence", answer, _int_choices(answer, spread=spread, low=0),
              a=step, b=1 if geometric else 0, display_text=text)


_FUNCS = {
    "prim_count": _prim_count,
    "prim_add_sub": _prim_add_sub,
    "prim_mul_table": _prim_mul_table,
    "prim_compare": _prim_compare,
    "prim_clock": _prim_clock,
    "prim_word": _prim_word,
    "prim_shapes": _prim_shapes,
    "prim_sequence": _prim_sequence,
}


def generate_primary_question(operation: str, level: int) -> dict:
    fn = _FUNCS.get(operation)
    if not fn:
        raise ValueError(f"Noma'lum boshlang'ich sinf amali: {operation}")
    return fn(level)
