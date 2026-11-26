import React from 'react';
import * as THREE from 'three';
import {
  AbsoluteFill, Audio, Easing, Img, interpolate, spring, staticFile,
  useCurrentFrame, useVideoConfig, delayRender, continueRender,
} from 'remotion';
import cues from './cues.json';
import {createR6Avatar, loadR6Assets, R6Avatar} from './r6/R6Avatar';
import {instantiateCast, CAST} from './r6/cast';

export const FPS = 30;
const W = 1080, H = 1920;
const clamp = {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'} as const;
const lin = (f: number, a: number, b: number, x = 0, y = 1, e = Easing.inOut(Easing.cubic)) =>
  interpolate(f, [a, b], [x, y], {...clamp, easing: e});
const spr = (frame: number, delay = 0, damping = 11, stiffness = 170) =>
  spring({frame: Math.max(0, frame - delay), fps: FPS, config: {damping, stiffness, mass: 0.7}});
const S = (i: number) => cues.segs[i];
const EV = cues.ev;
const HX = 100; // home x

const matCache = new Map<string, THREE.MeshLambertMaterial>();
const lam = (c: string) => {
  let m = matCache.get(c);
  if (!m) { m = new THREE.MeshLambertMaterial({color: c}); matCache.set(c, m); }
  return m;
};
const box = (w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) => {
  const ms = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lam(c));
  ms.position.set(x, y, z); return ms;
};
const cyl = (rt: number, rb: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 24) => {
  const ms = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), lam(c));
  ms.position.set(x, y, z); return ms;
};
const canvasTex = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d')!);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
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
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 40),
    new THREE.MeshLambertMaterial({map: faceTex}));
  face.position.z = 0.06; g.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, 0.09, 10, 40), lam('#7a4a21'));
  rim.position.z = 0.06; g.add(rim);
  const mkHand = (len: number, wdt: number, col: string) => {
    const geo = new THREE.BoxGeometry(wdt, len, 0.04); geo.translate(0, len / 2 - 0.08, 0);
    const m = new THREE.Mesh(geo, lam(col)); m.position.z = 0.13; g.add(m); return m;
  };
  const hourH = mkHand(r * 0.58, 0.11, '#2c2015');
  const minH = mkHand(r * 0.86, 0.08, '#2c2015');
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 12), lam('#b03a2e'));
  dot.position.z = 0.15; g.add(dot);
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
  g.add(cyl(1.05 * sc, 1.15 * sc, 0.12, '#e8e4da', 0, 0.06, 0));                    // piring
  g.add(cyl(0.88 * sc, 0.95 * sc, 0.62, '#f7e7ee', 0, 0.43, 0));                    // lapis bawah pink
  g.add(cyl(0.68 * sc, 0.74 * sc, 0.5, '#fff6ec', 0, 0.99, 0));                     // lapis atas krim
  g.add(cyl(0.7 * sc, 0.7 * sc, 0.09, '#e2603c', 0, 1.27, 0));                      // topping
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

// ---------- gelembung ucapan (sprite canvas) ----------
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
    c.beginPath(); // ekor gelembung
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

type Refs = {
  renderer: THREE.WebGLRenderer; scene: THREE.Scene; camera: THREE.PerspectiveCamera;
  amb: THREE.AmbientLight; sun: THREE.DirectionalLight; pend: THREE.PointLight; candle: THREE.PointLight;
  skyMat: THREE.MeshBasicMaterial; moonMat: THREE.MeshBasicMaterial;
  clockH: ReturnType<typeof buildClock>; clockB: ReturnType<typeof buildClock>;
  jimmy: R6Avatar; emma: R6Avatar; grace: R6Avatar; frank: R6Avatar;
  tomB: R6Avatar; kidB: R6Avatar; jimmyB: R6Avatar;
  cake: ReturnType<typeof buildCake>; door: THREE.Group; hat: THREE.Object3D; sign: THREE.Object3D;
  banner: THREE.Object3D;
  bubTom: THREE.Sprite; bubGrace: THREE.Sprite; bubJimmyB: THREE.Sprite;
  bubJ1: THREE.Sprite; bubJ2: THREE.Sprite; bubEmma: THREE.Sprite; bubJimmyBack: THREE.Sprite;
};

