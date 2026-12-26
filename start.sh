#!/usr/bin/env sh
# اجرای بازیخانه روی آدرس ثابت http://localhost:8080
cd "$(dirname "$0")" || exit 1
if command -v python3 >/dev/null 2>&1; then
    exec python3 serve.py "$@"
elif command -v python >/dev/null 2>&1; then
    exec python serve.py "$@"
else
    echo "Python 3 not found. Install it and run: python3 serve.py"
    exit 1
fi
