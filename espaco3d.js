/* Essência — visualizador 3D com medidas (espaco-3d.html)
   Unidade: metro. Medidas do plano de negócios, da pesquisa de preços e da ABNT NBR 9050.
   O desenho da loja é uma proposta ilustrativa. */
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";

const $ = (id) => document.getElementById(id);
const stage = $("stage"), canvas = $("v3d"), labelsBox = $("labels"), info = $("info");
const calmo = () => document.body.classList.contains("focus-mode") || matchMedia("(prefers-reduced-motion: reduce)").matches;

const COR = {
  verde: 0x1d7247, verdeEsc: 0x10372a, azul: 0x0b5fb0, vermelho: 0xc8402f, amarelo: 0xf2b632,
  roxo: 0x744a91, creme: 0xf4ecd9, parede: 0xf2e4cc, inox: 0xb9c2c0, kraft: 0xc99a63, madeira: 0xd7b98a
};
const hex = (n) => "#" + n.toString(16).padStart(6, "0");

// ---------- Renderizadores ----------
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
} catch (e) {
  $("loading").hidden = true;
  $("fallback").hidden = false;
}
const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.style.position = "absolute";
labelRenderer.domElement.style.inset = "0";
labelsBox.appendChild(labelRenderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
let controls, composer = null, gtao = null;
// Fundo da cena: o mesmo creme da página (no alto contraste, quase preto).
// O fundo passa pela mesma correção de cor (ACES) da cena, que escurece e acinzenta o creme.
// Por isso o valor é dado já "claro demais", em cor linear: depois da correção ele volta ao creme da página.
const fundo = () => { scene.background = document.body.classList.contains("high-contrast") ? new THREE.Color(0x111111) : new THREE.Color().setRGB(1.62, 1.44, 1.12, THREE.LinearSRGBColorSpace); };

if (renderer) {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.92;

  // Luz de ambiente: uma sala neutra refletida em todos os materiais. É o que tira o aspecto "chapado".
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(renderer), 0.04).texture;
  pmrem.dispose();
  fundo();

  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI * 0.48;
  controls.autoRotateSpeed = 0.6;

  // Luz quente, como fim de tarde entrando pela fachada: céu creme, chão de madeira.
  scene.add(new THREE.HemisphereLight(0xfff4e0, 0x7a5a3a, 0.3));
  var sol = new THREE.DirectionalLight(0xffd9a6, 2.9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(2048, 2048);
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  sol.shadow.radius = 5;
  scene.add(sol, sol.target);

  // Oclusão de ambiente (GTAO): escurece onde as peças se encontram. É o que o olho lê como profundidade.
  // Se a placa de vídeo não aguentar, o 3D continua sem ela.
  try {
    composer = new EffectComposer(renderer);
    composer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    composer.addPass(new RenderPass(scene, camera));
    gtao = new GTAOPass(scene, camera, 512, 512);
    gtao.blendIntensity = 1.0;
    composer.addPass(gtao);
    composer.addPass(new OutputPass());
  } catch (e) { composer = null; gtao = null; }
}

// ---------- Ajudantes de geometria ----------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial(color === COR.inox ? { color: 0xc9d0d2, roughness: 0.32, metalness: 0.75, ...extra } : { color, roughness: 0.75, metalness: 0.02, ...extra });
function bloco(w, h, d, color, x, z, y = 0, r = null) {
  const raio = r ?? Math.min(w, h, d) * 0.12;
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, raio), mat(color));
  m.position.set(x, y + h / 2, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
// caixa a partir dos limites [x1,x2] e [z1,z2]
const caixaXZ = (x1, x2, z1, z2, h, color, y = 0, r) => bloco(x2 - x1, h, z2 - z1, color, (x1 + x2) / 2, (z1 + z2) / 2, y, r);

function rotulo(texto, classe, pos, grupo) {
  const el = document.createElement("div");
  el.className = "lbl " + classe;
  el.textContent = texto;
  const o = new CSS2DObject(el);
  o.position.copy(pos);
  grupo.add(o);
  return o;
}

const linhaMat = new THREE.LineBasicMaterial({ color: COR.verdeEsc });
function cota(a, b, texto, grupo, { tique = 0.08, azul = false } = {}) {
  const g = new THREE.Group();
  g.userData.dim = true;
  const pts = [a, b];
  const dir = new THREE.Vector3().subVectors(b, a).normalize();
  const perp = Math.abs(dir.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const t = perp.multiplyScalar(tique / 2);
  g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), linhaMat));
  [a, b].forEach((p) => g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([p.clone().sub(t), p.clone().add(t)]), linhaMat)));
  rotulo(texto, "dim" + (azul ? " blue" : ""), a.clone().add(b).multiplyScalar(0.5), g);
  grupo.add(g);
  return g;
}
const nota = (texto, pos, grupo) => { const o = rotulo(texto, "note", pos, grupo); o.userData.dim = true; return o; };

// Sorteio previsível: a mesma textura sai igual a cada visita.
const sorteio = (semente) => () => ((semente = (semente * 16807) % 2147483647) - 1) / 2147483646;
const texturaCanvas = (cv, rep = true) => {
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
};
function texturaPiso(c1, c2, n = 8) {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const x = cv.getContext("2d"), s = 512 / n, r = sorteio(7);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    x.fillStyle = (i + j) % 2 ? c1 : c2; x.fillRect(i * s, j * s, s, s);
    x.fillStyle = `rgba(${r() > 0.5 ? "255,255,255" : "60,40,20"},${(r() * 0.07).toFixed(3)})`; x.fillRect(i * s, j * s, s, s);
    for (let k = 0; k < 40; k++) { x.fillStyle = `rgba(90,70,40,${(r() * 0.05).toFixed(3)})`; x.fillRect(i * s + r() * s, j * s + r() * s, 2, 2); }
  }
  x.strokeStyle = "rgba(80,60,35,0.22)"; x.lineWidth = 3;
  for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, 512); x.moveTo(0, i * s); x.lineTo(512, i * s); x.stroke(); }
  return texturaCanvas(cv);
}
// Tábuas de madeira, com veio e emendas desencontradas.
function texturaMadeira(base = "#b98a5a") {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const x = cv.getContext("2d"), r = sorteio(11), tabuas = 6, h = 512 / tabuas;
  for (let i = 0; i < tabuas; i++) {
    x.fillStyle = base; x.fillRect(0, i * h, 512, h);
    x.fillStyle = `rgba(${r() > 0.5 ? "255,235,200" : "70,40,15"},${(0.04 + r() * 0.08).toFixed(3)})`; x.fillRect(0, i * h, 512, h);
    for (let k = 0; k < 14; k++) {
      x.strokeStyle = `rgba(80,45,15,${(0.06 + r() * 0.1).toFixed(3)})`; x.lineWidth = 1 + r() * 1.5;
      const y0 = i * h + r() * h; x.beginPath(); x.moveTo(0, y0);
      for (let px = 0; px <= 512; px += 32) x.lineTo(px, y0 + Math.sin(px * 0.02 + k) * 2.5);
      x.stroke();
    }
    x.fillStyle = "rgba(50,28,10,0.45)"; x.fillRect(0, i * h, 512, 2);
    const emenda = (i % 2 ? 180 : 380) + r() * 60; x.fillRect(emenda, i * h, 2, h);
  }
  return texturaCanvas(cv);
}
// Grama sintética da área pet.
function texturaGrama() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const x = cv.getContext("2d"), r = sorteio(23);
  x.fillStyle = "#6f9a4e"; x.fillRect(0, 0, 256, 256);
  for (let k = 0; k < 2600; k++) { x.fillStyle = r() > 0.5 ? "rgba(140,185,95,0.5)" : "rgba(55,90,40,0.45)"; x.fillRect(r() * 256, r() * 256, 1.5, 3); }
  return texturaCanvas(cv);
}
// Azulejo pequeno dos banheiros.
function texturaAzulejo(cor = "#f4f1ea") {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const x = cv.getContext("2d"), n = 8, s = 256 / n, r = sorteio(31);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { x.fillStyle = cor; x.fillRect(i * s, j * s, s, s); x.fillStyle = `rgba(0,0,0,${(r() * 0.04).toFixed(3)})`; x.fillRect(i * s, j * s, s, s); }
  x.strokeStyle = "rgba(120,130,135,0.35)"; x.lineWidth = 2;
  for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, 256); x.moveTo(0, i * s); x.lineTo(256, i * s); x.stroke(); }
  return texturaCanvas(cv);
}
// Tijolinho aparente da fachada, como na maquete de referência.
function texturaTijolo() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 256;
  const x = cv.getContext("2d"), r = sorteio(53), lin = 16, h = 256 / lin, w = 64;
  x.fillStyle = "#6b4a33"; x.fillRect(0, 0, 256, 256);
  for (let j = 0; j < lin; j++) for (let i = -1; i < 5; i++) {
    const tons = ["#9a6a46", "#8c5d3c", "#a8774f", "#7f5435"];
    x.fillStyle = tons[Math.floor(r() * tons.length)];
    x.fillRect(i * w + (j % 2 ? w / 2 : 0) + 2, j * h + 2, w - 4, h - 3);
  }
  return texturaCanvas(cv);
}
const TEX = {};
const tex = (nome, fn) => (TEX[nome] ||= fn());
function piso(x1, x2, z1, z2, tex, rep, { y = 0.002, rugosidade = 0.82 } = {}) {
  const t = tex.clone(); t.needsUpdate = true; t.repeat.set((x2 - x1) / rep, (z2 - z1) / rep);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), new THREE.MeshStandardMaterial({ map: t, roughness: rugosidade }));
  m.rotation.x = -Math.PI / 2; m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.receiveShadow = true;
  return m;
}
function chao(tam) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(tam, tam), new THREE.ShadowMaterial({ opacity: 0.18 }));
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true;
  return m;
}
// parede de (x1,z1) a (x2,z2) com aberturas [inicio, fim] medidas ao longo da parede
function parede(grupo, x1, z1, x2, z2, aberturas = [], h = 1.0, e = 0.12, externa = e >= 0.12) {
  const L = Math.hypot(x2 - x1, z2 - z1), ux = (x2 - x1) / L, uz = (z2 - z1) / L;
  const cortes = [0, ...aberturas.flat(), L];
  for (let i = 0; i < cortes.length; i += 2) {
    const a = cortes[i], b = cortes[i + 1];
    if (b - a < 0.01) continue;
    const meio = (a + b) / 2;
    const lx = Math.abs(ux) > 0.5 ? b - a + e : e, lz = Math.abs(ux) > 0.5 ? e : b - a + e;
    const m = bloco(lx, h, lz, externa ? 0xffffff : COR.parede, x1 + ux * meio, z1 + uz * meio, 0, 0.02);
    if (externa) { const t = tex("tijolo", texturaTijolo).clone(); t.needsUpdate = true; t.repeat.set(Math.max(lx, lz) / 1.2, h / 1.2); m.material.map = t; m.material.roughness = 0.9; }
    grupo.add(m);
    // o corte da parede, em tom escuro, como nas maquetes de arquitetura
    const topo = new THREE.Mesh(new THREE.BoxGeometry(lx + 0.006, 0.03, lz + 0.006), mat(0x1f1915, { roughness: 0.9 }));
    topo.position.set(x1 + ux * meio, h + 0.015, z1 + uz * meio); topo.castShadow = true;
    grupo.add(topo);
  }
}
function pessoa(grupo, x, z, cor = 0x5d7f9b) {
  const g = new THREE.Group(); g.userData.person = true;
  const m = mat(0x9aa7b0, { roughness: 0.7 });
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 1.05, 6, 16), m); corpo.position.y = 0.17 + 0.525 + 0.05;
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 16), m); cab.position.y = 1.58;
  [corpo, cab].forEach((o) => { o.castShadow = true; g.add(o); });
  g.position.set(x, 0, z);
  rotulo("pessoa de 1,70 m", "note", new THREE.Vector3(0, 1.85, 0), g).userData.dim = true;
  grupo.add(g);
  return g;
}
function cadeirante(grupo, x, z, rotY = 0) {
  const g = new THREE.Group(); g.userData.person = true;
  const m = mat(0x9aa7b0, { roughness: 0.7 }), aro = mat(0x2f3b40, { metalness: 0.5, roughness: 0.35 });
  const assento = bloco(0.45, 0.06, 0.45, 0x2f3b40, 0, 0, 0.48); g.add(assento);
  const enc = bloco(0.45, 0.45, 0.05, 0x2f3b40, 0, -0.2, 0.5); g.add(enc);
  [-0.28, 0.28].forEach((dx) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 10, 32), aro); r.rotation.y = Math.PI / 2; r.position.set(dx, 0.32, -0.02); r.castShadow = true; g.add(r); });
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.45, 6, 16), m); corpo.position.set(0, 0.88, -0.08); corpo.castShadow = true; g.add(corpo);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), m); cab.position.set(0, 1.27, -0.06); g.add(cab);
  const pernas = bloco(0.36, 0.1, 0.4, 0x9aa7b0, 0, 0.25, 0.52); g.add(pernas);
  g.position.set(x, 0, z); g.rotation.y = rotY;
  grupo.add(g);
  return g;
}
function mesa(grupo, x, z, cadeiras = ["n", "s"]) {
  const g = new THREE.Group();
  const tampo = bloco(0.8, 0.04, 0.8, 0xffffff, 0, 0, 0.71, 0.01);
  tampo.material.map = tex("tampo", () => texturaMadeira("#c39462")); tampo.material.roughness = 0.55;
  g.add(tampo);
  const perna = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.71, 12), mat(0x3a3a3a)); perna.position.y = 0.355; perna.castShadow = true; g.add(perna);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 24), mat(0x3a3a3a)); base.position.y = 0.01; g.add(base);
  const pos = { n: [0, -0.6], s: [0, 0.6], l: [-0.6, 0], o: [0.6, 0] };
  cadeiras.forEach((c) => {
    const [dx, dz] = pos[c];
    const cad = new THREE.Group();
    const madeiraCad = mat(0x8a5f3c, { roughness: 0.6 });
    cad.add(bloco(0.42, 0.035, 0.42, 0x8a5f3c, 0, 0, 0.42, 0.01));                  // estrutura do assento
    cad.add(bloco(0.38, 0.04, 0.38, COR.verde, 0, -0.005, 0.455, 0.018));            // almofada verde
    [[-0.18, -0.18], [0.18, -0.18], [-0.18, 0.18], [0.18, 0.18]].forEach(([a, b]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 0.035), madeiraCad); p.position.set(a, 0.21, b); p.castShadow = true; cad.add(p); });
    [-0.18, 0.18].forEach((a) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 0.035), madeiraCad); p.position.set(a, 0.66, 0.2); p.castShadow = true; cad.add(p); });
    cad.add(bloco(0.4, 0.2, 0.03, COR.verde, 0, 0.2, 0.66, 0.012));                 // encosto
    cad.position.set(dx, 0, dz);
    cad.rotation.y = Math.atan2(dx, dz);
    g.add(cad);
  });
  g.position.set(x, 0, z);
  grupo.add(g);
  return g;
}