const buildScene = (canvas: HTMLCanvasElement, assets: Awaited<ReturnType<typeof loadR6Assets>>): Refs => {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
  renderer.setSize(W, H); renderer.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#0b0e1a');
  scene.fog = new THREE.Fog('#0b0e1a', 14, 44);
  const camera = new THREE.PerspectiveCamera(58, W / H, 0.1, 300);

  const amb = new THREE.AmbientLight('#ffe9c9', 1.45); scene.add(amb);
  const sun = new THREE.DirectionalLight('#ffe3b0', 1.15);
  sun.position.set(HX + 9, 12, 6); scene.add(sun);
  const pend = new THREE.PointLight('#ffd9a0', 95, 26, 1.6);
  pend.position.set(HX + 0.3, 4.7, 0.7); scene.add(pend);
  const candle = new THREE.PointLight('#ff9a3c', 0, 10, 1.7);
  candle.position.set(HX + 0.3, 3.6, 0.7); scene.add(candle);

  // ================= TOKO ROTI (x=0) =================
  const bak = new THREE.Group(); scene.add(bak);
  const woodTex = canvasTex(512, 512, (c) => {
    c.fillStyle = '#8a6844'; c.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 8; i++) {
      c.fillStyle = i % 2 ? '#93744c' : '#81603e'; c.fillRect(0, i * 64, 512, 62);
      c.strokeStyle = 'rgba(60,40,20,0.5)'; c.lineWidth = 3;
      for (let k = 0; k < 5; k++) {
        c.beginPath(); const y = i * 64 + 12 + k * 11;
        c.moveTo(0, y); c.bezierCurveTo(150, y + 4, 340, y - 4, 512, y); c.stroke();
      }
    }
  });
  woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping; woodTex.repeat.set(3, 3);
  const bakFloor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 12),
    new THREE.MeshLambertMaterial({map: woodTex}));
  bakFloor.position.set(0, -0.06, 1); bak.add(bakFloor);
  bak.add(box(17, 8, 0.3, '#7d6248', 0, 4, -3.4));
  bak.add(box(0.3, 8, 12, '#6b5138', -7.4, 4, 1));
  bak.add(box(0.3, 8, 12, '#6b5138', 7.4, 4, 1));
  // rak + kue pajangan
  bak.add(box(7.6, 0.16, 1.1, '#5a4030', -1, 3.1, -3.0));
  bak.add(box(7.6, 0.16, 1.1, '#5a4030', -1, 4.6, -3.0));
  const shelfCols = ['#f7e7ee', '#ffe9a8', '#d8ecff', '#e6ffd8', '#ffd8d8', '#fff6ec'];
  for (let i = 0; i < 6; i++) {
    const sx = -4 + (i % 3) * 2.6, sy = i < 3 ? 3.55 : 5.05;
    bak.add(cyl(0.52, 0.58, 0.42, shelfCols[i], sx, sy, -3.0, 18));
    bak.add(cyl(0.4, 0.44, 0.3, '#fff6ec', sx, sy + 0.36, -3.0, 18));
  }
  const signTex = canvasTex(1024, 220, (c) => {
    c.fillStyle = '#4a3220'; c.fillRect(0, 0, 1024, 220);
    c.strokeStyle = '#e9c766'; c.lineWidth = 8; c.strokeRect(14, 14, 996, 192);
    c.fillStyle = '#ffd98a'; c.font = '900 108px Georgia, serif'; c.textAlign = 'center';
    c.fillText("TOM'S BAKERY", 512, 148);
  });
  const bakSign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.4, 0.16),
    [lam('#151312'), lam('#151312'), lam('#151312'), lam('#151312'),
     new THREE.MeshLambertMaterial({map: signTex}), lam('#151312')]);
  bakSign.position.set(-1, 6.2, -3.15); bak.add(bakSign);
  // konter
  bak.add(box(7.4, 1.5, 1.3, '#5f4630', -0.6, 0.75, -0.7));
  bak.add(box(7.8, 0.16, 1.6, '#8a6844', -0.6, 1.58, -0.7));
  const bigCake = buildCake(true); bigCake.g.position.set(1.9, 1.66, -0.7); bak.add(bigCake.g);
  const clockB = buildClock(0.85); clockB.g.position.set(4.6, 4.5, -3.2); bak.add(clockB.g);
  bak.add(box(3.0, 2.6, 0.14, '#bfe0f2', -5.6, 4.3, -3.2)); // jendela toko
  bak.add(box(3.3, 0.24, 0.2, '#4a3826', -5.6, 5.7, -3.18));
  bak.add(box(3.3, 0.24, 0.2, '#4a3826', -5.6, 2.9, -3.18));

  // ================= RUMAH (x=HX) =================
  const home = new THREE.Group(); home.position.set(HX, 0, 0); scene.add(home);
  const homeFloor = new THREE.Mesh(new THREE.BoxGeometry(17, 0.12, 12),
    new THREE.MeshLambertMaterial({map: woodTex}));
  homeFloor.position.set(0, -0.06, 1); home.add(homeFloor);
  home.add(box(17, 8, 0.3, '#77603f', 0, 4, -3.4));
  home.add(box(0.3, 8, 12, '#5f4a30', -7.6, 4, 1));
  home.add(box(0.3, 8, 12, '#5f4a30', 7.6, 4, 1));
  home.add(box(6.4, 0.05, 4.4, '#a33f31', 0.3, 0.03, 1.6)); // karpet
  // jendela + langit (warna digerakkan waktu) + bulan
  const skyMat = new THREE.MeshBasicMaterial({color: '#9fd3ee'});
  const sky = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.8, 0.1), skyMat);
  sky.position.set(3.7, 4.3, -3.3); home.add(sky);
  const moonMat = new THREE.MeshBasicMaterial({color: '#eef2ff', transparent: true, opacity: 0});
  const moon = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), moonMat);
  moon.position.set(4.4, 5.1, -3.22); home.add(moon);
  home.add(box(3.7, 0.22, 0.2, '#4a3826', 3.7, 5.82, -3.18));
  home.add(box(3.7, 0.22, 0.2, '#4a3826', 3.7, 2.78, -3.18));
  home.add(box(0.22, 3.2, 0.2, '#4a3826', 1.78, 4.3, -3.18));
  home.add(box(0.22, 3.2, 0.2, '#4a3826', 5.62, 4.3, -3.18));
  home.add(box(0.13, 2.9, 0.14, '#4a3826', 3.7, 4.3, -3.18));
  // jam dinding + kalender
  const clockH = buildClock(1.05); clockH.g.position.set(-2.2, 4.5, -3.18); home.add(clockH.g);
  const calTex = canvasTex(360, 440, (c) => {
    c.fillStyle = '#f4efe2'; c.fillRect(0, 0, 360, 440);
    c.fillStyle = '#b03a2e'; c.fillRect(0, 0, 360, 74);
    c.fillStyle = '#fff'; c.font = '900 44px Arial'; c.textAlign = 'center';
    c.fillText('JUNE', 180, 52);
    c.fillStyle = '#4a4038';
    for (let r = 0; r < 5; r++) for (let col = 0; col < 7; col++) {
      c.font = '700 30px Arial'; c.fillText(String(r * 7 + col + 1), 32 + col * 50, 130 + r * 62);
    }
    c.strokeStyle = '#b03a2e'; c.lineWidth = 7;
    c.beginPath(); c.arc(32 + 2 * 50, 118 + 1 * 62, 27, 0, Math.PI * 2); c.stroke();
  });
  const cal = new THREE.Mesh(new THREE.BoxGeometry(1.7, 2.1, 0.08),
    [lam('#d8d2c2'), lam('#d8d2c2'), lam('#d8d2c2'), lam('#d8d2c2'),
     new THREE.MeshLambertMaterial({map: calTex}), lam('#d8d2c2')]);
  cal.position.set(-5.3, 3.8, -3.2); home.add(cal);
  // pintu (panel bisa membuka)
  home.add(box(2.3, 4.9, 0.24, '#4a3826', -6.6, 2.45, -3.25));
  const door = new THREE.Group(); door.position.set(-7.55, 0, -3.1); home.add(door);
  const doorPanel = box(1.85, 4.5, 0.14, '#6e4f2e', 0.93, 2.25, 0); door.add(doorPanel);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), lam('#c9a227'));
  knob.position.set(1.62, 2.2, 0.14); door.add(knob);
  // bunting segitiga
  const buntCols = ['#e2603c', '#ffc93c', '#3fa7d6', '#6e8f63', '#e88bb0'];
  for (let i = 0; i < 11; i++) {
    const bx = -6.4 + i * 1.28, by = 6.35 - Math.sin((i / 10) * Math.PI) * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-0.5, 0); shape.lineTo(0.5, 0); shape.lineTo(0, -0.85); shape.closePath();
    const flag = new THREE.Mesh(new THREE.ShapeGeometry(shape),
      new THREE.MeshLambertMaterial({color: buntCols[i % 5], side: THREE.DoubleSide}));
    flag.position.set(bx, by, -3.05); home.add(flag);
  }
  // banner HAPPY BIRTHDAY (miring, satu sisi jatuh — detail sedih)
  const banTex = canvasTex(1400, 260, (c) => {
    c.fillStyle = '#f7ead2'; c.fillRect(0, 0, 1400, 260);
    c.strokeStyle = '#b03a2e'; c.lineWidth = 10; c.strokeRect(12, 12, 1376, 236);
    c.fillStyle = '#b03a2e'; c.font = '900 128px Poppins, Arial'; c.textAlign = 'center';
    c.fillText('HAPPY BIRTHDAY', 700, 168);
  });
  const banner = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.25, 0.06),
    [lam('#e8dcc2'), lam('#e8dcc2'), lam('#e8dcc2'), lam('#e8dcc2'),
     new THREE.MeshLambertMaterial({map: banTex}), lam('#e8dcc2')]);
  banner.position.set(0.4, 5.35, -3.12); banner.rotation.z = -0.055; banner.visible = false;
  home.add(banner);
  // balon sudut
  const balCols = ['#e88bb0', '#ffc93c', '#f4f1e9'];
  const balloons = new THREE.Group(); balloons.position.set(6.5, 0, -2.3); home.add(balloons);
  balCols.forEach((col, i) => {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.44, 16, 16), lam(col));
    b.position.set((i - 1) * 0.55, 3.1 + (i % 2) * 0.35, (i % 2) * 0.3);
    b.scale.y = 1.15; balloons.add(b);
    balloons.add(cyl(0.016, 0.016, 2.2, '#cccccc', (i - 1) * 0.55, 1.6, (i % 2) * 0.3, 6));
  });
  // meja + kursi
  home.add(box(4.6, 0.16, 2.3, '#6e4f2e', 0.3, 1.5, 0.7));
  for (const [lx, lz] of [[-1.9, -0.3], [2.5, -0.3], [-1.9, 1.7], [2.5, 1.7]])
    home.add(box(0.16, 1.5, 0.16, '#54391f', lx, 0.75, lz));
  const mkChair = (x: number, z: number, ry: number) => {
    const ch = new THREE.Group(); ch.position.set(x, 0, z); ch.rotation.y = ry;
    ch.add(box(1.15, 0.12, 1.15, '#6e4f2e', 0, 1.0, 0));
    ch.add(box(1.15, 1.5, 0.12, '#6e4f2e', 0, 1.8, -0.52));
    for (const [lx, lz] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]])
      ch.add(box(0.11, 1.0, 0.11, '#54391f', lx, 0.5, lz));
    home.add(ch); return ch;
  };
  mkChair(1.35, 2.5, Math.PI); mkChair(0.9, -1.25, 0); mkChair(-2.85, 0.7, Math.PI / 2);
  // tanaman (sudut jauh, di luar semua jalur jalan & posisi karakter)
  home.add(cyl(0.42, 0.34, 0.6, '#a3542e', -6.95, 0.3, -2.55, 14));
  const plant = new THREE.Group(); plant.position.set(-6.95, 0.6, -2.55); home.add(plant);
  for (let i = 0; i < 5; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.15, 8), lam('#4e7a3a'));
    const a = (i / 5) * Math.PI * 2;
    leaf.position.set(Math.cos(a) * 0.2, 0.55, Math.sin(a) * 0.2);
    leaf.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4);
    plant.add(leaf);
  }
  // lampu gantung + lukisan
  home.add(cyl(0.03, 0.03, 1.6, '#2c2015', 0.3, 7.2, 0.7, 8));
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.85, 0.7, 20, 1, true), lam('#c96f2e'));
  shade.position.set(0.3, 6.3, 0.7); home.add(shade);
  home.add(box(1.7, 2.1, 0.05, '#4a3826', 6.3, 4.2, -3.26));
  home.add(box(1.5, 1.9, 0.09, '#31435f', 6.3, 4.2, -3.2));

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
  kidB.group.position.set(-1.1, 0, 1.0); kidB.group.rotation.y = Math.PI; scene.add(kidB.group);
  const jimmyB = createR6Avatar(assets, CAST.jimmy.spec);
  jimmyB.group.position.set(0.95, 0, 1.15); jimmyB.group.rotation.y = Math.PI - 0.3; scene.add(jimmyB.group);

  // kue utama
  const cake = buildCake(false); cake.g.position.set(HX + 0.9, 1.58, 0.7); scene.add(cake.g);
  // topi pesta (di kepala Jimmy, tampil hanya shot sarapan)
  const hatTex = canvasTex(256, 256, (c) => {
    const cols = ['#e2603c', '#ffc93c', '#3fa7d6', '#6e8f63'];
    for (let i = 0; i < 8; i++) { c.fillStyle = cols[i % 4]; c.fillRect(0, i * 32, 256, 32); }
  });
  const hat = new THREE.Group();
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.95, 18),
    new THREE.MeshLambertMaterial({map: hatTex}));
  cone.position.y = 0.47; hat.add(cone);
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), lam('#ffffff'));
  pom.position.y = 0.98; hat.add(pom);
  hat.position.set(0, 0.98, 0); hat.visible = false;
  jimmy.head.add(hat);
  // papan kertas "PLEASE"
  const signTex2 = canvasTex(512, 340, (c) => {
    c.fillStyle = '#f8f5ec'; c.fillRect(0, 0, 512, 340);
    c.strokeStyle = '#999'; c.lineWidth = 4; c.strokeRect(8, 8, 496, 324);
    c.fillStyle = '#333'; c.font = '900 118px Poppins, Arial'; c.textAlign = 'center';
    c.fillText('PLEASE', 256, 205);
  });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.9, 0.04),
    [lam('#e8e4da'), lam('#e8e4da'), lam('#e8e4da'), lam('#e8e4da'),
     new THREE.MeshLambertMaterial({map: signTex2}), lam('#e8e4da')]);
  sign.visible = false; scene.add(sign);

  // gelembung ucapan
  const bubTom = buildBubble('Happy Birthday, Lily!'); scene.add(bubTom);
  const bubGrace = buildBubble('Later, sweetie. I promise.'); scene.add(bubGrace);
  const bubJimmyB = buildBubble('That one, please.'); scene.add(bubJimmyB);
  const bubJ1 = buildBubble('Hello...?'); scene.add(bubJ1);
  const bubJ2 = buildBubble('mom?'); scene.add(bubJ2);
  const bubEmma = buildBubble('Happy birthday, Jimmy.', '#8a5a1e'); scene.add(bubEmma);
  const bubJimmyBack = buildBubble('...Emma.', '#8a5a1e'); scene.add(bubJimmyBack);

  return {renderer, scene, camera, amb, sun, pend, candle, skyMat, moonMat, clockH, clockB,
    jimmy, emma, grace, frank, tomB, kidB, jimmyB, cake, door, hat, sign, banner,
    bubTom, bubGrace, bubJimmyB, bubJ1, bubJ2, bubEmma, bubJimmyBack};
};

