#!/usr/bin/env bash
# Makes the Vueio ad from nothing but this folder, the repository's showcase pictures and the JET teaser, then writes
# the files the welcome page serves:
#
#   public/promo/vueio-ad.mp4         1080x1920 master (H.264 High, AAC 256k)
#   public/promo/vueio-ad-web.mp4     720x1280 for the welcome page player
#   public/promo/vueio-ad-web.webm    the same in VP9 + Opus
#   public/promo/vueio-ad.jpg         the player's poster
#   public/promo/vueio-ad-share.jpg   1200x630 link preview (Open Graph)
#
#   bash scripts/vueio-promo/build.sh [work dir]
#
# Everything runs on the CPU and is free to run: Kokoro (the app's free voices), Whisper small.en and Swin2SR are open
# models, downloaded once into <work dir>/models. Needs Node 22 with the app's node_modules, Playwright's Chromium,
# Python 3 with numpy, scipy, Pillow and segno, and ffmpeg with libx264, libvpx-vp9 and libopus.
# About 30 minutes, most of it the picture upscale.
set -euo pipefail
cd "$(dirname "$0")/../.."
D=scripts/vueio-promo
W="${1:-${TMPDIR:-/tmp}/vueio-ad}"
OUT=public/promo
mkdir -p "$W"

node "$D/voice.mjs" "$W/vo" "$W/models"                       # the voiceover, line by line (lines.mjs)
node "$D/words.mjs" "$W/vo" "$W/models"                       # what Whisper hears, with word times
python3 "$D/align.py" "$W/vo"                                 # word times snapped to the waveform: timing.json
node "$D/upscale.mjs" "$W/sr" "$W/models"                     # the showcase pictures at 2x (Swin2SR)
python3 "$D/prep.py" "$W/media" "$W/sr"                       # stills, JET frames, QR code
node "$D/render.mjs" --media "$W/media" --timing "$W/vo/timing.json" --qr "$W/media/qr.svg" --out "$W/frames"
node "$D/render.mjs" --page share.html --size 1200x630 --at 0 --workers 1 \
  --media "$W/media" --timing "$W/vo/timing.json" --qr "$W/media/qr.svg" --out "$W/share"
python3 "$D/music.py" "$W/vo" "$W/mix.wav"                    # score, sound design and voice at -14 LUFS

# RGB frames to BT.709 video, tagged as such so every player shows the colours as rendered.
BT709=(-colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv)
TOYUV="scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p"
FRAMES=(-framerate 30 -i "$W/frames/f%05d.png" -i "$W/mix.wav" -map 0:v -map 1:a -shortest)

ffmpeg -v error -y "${FRAMES[@]}" -vf "$TOYUV" -c:v libx264 -preset slow -crf 17 -profile:v high -level 4.2 \
  -g 60 -bf 2 "${BT709[@]}" -c:a aac -b:a 256k -ar 48000 -movflags +faststart "$OUT/vueio-ad.mp4"
ffmpeg -v error -y "${FRAMES[@]}" -vf "scale=720:1280:flags=lanczos,$TOYUV" -c:v libx264 -preset slow -crf 23 \
  -maxrate 1400k -bufsize 2800k -profile:v high -level 4.0 -g 60 "${BT709[@]}" -c:a aac -b:a 128k -ar 48000 \
  -movflags +faststart "$OUT/vueio-ad-web.mp4"
ffmpeg -v error -y "${FRAMES[@]}" -vf "scale=720:1280:flags=lanczos,$TOYUV" -c:v libvpx-vp9 -b:v 0 -crf 33 \
  -row-mt 1 -deadline good -cpu-used 1 -g 60 "${BT709[@]}" -c:a libopus -b:a 128k "$OUT/vueio-ad-web.webm"
# poster: the hook, with "Vueio turns it into a finished video." on screen (3.0 s)
ffmpeg -v error -y -i "$W/frames/f00090.png" -vf "scale=720:1280:flags=lanczos" -q:v 2 "$OUT/vueio-ad.jpg"
ffmpeg -v error -y -i "$W/share/t0.00.png" -q:v 2 "$OUT/vueio-ad-share.jpg"
ls -la "$OUT"/vueio-ad*