// ---------- Ambientação (o que deixa a planta "habitada") ----------
function planta(grupo, x, z, k = 1) {
  const g = new THREE.Group(), r = sorteio(Math.round(x * 97 + z * 13) + 5);
  const vaso = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * k, 0.12 * k, 0.3 * k, 20), mat(0xb5653a, { roughness: 0.85 }));
  vaso.position.y = 0.15 * k; vaso.castShadow = vaso.receiveShadow = true; g.add(vaso);
  const verdes = [0x3f7a3a, 0x4f8a43, 0x2f6a32, 0x5a9a4a];
  for (let i = 0; i < 6; i++) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry((0.12 + r() * 0.07) * k, 1), mat(verdes[i % 4], { roughness: 0.7, flatShading: true }));
    const a = r() * Math.PI * 2, d = r() * 0.12 * k;
    f.position.set(Math.cos(a) * d, (0.42 + r() * 0.38) * k, Math.sin(a) * d); f.castShadow = true; g.add(f);
  }
  g.position.set(x, 0, z); grupo.add(g);
  return g;
}
function pufe(grupo, x, z, cor) {
  const p = new THREE.Mesh(new THREE.SphereGeometry(0.26, 24, 16), mat(cor, { roughness: 0.95 }));
  p.scale.set(1, 0.62, 1); p.position.set(x, 0.16, z); p.castShadow = p.receiveShadow = true; grupo.add(p);
  return p;
}
// Estante baixa encostada numa parede comprida no eixo z, aberta para o lado de x menor.
function estante(grupo, x1, x2, z1, z2) {
  const g = new THREE.Group(), r = sorteio(41), cores = [0x1d7247, 0xc8402f, 0xf2b632, 0x744a91, 0x0b5fb0, 0xe8e0cc];
  const madeira = 0x8a6240, prof = x2 - x1;
  g.add(caixaXZ(x2 - 0.02, x2, z1, z2, 0.9, madeira, 0, 0.004));                 // fundo
  g.add(caixaXZ(x1, x2, z1, z1 + 0.025, 0.9, madeira, 0, 0.004));                 // laterais
  g.add(caixaXZ(x1, x2, z2 - 0.025, z2, 0.9, madeira, 0, 0.004));
  [0, 0.3, 0.6, 0.875].forEach((y) => g.add(caixaXZ(x1, x2, z1, z2, 0.025, madeira, y, 0.004)));
  [0.025, 0.325, 0.625].forEach((y) => {
    let z = z1 + 0.04;
    while (z < z2 - 0.08) {
      const larg = 0.03 + r() * 0.03, alt = 0.17 + r() * 0.08;
      g.add(bloco(prof * 0.75, alt, larg, cores[Math.floor(r() * cores.length)], x1 + prof * 0.45, z + larg / 2, y, 0.003));
      z += larg + 0.006;
    }
  });
  grupo.add(g);
  return g;
}
function cachorro(grupo, x, z, y = 0) {
  const g = new THREE.Group(), pelo = mat(0xc9925a, { roughness: 0.95 }), escuro = mat(0x5a3a22, { roughness: 0.9 });
  const corpo = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 0.26, 6, 14), pelo); corpo.rotation.z = Math.PI / 2; corpo.position.y = 0.1; g.add(corpo);
  const cab = new THREE.Mesh(new THREE.SphereGeometry(0.085, 18, 14), pelo); cab.position.set(0.22, 0.13, 0); g.add(cab);
  const foc = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), pelo); foc.position.set(0.3, 0.1, 0); g.add(foc);
  const nariz = new THREE.Mesh(new THREE.SphereGeometry(0.014, 10, 8), escuro); nariz.position.set(0.343, 0.11, 0); g.add(nariz);
  [-0.05, 0.05].forEach((dz) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 10), escuro); o.scale.set(0.6, 1.2, 0.35); o.position.set(0.2, 0.17, dz * 1.3); g.add(o); });
  const rabo = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.1, 4, 8), pelo); rabo.rotation.z = -0.9; rabo.position.set(-0.24, 0.14, 0); g.add(rabo);
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  g.position.set(x, y, z); g.rotation.y = -0.5; grupo.add(g);
  return g;
}
function pizzaNaMesa(grupo, x, z, y = 0.752) {
  const g = new THREE.Group();
  const prato = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.19, 0.012, 32), mat(0xf6f3ec, { roughness: 0.35 })); g.add(prato);
  const massa = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.018, 32), mat(0xd59a55)); massa.position.y = 0.014; g.add(massa);
  const queijo = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.006, 32), mat(0xf2bb4c, { roughness: 0.6 })); queijo.position.y = 0.025; g.add(queijo);
  for (let k = 0; k < 6; k++) { const pe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 14), mat(0xa8322a)); const a = k * 1.05 + 0.3, d = k % 2 ? 0.1 : 0.055; pe.position.set(Math.cos(a) * d, 0.029, Math.sin(a) * d); g.add(pe); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  g.position.set(x, y, z); grupo.add(g);
  return g;
}
// Móvel de cozinha ou de balcão: corpo, tampo com beirada e as frestas das portas na face indicada.
function movel(o, x1, x2, z1, z2, h, corpo, tampo, face = "x+") {
  o.add(caixaXZ(x1 + 0.02, x2 - 0.02, z1 + 0.02, z2 - 0.02, h - 0.04, corpo, 0, 0.01));
  const t = caixaXZ(x1, x2, z1, z2, 0.04, tampo, h - 0.04, 0.008); o.add(t);
  const emX = face[0] === "x", [a, b] = emX ? [z1, z2] : [x1, x2], n = Math.max(1, Math.round((b - a) / 0.55));
  const plano = face === "x+" ? x2 - 0.017 : face === "x-" ? x1 + 0.017 : face === "z+" ? z2 - 0.017 : z1 + 0.017;
  const escuro = mat(0x2a2522, { roughness: 0.8 }), puxador = mat(0xc9d0d2, { metalness: 0.8, roughness: 0.25 });
  for (let i = 0; i < n; i++) {
    const p0 = a + ((b - a) * i) / n, p1 = a + ((b - a) * (i + 1)) / n;
    if (i > 0) { const f = new THREE.Mesh(new THREE.BoxGeometry(emX ? 0.006 : 0.008, h - 0.14, emX ? 0.008 : 0.006), escuro); f.position.set(emX ? plano : p0, (h - 0.04) / 2, emX ? p0 : plano); o.add(f); }
    const pu = new THREE.Mesh(new THREE.BoxGeometry(emX ? 0.02 : 0.18, 0.018, emX ? 0.18 : 0.02), puxador);
    pu.position.set(emX ? plano + (face === "x+" ? 0.01 : -0.01) : (p0 + p1) / 2, h - 0.16, emX ? (p0 + p1) / 2 : plano + (face === "z+" ? 0.01 : -0.01)); o.add(pu);
  }
  return t;
}
// Linha de montagem vista de cima: cubas de inox com molho, queijo, calabresa, manjericão e cebola.
function cubasDeMontagem(o, x, z1, z2, y) {
  const recheios = [0xb8321f, 0xf3c75a, 0x9c3b2a, 0x3f7a3a, 0xe9dcc0, 0xd8a24a];
  const n = Math.floor((z2 - z1) / 0.17);
  for (let i = 0; i < n; i++) {
    const zc = z1 + 0.085 + i * 0.17;
    o.add(bloco(0.26, 0.05, 0.15, COR.inox, x, zc, y, 0.006));
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.01, 0.12), mat(recheios[i % recheios.length], { roughness: 0.85 })); r.position.set(x, y + 0.05, zc); o.add(r);
  }
}
function tabua(o, x, z, y, comTomate = true) {
  const t = bloco(0.36, 0.022, 0.26, 0xffffff, x, z, y, 0.006); t.material.map = tex("tampo", () => texturaMadeira("#c39462")); o.add(t);
  if (comTomate) [[-0.08, -0.04], [0.02, 0.05], [0.09, -0.06]].forEach(([dx, dz]) => { const tm = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), mat(0xc63322, { roughness: 0.4 })); tm.position.set(x + dx, y + 0.055, z + dz); tm.castShadow = true; o.add(tm); });
}
function bolasDeMassa(o, x, z, y) {
  [[-0.12, -0.08], [0, -0.08], [0.12, -0.08], [-0.06, 0.06], [0.06, 0.06]].forEach(([dx, dz]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), mat(0xf1e2c4, { roughness: 0.9 })); b.scale.y = 0.6; b.position.set(x + dx, y + 0.03, z + dz); b.castShadow = true; o.add(b); });
}
// Cubas de recheio em fila ao longo de x (para bancadas encostadas numa parede do eixo x).
function cubasEmX(o, x1, x2, z, y) {
  const recheios = [0xb8321f, 0xf3c75a, 0x9c3b2a, 0x3f7a3a, 0xe9dcc0, 0xd8a24a];
  const n = Math.floor((x2 - x1) / 0.17);
  for (let i = 0; i < n; i++) {
    const xc = x1 + 0.085 + i * 0.17;
    o.add(bloco(0.15, 0.05, 0.26, COR.inox, xc, z, y, 0.006));
    const r = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.01, 0.22), mat(recheios[i % recheios.length], { roughness: 0.85 })); r.position.set(xc, y + 0.05, z); o.add(r);
  }
}
const metal = () => mat(0xc9d0d2, { metalness: 0.85, roughness: 0.22 });
function torneira(o, x, z, y, alta = 0.3, viradaPara = "x+") {
  const t = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, alta, 10), metal()); t.position.set(x, y + alta / 2, z); o.add(t);
  const bico = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 10), metal());
  bico.rotation[viradaPara[0] === "x" ? "z" : "x"] = Math.PI / 2;
  const d = viradaPara.endsWith("+") ? 0.08 : -0.08;
  bico.position.set(x + (viradaPara[0] === "x" ? d : 0), y + alta, z + (viradaPara[0] === "z" ? d : 0)); o.add(bico);
}
// Caixote de legumes recém-chegados (recebimento).
function caixote(o, x, z, y) {
  o.add(bloco(0.4, 0.16, 0.3, 0x5f8a45, x, z, y, 0.01));
  [[-0.12, -0.06, 0xc63322], [0, 0.05, 0xc63322], [0.11, -0.05, 0xd9a22e], [-0.05, 0.02, 0x3f7a3a], [0.1, 0.07, 0xc63322]].forEach(([dx, dz, c]) => {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 10), mat(c, { roughness: 0.45 })); f.position.set(x + dx, y + 0.17, z + dz); f.castShadow = true; o.add(f);
  });
}
// ---------- Equipamentos fiéis aos produtos da pesquisa do plano financeiro (19/11/2026) ----------
const inoxEscovado = () => mat(0xc4cbce, { metalness: 0.8, roughness: 0.32 });
// Mesa industrial de inox, como a pia Nortinox e as bancadas do plano: tampo, espelho na parede,
// pés quadrados com sapatas e prateleira lisa embaixo. Não é armário com portas.
function mesaInox(o, x1, x2, z1, z2, h = 0.9, parede = "z-") {
  const m = inoxEscovado(), e = 0.035;
  o.add(caixaXZ(x1, x2, z1, z2, 0.04, COR.inox, h - 0.04, 0.006));
  const esp = parede === "z-" ? [x1, x2, z1, z1 + 0.015] : parede === "z+" ? [x1, x2, z2 - 0.015, z2] : parede === "x-" ? [x1, x1 + 0.015, z1, z2] : [x2 - 0.015, x2, z1, z2];
  o.add(caixaXZ(...esp, 0.1, COR.inox, h, 0.004));
  const xs = [x1 + 0.05, x2 - 0.05], zs = [z1 + 0.05, z2 - 0.05];
  if (x2 - x1 > 1.3) xs.splice(1, 0, (x1 + x2) / 2);
  if (z2 - z1 > 1.3) zs.splice(1, 0, (z1 + z2) / 2);
  xs.forEach((x) => zs.forEach((z) => {
    const pe = new THREE.Mesh(new THREE.BoxGeometry(e, h - 0.06, e), m); pe.position.set(x, (h - 0.06) / 2 + 0.02, z); pe.castShadow = true; o.add(pe);
    const sapata = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.02, 12), mat(0x3a3a3a)); sapata.position.set(x, 0.01, z); o.add(sapata);
  }));
  o.add(caixaXZ(x1 + 0.03, x2 - 0.03, z1 + 0.03, z2 - 0.03, 0.02, COR.inox, 0.18, 0.004));
}
function cubaEmbutida(o, x1, x2, z1, z2, h = 0.9) { const c = caixaXZ(x1, x2, z1, z2, 0.026, 0x4f585b, h - 0.016, 0.012); c.material.metalness = 0.7; c.material.roughness = 0.25; o.add(c); }
// Forno MR Fogões a gás refratário 45 × 60 cm (o do plano): caixa de inox sobre pés, porta guilhotina de vidro
// temperado, pedra refratária, termômetro, registro do gás e chaminé. Por fora, cerca de 0,77 × 0,57 × 1,16 m.
// Montado com a porta virada para +z; rotY gira o forno inteiro.
function fornoMR(o, cx, cz, rotY = 0) {
  const g = new THREE.Group(), W = 0.77, D = 0.57, base = 0.5, H = 1.16, m = inoxEscovado(), f = D / 2;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const p = new THREE.Mesh(new THREE.BoxGeometry(0.035, base, 0.035), m); p.position.set(sx * (W / 2 - 0.03), base / 2, sz * (D / 2 - 0.03)); p.castShadow = true; g.add(p); });
  const grade = new THREE.Mesh(new THREE.BoxGeometry(W - 0.06, 0.015, D - 0.06), m); grade.position.y = 0.14; g.add(grade);
  g.add(bloco(W, H - base, D, COR.inox, 0, 0, base, 0.015));
  const boca = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.02), mat(0x16191b, { roughness: 0.9 })); boca.position.set(-0.04, base + 0.24, f + 0.001); g.add(boca);
  const pedra = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.025, 0.02), mat(0xb98a5e, { roughness: 1 })); pedra.position.set(-0.04, base + 0.13, f + 0.006); g.add(pedra);
  const chama = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.01, 0.012), new THREE.MeshBasicMaterial({ color: 0xff9a4a })); chama.position.set(-0.04, base + 0.15, f + 0.009); g.add(chama);
  const vidro = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.28, 0.008), new THREE.MeshStandardMaterial({ color: 0x2a3236, metalness: 0.5, roughness: 0.05, transparent: true, opacity: 0.45 })); vidro.position.set(-0.04, base + 0.24, f + 0.016); g.add(vidro);
  const pux = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.5, 10), metal()); pux.rotation.z = Math.PI / 2; pux.position.set(-0.04, base + 0.42, f + 0.045); g.add(pux);
  [-0.27, 0.19].forEach((x) => { const sup = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.045), metal()); sup.position.set(x, base + 0.42, f + 0.022); g.add(sup); });
  const termo = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 24), mat(0xf4f4f2, { roughness: 0.3 })); termo.rotation.x = Math.PI / 2; termo.position.set(0.31, base + 0.5, f + 0.01); g.add(termo);
  const aro = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.006, 8, 24), metal()); aro.position.set(0.31, base + 0.5, f + 0.02); g.add(aro);
  const ponteiro = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.034, 0.003), mat(0xc8402f)); ponteiro.rotation.z = -0.6; ponteiro.position.set(0.318, base + 0.51, f + 0.023); g.add(ponteiro);
  const registro = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.03, 16), mat(0x1c1f21)); registro.rotation.x = Math.PI / 2; registro.position.set(0.31, base + 0.2, f + 0.015); g.add(registro);
  const chamine = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.14, 16), m); chamine.position.set(0, H + 0.07, -f + 0.1); chamine.castShadow = true; g.add(chamine);
  g.rotation.y = rotY; g.position.set(cx, 0, cz); o.add(g);
  return g;
}
// Exaustor de inox de 90 cm (Fogatti, o do plano). Fica acima do corte de 1 m, então é desenhado
// tracejado, como nas plantas de arquitetura. Aparece junto com as medidas.
function exaustorTracejado(o, cx, cz, rotY = 0, y = 1.72) {
  const g = new THREE.Group();
  const linhas = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.9, 0.16, 0.5)), new THREE.LineDashedMaterial({ color: 0x4d5659, dashSize: 0.05, gapSize: 0.035 }));
  linhas.computeLineDistances(); linhas.position.y = y; g.add(linhas);
  g.rotation.y = rotY; g.position.set(cx, 0, cz); g.userData.dim = true; o.add(g);
  return g;
}
// Freezer horizontal Philco PFH300B (299 L), a referência do plano: branco, 1,09 × 0,84 × 0,615 m,
// rodízios, tampa com puxador, fechadura, termostato na frente, dreno frontal e grade de ventilação.
// Montado com a frente virada para +z; rotY gira o freezer inteiro.
function freezerPhilco(o, cx, cz, rotY = 0) {
  const g = new THREE.Group(), L = 1.09, H = 0.84, D = 0.615, f = D / 2;
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => { const r = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 12), mat(0x2a2d2f)); r.rotation.z = Math.PI / 2; r.position.set(sx * (L / 2 - 0.07), 0.025, sz * (D / 2 - 0.07)); g.add(r); });
  const corpo = bloco(L, H - 0.09, D, 0xf3f5f6, 0, 0, 0.04, 0.03); corpo.material.roughness = 0.35; g.add(corpo);
  const fresta = new THREE.Mesh(new THREE.BoxGeometry(L - 0.01, 0.006, D - 0.01), mat(0x8c9396)); fresta.position.y = H - 0.048; g.add(fresta);
  const tampa = bloco(L, 0.045, D, 0xfafbfb, 0, 0, H - 0.047, 0.02); tampa.material.roughness = 0.3; g.add(tampa);
  const pux = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.025, 0.03), mat(0xb9c0c3, { metalness: 0.4, roughness: 0.4 })); pux.position.set(0, H - 0.03, f + 0.008); g.add(pux);
  const fechadura = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.015, 12), metal()); fechadura.rotation.x = Math.PI / 2; fechadura.position.set(0, H - 0.1, f + 0.006); g.add(fechadura);
  const painel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.01), mat(0xd7dcde)); painel.position.set(L / 2 - 0.12, H - 0.16, f + 0.004); g.add(painel);
  const botao = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.015, 14), mat(0x3a3f42)); botao.rotation.x = Math.PI / 2; botao.position.set(L / 2 - 0.12, H - 0.16, f + 0.012); g.add(botao);
  const dreno = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 10), mat(0x5a5f62)); dreno.rotation.x = Math.PI / 2; dreno.position.set(-L / 2 + 0.12, 0.09, f + 0.008); g.add(dreno);
  for (let k = 0; k < 6; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.012, 0.3), mat(0x9aa1a4)); v.position.set(L / 2 + 0.003, 0.15 + k * 0.03, 0); g.add(v); }
  g.rotation.y = rotY; g.position.set(cx, 0, cz); o.add(g);
  return g;
}
// Massa sovada à mão (o plano adiou a batedeira): farinha, massa, rolo, assadeira com bolinhas e a balança de 10 kg.
function preparoAMao(o, x, z, y = 0.9) {
  const farinha = new THREE.Mesh(new THREE.CircleGeometry(0.2, 28), mat(0xfbf8f1, { roughness: 1 })); farinha.rotation.x = -Math.PI / 2; farinha.position.set(x, y + 0.002, z); o.add(farinha);
  const massa = new THREE.Mesh(new THREE.SphereGeometry(0.12, 20, 14), mat(0xf1e2c4, { roughness: 0.9 })); massa.scale.set(1.2, 0.45, 1); massa.position.set(x, y + 0.04, z); massa.castShadow = true; o.add(massa);
  const rolo = new THREE.Group();
  const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.3, 16), mat(0xd2a679, { roughness: 0.6 })); corpo.rotation.z = Math.PI / 2; rolo.add(corpo);
  [-0.19, 0.19].forEach((dx) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.08, 10), mat(0xb98a5e)); c.rotation.z = Math.PI / 2; c.position.x = dx; rolo.add(c); });
  rolo.position.set(x + 0.3, y + 0.03, z + 0.08); rolo.rotation.y = 0.5; rolo.traverse((m) => { if (m.isMesh) m.castShadow = true; }); o.add(rolo);
}
function assadeiraComBolinhas(o, x, z, y = 0.9) {
  o.add(bloco(0.42, 0.03, 0.3, 0xc9cfd1, x, z, y, 0.006));
  [[-0.13, -0.07], [0, -0.07], [0.13, -0.07], [-0.13, 0.07], [0, 0.07], [0.13, 0.07]].forEach(([dx, dz]) => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 12), mat(0xf1e2c4, { roughness: 0.9 })); b.scale.y = 0.6; b.position.set(x + dx, y + 0.055, z + dz); b.castShadow = true; o.add(b); });
}
function balanca(o, x, z, y = 0.9) {
  o.add(bloco(0.2, 0.05, 0.24, 0xf2f2ef, x, z, y, 0.01));
  o.add(bloco(0.18, 0.008, 0.16, COR.inox, x, z - 0.02, y + 0.05, 0.003));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.005), mat(0x1d2a2c, { roughness: 0.2 })); visor.position.set(x, y + 0.03, z + 0.122); o.add(visor);
}
// Formas de alumínio de 35 cm (o kit de 10 do plano), empilhadas.
function formas(o, x, z, y, n = 10) { for (let k = 0; k < n; k++) { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.17, 0.012, 32), mat(0xcfd4d6, { metalness: 0.6, roughness: 0.4 })); f.position.set(x, y + 0.006 + k * 0.013, z); f.castShadow = true; o.add(f); } }
// Bolsa térmica de 45 L do delivery, com faixa refletiva e alça.
function bolsaTermica(o, x, z, y) {
  o.add(bloco(0.42, 0.38, 0.42, 0x1d1f21, x, z, y, 0.04));
  o.add(bloco(0.425, 0.03, 0.425, 0xd9dcdc, x, z, y + 0.25, 0.01));
  const alca = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20, Math.PI), mat(0x1d1f21)); alca.position.set(x, y + 0.38, z); o.add(alca);
}
// Celular de pedidos e maquininha de cartão (os do plano), na bancada de expedição.
function celularEMaquininha(o, x, z, y = 0.9) {
  const cel = bloco(0.075, 0.009, 0.155, 0x16181a, x, z, y, 0.008); cel.rotation.y = 0.3; o.add(cel);
  const tela = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.002, 0.14), new THREE.MeshBasicMaterial({ color: 0x2c6a52 })); tela.position.set(x, y + 0.01, z); tela.rotation.y = 0.3; o.add(tela);
  o.add(bloco(0.075, 0.035, 0.16, 0x2b2f31, x + 0.14, z + 0.02, y, 0.012));
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.002, 0.06), new THREE.MeshBasicMaterial({ color: 0x9fd8b5 })); visor.position.set(x + 0.14, y + 0.036, z - 0.02); o.add(visor);
}
// Estante aberta de secos (encostada numa parede do eixo x, aberta para z menor).
function estanteSecos(o, x1, x2, z1, z2, alt) {
  const r = sorteio(61), m = 0x8a6240;
  o.add(caixaXZ(x1, x1 + 0.025, z1, z2, alt, m, 0, 0.004)); o.add(caixaXZ(x2 - 0.025, x2, z1, z2, alt, m, 0, 0.004));
  const prat = [0.05, 0.47, alt - 0.03];
  prat.forEach((y) => o.add(caixaXZ(x1, x2, z1, z2, 0.025, m, y, 0.004)));
  prat.forEach((y, i) => {
    let x = x1 + 0.06;
    while (x < x2 - 0.14) {
      if (i === 0) { const saco = bloco(0.22, 0.3, 0.24, 0xf4efe4, x + 0.11, (z1 + z2) / 2, y + 0.025, 0.06); saco.material.roughness = 1; o.add(saco); x += 0.25; }
      else { const lata = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 16), mat([0xc8402f, 0x1d7247, 0xf2b632, 0xe9e2d0][Math.floor(r() * 4)], { roughness: 0.5 })); lata.position.set(x + 0.05, y + 0.085, (z1 + z2) / 2 - 0.05 + r() * 0.1); lata.castShadow = true; o.add(lata); x += 0.1 + r() * 0.03; }
    }
  });
}
const visivelSoNaLente = (obj, lente) => { obj.userData.lente = lente; obj.visible = false; return obj; };

