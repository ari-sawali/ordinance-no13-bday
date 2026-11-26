import React from 'react';
import * as THREE from 'three';
import {
  AbsoluteFill, Audio, Easing, Img, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, delayRender, continueRender,
} from 'remotion';
import cues from './cues.json';
import {createR6Avatar, loadR6Assets, R6Avatar} from './r6/R6Avatar';
import {instantiateCast, CAST} from './r6/cast';

// ============================================================
// Birthday Voice v2 — LOOK diremake ke referensi 2CNBQtK2tes:
// produksi ANIMASI (bukan gameplay): set PADAT ala game Brookhaven/
// Berry Avenue, warna jenuh hangat, karakter BESAR di frame, wajah
// BOLD classic yang berganti TIAP BEAT, caption kata-per-kata,
// lingkaran cyan menyala di bawah karakter "spesial", insert
// close-up kalender. Blocking anti-tembus & anti-blip dari revisi 2
// tetap dipertahankan.
// ============================================================
export const FPS = 30;
const W = 1080, H = 1920;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, x = 0, y = 1, e = Easing.inOut(Easing.cubic)) =>
  interpolate(f, [a, b], [x, y], {...clamp, easing: e});
const spr = (frame: number, delay = 0, damping = 11, stiffness = 170) =>
  spring({frame: Math.max(0, frame - delay), fps: FPS, config: {damping, stiffness, mass: 0.7}});
const S = (i: number) => cues.segs[i];
const EV = cues.ev;
const HX = 100;   // rumah (x)
const XX = -100;  // eksterior rumah (x)

const matCache = new Map<string, THREE.MeshPhongMaterial>();
const lam = (c: string) => {
  let m = matCache.get(c);
  if (!m) { m = new THREE.MeshPhongMaterial({color: c, shininess: 10, specular: new THREE.Color('#1e1e1e')}); matCache.set(c, m); }
  return m;
};
const lamT = (t: THREE.Texture) => new THREE.MeshPhongMaterial({map: t, shininess: 8, specular: new THREE.Color('#181818')});
const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => {
  const ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c));
  ms.position.set(x, y, z); return ms;
};
const cyl = (rt: number, rb: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 24) => {
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(c));
  ms.position.set(x, y, z); return ms;
};
const sph = (r: number, c: string, x = 0, y = 0, z = 0, sy = 1) => {
  const ms = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), lam(c));
  ms.position.set(x, y, z); ms.scale.y = sy; return ms;
};
/** tabung antara dua titik (rangka sepeda, pegangan, dll.) */
const tube = (a: [number, number, number], b: [number, number, number], r: number, c: string) => {
  const va = new THREE.Vector3(...a), vb = new THREE.Vector3(...b);
  const dir = vb.clone().sub(va), len = dir.length();
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), lam(c));
  ms.position.copy(va).addScaledVector(dir, 0.5);
  ms.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  return ms;
};
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
};
/** kotak bertekstur canvas di sisi depan (+z) saja */
const texBox = (w: number, h: number, d: number, tex: THREE.Texture, side = '#d8d2c2') => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d),
    [lam(side), lam(side), lam(side), lam(side), lamT(tex), lam(side)]);
  return m;
};

// ---------- jam dinding (jarum digerakkan cerita) ----------
const buildClock = (r = 1.05) => {
  const g = new THREE.Group();
  const faceTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#f6efdd'; c.beginPath(); c.arc(256, 256, 250, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#3a2e20';
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, big = i % 5 === 0;
      const r0 = big ? 196 : 222, r1 = 240;
      c.beginPath();
      c.moveTo(256 + Math.sin(a) * r0, 256 - Math.cos(a) * r0);
      c.lineTo(256 + Math.sin(a) * r1, 256 - Math.cos(a) * r1);
      c.lineWidth = big ? 13 : 5; c.stroke();
    }
    c.fillStyle = '#3a2e20'; c.font = '900 92px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('12', 256, 84); c.fillText('6', 256, 428);
    c.fillText('3', 428, 256); c.fillText('9', 84, 256);
  });
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 40), lamT(faceTex));
  face.position.z = 0.06; g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 10, 40), lam('#7a4a21'));
  rim.position.z = 0.06; g.add(rim);
  const mkHand = (len: number, wdt: number, col: string) => {
    const geo = new THREE.BoxGeometry(wdt, len, 0.04); geo.translate(0, len / 2 - 0.08, 0);
    const m = new THREE.Mesh(geo, lam(col)); m.position.z = 0.13; g.add(m); return m;
  };
  const hourH = mkHand(r * 0.58, 0.11, '#2c2015');
  const minH = mkHand(r * 0.86, 0.08, '#2c2015');
  const dot = sph(0.075, '#b03a2e', 0, 0, 0.15); g.add(dot);
  const setTime = (hf: number) => {
    hourH.rotation.z = -(((hf % 12) / 12) * Math.PI * 2);
    minH.rotation.z = -((hf % 1) * Math.PI * 2);
  };
  return {g, setTime};
};

// ---------- kue + lilin ----------
const buildCake = (big = false) => {
  const g = new THREE.Group();
  const sc = big ? 1.35 : 1;
  g.add(cyl(1.05 * sc, 1.15 * sc, 0.12, '#e8e4da', 0, 0.06, 0));
  g.add(cyl(0.88 * sc, 0.95 * sc, 0.62, '#f06292', 0, 0.43, 0));       // lapis bawah pink jenuh
  g.add(cyl(0.68 * sc, 0.74 * sc, 0.5, '#fff6ec', 0, 0.99, 0));
  g.add(cyl(0.7 * sc, 0.7 * sc, 0.09, '#e2603c', 0, 1.27, 0));
  const flames: THREE.Object3D[] = [];
  const candleCols = ['#e2603c', '#3fa7d6', '#ffc93c'];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5, cx = Math.cos(a) * 0.36 * sc, cz = Math.sin(a) * 0.36 * sc;
    g.add(cyl(0.045, 0.045, 0.52, candleCols[i], cx, 1.55, cz, 10));
    const fl = new THREE.Group(); fl.position.set(cx, 1.95, cz);
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10),
      new THREE.MeshBasicMaterial({color: '#ff9a3c'}));
    outer.scale.set(0.75, 1.5, 0.75); fl.add(outer);
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8),
      new THREE.MeshBasicMaterial({color: '#fff3b0'}));
    inner.scale.set(0.7, 1.4, 0.7); inner.position.y = -0.02; fl.add(inner);
    fl.visible = false; g.add(fl); flames.push(fl);
  }
  return {g, flames};
};

// ---------- gelembung ucapan (hanya 2 momen payoff) ----------
const buildBubble = (text: string, accent = '#2c2015') => {
  const tex = canvasTex(768, 384, (c) => {
    c.clearRect(0, 0, 768, 384);
    const rr = (x: number, y: number, w: number, h: number, r: number) => {
      c.beginPath();
      c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
      c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
    };
    rr(26, 20, 716, 268, 52);
    c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 10; c.strokeStyle = accent; c.stroke();
    c.beginPath();
    c.moveTo(300, 282); c.lineTo(356, 282); c.lineTo(308, 356); c.closePath();
    c.fillStyle = '#ffffff'; c.fill();
    c.lineWidth = 10; c.strokeStyle = accent;
    c.beginPath(); c.moveTo(300, 278); c.lineTo(310, 350); c.lineTo(354, 278); c.stroke();
    c.fillStyle = '#241a12'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const words = text.split(' ');
    const lines: string[] = []; let cur = '';
    for (const w of words) {
      if ((cur + ' ' + w).trim().length > 17 && cur) { lines.push(cur); cur = w; }
      else cur = (cur + ' ' + w).trim();
    }
    if (cur) lines.push(cur);
    c.font = '700 62px Poppins, Arial, sans-serif';
    lines.forEach((ln, i) => c.fillText(ln, 384, 152 + (i - (lines.length - 1) / 2) * 76));
  });
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({map: tex, transparent: true, depthWrite: false, depthTest: false}));
  sp.scale.set(3.9, 1.95, 1); sp.visible = false; sp.renderOrder = 10;
  return sp;
};

// ---------- tanaman pot ----------
const buildPlant = (s = 1) => {
  const g = new THREE.Group();
  g.add(cyl(0.42 * s, 0.34 * s, 0.6 * s, '#c05a2e', 0, 0.3 * s, 0, 14));
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.2 * s, 1.15 * s, 8), lam('#4e9a3a'));
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.2 * s, 1.1 * s, Math.sin(a) * 0.2 * s);
    leaf.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
    g.add(leaf);
  }
  return g;
};

// ---------- pohon (cemara + bulat) ----------
const buildTree = (kind: 'pine' | 'round', s = 1) => {
  const g = new THREE.Group();
  g.add(cyl(0.22 * s, 0.3 * s, 1.6 * s, '#6e4f2e', 0, 0.8 * s, 0, 10));
  if (kind === 'pine') {
    const cols = ['#2e7d3a', '#359147', '#41a355'];
    for (let i = 0; i < 3; i++) {
      const cone = new THREE.Mesh(new THREE.ConeGeometry((1.9 - i * 0.45) * s, 2.4 * s, 12), lam(cols[i]));
      cone.position.y = (2.2 + i * 1.25) * s; g.add(cone);
    }
  } else {
    g.add(sph(1.55 * s, '#4c9a44', 0, 3.4 * s, 0));
    g.add(sph(1.1 * s, '#57ab4c', 0.9 * s, 2.7 * s, 0.3 * s));
    g.add(sph(1.0 * s, '#43903c', -0.95 * s, 2.8 * s, -0.2 * s));
  }
  return g;
};

// ---------- jendela lengkung ala mansion ----------
const buildArchWindow = (w: number, h: number, pane = '#33475e') => {
  const g = new THREE.Group();
  g.add(box(w + 0.28, h + 0.28, 0.14, '#ffffff', 0, 0, -0.03));
  g.add(box(w, h, 0.16, pane, 0, -0.14, 0));
  const arch = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 24, 0, Math.PI), lam(pane));
  arch.position.set(0, h / 2 - 0.14, 0.0); g.add(arch);
  const archF = new THREE.Mesh(new THREE.CircleGeometry(w / 2 + 0.14, 24, 0, Math.PI), lam('#ffffff'));
  archF.position.set(0, h / 2 - 0.14, -0.05); g.add(archF);
  g.add(box(0.09, h, 0.2, '#ffffff', 0, -0.14, 0.02));
  g.add(box(w, 0.09, 0.2, '#ffffff', 0, -0.14, 0.02));
  g.add(box(w + 0.5, 0.16, 0.3, '#ffffff', 0, -h / 2 - 0.2, 0.04));
  return g;
};

type Refs = {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  amb: THREE.AmbientLight; hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight;
  pend: THREE.PointLight; candle: THREE.PointLight;
  viewMat: THREE.MeshBasicMaterial; moonMat: THREE.MeshBasicMaterial;
  clockH: ReturnType<typeof buildClock>; clockB: ReturnType<typeof buildClock>;
  jimmy: R6Avatar; emma: R6Avatar; grace: R6Avatar; frank: R6Avatar;
  tomB: R6Avatar; kidB: R6Avatar; jimmyB: R6Avatar;
  cake: ReturnType<typeof buildCake>; door: THREE.Group; hat: THREE.Object3D; sign: THREE.Object3D;
  banner: THREE.Object3D; calRing: THREE.Object3D;
  glow: THREE.Group; glowMats: THREE.MeshBasicMaterial[]; glowLight: THREE.PointLight;
  sparkles: THREE.Sprite[];
  bubEmma: THREE.Sprite;
};

