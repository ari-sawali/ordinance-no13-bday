// ============================================================
// R6Avatar — REAL Roblox R6 character rig for Three.js/Remotion
// ------------------------------------------------------------
// - Classic R6 proportions & Motor6D joint pivots (in studs):
//   Torso 2x2x1 @ y=3 · Head ~1.25 @ y=4.5 (neck pivot y=4)
//   Shoulder pivots (±1, 3.5) · Hip pivots (±0.5, 2) · total ≈5.125 studs
//   1 stud = 0.34 m → ≈1.74 m. Scaled here: K units per stud so the
//   character is ≈3.38 world units tall (matches Ep1 v1 scene scale).
// - ALL visible surfaces use REAL Roblox assets fetched anonymously
//   via assetdelivery / rbxfetch (see ASSETS.md in this folder):
//   face decals, classic shirt/pants template textures (585x559,
//   official panel layout), Pal Hair + Auburn Hair glTF meshes.
// - Poses are pure functions of frame: callers rotate the pivot
//   groups (head/armL/armR/legL/legR) — exactly like Motor6D
//   Transform = Pose.CFrame in real R6.
// ============================================================
import * as THREE from 'three';
import {staticFile} from 'remotion';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export type R6FaceName =
  | 'smile' | 'worried' | 'creepy' | 'blank'           // Ep1 originals
  | 'grin' | 'gruff' | 'smug' | 'girl' | 'woman'       // cast expansion (studio library)
  | 'annoyed' | 'skeptic' | 'joyful' | 'knowitall' | 'default'
  // custom anime decals drawn for the Birthday Voice episode (make_faces.py)
  | 'animeHappy' | 'animeHopeful' | 'animeSad' | 'animeCrying' | 'animeShocked'
  | 'animeDeadpan' | 'animeAnnoyed' | 'animeSoft' | 'animeGentle'
  // BOLD classic-style decals (make_faces2.py) — reference 2CNBQtK2tes look:
  // animated production, faces swap BIG per beat (huge grin / shocked / moustache)
  | 'boldGrin' | 'boldHappy' | 'boldHopeful' | 'boldSmile' | 'boldDeadpan'
  | 'boldSoft' | 'boldGentle' | 'boldAnnoyed' | 'boldSad' | 'boldWorried'
  | 'boldCrying' | 'boldShocked' | 'boldMustache' | 'boldMustacheSad';
export type R6Hair = 'pal' | 'auburn' | null;
export type R6ShirtKey = 'jacket' | 'plaid' | 'denimHoodie' | 'guitarTee' | 'starburst' | 'teal'
  | 'stripedDenim' | 'motorcycle' | 'pizza' | 'greenJersey' | 'frankShirt' | 'police' | 'doctorScrubs';
export type R6PantsKey = 'oakley' | 'blackJeans' | 'beautifulJeans' | 'greenJeans' | 'jeans'
  | 'rippedSkater' | 'jeanShorts' | 'blackJeansWhiteShoes' | 'blackJeansSneakers' | 'jeanShortsWhiteShoes';
export type R6AccKey = 'redCap' | 'fisherman' | 'politician' | 'chestnut' | 'lavender' | 'silverBun'
  | 'beautifulBrown' | 'blackAnime' | 'normalBoy' | 'golden' | 'manBun' | 'bikerCap' | 'palHair';
export type R6FaceAccKey = 'nerdGlasses' | 'thickGlasses' | 'shades';

export type R6Assets = {
  faces: Record<R6FaceName, THREE.Texture>;
  shirt: THREE.Texture;
  pants: THREE.Texture;
  shirts: Record<R6ShirtKey, THREE.Texture>;
  pantsAll: Record<R6PantsKey, THREE.Texture>;
  palHair: THREE.Object3D;
  auburnHair: THREE.Object3D;
  acc: Record<R6AccKey, THREE.Object3D>;
  glasses: THREE.Object3D;
  faceAcc: Record<R6FaceAccKey, THREE.Object3D>;
};