// ---------- Pizza ----------
function setor(r0, r1, a0, a1) {
  const s = new THREE.Shape();
  if (r0 === 0) { s.moveTo(0, 0); s.absarc(0, 0, r1, a0, a1, false); s.lineTo(0, 0); }
  else { s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); }
  return s;
}
function extrudir(shape, depth, color, bevel = 0.0015) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 20 });
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat(color, { roughness: 0.8 }));
  m.castShadow = m.receiveShadow = true;
  return m;
}
function coracao(tam) {
  const s = new THREE.Shape(), k = tam;
  s.moveTo(0, -0.9 * k);
  s.bezierCurveTo(-1.2 * k, -0.1 * k, -0.8 * k, 0.9 * k, 0, 0.35 * k);
  s.bezierCurveTo(0.8 * k, 0.9 * k, 1.2 * k, -0.1 * k, 0, -0.9 * k);
  return s;
}
function fazerPizza() {
  const R = 0.175, N = 8, grupo = new THREE.Group(), fatias = [];
  const molho = 0xc8402f, queijo = 0xf6c25a, massa = 0xd9a05b, peperoni = 0xa8322a;
  for (let i = 0; i < N; i++) {
    const a0 = (i / N) * Math.PI * 2 + 0.006, a1 = ((i + 1) / N) * Math.PI * 2 - 0.006, meio = (a0 + a1) / 2;
    const f = new THREE.Group();
    f.add(extrudir(setor(0, R, a0, a1), 0.008, massa));
    const borda = extrudir(setor(R - 0.02, R, a0, a1), 0.016, 0xc98b46, 0.004); f.add(borda);
    const mo = extrudir(setor(0, R - 0.02, a0, a1), 0.002, molho, 0.001); mo.position.y = 0.0095; f.add(mo);
    const qj = extrudir(setor(0, R - 0.026, a0 + 0.01, a1 - 0.01), 0.002, queijo, 0.002); qj.position.y = 0.0115; f.add(qj);
    [[0.06, 0], [0.115, -0.11], [0.125, 0.12]].forEach(([r, da], k) => {
      const ang = meio + da;
      let p;
      if (i === 0 && k === 0) {
        p = extrudir(coracao(0.018), 0.003, peperoni, 0.0008);
        p.rotation.y = -ang + Math.PI / 2 + Math.PI;
      } else {
        p = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.003, 20), mat(peperoni)); p.castShadow = true;
      }
      p.position.set(Math.cos(ang) * r, 0.0145, -Math.sin(ang) * r);
      f.add(p);
    });
    const folha = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), mat(0x2f7a3a)); folha.scale.set(1.4, 0.15, 0.7);
    folha.position.set(Math.cos(meio + 0.05) * 0.09, 0.0145, -Math.sin(meio + 0.05) * 0.09); f.add(folha);
    f.userData.dir = new THREE.Vector3(Math.cos(meio), 0, -Math.sin(meio));
    grupo.add(f); fatias.push(f);
  }
  grupo.userData.fatias = fatias;
  return grupo;
}

