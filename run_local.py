"""MathBot'ni KOMPYUTERDAN ishga tushirish (PythonAnywhere'siz).

Telegram Mini App va webhook faqat HTTPS manzil bilan ishlaydi. Bu skript:
  1. Flask serverni kompyuterda ishga tushiradi (http://127.0.0.1:PORT);
  2. Cloudflare'ning bepul "quick tunnel"i orqali unga vaqtinchalik HTTPS
     manzil oladi (https://....trycloudflare.com). cloudflared.exe bo'lmasa,
     birinchi marta avtomatik yuklab olinadi (tools/ papkasiga);
  3. Botning webhook'ini va "Ochish" (menu) tugmasini shu manzilga
     yo'naltiradi;
  4. Ctrl+C bosilganda hammasini to'xtatadi.

Ishlatish:  start_local.bat  ni ikki marta bosing  (yoki: python run_local.py)

MUHIM:
  * Kompyuter yoqiq va skript ishlab turgan paytdagina bot ishlaydi.
  * Har ishga tushirishda HTTPS manzil YANGI bo'ladi — skript uni o'zi
    o'rnatadi, qo'lda hech narsa qilish shart emas.
  * Ma'lumotlar bazasi kompyuterdagi data/mathbot.db — server bazasidan
    alohida.
  * Agar .env dagi BOT_TOKEN serverdagi bot bilan bir xil bo'lsa, skript
    ishlayotganda bot serverdan "uziladi". Serverga qaytarish uchun
    PythonAnywhere konsolida:  cd ~/mathbot && python set_webhook.py
"""
import os
import re
import subprocess
import sys
import threading
import time
import urllib.request
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
TOOLS_DIR = BASE_DIR / "tools"
CLOUDFLARED = TOOLS_DIR / ("cloudflared.exe" if os.name == "nt" else "cloudflared")
CLOUDFLARED_URL = (
    "https://github.com/cloudflare/cloudflared/releases/latest/download/"
    "cloudflared-windows-amd64.exe"
)
TUNNEL_RE = re.compile(r"https://[a-z0-9-]+\.trycloudflare\.com")


def ensure_cloudflared() -> Path:
    if CLOUDFLARED.exists():
        return CLOUDFLARED
    if os.name != "nt":
        sys.exit("cloudflared topilmadi. O'rnating: https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/")
    TOOLS_DIR.mkdir(exist_ok=True)
    print("⬇️  cloudflared yuklab olinmoqda (bir marta, ~60 MB)...")
    tmp = CLOUDFLARED.with_suffix(".part")
    urllib.request.urlretrieve(CLOUDFLARED_URL, tmp)
    tmp.replace(CLOUDFLARED)
    print("✅ cloudflared tayyor.")
    return CLOUDFLARED


def start_tunnel(port: int):
    """cloudflared'ni ishga tushiradi va HTTPS manzilini qaytaradi."""
    proc = subprocess.Popen(
        [str(ensure_cloudflared()), "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"],
        stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, encoding="utf-8", errors="replace",
    )
    found = {}

    def reader():
        for line in proc.stdout:
            m = TUNNEL_RE.search(line)
            if m and "url" not in found:
                found["url"] = m.group(0)

    threading.Thread(target=reader, daemon=True).start()
    for _ in range(60):
        if "url" in found:
            return proc, found["url"]
        if proc.poll() is not None:
            break
        time.sleep(0.5)
    proc.kill()
    sys.exit("❌ HTTPS tunnel ochilmadi. Internetni tekshirib, qayta urinib ko'ring.")


def wait_until_reachable(url: str, seconds: int = 40) -> bool:
    """Yangi trycloudflare manzili DNS'da paydo bo'lishini kutadi."""
    deadline = time.time() + seconds
    while time.time() < deadline:
        try:
            with urllib.request.urlopen(f"{url}/healthz", timeout=5) as r:
                if r.status == 200:
                    return True
        except Exception:
            time.sleep(2)
    return False


def main():
    # Haqiqiy Telegram foydalanuvchilari uchun imzo tekshiruvi DOIM yoqiq
    # bo'lishi shart (.env da DEV_SKIP_AUTH=1 bo'lsa ham). Bu qiymatlar
    # config import qilinishidan OLDIN qo'yiladi — load_dotenv ularni
    # almashtirmaydi.
    os.environ["DEV_SKIP_AUTH"] = "0"
    from dotenv import load_dotenv
    load_dotenv(BASE_DIR / ".env")  # mavjud qiymatlarni (DEV_SKIP_AUTH) almashtirmaydi
    port = int(os.environ.get("PORT") or 8080)

    proc, url = start_tunnel(port)
    os.environ["WEBAPP_URL"] = url  # config.py shu qiymatni oladi

    from config import BOT_TOKEN, WEBHOOK_SECRET
    if not BOT_TOKEN or not WEBHOOK_SECRET:
        proc.kill()
        sys.exit("❌ .env faylida BOT_TOKEN va WEBHOOK_SECRET to'ldirilishi kerak.")

    from werkzeug.serving import make_server
    from app import app
    from bot.telegram_api import set_chat_menu_button, set_webhook

    server = make_server("127.0.0.1", port, app, threaded=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()

    print(f"🌐 HTTPS manzil: {url}")
    print("⏳ Manzil internetda paydo bo'lishi kutilmoqda...")
    if not wait_until_reachable(url):
        print("⚠️  Manzil hali tekshiruvdan o'tmadi, baribir davom etamiz.")

    res = set_webhook(f"{url}/webhook/{WEBHOOK_SECRET}", WEBHOOK_SECRET)
    if not res.get("ok"):
        print(f"❌ Webhook o'rnatilmadi: {res.get('description')}")
    else:
        print("✅ Bot webhook'i kompyuterga yo'naltirildi.")
    menu = set_chat_menu_button(url)
    print("✅ 'Ochish' tugmasi yangilandi." if menu.get("ok") else f"⚠️  Menu tugmasi: {menu.get('description')}")

    print("\n🚀 MathBot kompyuterda ishlayapti. Telegram'da botga /start yuboring.")
    print("   To'xtatish uchun shu oynada Ctrl+C bosing.\n")
    try:
        while proc.poll() is None:
            time.sleep(1)
        print("❌ Tunnel to'xtab qoldi — skriptni qayta ishga tushiring.")
    except KeyboardInterrupt:
        print("\n⏹  To'xtatilmoqda...")
    finally:
        server.shutdown()
        if proc.poll() is None:
            proc.terminate()
        print("Bot endi javob bermaydi. Serverga qaytarish uchun PythonAnywhere konsolida:")
        print("   cd ~/mathbot && python set_webhook.py")


if __name__ == "__main__":
    main()