let cache: Promise<R6Assets> | null = null;
export const loadR6Assets = (): Promise<R6Assets> => {
  if (!cache) {
    cache = (async () => {
      const tl = new THREE.TextureLoader();
      const gl = new GLTFLoader();
      const T = (p: string) => tl.loadAsync(staticFile(p));
      const G = (p: string) => gl.loadAsync(staticFile(p));
      const [smile, worried, creepy, blank, grin, gruff, smug, girl, woman,
        annoyed, skeptic, joyful, knowitall, def,
        aHappy, aHopeful, aSad, aCrying, aShocked, aDeadpan, aAnnoyed, aSoft, aGentle,
        bGrin, bHappy, bHopeful, bSmile, bDeadpan, bSoft, bGentle, bAnnoyed, bSad, bWorried,
        bCrying, bShocked, bMustache, bMustacheSad,
        shirt, pants, plaid, denimHoodie, guitarTee, starburst, teal, stripedDenim, motorcycle, pizza,
        greenJersey, frankShirt, police, doctorScrubs,
        blackJeans, beautifulJeans, greenJeans, jeans, rippedSkater, jeanShorts, bjWhiteShoes, bjSneakers, jeanShortsWS,
        pal, auburn, redCap, fisherman, politician, chestnut, lavender, silverBun,
        beautifulBrown, blackAnime, normalBoy, golden, manBun, bikerCap, palHairGlb,
        glasses, thickGlasses, shades] = await Promise.all([
        T('r6/face_smile.png'), T('r6/face_worried.png'), T('r6/face_creepy.png'), T('r6/face_blank.png'),
        T('r6/cast/face_grin.png'), T('r6/cast/face_gruff.png'), T('r6/cast/face_smug.png'),
        T('r6/cast/face_girl.png'), T('r6/cast/face_woman.png'),
        T('r6/cast/face_annoyed.png'), T('r6/cast/face_skeptic.png'), T('r6/cast/face_joyful.png'),
        T('r6/cast/face_knowitall.png'), T('r6/cast/face_default.png'),
        T('r6/cast/face_anime_jimmy_happy.png'), T('r6/cast/face_anime_jimmy_hopeful.png'),
        T('r6/cast/face_anime_jimmy_sad.png'), T('r6/cast/face_anime_jimmy_crying.png'),
        T('r6/cast/face_anime_jimmy_shocked.png'), T('r6/cast/face_anime_emma_deadpan.png'),
        T('r6/cast/face_anime_emma_annoyed.png'), T('r6/cast/face_anime_emma_soft.png'),
        T('r6/cast/face_anime_emma_gentle.png'),
        T('r6/cast/face_bold_grin.png'), T('r6/cast/face_bold_happy.png'),
        T('r6/cast/face_bold_hopeful.png'), T('r6/cast/face_bold_smile.png'),
        T('r6/cast/face_bold_deadpan.png'), T('r6/cast/face_bold_soft.png'),
        T('r6/cast/face_bold_gentle.png'), T('r6/cast/face_bold_annoyed.png'),
        T('r6/cast/face_bold_sad.png'), T('r6/cast/face_bold_worried.png'),
        T('r6/cast/face_bold_crying.png'), T('r6/cast/face_bold_shocked.png'),
        T('r6/cast/face_bold_mustache.png'), T('r6/cast/face_bold_mustache_sad.png'),
        T('r6/shirt_jacket.png'), T('r6/pants_oakley.png'),
        T('r6/cast/shirt_plaid.png'), T('r6/cast/shirt_denimhoodie.png'), T('r6/cast/shirt_guitartee.png'),
        T('r6/cast/shirt_starburst.png'), T('r6/cast/shirt_teal.png'), T('r6/cast/shirt_stripeddenim.png'),
        T('r6/cast/shirt_motorcycle.png'), T('r6/cast/shirt_pizza.png'),
        T('r6/cast/shirt_greenjersey.png'), T('r6/cast/shirt_frank.png'),
        T('r6/cast/shirt_police.png'), T('r6/cast/shirt_scrubs.png'),
        T('r6/cast/pants_blackjeans.png'), T('r6/cast/pants_beautifuljeans.png'),
        T('r6/cast/pants_greenjeans.png'), T('r6/cast/pants_jeans.png'),
        T('r6/cast/pants_rippedskater.png'), T('r6/cast/pants_jeanshorts.png'),
        T('r6/cast/pants_blackjeanswhiteshoes.png'), T('r6/cast/pants_blackjeanssneakers.png'),
        T('r6/cast/pants_jeanshortsws.png'),
        G('r6/palhair/Pal_Hair_83293901.gltf'), G('r6/auburn/Auburn_Hair_13332444.gltf'),
        G('r6/cast/acc_redcap.glb'), G('r6/cast/acc_fisherman.glb'), G('r6/cast/acc_politician.glb'),
        G('r6/cast/acc_chestnut.glb'), G('r6/cast/acc_lavender.glb'), G('r6/cast/acc_silverbun.glb'),
        G('r6/cast/acc_beautifulbrown.glb'), G('r6/cast/acc_blackanime.glb'), G('r6/cast/acc_normalboy.glb'),
        G('r6/cast/acc_golden.glb'), G('r6/cast/acc_manbun.glb'), G('r6/cast/acc_bikercap.glb'),
        G('r6/cast/acc_palhair.glb'),
        G('r6/cast/acc_glasses.glb'), G('r6/cast/acc_thickglasses.glb'), G('r6/cast/acc_shades.glb'),
      ]);
      const allTex = [smile, worried, creepy, blank, grin, gruff, smug, girl, woman,
        annoyed, skeptic, joyful, knowitall, def,
        aHappy, aHopeful, aSad, aCrying, aShocked, aDeadpan, aAnnoyed, aSoft, aGentle,
        bGrin, bHappy, bHopeful, bSmile, bDeadpan, bSoft, bGentle, bAnnoyed, bSad, bWorried,
        bCrying, bShocked, bMustache, bMustacheSad,
        shirt, pants, plaid, denimHoodie, guitarTee, starburst, teal, stripedDenim, motorcycle, pizza,
        greenJersey, frankShirt, police, doctorScrubs,
        blackJeans, beautifulJeans, greenJeans, jeans, rippedSkater, jeanShorts, bjWhiteShoes, bjSneakers, jeanShortsWS];
      for (const t of allTex) {
        t.colorSpace = THREE.SRGBColorSpace;
        t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      }
      return {
        faces: {smile, worried, creepy, blank, grin, gruff, smug, girl, woman,
          annoyed, skeptic, joyful, knowitall, default: def,
          animeHappy: aHappy, animeHopeful: aHopeful, animeSad: aSad, animeCrying: aCrying,
          animeShocked: aShocked, animeDeadpan: aDeadpan, animeAnnoyed: aAnnoyed,
          animeSoft: aSoft, animeGentle: aGentle,
          boldGrin: bGrin, boldHappy: bHappy, boldHopeful: bHopeful, boldSmile: bSmile,
          boldDeadpan: bDeadpan, boldSoft: bSoft, boldGentle: bGentle, boldAnnoyed: bAnnoyed,
          boldSad: bSad, boldWorried: bWorried, boldCrying: bCrying, boldShocked: bShocked,
          boldMustache: bMustache, boldMustacheSad: bMustacheSad},
        shirt, pants,
        shirts: {jacket: shirt, plaid, denimHoodie, guitarTee, starburst, teal, stripedDenim, motorcycle, pizza,
          greenJersey, frankShirt, police, doctorScrubs},
        pantsAll: {oakley: pants, blackJeans, beautifulJeans, greenJeans, jeans,
          rippedSkater, jeanShorts, blackJeansWhiteShoes: bjWhiteShoes, blackJeansSneakers: bjSneakers,
          jeanShortsWhiteShoes: jeanShortsWS},
        palHair: pal.scene, auburnHair: auburn.scene,
        acc: {redCap: redCap.scene, fisherman: fisherman.scene, politician: politician.scene,
          chestnut: chestnut.scene, lavender: lavender.scene, silverBun: silverBun.scene, beautifulBrown: beautifulBrown.scene,
          blackAnime: blackAnime.scene, normalBoy: normalBoy.scene, golden: golden.scene,
          manBun: manBun.scene, bikerCap: bikerCap.scene, palHair: palHairGlb.scene},
        glasses: glasses.scene,
        faceAcc: {nerdGlasses: glasses.scene, thickGlasses: thickGlasses.scene, shades: shades.scene},
      };
    })();
  }
  return cache;
};