// ---------- Texturas da caixa ----------
// Papelão kraft: fibras alongadas, pintas claras e escuras (a mesma folha serve para tampa, fundo e laterais).
function desenharKraft(x, w, h, base = "#cd9e67") {
  const r = sorteio(77);
  x.fillStyle = base; x.fillRect(0, 0, w, h);
  for (let k = 0; k < w * h / 260; k++) {
    const px = r() * w, py = r() * h, comp = 4 + r() * 18, ang = -0.25 + r() * 0.5;
    x.strokeStyle = r() > 0.5 ? `rgba(110,70,30,${(0.05 + r() * 0.1).toFixed(3)})` : `rgba(255,235,200,${(0.05 + r() * 0.12).toFixed(3)})`;
    x.lineWidth = 0.6 + r() * 0.8; x.beginPath(); x.moveTo(px, py); x.lineTo(px + Math.cos(ang) * comp, py + Math.sin(ang) * comp); x.stroke();
  }
  for (let k = 0; k < w * h / 900; k++) { x.fillStyle = r() > 0.6 ? "rgba(70,40,15,0.25)" : "rgba(255,245,225,0.35)"; x.fillRect(r() * w, r() * h, 1.2, 1.2); }
}
function texturaKraft() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  desenharKraft(cv.getContext("2d"), 512, 512);
  return texturaCanvas(cv);
}
function texturaTampa() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 512;
  const x = cv.getContext("2d");
  desenharKraft(x, 512, 512);
  // vincos a 5 % da borda: as dobras da tampa
  x.strokeStyle = "rgba(90,55,20,0.22)"; x.lineWidth = 2; x.strokeRect(22, 22, 468, 468);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  const escrever = () => {
    x.fillStyle = "#174b38"; x.textAlign = "center";
    x.font = "700 30px 'Atkinson Hyperlegible', Verdana, sans-serif";
    x.fillText("Feita com cuidado,", 256, 318); x.fillText("servida com propósito.", 256, 354);   // acima da etiqueta, que fica no canto
    t.needsUpdate = true;
  };
  const img = new Image();
  img.onload = () => { const w = 380, h = w * (img.naturalHeight / img.naturalWidth || 0.49); x.drawImage(img, 256 - w / 2, 172 - h / 2, w, h); escrever(); };
  img.onerror = () => { x.fillStyle = "#174b38"; x.font = "700 64px Verdana"; x.textAlign = "center"; x.fillText("Essência", 256, 220); escrever(); };
  img.src = "assets/logo-essencia-1cor.png";
  return t;
}
function texturaEtiqueta() {
  const cv = document.createElement("canvas"); cv.width = 360; cv.height = 300;
  const x = cv.getContext("2d");
  const fundo = x.createLinearGradient(0, 0, 0, 300); fundo.addColorStop(0, "#d44a37"); fundo.addColorStop(1, "#b93624");
  x.fillStyle = fundo; x.beginPath(); x.roundRect(0, 0, 360, 300, 26); x.fill();
  // pictograma da calabresa: rodela com os pedaços de gordura
  x.fillStyle = "#ffffff"; x.beginPath(); x.arc(180, 44, 30, 0, Math.PI * 2); x.fill();
  x.fillStyle = "#f6d9c8"; x.beginPath(); x.arc(180, 44, 22, 0, Math.PI * 2); x.fill();
  x.strokeStyle = "#7a1e14"; x.lineWidth = 4; x.stroke();
  x.fillStyle = "#7a1e14"; [[-8, -6, 4], [7, -9, 3.5], [8, 7, 4.5], [-6, 8, 3.5], [0, 0, 2.5]].forEach(([dx, dy, r]) => { x.beginPath(); x.arc(180 + dx, 44 + dy, r, 0, Math.PI * 2); x.fill(); });
  x.fillStyle = "#ffffff"; x.textAlign = "center";
  x.font = "700 44px 'Atkinson Hyperlegible', Verdana, sans-serif"; x.fillText("CALABRESA", 180, 126);
  // "calabresa" em Braille, em relevo: só os pontos levantados, com luz e sombra
  const BR = { a: [1], b: [1, 2], c: [1, 4], e: [1, 5], l: [1, 2, 3], r: [1, 2, 3, 5], s: [2, 3, 4] };
  [..."calabresa"].forEach((letra, i) => {
    const cx = 52 + i * 33;
    BR[letra].forEach((p) => {
      const px = cx + (p > 3 ? 12 : 0), py = 158 + ((p - 1) % 3) * 13;
      x.fillStyle = "rgba(70,10,5,0.55)"; x.beginPath(); x.arc(px + 1.2, py + 1.6, 4.6, 0, Math.PI * 2); x.fill();
      const g = x.createRadialGradient(px - 1.5, py - 1.5, 0.5, px, py, 4.6); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#f1cfc6");
      x.fillStyle = g; x.beginPath(); x.arc(px, py, 4.6, 0, Math.PI * 2); x.fill();
    });
  });
  x.fillStyle = "#ffffff"; x.font = "26px 'Atkinson Hyperlegible', Verdana, sans-serif"; x.fillText("contém: glúten", 180, 266);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------- Cenas ----------
const FONTE = { plano: "Plano de negócios", nbr: "ABNT NBR 9050", preco: "Pesquisa de preços (26/10/2026)", prop: "Proposta do layout", calc: "Cálculo", menu: "Cardápio do site" };

function cenaCozinha(fase2 = false) {
  const g = new THREE.Group(), itens = [];
  g.add(chao(30));
  const ladrilho = texturaPiso("#f3eee2", "#e6dcc6", 8);
  g.add(piso(-2, 2, -1.75, 1.75, ladrilho, 1.2, { rugosidade: 0.4 }));
  if (!fase2) { const base = caixaXZ(-2.3, 2.9, -2.05, 2.05, 0.25, 0x2b221c, -0.252, 0.02); base.material.roughness = 0.85; g.add(base); }
  // paredes da cozinha (cortadas a 1 m)
  parede(g, -2, -1.75, 2, -1.75);
  parede(g, -2, 1.75, 2, 1.75);
  parede(g, -2, -1.75, -2, 1.75, [[2.5, 3.4]]);              // porta de serviço no lado esquerdo
  parede(g, 2, -1.75, 2, 1.75, [[2.5, 3.4]]);                // saída das entregas / balcão

  const item = (n, nome, medida, desc, fonte, cor, obj, extra = {}) => {
    obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.userData.item = n; } });
    g.add(obj);
    const caixa = new THREE.Box3().setFromObject(obj);
    const topo = new THREE.Vector3((caixa.min.x + caixa.max.x) / 2, caixa.max.y + 0.18, (caixa.min.z + caixa.max.z) / 2);
    rotulo(String(n), "num", topo, g).userData.num = n;
    itens.push({ n, nome, medida, desc, fonte, cor, obj, centro: caixa.getCenter(new THREE.Vector3()), ...extra });
  };
  const um = (o) => { const gg = new THREE.Group(); gg.add(o); return gg; };

  item(1, "Recebimento e higienização", "pia industrial de 1,20 × 0,60 m", "Os insumos entram pela porta de serviço e são lavados aqui antes de ir para o estoque. É a pia industrial de inox de 1,20 m com cuba no centro (Nortinox) pesquisada no plano financeiro, de R$ 1.699,90.", "Plano financeiro (pesquisa de 19/11/2026)", COR.azul,
    (() => { const o = new THREE.Group(); mesaInox(o, -2, -1.4, -0.45, 0.75, 0.9, "x-");
      cubaEmbutida(o, -1.9, -1.5, -0.1, 0.4); torneira(o, -1.95, 0.15, 0.9, 0.34, "x+"); caixote(o, -1.7, 0.56, 0.9); return o; })());
  item(2, "Freezer e estoque seco", "freezer ≈ 1,09 × 0,62 m (≈ 300 L)", "Freezer horizontal de cerca de 300 L, seminovo: média de 3 anúncios (R$ 816,67), arredondada para R$ 820. O desenho segue o Philco PFH300B, de 299 L, usado como referência (novo a partir de R$ 1.799). Ao lado da pia das mãos fica a prateleira de secos. Estoque pelo método PEPS: o que entra primeiro sai primeiro.", "Plano financeiro (pesquisa de 19/11/2026)", COR.azul,
    (() => { const o = new THREE.Group(); freezerPhilco(o, -1.69, -1.2, Math.PI / 2); return o; })());
  item(3, "Preparo da massa", "bancada de 1,20 × 0,70 m", "A massa é feita à tarde e sovada à mão: na Fase 1 são de 7 a 16 pizzas por noite. Os R$ 1.500 da batedeira planetária ficam reservados para quando as vendas crescerem. Na bancada ficam a balança de 10 kg e a assadeira com as bolinhas de massa.", FONTE.plano, COR.verde,
    (() => { const o = new THREE.Group(); mesaInox(o, -1.3, -0.1, -1.75, -1.05, 0.9, "z-");
      preparoAMao(o, -0.92, -1.36); assadeiraComBolinhas(o, -0.33, -1.42); balanca(o, -1.17, -1.5); return o; })());
  item(6, "Bancada de montagem", "bancada de 1,10 × 0,70 m", "Montagem com utensílios separados por cor. Cada pedido segue um checklist de restrições. Embaixo ficam as formas de alumínio de 35 cm.", FONTE.prop, COR.verde,
    (() => { const o = new THREE.Group(); mesaInox(o, 0, 1.1, -1.75, -1.05, 0.9, "z-");
      cubasEmX(o, 0.05, 1.05, -1.58, 0.9); pizzaNaMesa(o, 0.3, -1.25, 0.9); tabua(o, 0.82, -1.25, 0.9); formas(o, 0.55, -1.4, 0.2); return o; })());
  item(4, "Forno a gás e exaustão", "forno 45 × 60 cm · 4 pizzas por fornada", "Forno a gás refratário MR Fogões para 4 pizzas: inox, sobre pés, com porta guilhotina de vidro temperado e pedra refratária (R$ 1.338,52 a R$ 1.408,97, mais o kit de regulador e mangueira). De 8 a 10 minutos por fornada: cerca de 15 pizzas por hora na prática. Acima dele fica o exaustor de inox de 90 cm (Fogatti), desenhado tracejado porque passa do corte de 1 m.", "Plano financeiro (pesquisa de 19/11/2026)", COR.vermelho,
    (() => { const o = new THREE.Group(); fornoMR(o, 1.545, -1.455, 0); return o; })());
  exaustorTracejado(g, 1.545, -1.5, 0);
  item(5, "Bancada sem alérgenos", "bancada de 1,00 × 0,60 m", "Só para pedidos com restrição alimentar, com utensílios de outra cor e conferência por uma segunda pessoa.", FONTE.prop, COR.amarelo,
    (() => { const o = new THREE.Group(); mesaInox(o, 1.4, 2, -0.95, 0.05, 0.9, "x+");
      o.add(bloco(0.32, 0.02, 0.44, 0xe0a422, 1.66, -0.6, 0.9, 0.006));       // tábua amarela, só para pedidos com restrição
      [[1.58, -0.12], [1.82, -0.12]].forEach(([x, z]) => { o.add(bloco(0.17, 0.09, 0.13, 0xf6f3ec, x, z, 0.9, 0.012)); o.add(bloco(0.18, 0.02, 0.14, COR.amarelo, x, z, 0.99, 0.008)); });
      return o; })());
  item(7, "Expedição e embalagem", "bancada de 1,20 × 0,60 m", "A pizza vai para a caixa com a etiqueta em Braille e o lacre. Aqui ficam a pilha de caixas, o celular de pedidos e a maquininha; embaixo, as 2 bolsas térmicas de 45 L do delivery.", FONTE.prop + " · " + "Plano financeiro (pesquisa de 19/11/2026)", COR.verdeEsc,
    (() => { const o = new THREE.Group(); mesaInox(o, 0, 1.2, 1.15, 1.75, 0.9, "z+");
      for (let k = 0; k < 6; k++) o.add(bloco(0.37, 0.045, 0.37, COR.kraft, 0.3, 1.45, 0.9 + k * 0.047, 0.005));
      o.add(bloco(0.37, 0.006, 0.37, COR.kraft, 0.78, 1.45, 0.9, 0.002));
      [[0.78, 1.265], [0.78, 1.635]].forEach(([x, z]) => o.add(bloco(0.37, 0.045, 0.006, COR.kraft, x, z, 0.9, 0.002)));
      [0.595, 0.965].forEach((x) => o.add(bloco(0.006, 0.045, 0.37, COR.kraft, x, 1.45, 0.9, 0.002)));
      pizzaNaMesa(o, 0.78, 1.45, 0.905); celularEMaquininha(o, 1.05, 1.42);
      bolsaTermica(o, 0.3, 1.45, 0.2); bolsaTermica(o, 0.82, 1.45, 0.2); return o; })());

  // pia das mãos (lavatório de inox) com saboneteira
  mesaInox(g, -1.9, -1.45, 1.35, 1.75, 0.85, "z+");
  cubaEmbutida(g, -1.8, -1.55, 1.42, 1.66, 0.85);
  torneira(g, -1.67, 1.7, 0.85, 0.25, "z-");
  g.add(bloco(0.07, 0.14, 0.05, 0xf6f3ec, -1.52, 1.72, 0.92, 0.01));
  // estante de secos: sacos de farinha embaixo, latas nas prateleiras
  estanteSecos(g, -1.3, -0.5, 1.35, 1.75, 0.95);   // cortada a 1 m, como as paredes, para dar para ver dentro
  if (!fase2) {
    rotulo("pia das mãos", "note", new THREE.Vector3(-1.67, 1.3, 2.0), g).userData.dim = true;
    rotulo("secos", "note", new THREE.Vector3(-0.9, 1.3, 2.0), g).userData.dim = true;
    rotulo("entrada de serviço · 0,90 m", "note", new THREE.Vector3(-3.2, 0.1, 0.9), g).userData.dim = true;
  }

  // medidas gerais
  cota(new THREE.Vector3(-2, 0.02, 2.15), new THREE.Vector3(2, 0.02, 2.15), "4,00 m", g);
  cota(new THREE.Vector3(-2.4, 0.02, -1.75), new THREE.Vector3(-2.4, 0.02, 1.75), "3,50 m", g);
  if (!fase2) cota(new THREE.Vector3(-0.75, 0.03, -1.05), new THREE.Vector3(-0.75, 0.03, 1.35), "2,20 m livres", g, { azul: true });
  nota("cozinha · 14 m²", new THREE.Vector3(fase2 ? 0 : 1.0, 0.05, fase2 ? 0.2 : 0.45), g);

  if (!fase2) {
    // saída das entregas
    const saida = new THREE.Group();
    saida.add(caixaXZ(2, 2.8, 0.6, 1.8, 0.01, 0xb9b4aa, 0.001, 0.004));
    saida.add(caixaXZ(2.1, 2.6, 0.85, 1.55, 0.012, COR.verdeEsc, 0.003, 0.006));
    item(8, "Saída das entregas", "porta de 0,90 m", "Na Fase 1 a pizza sai por aqui para o delivery. O cliente recebe aviso por mensagem, sem campainha. Na Fase 2 este vão vira o balcão de retirada.", FONTE.nbr + " (vão livre mínimo 0,80 m)", COR.verdeEsc, saida);
    cota(new THREE.Vector3(2.85, 0.02, 0.75), new THREE.Vector3(2.85, 0.02, 1.65), "0,90 m", g);

    // fluxo em sentido único
    const caminho = new THREE.CatmullRomCurve3([
      [-2.7, 1.2], [-1.15, 0.2], [-1.1, -1.0], [-0.6, -0.8], [0.6, -0.8], [1.5, -0.9], [0.9, 0.2], [0.6, 0.85], [1.7, 1.2], [2.8, 1.2]
    ].map(([x, z]) => new THREE.Vector3(x, 0.03, z)), false, "catmullrom", 0.3);
    const fluxo = new THREE.Group(); fluxo.userData.flow = true;
    const tubo = new THREE.Mesh(new THREE.TubeGeometry(caminho, 160, 0.018, 8), new THREE.MeshStandardMaterial({ color: COR.amarelo, emissive: 0x3a2a00, transparent: true, opacity: 0.9 }));
    fluxo.add(tubo);
    for (let k = 1; k < 6; k++) {
      const t = k / 6, p = caminho.getPointAt(t), tg = caminho.getTangentAt(t);
      const seta = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 16), mat(COR.amarelo, { emissive: 0x3a2a00 }));
      seta.position.copy(p); seta.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tg); fluxo.add(seta);
    }
    const bolinhas = [];
    for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.045, 16, 12), mat(COR.vermelho, { emissive: 0x330000 })); fluxo.add(b); bolinhas.push(b); }
    fluxo.userData.anim = (t) => bolinhas.forEach((b, k) => b.position.copy(caminho.getPointAt(((t * 0.06) + k / 5) % 1)).setY(0.06));
    if (calmo()) fluxo.userData.anim(0), (fluxo.userData.anim = null);
    g.add(fluxo);
    pessoa(g, -0.2, 0.75);
  }

  return { g, itens };
}

