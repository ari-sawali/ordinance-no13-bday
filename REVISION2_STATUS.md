# REVISION 2 STATUS (2026-11-27 ~01:40 WIB) — PARTIAL, blocked on ElevenLabs 429

## DONE & VERIFIED (stills in qa2/)
- BLIP root cause found & fixed: inter-segment VO gaps fell back to the LAST shot
  (end-card state = all characters hidden) -> empty scene ~0.45s at every cut.
  Fix: shot selection now holds the last started shot during gaps (Main.tsx
  updateScene + Main curSeg). Verified f198 (old gap frame) now holds bakery.
- Transitions: cross-dissolve (2nd ThreeScene layer, forceShot) into shots
  2/3/9/10; dip-to-black into shots 1/4/5/6/7/8/11. Verified mid-dissolve f373.
- Clipping fixed by re-blocking (R6 scale: char height 3.38 x cast scale):
  chairs moved to (1.35,2.5,PI), (0.9,-1.25,0), (-2.85,0.7,PI/2); plant moved to
  corner (-6.95,-2.55). Jimmy out of the table in shots 1/5/6 (front chair /
  front-of-table), Grace walk path z=3.3 clear of table+chairs, parents seated
  at real chairs in shot 3 (torsos outside table slab, knees under), near-miss
  cake now in Jimmy's hands at chest height (-4.95,1.45,0.1) scale .62,
  Emma payoff re-blocked: far side of table (-0.55,-1.3) rot .45, shot 9
  over-Jimmy's-shoulder, shot 10 reverse angle (faces visible both beats).
  Speech bubbles: depthTest off (no longer occluded by candles), lower anchor.
- Cinematic: every shot has eased push-in/drift + handheld micro-sway (cam()
  sway param), payoff uses shot/reverse-shot, fog tightened 14-44.

## VOICE (new requirement) — 5/13 DONE, then HTTP 429 HARD STOP
- Chosen voice: **Liam** (TX3LPaxmHKxFdv7VOQHJ), stability .72, similarity .75,
  language en. Auditioned Will/Liam/Chris/Eric on lines 1-3 (F0 + pace measured:
  Liam F0 ~116-129 Hz, young bright timbre).
- Pitch: **+3 semitones**, ffmpeg rubberband pitch=1.189207 formant=preserved
  (verified: F0 116->137 Hz, duration unchanged, no doubling artifacts).
- Generated raw: vo_liam_raw/seg{1,7,10,11,13}.mp3 ONLY. Remaining segs
  2,3,4,5,6,8,9,12 hit ElevenLabs 429 (13 parallel calls) — DO NOT spam-retry;
  generate sequentially in a later attempt.
- Old George segs backed up in vo_george/.

## REMAINING STEPS (follow-up attempt)
1. Generate missing Liam segs sequentially -> vo_liam_raw/.
2. Pitch-shift ALL 13 (+3 st, rubberband formant=preserved) -> vo/segN.mp3.
3. python3 make_cues.py  (rebuilds timing from new VO durations)
4. python3 make_audio.py && ffmpeg loudnorm -> public/mix.wav
   (target -14 +/-1 LUFS, peak <= -1.2 dBFS; verify with ebur128)
5. Commit src/cues.json + public/mix.wav + vo/, push, dispatch
   .github/workflows/render-parallel.yml (composition Main,
   total_frames = new cues frames, chunks 10, audio_file public/mix.wav,
   output_name episode-birthday-voice.mp4)
6. Download artifact -> post grade:
   ffmpeg -i rendered.mp4 -vf "eq=contrast=1.06:saturation=1.08:brightness=-0.01,vignette=a=PI/5.2,noise=alls=5:allf=t+u" -c:a copy graded.mp4
   (check faces stay readable; if grain too strong use alls=3)
7. Final QA from the FINAL mp4: frames +-3 around EVERY shot boundary
   (no flash/empty frame), multi-frame stills per shot (no clipping),
   loudness re-measure.
8. Deliver: rename current launch mp4 to episode-birthday-voice-v1.mp4,
   place new master as episode-birthday-voice.mp4 in
   ~/workspace/your_files/ordinance-no13-launch/.
