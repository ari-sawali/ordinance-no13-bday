# R6 ASSETS — provenance (all fetched anonymously, classic-era, 2026-11-26)

| Use | Catalog item | Texture/mesh id | File |
|---|---|---|---|
| Face "smile" (default) | 7074764 "Chill" (Roblox, 2010) | tex 7074749 | public/r6/face_smile.png |
| Face "worried" | 7075469 ":-/" | tex 7075459 | public/r6/face_worried.png |
| Face "creepy" (twist) | 86487700 "Man Face" | tex 83017053 | public/r6/face_creepy.png |
| Face "blank" | 18151826 ":]" | tex 18151722 | public/r6/face_blank.png |
| Shirt (jacket) | 607785314 "ROBLOX Jacket" (worn by user ROBLOX/1) | tex 607785311 (585x559) | public/r6/shirt_jacket.png |
| Pants | 301811432 "Oakley Pants" (worn by user ROBLOX/1) | tex 319334584 (585x559) | public/r6/pants_oakley.png |
| Hair — kid | 63690008 "Pal Hair" | mesh 83293901 + tex 6858317867 (via rbxfetch) | public/r6/palhair/ |
| Hair — mom | 14129164 "Auburn Hair" | mesh 13332444 + tex 13693122 (via rbxfetch) | public/r6/auburn/ |