// Loja completa (Fase 2) — planta desenhada pelo grupo no caderno (Gabi, 31/10/2026).
// Coordenadas em metros a partir do canto de cima à esquerda do desenho (x para a direita, z para baixo).
function cenaLoja() {
  const g = new THREE.Group(), itens = [];
  g.add(chao(40));
  const L = new THREE.Group();
  L.position.set(-5, 0, -5.75);
  g.add(L);
  L.updateMatrixWorld(true);

  const COR_PET = 0x2bbf7a, COR_ROSA = 0xe8559a, COR_LARANJA = 0xf08a24;
  const item = (n, nome, medida, desc, fonte, cor, obj) => {
    obj.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.userData.item = n; } });
    L.add(obj);
    L.updateMatrixWorld(true);
    const caixa = new THREE.Box3().setFromObject(obj);
    const topo = new THREE.Vector3((caixa.min.x + caixa.max.x) / 2, caixa.max.y + 0.25, (caixa.min.z + caixa.max.z) / 2);
    rotulo(String(n), "num", L.worldToLocal(topo.clone()), L).userData.num = n;
    itens.push({ n, nome, medida, desc, fonte, cor, obj, centro: caixa.getCenter(new THREE.Vector3()) });
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const pisoCor = (x1, x2, z1, z2, cor, y = 0.003) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(x2 - x1, z2 - z1), mat(cor, { roughness: 0.95 })); m.rotation.x = -Math.PI / 2; m.position.set((x1 + x2) / 2, y, (z1 + z2) / 2); m.receiveShadow = true; return m; };
  const DESENHO = "Desenho do grupo (planta no caderno)";

  // Base da maquete: uma placa escura sob a loja, a calçada e o estacionamento.
  const base = caixaXZ(-1.9, 10.35, -0.3, 11.85, 0.3, 0x2b221c, -0.302, 0.02); base.material.roughness = 0.85; L.add(base);

  // Placa com a logo da Essência na parede de trás do balcão, virada para o salão (a arte original, fundo verde).
  const logoTex = (() => {
    const cv = document.createElement("canvas"); cv.width = 1024; cv.height = 576;
    const x = cv.getContext("2d");
    x.fillStyle = "#02340e"; x.fillRect(0, 0, 1024, 576);
    const t = texturaCanvas(cv, false);
    const img = new Image();
    img.onload = () => { x.drawImage(img, 0, 0, 1024, 576); t.needsUpdate = true; pedirQuadro(); };
    img.onerror = () => { x.fillStyle = "#fbf5e6"; x.font = "700 150px 'Atkinson Hyperlegible', Verdana"; x.textAlign = "center"; x.fillText("Essência", 512, 330); t.needsUpdate = true; pedirQuadro(); };
    img.src = "assets/logo-essencia-placa.jpg";
    return t;
  })();
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.7), new THREE.MeshStandardMaterial({ map: logoTex, roughness: 0.55 }));
  logo.position.set(6.1, 0.55, 3.056); L.add(logo);
  const moldura = caixaXZ(5.46, 6.74, 3.05, 3.054, 0.74, 0x1b1712, 0.18, 0.01); L.add(moldura);

  // pisos
  const porcelanato = texturaPiso("#dfcfb1", "#d8c6a5", 4);                       // placas de 60 × 60 cm
  L.add(piso(0, 10, 0, 5.6, porcelanato, 2.4, { rugosidade: 0.55 }));
  L.add(piso(3.7, 10, 5.6, 11.5, porcelanato, 2.4, { rugosidade: 0.55 }));
  // cozinha com piso lavável, 3 mm acima do porcelanato (na mesma altura os dois pisos "brigam" e piscam)
  L.add(piso(7.3, 10, 0, 5.3, texturaPiso("#f3eee2", "#e6dcc6", 8), 1.2, { y: 0.005 }));
  L.add(pisoCor(-1.6, 0, 3.6, 11.5, 0xd8d2c4, 0.002));                           // calçada

  // paredes externas (cortadas a 1 m para ver dentro)
  parede(L, 0, 0, 10, 0);
  parede(L, 10, 0, 10, 11.5);
  parede(L, 3.7, 11.5, 10, 11.5);
  parede(L, 0, 0, 0, 5.6, [[4.3, 5.3]]);       // entrada principal de 1,00 m
  parede(L, 0, 5.6, 3.7, 5.6);
  parede(L, 3.7, 5.6, 3.7, 11.5);
  // paredes internas
  parede(L, 3.8, 0, 3.8, 2.3, [], 1.0, 0.1);    // área pet | balcão
  parede(L, 0, 2.7, 2.6, 2.7, [], 1.0, 0.1);    // fundo da área pet
  parede(L, 0.8, 3.9, 3.6, 3.9, [], 1.0, 0.1);  // passagem da área pet
  parede(L, 4.9, 3.0, 7.3, 3.0, [], 1.0, 0.1);  // fundo do balcão
  parede(L, 7.3, 0, 7.3, 5.3, [], 1.0, 0.1);    // cozinha
  parede(L, 8.2, 5.3, 10, 5.3, [], 1.0, 0.1);   // porta da cozinha 0,90 m
  parede(L, 4.9, 8.3, 6.5, 8.3, [], 1.0, 0.1);  // área tranquila
  parede(L, 6.5, 8.3, 6.5, 11.5, [], 1.0, 0.1);
  parede(L, 7.5, 6.6, 10, 6.6, [], 1.0, 0.1);   // banheiros
  parede(L, 7.5, 8.1, 10, 8.1, [], 1.0, 0.1);
  parede(L, 7.5, 9.6, 10, 9.6, [], 1.0, 0.1);
  parede(L, 7.5, 6.6, 7.5, 11.5, [[0.35, 1.25], [1.85, 2.75], [3.4, 4.3]], 1.0, 0.1);

  // 1. Entrada e piso tátil
  const tatil = new THREE.Group();
  const faixas = [], alertas = [];
  let faixa = (x1, z1, x2, z2) => {
    const L2 = Math.hypot(x2 - x1, z2 - z1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(Math.abs(x2 - x1) > 0.01 ? L2 : 0.25, 0.012, Math.abs(x2 - x1) > 0.01 ? 0.25 : L2), mat(COR.amarelo, { roughness: 0.6 }));
    m.position.set((x1 + x2) / 2, 0.008, (z1 + z2) / 2); m.receiveShadow = true; tatil.add(m);
  };
  const alerta = (x, z) => { const m = bloco(0.45, 0.016, 0.45, 0xe09a10, x, z, 0.002, 0.004); tatil.add(m); alertas.push([x, z]); };
  // Faixa direcional (NBR 16537): só leva aonde o cliente precisa chegar. Todo trecho termina
  // num alerta na frente de uma porta, do balcão ou de uma área — nunca numa parede vazia.
  // (No desenho do caderno, o risco do corredor ia até a parede da direita, entre a cozinha e os
  // banheiros, onde não há porta. A cozinha é só da equipe, então a faixa para no corredor dos banheiros.)
  const faixaBase = faixa;
  faixa = (x1, z1, x2, z2) => { faixaBase(x1, z1, x2, z2); faixas.push([x1, z1, x2, z2]); };
  faixa(-1.2, 4.8, 4.15, 4.8);    // calçada → entrada → corredor central
  faixa(4.15, 1.9, 4.15, 8.4);    // balcão ↔ salão ↔ área tranquila
  faixa(4.15, 5.8, 7.0, 5.8);     // salão → corredor dos banheiros
  faixa(7.0, 5.8, 7.0, 10.45);    // corredor dos banheiros, até a porta do acessível
  faixa(3.2, 3.15, 4.15, 3.15);   // corredor central → porta da área pet
  [[-1.2, 4.8], [4.15, 1.9], [4.15, 3.15], [4.15, 4.8], [4.15, 5.8], [4.15, 8.4], [3.2, 3.15], [7.0, 5.8],
   [7.0, 7.4], [7.0, 8.9], [7.0, 10.45]].forEach(([x, z]) => alerta(x, z));   // alertas: mudanças de direção e portas
  // Relevos do piso tátil (ABNT NBR 16537): no direcional, barras lineares no sentido da caminhada;
  // no alerta, pontos tronco-cônicos em grade. Desenhados com instâncias, uma chamada de desenho por tipo.
  {
    const relevo = mat(COR.amarelo, { roughness: 0.5 }), relevoAlerta = mat(0xe09a10, { roughness: 0.5 }), d = new THREE.Object3D();
    const dentroDeAlerta = (x, z) => alertas.some(([ax, az]) => Math.abs(x - ax) < 0.23 && Math.abs(z - az) < 0.23);
    const barras = [];
    faixas.forEach(([x1, z1, x2, z2]) => {
      const emX = Math.abs(x2 - x1) > 0.01, a = emX ? Math.min(x1, x2) : Math.min(z1, z2), b = emX ? Math.max(x1, x2) : Math.max(z1, z2);
      const n = Math.max(1, Math.round((b - a) / 0.25)), passo = (b - a) / n;
      for (let t = 0; t < n; t++) [-0.094, -0.031, 0.031, 0.094].forEach((off) => {
        const c = a + passo * (t + 0.5), x = emX ? c : x1 + off, z = emX ? z1 + off : c;
        if (!dentroDeAlerta(x, z)) barras.push([x, z, emX]);
      });
    });
    const geoBarra = new THREE.BoxGeometry(0.2, 0.004, 0.03);
    const instB = new THREE.InstancedMesh(geoBarra, relevo, barras.length);
    barras.forEach(([x, z, emX], i) => { d.position.set(x, 0.016, z); d.rotation.set(0, emX ? 0 : Math.PI / 2, 0); d.updateMatrix(); instB.setMatrixAt(i, d.matrix); });
    instB.receiveShadow = true; tatil.add(instB);
    const pontos = [];
    alertas.forEach(([ax, az]) => { for (let i = 0; i < 9; i++) for (let j = 0; j < 9; j++) pontos.push([ax - 0.2 + i * 0.05, az - 0.2 + j * 0.05]); });
    const instA = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.008, 0.0125, 0.004, 10), relevoAlerta, pontos.length);
    pontos.forEach(([x, z], i) => { d.position.set(x, 0.02, z); d.rotation.set(0, 0, 0); d.updateMatrix(); instA.setMatrixAt(i, d.matrix); });
    instA.receiveShadow = true; tatil.add(instA);
  }
  item(1, "Entrada e piso tátil", "porta de 1,00 m · faixa de 25 cm", "Os riscos do desenho viram piso tátil: a faixa direcional leva da entrada ao balcão, às mesas, à área tranquila, à área pet e às portas dos três banheiros. Os quadrados de alerta marcam onde o caminho muda e a frente de cada porta. A faixa não entra na cozinha, que é só da equipe.", DESENHO + " · ABNT NBR 16537", COR.amarelo, tatil);

  // 2. Área pet
  item(2, "Área pet", "≈ 3,80 × 2,70 m", "Espaço para quem vem com o cachorro, que a Ana sugeriu. Tem caminha, pote de água e piso fácil de limpar. Fica separada do salão e da cozinha.", DESENHO, COR_PET,
    (() => { const o = new THREE.Group(); o.add(piso(0.06, 3.75, 0.06, 2.65, tex("grama", texturaGrama), 1.0, { y: 0.004, rugosidade: 1 })); o.add(bloco(0.9, 0.18, 0.7, 0x8a6a4a, 0.8, 0.7, 0, 0.08)); o.add(bloco(0.8, 0.1, 0.6, 0xd9c2a0, 0.8, 0.7, 0.12, 0.05));
      cachorro(o, 0.78, 0.7, 0.2); planta(o, 3.45, 0.35, 1.1); planta(o, 0.35, 2.35, 0.9);
      const pote = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.09, 20), mat(COR.azul)); pote.position.set(2.0, 0.045, 0.5); pote.castShadow = true; o.add(pote);
      o.add(bloco(1.2, 0.45, 0.45, COR.madeira, 2.9, 2.2, 0, 0.05)); return o; })());

  // 3. Balcão
  item(3, "Balcão de atendimento", "≈ 1,90 m, com parte rebaixada de 0,75–0,85 m", "Onde o cliente faz e retira o pedido e paga. Uma parte do balcão fica mais baixa para quem usa cadeira de rodas, com pelo menos 0,90 m de largura.", DESENHO + " · ABNT NBR 9050", COR.roxo,
    (() => { const o = new THREE.Group(); o.add(piso(3.85, 7.25, 0.06, 2.95, tex("assoalho", () => texturaMadeira("#a9784a")), 1.6, { y: 0.004, rugosidade: 0.6 }));
      o.add(caixaXZ(4.94, 5.46, 1.12, 2.03, 1.01, COR.roxo, 0, 0.02)); o.add(caixaXZ(4.88, 5.52, 1.08, 2.07, 0.04, 0xece6dc, 1.01, 0.008));
      o.add(caixaXZ(4.94, 5.46, 2.07, 2.93, 0.76, 0x9a78b5, 0, 0.02)); o.add(caixaXZ(4.88, 5.52, 2.05, 2.97, 0.04, 0xece6dc, 0.76, 0.008));
      [1.12, 2.07].forEach((z0) => o.add(caixaXZ(4.94, 5.46, z0, z0 + (z0 < 2 ? 0.91 : 0.86), 0.08, 0x5a3f2c, 0, 0.01)));   // rodapé de madeira
      // balcão de trás: armário de madeira, tampo de inox e caixas de pizza prontas para sair
      movel(o, 6.6, 7.2, 0.1, 1.6, 0.9, 0xffffff, COR.inox, "x-");
      for (let k = 0; k < 5; k++) o.add(bloco(0.37, 0.045, 0.37, COR.kraft, 6.9, 0.45, 0.9 + k * 0.047, 0.006));
      o.children.filter((c) => c.isMesh && c.material.color && c.material.color.getHex() === 0xffffff && !c.material.map).forEach((c) => { c.material.map = tex("assoalhoEsc", () => texturaMadeira("#8a5f3c")); c.material.roughness = 0.6; });
      const tablet = bloco(0.24, 0.012, 0.17, 0x1c2326, 5.2, 2.5, 0.8, 0.006); tablet.rotation.z = 0.35; o.add(tablet);
      planta(o, 7.0, 2.7, 0.9); return o; })());

  // 4. Cozinha
  item(4, "Cozinha", "≈ 2,70 × 5,30 m (cerca de 14 m²)", "A mesma cozinha da Fase 1, agora dentro da loja: bancadas, pia, forno a gás de 45 × 60 cm (4 pizzas por fornada) e freezer. A porta dá para o corredor com piso tátil.", DESENHO + " · Pesquisa de preços", COR.amarelo,
    (() => { const o = new THREE.Group();
      // bancada de montagem: cubas de recheio, duas pizzas sendo montadas, a tábua e as formas embaixo
      mesaInox(o, 7.4, 8.0, 0.4, 4.2, 0.9, "x-");
      cubasDeMontagem(o, 7.58, 0.5, 2.0, 0.9);
      pizzaNaMesa(o, 7.78, 2.35, 0.9); pizzaNaMesa(o, 7.78, 2.85, 0.9);
      tabua(o, 7.72, 3.55, 0.9); bolasDeMassa(o, 7.72, 3.95, 0.9); formas(o, 7.7, 1.2, 0.2);
      // pia industrial com cuba no centro
      mesaInox(o, 8.9, 9.95, 0.06, 0.7, 0.9, "z-");
      cubaEmbutida(o, 9.2, 9.65, 0.15, 0.55); torneira(o, 9.425, 0.1, 0.9, 0.34, "z+");
      // forno MR Fogões com a porta para dentro da cozinha e o exaustor tracejado acima
      fornoMR(o, 9.665, 2.7, -Math.PI / 2); exaustorTracejado(L, 9.7, 2.7, -Math.PI / 2);
      // freezer horizontal (referência Philco PFH300B)
      freezerPhilco(o, 9.6475, 4.4, -Math.PI / 2);
      // bancada sem alérgenos: tábua e potes amarelos
      mesaInox(o, 8.4, 9.0, 0.06, 1.2, 0.9, "z-");
      o.add(bloco(0.46, 0.02, 0.32, COR.amarelo, 8.7, 0.7, 0.9, 0.006));
      o.add(bloco(0.16, 0.08, 0.12, 0xf6f3ec, 8.55, 0.3, 0.9, 0.01)); o.add(bloco(0.17, 0.02, 0.13, COR.amarelo, 8.55, 0.3, 0.98, 0.006));
      o.add(bloco(0.16, 0.08, 0.12, 0xf6f3ec, 8.8, 0.3, 0.9, 0.01)); o.add(bloco(0.17, 0.02, 0.13, COR.amarelo, 8.8, 0.3, 0.98, 0.006));
      return o; })());

  // 5. Salão principal
  const salao = new THREE.Group();
  mesa(salao, 4.95, 4.35, ["n", "s"]); mesa(salao, 6.45, 4.35, ["n", "s"]); mesa(salao, 4.95, 6.9, ["n", "s"]); mesa(salao, 6.45, 6.9, ["n", "s"]);
  pizzaNaMesa(salao, 4.95, 4.35); pizzaNaMesa(salao, 6.45, 6.9);
  planta(salao, 5.7, 8.05, 1.1);
  item(5, "Salão principal", "4 mesas de 0,80 × 0,80 m · altura 0,75 m", "A primeira área de mesas do desenho, perto do balcão. As mesas ficam afastadas para a cadeira de rodas passar, com o corredor de piso tátil no meio.", DESENHO + " · ABNT NBR 9050", COR.verde, salao);

  // 6. Área tranquila
  const calma = new THREE.Group();
  calma.add(piso(3.8, 6.4, 8.4, 11.4, tex("assoalho", () => texturaMadeira("#a9784a")), 1.6, { y: 0.004, rugosidade: 0.6 }));
  pufe(calma, 4.2, 8.95, 0x9a78b5); pufe(calma, 4.25, 9.5, 0x6aa37a);
  estante(calma, 6.15, 6.45, 9.45, 10.25);
  planta(calma, 6.2, 11.15, 0.9);
  [[5.6, 9.1, "lo"], [4.4, 10.6, "ns"], [5.7, 10.6, "ns"]].forEach(([x, z, lado]) => {
    const t = new THREE.Group();
    const tampo = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 40), mat(0xffffff, { map: tex("tampo", () => texturaMadeira("#c39462")), roughness: 0.55 })); tampo.position.y = 0.73; tampo.castShadow = true; t.add(tampo);
    const pe = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.71, 12), mat(0x3a3a3a)); pe.position.y = 0.355; t.add(pe);
    [-0.6, 0.6].forEach((d) => { const c = lado === "lo" ? bloco(0.42, 0.45, 0.42, COR.roxo, d, 0, 0, 0.06) : bloco(0.42, 0.45, 0.42, COR.roxo, 0, d, 0, 0.06); t.add(c); });
    t.position.set(x, 0, z); calma.add(t);
  });
  const luz = new THREE.PointLight(0xffc98a, 2.2, 3.5, 2); luz.position.set(5.2, 1.4, 9.9); calma.add(luz);
  item(6, "Área tranquila", "3 mesas redondas · ≈ 2,70 × 3,10 m", "A segunda área de mesas do desenho, separada por paredes: menos barulho e luz mais suave, para quem tem sensibilidade a som e a luz.", DESENHO + " (explicado pela Gabi)", COR.roxo, calma);

  // 7, 8 e 9. Banheiros
  // Banheiros. Paredes internas: x de 7,55 a 9,94 m; cada banheiro vai de z1 a z2.
  const louca = () => mat(0xffffff, { roughness: 0.22 });
  const cromado = () => mat(0xc9d0d2, { metalness: 0.85, roughness: 0.2 });
  // barra de apoio de inox: tubo de 35 mm a 40 mm da parede, com as duas fixações (flanges)
  const barraApoio = (o, a, b) => {
    const d = new THREE.Vector3().subVectors(b, a), L = d.length();
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, L, 14), cromado());
    t.position.copy(a).add(b).multiplyScalar(0.5); t.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); t.castShadow = true; o.add(t);
    return t;
  };
  const flange = (o, p, normal) => { const f = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.045, 14), cromado()); f.position.copy(p); f.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), normal); o.add(f); };
  const torneiraAlavanca = (o, x, z, y, paraZ = 1) => {
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.12, 14), cromado()); corpo.position.set(x, y + 0.06, z); o.add(corpo);
    const bica = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.12, 10), cromado()); bica.rotation.x = Math.PI / 2; bica.position.set(x, y + 0.11, z + paraZ * 0.06); o.add(bica);
    const alavanca = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.02), cromado()); alavanca.position.set(x + 0.05, y + 0.135, z); o.add(alavanca);
  };
  // Como as paredes, tudo é cortado a 1 m: a parte de baixo é sólida e a de cima vira contorno tracejado.
  const tracejadoAcima = (o, x1, x2, z1, z2, yTopo) => {
    const g = new THREE.BoxGeometry(x2 - x1 || 0.01, yTopo - 1.0, z2 - z1 || 0.01);
    const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineDashedMaterial({ color: 0x5b6468, dashSize: 0.04, gapSize: 0.03 }));
    l.computeLineDistances(); l.position.set((x1 + x2) / 2, 1.0 + (yTopo - 1.0) / 2, (z1 + z2) / 2); o.add(l);
  };
  const banheiro = (z1, z2, acessivel) => {
    const o = new THREE.Group();
    o.add(piso(7.55, 9.95, z1 + 0.05, z2 - 0.05, acessivel ? tex("azulejoAz", () => texturaAzulejo("#dbe7f2")) : tex("azulejo", () => texturaAzulejo()), 0.8, { y: 0.004, rugosidade: 0.55 }));
    const zN = z1 + 0.05, zS = z2 - (acessivel ? 0.06 : 0.05), xE = 9.94;
    if (!acessivel) {
      // ---- banheiro comum: bacia com caixa acoplada, bancada com cuba e gabinete, espelho, papeleira e lixeira ----
      const zc = (z1 + z2) / 2;
      o.add(bloco(0.18, 0.38, 0.4, 0xffffff, 9.84, zc, 0.38, 0.03));
      const bacia = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.4, 28), louca()); bacia.scale.set(1.35, 1, 1); bacia.position.set(9.55, 0.2, zc); bacia.castShadow = bacia.receiveShadow = true; o.add(bacia);
      const assento = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 28), mat(0xf4f4f2, { roughness: 0.22 })); assento.scale.set(1.35, 1, 1); assento.position.set(9.55, 0.415, zc); assento.castShadow = true; o.add(assento);
      o.add(caixaXZ(8.15, 8.85, zN, zN + 0.48, 0.8, 0xe9e3d8, 0, 0.012));                               // gabinete
      o.add(caixaXZ(8.12, 8.88, zN, zN + 0.5, 0.04, 0xf4f1ea, 0.8, 0.008));                             // tampo
      const cuba = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.12, 0.05, 24), mat(0xdfe5e8, { roughness: 0.22 })); cuba.position.set(8.5, 0.85, zN + 0.27); o.add(cuba);
      torneiraAlavanca(o, 8.5, zN + 0.06, 0.84);
      [8.32, 8.68].forEach((x) => o.add(caixaXZ(x - 0.004, x + 0.004, zN + 0.47, zN + 0.49, 0.6, 0xbfb6a8, 0.12, 0.002)));  // frestas das portas
      o.add(caixaXZ(8.18, 8.82, zN, zN + 0.012, 0.1, 0xcfe3ee, 0.9, 0.004));                             // espelho até o corte
      tracejadoAcima(o, 8.18, 8.82, zN, zN + 0.012, 1.6);
      const papel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 18), louca()); papel.rotation.x = Math.PI / 2; papel.position.set(9.5, 0.6, zN + 0.07); o.add(papel);
      const lixeira = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.1, 0.3, 18), cromado()); lixeira.position.set(9.15, 0.15, zN + 0.14); lixeira.castShadow = true; o.add(lixeira);
      return o;
    }
    // ---- banheiro acessível (ABNT NBR 9050) ----
    // Bacia convencional com válvula de descarga (sem caixa acoplada, para a barra do fundo ficar livre).
    // Eixo da bacia a 0,40 m da parede lateral; borda a 0,43 m do piso sem o assento.
    const eixo = zS - 0.4, frente = 9.32;
    const bacia = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.16, 0.43, 32), louca()); bacia.scale.set(1.55, 1, 1); bacia.position.set(9.62, 0.215, eixo); bacia.castShadow = bacia.receiveShadow = true; o.add(bacia);
    const borda = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 10, 32), louca()); borda.rotation.x = Math.PI / 2; borda.scale.set(1.55, 1, 1); borda.position.set(9.62, 0.43, eixo); o.add(borda);
    const assento = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.028, 10, 32), mat(0xf4f4f2, { roughness: 0.3 })); assento.rotation.x = Math.PI / 2; assento.scale.set(1.55, 1, 1); assento.position.set(9.62, 0.455, eixo); o.add(assento);
    o.add(bloco(0.16, 0.12, 0.22, 0xffffff, 9.86, eixo, 0.31, 0.03));                                     // fixação da bacia na parede
    o.add(caixaXZ(xE - 0.012, xE, eixo - 0.11, eixo + 0.11, 0.16, 0xd9dcdc, 0.86, 0.006));             // válvula de descarga (acionamento até 1,00 m)
    const botaoDesc = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.01, 18), cromado()); botaoDesc.rotation.z = Math.PI / 2; botaoDesc.position.set(xE - 0.017, 0.94, eixo); o.add(botaoDesc);
    // Barras de apoio a 0,75 m do piso: lateral (passa 0,50 m da frente da bacia), de fundo (0,80 m) e vertical (0,70 m).
    const V = (x, y, z) => new THREE.Vector3(x, y, z), naParedeS = zS - 0.04, naParedeE = xE - 0.04;
    const lat = [V(frente - 0.5, 0.75, naParedeS), V(xE - 0.1, 0.75, naParedeS)]; barraApoio(o, ...lat);
    lat.forEach((p) => flange(o, V(p.x, 0.75, zS - 0.02), V(0, 0, 1)));
    const fun = [V(naParedeE, 0.75, eixo - 0.4), V(naParedeE, 0.75, zS - 0.06)]; barraApoio(o, ...fun);
    fun.forEach((p) => flange(o, V(xE - 0.02, 0.75, p.z), V(1, 0, 0)));
    // barra vertical de 0,70 m (0,85 a 1,55 m): sólida até o corte de 1 m, tracejada acima
    barraApoio(o, V(frente - 0.3, 0.85, naParedeS), V(frente - 0.3, 1.0, naParedeS));
    flange(o, V(frente - 0.3, 0.85, zS - 0.02), V(0, 0, 1));
    tracejadoAcima(o, frente - 0.3 - 0.0175, frente - 0.3 + 0.0175, naParedeS - 0.0175, naParedeS + 0.0175, 1.55);
    // botão de emergência a 0,40 m do piso e papeleira ao alcance de quem está sentado
    o.add(caixaXZ(8.66, 8.78, zS - 0.012, zS, 0.12, 0xf2b632, 0.34, 0.006));
    const botaoSOS = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 16), mat(0xc8402f, { roughness: 0.4 })); botaoSOS.rotation.x = Math.PI / 2; botaoSOS.position.set(8.72, 0.4, zS - 0.02); o.add(botaoSOS);
    const papel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.1, 18), louca()); papel.rotation.x = Math.PI / 2; papel.position.set(9.12, 0.55, zS - 0.07); o.add(papel);
    // Lavatório suspenso, sem coluna: borda a 0,80 m e 0,73 m livres embaixo, torneira de alavanca, barras dos dois lados.
    const lx1 = 7.6, lx2 = 8.07, lz2 = zN + 0.38;
    const lav = caixaXZ(lx1, lx2, zN, lz2, 0.07, 0xffffff, 0.73, 0.03); lav.material.roughness = 0.22; o.add(lav);
    const cubaL = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.1, 0.05, 24), mat(0xdfe5e8, { roughness: 0.22 })); cubaL.scale.set(1, 1, 0.85); cubaL.position.set((lx1 + lx2) / 2, 0.79, zN + 0.2); o.add(cubaL);
    o.add(caixaXZ(lx1 + 0.12, lx2 - 0.12, zN, zN + 0.02, 0.38, 0xf2f2ef, 0.35, 0.01));                 // sifão e mão-francesa recolhidos
    torneiraAlavanca(o, (lx1 + lx2) / 2, zN + 0.05, 0.8);
    [lx1 + 0.02, lx2 + 0.06].forEach((x) => { barraApoio(o, V(x, 0.78, zN + 0.04), V(x, 0.78, lz2 + 0.04)); flange(o, V(x, 0.78, zN + 0.02), V(0, 0, 1)); });
    o.add(caixaXZ(lx1 + 0.02, lx2 - 0.02, zN, zN + 0.012, 0.1, 0xcfe3ee, 0.9, 0.004));                 // espelho: borda inferior a 0,90 m
    tracejadoAcima(o, lx1 + 0.02, lx2 - 0.02, zN, zN + 0.012, 1.8);
    // Áreas livres, desenhadas no piso junto com as medidas: giro de 1,50 m e transferência lateral de 0,80 × 1,20 m.
    const cGiro = V(8.55, 0.012, zS - 0.75);
    const giro = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.75, 64), new THREE.MeshBasicMaterial({ color: COR.azul })); giro.rotation.x = -Math.PI / 2; giro.position.copy(cGiro); giro.userData.dim = true; o.add(giro);
    const transf = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.2, 0.8)), new THREE.LineDashedMaterial({ color: COR.azul, dashSize: 0.06, gapSize: 0.04 }));
    transf.computeLineDistances(); transf.rotation.x = -Math.PI / 2; transf.position.set(xE - 0.6, 0.014, eixo - 0.19 - 0.4); transf.userData.dim = true; o.add(transf);
    return o;
  };
  item(7, "Banheiro feminino", "≈ 2,50 × 1,50 m", "Primeiro dos três banheiros do desenho, com porta para o corredor de piso tátil.", DESENHO, COR_LARANJA, banheiro(6.6, 8.1, false));
  item(8, "Banheiro masculino", "≈ 2,50 × 1,50 m", "Segundo banheiro, ao lado do feminino.", DESENHO, COR_LARANJA, banheiro(8.1, 9.6, false));
  item(9, "Banheiro acessível", "≈ 2,50 × 1,90 m (mínimo da norma: 1,50 × 1,70 m)", "Para quem usa cadeira de rodas, seguindo a ABNT NBR 9050: porta de 0,90 m, giro de 1,50 m, bacia a 0,43 m do piso com o eixo a 0,40 m da parede, barras de apoio lateral e de fundo a 0,75 m e barra vertical de 0,70 m, lavatório suspenso a 0,80 m com barras dos dois lados, espelho a partir de 0,90 m e botão de emergência a 0,40 m do piso.", DESENHO + " · ABNT NBR 9050", COR_LARANJA, banheiro(9.6, 11.5, true));

  // 10. Estacionamento do lado de fora
  const vagaTex = (() => {
    const cv = document.createElement("canvas"); cv.width = 128; cv.height = 256;
    const x = cv.getContext("2d");
    x.fillStyle = "#0b5fb0"; x.fillRect(0, 0, 128, 256);
    x.strokeStyle = "#ffffff"; x.lineWidth = 6; x.strokeRect(4, 4, 120, 248);
    x.fillStyle = "#ffffff"; x.font = "700 64px Verdana"; x.textAlign = "center"; x.fillText("♿", 64, 150);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const zebra = (() => {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const x = cv.getContext("2d"); x.fillStyle = "#5e6466"; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = "#f2b632"; x.lineWidth = 14;
    for (let k = -128; k < 256; k += 36) { x.beginPath(); x.moveTo(k, 128); x.lineTo(k + 128, 0); x.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 4); return t;
  })();
  item(10, "Estacionamento (lado de fora)", "vaga de 2,50 × 5,00 m + faixa de 1,20 m", "Fica do lado de fora, como no desenho. A vaga para pessoa com deficiência tem a faixa listrada ao lado para a cadeira de rodas sair do carro, e a calçada leva até a entrada.", DESENHO + " · ABNT NBR 9050", COR_ROSA,
    (() => {
      const o = new THREE.Group();
      o.add(pisoCor(0, 3.7, 5.75, 11.5, 0x6f7476, 0.002));
      const vg = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 5.0), new THREE.MeshStandardMaterial({ map: vagaTex, roughness: 0.9 })); vg.rotation.x = -Math.PI / 2; vg.position.set(1.25, 0.005, 8.6); vg.receiveShadow = true; o.add(vg);
      const fx = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 5.0), new THREE.MeshStandardMaterial({ map: zebra, roughness: 0.9 })); fx.rotation.x = -Math.PI / 2; fx.position.set(3.1, 0.005, 8.6); fx.receiveShadow = true; o.add(fx);
      const carro = new THREE.Group();
      const lataria = bloco(1.75, 0.55, 4.1, 0xc4cacd, 0, 0, 0.3, 0.14); lataria.material.roughness = 0.3; lataria.material.metalness = 0.55; carro.add(lataria);
      const cabine = bloco(1.5, 0.48, 2.05, 0x2c3e4a, 0, -0.2, 0.85, 0.12); cabine.material.roughness = 0.06; cabine.material.metalness = 0.7; carro.add(cabine);
      const teto = bloco(1.42, 0.04, 1.6, 0xc4cacd, 0, -0.25, 1.33, 0.02); teto.material.roughness = 0.3; teto.material.metalness = 0.55; carro.add(teto);
      [-0.6, 0.6].forEach((dx) => { const f = bloco(0.32, 0.1, 0.04, 0xfff6dc, dx, 2.04, 0.62, 0.02); f.material.emissive.setHex(0x40381f); carro.add(f); });
      [[-0.8, -1.35], [0.8, -1.35], [-0.8, 1.35], [0.8, 1.35]].forEach(([a, c]) => { const rd = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 20), mat(0x222222)); rd.rotation.z = Math.PI / 2; rd.position.set(a, 0.32, c); rd.castShadow = true; carro.add(rd); });
      carro.position.set(1.25, 0, 8.7); o.add(carro);
      return o;
    })());

  // pessoas para comparar
  cadeirante(L, 5.7, 5.8, -Math.PI / 2);
  pessoa(L, -0.8, 5.5);

  // plantas na entrada (dentro e na calçada), fora do vão da porta (4,30 a 5,30 m)
  planta(L, 0.35, 4.05); planta(L, 0.35, 5.45, 0.9); planta(L, -0.9, 3.85, 1.15); planta(L, -0.9, 5.75, 1.15);
  planta(L, -1.5, 4.3, 0.9); planta(L, -1.5, 6.6, 1.2); planta(L, -1.5, 9.0, 1.0); planta(L, -1.5, 11.2, 1.25);
  planta(L, 3.95, 0.35, 0.9); planta(L, 9.7, 5.8, 1.0); planta(L, 4.0, 11.15, 1.0);

  // Giro de 1,50 m no hall de entrada: entre as paredes de 3,95 m e 5,54 m sobram 1,59 m. Cabe.
  const giroHall = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.75, 64), new THREE.MeshBasicMaterial({ color: COR.azul }));
  giroHall.rotation.x = -Math.PI / 2; giroHall.position.set(1.9, 0.012, 4.75); giroHall.userData.dim = true; L.add(giroHall);
  const giroAlvo = new THREE.Mesh(new THREE.CircleGeometry(0.72, 64), new THREE.MeshBasicMaterial({ color: COR.azul, transparent: true, opacity: 0.12 }));
  giroAlvo.rotation.x = -Math.PI / 2; giroAlvo.position.set(1.9, 0.011, 4.75); giroAlvo.userData.dim = true; L.add(giroAlvo);
  nota("giro de 1,50 m", V(1.9, 0.1, 4.2), L);

  // Lente "Para quem": a cadeira de rodas faz o percurso do piso tátil, da calçada ao banheiro acessível.
  const rota = new THREE.CatmullRomCurve3([[-1.2, 4.8], [1.9, 4.8], [4.15, 4.8], [4.15, 5.8], [5.6, 5.8], [7.0, 5.8], [7.0, 8.0], [7.0, 10.1]]
    .map(([x, z]) => V(x, 0, z)), false, "catmullrom", 0.15);
  const viajante = cadeirante(L, -1.2, 4.8, 0);
  viajante.userData.person = false;
  visivelSoNaLente(viajante, "quem");
  const posicionar = (k) => { const p = rota.getPointAt(k), t = rota.getTangentAt(k); viajante.position.set(p.x, 0, p.z); viajante.rotation.y = Math.atan2(t.x, t.z); };
  viajante.userData.anim = calmo() ? null : (t) => posicionar((t * 0.045) % 1);
  posicionar(0.55);

  // Lente "O negócio": quantos lugares e quanto a cozinha produz.
  [["8 lugares no salão", V(5.7, 1.9, 6.2)], ["6 lugares na área tranquila", V(4.9, 1.9, 10.6)], ["≈ 15 pizzas por hora", V(8.6, 1.9, 3.2)]]
    .forEach(([texto, pos]) => visivelSoNaLente(rotulo(texto, "note lente", pos, L), "negocio"));

  // medidas
  cota(V(0, 0.03, -0.6), V(10, 0.03, -0.6), "10,00 m", L);
  cota(V(10.6, 0.03, 0), V(10.6, 0.03, 11.5), "11,50 m", L);
  cota(V(7.3, 1.15, -0.25), V(10, 1.15, -0.25), "2,70 m", L, { azul: true });
  cota(V(0, 1.15, -0.25), V(3.8, 1.15, -0.25), "3,80 m", L, { azul: true });
  cota(V(-0.3, 0.03, 4.3), V(-0.3, 0.03, 5.3), "1,00 m", L);
  cota(V(0, 0.03, 11.85), V(2.5, 0.03, 11.85), "2,50 m", L);
  cota(V(2.5, 0.03, 11.85), V(3.7, 0.03, 11.85), "1,20 m", L, { azul: true });
  cota(V(10.3, 1.15, 9.6), V(10.3, 1.15, 11.5), "1,90 m", L);
  nota("loja ≈ 93 m² construídos", V(6.0, 0.06, 2.0), L);
  nota("cozinha ≈ 14 m²", V(8.6, 0.06, 2.0), L);
  nota("piso tátil", V(2.0, 0.06, 4.55), L);
  return { g, itens, tatil };
}