const buildScene = (canvas: HTMLCanvasElement, assets: Awaited<ReturnType<typeof loadR6Assets>>): Refs => {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
  renderer.setSize(W, H); renderer.setPixelRatio(1);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#9fd3ee');
  scene.fog = new THREE.Fog('#bfe6f7', 30, 95);
  const camera = new THREE.PerspectiveCamera(58, W / H, 0.1, 300);

  const amb = new THREE.AmbientLight('#ffe9c9', 1.5); scene.add(amb);
  const hemi = new THREE.HemisphereLight('#bfe3ff', '#8a6a4a', 0.5); scene.add(hemi);
  const sun = new THREE.DirectionalLight('#fff1d6', 1.55);
  sun.position.set(HX + 10, 15, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -17; sun.shadow.camera.right = 17;
  sun.shadow.camera.top = 17; sun.shadow.camera.bottom = -17;
  sun.shadow.camera.near = 2; sun.shadow.camera.far = 55;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun); scene.add(sun.target);
  const pend = new THREE.PointLight('#ffd9a0', 95, 26, 1.6);
  pend.position.set(HX + 0.3, 4.7, 0.7); scene.add(pend);
  const candle = new THREE.PointLight('#ff9a3c', 0, 10, 1.7);
  candle.position.set(HX + 0.3, 3.6, 0.7); scene.add(candle);

  const woodTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#9c744e'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#a87f56' : '#92693f'; c.fillRect(0, i * 64, 512, 62);
      c.strokeStyle = 'rgba(60,40,20,0.5)'; c.lineWidth = 3;
      for (let k = 0; k < 5; k++) {
        c.beginPath(); const y = i * 64 + 12 + k * 11;
        c.moveTo(0, y); c.bezierCurveTo(150, y + 4, 340, y - 4, 512, y); c.stroke();
      }
    }
  });
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 3);

  // ================= TOKO ROTI (x=0) — diperpadat =================
  const bak = new THREE.Group(); scene.add(bak);
  const checkTex = canvasTex(512, 512, (c) => {
    const cols = ['#f6e7c8', '#d97742'];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      c.fillStyle = cols[(i + j) % 2]; c.fillRect(i * 128, j * 128, 128, 128);
      c.strokeStyle = 'rgba(120,70,30,0.35)'; c.lineWidth = 4; c.strokeRect(i * 128, j * 128, 128, 128);
    }
  });
  checkTex.wrapS = checkTex.wrapT = THREE.RepeatWrapping; checkTex.repeat.set(4, 3);
  const bakFloor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 12), lamT(checkTex));
  bakFloor.position.set(0, -0.06, 1); bak.add(bakFloor);
  bak.add(box(17, 8, 0.3, '#b3814d', 0, 4, -3.4));
  bak.add(box(0.3, 8, 12, '#96703f', -7.4, 4, 1));
  bak.add(box(0.3, 8, 12, '#96703f', 7.4, 4, 1));
  bak.add(box(7.6, 0.16, 1.1, '#5a4030', -1, 3.1, -3.0));
  bak.add(box(7.6, 0.16, 1.1, '#5a4030', -1, 4.6, -3.0));
  const shelfCols = ['#f06292', '#ffb03a', '#5ec8e6', '#8be04e', '#ff7a5c', '#fff3f8'];
  for (let i = 0; i < 6; i++) {
    const sx = -4 + (i % 3) * 2.6, sy = i < 3 ? 3.55 : 5.05;
    bak.add(cyl(0.52, 0.58, 0.42, shelfCols[i], sx, sy, -3.0, 18));
    bak.add(cyl(0.4, 0.44, 0.3, i % 2 ? '#fff6ec' : shelfCols[(i + 3) % 6], sx, sy + 0.36, -3.0, 18));
    bak.add(sph(0.11, '#d42427', sx, sy + 0.58, -3.0));
    // toples kaca berisi permen warna di sela kue
    bak.add(cyl(0.2, 0.2, 0.5, shelfCols[(i + 2) % 6], sx + 0.95, sy + 0.28, -3.0, 12));
    bak.add(cyl(0.23, 0.23, 0.07, '#8a6844', sx + 0.95, sy + 0.56, -3.0, 12));
  }
  const signTex = canvasTex(1024, 220, (c) => {
    c.fillStyle = '#4a3220'; c.fillRect(0, 0, 1024, 220);
    c.strokeStyle = '#e9c766'; c.lineWidth = 8; c.strokeRect(14, 14, 996, 192);
    c.fillStyle = '#ffd98a'; c.font = '900 108px Georgia, serif'; c.textAlign = 'center';
    c.fillText("TOM'S BAKERY", 512, 148);
  });
  const bakSign = texBox(6.4, 1.4, 0.16, signTex, '#151312');
  bakSign.position.set(-1, 6.2, -3.15); bak.add(bakSign);
  // konter + etalase kaca + kue pajangan di dalamnya
  bak.add(box(7.4, 1.5, 1.3, '#5f4630', -0.6, 0.75, -0.7));
  bak.add(box(7.8, 0.16, 1.6, '#8a6844', -0.6, 1.58, -0.7));
  const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.85, 0.95),
    new THREE.MeshPhongMaterial({color: '#dceef8', transparent: true, opacity: 0.14, shininess: 90, specular: new THREE.Color('#666666'), depthWrite: false}));
  caseGlass.position.set(-1.85, 2.1, -0.7); bak.add(caseGlass);
  bak.add(box(3.3, 0.07, 1.0, '#5a4030', -1.85, 1.7, -0.7));
  for (let i = 0; i < 3; i++) {
    bak.add(cyl(0.3, 0.34, 0.3, shelfCols[i * 2], -2.8 + i * 1.1, 1.9, -0.7, 14));
    bak.add(cyl(0.22, 0.25, 0.2, '#fff6ec', -2.8 + i * 1.1, 2.15, -0.7, 14));
  }
  const bigCake = buildCake(true); bigCake.g.position.set(1.9, 1.66, -0.7); bak.add(bigCake.g);
  const clockB = buildClock(0.85); clockB.g.position.set(4.6, 4.5, -3.2); bak.add(clockB.g);
  bak.add(box(3.0, 2.6, 0.14, '#bfe0f2', -5.6, 4.3, -3.2));
  bak.add(box(3.3, 0.24, 0.2, '#4a3826', -5.6, 5.7, -3.18));
  bak.add(box(3.3, 0.24, 0.2, '#4a3826', -5.6, 2.9, -3.18));
  const openTex = canvasTex(512, 240, (c) => {
    c.fillStyle = '#fdf6e3'; c.fillRect(0, 0, 512, 240);
    c.strokeStyle = '#b03a2e'; c.lineWidth = 10; c.strokeRect(10, 10, 492, 220);
    c.fillStyle = '#b03a2e'; c.font = '900 118px Georgia, serif'; c.textAlign = 'center';
    c.fillText('OPEN', 256, 158);
  });
  const openSign = texBox(1.35, 0.65, 0.05, openTex, '#e8e0cc');
  openSign.position.set(-5.6, 4.2, -3.02); openSign.rotation.z = -0.05; bak.add(openSign);
  // papan menu kapur + poster + lampu gantung + bangku + tanaman
  const menuTex = canvasTex(512, 340, (c) => {
    c.fillStyle = '#2e2a26'; c.fillRect(0, 0, 512, 340);
    c.strokeStyle = '#c9a227'; c.lineWidth = 6; c.strokeRect(10, 10, 492, 320);
    c.fillStyle = '#f4ecd8'; c.font = '900 54px Georgia, serif'; c.textAlign = 'center';
    c.fillText('~ MENU ~', 256, 74);
    c.font = '600 37px Georgia, serif'; c.textAlign = 'left';
    const items = ['Choco Cake .... $12', 'Berry Tart ..... $9', 'Cupcake ....... $4', 'Croissant ..... $5'];
    items.forEach((s, i) => c.fillText(s, 52, 140 + i * 52));
  });
  const menu = texBox(2.4, 1.6, 0.08, menuTex, '#3a332c');
  menu.position.set(5.2, 6.35, -3.22); bak.add(menu);
  const posterTex = canvasTex(512, 300, (c) => {
    c.fillStyle = '#f06292'; c.fillRect(0, 0, 512, 300);
    c.fillStyle = '#ffffff'; c.font = '900 74px Georgia, serif'; c.textAlign = 'center';
    c.fillText('FRESH', 256, 118); c.fillText('EVERY DAY!', 256, 208);
  });
  const poster = texBox(2.3, 1.35, 0.07, posterTex, '#d84f7e');
  poster.position.set(-5.6, 6.95, -3.22); bak.add(poster);
  for (const px of [-2.6, -0.6, 1.4]) {
    bak.add(cyl(0.03, 0.03, 2.0, '#2c2015', px, 7.0, -0.7, 8));
    const sh = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 18, 1, true), lam('#c96f2e'));
    sh.position.set(px, 5.95, -0.7); bak.add(sh);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10),
      new THREE.MeshBasicMaterial({color: '#ffe2ae'}));
    bulb.position.set(px, 5.78, -0.7); bak.add(bulb);
  }
  for (const sx of [-2.4, -0.4, 1.6]) {
    bak.add(cyl(0.44, 0.44, 0.13, '#b03a2e', sx, 1.02, 1.95, 18));
    bak.add(cyl(0.07, 0.07, 0.95, '#4a3826', sx, 0.5, 1.95, 10));
    bak.add(cyl(0.3, 0.34, 0.06, '#4a3826', sx, 0.03, 1.95, 14));
  }
  const bakPlant1 = buildPlant(0.9); bakPlant1.position.set(-6.7, 0, -2.6); bak.add(bakPlant1);
  const bakPlant2 = buildPlant(0.9); bakPlant2.position.set(6.7, 0, -2.6); bak.add(bakPlant2);

  // ================= RUMAH (x=HX) — diperpadat =================
  const home = new THREE.Group(); home.position.set(HX, 0, 0); scene.add(home);
  const homeFloor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 12), lamT(woodTex));
  homeFloor.position.set(0, -0.06, 1); home.add(homeFloor);
  home.add(box(17, 8, 0.3, '#bf9260', 0, 4, -3.4));
  home.add(box(0.3, 8, 12, '#b28a54', -7.6, 4, 1));
  home.add(box(0.3, 8, 12, '#b28a54', 7.6, 4, 1));
  const rugTex = canvasTex(512, 352, (c) => {
    c.fillStyle = '#8e4a34'; c.fillRect(0, 0, 512, 352);
    c.strokeStyle = '#f4d58a'; c.lineWidth = 10; c.strokeRect(18, 18, 476, 316);
    c.strokeStyle = '#f4d58a'; c.lineWidth = 5; c.strokeRect(48, 48, 416, 256);
    c.fillStyle = '#a55a3c';
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) {
      c.save(); c.translate(48 + i * 84, 44 + j * 66); c.rotate(Math.PI / 4);
      c.fillRect(-17, -17, 34, 34); c.restore();
    }
  });
  const rug = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.05, 3.4), lamT(rugTex));
  rug.position.set(0.3, 0.03, 1.5); home.add(rug);
  // jendela: pemandangan lingkungan (canvas) di-tint oleh kunci langit + bulan
  const viewTex = canvasTex(512, 420, (c) => {
    const gr = c.createLinearGradient(0, 0, 0, 420);
    gr.addColorStop(0, '#8fd0f5'); gr.addColorStop(0.62, '#cdeffb'); gr.addColorStop(0.63, '#79b657'); gr.addColorStop(1, '#5da24a');
    c.fillStyle = gr; c.fillRect(0, 0, 512, 420);
    c.fillStyle = '#fff3b0'; c.beginPath(); c.arc(408, 74, 34, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#ffffff'; c.globalAlpha = 0.85;
    for (const [cx, cy, s] of [[110, 70, 1], [250, 46, 0.7], [60, 130, 0.6]] as const) {
      c.beginPath(); c.arc(cx, cy, 26 * s, 0, Math.PI * 2); c.arc(cx + 30 * s, cy + 6 * s, 20 * s, 0, Math.PI * 2);
      c.arc(cx - 32 * s, cy + 8 * s, 18 * s, 0, Math.PI * 2); c.fill();
    }
    c.globalAlpha = 1;
    const house2 = (x: number, y: number, s: number, wall: string, roof: string) => {
      c.fillStyle = wall; c.fillRect(x, y, 92 * s, 66 * s);
      c.fillStyle = roof; c.beginPath(); c.moveTo(x - 10 * s, y); c.lineTo(x + 46 * s, y - 40 * s); c.lineTo(x + 102 * s, y); c.closePath(); c.fill();
      c.fillStyle = '#33475e'; c.fillRect(x + 14 * s, y + 18 * s, 20 * s, 24 * s); c.fillRect(x + 58 * s, y + 18 * s, 20 * s, 24 * s);
    };
    house2(36, 218, 1, '#f2e4c8', '#a34a38'); house2(330, 208, 1.15, '#dfe9f5', '#5a6e8c'); house2(196, 232, 0.8, '#f7d9d9', '#8c4a5a');
    c.fillStyle = '#3f7d38';
    for (const [tx, ty, tr] of [[160, 250, 30], [300, 258, 24], [462, 246, 28], [16, 262, 22]] as const) {
      c.beginPath(); c.arc(tx, ty, tr, 0, Math.PI * 2); c.fill();
    }
  });
  const viewMat = new THREE.MeshBasicMaterial({map: viewTex});
  const view = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 0.1), viewMat);
  view.position.set(3.7, 4.3, -3.3); home.add(view);
  const moonMat = new THREE.MeshBasicMaterial({color: '#eef2ff', transparent: true, opacity: 0});
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.4, 24), moonMat);
  moon.position.set(4.42, 5.08, -3.22); home.add(moon);
  home.add(box(3.7, 0.22, 0.2, '#5a4630', 3.7, 5.82, -3.18));
  home.add(box(3.7, 0.22, 0.2, '#5a4630', 3.7, 2.78, -3.18));
  home.add(box(0.22, 3.2, 0.2, '#5a4630', 1.78, 4.3, -3.18));
  home.add(box(0.22, 3.2, 0.2, '#5a4630', 5.62, 4.3, -3.18));
  home.add(box(0.13, 2.9, 0.14, '#5a4630', 3.7, 4.3, -3.18));
  // gorden merah di sisi jendela
  const curtTex = canvasTex(128, 256, (c) => {
    for (let i = 0; i < 8; i++) { c.fillStyle = i % 2 ? '#a33327' : '#bf4433'; c.fillRect(i * 16, 0, 16, 256); }
  });
  curtTex.wrapS = THREE.RepeatWrapping; curtTex.repeat.set(2, 1);
  for (const cx of [1.62, 5.78]) {
    const curt = new THREE.Mesh(new THREE.BoxGeometry(0.55, 3.3, 0.22), lamT(curtTex));
    curt.position.set(cx, 4.25, -3.08); home.add(curt);
  }
  home.add(box(4.3, 0.14, 0.24, '#5a4630', 3.7, 6.05, -3.1));
  // sideboard bawah jendela + vas & tumpukan buku
  home.add(box(3.4, 1.05, 0.55, '#7a5a38', 3.7, 0.53, -2.95));
  home.add(box(1.5, 0.8, 0.06, '#654a2c', 2.85, 0.55, -2.66));
  home.add(box(1.5, 0.8, 0.06, '#654a2c', 4.55, 0.55, -2.66));
  home.add(cyl(0.16, 0.24, 0.62, '#3fa7d6', 2.5, 1.37, -2.95, 12));
  home.add(sph(0.17, '#f06292', 2.5, 1.82, -2.95)); home.add(sph(0.15, '#ffc93c', 2.32, 1.74, -2.85)); home.add(sph(0.15, '#ffffff', 2.68, 1.74, -3.05));
  home.add(box(0.62, 0.11, 0.45, '#b03a2e', 4.9, 1.12, -2.95));
  home.add(box(0.55, 0.1, 0.4, '#2e6da4', 4.9, 1.23, -2.95));
  home.add(box(0.48, 0.1, 0.36, '#3f8a4f', 4.9, 1.34, -2.95));
  // jam dinding + kalender + lingkaran penanda insert
  const clockH = buildClock(1.05); clockH.g.position.set(-2.2, 4.5, -3.18); home.add(clockH.g);
  const calTex = canvasTex(360, 440, (c) => {
    c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 360, 440);
    c.fillStyle = '#b03a2e'; c.fillRect(0, 0, 360, 74);
    c.fillStyle = '#fff'; c.font = '900 44px Arial'; c.textAlign = 'center';
    c.fillText('JUNE', 180, 52);
    c.fillStyle = '#4a4038';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 7; col++) {
      const day = r * 7 + col + 1;
      if (day > 30) break;
      c.font = '700 30px Arial'; c.fillText(String(day), 32 + col * 50, 130 + r * 62);
    }
    c.strokeStyle = '#b03a2e'; c.lineWidth = 7;
    c.beginPath(); c.arc(282, 180, 27, 0, Math.PI * 2); c.stroke();
  });
  const cal = texBox(1.7, 2.1, 0.08, calTex, '#d8d2c2');
  cal.position.set(-5.3, 3.8, -3.2); home.add(cal);
  const calRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.05, 10, 32),
    new THREE.MeshBasicMaterial({color: '#e33b2e'}));
  calRing.position.set(-4.82, 3.99, -3.1); calRing.visible = false; home.add(calRing);
  // lukisan kecil di dinding belakang
  const picTex1 = canvasTex(256, 320, (c) => {
    c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, 256, 320);
    c.fillStyle = '#e2703a'; c.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
      const a2 = a + Math.PI / 5;
      c.lineTo(128 + Math.cos(a) * 78, 160 + Math.sin(a) * 78);
      c.lineTo(128 + Math.cos(a2) * 34, 160 + Math.sin(a2) * 34);
    }
    c.closePath(); c.fill();
  });
  const pic1 = texBox(1.05, 1.3, 0.06, picTex1, '#4a3826');
  pic1.position.set(0.55, 4.65, -3.24); home.add(pic1);
  const picTex2 = canvasTex(256, 320, (c) => {
    c.fillStyle = '#d8ecff'; c.fillRect(0, 0, 256, 320);
    c.fillStyle = '#e2543e';
    c.beginPath(); c.moveTo(128, 250);
    c.bezierCurveTo(20, 160, 40, 60, 128, 110);
    c.bezierCurveTo(216, 60, 236, 160, 128, 250); c.fill();
  });
  const pic2 = texBox(1.05, 1.3, 0.06, picTex2, '#4a3826');
  pic2.position.set(-3.85, 4.5, -3.24); home.add(pic2);
  // pintu + banner + bunting + balon (dari revisi 2)
  home.add(box(2.3, 4.9, 0.24, '#4a3826', -6.6, 2.45, -3.25));
  const door = new THREE.Group(); door.position.set(-7.55, 0, -3.1); home.add(door);
  const doorPanel = box(1.85, 4.5, 0.14, '#7a5a34', 0.93, 2.25, 0); door.add(doorPanel);
  const knob = sph(0.09, '#c9a227', 1.62, 2.2, 0.14); door.add(knob);
  const buntCols = ['#e2603c', '#ffc93c', '#3fa7d6', '#6e8f63', '#e88bb0'];
  for (let i = 0; i < 11; i++) {
    const bx = -6.4 + i * 1.28, by = 6.35 - Math.sin((i / 10) * Math.PI) * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0); shape.lineTo(0.5, 0); shape.lineTo(0, -0.85); shape.closePath();
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape),
      new THREE.MeshPhongMaterial({color: buntCols[i % 5], side: THREE.DoubleSide}));
    flag.position.set(bx, by, -3.05); home.add(flag);
  }
  const banTex = canvasTex(1400, 260, (c) => {
    c.fillStyle = '#f7ead2'; c.fillRect(0, 0, 1400, 260);
    c.strokeStyle = '#b03a2e'; c.lineWidth = 10; c.strokeRect(12, 12, 1376, 236);
    c.fillStyle = '#b03a2e'; c.font = '900 128px Poppins, Arial'; c.textAlign = 'center';
    c.fillText('HAPPY BIRTHDAY', 700, 168);
  });
  const banner = texBox(6.8, 1.25, 0.06, banTex, '#e8dcc2');
  banner.position.set(0.4, 5.35, -3.12); banner.rotation.z = -0.055; banner.visible = false;
  home.add(banner);
  const balCols = ['#e88bb0', '#ffc93c', '#f4f1e9'];
  const balloons = new THREE.Group(); balloons.position.set(6.5, 0, -2.3); home.add(balloons);
  balCols.forEach((col, i) => {
    const b = sph(0.44, col, (i - 1) * 0.55, 3.1 + (i % 2) * 0.35, (i % 2) * 0.3, 1.15);
    balloons.add(b);
    balloons.add(cyl(0.016, 0.016, 2.2, '#cccccc', (i - 1) * 0.55, 1.6, (i % 2) * 0.3, 6));
  });
  // sofa + meja kopi + lampu lantai (sudut kiri, di luar jalur jalan)
  const sofa = new THREE.Group(); sofa.position.set(-7.05, 0, 1.6); sofa.rotation.y = Math.PI / 2; home.add(sofa);
  sofa.add(box(3.3, 0.85, 1.15, '#3e7fa6', 0, 0.55, 0));
  sofa.add(box(3.3, 1.6, 0.35, '#356d8f', 0, 1.15, -0.45));
  sofa.add(box(0.4, 0.7, 1.15, '#356d8f', -1.5, 0.95, 0));
  sofa.add(box(0.4, 0.7, 1.15, '#356d8f', 1.5, 0.95, 0));
  sofa.add(box(1.35, 0.28, 0.95, '#e2603c', -0.8, 1.05, 0.06));
  sofa.add(box(1.35, 0.28, 0.95, '#ffc93c', 0.8, 1.05, 0.06));
  home.add(box(1.9, 0.14, 0.95, '#6e4f2e', -6.15, 0.62, 1.6));
  home.add(box(1.7, 0.5, 0.75, '#54391f', -6.15, 0.28, 1.6));
  home.add(cyl(0.3, 0.36, 0.1, '#ffffff', -6.3, 0.74, 1.45, 16));
  home.add(cyl(0.09, 0.09, 0.26, '#e2603c', -6.3, 0.9, 1.45, 10));
  const flLamp = new THREE.Group(); flLamp.position.set(-7.0, 0, 3.95); home.add(flLamp);
  flLamp.add(cyl(0.3, 0.36, 0.08, '#4a3826', 0, 0.04, 0, 14));
  flLamp.add(cyl(0.045, 0.045, 3.1, '#4a3826', 0, 1.6, 0, 8));
  const flShade = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.7, 18, 1, true), lam('#f0a24a'));
  flShade.position.y = 3.3; flLamp.add(flShade);
  const flBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10),
    new THREE.MeshBasicMaterial({color: '#ffe2ae'}));
  flBulb.position.y = 3.15; flLamp.add(flBulb);
  // rak buku di dinding kanan (buku warna-warni ala referensi)
  const shelf = new THREE.Group(); shelf.position.set(7.32, 0, 0.2); shelf.rotation.y = -Math.PI / 2; home.add(shelf);
  shelf.add(box(3.2, 3.6, 0.32, '#6e4f2e', 0, 1.8, -0.1));
  const bookCols = ['#e2543e', '#f2a03d', '#ffd23e', '#4c9a44', '#3fa7d6', '#7a5fd0', '#f06292', '#2e8c7a'];
  for (let sh = 0; sh < 3; sh++) {
    shelf.add(box(2.9, 0.09, 0.4, '#54391f', 0, 0.75 + sh * 1.05, 0.12));
    let bx = -1.32;
    for (let bi = 0; bi < 8; bi++) {
      const bw = 0.24 + ((bi * 37 + sh * 13) % 10) / 55, bh = 0.62 + ((bi * 53 + sh * 29) % 10) / 38;
      shelf.add(box(bw, bh, 0.3, bookCols[(bi + sh * 3) % 8], bx + bw / 2, 0.8 + sh * 1.05 + bh / 2, 0.12));
      bx += bw + 0.045;
    }
  }
  shelf.add(sph(0.2, '#e9c766', 1.15, 3.85, 0.1));
  // meja makan + kursi + hidangan meja
  home.add(box(4.6, 0.16, 2.3, '#7a5a34', 0.3, 1.5, 0.7));
  for (const [lx, lz] of [[-1.9, -0.3], [2.5, -0.3], [-1.9, 1.7], [2.5, 1.7]])
    home.add(box(0.16, 1.5, 0.16, '#54391f', lx, 0.75, lz));
  const mkChair = (x: number, z: number, ry: number) => {
    const ch = new THREE.Group(); ch.position.set(x, 0, z); ch.rotation.y = ry;
    ch.add(box(1.15, 0.12, 1.15, '#7a5a34', 0, 1.0, 0));
    ch.add(box(1.15, 1.5, 0.12, '#7a5a34', 0, 1.8, -0.52));
    for (const [lx, lz] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]])
      ch.add(box(0.11, 1.0, 0.11, '#54391f', lx, 0.5, lz));
    home.add(ch); return ch;
  };
  mkChair(1.35, 2.5, Math.PI); mkChair(0.9, -1.25, 0); mkChair(-2.85, 0.7, Math.PI / 2);
  for (const [px, pz] of [[1.35, 1.5], [0.9, -0.15], [-1.45, 0.7]]) {
    home.add(cyl(0.42, 0.36, 0.06, '#ffffff', px, 1.62, pz, 20));
    home.add(cyl(0.13, 0.1, 0.3, '#3fa7d6', px + 0.55, 1.73, pz + 0.3, 12));
  }
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lam('#b03a2e'));
  bowl.position.set(-1.65, 2.04, 0.5); home.add(bowl);
  home.add(sph(0.19, '#f28c28', -1.82, 2.06, 0.39)); home.add(sph(0.19, '#d43a2a', -1.47, 2.06, 0.59)); home.add(sph(0.19, '#ffd23e', -1.65, 2.2, 0.49));
  // tumpukan kado + balok mainan (sudut kanan depan, di luar jalur)
  home.add(box(0.95, 0.7, 0.95, '#3fa7d6', 3.7, 0.35, 3.2));
  home.add(box(0.99, 0.16, 0.2, '#ffd94d', 3.7, 0.35, 3.2)); home.add(box(0.2, 0.16, 0.99, '#ffd94d', 3.7, 0.35, 3.2));
  home.add(box(0.7, 0.55, 0.7, '#f06292', 3.65, 0.98, 3.15));
  home.add(box(0.74, 0.13, 0.16, '#ffffff', 3.65, 0.98, 3.15));
  home.add(box(0.45, 0.45, 0.45, '#e2543e', 2.35, 0.23, 3.85));
  home.add(box(0.45, 0.45, 0.45, '#ffd23e', 2.85, 0.23, 3.9));
  home.add(box(0.45, 0.45, 0.45, '#4c9a44', 2.6, 0.68, 3.88));
  const homePlant = buildPlant(1); homePlant.position.set(-6.95, 0, -2.55); home.add(homePlant);
  home.add(cyl(0.03, 0.03, 1.6, '#2c2015', 0.3, 7.2, 0.7, 8));
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.7, 20, 1, true), lam('#c96f2e'));
  shade.position.set(0.3, 6.3, 0.7); home.add(shade);
  home.add(box(1.7, 2.1, 0.05, '#4a3826', 6.3, 4.2, -3.26));
  home.add(box(1.5, 1.9, 0.09, '#31435f', 6.3, 4.2, -3.2));

  // ================= EKSTERIOR (x=XX) — mansion + jalan berbatu =================
  const ext = new THREE.Group(); ext.position.set(XX, 0, 0); scene.add(ext);
  const cobbleTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#7d7263'; c.fillRect(0, 0, 512, 512);
    const cols = ['#b3a58c', '#a3937a', '#bcab90', '#99876c', '#c0b198'];
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
      const jx = ((i * 31 + j * 47) % 13) - 6, jy = ((i * 17 + j * 23) % 11) - 5;
      c.fillStyle = cols[(i * 7 + j * 3) % 5];
      c.beginPath();
      c.ellipse(i * 64 + 32 + jx + (j % 2) * 14 - 7, j * 64 + 32 + jy, 27 + (i % 3) * 2, 24 + (j % 3) * 2, (i + j) * 0.35, 0, Math.PI * 2);
      c.fill();
      c.strokeStyle = 'rgba(74,64,50,0.75)'; c.lineWidth = 5; c.stroke();
      c.fillStyle = 'rgba(255,246,220,0.20)';
      c.beginPath(); c.ellipse(i * 64 + 24 + jx, j * 64 + 22 + jy, 12, 8, 0, 0, Math.PI * 2); c.fill();
    }
  });
  cobbleTex.wrapS = cobbleTex.wrapT = THREE.RepeatWrapping; cobbleTex.repeat.set(9, 9);
  const ground = new THREE.Mesh(new THREE.BoxGeometry(46, 0.1, 44), lamT(cobbleTex));
  ground.position.set(0, -0.05, 8); ext.add(ground);
  // strip rumput hijau di kiri-kanan jalan
  for (const gx of [-13.5, 13.5]) {
    const lawn = box(17, 0.14, 44, '#69b44c', gx, 0.02, 8); ext.add(lawn);
    ext.add(box(16, 0.05, 10, '#5da843', gx, 0.1, -2));
  }
  ext.add(box(46, 0.12, 3.4, '#7fb069', 0, 0.01, -4.6)); // rumput depan fasad
  // fasad mansion dua lantai
  ext.add(box(19, 10, 0.7, '#f2e4c8', 0, 5, -6));
  ext.add(box(19.5, 0.55, 0.85, '#ffffff', 0, 6.55, -6));
  ext.add(box(19.5, 0.55, 0.85, '#ffffff', 0, 0.28, -6));
  const roofL = box(11.5, 0.35, 5.6, '#9c4a34', -4.6, 11.1, -6); roofL.rotation.z = 0.62; ext.add(roofL);
  const roofR = box(11.5, 0.35, 5.6, '#9c4a34', 4.6, 11.1, -6); roofR.rotation.z = -0.62; ext.add(roofR);
  // teras: lantai, kolom, atap, pedimen segitiga, tangga
  ext.add(box(12, 0.32, 3.4, '#d9c9a8', 0, 0.16, -4.6));
  ext.add(box(3.2, 0.22, 1.0, '#d9c9a8', 0, 0.11, -2.6));
  ext.add(box(4.2, 0.2, 0.8, '#d9c9a8', 0, 0.05, -1.9));
  for (const cx of [-5.2, -1.8, 1.8, 5.2]) {
    ext.add(cyl(0.27, 0.3, 5.3, '#ffffff', cx, 2.95, -3.6, 14));
    ext.add(box(0.78, 0.3, 0.78, '#ffffff', cx, 5.75, -3.6));
    ext.add(box(0.78, 0.3, 0.78, '#ffffff', cx, 0.42, -3.6));
  }
  ext.add(box(12.6, 0.35, 3.9, '#9c4a34', 0, 6.05, -4.7));
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-3.4, 0); pedShape.lineTo(3.4, 0); pedShape.lineTo(0, 1.9); pedShape.closePath();
  const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(pedShape, {depth: 0.5, bevelEnabled: false}), lam('#f2e4c8'));
  ped.position.set(0, 6.22, -5.1); ext.add(ped);
  const roundWin = new THREE.Mesh(new THREE.CircleGeometry(0.55, 24), lam('#33475e'));
  roundWin.position.set(0, 6.85, -5.6); ext.add(roundWin);
  const roundFrame = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 8, 24), lam('#ffffff'));
  roundFrame.position.set(0, 6.85, -5.58); ext.add(roundFrame);
  // pintu + karangan bunga
  ext.add(box(2.1, 3.9, 0.2, '#6e4f2e', 0, 2.27, -5.6));
  ext.add(box(1.7, 1.5, 0.24, '#7d5a34', 0, 3.2, -5.58));
  const wreath = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.085, 8, 20), lam('#2c6128'));
  wreath.position.set(0, 3.15, -5.44); ext.add(wreath);
  ext.add(sph(0.09, '#c9a227', 0.8, 2.1, -5.45));
  // jendela lengkung: bawah ±3.6, atas -5.4 / 0(lingkaran) / 5.4
  for (const wx of [-3.6, 3.6]) { const aw = buildArchWindow(1.5, 2.5); aw.position.set(wx, 2.6, -5.6); ext.add(aw); }
  for (const wx of [-5.6, 5.6]) { const aw = buildArchWindow(1.3, 1.9); aw.position.set(wx, 8.3, -5.6); ext.add(aw); }
  for (const wx of [-8.3, 8.3]) { const aw = buildArchWindow(1.3, 1.9); aw.position.set(wx, 3.4, -5.6); ext.add(aw); }
  // semak di sepanjang fasad
  for (const bx of [-7.6, -5.4, 5.4, 7.6, -2.2, 2.2]) {
    const bush = sph(0.85, '#3f7d38', bx, 0.55, -5.0); bush.scale.z = 0.8; ext.add(bush);
  }
  // pohon + lampu jalan + kotak pos + pagar putih + sepeda hijau
  const t1 = buildTree('pine', 1.25); t1.position.set(-9.5, 0, 0.5); ext.add(t1);
  const t2 = buildTree('round', 1.1); t2.position.set(9.8, 0, 1.5); ext.add(t2);
  const t3 = buildTree('pine', 1.0); t3.position.set(11.5, 0, -3.5); ext.add(t3);
  const t4 = buildTree('round', 0.9); t4.position.set(-11.8, 0, -3.0); ext.add(t4);
  const t5 = buildTree('pine', 1.5); t5.position.set(-15, 0, 10); ext.add(t5);
  const t6 = buildTree('round', 1.4); t6.position.set(15.5, 0, 11); ext.add(t6);
  for (const lx of [-4.8, 4.8]) {
    ext.add(cyl(0.07, 0.09, 3.6, '#2e3138', lx, 1.8, 2.2, 10));
    const lampBall = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12),
      new THREE.MeshBasicMaterial({color: '#ffe9b0'}));
    lampBall.position.set(lx, 3.85, 2.2); ext.add(lampBall);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 12), lam('#2e3138'));
    cap.position.set(lx, 4.2, 2.2); ext.add(cap);
  }
  ext.add(cyl(0.06, 0.06, 0.95, '#7a4a21', 4.9, 0.48, 5.6, 8));
  ext.add(box(0.95, 0.52, 0.52, '#3f6fb5', 4.9, 1.2, 5.6));
  ext.add(box(0.24, 0.28, 0.05, '#e33b2e', 5.34, 1.42, 5.42));
  for (const sideX of [-1, 1]) {
    const fence = new THREE.Group(); fence.position.set(sideX * 8.6, 0, 2.6); ext.add(fence);
    fence.add(box(4.6, 0.14, 0.07, '#ffffff', 0, 0.95, 0));
    fence.add(box(4.6, 0.14, 0.07, '#ffffff', 0, 0.45, 0));
    for (let i = 0; i < 6; i++) fence.add(box(0.3, 1.35, 0.06, '#ffffff', -2.1 + i * 0.84, 0.68, 0));
  }
  const bike = new THREE.Group(); bike.position.set(5.6, 0, -2.4); bike.rotation.y = -0.55; ext.add(bike);
  const wheelG = new THREE.TorusGeometry(0.56, 0.055, 8, 24);
  for (const wx of [-0.88, 0.88]) {
    const wh = new THREE.Mesh(wheelG, lam('#23242a')); wh.position.set(wx, 0.56, 0); bike.add(wh);
    const hub = cyl(0.035, 0.035, 0.12, '#888888', wx, 0.56, 0, 8);
    hub.rotation.x = Math.PI / 2; bike.add(hub);
  }
  bike.add(tube([-0.88, 0.56, 0], [0.05, 0.62, 0], 0.05, '#3fae4a'));
  bike.add(tube([0.05, 0.62, 0], [0.88, 0.56, 0], 0.05, '#3fae4a'));
  bike.add(tube([0.05, 0.62, 0], [-0.15, 1.18, 0], 0.05, '#3fae4a'));
  bike.add(tube([-0.15, 1.18, 0], [0.88, 0.56, 0], 0.05, '#3fae4a'));
  bike.add(tube([-0.15, 1.18, 0], [-0.3, 1.3, 0], 0.045, '#2e7d3a'));
  bike.add(box(0.5, 0.09, 0.3, '#333333', -0.32, 1.34, 0));
  bike.add(tube([0.72, 1.22, -0.3], [0.72, 1.22, 0.3], 0.04, '#333333'));
  bike.add(tube([-0.15, 1.18, 0], [0.72, 1.22, 0], 0.045, '#3fae4a'));
  bike.rotation.z = 0.1;

  // ================= KARAKTER =================
  const cast = instantiateCast(assets, ['jimmy', 'emma', 'grace', 'frank', 'tom']);
  const jimmy = cast.jimmy, emma = cast.emma, grace = cast.grace, frank = cast.frank;
  jimmy.group.position.set(HX + 1.8, 0, -0.5); jimmy.group.rotation.y = -0.35; scene.add(jimmy.group);
  emma.group.position.set(HX - 1.7, 0, 1.1); emma.group.rotation.y = Math.PI / 2 + 0.35; emma.group.visible = false; scene.add(emma.group);
  grace.group.position.set(HX - 3, 0, 0.6); grace.group.rotation.y = 0.8; scene.add(grace.group);
  frank.group.position.set(HX - 4.7, 0, -1.6); frank.group.rotation.y = Math.PI + 0.25; scene.add(frank.group);
  const tomB = cast.tom;
  tomB.group.position.set(-0.4, 0, -2.1); scene.add(tomB.group);
  const kidB = createR6Avatar(assets, {skin: '#eab892', torsoColor: '#eab892', legColor: '#eab892',
    shirtKey: 'starburst', pantsKey: 'blackJeans', acc: 'chestnut', face: 'girl', scale: 0.78});
  kidB.group.position.set(-0.35, 0, 1.05); kidB.group.rotation.y = Math.PI - 0.38; scene.add(kidB.group);
  const jimmyB = createR6Avatar(assets, CAST.jimmy.spec);
  jimmyB.group.position.set(0.95, 0, 1.15); jimmyB.group.rotation.y = Math.PI - 0.3; scene.add(jimmyB.group);

  const cake = buildCake(false); cake.g.position.set(HX + 0.9, 1.58, 0.7); scene.add(cake.g);
  const hatTex = canvasTex(256, 256, (c) => {
    const cols = ['#e2603c', '#ffc93c', '#3fa7d6', '#6e8f63'];
    for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(0, i * 32, 256, 32); }
  });
  const hat = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.95, 18), lamT(hatTex));
  cone.position.y = 0.47; hat.add(cone);
  const pom = sph(0.13, '#ffffff', 0, 0.98, 0); hat.add(pom);
  hat.position.set(0, 0.98, 0); hat.visible = false;
  jimmy.head.add(hat);
  const signTex2 = canvasTex(512, 340, (c) => {
    c.fillStyle = '#f8f5ec'; c.fillRect(0, 0, 512, 340);
    c.strokeStyle = '#999'; c.lineWidth = 4; c.strokeRect(8, 8, 496, 324);
    c.fillStyle = '#333'; c.font = '900 118px Poppins, Arial'; c.textAlign = 'center';
    c.fillText('PLEASE', 256, 205);
  });
  const sign = texBox(1.35, 0.9, 0.04, signTex2, '#e8e4da');
  sign.visible = false; scene.add(sign);

  // ---------- lingkaran cyan menyala (penanda karakter spesial) ----------
  const glow = new THREE.Group();
  const glowMatRing = new THREE.MeshBasicMaterial({color: '#2fd8ff', transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false});
  const glowMatDisc = new THREE.MeshBasicMaterial({color: '#2fd8ff', transparent: true, opacity: 0.32, depthWrite: false});
  const glowMatBeam = new THREE.MeshBasicMaterial({color: '#54e0ff', transparent: true, opacity: 0.1,
    blending: THREE.AdditiveBlending, side: THREE.DoubleSide, depthWrite: false});
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.04, 1.3, 40), glowMatRing);
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; glow.add(ring);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.04, 40), glowMatDisc);
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.035; glow.add(disc);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.18, 7.6, 32, 1, true), glowMatBeam);
  beam.position.y = 3.8; glow.add(beam);
  const glowLight = new THREE.PointLight('#39c6ff', 7, 7.5, 1.8);
  glowLight.position.y = 1.3; glow.add(glowLight);
  glow.visible = false; scene.add(glow);

  // ---------- sparkles payoff ----------
  const sparkTex = canvasTex(128, 128, (c) => {
    c.clearRect(0, 0, 128, 128);
    c.fillStyle = '#ffe98a';
    c.beginPath();
    c.moveTo(64, 4); c.quadraticCurveTo(70, 52, 124, 64); c.quadraticCurveTo(70, 76, 64, 124);
    c.quadraticCurveTo(58, 76, 4, 64); c.quadraticCurveTo(58, 52, 64, 4); c.fill();
  });
  const sparkles: THREE.Sprite[] = [];
  for (let i = 0; i < 24; i++) {
    const sm = new THREE.SpriteMaterial({map: sparkTex, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, opacity: 0});
    const sp = new THREE.Sprite(sm);
    const a = (i / 24) * Math.PI * 2, rad = 0.85 + (i % 5) * 0.3;
    sp.position.set(HX + 0.35 + Math.cos(a) * rad, 1.6 + (i % 7) * 0.45, 0.8 + Math.sin(a) * rad * 0.7);
    sp.scale.setScalar(0.34 + (i % 3) * 0.12);
    sp.visible = false; scene.add(sp); sparkles.push(sp);
  }

  const bubEmma = buildBubble('Happy birthday, Jimmy.', '#8a5a1e'); scene.add(bubEmma);

  // bayangan: semua mesh meng-cast & menerima, kecuali material transparan/kaca/basic
  scene.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      const m = o as THREE.Mesh;
      const mat = m.material as THREE.Material;
      const noShadow = mat.transparent || (mat as THREE.MeshBasicMaterial).isMeshBasicMaterial;
      m.castShadow = !noShadow;
      m.receiveShadow = !noShadow;
    }
  });
  view.castShadow = false; view.receiveShadow = false;
  glow.traverse((o) => { if ((o as THREE.Mesh).isMesh) { (o as THREE.Mesh).castShadow = false; (o as THREE.Mesh).receiveShadow = false; } });

  return {renderer, scene, camera, amb, hemi, sun, pend, candle, viewMat, moonMat, clockH, clockB,
    jimmy, emma, grace, frank, tomB, kidB, jimmyB, cake, door, hat, sign, banner,
    calRing, glow, glowMats: [glowMatRing, glowMatDisc, glowMatBeam], glowLight,
    sparkles, bubEmma};
};