## CAST EXPANSION (2026-11-26, cast.ts) — reused from Arri's studio library
All files below were copied (not re-fetched) from `~/workspace/tools/animated-shorts/public/r6/`
(the seeded library built by his studio's r6 pipeline) into `public/r6/cast/`. No new fetches, no 401s.
Faces: grin 7075434 · gruff 7131886 · smug 7074786 · girl 209994875 · woman 86487766 ·
annoyed 20418518 · skeptic 31117267 · joyful 209995366 · knowitall 26424652 · default 144075659.
Shirts: plaid 398635081 · denimHoodie 398633584 · guitarTee 382538295 · starburst 398634295 ·
teal 382537702 · stripedDenim 144076436 · motorcycle 144076358 · pizza 382537085.
Pants: blackJeans 382537569 · beautifulJeans 398634487 · greenJeans 144076760 · jeans 129458426 ·
rippedSkater 398635338 · jeanShorts 382537806 · blackJeansWhiteShoes 398633812 · blackJeansSneakers 382538503.
Accessory GLBs: redCap 48474313 · fisherman 125886373 · politician 12270145 · chestnut 62724852 ·
lavender 451220849 · beautifulBrown 17877340 · blackAnime 164482468 · normalBoy 13477818 ·
golden 13476917 · manBun 343584973 · bikerCap 14462497 · nerdGlasses 11884330 ·
thickGlasses 62690529 · shades 376527500.

## HEAD/CLOTHING GEOMETRY (2026-11-26, Arri verdict fix)
Head + clothing construction in R6Avatar.ts is ported from his studio template
`studio/template/r6/rig.ts`: pill head via `headGeometry` (cylinder, rounded edges) +
separate front-only Face shell (decal, polygonOffset −2, renderOrder 2, depthWrite off);
clothing = per-part composited canvas (body colour → pants → shirt) on `templateBox`
UVs with half-texel inset. Old RoundedBox head + face plane + per-face panel materials removed.
Accessories auto-recenter on X via Box3 (Beautiful Brown Hair GLB is authored +0.165 studs off-center).
Pal Hair default lift 0.38 (fringe clears the eyes on the 1.2-stud pill head).

NOT fetchable anonymously (401 "Authentication required") — tested, do not retry without a cookie:
83326832 Blame John Shirt · 10045639 Surfer Shorts · 7333464 2009 DC Jacket ·
9367746 dc jeans · 1892999/1893011 King Pwned Gold Armor set ·
382537437/382537461/382537528 primitive baseball tees · 398633815 Red and black jacket ·
398634378 marble print shirt · 398634573 Black Suit (Cyan) · 398634733 Veteran Shirt.
(2026-11-26 pattern: only creator-"Roblox" items download anonymously; user items 401.)

## MAINS OUTFIT UPDATE (2026-11-26, Arri: "jangan pake baju basic biru kuning")
New anonymous fetches via assetdelivery (found by scanning economy-details over the
classic Roblox clothing batches 382537xxx/398633xxx/144076xxx + catalog search
CreatorType=User&CreatorTargetId=1 — every other library shirt was already cast):
| Use | Catalog item | Texture id | File |
|---|---|---|---|
| Shirt — Jimmy | 382538059 "Green Jersey" (Roblox) | tex 382538058 | public/r6/cast/shirt_greenjersey.png |
| Pants — Jimmy | 382537950 "Jean Shorts with White Shoes" (Roblox) | tex 382537949 | public/r6/cast/pants_jeanshortsws.png |
| Shirt — Frank | 3670737444 "Roblox Shirt - Simple Pattern" (Roblox) | tex 3670737337 | public/r6/cast/shirt_frank.png |
Jimmy: blue torso/yellow arms GONE (green jersey #8 + jean shorts). Frank: plain
green torso GONE (black simple-pattern tee; keeps Oakley pants). No main wears a
body-colour torso anymore; all 5 mains + all supporting shirts are unique.

## HEAD/HAIR ROLLOUT to mains (2026-11-26, Jimmy recipe applied)
- Emma / Beautiful Brown Hair 17877340: attachCF pos (0, 0.10, ~0) -> faithful
  lift 0.6-0.10 = 0.50 (ACC_DEFAULTS.beautifulBrown 0.30 -> 0.50). Fringe tip
  (front-center minY -0.103) lands at +0.397 vs Annoyed eye band +0.122..+0.244:
  clears, no tune. X off-center +0.165 handled by recenterX.
- Elias / Politician Hair 12270145: attachCF pos (0.01, 0.20, ~0) -> faithful
  lift 0.40 (was 0.30). Fringe tip (-0.089) at +0.311 vs Chill band
  +0.197..+0.272: clears, no tune.
- Grace / Auburn (rbxfetch path, hair defaults lift 0.35 scale 1.1): verified in
  the mains-v2 render — bob hugs the pill, fringe above the eyes. Unchanged.
- Frank: no hair (by design). Proof: your_files/ordinance-no13-launch/mains-v2.png.

## Jimmy head/hair fix (2026-11-26) — template for the other 14
Jimmy now uses Arri's studio GLB (public/r6/cast/acc_palhair.glb = studio
accessory/63690008.glb) via the `acc` path instead of the rbxfetch glTF +
hand-tuned lift. Seating derived from the GLB extras.r6 (attach=HairAttachment,
attachCF (0, 0.35, 0.2497) identity) with the studio rig formula
HeadAttach(0,0.6,0) * attachCF^-1 -> Handle origin head-local (0, +0.25, +0.25)
in our axes, scale 1 — plus ONE measured tune: lift +0.13 (0.25 -> 0.38 in
ACC_DEFAULTS.palHair), because the faithful seat puts the fringe tip at
head-local +0.139 while our planar face projection puts the Chill eye band at
+0.19..+0.28 (eyes were swallowed). Head verified true 1.2 studs diameter
(headGeometry(1.2), no scale hacks). Proof: JimmyHeadFix composition ->
your_files/ordinance-no13-launch/jimmy-head-fix.png. Rollout to the other 14:
read each GLB's extras.r6 attachCF, seat by the same formula, then check the
fringe/rim against that character's eye band and tune lift by the measured
overlap only.

## SUPPORTING POLISH PASS (2026-11-26) — connector fetches + attachCF re-seat
Connector: `custom.roblox-assets` (vault cookie, v2 route). Shirt wrappers in
`public/r6/fetched/`; templates copied into `public/r6/cast/`:
- `cast/shirt_police.png` — Shirt 1090150851 "Police Uniform", template
  1090150848 → Sheriff Doyle (replaces the ROBLOX jacket).
- `cast/shirt_scrubs.png` — Shirt 11404691706 (blue doctor scrubs), template
  11404691684 → Dr. Marsh (replaces the plain white torso).
Fetch failures (don't retry blindly): 7364559213 "Doctor's Coat" and
6825452314 "Police Uniform" → error 409 "User is not authorized"
(ownership-locked). Catalog lab coats are layered accessories, not classic
shirts. `cast/acc_silverbun.glb` is NOT a fetch — Lavender Updo 451220849 GLB
with its embedded texture locally recolored silver (Grandma Rose); no
fetchable classic grey hair exists.
Faithful re-seat (lift / z; identity-CF reduction origin=(t.x, 0.6-t.y, t.z),
face acc origin=(t.x, -t.y, 0.6+t.z)): redCap .55/.10, fisherman .65/.10,
chestnut .40/0, lavender+silverBun .40/0, manBun .41/-.19, bikerCap .50/-.01,
normalBoy .35/-.06, blackAnime -.50/-.05, golden -.40/-.01,
nerdGlasses .20/.25, thickGlasses .05/.15, shades .13/.15.
Skins: Clara #f5cd30 -> #f2cd9e (WARM); Rose #eab892 -> #ffcc99 (PASTEL).
Extra Kid unchanged by design. Final sheet: cast-sheet-final.png.

## Custom anime face decals (Birthday Voice episode, 2026-11-27)
Drawn programmatically with PIL (`ordinance-bday-build/make_faces.py`, 2048
supersample -> 1024px transparent PNGs, layout matched to the classic decal
grid), NOT fetched. Registered in R6Avatar.ts as face alts and in cast.ts as
the default face sets for Jimmy and Emma (mirrored here from the bday build;
this folder is the canonical library):
- `cast/face_anime_jimmy_{happy,hopeful,sad,crying,shocked}.png` — brown irises
- `cast/face_anime_emma_{deadpan,annoyed,soft,gentle}.png` — teal-green irises
Swap per beat via `avatar.setFace('animeSad')` etc. Other cast members keep
catalog faces. The Birthday Voice home/bakery sets, story-driven wall clock,
speech-bubble voice-loss system and cake live in `ordinance-bday-build`
(src/Main.tsx) and can be lifted the same way.