function cenaCaixa() {
  const g = new THREE.Group(), itens = [];
  g.add(chao(4));
  const L = 0.36, H = 0.045, e = 0.003, kraft = COR.kraft;
  const base = new THREE.Group();
  base.add(bloco(L + 2 * e, e, L + 2 * e, kraft, 0, 0, 0, 0.001));
  base.add(bloco(L + 2 * e, H, e, kraft, 0, -L / 2 - e / 2, e, 0.001));
  base.add(bloco(L + 2 * e, H, e, kraft, 0, L / 2 + e / 2, e, 0.001));
  base.add(bloco(e, H, L, kraft, -L / 2 - e / 2, 0, e, 0.001));
  base.add(bloco(e, H, L, kraft, L / 2 + e / 2, 0, e, 0.001));
  base.traverse((o) => { if (o.isMesh) o.userData.item = 1; });
  g.add(base);
  const pizza = fazerPizza(); pizza.position.y = e + 0.001; pizza.traverse((o) => { if (o.isMesh) o.userData.item = 2; }); g.add(pizza);

  const pivo = new THREE.Group(); pivo.position.set(0, H + e, -L / 2 - e);
  const topo = new THREE.Mesh(new THREE.BoxGeometry(L + 4 * e, e, L + 4 * e), [mat(kraft), mat(kraft), new THREE.MeshStandardMaterial({ map: texturaTampa(), roughness: 0.85 }), mat(kraft), mat(kraft), mat(kraft)]);
  topo.position.set(0, e / 2, L / 2 + e); topo.castShadow = true; pivo.add(topo);
  const aba = bloco(L + 4 * e, 0.03, e, kraft, 0, L + 3 * e, -0.03 + e, 0.001); pivo.add(aba);
  const etq = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.075), new THREE.MeshStandardMaterial({ map: texturaEtiqueta(), roughness: 0.6 }));
  etq.rotation.x = -Math.PI / 2; etq.position.set(L / 2 - 0.06, e + 0.0008, L - 0.03); etq.userData.item = 3; pivo.add(etq);
  const lacre = bloco(0.05, 0.02, 0.002, COR.amarelo, 0, L + 4 * e, -0.025 + e, 0.0005); lacre.userData.item = 4; pivo.add(lacre);
  pivo.traverse((o) => { if (o.isMesh && !o.userData.item) o.userData.item = 1; });
  g.add(pivo);
  g.userData.pivo = pivo;
  // papelão kraft com fibras em todas as faces lisas da caixa (menos a tampa impressa e a etiqueta)
  const kraftTex = tex("kraft", texturaKraft);
  g.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { if (m.isMeshStandardMaterial && !m.map && m.color && m.color.getHex() === COR.kraft) { m.map = kraftTex; m.color.setHex(0xffffff); m.roughness = 0.9; } }); });

  itens.push({ n: 1, nome: "Caixa de pizza", medida: "36 × 36 cm por dentro · 4,5 cm de altura", desc: "Papelão kraft micro-ondulado (onda E, cerca de 1,5 mm), uma peça só, com corte e vinco, sem cola. Logo e slogan em uma cor, tinta à base de água.", fonte: FONTE.plano + " (ficha técnica da embalagem)", cor: COR.kraft, obj: base, centro: new THREE.Vector3(0, 0.03, 0) });
  itens.push({ n: 2, nome: "Pizza grande", medida: "35 cm · 8 fatias", desc: "Sobra 0,5 cm de folga de cada lado dentro da caixa, para a pizza não encostar na parede.", fonte: FONTE.plano, cor: 0xf6c25a, obj: pizza, centro: new THREE.Vector3(0, 0.02, 0) });
  itens.push({ n: 3, nome: "Etiqueta acessível", medida: "9 cm", desc: "Colorida, com o nome do sabor em letra grande, Braille em relevo, pictograma e alérgenos.", fonte: FONTE.plano, cor: COR.vermelho, obj: etq, centro: new THREE.Vector3(L / 2 - 0.06, H + 0.01, L / 2 - 0.03) });
  itens.push({ n: 4, nome: "Lacre", medida: "adesivo de papel", desc: "Fica na frente da caixa e mostra se ela foi aberta antes de chegar ao cliente.", fonte: FONTE.plano, cor: COR.amarelo, obj: lacre, centro: new THREE.Vector3(0, 0.03, L / 2) });

  cota(new THREE.Vector3(-L / 2, 0.002, L / 2 + 0.05), new THREE.Vector3(L / 2, 0.002, L / 2 + 0.05), "36 cm", g, { tique: 0.015 });
  cota(new THREE.Vector3(L / 2 + 0.05, 0.002, -L / 2), new THREE.Vector3(L / 2 + 0.05, 0.002, L / 2), "36 cm", g, { tique: 0.015 });
  cota(new THREE.Vector3(-L / 2 - 0.04, 0, L / 2), new THREE.Vector3(-L / 2 - 0.04, H, L / 2), "4,5 cm", g, { tique: 0.015 });
  const dp = cota(new THREE.Vector3(-0.175, 0.03, -0.02), new THREE.Vector3(0.175, 0.03, -0.02), "pizza Ø 35 cm", g, { tique: 0.015, azul: true });
  dp.userData.soAberta = true;
  return { g, itens };
}