// ---------- waktu jam cerita (jam desimal) dari cues ----------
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
  [0, '#ffe9c9', 1.45, 95, 1.15],
  [S(5).at, '#ffdcb0', 1.30, 88, 0.85],
  [EV.six, '#f4c48d', 1.10, 80, 0.45],
  [EV.nine, '#d8b28c', 0.88, 58, 0.18],
  [EV.eleven, '#93a0cc', 0.62, 46, 0.06],
  [EV.light_off - 0.12, '#93a0cc', 0.62, 46, 0.06],
  [EV.light_off + 0.06, '#5d6ca8', 0.33, 0, 0.03],
  [EV.match, '#6d76b0', 0.40, 0, 0.03],
  [EV.voice_back, '#a898c0', 0.55, 26, 0.05],
  [EV.voice_back + 1.8, '#ffe2b8', 0.82, 60, 0.3],
  [cues.dur, '#ffe2b8', 0.82, 60, 0.3],
];
const skyKeys: [number, string][] = [
  [0, '#9fd3ee'], [S(5).at, '#f7b267'], [EV.six, '#e2703a'], [EV.nine, '#2c3a63'],
  [EV.eleven, '#101c3a'], [cues.dur, '#101c3a'],
];
const lerpCol = (a: string, b: string, k: number) => new THREE.Color(a).lerp(new THREE.Color(b), k);
function keyLerp<K extends unknown[]>(keys: K[], t: number): {a: K; b: K; k: number} {
  for (let i = 0; i < keys.length - 1; i++) {
    const t0 = keys[i][0] as number, t1 = keys[i + 1][0] as number;
    if (t >= t0 && t <= t1) return {a: keys[i], b: keys[i + 1], k: (t - t0) / Math.max(0.01, t1 - t0)};
  }
  return {a: keys[keys.length - 1], b: keys[keys.length - 1], k: 0};
}