// ============================================================
// Geometry + clothing — PORTED from Arri's studio template
// (animated-shorts/studio/template/r6/rig.ts, same profile math
// as classicHeadGeo in his r6_fetch.mjs), rotated PI around Y so
// the Roblox front (-Z) faces our +Z. Two key anti-"tembus" ideas:
//  1. HEAD = a PILL (cylinder with rounded top/bottom edges), and
//     the face is a SEPARATE front-only shell of the same geometry
//     carrying the decal (alpha) — never a flat plane on a box.
//  2. CLOTHING = one composited canvas per part: body colour
//     filled first, pants template drawn, shirt template drawn
//     over it — transparent template pixels show BODY COLOUR,
//     never holes/black. UVs map each box face to its template
//     region with a half-texel inset (no region bleeding).
// ============================================================
const TW = 585, TH = 559;
type Face6 = 'F' | 'B' | 'R' | 'L' | 'U' | 'D';
const TORSO_R: Record<Face6, number[]> = {U: [231, 8, 128, 64], F: [231, 74, 128, 128], R: [165, 74, 64, 128], L: [361, 74, 64, 128], B: [427, 74, 128, 128], D: [231, 204, 128, 64]};
const RLIMB_R: Record<Face6, number[]> = {U: [217, 289, 64, 64], F: [217, 355, 64, 128], R: [151, 355, 64, 128], B: [85, 355, 64, 128], L: [19, 355, 64, 128], D: [217, 485, 64, 64]};
const LLIMB_R: Record<Face6, number[]> = {U: [308, 289, 64, 64], F: [308, 355, 64, 128], L: [374, 355, 64, 128], B: [440, 355, 64, 128], R: [506, 355, 64, 128], D: [308, 485, 64, 64]};