function cenaPizza() {
  const g = new THREE.Group(), itens = [];
  g.add(chao(3));
  const tabua = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.015, 64), mat(COR.madeira)); tabua.position.y = 0.0075; tabua.receiveShadow = tabua.castShadow = true; g.add(tabua);
  const pizza = fazerPizza(); pizza.position.y = 0.016; g.add(pizza);
  pizza.traverse((o) => { if (o.isMesh) o.userData.item = 1; });
  pizza.userData.fatias[0].traverse((o) => { if (o.isMesh) o.userData.item = 2; });
  g.userData.pizza = pizza;
  itens.push({ n: 1, nome: "Pizza grande", medida: "Ø 35 cm · cerca de 962 cm²", desc: "Tamanho único da Fase 1. Muçarela: 180 g em vários sabores do cardápio; cada sabor mostra ingredientes, quantidades e alérgenos.", fonte: FONTE.plano + " e " + FONTE.menu, cor: 0xf6c25a, obj: pizza, centro: new THREE.Vector3(0, 0.02, 0) });
  itens.push({ n: 2, nome: "Uma fatia", medida: "1 de 8 · 45° · borda ≈ 13,7 cm", desc: "A borda de cada fatia mede π × 35 ÷ 8 ≈ 13,7 cm. O pepperoni em forma de coração é o mesmo do logo.", fonte: FONTE.calc, cor: COR.vermelho, obj: pizza.userData.fatias[0], centro: new THREE.Vector3(0.09, 0.03, -0.04) });
  cota(new THREE.Vector3(-0.175, 0.05, 0.23), new THREE.Vector3(0.175, 0.05, 0.23), "Ø 35 cm", g, { tique: 0.015 });
  nota("8 fatias de 45°", new THREE.Vector3(-0.08, 0.06, -0.12), g);
  return { g, itens };
}

// ---------- Dados de cada vista ----------
const VISTAS = {
  cozinha: {
    titulo: "Peças da cozinha", rotuloCanvas: "Maquete 3D da cozinha da Fase 1, de 4,00 por 3,50 metros, com 8 áreas numeradas em sentido único, do recebimento até a saída das entregas.",
    casa: { pos: [3.4, 6.2, 5.2], alvo: [0, 0.2, 0.15] }, dist: [2.5, 14], sombra: 5, ferramentas: ["btnFlow", "btnPerson"],
    medidas: [["Cozinha", "4,00 × 3,50 m = 14 m²", "Plano (cerca de 14 m²) · lados: proposta"], ["Circulação livre", "2,20 m entre as bancadas", "Proposta · NBR 9050 pede ≥ 0,90 m"], ["Portas", "0,90 m livres", "NBR 9050 (mínimo 0,80 m)"], ["Forno a gás", "45 × 60 cm por dentro · 4 pizzas", "Plano financeiro (MR Fogões)"], ["Freezer horizontal", "≈ 300 L, seminovo (≈ 1,09 × 0,62 m)", "Plano financeiro · referência Philco PFH300B"], ["Pia industrial", "1,20 × 0,60 m, cuba no centro", "Plano financeiro (Nortinox)"], ["Bancadas", "0,60 a 0,70 m de fundo · 0,90 m de altura", "Proposta"]],
    notaTabela: "O plano define a cozinha de cerca de 14 m². A posição das peças e os lados de 4,00 × 3,50 m são uma proposta ilustrativa do grupo. As paredes aparecem cortadas a 1 m para dar para ver dentro."
  },
  loja: {
    titulo: "Peças da loja (planta do grupo)", rotuloCanvas: "Maquete 3D da loja completa da Fase 2, feita a partir da planta desenhada pelo grupo: cerca de 10 por 11,5 metros, uns 93 metros quadrados construídos. Tem entrada com piso tátil, área pet, balcão, cozinha de 14 metros quadrados, salão com 4 mesas, área tranquila com 3 mesas redondas, banheiros feminino, masculino e acessível, e estacionamento do lado de fora com vaga para pessoa com deficiência.",
    casa: { pos: [7.6, 10.4, 11.2], alvo: [0.2, 0, 0.4] }, dist: [4, 32], sombra: 9, ferramentas: [],
    medidas: [["Loja", "≈ 10,00 × 11,50 m · ≈ 93 m² construídos", "Desenho do grupo · planilha (ponto de 100 m²)"], ["Cozinha", "≈ 2,70 × 5,30 m (≈ 14 m²)", "Desenho do grupo"], ["Área pet", "≈ 3,80 × 2,70 m", "Desenho do grupo (ideia da Ana)"], ["Balcão", "parte rebaixada 0,75–0,85 m · ≥ 0,90 m de largura", "ABNT NBR 9050"], ["Salão principal", "4 mesas · 0,80 × 0,80 m · altura 0,75 m", "Desenho · NBR 9050 (0,75 a 0,85 m)"], ["Área tranquila", "3 mesas redondas · menos som e luz suave", "Desenho do grupo (Gabi)"], ["Banheiros", "feminino e masculino ≈ 2,50 × 1,50 m · acessível ≈ 2,50 × 1,90 m", "Desenho · NBR 9050 (acessível ≥ 1,50 × 1,70 m)"], ["Portas", "entrada 1,00 m · demais 0,90 m", "NBR 9050 (mínimo 0,80 m)"], ["Piso tátil", "faixa direcional de 25 cm e alertas nas mudanças de caminho", "Desenho · ABNT NBR 16537"], ["Estacionamento", "vaga 2,50 × 5,00 m + faixa de 1,20 m", "Desenho (lado de fora) · NBR 9050"]],
    notaTabela: "Planta baseada no desenho do caderno do grupo, explicado pela Gabi em 31/10/2026. As medidas são aproximadas, tiradas da proporção do desenho para um ponto de cerca de 100 m² (planilha de gastos). Confirmar no imóvel.",
    // As quatro perguntas da banca. Cada lente acende uma parte do 3D e troca o painel.
    lentes: {
      cabe: {
        titulo: "Cabe no espaço?", tabela: true
      },
      quem: {
        titulo: "Para quem foi pensado?", realce: [1, 2, 3, 6, 9, 10]
      },
      norma: {
        titulo: "Segue a NBR 9050?", realce: [1, 3, 5, 9, 10]
      },
      negocio: {
        titulo: "É um negócio?", realce: [3, 4, 5, 6]
      }
    }
  },
  caixa: {
    titulo: "Partes da caixa", rotuloCanvas: "Caixa de pizza em 3D: 36 por 36 centímetros por dentro e 4,5 centímetros de altura, de papelão kraft, com o logo na tampa, a etiqueta acessível de 9 centímetros e o lacre na frente. Dentro, a pizza de 35 centímetros.",
    casa: { pos: [0.5, 0.42, 0.6], alvo: [0, 0.03, 0] }, dist: [0.3, 2], sombra: 0.6, ferramentas: ["btnLid"],
    medidas: [["Medida interna", "36 × 36 cm", "Plano (ficha técnica da embalagem)"], ["Altura", "4,5 cm", "Plano"], ["Pizza", "35 cm · 8 fatias", "Plano"], ["Folga", "0,5 cm de cada lado", "Cálculo (36 − 35) ÷ 2"], ["Material", "kraft micro-ondulado, onda E ≈ 1,5 mm", "Plano"], ["Etiqueta", "9 cm, com Braille e alérgenos", "Plano"], ["Impressão", "1 cor (verde), tinta à base de água", "Plano"]],
    notaTabela: "Proposta da embalagem. Medidas, material e preço ainda precisam ser confirmados com fornecedores."
  },
  pizza: {
    titulo: "A pizza", rotuloCanvas: "Pizza em 3D de 35 centímetros, cortada em 8 fatias de 45 graus, com um pepperoni em forma de coração. Uma fatia pode ser servida.",
    casa: { pos: [0.34, 0.36, 0.44], alvo: [0, 0.02, 0] }, dist: [0.22, 1.6], sombra: 0.5, ferramentas: ["btnSlice"],
    medidas: [["Diâmetro", "35 cm", "Plano"], ["Área", "≈ 962 cm²", "Cálculo π × 17,5²"], ["Fatias", "8, de 45° cada", "Plano"], ["Borda de cada fatia", "≈ 13,7 cm", "Cálculo π × 35 ÷ 8"], ["Preço médio", "R$ 73,64 (21 sabores)", "Cardápio do site"]],
    notaTabela: "A espessura é ilustrativa. Ingredientes e gramas de cada sabor estão na ficha técnica do plano de negócios."
  }
};

// ---------- Estado e interface ----------
let atual = null, montado = null, girar = false, vistaDeCima = false, tampaAberta = false, fatiaServida = false, lente = null;
const ORDEM_LENTES = [null, "cabe", "quem", "norma", "negocio"];
// Modo foto (espaco-3d.html?captura#loja): só o 3D na tela, parado, para tirar print para o trabalho.
if (new URLSearchParams(location.search).has("captura")) { document.body.classList.add("modo-captura"); girar = false; }
const botoes = { top: $("btnTop"), med: $("btnMeasures"), flow: $("btnFlow"), pes: $("btnPerson"), lid: $("btnLid"), slice: $("btnSlice"), spin: $("btnSpin"), reset: $("btnReset") };
botoes.spin.setAttribute("aria-pressed", String(girar));
let tweens = [];
const tween = (dur, passo, fim, camera = false) => { if (calmo() || dur === 0) { passo(1); fim && fim(); return; } tweens.push({ t0: performance.now(), dur, passo, fim, camera }); };
const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function moverCamera(pos, alvo, dur = 900) {
  const p0 = camera.position.clone(), a0 = controls.target.clone();
  tween(dur, (k) => { const e = suave(k); camera.position.lerpVectors(p0, pos, e); controls.target.lerpVectors(a0, alvo, e); }, null, true);
}
function casa(dur = 900) {
  if (!controls) return;
  const v = VISTAS[atual];
  vistaDeCima = false; botoes.top.setAttribute("aria-pressed", "false"); botoes.top.lastChild.textContent = " Ver de cima";
  moverCamera(new THREE.Vector3(...v.casa.pos), new THREE.Vector3(...v.casa.alvo), dur);
}

function limparCena() {
  if (!montado) return;
  scene.remove(montado.g);
  montado.g.traverse((o) => {
    if (o.isCSS2DObject && o.element) o.element.remove();
    if (o.geometry) o.geometry.dispose();
    if (o.material) [].concat(o.material).forEach((m) => { m.map && m.map.dispose(); m.dispose(); });
  });
  montado = null;
}

let sujo = 2; // quadros que ainda precisam ser desenhados
const pedirQuadro = () => { sujo = 2; };

function montar(nome, primeira = false) {
  limparCena();
  pedirQuadro();
  atual = nome;
  const v = VISTAS[nome];
  montado = nome === "cozinha" ? cenaCozinha(false) : nome === "loja" ? cenaLoja() : nome === "caixa" ? cenaCaixa() : cenaPizza();
  scene.add(montado.g);
  tampaAberta = false; fatiaServida = false;
  if (nome === "caixa") { montado.g.userData.pivo.rotation.x = -1.15; tampaAberta = true; }

  // luz e sombra na escala da cena (só quando há 3D)
  const s = v.sombra;
  if (renderer) {
  sol.position.set(s * 0.9 + v.casa.alvo[0], s * 1.6, s * 0.7 + v.casa.alvo[2]);
  sol.target.position.set(...v.casa.alvo);
  Object.assign(sol.shadow.camera, { left: -s * 1.4, right: s * 1.4, top: s * 1.4, bottom: -s * 1.4, near: 0.01, far: s * 6 });
  sol.shadow.camera.updateProjectionMatrix();
  controls.minDistance = v.dist[0]; controls.maxDistance = v.dist[1];
  // Profundidade na escala da cena: a loja é medida em metros, a pizza em centímetros.
  camera.near = v.dist[0] * 0.05; camera.far = v.dist[1] * 4; camera.updateProjectionMatrix();
  if (gtao) { try { gtao.updateGtaoMaterial({ radius: s * 0.08, distanceExponent: 1.4, thickness: s * 0.08, scale: 1.2, samples: 16 }); } catch (e) {} }
  montado.g.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => { if (m.isMeshStandardMaterial) m.envMapIntensity = 0.35; }); });
  }

  // interface
  document.querySelectorAll(".v3d-tabs [role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.view === nome)));
  $("v3d-panel").setAttribute("aria-labelledby", "tab-" + nome);
  canvas.setAttribute("aria-label", v.rotuloCanvas);
  ["btnFlow", "btnPerson", "btnLid", "btnSlice"].forEach((id) => { $(id).hidden = !v.ferramentas.includes(id); });
  botoes.med.hidden = !!v.lentes;        // na loja, as medidas fazem parte da lente "Cabe"
  if (!v.lentes) botoes.med.setAttribute("aria-pressed", "true");
  $("lentes").hidden = !v.lentes;
  botoes.flow.setAttribute("aria-pressed", "true"); botoes.pes.setAttribute("aria-pressed", "true");
  botoes.lid.setAttribute("aria-pressed", String(tampaAberta)); botoes.lid.lastChild.textContent = tampaAberta ? " Fechar a tampa" : " Abrir a tampa";
  botoes.slice.setAttribute("aria-pressed", "false"); botoes.slice.lastChild.textContent = " Servir uma fatia";
  aplicarMedidas();
  $("legendTitle").textContent = v.titulo;
  $("legendList").innerHTML = montado.itens.map((it) => `<li><button type="button" data-n="${it.n}" aria-pressed="false"><b>${it.n}</b><i style="background:${hex(it.cor)}"></i><span>${it.nome}</span></button></li>`).join("");
  $("legendList").querySelectorAll("button").forEach((b) => b.addEventListener("click", () => selecionar(Number(b.dataset.n), true)));
  $("measureBody").innerHTML = v.medidas.map(([a, b, c]) => `<tr><th scope="row">${a}</th><td>${b}</td><td>${c}</td></tr>`).join("");
  $("tableNote").textContent = v.notaTabela;
  info.hidden = true;
  aplicarLente(null, false);
  $("lenteAviso").textContent = "";
  if (controls) {
    if (primeira) { camera.position.set(...v.casa.pos).multiplyScalar(1.35); controls.target.set(...v.casa.alvo); }
    casa(primeira ? 1400 : 700);
  }
  history.replaceState(null, "", "#" + nome);
}

