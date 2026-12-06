#!/usr/bin/env bash
# Lanzador Kiosco para Raspberry Pi 4 + Pantalla HDMI 7" 1024x600 (sin táctil)
# Uso: ./scripts/start-kiosk.sh [URL]

URL="${1:-http://127.0.0.1:4173}"

export DISPLAY=:0
xset s off 2>/dev/null || true
xset -dpms 2>/dev/null || true
xset s noblank 2>/dev/null || true

# Oculta el cursor del ratón tras inactividad si unclutter está instalado
if command -v unclutter >/dev/null 2>&1; then
  unclutter -idle 3 -root &
fi

exec chromium-browser \
  --kiosk \
  --app="${URL}" \
  --window-size=1024,600 \
  --window-position=0,0 \
  --force-device-scale-factor=1 \
  --autoplay-policy=no-user-gesture-required \
  --noerrdialogs \
  --disable-infobars \
  --disable-session-crashed-bubble \
  --disable-features=TranslateUI \
  --disable-pinch \
  --overscroll-history-navigation=0 \
  --check-for-update-interval=31536000 \
  --ignore-certificate-errors