// ---------- waktu jam cerita ----------
const clockKeys: [number, number][] = [
  [0, 9.0], [S(1).at, 7.1], [S(2).at, 7.35], [S(3).at, 7.7], [S(4).at, 8.25],
  [S(5).at, 16.7], [EV.six, 18.0], [EV.nine, 21.0], [EV.eleven, 23.0],
  [S(7).at + 4.4, 23.5], [S(8).at, 23.9], [EV.midnight, 24.0], [cues.dur, 24.03],
];
const clockAt = (t: number) => {
  for (let i = 0; i < clockKeys.length - 1; i++) {
    const [t0, v0] = clockKeys[i], [t1, v1] = clockKeys[i + 1];
    if (t >= t0 && t <= t1) return v0 + (v1 - v0) * ((t - t0) / Math.max(0.01, t1 - t0));
  }
  return 24.03;
};
// ---------- kunci cahaya: [t, ambColor, ambI, pendI, sunI] ----------
const lightKeys: [number, string, number, number, number][] = [
  [0, '#ffe9c9', 1.42, 95, 1.55],
  [S(1).at, '#ffd9ae', 1.22, 70, 0.95],
  [S(2).at, '#ffe9c9', 1.42, 95, 1.55],
  [S(5).at, '#ffdcb0', 1.34, 88, 1.1],
  [EV.six, '#f4c48d', 1.14, 80, 0.6],
  [EV.nine, '#d8b28c', 0.92, 58, 0.25],
  [EV.eleven, '#93a0cc', 0.66, 46, 0.08],
  [EV.light_off - 0.12, '#93a0cc', 0.66, 46, 0.08],
  [EV.light_off + 0.06, '#5d6ca8', 0.36, 0, 0.04],
  [EV.match, '#6d76b0', 0.44, 0, 0.04],
  [EV.voice_back, '#a898c0', 0.6, 26, 0.06],
  [EV.voice_back + 1.8, '#ffe2b8', 0.9, 60, 0.35],
  [cues.dur, '#ffe2b8', 0.9, 60, 0.35],
];
const skyKeys: [number, string][] = [
  [0, '#9fd3ee'], [S(1).at, '#f7b267'], [S(2).at, '#9fd3ee'], [S(5).at, '#f7b267'],
  [EV.six, '#e2703a'], [EV.nine, '#2c3a63'], [EV.eleven, '#101c3a'], [cues.dur, '#101c3a'],
];
const viewKeys: [number, string][] = [
  [0, '#ffffff'], [S(1).at, '#ffd9ae'], [S(2).at, '#ffffff'], [S(5).at, '#ffd9ae'],
  [EV.six, '#ff9a5c'], [EV.nine, '#5a6ea8'], [EV.eleven, '#2c3a63'], [cues.dur, '#2c3a63'],
];
const lerpCol = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
function keyLerp<K extends unknown[]>(keys: K[], t: number): {a: K; b: K; k: number} {
  for (let i = 0; i < keys.length - 1; i++) {
    const t0 = keys[i][0] as number, t1 = keys[i + 1][0] as number;
    if (t >= t0 && t <= t1) return {a: keys[i], b: keys[i + 1], k: (t - t0) / Math.max(0.01, t1 - t0)};
  }
  return {a: keys[keys.length - 1], b: keys[keys.length - 1], k: 0};
}
const CAL_IN = S(2).sents[3];       // "His dad stared at the calendar..."
const CAL_OUT = CAL_IN + 1.55;

