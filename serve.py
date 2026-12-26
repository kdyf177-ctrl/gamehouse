#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""سرور محلی بازیخانه روی آدرس ثابت http://localhost:8080

چرا؟ تا داده‌های بازی (پروفایل، رکوردها و ذخیره‌ها) روی یک origin ثابت بمانند،
برنامه به‌صورت PWA روی گوشی/دسکتاپ نصب شود و بدون اینترنت هم کار کند.

اجرا:
    python serve.py                # پورت ۸۰۸۰ و باز کردن مرورگر
    python serve.py --port 9000    # تغییر پورت
    python serve.py --no-open      # بدون باز کردن مرورگر
"""
from __future__ import annotations

import argparse
import http.server
import os
import sys
import threading
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DEFAULT_PORT = 8080


class BazikhaneHandler(http.server.SimpleHTTPRequestHandler):
    """سرو فایل‌های استاتیک با MIME درست فارسی/وب و هدرهای مناسب PWA."""

    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".html": "text/html; charset=utf-8",
        ".htm": "text/html; charset=utf-8",
        ".css": "text/css; charset=utf-8",
        ".js": "text/javascript; charset=utf-8",
        ".mjs": "text/javascript; charset=utf-8",
        ".json": "application/json; charset=utf-8",
        ".webmanifest": "application/manifest+json; charset=utf-8",
        ".svg": "image/svg+xml",
        ".png": "image/png",
        ".ico": "image/x-icon",
        ".woff2": "font/woff2",
        ".woff": "font/woff",
        ".txt": "text/plain; charset=utf-8",
        ".md": "text/markdown; charset=utf-8",
    }

    quiet = True

    def __init__(self, *args, directory: str | None = None, **kwargs):
        super().__init__(*args, directory=directory or str(ROOT), **kwargs)

    def end_headers(self):
        # همیشه تازه بماند تا به‌روزرسانی‌ها و service worker سریع دیده شوند
        self.send_header("Cache-Control", "no-cache, must-revalidate")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def log_message(self, fmt, *args):
        if not self.quiet:
            sys.stdout.write("  %s\n" % (fmt % args))
            sys.stdout.flush()


class ReusableThreadingHTTPServer(http.server.ThreadingHTTPServer):
    # در ویندوز SO_REUSEADDR اجازهٔ باز شدن هم‌زمان دو سرور روی یک پورت را می‌دهد؛
    # پس آنجا خاموشش می‌کنیم تا پورت اشغال واقعاً تشخیص داده شود.
    allow_reuse_address = os.name != "nt"
    daemon_threads = True


def main() -> int:
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

    parser = argparse.ArgumentParser(description="سرور محلی بازیخانه (PWA و آفلاین)")
    parser.add_argument("--port", type=int, default=DEFAULT_PORT, help="پورت سرور (پیش‌فرض: 8080)")
    parser.add_argument("--host", default="127.0.0.1", help="آدرس اتصال (پیش‌فرض: 127.0.0.1)")
    parser.add_argument("--no-open", action="store_true", help="مرورگر را خودکار باز نکن")
    parser.add_argument("--verbose", action="store_true", help="نمایش درخواست‌ها در خروجی")
    args = parser.parse_args()

    if not (1 <= args.port <= 65535):
        print("پورت نامعتبر است؛ عددی بین ۱ تا ۶۵۵۳۵ بده.")
        return 2

    os.chdir(ROOT)
    BazikhaneHandler.quiet = not args.verbose

    try:
        server = ReusableThreadingHTTPServer((args.host, args.port), BazikhaneHandler)
    except OSError as err:
        print(f"خطا: پورت {args.port} در دسترس نیست ({err}).")
        print("یا برنامهٔ دیگری آن را گرفته؛ با --port پورت دیگری بده، مثلاً: python serve.py --port 8090")
        print("نکته: برای ماندن داده‌ها، همیشه همین آدرس/پورت را باز کن.")
        return 1

    url = f"http://localhost:{args.port}/"
    print("──────────────────────────────────────────────")
    print("  بازیخانه اجرا شد")
    print(f"  آدرس ثابت:  {url}")
    print("  داده‌ها، پروفایل و ذخیره‌ها روی همین آدرس می‌مانند.")
    print("  برای نصب روی گوشی/دسکتاپ: از منوی مرورگر «نصب برنامه» را بزن")
    print("  یا در تنظیمات بازیخانه دکمهٔ «نصب برنامه» را انتخاب کن.")
    print("  برای توقف: Ctrl+C")
    print("──────────────────────────────────────────────")
    sys.stdout.flush()

    if not args.no_open:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nسرور متوقف شد.")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