/** a box (studs) whose 6 faces map onto template regions — verbatim from studio rig.ts */
const templateBox = (sx: number, sy: number, sz: number, R: Record<Face6, number[]>) => {
  const hx = sx / 2, hy = sy / 2, hz = sz / 2, pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const C: Record<Face6, [number[][], number[]]> = {
    F: [[[hx, hy, -hz], [-hx, hy, -hz], [hx, -hy, -hz], [-hx, -hy, -hz]], [0, 0, -1]],
    B: [[[-hx, hy, hz], [hx, hy, hz], [-hx, -hy, hz], [hx, -hy, hz]], [0, 0, 1]],
    R: [[[hx, hy, hz], [hx, hy, -hz], [hx, -hy, hz], [hx, -hy, -hz]], [1, 0, 0]],
    L: [[[-hx, hy, -hz], [-hx, hy, hz], [-hx, -hy, -hz], [-hx, -hy, hz]], [-1, 0, 0]],
    U: [[[hx, hy, hz], [-hx, hy, hz], [hx, hy, -hz], [-hx, hy, -hz]], [0, 1, 0]],
    D: [[[hx, -hy, -hz], [-hx, -hy, -hz], [hx, -hy, hz], [-hx, -hy, hz]], [0, -1, 0]],
  };
  for (const f of ['F', 'B', 'R', 'L', 'U', 'D'] as Face6[]) {
    const [cs, n] = C[f], [x, y, w, h] = R[f], b = pos.length / 3;
    const e = 0.5; // half-texel inset: no bleeding from the neighbouring region
    const u0 = (x + e) / TW, u1 = (x + w - e) / TW, v0 = 1 - (y + e) / TH, v1 = 1 - (y + h - e) / TH;
    for (const c of cs) pos.push(...c);
    for (let k = 0; k < 4; k++) nrm.push(...n);
    uv.push(u0, v0, u1, v0, u0, v1, u1, v1);
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.rotateY(Math.PI); // Roblox front -Z -> our front +Z
  return g;
};

/** the classic R6 head: cylinder with rounded edges; uv = planar front projection — verbatim from studio rig.ts */
export const headGeometry = (h = 1.2, seg = 40, ring = 7, frontOnly = false) => {
  const R = h / 2, r = h * 0.2, pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const prof: number[][] = [[0, -R, 0, -1]];
  for (let i = 0; i <= ring; i++) { const a = -Math.PI / 2 + (i / ring) * (Math.PI / 2); prof.push([R - r + Math.cos(a) * r, -R + r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  for (let i = 0; i <= ring; i++) { const a = (i / ring) * (Math.PI / 2); prof.push([R - r + Math.cos(a) * r, R - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]); }
  prof.push([0, R, 0, 1]);
  for (let j = 0; j < prof.length; j++) for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * Math.PI * 2, [pr, py, nr, ny] = prof[j];
    pos.push(Math.sin(a) * pr, py, -Math.cos(a) * pr); nrm.push(Math.sin(a) * nr, ny, -Math.cos(a) * nr);
    uv.push(0.5 - (Math.sin(a) * pr) / h, 0.5 + py / h);
  }
  const Wd = seg + 1;
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) {
    const a = j * Wd + i;
    if (frontOnly) { const z = (pos[a * 3 + 2] + pos[(a + 1) * 3 + 2]) / 2; if (z > -R * 0.25) continue; }
    idx.push(a, a + Wd, a + 1, a + 1, a + Wd, a + Wd + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.rotateY(Math.PI);
  return g;
};

let GEO_CACHE: Record<string, THREE.BufferGeometry> | null = null;
const geos = () => (GEO_CACHE ??= {
  torso: templateBox(2, 2, 1, TORSO_R),
  limbR: templateBox(1, 2, 1, RLIMB_R),
  limbL: templateBox(1, 2, 1, LLIMB_R),
  head: headGeometry(1.2),
  face: headGeometry(1.2, 40, 7, true),
});

/** one composited clothing texture per part (studio partTexture approach) */
const partTexture = (
  color: string,
  shirtImg: TexImageSource | null,
  pantsImg: TexImageSource | null,
): THREE.Texture => {
  const cv = document.createElement('canvas');
  cv.width = TW; cv.height = TH;
  const g = cv.getContext('2d')!;
  g.fillStyle = color; g.fillRect(0, 0, TW, TH);
  if (pantsImg) g.drawImage(pantsImg as CanvasImageSource, 0, 0, TW, TH);
  if (shirtImg) g.drawImage(shirtImg as CanvasImageSource, 0, 0, TW, TH);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
};

// slight plastic sheen (reference look: glossy game avatars, soft specular)
const lam = (c: string) => new THREE.MeshPhongMaterial({color: c, shininess: 22, specular: new THREE.Color('#2a2a2a')});
const lamTex = (t: THREE.Texture) => new THREE.MeshPhongMaterial({map: t, shininess: 22, specular: new THREE.Color('#2a2a2a')});

export type R6Spec = {
  skin: string;        // head color (classic BrickColor hex)
  torsoColor: string;  // used when no shirt texture
  legColor: string;    // used when no pants texture
  armColor?: string;   // arms when shirtless (defaults to skin; Extra Kid = dark)
  shirt?: boolean;     // wear the fetched classic shirt texture (jacket)
  pants?: boolean;     // wear the fetched classic pants texture (oakley)
  shirtKey?: R6ShirtKey;  // wear a specific shirt template (implies shirt)
  pantsKey?: R6PantsKey;  // wear specific pants template (implies pants)
  hair?: R6Hair;
  hairRotY?: number; // tuning: rotation of the hair mesh around Y (rad)
  hairLift?: number; // tuning: extra Y offset for the hair mesh (studs)
  hairScale?: number; // tuning: uniform scale multiplier for the hair mesh
  acc?: R6AccKey;    // studio-library GLB accessory (hair/hat) seated on the head
  accRotY?: number; accLift?: number; accScale?: number; accZ?: number; // acc tuning (studs)
  glasses?: boolean; // = faceAcc 'nerdGlasses' (back-compat)
  faceAcc?: R6FaceAccKey; // GLB on FaceFrontAttachment (glasses/shades)
  glassesLift?: number; glassesZ?: number; glassesScale?: number;
  face?: R6FaceName;
  scale?: number;
};

// default seating for studio-library accessories (Handle space, studs;
// tuned from proof renders — see cast sheet QA notes in ASSETS.md)
const ACC_DEFAULTS: Record<R6AccKey, {lift: number; scale: number; z: number}> = {
  // SUPPORTING-CAST RE-SEAT (2026-11-26): faithful attachCF seats, derived like
  // Jimmy's — origin_ours = (attachCF.x, 0.6 - attachCF.y, attachCF.z) for the
  // identity-rotation CFs (Hat/Hair attach point = head-local (0, 0.6, 0)).
  // redCap 48474313 attachCF (0, 0.05, 0.0997) -> lift 0.55, z 0.10 (was 0.45/0:
  // sat 0.10 too low and 0.10 too far back).
  redCap: {lift: 0.55, scale: 1, z: 0.1},
  // fisherman 125886373 attachCF (0, -0.05, 0.0997) -> lift 0.65, z 0.10
  // (was 0.42/0: brim sat 0.23 too low, over the eyes).
  fisherman: {lift: 0.65, scale: 1, z: 0.1},
  // Politician Hair 12270145 extras.r6 attachCF pos (0.01, 0.20, ~0): faithful
  // lift = 0.6 - 0.20 = 0.40 (Jimmy recipe). Fringe tip (front-center minY
  // -0.089) lands at +0.311 vs Chill eye band +0.197..+0.272 — clears, no tune.
  politician: {lift: 0.4, scale: 1, z: 0},
  // chestnut 62724852 + lavender 451220849 share one mesh; attachCF (0, 0.20, 0)
  // -> faithful lift 0.40 (was 0.32).
  chestnut: {lift: 0.4, scale: 1, z: 0},
  lavender: {lift: 0.4, scale: 1, z: 0},
  // silverBun = local silver recolor of the lavender GLB (Grandma Rose) — same seat.
  silverBun: {lift: 0.4, scale: 1, z: 0},
  // Beautiful Brown Hair 17877340 extras.r6 attachCF pos (0, 0.10, ~0):
  // faithful lift = 0.6 - 0.10 = 0.50 (was 0.30 — sat 0.2 too low). Fringe tip
  // (front-center minY -0.103) lands at +0.397 vs Annoyed eye band
  // +0.122..+0.244 — clears. GLB is authored +0.165 off-center in X (recenterX).
  beautifulBrown: {lift: 0.5, scale: 1, z: 0},
  // blackAnime 164482468 attachCF (0.05, 1.10, -0.0503) -> lift -0.50, z -0.05
  // (long hair: origin sits BELOW head center, fall hangs to mid-torso; was
  // 0.30/0, which floated the whole fall 0.8 too high).
  blackAnime: {lift: -0.5, scale: 1, z: -0.05},
  // normalBoy 13477818 attachCF (0, 0.2499, -0.0633) -> lift 0.35, z -0.06.
  normalBoy: {lift: 0.35, scale: 1, z: -0.06},
  // golden 13476917 attachCF (0, 0.9995, -0.0102) -> lift -0.40, z -0.01
  // (LongHairHeadBand: another long fall; was 0.30, floating).
  golden: {lift: -0.4, scale: 1, z: -0.01},
  // manBun 343584973 attachCF (0, 0.19, -0.1913) -> lift 0.41, z -0.19.
  manBun: {lift: 0.41, scale: 1, z: -0.19},
  // bikerCap 14462497 attachCF (0, 0.0999, -0.0053) -> lift 0.50, z -0.01
  // (its CF also carries a ~3 deg X tilt the engine does not apply).
  bikerCap: {lift: 0.5, scale: 1, z: -0.01},
  // Seating derived from the studio GLB extras: Pal Hair 63690008 extras.r6
  // attach=HairAttachment, attachCF pos (0, 0.35, 0.2497), identity rot. Studio rig:
  // seat = HeadAttach(0, 0.6, 0) * attachCF^-1 -> Handle origin at head-local
  // (0, +0.25, -0.25) Roblox axes = (0, +0.25, +0.25) ours, scale 1. That faithful
  // seat puts the fringe tip at head-local +0.139 (measured on the GLB front
  // surface), but our planar face projection puts the Chill eye band at
  // +0.19..+0.28 — the tip would swallow both eyes. Measured tune: +0.13 lift
  // (0.25 -> 0.38) raises the tip to +0.27, just above the eyes; z stays faithful.
  palHair: {lift: 0.38, scale: 1, z: 0.25},
};

export type R6Avatar = {
  group: THREE.Group;
  rig: THREE.Group;
  head: THREE.Group;   // neck pivot (0, 4 studs)
  armL: THREE.Group;   // shoulder pivot (-1, 3.5) — character's right arm (Motor6D "Right Shoulder")
  armR: THREE.Group;   // shoulder pivot (+1, 3.5) — "Left Shoulder"
  legL: THREE.Group;   // hip pivot (-0.5, 2)
  legR: THREE.Group;   // hip pivot (+0.5, 2)
  setFace: (f: R6FaceName) => void;
};

const K = 0.66; // world units per stud → height 5.125 * 0.66 ≈ 3.38

export const createR6Avatar = (assets: R6Assets, spec: R6Spec): R6Avatar => {
  const group = new THREE.Group();
  const rig = new THREE.Group();
  group.add(rig);
  const s = (v: number) => v * K;

  const shirtTex = spec.shirtKey ? assets.shirts[spec.shirtKey] : assets.shirt;
  const pantsTex = spec.pantsKey ? assets.pantsAll[spec.pantsKey] : assets.pants;
  const wearShirt = !!spec.shirtKey || !!spec.shirt;
  const wearPants = !!spec.pantsKey || !!spec.pants;
  const shirtImg = wearShirt ? (shirtTex.image as TexImageSource) : null;
  const pantsImg = wearPants ? (pantsTex.image as TexImageSource) : null;
  const armColor = spec.armColor ?? spec.skin;
  const G = geos();

  // Torso 2x2x1 studs, center y=3 — composited texture (colour + pants + shirt)
  const torso = new THREE.Mesh(G.torso, lamTex(partTexture(spec.torsoColor, shirtImg, pantsImg)));
  torso.scale.setScalar(K);
  torso.position.set(0, s(3), 0);
  rig.add(torso);

  // Head: neck pivot at y=4 studs. CLASSIC PILL HEAD (studio headGeometry,
  // 1.2 studs, rounded edges), center y=4.5. The FACE is a separate
  // front-only shell of the same geometry carrying the decal — it hugs
  // the pill exactly, dead-center, no plane, no box clipping.
  const head = new THREE.Group();
  head.position.set(0, s(4), 0);
  const headMesh = new THREE.Mesh(G.head, lam(spec.skin));
  headMesh.scale.setScalar(K);
  headMesh.position.set(0, s(0.5), 0);
  head.add(headMesh);
  const faceMat = new THREE.MeshLambertMaterial({
    map: assets.faces[spec.face ?? 'smile'], transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const face = new THREE.Mesh(G.face, faceMat);
  face.renderOrder = 2;
  headMesh.add(face);
  // Hair accessory (real glTF mesh, origin = head center, stud units)
  if (spec.hair) {
    const src = spec.hair === 'pal' ? assets.palHair : assets.auburnHair;
    const hairObj = src.clone(true);
    // rbxfetch glTF space has the character front at -Z; our rig faces +Z,
    // so accessories are rotated 180° by default. Lift/scale tuned per mesh
    // from proof renders (Pal Hair sits low, Auburn bob shell is tight).
    const dflt = spec.hair === 'pal' ? {lift: 0.38, scale: 1} : {lift: 0.35, scale: 1.1};
    hairObj.scale.setScalar(K * (spec.hairScale ?? dflt.scale));
    hairObj.position.set(0, s(0.5) + s(spec.hairLift ?? dflt.lift), 0);
    hairObj.rotation.y = spec.hairRotY ?? Math.PI;
    head.add(hairObj);
  }
  // Recenter an accessory on X by its real bounding box — some catalog
  // GLBs are authored off-center (Beautiful Brown Hair: +0.165 studs),
  // which read as "hair sat sideways" on the old box head.
  const recenterX = (obj: THREE.Object3D) => {
    obj.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(obj);
    const cx = (bb.min.x + bb.max.x) / 2;
    if (Math.abs(cx) > 0.03) obj.position.x -= cx;
  };
  // Studio-library GLB accessory (hair/hat), same seating convention as hair
  if (spec.acc) {
    const d = ACC_DEFAULTS[spec.acc];
    const accObj = assets.acc[spec.acc].clone(true);
    accObj.scale.setScalar(K * (spec.accScale ?? d.scale));
    accObj.position.set(0, s(0.5) + s(spec.accLift ?? d.lift), s(spec.accZ ?? d.z));
    accObj.rotation.y = spec.accRotY ?? Math.PI;
    recenterX(accObj);
    head.add(accObj);
  }
  // Face accessory on the face front (FaceFrontAttachment ≈ z +0.6 studs, eye line)
  const faceAccKey = spec.faceAcc ?? (spec.glasses ? 'nerdGlasses' : undefined);
  if (faceAccKey) {
    const gObj = assets.faceAcc[faceAccKey].clone(true);
    gObj.scale.setScalar(K * (spec.glassesScale ?? 1));
    gObj.position.set(0, s(0.5) + s(spec.glassesLift ?? 0.08), s(spec.glassesZ ?? 0.58));
    gObj.rotation.y = Math.PI;
    recenterX(gObj);
    head.add(gObj);
  }
  rig.add(head);

  // Arms 1x2x1 studs; shoulder pivot (±1, 3.5); mesh center offset (±0.5, -0.5).
  // -x arm = anatomical right -> RLIMB template block (studio convention).
  const mkArm = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(s(side * 1), s(3.5), 0);
    const mesh = new THREE.Mesh(
      side < 0 ? G.limbR : G.limbL,
      lamTex(partTexture(armColor, shirtImg, null)),
    );
    mesh.scale.setScalar(K);
    mesh.position.set(s(side * 0.5), s(-0.5), 0);
    pivot.add(mesh);
    rig.add(pivot);
    return pivot;
  };
  // Legs 1x2x1 studs; hip pivot (±0.5, 2); mesh center offset (0, -1)
  const mkLeg = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(s(side * 0.5), s(2), 0);
    const mesh = new THREE.Mesh(
      side < 0 ? G.limbR : G.limbL,
      lamTex(partTexture(spec.legColor, null, pantsImg)),
    );
    mesh.scale.setScalar(K);
    mesh.position.set(0, s(-1), 0);
    pivot.add(mesh);
    rig.add(pivot);
    return pivot;
  };

  const armL = mkArm(-1);
  const armR = mkArm(1);
  const legL = mkLeg(-1);
  const legR = mkLeg(1);

  if (spec.scale) group.scale.setScalar(spec.scale);

  const av: R6Avatar = {
    group, rig, head, armL, armR, legL, legR,
    setFace: (f: R6FaceName) => {
      faceMat.map = assets.faces[f];
      faceMat.needsUpdate = true;
    },
  };
  return av;
};