const updateScene = (r: Refs, frame: number, forceShot?: number) => {
  const t = frame / FPS;
  // tahan shot terakhir yang sudah mulai (celah antar segmen VO = tahan shot
  // sebelumnya; fallback lama ke shot terakhir bikin scene kosong = blip)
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

  // visibilitas set & karakter
  const inBakery = shot === 0 || shot === 4;
  r.tomB.group.visible = inBakery;
  r.kidB.group.visible = shot === 0;
  r.jimmyB.group.visible = shot === 4;
  const inHome = !inBakery && shot !== 11;
  r.jimmy.group.visible = inHome;
  r.grace.group.visible = inHome && (shot === 1 || shot === 2 || shot === 3 || shot === 7);
  r.frank.group.visible = inHome && (shot === 1 || shot === 2 || shot === 3);
  r.emma.group.visible = shot === 9 || shot === 10;
  r.cake.g.visible = shot >= 5 && shot <= 10;
  r.banner.visible = shot >= 5 && shot <= 10;
  r.hat.visible = shot === 3;

  // reset pose dasar
  for (const av of [r.jimmy, r.emma, r.grace, r.frank, r.tomB, r.kidB, r.jimmyB]) {
    still(av); av.group.position.y = 0; av.rig.position.y = 0;
    av.head.rotation.set(0, 0, 0);
  }
  r.jimmy.group.position.set(HX + 1.8, 0, -0.5); r.jimmy.group.rotation.y = -0.35;
  r.grace.group.position.set(HX - 3, 0, 0.6); r.grace.group.rotation.y = 0.8;
  r.frank.group.position.set(HX - 4.7, 0, -1.6); r.frank.group.rotation.y = Math.PI + 0.25;
  r.sign.visible = false;
  for (const b of [r.bubTom, r.bubGrace, r.bubJimmyB, r.bubJ1, r.bubJ2, r.bubEmma, r.bubJimmyBack])
    b.visible = false;
  const showBub = (b: THREE.Sprite, av: R6Avatar, at: number, dur: number, lvl: number, wob = 0) => {
    if (t < at || t > at + dur) return;
    const popIn = spr(frame, Math.round(at * FPS), 10, 220);
    const fade = Math.min(1, (at + dur - t) / 0.3);
    const s = lvl * popIn * Math.min(1, fade + 0.25);
    b.visible = s > 0.02;
    b.position.set(av.group.position.x, av.group.position.y + 3.15 * (av.group.scale.x || 1) + 0.6, av.group.position.z);
    b.scale.set(3.9 * s, 1.95 * s, 1);
    b.material.rotation = wob ? Math.sin(frame * 0.5) * 0.02 * wob : 0;
    b.material.opacity = Math.min(1, s * 1.6);
  };

  // jam cerita di kedua dinding
  const ct = clockAt(t);
  r.clockH.setTime(ct); r.clockB.setTime(ct);

  // cahaya dari kunci
  const lk = keyLerp(lightKeys, t);
  r.amb.color.copy(lerpCol(lk.a[1], lk.b[1], lk.k));
  r.amb.intensity = lk.a[2] + (lk.b[2] - lk.a[2]) * lk.k;
  r.pend.intensity = lk.a[3] + (lk.b[3] - lk.a[3]) * lk.k;
  r.sun.intensity = lk.a[4] + (lk.b[4] - lk.a[4]) * lk.k;
  const sk = keyLerp(skyKeys, t);
  r.skyMat.color.copy(lerpCol(sk.a[1], sk.b[1], sk.k));
  r.moonMat.opacity = lin(frame, Math.round(EV.nine * FPS), Math.round(EV.eleven * FPS), 0, 0.95, Easing.linear);
  // lilin: nyala dari match, flicker halus
  const candleOn = t >= EV.match;
  for (const fl of r.cake.flames) fl.visible = candleOn;
  r.candle.intensity = candleOn ? 24 + Math.sin(frame * 0.9) * 3 + Math.sin(frame * 0.53) * 2 : 0;
  r.candle.position.set(r.cake.g.position.x, r.cake.g.position.y + 2.1, r.cake.g.position.z);

  // posisi kue per shot (montase: geser kanan; near-miss: versi kecil di tangan Jimmy)
  if (shot === 7) { r.cake.g.position.set(HX - 4.95, 1.45, 0.1); r.cake.g.scale.setScalar(0.62); }
  else { r.cake.g.position.set(HX + 0.9, 1.58, 0.7); r.cake.g.scale.setScalar(1); }
  r.door.rotation.y = 0;

  if (shot === 0) {
    // TOKO ROTI: Tom mengucapkan selamat ke Lily
    cam([2.6, 3.5, 9.6], [2.2, 3.25, 8.2], [0.2, 2.5, -1.2], [0.1, 2.5, -1.4]);
    r.tomB.armR.rotation.x = -0.7 + Math.sin(frame * 0.06) * 0.06;
    r.tomB.armL.rotation.x = -0.7 - Math.sin(frame * 0.06) * 0.06;
    r.tomB.setFace('joyful');
    r.kidB.armL.rotation.x = -2.6; r.kidB.armR.rotation.x = -2.6;
    r.kidB.rig.position.y = Math.abs(Math.sin(frame * 0.18)) * 0.07;
    showBub(r.bubTom, r.tomB, S(0).at + 1.5, 3.4, 0.9);
    breathe(r.tomB, 0); breathe(r.kidB, 2);
  } else if (shot === 1) {
    // PAGI: Jimmy berdiri di depan meja (BUKAN di dalam meja), penuh harap
    cam([HX + 5.4, 3.2, 6.6], [HX + 5.0, 3.05, 5.6], [HX + 2.75, 2.3, 1.7], [HX + 2.75, 2.3, 1.7], 0.03);
    r.jimmy.group.position.set(HX + 2.9, 0, 2.75); r.jimmy.group.rotation.y = 0.5;
    r.jimmy.setFace('animeHopeful');
    r.jimmy.head.rotation.y = Math.sin(frame * 0.02) * 0.14;
    r.jimmy.armL.rotation.x = -0.25; r.jimmy.armR.rotation.x = -0.25;
    breathe(r.jimmy, 1); breathe(r.grace, 2); breathe(r.frank, 3);
    r.frank.head.rotation.x = 0.3;
    r.frank.armR.rotation.x = -1.15;
  } else if (shot === 2) {
    // Grace buru-buru lewat DI DEPAN kursi (jalur z=3.3 bersih dari meja/kursi);
    // kamera menggeser mengikuti dia; Frank menatap kalender
    cam([HX + 4.2, 3.6, 7.6], [HX + 3.4, 3.4, 6.6], [HX - 2.2, 2.4, -0.6], [HX - 0.6, 2.4, -0.9], 0.025);
    const gFrom = S(2).at, gTo = S(2).at + 3.4;
    const gp = Math.min(1, Math.max(0, (t - gFrom) / (gTo - gFrom)));
    r.grace.group.position.x = HX - 6.2 + gp * 6.4;
    r.grace.group.position.z = 3.3; r.grace.group.rotation.y = Math.PI / 2 - 0.2;
    if (gp > 0.02 && gp < 0.98) walk(r.grace, 0.55); else breathe(r.grace, 2);
    showBub(r.bubGrace, r.grace, S(2).at + 2.6, 2.2, 0.85);
    r.frank.head.rotation.x = 0.28;
    r.frank.armR.rotation.x = -1.15 + Math.sin(frame * 0.05) * 0.05;
    r.jimmy.group.position.set(HX + 1.9, 0, -1.15); r.jimmy.group.rotation.y = -0.3;
    r.jimmy.setFace('animeHopeful');
    r.jimmy.head.rotation.y = -0.4 + Math.sin(frame * 0.03) * 0.05;
    breathe(r.jimmy, 0);
  } else if (shot === 3) {
    // SARAPAN: ortu duduk DI KURSI yang benar (badan di luar slab meja, lutut di
    // bawah meja); Jimmy berdiri di sisi jauh meja pakai topi pesta
    cam([HX + 2.2, 3.9, 7.4], [HX + 1.9, 3.7, 6.4], [HX - 0.3, 2.15, 0.0], [HX - 0.3, 2.15, 0.0], 0.03);
    r.jimmy.group.position.set(HX - 1.5, 0, -1.55); r.jimmy.group.rotation.y = 0.2;
    r.jimmy.setFace(t < seg.from + S(3).dur * 0.55 ? 'animeHopeful' : 'animeSad');
    r.grace.group.position.set(HX + 0.9, 0, -1.25); r.grace.group.rotation.y = 0.05;
    sitPose(r.grace); r.grace.head.rotation.x = 0.42;
    r.frank.group.position.set(HX + 1.35, 0, 2.5); r.frank.group.rotation.y = Math.PI;
    sitPose(r.frank); r.frank.head.rotation.x = 0.42;
    breathe(r.jimmy, 1);
  } else if (shot === 4) {
    // TOKO ROTI: Jimmy menunjuk kue terbesar; Tom menjualnya
    cam([1.9, 3.1, 6.6], [1.65, 3.0, 5.7], [0.2, 2.6, -1.3], [0.1, 2.6, -1.4]);
    r.jimmyB.armR.rotation.x = -1.9;
    r.jimmyB.head.rotation.y = 0.2;
    r.tomB.armL.rotation.x = -0.45; r.tomB.armR.rotation.x = -0.45;
    r.tomB.head.rotation.z = 0.06;
    r.tomB.setFace('joyful');
    showBub(r.bubJimmyB, r.jimmyB, S(4).at + 1.1, 2.4, 0.88);
    breathe(r.jimmyB, 1); breathe(r.tomB, 0);
  } else if (shot === 5) {
    // MENUNGGU: Jimmy duduk di kursi depan meja, kue di hadapannya, sore menguning
    cam([HX + 3.6, 3.2, 6.3], [HX + 3.2, 3.05, 5.3], [HX + 0.9, 2.4, 0.9], [HX + 0.9, 2.4, 0.9], 0.03);
    r.jimmy.group.position.set(HX + 1.35, 0, 2.5); r.jimmy.group.rotation.y = Math.PI;
    sitPose(r.jimmy, 1.06);
    r.jimmy.setFace('animeSad');
    r.jimmy.head.rotation.x = 0.22;
    r.jimmy.head.rotation.y = Math.sin(frame * 0.016) * 0.2;
    breathe(r.jimmy, 0);
  } else if (shot === 6) {
    // MONTASE JAM: 18.00 serak, 21.00 bisik, 23.00 hilang — Jimmy berdiri di
    // depan meja menatap jam dinding (tidak lagi di dalam meja)
    cam([HX + 0.6, 3.1, 5.6], [HX + 0.3, 3.0, 4.8], [HX - 1.35, 2.6, 0.8], [HX - 1.35, 2.6, 0.8], 0.04);
    r.jimmy.group.position.set(HX - 1.35, 0, 2.62); r.jimmy.group.rotation.y = -0.15;
    r.jimmy.setFace(t < EV.eleven ? 'animeSad' : 'animeCrying');
    if (t < EV.eleven) r.jimmy.armR.rotation.x = -0.5 + Math.sin(frame * 0.05) * 0.05;
    showBub(r.bubJ1, r.jimmy, EV.six + 0.25, EV.nine - EV.six - 0.4, 0.8, 1);
    showBub(r.bubJ2, r.jimmy, EV.nine + 0.25, EV.eleven - EV.nine - 0.4, 0.5, 0);
    if (t >= EV.sign) {
      r.sign.visible = true;
      const sp2 = spr(frame, Math.round(EV.sign * FPS), 10, 200);
      r.sign.position.set(HX - 1.2, 1.5 + 0.35 * sp2, 1.8);
      r.sign.rotation.x = -0.12;
      r.jimmy.armL.rotation.x = -1.15; r.jimmy.armR.rotation.x = -1.15;
    }
    breathe(r.jimmy, 2);
  } else if (shot === 7) {
    // NEAR-MISS 23.30: close-up — Jimmy memegang kue di kedua tangan setinggi
    // dada (posisi kue diselaraskan ke tangan), Grace di dekat pintu
    cam([HX - 2.3, 3.0, 4.8], [HX - 2.5, 2.9, 4.1], [HX - 4.9, 2.1, -0.2], [HX - 4.9, 2.1, -0.2], 0.045);
    r.jimmy.group.position.set(HX - 4.4, 0, -0.7); r.jimmy.group.rotation.y = -0.6;
    r.jimmy.setFace('animeCrying');
    r.jimmy.armL.rotation.x = -1.25; r.jimmy.armR.rotation.x = -1.25;
    r.jimmy.rig.position.y = Math.sin(frame * 0.4) * 0.008;
    r.grace.group.position.set(HX - 5.7, 0, -1.2); r.grace.group.rotation.y = 0.85;
    r.grace.setFace('worried');
    r.grace.head.rotation.x = 0.18;
    const turnAt = EV.light_off - 0.85;
    if (t >= turnAt) {
      const tp = Math.min(1, (t - turnAt) / 0.8);
      r.grace.group.rotation.y = 0.85 - tp * 1.5;
      r.grace.group.position.x = HX - 5.7 - tp * 0.9;
    }
    breathe(r.jimmy, 1);
  } else if (shot === 8) {
    // 23.59: dapur gelap, Jimmy sendiri di kursi yang sama (kontinuitas shot 5)
    cam([HX + 3.4, 2.9, 6.2], [HX + 3.0, 2.8, 5.2], [HX + 0.9, 2.1, 1.2], [HX + 0.9, 2.1, 1.2], 0.035);
    r.jimmy.group.position.set(HX + 1.35, 0, 2.5); r.jimmy.group.rotation.y = Math.PI;
    sitPose(r.jimmy, 1.06);
    r.jimmy.setFace('animeCrying');
    r.jimmy.head.rotation.x = 0.38;
    r.jimmy.armL.rotation.x = -0.55; r.jimmy.armR.rotation.x = -0.55;
    r.jimmy.rig.position.y = Math.sin(frame * 0.045) * 0.012;
  } else if (shot === 9 || shot === 10) {
    // PAYOFF: Emma + lilin; tengah malam suara Jimmy kembali
    const close = shot === 10;
    // shot/reverse-shot: shot 9 dari belakang Jimmy ke Emma di seberang meja
    // (wajah Emma + lilin terlihat); shot 10 kamera berbalik dari belakang Emma
    // ke wajah Jimmy saat suaranya kembali
    if (!close) cam([HX + 2.4, 3.6, 6.6], [HX + 2.1, 3.4, 5.7], [HX + 0.45, 2.35, 0.1], [HX + 0.45, 2.35, 0.1], 0.045);
    else cam([HX + 2.5, 3.5, -2.5], [HX + 2.3, 3.35, -2.6], [HX + 1.35, 2.3, 2.3], [HX + 1.35, 2.3, 2.3], 0.045);
    r.jimmy.group.position.set(HX + 1.35, 0, 2.5);
    r.jimmy.group.rotation.y = close ? Math.PI + 0.25 : Math.PI;
    if (t < EV.voice_back) sitPose(r.jimmy, 1.06);
    else r.jimmy.group.position.y = 0.35 * spr(frame, Math.round(EV.voice_back * FPS), 12, 170);
    r.jimmy.setFace(t < EV.voice_back + 0.35 ? 'animeCrying' : 'animeHappy');
    r.jimmy.head.rotation.x = t < EV.voice_back ? 0.3 : 0.05;
    r.emma.group.position.set(HX - 0.55, 0, -1.3); r.emma.group.rotation.y = 0.45;
    r.emma.setFace(t < EV.wish ? 'animeSoft' : 'animeGentle');
    r.emma.armR.rotation.x = -0.95;
    r.emma.armL.rotation.x = -0.3;
    showBub(r.bubEmma, r.emma, EV.wish, 3.4, 0.78);
    showBub(r.bubJimmyBack, r.jimmy, EV.voice_back + 0.3, 3.2, 0.8);
    breathe(r.emma, 1); breathe(r.jimmy, 2);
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
  const [handle] = React.useState(() => delayRender('three-r6-bday'));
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

const capStyle: React.CSSProperties = {
  fontWeight: 900, fontSize: 57, lineHeight: 1.16, textAlign: 'center', color: '#fff',
  WebkitTextStroke: '2.5px #0a0a0f', paintOrder: 'stroke fill',
  textShadow: '0 4px 0 rgba(5,5,10,0.9), 0 8px 26px rgba(0,0,0,0.8)',
};

export const Main: React.FC = () => {
  useFonts();
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const t = frame / fps;
  const sub = cues.subtitles.find((x) => t >= x.start && t < x.end);
  let curSeg = cues.shots[0];
  for (const s of cues.shots) if (t >= s.from) curSeg = s;
  const curShot = curSeg.shot;
  // transisi sinematik: dissolve untuk potongan satu ruangan, dip-to-black
  // untuk lompatan lokasi/waktu (menutup potongan tepat di titik hitam)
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
  const inShot0 = curShot === 0;
  const inEnd = curShot === 11;
  const capTop = (curShot === 7 || curShot === 9 || curShot === 10) ? 1120 : 1190;
  const subPop = sub ? spr(frame, Math.round(sub.start * fps), 12, 230) : 0;
  const fadeOut = lin(frame, cues.frames - 12, cues.frames);
  const endIn = inEnd ? spr(frame, Math.round(cues.shots[cues.shots.length - 1].from * FPS), 12, 150) : 0;

  const chip = t >= EV.six && t < EV.six + 1.7 ? '6:00 PM'
    : t >= EV.nine && t < EV.nine + 1.7 ? '9:00 PM'
    : t >= EV.eleven && t < EV.eleven + 1.7 ? '11:00 PM'
    : curShot === 8 && t < S(8).at + 2.1 ? '11:59 PM'
    : t >= EV.midnight && t < EV.midnight + 1.8 ? '12:00 AM' : null;
  const chipAt = chip === '6:00 PM' ? EV.six : chip === '9:00 PM' ? EV.nine : chip === '11:00 PM' ? EV.eleven
    : chip === '11:59 PM' ? S(8).at : EV.midnight;

  const ruleWords = 'IN THIS TOWN, IF NOBODY WISHES YOU HAPPY BIRTHDAY BEFORE MIDNIGHT, YOU LOSE YOUR VOICE. FOREVER.'.split(' ');
  const hot = (w: string) => ['MIDNIGHT,', 'VOICE.', 'FOREVER.'].includes(w);

  return (
    <AbsoluteFill style={{backgroundColor: '#0b0e1a', fontFamily: 'Pop, sans-serif'}}>
      <ThreeScene />
      {dissolve && <ThreeScene forceShot={dissolve.shot} opacity={dissolve.opacity} />}
      <Audio src={staticFile('mix.wav')} />

      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(3,4,10,0.30) 0%, transparent 22%, transparent 78%, rgba(3,4,10,0.42) 100%)'}} />
      {t >= EV.match && (
        <AbsoluteFill style={{background: 'radial-gradient(ellipse at 50% 46%, rgba(255,166,66,0.20) 0%, transparent 55%)', opacity: Math.min(1, (t - EV.match) / 1.2)}} />
      )}

      {!inShot0 && !inEnd && (
        <div style={{position: 'absolute', top: 46, right: 44, fontWeight: 900, fontSize: 30, color: '#e9c766', opacity: 0.55, letterSpacing: 1}}>
          ORDINANCE No. 13
        </div>
      )}

      {inShot0 && (
        <div style={{position: 'absolute', left: 54, right: 54, top: 205, display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 18px'}}>
          {ruleWords.map((w, i) => {
            const p = spr(frame, 2 + i * 2, 10, 200);
            return (
              <span key={i} style={{overflow: 'hidden', paddingBottom: 9, display: 'inline-block'}}>
                <span style={{
                  display: 'inline-block', fontWeight: 900, fontSize: 58, lineHeight: 1.05,
                  color: hot(w) ? '#e9c766' : '#fff', WebkitTextStroke: '3px #05060a', paintOrder: 'stroke fill',
                  textShadow: '0 5px 0 rgba(0,0,0,0.85), 0 10px 30px rgba(0,0,0,0.8)',
                  transform: `translateY(${(1 - p) * 112}%) rotate(${(1 - p) * 5}deg)`,
                }}>{w}</span>
              </span>
            );
          })}
        </div>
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

      {sub && !inShot0 && !inEnd && (
        <div style={{
          position: 'absolute', left: 48, right: 48, top: capTop,
          display: 'flex', justifyContent: 'center',
          transform: `scale(${0.86 + 0.14 * subPop}) translateY(${(1 - subPop) * 26}px)`, opacity: subPop,
        }}>
          <div style={capStyle}>{sub.text}</div>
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