const updateScene = (r: Refs, frame: number, forceShot?: number) => {
  const t = frame / FPS;
  let seg = cues.shots[0];
  for (const s of cues.shots) if (t >= s.from) seg = s;
  if (forceShot !== undefined) seg = cues.shots.find((s) => s.shot === forceShot) ?? seg;
  const shot = seg.shot;
  const p = Math.min(1, Math.max(0, (t - seg.from) / Math.max(0.01, seg.to - seg.from)));
  const e = Easing.inOut(Easing.cubic)(p);
  const L3 = (a: number[], b: number[], i: number) => a[i] + (b[i] - a[i]) * e;
  const cam = (pf: number[], pt: number[], lf: number[], lt: number[], sway = 0.02) => {
    r.camera.position.set(
      L3(pf, pt, 0) + Math.sin(frame * 0.019) * sway,
      L3(pf, pt, 1) + Math.sin(frame * 0.023 + 1.3) * sway * 0.7,
      L3(pf, pt, 2));
    r.camera.lookAt(L3(lf, lt, 0), L3(lf, lt, 1), L3(lf, lt, 2));
  };
  const breathe = (av: R6Avatar, ph: number) => { av.rig.position.y = Math.sin(frame * 0.055 + ph) * 0.02; };
  const walk = (av: R6Avatar, amp = 0.5) => {
    av.legL.rotation.x = Math.sin(frame * 0.32) * amp;
    av.legR.rotation.x = -Math.sin(frame * 0.32) * amp;
    av.armL.rotation.x = -Math.sin(frame * 0.32) * amp * 0.6;
    av.armR.rotation.x = Math.sin(frame * 0.32) * amp * 0.6;
    av.rig.position.y = Math.abs(Math.sin(frame * 0.32)) * 0.05;
  };
  const still = (av: R6Avatar) => {
    av.legL.rotation.x = 0; av.legR.rotation.x = 0;
    av.armL.rotation.x = 0; av.armR.rotation.x = 0;
  };
  const sitPose = (av: R6Avatar, seatY = 1.06) => {
    av.legL.rotation.x = -1.5; av.legR.rotation.x = -1.5;
    const hipLocal = 2 * 0.66 * (av.group.scale.x || 1);
    av.group.position.y = seatY - hipLocal;
  };

  // ---- wilayah set, matahari, latar, kabut ----
  const region = (shot === 0 || shot === 4) ? 'bak' : shot === 1 ? 'ext' : 'home';
  if (region === 'bak') { r.sun.position.set(3, 14, 8); r.sun.target.position.set(-0.5, 1, -0.5); }
  else if (region === 'ext') { r.sun.position.set(XX + 9, 16, 10); r.sun.target.position.set(XX, 1, -2); }
  else { r.sun.position.set(HX + 10, 15, 8); r.sun.target.position.set(HX, 1, 0); }
  r.pend.position.set(region === 'bak' ? -0.6 : region === 'ext' ? XX : HX + 0.3,
    region === 'ext' ? 4.6 : 4.9, region === 'bak' ? -0.7 : region === 'ext' ? -4.2 : 0.7);

  // ---- visibilitas ----
  const inBakery = shot === 0 || shot === 4;
  r.tomB.group.visible = inBakery;
  r.kidB.group.visible = shot === 0;
  r.jimmyB.group.visible = shot === 4;
  r.jimmy.group.visible = !inBakery && shot !== 11;
  r.grace.group.visible = shot === 2 || shot === 3 || shot === 7;
  r.frank.group.visible = shot === 1 || shot === 2 || shot === 3;
  r.emma.group.visible = shot === 9 || shot === 10;
  r.cake.g.visible = shot >= 5 && shot <= 10;
  r.banner.visible = shot >= 5 && shot <= 10;
  r.hat.visible = shot === 3;
  r.calRing.visible = shot === 2 && t >= CAL_IN && t < CAL_OUT;

  // ---- reset pose dasar ----
  for (const av of [r.jimmy, r.emma, r.grace, r.frank, r.tomB, r.kidB, r.jimmyB]) {
    still(av); av.group.position.y = 0; av.rig.position.y = 0;
    av.head.rotation.set(0, 0, 0);
  }
  r.jimmy.group.position.set(HX + 1.8, 0, -0.5); r.jimmy.group.rotation.y = -0.35;
  r.grace.group.position.set(HX - 3, 0, 0.6); r.grace.group.rotation.y = 0.8;
  r.frank.group.position.set(HX - 4.7, 0, -1.6); r.frank.group.rotation.y = Math.PI + 0.25;
  r.sign.visible = false;
  r.bubEmma.visible = false;
  const showBub = (b: THREE.Sprite, av: R6Avatar, at: number, dur: number, lvl: number) => {
    if (t < at || t > at + dur) return;
    const popIn = spr(frame, Math.round(at * FPS), 10, 220);
    const fade = Math.min(1, (at + dur - t) / 0.3);
    const s = lvl * popIn * Math.min(1, fade + 0.25);
    b.visible = s > 0.02;
    b.position.set(av.group.position.x, av.group.position.y + 3.15 * (av.group.scale.x || 1) + 0.6, av.group.position.z);
    b.scale.set(3.9 * s, 1.95 * s, 1);
    b.material.opacity = Math.min(1, s * 1.6);
  };

  // ---- jam & cahaya ----
  const ct = clockAt(t);
  r.clockH.setTime(ct); r.clockB.setTime(ct);
  const lk = keyLerp(lightKeys, t);
  r.amb.color.copy(lerpCol(lk.a[1], lk.b[1], lk.k));
  r.amb.intensity = lk.a[2] + (lk.b[2] - lk.a[2]) * lk.k;
  r.pend.intensity = (lk.a[3] + (lk.b[3] - lk.a[3]) * lk.k) * (region === 'ext' ? 0.15 : 1);
  r.sun.intensity = lk.a[4] + (lk.b[4] - lk.a[4]) * lk.k;
  r.hemi.intensity = 0.1 + 0.34 * Math.min(1, r.amb.intensity / 1.5);
  const sk = keyLerp(skyKeys, t);
  const skyCol = lerpCol(sk.a[1], sk.b[1], sk.k);
  (r.scene.background as THREE.Color).copy(skyCol);
  const fog = r.scene.fog as THREE.Fog;
  fog.color.copy(skyCol);
  fog.near = region === 'ext' ? 30 : 24;
  fog.far = region === 'ext' ? 95 : 70;
  const vk = keyLerp(viewKeys, t);
  r.viewMat.color.copy(lerpCol(vk.a[1], vk.b[1], vk.k));
  r.moonMat.opacity = lin(frame, Math.round(EV.nine * FPS), Math.round(EV.eleven * FPS), 0, 0.95, Easing.linear);
  const candleOn = t >= EV.match;
  for (const fl of r.cake.flames) fl.visible = candleOn;
  r.candle.intensity = candleOn ? 12 + Math.sin(frame * 0.9) * 1.5 + Math.sin(frame * 0.53) * 1 : 0;
  r.candle.position.set(r.cake.g.position.x, r.cake.g.position.y + 2.1, r.cake.g.position.z);
  if (shot === 7) { r.cake.g.position.set(HX - 4.95, 1.45, 0.1); r.cake.g.scale.setScalar(0.62); }
  else { r.cake.g.position.set(HX + 0.9, 1.58, 0.7); r.cake.g.scale.setScalar(1); }
  r.door.rotation.y = 0;

  // ---- lingkaran menyala di bawah karakter spesial ----
  let glowAv: R6Avatar | null = null;
  if (shot === 0) glowAv = r.kidB;
  else if (shot >= 5 && shot <= 10) glowAv = r.jimmy;
  if (glowAv) {
    r.glow.visible = true;
    const gs = (glowAv.group.scale.x || 1) / 0.8 * 0.92;
    r.glow.position.set(glowAv.group.position.x, 0.02, glowAv.group.position.z);
    r.glow.scale.setScalar(gs * (1 + Math.sin(frame * 0.11) * 0.045));
    const goldK = t >= EV.voice_back ? Math.min(1, (t - EV.voice_back) / 0.8) : 0;
    const fadeK = t > EV.voice_back + 2.6 ? Math.max(0, 1 - (t - EV.voice_back - 2.6) / 1.3) : 1;
    const cRing = lerpCol('#2fd8ff', '#ffd94d', goldK);
    r.glowMats[0].color.copy(cRing); r.glowMats[1].color.copy(cRing);
    r.glowMats[2].color.copy(lerpCol('#54e0ff', '#ffdf7a', goldK));
    r.glowMats[0].opacity = 0.95 * fadeK;
    r.glowMats[1].opacity = 0.32 * fadeK;
    r.glowMats[2].opacity = (0.09 + 0.03 * Math.sin(frame * 0.13)) * fadeK;
    r.glowLight.color.copy(cRing);
    r.glowLight.intensity = 7 * fadeK;
    if (fadeK <= 0) r.glow.visible = false;
  } else r.glow.visible = false;

  // ---- sparkles payoff ----
  const sparkOn = t >= EV.voice_back && t < EV.voice_back + 3.6;
  r.sparkles.forEach((sp, i) => {
    sp.visible = sparkOn;
    if (!sparkOn) return;
    const a = (i / 24) * Math.PI * 2, rad = 0.85 + (i % 5) * 0.3;
    const rise = ((frame * 0.014 + i * 0.37) % 1.5);
    sp.position.set(HX + 1.35 + Math.cos(a) * rad * 0.8, 1.4 + (i % 7) * 0.38 + rise, 2.5 + Math.sin(a) * rad * 0.55);
    const fade = Math.min(1, (t - EV.voice_back) / 0.4) * Math.min(1, (EV.voice_back + 3.6 - t) / 0.7);
    (sp.material as THREE.SpriteMaterial).opacity = fade * (0.5 + 0.5 * Math.abs(Math.sin(frame * 0.24 + i * 1.7)));
  });

  // ================= SHOT BLOCKS =================
  if (shot === 0) {
    // TOKO ROTI: Tom mengucapkan selamat ke Lily (lingkaran menyala di Lily)
    cam([2.3, 3.0, 6.4], [1.9, 2.85, 5.3], [-0.55, 2.35, -1.1], [-0.5, 2.35, -1.25]);
    r.tomB.armR.rotation.x = -0.5 + Math.sin(frame * 0.06) * 0.06;
    r.tomB.armL.rotation.x = -0.5 - Math.sin(frame * 0.06) * 0.06;
    r.tomB.setFace(t < S(0).at + 1.5 ? 'boldSmile' : 'boldGrin');
    r.kidB.setFace(t < S(0).at + 2.8 ? 'boldSmile' : 'boldHappy');
    r.kidB.armL.rotation.x = -2.6; r.kidB.armR.rotation.x = -2.6;
    r.kidB.rig.position.y = Math.abs(Math.sin(frame * 0.18)) * 0.07;
    breathe(r.tomB, 0); breathe(r.kidB, 2);
  } else if (shot === 1) {
    // EKSTERIOR PAGI: Jimmy keluar pintu, jalan ke jalan setapak, menunggu
    cam([XX + 5.8, 3.7, 7.8], [XX + 5.0, 3.35, 6.2], [XX + 0.1, 2.5, -2.8], [XX + 0.1, 2.5, -2.8], 0.03);
    const wFrom = S(1).at, wTo = S(1).at + 2.3;
    const wp = Math.min(1, Math.max(0, (t - wFrom) / (wTo - wFrom)));
    const we = Easing.inOut(Easing.cubic)(wp);
    r.jimmy.group.position.set(XX + 0.15 + we * 0.8, 0.3 * (1 - we), -4.95 + we * 2.8);
    r.jimmy.group.rotation.y = 0.15 + we * 0.15;
    if (wp > 0.02 && wp < 0.98) walk(r.jimmy, 0.55); else breathe(r.jimmy, 1);
    r.jimmy.setFace(t < S(1).at + 2.7 ? 'boldGrin' : 'boldHopeful');
    r.jimmy.head.rotation.y = wp >= 0.98 ? Math.sin(frame * 0.021) * 0.22 : 0;
    r.jimmy.armL.rotation.x = wp >= 0.98 ? -0.2 : r.jimmy.armL.rotation.x;
    r.jimmy.armR.rotation.x = wp >= 0.98 ? -0.2 : r.jimmy.armR.rotation.x;
    r.frank.group.position.set(XX - 3.9, 0.32, -4.85); r.frank.group.rotation.y = 0.55;
    r.frank.setFace('boldMustache');
    r.frank.armL.rotation.x = -0.85; r.frank.armR.rotation.x = -0.85;
    r.frank.head.rotation.y = Math.sin(frame * 0.017) * 0.1;
    breathe(r.frank, 3);
  } else if (shot === 2) {
    // Grace buru-buru lewat jalur z=3.3; Frank menatap kalender (INSERT);
    // Jimmy menunggu. Wajah berubah per beat kalimat.
    if (t >= CAL_IN && t < CAL_OUT) {
      cam([HX - 5.3, 3.85, 1.2], [HX - 5.3, 3.82, 0.45], [HX - 5.3, 3.78, -3.2], [HX - 5.3, 3.78, -3.2], 0.008);
      const rp = spr(frame, Math.round(CAL_IN * FPS), 10, 200);
      r.calRing.scale.setScalar(0.6 + 0.4 * rp);
    } else {
      cam([HX + 3.5, 3.2, 6.1], [HX + 2.9, 3.0, 5.1], [HX - 0.7, 2.3, -0.6], [HX - 0.5, 2.3, -0.9], 0.025);
    }
    const gFrom = S(2).at, gTo = S(2).at + 3.4;
    const gp = Math.min(1, Math.max(0, (t - gFrom) / (gTo - gFrom)));
    r.grace.group.position.x = HX - 6.2 + gp * 6.4;
    r.grace.group.position.z = 3.3; r.grace.group.rotation.y = Math.PI / 2 - 0.2;
    if (gp > 0.02 && gp < 0.98) walk(r.grace, 0.55); else breathe(r.grace, 2);
    r.grace.setFace('boldSmile');
    r.frank.setFace(t < CAL_IN ? 'boldMustache' : 'boldMustacheSad');
    r.frank.head.rotation.x = 0.28;
    r.frank.armR.rotation.x = -1.15 + Math.sin(frame * 0.05) * 0.05;
    r.jimmy.group.position.set(HX + 1.9, 0, -1.15); r.jimmy.group.rotation.y = -0.3;
    r.jimmy.setFace(t < S(2).sents[2] + 1.4 ? 'boldHopeful' : 'boldSad');
    r.jimmy.head.rotation.y = -0.4 + Math.sin(frame * 0.03) * 0.05;
    breathe(r.jimmy, 0);
  } else if (shot === 3) {
    // SARAPAN: ortu duduk di kursi yang benar; Jimmy bertopi pesta di sisi jauh
    cam([HX + 1.7, 4.0, 7.4], [HX + 1.45, 3.75, 6.4], [HX - 0.5, 2.0, -0.1], [HX - 0.5, 2.0, -0.1], 0.03);
    r.jimmy.group.position.set(HX - 1.5, 0, -1.55); r.jimmy.group.rotation.y = 0.2;
    r.jimmy.setFace(t < seg.from + S(3).dur * 0.55 ? 'boldGrin' : 'boldSad');
    r.grace.group.position.set(HX + 0.9, 0, -1.25); r.grace.group.rotation.y = 0.05;
    r.grace.setFace('boldSoft');
    sitPose(r.grace); r.grace.head.rotation.x = 0.42;
    r.frank.group.position.set(HX + 1.35, 0, 2.5); r.frank.group.rotation.y = Math.PI;
    r.frank.setFace('boldMustache');
    sitPose(r.frank); r.frank.head.rotation.x = 0.42;
    breathe(r.jimmy, 1);
  } else if (shot === 4) {
    // TOKO ROTI: Jimmy menunjuk kue terbesar; Tom menjualnya
    cam([1.45, 2.85, 5.3], [1.2, 2.7, 4.5], [0.15, 2.5, -1.3], [0.05, 2.5, -1.4]);
    r.jimmyB.setFace(t < S(4).at + 3.3 ? 'boldHopeful' : 'boldGrin');
    r.jimmyB.armR.rotation.x = -1.9;
    r.jimmyB.head.rotation.y = 0.2;
    r.tomB.armL.rotation.x = -0.45; r.tomB.armR.rotation.x = -0.45;
    r.tomB.head.rotation.z = 0.06;
    r.tomB.setFace(t < S(4).at + 2.2 ? 'boldSmile' : 'boldGrin');
    breathe(r.jimmyB, 1); breathe(r.tomB, 0);
  } else if (shot === 5) {
    // MENUNGGU: Jimmy duduk di kursi depan, kue di hadapan, lingkaran menyala
    cam([HX + 2.95, 2.95, 5.3], [HX + 2.6, 2.8, 4.5], [HX + 0.9, 2.3, 0.9], [HX + 0.9, 2.3, 0.9], 0.03);
    r.jimmy.group.position.set(HX + 1.35, 0, 2.5); r.jimmy.group.rotation.y = Math.PI;
    sitPose(r.jimmy, 1.06);
    r.jimmy.setFace('boldSad');
    r.jimmy.head.rotation.x = 0.22;
    r.jimmy.head.rotation.y = Math.sin(frame * 0.016) * 0.2;
    breathe(r.jimmy, 0);
  } else if (shot === 6) {
    // MONTASE JAM: wajah memburuk per beat (retak -> bisik -> hilang)
    cam([HX + 0.25, 2.95, 4.7], [HX + 0.05, 2.85, 3.95], [HX - 1.35, 2.5, 0.8], [HX - 1.35, 2.5, 0.8], 0.04);
    r.jimmy.group.position.set(HX - 1.35, 0, 2.62); r.jimmy.group.rotation.y = -0.15;
    r.jimmy.setFace(t < EV.six + 1.9 ? 'boldSad' : t < EV.nine ? 'boldWorried' : 'boldCrying');
    if (t < EV.eleven) r.jimmy.armR.rotation.x = -0.5 + Math.sin(frame * 0.05) * 0.05;
    if (t >= EV.sign) {
      r.sign.visible = true;
      const sp2 = spr(frame, Math.round(EV.sign * FPS), 10, 200);
      r.sign.position.set(HX - 1.2, 1.5 + 0.35 * sp2, 1.8);
      r.sign.rotation.x = -0.12;
      r.jimmy.armL.rotation.x = -1.15; r.jimmy.armR.rotation.x = -1.15;
    }
    breathe(r.jimmy, 2);
  } else if (shot === 7) {
    // NEAR-MISS 23.30: Jimmy memegang kue setinggi dada; Grace di pintu
    cam([HX - 2.6, 2.9, 4.2], [HX - 2.8, 2.8, 3.5], [HX - 4.9, 2.05, -0.2], [HX - 4.9, 2.05, -0.2], 0.045);
    r.jimmy.group.position.set(HX - 4.4, 0, -0.7); r.jimmy.group.rotation.y = -0.6;
    r.jimmy.setFace('boldCrying');
    r.jimmy.armL.rotation.x = -1.25; r.jimmy.armR.rotation.x = -1.25;
    r.jimmy.rig.position.y = Math.sin(frame * 0.4) * 0.008;
    r.grace.group.position.set(HX - 5.7, 0, -1.2); r.grace.group.rotation.y = 0.85;
    r.grace.setFace(t < S(7).sents[1] ? 'worried' : 'boldSoft');
    r.grace.head.rotation.x = 0.18;
    const turnAt = EV.light_off - 0.85;
    if (t >= turnAt) {
      const tp = Math.min(1, (t - turnAt) / 0.8);
      r.grace.group.rotation.y = 0.85 - tp * 1.5;
      r.grace.group.position.x = HX - 5.7 - tp * 0.9;
    }
    breathe(r.jimmy, 1);
  } else if (shot === 8) {
    // 23.59: dapur gelap, Jimmy sendiri (kursi yang sama dengan shot 5)
    cam([HX + 2.8, 2.7, 5.3], [HX + 2.5, 2.6, 4.5], [HX + 0.9, 2.05, 1.2], [HX + 0.9, 2.05, 1.2], 0.035);
    r.jimmy.group.position.set(HX + 1.35, 0, 2.5); r.jimmy.group.rotation.y = Math.PI;
    sitPose(r.jimmy, 1.06);
    r.jimmy.setFace('boldCrying');
    r.jimmy.head.rotation.x = 0.38;
    r.jimmy.armL.rotation.x = -0.55; r.jimmy.armR.rotation.x = -0.55;
    r.jimmy.rig.position.y = Math.sin(frame * 0.045) * 0.012;
  } else if (shot === 9 || shot === 10) {
    // PAYOFF: Emma + lilin; tengah malam suara Jimmy kembali
    const close = shot === 10;
    if (!close) cam([HX + 2.05, 3.3, 5.7], [HX + 1.8, 3.15, 4.85], [HX + 0.45, 2.3, 0.1], [HX + 0.45, 2.3, 0.1], 0.045);
    else {
      cam([HX + 2.5, 3.4, -2.4], [HX + 2.3, 3.25, -2.5], [HX + 1.35, 2.25, 2.3], [HX + 1.35, 2.25, 2.3], 0.045);
      if (t >= EV.voice_back) {
        // dorongan kamera ke close-up wajah Jimmy saat suaranya kembali
        const k2 = Math.min(1, (t - EV.voice_back) / 1.6);
        const e2 = Easing.inOut(Easing.cubic)(k2);
        r.camera.position.lerp(new THREE.Vector3(HX + 2.05, 2.85, 0.95), e2);
        r.camera.lookAt(HX + 1.32, 2.5, 2.4);
      }
    }
    r.jimmy.group.position.set(HX + 1.35, 0, 2.5);
    r.jimmy.group.rotation.y = close ? Math.PI + 0.25 : Math.PI;
    if (t < EV.voice_back) sitPose(r.jimmy, 1.06);
    else r.jimmy.group.position.y = 0.35 * spr(frame, Math.round(EV.voice_back * FPS), 12, 170);
    r.jimmy.setFace(t < EV.midnight + 0.35 ? 'boldCrying'
      : t < EV.voice_back ? 'boldShocked'
      : t < EV.voice_back + 1.7 ? 'boldGrin' : 'boldHappy');
    r.jimmy.head.rotation.x = t < EV.voice_back ? 0.3 : 0.05;
    r.emma.group.position.set(HX - 0.55, 0, -1.3); r.emma.group.rotation.y = 0.45;
    r.emma.setFace(t < EV.wish ? 'boldSoft' : 'boldGentle');
    r.emma.armR.rotation.x = -0.95;
    r.emma.armL.rotation.x = -0.3;
    showBub(r.bubEmma, r.emma, EV.wish, 1.15, 0.7);
    breathe(r.emma, 1); breathe(r.jimmy, 2);
  } else if (shot === 11) {
    cam([HX + 4.6, 3.7, 8.6], [HX + 4.6, 3.7, 8.6], [HX, 2.2, 0], [HX, 2.2, 0], 0.01);
  }
  r.renderer.render(r.scene, r.camera);
};