function aplicarMedidas() {
  const on = botoes.med.getAttribute("aria-pressed") === "true";
  labelsBox.classList.toggle("no-dims", !on);
  montado.g.traverse((o) => { if (o.userData.dim && !o.isCSS2DObject) o.visible = on; });
  montado.g.traverse((o) => { if (o.userData.soAberta) o.traverse((c) => { c.visible = on && tampaAberta; }); });
}

// ---------- Lentes (as quatro perguntas da banca) ----------
// Apaga o que a pergunta não destaca. Em vez de transparência (que vira "vidro" e briga com o piso logo abaixo),
// a peça fica opaca, cor de creme e sem textura, como a maquete branca que os arquitetos usam para o contexto.
const CREME_APAGADO = new THREE.Color(0xe9e0cf);
function realcar(lista) {
  montado.g.traverse((o) => {
    if (o.isCSS2DObject && o.userData.num !== undefined) o.element.classList.toggle("apagado", !!lista && !lista.includes(o.userData.num));
    if (!o.isMesh || o.userData.item === undefined) return;
    [].concat(o.material).forEach((m) => {
      if (!m.color) return;
      if (!m.userData.original) m.userData.original = { cor: m.color.clone(), map: m.map, rug: m.roughness };
      const apagar = !!lista && !lista.includes(o.userData.item), orig = m.userData.original;
      m.color.copy(apagar ? orig.cor.clone().lerp(CREME_APAGADO, 0.85) : orig.cor);
      m.map = apagar ? null : orig.map;
      if (m.roughness !== undefined) m.roughness = apagar ? 1 : orig.rug;
      m.needsUpdate = true;
    });
  });
}
function aplicarLente(nome, anunciar = true) {
  const v = VISTAS[atual];
  lente = v.lentes && nome ? nome : null;
  const L = lente ? v.lentes[lente] : null;
  document.querySelectorAll("#lentes [data-lente]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lente === lente)));
  if (v.lentes) {
    // medidas e pessoas seguem a lente; sem lente a loja aparece limpa, só com os números das áreas
    botoes.med.setAttribute("aria-pressed", String(lente === "cabe"));
    aplicarMedidas();
    const pessoas = lente === "cabe" || lente === "quem";
    montado.g.traverse((o) => { if (o.userData.person) o.traverse((c) => { c.visible = pessoas; }); });
    montado.g.traverse((o) => { if (o.userData.lente) o.visible = o.userData.lente === lente; });
    if (montado.tatil) montado.tatil.traverse((o) => { if (o.isMesh) { o.userData.brilho = lente === "quem" ? 0x6b4800 : 0x000000; o.material.emissive.setHex(o.userData.brilho); } });
    realcar(L && L.realce ? L.realce : null);
  }
  // painel único: sem lente, peças e medidas; com lente, a resposta daquela pergunta
  $("lenteCard").hidden = !L;
  if (L) { $("lenteTitulo").textContent = L.titulo; $("lenteCorpo").innerHTML = $("texto-" + lente).innerHTML; }
  document.querySelector(".v3d-legend").hidden = !!L;
  document.querySelector(".v3d-table").hidden = !!L && !L.tabela;
  if (anunciar) $("lenteAviso").textContent = L ? "Mostrando: " + L.titulo : "Mostrando a loja sem lente";
  pedirQuadro();
}

let selecionado = null;
function selecionar(n, mover = false) {
  const it = montado.itens.find((i) => i.n === n);
  if (!it) {
    montado.g.traverse((o) => { if (o.isMesh && o.userData.item !== undefined && o.material.emissive) o.material.emissive.setHex(o.userData.brilho || 0x000000); });
    labelsBox.querySelectorAll(".lbl.num").forEach((el) => el.classList.remove("hl"));
    $("legendList").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", "false"));
    selecionado = null;
    return;
  }
  montado.g.traverse((o) => { if (o.isMesh && o.userData.item !== undefined && o.material.emissive) o.material.emissive.setHex(o.userData.item === n ? 0x3d2a00 : (o.userData.brilho || 0x000000)); });
  labelsBox.querySelectorAll(".lbl.num").forEach((el) => el.classList.toggle("hl", el.textContent === String(n)));
  $("legendList").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String(Number(b.dataset.n) === n)));
  info.style.setProperty("--cor-item", hex(it.cor));
  info.innerHTML = `<strong><i aria-hidden="true"></i>${it.n}. ${it.nome}</strong><span class="size">${it.medida}</span><p>${it.desc}</p><p><small>Fonte: ${it.fonte}</small></p>`;
  info.hidden = false;
  selecionado = n;
  if (mover && controls) {
    const c = it.centro, v = VISTAS[atual], esc = v.sombra / 5;
    const dir = camera.position.clone().sub(controls.target).normalize();
    moverCamera(c.clone().add(dir.multiplyScalar(Math.max(v.dist[0] * 1.2, 2.6 * esc))), c, 800);
    girar = false; botoes.spin.setAttribute("aria-pressed", "false");
  }
}

// toque / clique numa peça
const ray = new THREE.Raycaster(), ponteiro = new THREE.Vector2();
let down = null;
canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY]; $("hint").classList.add("gone"); });
canvas.addEventListener("pointerup", (e) => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
  const r = canvas.getBoundingClientRect();
  ponteiro.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ponteiro, camera);
  const hit = ray.intersectObject(montado.g, true).find((h) => h.object.userData.item !== undefined && h.object.visible);
  if (hit) selecionar(hit.object.userData.item);
  else { info.hidden = true; selecionar(-1); }
});

// botões
document.querySelectorAll(".v3d-tabs [role=tab]").forEach((b, i, todos) => {
  b.addEventListener("click", () => montar(b.dataset.view));
  b.addEventListener("keydown", (e) => {
    if (!["ArrowRight", "ArrowLeft"].includes(e.key)) return;
    const prox = todos[(i + (e.key === "ArrowRight" ? 1 : todos.length - 1)) % todos.length];
    prox.focus(); prox.click();
  });
});
botoes.top.addEventListener("click", () => {
  if (!controls) return;
  vistaDeCima = !vistaDeCima;
  botoes.top.setAttribute("aria-pressed", String(vistaDeCima));
  botoes.top.lastChild.textContent = vistaDeCima ? " Ver em 3D" : " Ver de cima";
  if (vistaDeCima) {
    const v = VISTAS[atual], a = new THREE.Vector3(...v.casa.alvo), d = new THREE.Vector3(...v.casa.pos).distanceTo(a);
    moverCamera(a.clone().add(new THREE.Vector3(0, d, 0.001)), a);
    girar = false; botoes.spin.setAttribute("aria-pressed", "false");
  } else casa();
});
botoes.med.addEventListener("click", () => { botoes.med.setAttribute("aria-pressed", String(botoes.med.getAttribute("aria-pressed") !== "true")); aplicarMedidas(); });
botoes.flow.addEventListener("click", () => {
  const on = botoes.flow.getAttribute("aria-pressed") !== "true";
  botoes.flow.setAttribute("aria-pressed", String(on));
  montado.g.traverse((o) => { if (o.userData.flow) o.visible = on; });
});
botoes.pes.addEventListener("click", () => {
  const on = botoes.pes.getAttribute("aria-pressed") !== "true";
  botoes.pes.setAttribute("aria-pressed", String(on));
  montado.g.traverse((o) => { if (o.userData.person) o.traverse((c) => { c.visible = on; }); });
});
botoes.lid.addEventListener("click", () => {
  tampaAberta = !tampaAberta;
  const pivo = montado.g.userData.pivo, de = pivo.rotation.x, para = tampaAberta ? -1.9 : 0;
  tween(800, (k) => { pivo.rotation.x = de + (para - de) * suave(k); });
  botoes.lid.setAttribute("aria-pressed", String(tampaAberta));
  botoes.lid.lastChild.textContent = tampaAberta ? " Fechar a tampa" : " Abrir a tampa";
  aplicarMedidas();
});
botoes.slice.addEventListener("click", () => {
  fatiaServida = !fatiaServida;
  const f = montado.g.userData.pizza.userData.fatias[0], de = f.position.clone();
  const para = fatiaServida ? f.userData.dir.clone().multiplyScalar(0.08).setY(0.025) : new THREE.Vector3();
  tween(700, (k) => f.position.lerpVectors(de, para, suave(k)));
  botoes.slice.setAttribute("aria-pressed", String(fatiaServida));
  botoes.slice.lastChild.textContent = fatiaServida ? " Devolver a fatia" : " Servir uma fatia";
  if (fatiaServida) selecionar(2);
});
botoes.spin.addEventListener("click", () => { girar = !girar; botoes.spin.setAttribute("aria-pressed", String(girar)); });
botoes.reset.addEventListener("click", () => { selecionar(-1); info.hidden = true; casa(); });
if (controls) controls.addEventListener("start", () => { if (girar) { girar = false; botoes.spin.setAttribute("aria-pressed", "false"); } tweens = tweens.filter((tw) => !tw.camera); });

document.querySelectorAll("#lentes [data-lente]").forEach((b) => b.addEventListener("click", () => aplicarLente(b.dataset.lente === lente ? null : b.dataset.lente)));
// Modo defesa: 1 a 4 abrem cada pergunta, 0 ou Esc voltam à loja limpa, as setas avançam na ordem.
document.addEventListener("keydown", (e) => {
  if (!montado || !VISTAS[atual].lentes || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest && e.target.closest("input, textarea, select, [role=tablist], .table-wrap, [contenteditable]")) return;
  // Só com o foco no visualizador (ou em lugar nenhum, como na apresentação): não rouba teclas do resto da página.
  const alvo = document.activeElement;
  if (alvo && alvo !== document.body && !alvo.closest(".viewer3d-section")) return;
  let prox;
  if (/^[0-4]$/.test(e.key)) prox = ORDEM_LENTES[Number(e.key)];
  else if (e.key === "Escape") prox = null;
  else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    const i = ORDEM_LENTES.indexOf(lente), passo = e.key === "ArrowRight" ? 1 : ORDEM_LENTES.length - 1;
    prox = ORDEM_LENTES[(i + passo) % ORDEM_LENTES.length];
  } else return;
  e.preventDefault();
  aplicarLente(prox);
});

// ---------- Tamanho e laço de desenho ----------
function tamanho() {
  const w = stage.clientWidth, h = stage.clientHeight;
  if (!w || !h || !renderer) return;
  renderer.setSize(w, h, false);
  if (composer) composer.setSize(w, h);
  labelRenderer.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = w < 560 ? 52 : 40;
  camera.updateProjectionMatrix();
  pedirQuadro();
}
let visivel = true;
// Mede o tempo dos quadros em movimento. Se ficar lento (menos de ~40 quadros por segundo),
// a oclusão (GTAO) passa a ser calculada só quando a imagem para. Parada, a imagem continua completa.
let aoSoParado = false, ultimoQuadro = 0;
const tempos = [];
new IntersectionObserver((e) => { visivel = e[0].isIntersecting; }).observe(stage);
function quadro(t) {
  requestAnimationFrame(quadro);
  if (!visivel || document.hidden || !montado) return;
  const agora = performance.now();
  const animando = tweens.length > 0;
  tweens = tweens.filter((tw) => { const k = Math.min(1, (agora - tw.t0) / tw.dur); tw.passo(k); if (k >= 1) { tw.fim && tw.fim(); return false; } return true; });
  controls.autoRotate = girar && !calmo() && !vistaDeCima;
  const mexeu = controls.update();
  let fluxo = false;
  montado.g.traverse((o) => { if (o.userData.anim && o.visible) { o.userData.anim(t / 1000); fluxo = true; } });
  // Parado e sem animação: não redesenha (economiza bateria no celular).
  const movendo = mexeu || animando || fluxo || controls.autoRotate;
  if (!movendo && sujo <= 0) return;
  if (movendo) sujo = 2;  // quando parar, ainda desenha 2 quadros completos
  else sujo = Math.max(0, sujo - 1);
  if (movendo && composer && !aoSoParado) {
    if (ultimoQuadro) { tempos.push(agora - ultimoQuadro); if (tempos.length > 40) tempos.shift(); }
    if (tempos.length === 40) { const ord = [...tempos].sort((a, b) => a - b); if (ord[20] > 25) aoSoParado = true; }
  }
  ultimoQuadro = movendo ? agora : 0;
  if (composer && !(aoSoParado && movendo)) composer.render(); else renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

if (renderer) {
  new ResizeObserver(tamanho).observe(stage);
  tamanho();
  const inicial = (location.hash || "").slice(1);
  montar(VISTAS[inicial] ? inicial : "loja", true);
  // Link direto para uma pergunta: espaco-3d.html?lente=norma#loja
  const lenteLink = new URLSearchParams(location.search).get("lente");
  if (lenteLink && VISTAS[atual].lentes && VISTAS[atual].lentes[lenteLink]) aplicarLente(lenteLink, false);
  $("loading").hidden = true;
  window.v3dPronto = true;
  requestAnimationFrame(quadro);
  addEventListener("hashchange", () => { const h = location.hash.slice(1); if (VISTAS[h] && h !== atual) montar(h); });
  // Qualquer botão, tecla ou toque na área do 3D pede um quadro novo.
  const card = stage.closest(".v3d-card") || document;
  ["click", "keydown", "pointerup"].forEach((ev) => card.addEventListener(ev, () => setTimeout(pedirQuadro, 0)));
  controls.addEventListener("change", pedirQuadro);
  document.addEventListener("visibilitychange", pedirQuadro);
  new MutationObserver(() => { fundo(); pedirQuadro(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });

  // Celular: o 3D começa "solto" para a página rolar; um botão liga o giro com o dedo.
  if (matchMedia("(pointer: coarse)").matches && !document.body.classList.contains("modo-captura")) {
    const ativar = document.createElement("button");
    ativar.type = "button";
    ativar.className = "v3d-touch";
    ativar.textContent = "Tocar para girar o 3D";
    const soltar = document.createElement("button");
    soltar.type = "button";
    soltar.className = "v3d-touch v3d-touch-soltar";
    soltar.textContent = "Soltar e rolar a página";
    const modo = (on) => {
      controls.enabled = on;
      canvas.style.touchAction = on ? "none" : "pan-y";
      stage.classList.toggle("v3d-ativo", on);
      ativar.hidden = on;
      soltar.hidden = !on;
    };
    ativar.addEventListener("click", () => { modo(true); $("hint").classList.add("gone"); });
    soltar.addEventListener("click", () => modo(false));
    stage.append(ativar, soltar);
    modo(false);
  }
}
else {
  // Sem WebGL: nada de desenho, mas a legenda, as medidas, as lentes e o texto continuam valendo.
  const inicial = (location.hash || "").slice(1);
  montar(VISTAS[inicial] ? inicial : "loja");
  $("hint").hidden = true;
  document.querySelector(".v3d-toolbar").hidden = true;   // girar e ver de cima não fazem sentido sem 3D
  const texto = $("textoLoja"); if (texto) texto.open = true;
  window.v3dPronto = true;
}
