#!/bin/bash
# Sequential ElevenLabs generation — Liam, missing segs only, pause between.
# HARD STOP on any failure (esp. 429): report which segments exist, never retry-loop.
set -u
cd ~/workspace/ordinance-bday-build
HELPER=~/workspace/custom-connectors/custom.elevenlabs/bin/elevenlabs.py
VOICE=TX3LPaxmHKxFdv7VOQHJ   # Liam
for i in 2 3 4 5 6 8 9 12; do
  OUT="vo_liam_raw/seg${i}.mp3"
  if [ -s "$OUT" ]; then echo "seg${i}: already exists, skip"; continue; fi
  echo "seg${i}: generating..."
  python3 "$HELPER" tts --voice-id "$VOICE" --text-file "vo/seg${i}.txt" \
    --out "$OUT" --language en --stability 0.72 --similarity 0.75 > "vo_liam_raw/seg${i}.log" 2>&1
  if [ ! -s "$OUT" ]; then
    echo "seg${i}: FAILED — hard stop. Log tail:"; tail -3 "vo_liam_raw/seg${i}.log"
    echo "DONE_LIST: $(ls vo_liam_raw/*.mp3 2>/dev/null | tr '\n' ' ')"
    exit 1
  fi
  echo "seg${i}: ok ($(stat -c%s "$OUT") bytes)"
  sleep 10
done
echo "ALL MISSING SEGMENTS GENERATED"
ls -la vo_liam_raw/