const ThreeScene: React.FC<{forceShot?: number; opacity?: number}> = ({forceShot, opacity = 1}) => {
  const frame = useCurrentFrame();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const refsRef = React.useRef<Refs | null>(null);
  const buildingRef = React.useRef(false);
  const fsRef = React.useRef(forceShot);
  fsRef.current = forceShot;
  const [handle] = React.useState(() => delayRender('three-r6-bday-v2'));
  React.useLayoutEffect(() => {
    if (!refsRef.current && canvasRef.current && !buildingRef.current) {
      buildingRef.current = true;
      loadR6Assets().then((assets) => {
        refsRef.current = buildScene(canvasRef.current!, assets);
        updateScene(refsRef.current, frame, fsRef.current);
        continueRender(handle);
      });
      return;
    }
    if (refsRef.current) updateScene(refsRef.current, frame, fsRef.current);
  });
  const overlay = forceShot !== undefined;
  return <canvas ref={canvasRef} width={W} height={H} style={{
    width: W, height: H, display: 'block', opacity,
    position: overlay ? 'absolute' : 'relative', left: 0, top: 0,
  }} />;
};

const useFonts = () => {
  const [h] = React.useState(() => delayRender('fonts'));
  React.useEffect(() => {
    Promise.all([
      new FontFace('Pop', `url(${staticFile('pop-900.woff2')})`, {weight: '900'}).load(),
      new FontFace('Pop', `url(${staticFile('pop-600.woff2')})`, {weight: '600'}).load(),
    ]).then((fs) => { fs.forEach((x) => (document as never as {fonts: FontFaceSet}).fonts.add(x)); continueRender(h); })
      .catch(() => continueRender(h));
  }, [h]);
};

export const Main: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  let curSeg = cues.shots[0];
  for (const s of cues.shots) if (t >= s.from) curSeg = s;
  const curShot = curSeg.shot;
  const DISSOLVE_INTO = [2, 3, 9, 10];
  const DIP_INTO = [1, 4, 5, 6, 7, 8, 11];
  let dissolve: {shot: number; opacity: number} | null = null;
  let dip = 0;
  for (const s of cues.shots) {
    const d = frame - Math.round(s.from * FPS);
    if (DISSOLVE_INTO.includes(s.shot) && Math.abs(d) <= 5)
      dissolve = {shot: s.shot, opacity: (d + 5) / 10};
    if (DIP_INTO.includes(s.shot) && Math.abs(d) <= 6)
      dip = Math.max(dip, 1 - Math.abs(d) / 6);
  }
  const inEnd = curShot === 11;

  // ---- caption KATA-PER-KATA (gaya referensi) ----
  const wi = cues.words.findIndex((x) => t >= x.start && t < x.end);
  const word = wi >= 0 ? cues.words[wi] : null;
  let wordText = word ? word.w : '';
  if (word && word.end - word.start < 0.15 && wi + 1 < cues.words.length)
    wordText = word.w + ' ' + cues.words[wi + 1].w;
  const emmaLine = t >= EV.voice_back + 0.25 && t < EV.voice_back + 1.5;
  if (emmaLine) wordText = '...Emma.';
  const wordPop = emmaLine ? spr(frame, Math.round((EV.voice_back + 0.25) * fps), 13, 280)
    : word ? spr(frame, Math.round(word.start * fps), 13, 280) : 0;
  const isForever = wordText === 'Forever.' || emmaLine;
  const wSize = isForever ? 104 : wordText.length <= 6 ? 88 : wordText.length <= 10 ? 78 : 66;

  const fadeOut = lin(frame, cues.frames - 12, cues.frames);
  const endIn = inEnd ? spr(frame, Math.round(cues.shots[cues.shots.length - 1].from * FPS), 12, 150) : 0;

  const chip = t >= EV.six && t < EV.six + 1.7 ? '6:00 PM'
    : t >= EV.nine && t < EV.nine + 1.7 ? '9:00 PM'
    : t >= EV.eleven && t < EV.eleven + 1.7 ? '11:00 PM'
    : curShot === 8 && t < S(8).at + 2.1 ? '11:59 PM'
    : t >= EV.midnight && t < EV.midnight + 1.8 ? '12:00 AM' : null;
  const chipAt = chip === '6:00 PM' ? EV.six : chip === '9:00 PM' ? EV.nine : chip === '11:00 PM' ? EV.eleven
    : chip === '11:59 PM' ? S(8).at : EV.midnight;

  return (
    <AbsoluteFill style={{backgroundColor: '#101c3a', fontFamily: 'Pop, sans-serif'}}>
      <ThreeScene />
      {dissolve && <ThreeScene forceShot={dissolve.shot} opacity={dissolve.opacity} />}
      <Audio src={staticFile('mix.wav')} />

      {t >= EV.match && (
        <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 46%, rgba(255,166,66,0.13) 0%, transparent 55%)', opacity: Math.min(1, (t - EV.match) / 1.2)}} />
      )}

      {chip && (
        <div style={{
          position: 'absolute', top: 148, left: 0, right: 0, display: 'flex', justifyContent: 'center',
          transform: `scale(${0.7 + 0.3 * spr(frame, Math.round(chipAt * FPS), 10, 210)})`,
        }}>
          <div style={{backgroundColor: '#0b0e18', border: '3px solid #e9c766', color: '#ffd94d', fontWeight: 900, fontSize: 52, padding: '9px 28px', borderRadius: 14, letterSpacing: 2}}>
            🕛 {chip}
          </div>
        </div>
      )}

      {(word || emmaLine) && !inEnd && (
        <div style={{
          position: 'absolute', left: 36, right: 36, top: 1395,
          display: 'flex', justifyContent: 'center',
          transform: `scale(${(0.78 + 0.22 * wordPop) * (isForever ? 1.12 : 1)}) translateY(${(1 - wordPop) * 18}px)`,
          opacity: Math.min(1, wordPop * 2.2),
        }}>
          <div style={{
            fontWeight: 900, fontSize: wSize, lineHeight: 1.1, textAlign: 'center',
            color: isForever ? '#ffd94d' : '#ffffff',
            WebkitTextStroke: `${Math.round(wSize * 0.085)}px #0a0a0f`, paintOrder: 'stroke fill',
            textShadow: '0 5px 0 rgba(0,0,0,0.92), 0 10px 28px rgba(0,0,0,0.75)',
          }}>{wordText}</div>
        </div>
      )}

      {inEnd && (
        <>
          <AbsoluteFill style={{backgroundColor: 'rgba(2,3,8,0.62)', opacity: Math.min(1, endIn * 1.5)}} />
          <div style={{
            position: 'absolute', left: 60, right: 60, top: 330, textAlign: 'center',
            transform: `scale(${0.82 + 0.18 * endIn})`, opacity: endIn,
          }}>
            <Img src={staticFile('coin.png')} style={{width: 330, height: 330, borderRadius: '50%', margin: '0 auto', display: 'block', boxShadow: '0 18px 60px rgba(0,0,0,0.65)'}} />
            <div style={{marginTop: 64, fontWeight: 900, fontSize: 74, lineHeight: 1.14, color: '#fff', WebkitTextStroke: '3px #05060a', paintOrder: 'stroke fill', textShadow: '0 6px 0 rgba(0,0,0,0.9), 0 12px 34px rgba(0,0,0,0.85)'}}>
              Some rules are <span style={{color: '#e9c766'}}>curses</span>.<br />
              Some people are the <span style={{color: '#e9c766'}}>cure</span>.
            </div>
            <div style={{marginTop: 58, fontWeight: 600, fontSize: 44, color: '#cfd8ff', textShadow: '0 3px 10px rgba(0,0,0,0.9)'}}>
              Every town has one rule.
            </div>
            <div style={{marginTop: 44, fontWeight: 900, fontSize: 36, color: '#e9c766', letterSpacing: 3, opacity: 0.9}}>
              ORDINANCE No. 13
            </div>
          </div>
        </>
      )}

      {dip > 0 && <AbsoluteFill style={{backgroundColor: '#000', opacity: dip, zIndex: 24}} />}
      <AbsoluteFill style={{backgroundColor: '#000', opacity: fadeOut, zIndex: 30}} />
    </AbsoluteFill>
  );
};
