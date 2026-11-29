import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const DIM = { width: 32, length: 70, height: 7.2 };
const C = {
  floor: 0x71797d,
  floor2: 0x646b6f,
  wall: 0xf1f2ee,
  steel: 0x8b989d,
  dark: 0x354047,
  wood: 0xa97b49,
  wood2: 0x6f5232,
  blue: 0x2d7ca3,
  teal: 0x4f8ca7,
  green: 0x5a7757,
  yellow: 0xe0a521,
  orange: 0xcf7c2d,
  white: 0xe8e9e4,
  window: 0xcde5ee,
  red: 0xbf3f39,
  purple: 0x8e69a2,
  mesh: 0xe0b11d
};
const sectorColor = {
  'Marcenaria': '#2d86b8',
  'Conformação': '#65886b',
  'Acabamento': '#65886b',
  'Metalurgia': '#c88737',
  'Plásticos': '#a568a7',
  'Ensaios': '#a568a7',
  'Infraestrutura': '#7f8f9d'
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xdbe4e8);
scene.fog = new THREE.Fog(0xdbe4e8, 95, 170);

const camera = new THREE.PerspectiveCamera(48, 1, 0.1, 320);
camera.position.set(46, 44, 72);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.35;
document.getElementById('scene').appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.target.set(0, 0, 0);
controls.maxPolarAngle = Math.PI / 2 - 0.03;
controls.minDistance = 8;
controls.maxDistance = 150;

scene.add(new THREE.HemisphereLight(0xf7fdff, 0x8f989d, 1.95));
const sun = new THREE.DirectionalLight(0xfff6de, 2.25);
sun.position.set(-26, 54, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -55;
sun.shadow.camera.right = 55;
sun.shadow.camera.top = 74;
sun.shadow.camera.bottom = -74;
sun.shadow.bias = -0.0002;
scene.add(sun);

const m = (color, metalness = 0.1, roughness = 0.68, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
const mats = {
  floor: m(C.floor, 0.08, 0.34),
  floor2: m(C.floor2, 0.08, 0.38),
  wall: m(C.wall, 0.08, 0.88),
  steel: m(C.steel, 0.58, 0.38),
  dark: m(C.dark, 0.38, 0.42),
  wood: m(C.wood, 0.02, 0.72),
  wood2: m(C.wood2, 0.02, 0.75),
  blue: m(C.blue, 0.30, 0.42),
  teal: m(C.teal, 0.30, 0.44),
  green: m(C.green, 0.25, 0.49),
  yellow: m(C.yellow, 0.15, 0.46),
  orange: m(C.orange, 0.18, 0.46),
  white: m(C.white, 0.18, 0.58),
  red: m(C.red, 0.1, 0.58),
  purple: m(C.purple, 0.18, 0.52),
  glass: new THREE.MeshStandardMaterial({ color: C.window, transparent: true, opacity: 0.27, metalness: 0.18, roughness: 0.08, side: THREE.DoubleSide }),
  mesh: new THREE.MeshStandardMaterial({ color: C.mesh, metalness: 0.22, roughness: 0.74, transparent: true, opacity: 0.92 }),
  safety: m(0xf0f2f4, 0.2, 0.62)
};

function addBox(parent, w, h, d, x, y, z, material, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function addCylinder(parent, r1, r2, h, x, y, z, material, rx = 0, rz = 0, radial = 18) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, radial), material);
  mesh.position.set(x, y, z);
  mesh.rotation.x = rx;
  mesh.rotation.z = rz;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function addTube(parent, points, radius, material, tubularSegments = 20) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function makeLabel(text, border = '#97aeb8', textColor = '#223746', bg = 'rgba(255,255,255,.95)', scale = 2.7) {
  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 170;
  const ctx = canvas.getContext('2d');
  const r = 18;
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(r, 6);
  ctx.lineTo(canvas.width - r, 6);
  ctx.quadraticCurveTo(canvas.width - 6, 6, canvas.width - 6, r);
  ctx.lineTo(canvas.width - 6, canvas.height - r);
  ctx.quadraticCurveTo(canvas.width - 6, canvas.height - 6, canvas.width - r, canvas.height - 6);
  ctx.lineTo(r, canvas.height - 6);
  ctx.quadraticCurveTo(6, canvas.height - 6, 6, canvas.height - r);
  ctx.lineTo(6, r);
  ctx.quadraticCurveTo(6, 6, r, 6);
  ctx.fill();
  ctx.stroke();
  ctx.font = '700 58px Arial';
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4);
  const tex = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sprite.scale.set(scale * (canvas.width / canvas.height), scale, 1);
  return sprite;
}

function legFrame(group, w, d, h, material = mats.steel, leg = 0.08) {
  const y = h / 2;
  [[-w / 2 + leg / 2, -d / 2 + leg / 2], [w / 2 - leg / 2, -d / 2 + leg / 2], [-w / 2 + leg / 2, d / 2 - leg / 2], [w / 2 - leg / 2, d / 2 - leg / 2]].forEach(([x, z]) => {
    addBox(group, leg, h, leg, x, y, z, material);
  });
  addBox(group, w - 0.16, 0.05, 0.06, 0, 0.16, -d / 2 + 0.03, material);
  addBox(group, w - 0.16, 0.05, 0.06, 0, 0.16, d / 2 - 0.03, material);
}
function smallControlPanel(g, x, z, y = 1.1, h = 0.45) {
  addBox(g, 0.1, h, 0.28, x, y, z, mats.white);
  addBox(g, 0.11, h * 0.4, 0.03, x, y + 0.06, z + 0.13, mats.dark);
  addCylinder(g, 0.035, 0.035, 0.03, x - 0.02, y - h * 0.22, z + 0.14, mats.red, Math.PI / 2, 0, 12);
  addCylinder(g, 0.035, 0.035, 0.03, x + 0.03, y - h * 0.02, z + 0.14, mats.yellow, Math.PI / 2, 0, 12);
}

const architecture = new THREE.Group();
const walls = new THREE.Group();
const roof = new THREE.Group();
const labels = new THREE.Group();
scene.add(architecture, walls, roof, labels);

function buildArchitecture() {
  // piso
  addBox(architecture, DIM.width, 0.15, DIM.length, 0, -0.08, 0, mats.floor, false);
  // faixas e corredor amarelo
  addBox(architecture, 2.05, 0.015, 58, 0, 0.01, 0.8, mats.yellow, false);
  addBox(architecture, 0.06, 0.018, 58, -1.05, 0.012, 0.8, mats.white, false);
  addBox(architecture, 0.06, 0.018, 58, 1.05, 0.012, 0.8, mats.white, false);
  addBox(architecture, 1.75, 0.015, 9.5, 0, 0.01, -28.9, mats.yellow, false);
  addBox(architecture, 1.92, 0.015, 2.4, 12.15, 0.01, 14.4, mats.yellow, false);
  addBox(architecture, 1.92, 0.015, 2.4, 12.15, 0.01, -10.5, mats.yellow, false);
  addBox(architecture, 1.92, 0.015, 2.4, -12.15, 0.01, -10.5, mats.yellow, false);

 
  // ================================================
  // PAREDES LATERAIS ENVIDRAÇADAS — ECOWAVE
  // Simétricas, proporcionais e semitransparentes
  // ================================================

  const sideX = DIM.width / 2;

  // Vidro semelhante ao utilizado no mezanino
  const vidroIndustrial = new THREE.MeshPhysicalMaterial({
    color: 0xb9dce8,
    metalness: 0.05,
    roughness: 0.12,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  // Molduras metálicas
  const aluminio = new THREE.MeshStandardMaterial({
    color: 0x929fa5,
    metalness: 0.65,
    roughness: 0.35
  });

  // Medidas da fachada (em metros)
  const alturaBase = 0.45;
  const alturaVidro = 5.35;
  const alturaSuperior = DIM.height - 5.80;

  // 14 módulos iguais em cada lateral
  const quantidadeModulos = 14;
  const larguraModulo = DIM.length / quantidadeModulos;

  // Criar as duas paredes laterais simétricas
  for (const wx of [-sideX, sideX]) {

    // Faixa branca inferior
    addBox(
      walls,
      0.20,
      alturaBase,
      DIM.length,
      wx,
      alturaBase / 2,
      0,
      mats.wall,
      false
    );

    // Faixa estrutural branca superior
    addBox(
      walls,
      0.20,
      alturaSuperior,
      DIM.length,
      wx,
      5.80 + alturaSuperior / 2,
      0,
      mats.wall,
      false
    );

    // Painéis de vidro igualmente espaçados
    for (let i = 0; i < quantidadeModulos; i++) {

      const z =
        -DIM.length / 2 +
        larguraModulo * (i + 0.5);

      // Painel de vidro
      addBox(
        walls,
        0.045,
        alturaVidro,
        larguraModulo - 0.08,
        wx,
        alturaBase + alturaVidro / 2,
        z,
        vidroIndustrial,
        false
      );

      // Travessa horizontal central
      addBox(
        walls,
        0.09,
        0.065,
        larguraModulo,
        wx,
        2.90,
        z,
        aluminio,
        false
      );
    }

    // Molduras verticais, igualmente espaçadas
    for (let i = 0; i <= quantidadeModulos; i++) {

      const z =
        -DIM.length / 2 +
        i * larguraModulo;

      addBox(
        walls,
        0.11,
        alturaVidro,
        0.11,
        wx,
        alturaBase + alturaVidro / 2,
        z,
        aluminio,
        false
      );
    }

    // Moldura horizontal inferior
    addBox(
      walls,
      0.11,
      0.09,
      DIM.length,
      wx,
      alturaBase,
      0,
      aluminio,
      false
    );

    // Moldura horizontal superior
    addBox(
      walls,
      0.11,
      0.09,
      DIM.length,
      wx,
      5.80,
      0,
      aluminio,
      false
    );
  }

  addBox(walls, DIM.width, 6.45, 0.18, 0, 3.22, -DIM.length / 2, mats.wall, false);
  addBox(walls, DIM.width, 6.45, 0.18, 0, 3.22, DIM.length / 2, mats.wall, false);

  // pilares
  const pillarSet = [
    [-13.8, -26], [-13.8, -8], [-13.8, 12],
    [13.8, -26], [13.8, -8], [13.8, 12],
    [-0.5, -26], [-0.5, -8], [-0.5, 12]
  ];
  pillarSet.forEach(([x, z]) => addBox(architecture, 0.48, 7.05, 0.48, x, 3.52, z, mats.white, false));

  // vigas de cobertura / teto aparente
  for (let z = -31; z <= 31; z += 8.5) addBox(roof, DIM.width - 1, 0.18, 0.18, 0, 6.78, z, mats.steel, false);
  for (let x = -13; x <= 13; x += 4.5) addBox(roof, 0.12, 0.14, DIM.length - 1.6, x, 7.05, 0, mats.steel, false);

  // dutos principais
  addBox(roof, 1.95, 0.62, 63, 4.8, 6.48, 0, mats.dark, false);
  addBox(roof, 2.25, 0.52, 12, -8.9, 6.52, -22.5, mats.steel, false);
  addBox(roof, 3.6, 0.62, 9.5, -8.9, 6.54, -31, mats.steel, false);

  // luminárias lineares
  for (let z = -30; z <= 30; z += 5.1) {
    [-10.5, -5.5, 1.2, 7.6, 12.4].forEach(x => addBox(roof, 2.7, 0.08, 0.16, x, 6.42, z, mats.white, false));
  }

  // conjunto de bancadas longas no centro
  function centralBench(x, z, w, d, woodTop = true) {
    const g = new THREE.Group();
    addBox(g, w, 0.12, d, 0, 0.92, 0, woodTop ? mats.wood : mats.floor2);
    legFrame(g, w, d, 0.9, mats.steel, 0.09);
    g.position.set(x, 0, z);
    architecture.add(g);
  }
  centralBench(6.7, 11.6, 11.8, 1.1, true);
  centralBench(6.6, 7.7, 11.6, 1.1, true);
  centralBench(6.0, 15.0, 8.6, 1.0, true);

  
  // Carrinho azul da serra destopadeira
  // Reposicionado ao lado da outra serra

  addBox(architecture, 1.8, 0.82, 1.05,
    -7.65, 0.41, 18.8, mats.teal, false);

  addBox(architecture, 1.85, 0.08, 1.08,
    -7.65, 0.92, 18.8, mats.wood, false);

  for (const dx of [-0.7, 0.7]) {
    for (const dz of [-0.38, 0.38]) {
      addCylinder(
        architecture,
        0.08, 0.08, 0.05,
        -7.65 + dx,
        0.08,
        18.8 + dz,
        mats.dark,
        0,
        Math.PI / 2,
        12
      );
    }
  }


  // Plataforma industrial vazada e sala de apoio parcialmente aberta,
  // em lado oposto ao corredor visto na v2. Dimensões aproximadas.
  const mezz = new THREE.Group(); architecture.add(mezz);
  const mx=-13.0, zmin=-32.6, zmax=-13.2, edge=-8.5;
  addBox(mezz,8.0,.22,zmax-zmin,mx,4.45,(zmin+zmax)/2,mats.white,false);
  for(let z=zmin;z<=zmax;z+=1.25){
    addBox(mezz,.065,.95,.065,edge,5.05,z,mats.yellow,false);
    addBox(mezz,.065,.95,.065,-16.0,5.05,z,mats.yellow,false);
  }
  for(let y of [5.05,5.52]){
    addBox(mezz,.085,.07,zmax-zmin,edge,y,(zmin+zmax)/2,mats.yellow,false);
    addBox(mezz,.085,.07,zmax-zmin,-16.0,y,(zmin+zmax)/2,mats.yellow,false);
  }
  // Tela de segurança de malha metálica, com transparência, sem ocultar o interior.
  const meshMat=new THREE.MeshStandardMaterial({color:0xe5b719,metalness:.38,roughness:.56,transparent:true,opacity:.47,side:THREE.DoubleSide,depthWrite:false});
  addBox(mezz,.04,1.03,zmax-zmin,edge,5.16,(zmin+zmax)/2,meshMat,false);
  // Paredes inferiores como painéis separados, permitindo visualizar a sala interna.
  addBox(mezz,.14,4.3,7.2,-16.0,2.15,-29.0,mats.wall,false);
  addBox(mezz,.14,4.3,3.0,-16.0,2.15,-14.7,mats.wall,false);
  addBox(mezz,4.1,4.3,.14,-13.9,2.15,-32.6,mats.wall,false);
  addBox(mezz,2.6,4.3,.14,-14.7,2.15,-13.2,mats.wall,false);
  // Portal estrutural da entrada no lado do corredor.
  for(const z of [-18.4,-14.9]) addBox(mezz,.16,3.8,.16,-8.72,1.9,z,mats.white,false);
  addBox(mezz,.16,.22,3.62,-8.72,3.7,-16.65,mats.white,false);
  for(const z of [-17.48,-15.72]){
    addBox(mezz,.11,2.65,1.55,-8.63,1.33,z,mats.white,false);
    addBox(mezz,.12,1.08,.32,-8.56,1.73,z,mats.glass,false);
    addCylinder(mezz,.045,.045,.12,-8.48,1.12,z+.45,mats.steel,0,Math.PI/2,12);
  }
  // Escrivaninhas, cadeiras, armários e bancada na sala de apoio.
  
  // =====================================================
  // FECHAMENTO DE VIDRO DA SALA SOB O MEZANINO
  // =====================================================

  const vidroSala = new THREE.MeshPhysicalMaterial({
    color: 0xb9dce8,
    metalness: 0,
    roughness: 0.12,
    transmission: 0,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false
  });

  const molduraSala = new THREE.MeshStandardMaterial({
    color: 0xaeb8bc,
    metalness: 0.65,
    roughness: 0.35
  });

  // Painel de vidro paralelo ao eixo Z
  function painelVidroX(x, zInicio, zFim) {
    const comprimento = zFim - zInicio;
    const centro = (zInicio + zFim) / 2;

    addBox(mezz, 0.045, 4.10, comprimento,
      x, 2.10, centro, vidroSala, false);

    // Molduras verticais
    for (let z = zInicio; z <= zFim; z += 2.5) {
      addBox(mezz, 0.09, 4.15, 0.09,
        x, 2.10, z, molduraSala, false);
    }

    // Moldura no fim do painel
    addBox(mezz, 0.09, 4.15, 0.09,
      x, 2.10, zFim, molduraSala, false);

    // Travessas horizontais
    for (const altura of [0.10, 2.2, 4.18]) {
      addBox(mezz, 0.09, 0.07, comprimento,
        x, altura, centro, molduraSala, false);
    }
  }

  // Painel de vidro paralelo ao eixo X
  function painelVidroZ(z, xInicio, xFim) {
    const comprimento = xFim - xInicio;
    const centro = (xInicio + xFim) / 2;

    addBox(mezz, comprimento, 4.10, 0.045,
      centro, 2.10, z, vidroSala, false);

    for (let x = xInicio; x <= xFim; x += 2.5) {
      addBox(mezz, 0.09, 4.15, 0.09,
        x, 2.10, z, molduraSala, false);
    }

    addBox(mezz, 0.09, 4.15, 0.09,
      xFim, 2.10, z, molduraSala, false);

    for (const altura of [0.10, 2.2, 4.18]) {
      addBox(mezz, comprimento, 0.07, 0.09,
        centro, altura, z, molduraSala, false);
    }
  }

  // Fachada principal voltada ao corredor.
  // Preserva a abertura das portas existentes.
  painelVidroX(-8.72, -32.6, -18.5);
  painelVidroX(-8.72, -14.8, -13.2);

  // Fechamento da extremidade frontal
  painelVidroZ(-13.2, -13.35, -8.5);

  // Fechamento da extremidade dos fundos
  painelVidroZ(-32.6, -11.8, -8.5);

  addBox(mezz,2.0,.09,.9,-12.2,.82,-15.9,mats.white,false);
  for(const x of [-13.1,-11.3]) for(const z of [-16.25,-15.55]) addBox(mezz,.07,.76,.07,x,.4,z,mats.steel,false);
  addBox(mezz,.65,.62,.12,-12.2,1.13,-16.1,mats.dark,false);
  addBox(mezz,.85,.12,.75,-13.7,.52,-18.4,mats.dark,false);
  addBox(mezz,1.0,2.15,.65,-14.7,1.07,-19.7,mats.steel,false);
  // Luminárias específicas sob plataforma.
  for(const z of [-17,-23,-29])addBox(mezz,.18,.08,2.15,-11.2,3.95,z,mats.white,false);
  // porta de enrolar ao fundo
  addBox(architecture, 6.3, 4.35, 0.15, 0.25, 2.18, -34.0, mats.floor2, false);
  for (let i = 0; i < 17; i++) addBox(architecture, 6.2, 0.04, 0.08, 0.25, 0.28 + i * 0.23, -33.96, mats.steel, false);

  // hidrantes e extintores
  const hydrants = [[12.15, 14.45], [12.15, -10.45], [-12.1, -10.45]];
  hydrants.forEach(([x,z])=>{
    addBox(architecture,0.18,1.6,0.95,x-0.72,0.8,z,mats.white,false);
    addBox(architecture,0.2,1.12,0.68,x-0.72,0.92,z,mats.red,false);
    addCylinder(architecture,0.16,0.16,0.84,x,0.42,z,mats.red,0,0,16);
  });

  // lixeiras e materiais
  [[13.2,5.8],[14.1,5.8],[-14.6,18.5],[-14.8,-6.5],[14.0,-26.5]].forEach(([x,z],i)=> addCylinder(architecture,0.34,0.28,0.92,x,0.46,z,i%2?mats.red:mats.green));
  
  for (let i = 0; i < 7; i++) addBox(architecture, 2.5, 0.05, 0.12, 11.6, 0.07 + i * 0.06, -26.7 + i * 0.2, mats.wood, false);

  // placas aéreas de setor
  [
    ['MARCENARIA', 6.2, 17.5],
    ['MODELAGEM / ACABAMENTO', -10.8, -16.2],
    ['MARCENARIA', 10.6, -2.4],
    ['ENSAIOS TECNOLÓGICOS', 5.0, -30.1],
    ['PLÁSTICOS', 8.2, -27.5]
  ].forEach(([txt, x, z]) => {
    const s = makeLabel(txt, '#e0a224', '#75420e', 'rgba(255,246,232,.94)', 4.1);
    s.position.set(x, 5.45, z);
    roof.add(s);
  });
}


function buildAreaAcabamento() {

  const area = new THREE.Group();
  architecture.add(area);

  // POSIÇÃO DA NOVA ÁREA
  // Altere estes valores para mover todo o conjunto.
  const origemX = 8.0;
  const origemZ = 29.0;

  area.position.set(origemX, 0, origemZ);

  // Função auxiliar: cria peças relativas à área.
  function peca(w, h, d, x, y, z, material) {
    return addBox(
      area, w, h, d, x, y, z, material
    );
  }

  function cilindro(r, h, x, y, z, material, rotZ = 0) {
    return addCylinder(
      area, r, r, h, x, y, z,
      material, 0, rotZ, 24
    );
  }

  // ==========================================
  // 1. MÁQUINA INDUSTRIAL YOSHIDA
  // ==========================================

  const yoshida = new THREE.Group();
  area.add(yoshida);
  yoshida.position.set(3.1, 0, 0.8);

  function yBox(w,h,d,x,y,z,mat) {
    return addBox(yoshida,w,h,d,x,y,z,mat);
  }

  // Base e corpo da cabine
  yBox(3.0,0.25,2.4,0,0.13,0,mats.dark);
  yBox(3.0,2.55,2.4,0,1.45,0,mats.white);

  // Estrutura superior
  yBox(3.15,0.28,2.45,0,2.87,0,mats.white);

  // Cabine de operação
  yBox(1.35,2.15,0.10,0.45,1.48,1.23,mats.dark);
  yBox(1.15,1.8,0.04,0.45,1.5,1.29,mats.glass);

  // Porta lateral com visor
  yBox(0.72,2.35,0.13,-1.07,1.38,1.23,mats.white);
  yBox(0.37,1.35,0.04,-1.07,1.65,1.32,mats.glass);

  // Maçaneta
  yBox(0.045,0.45,0.065,-0.67,1.35,1.33,mats.dark);

  // Duto superior
  yBox(1.5,0.55,1.6,0,3.23,-0.2,mats.steel);
  yBox(0.85,0.32,1.1,0,3.61,-0.2,mats.steel);

  // Painel de comando lateral
  yBox(0.13,0.85,0.48,-1.53,1.65,0.45,mats.steel);
  yBox(0.06,0.34,0.33,-1.61,1.82,0.45,mats.dark);

  // ==========================================
  // 2. ARMÁRIO INDUSTRIAL AZUL
  // ==========================================

  peca(2.0,2.6,1.1,-1.8,1.3,1.4,mats.teal);

  // Portas
  peca(0.86,2.25,0.045,-2.29,1.35,1.98,mats.blue);
  peca(0.86,2.25,0.045,-1.33,1.35,1.98,mats.blue);

  // Puxadores
  peca(0.05,0.45,0.08,-1.87,1.35,2.04,mats.steel);
  peca(0.05,0.45,0.08,-1.72,1.35,2.04,mats.steel);

  // ==========================================
  // 3. GUILHOTINA VERDE
  // ==========================================

  const guilhotina = new THREE.Group();
  area.add(guilhotina);
  guilhotina.position.set(-3.7,0,-0.1);

  addBox(guilhotina,2.2,1.1,1.3,0,0.55,0,mats.green);
  addBox(guilhotina,2.35,0.18,1.0,0,1.2,0,mats.steel);
  addBox(guilhotina,2.1,0.12,0.28,0,1.34,0.35,mats.yellow);

  // Mesa de alimentação
  addBox(guilhotina,2.0,0.09,0.8,0,0.94,0.9,mats.steel);

  // ==========================================
  // 4. BANCADA COM FURADEIRA E ESMERIL
  // ==========================================

  const bancada = new THREE.Group();
  area.add(bancada);
  bancada.position.set(0.7,0,-2.0);

  // Tampo
  addBox(bancada,2.6,0.13,1.05,0,0.93,0,mats.wood);

  // Pés
  for(const x of [-1.14,1.14]) {
    for(const z of [-0.42,0.42]) {
      addBox(bancada,0.09,0.87,0.09,x,0.44,z,mats.steel);
    }
  }

  // Furadeira de bancada
  addBox(bancada,0.5,0.12,0.43,-0.65,1.06,0,mats.dark);

  addCylinder(
    bancada,0.07,0.07,0.85,
    -0.65,1.52,0,mats.steel
  );

  addBox(bancada,0.48,0.22,0.5,-0.65,1.95,0,mats.dark);

  // Esmeril de bancada
  addBox(bancada,0.65,0.27,0.35,0.65,1.14,0,mats.dark);

  for(const x of [0.18,1.12]) {
    addCylinder(
      bancada,0.22,0.22,0.09,
      x,1.16,0,mats.steel,0,Math.PI/2
    );
  }

  // ==========================================
  // 5. TRITURADOR DE PLÁSTICO
  // ==========================================

  const triturador = new THREE.Group();
  area.add(triturador);
  triturador.position.set(-1.9,0,-2.5);

  addBox(triturador,0.85,1.05,0.75,0,0.53,0,mats.white);
  addBox(triturador,0.7,0.25,0.58,0,1.15,0,mats.steel);

  // Funil de alimentação
  addCylinder(
    triturador,0.34,0.18,0.58,
    0,1.55,0,mats.steel
  );

  // Motor lateral
  addBox(triturador,0.4,0.4,0.45,0.58,0.55,0,mats.dark);

  // ==========================================
  // 6. ARMÁRIO COM JANELAS
  // ==========================================

  peca(1.6,2.3,0.8,-0.3,1.15,3.25,mats.steel);

  for(const x of [-0.67,0.07]) {
    peca(0.59,1.65,0.045,x,1.35,3.67,mats.glass);
  }

  // ==========================================
  // 7. LIXEIRAS INDUSTRIAIS LARANJA
  // ==========================================

  const laranja = new THREE.MeshStandardMaterial({
    color:0xe97021,
    roughness:0.67,
    metalness:0.05
  });

  for(let i=0;i<3;i++) {
    peca(0.56,0.85,0.56,1.0+i*0.7,0.43,3.2,laranja);
    peca(0.64,0.08,0.64,1.0+i*0.7,0.89,3.2,laranja);
  }

  // ==========================================
  // 8. CORTINAS DE PROTEÇÃO INDUSTRIAL
  // ==========================================

  const cortina = new THREE.MeshStandardMaterial({
    color:0x234f69,
    transparent:true,
    opacity:0.73,
    side:THREE.DoubleSide,
    depthWrite:false
  });

  // Painéis com suportes metálicos
  for(let i=0;i<3;i++) {
    const x=-3.9+i*2.4;

    peca(2.2,2.1,0.035,x,1.35,4.2,cortina);

    for(const dx of [-1.1,1.1]) {
      peca(0.055,2.5,0.055,x+dx,1.25,4.2,mats.steel);
    }
  }

  // ==========================================
  // 9. EXAUSTOR INDUSTRIAL AZUL
  // ==========================================

  peca(0.9,0.23,0.9,4.7,0.12,2.6,mats.dark);

  cilindro(0.39,2.4,4.7,1.45,2.6,mats.blue);

  // Tubo superior
  cilindro(0.21,0.8,4.7,2.9,2.6,mats.teal);

  // ==========================================
  // 10. ESTANTE METÁLICA
  // ==========================================

  for(const x of [-4.4,-2.4]) {
    for(const z of [-3.8,-3.1]) {
      peca(0.07,2.1,0.07,x,1.05,z,mats.steel);
    }
  }

  for(const y of [0.35,1.0,1.7]) {
    peca(2.1,0.07,0.8,-3.4,y,-3.45,mats.steel);
  }

  // ==========================================
  // FIM DA ÁREA DE MODELAGEM E ACABAMENTO
  // ==========================================
}


buildArchitecture();
buildAreaAcabamento();

function machineModel(type, w, d, h, bodyMat) {
  const g = new THREE.Group();
  const add = (W,H,D,X,Y,Z,M=bodyMat) => addBox(g,W,H,D,X,Y,Z,M);
  const cyl = (r1,r2,H,X,Y,Z,M=bodyMat,rx=0,rz=0,rad=18)=> addCylinder(g,r1,r2,H,X,Y,Z,M,rx,rz,rad);
  switch (type) {
    case 'verticalSaw':
      add(w*0.98, h*0.97, 0.2, 0, h*0.49, 0, mats.white);
      for (let i=0;i<14;i++) add(w*0.94,0.03,0.05,0,0.25+i*0.23,d*0.16,mats.steel);
      add(0.14,h*0.85,0.22,-w*0.26,h*0.48,d*0.18,mats.dark);
      add(0.22,0.58,0.28,-w*0.26,1.18,d*0.22,mats.yellow);
      add(0.14,1.6,0.14,0,h*0.48,0,mats.steel);
      addTube(g, [[-w*0.1,1.1,0],[0,1.4,0.08],[w*0.18,1.8,0]], 0.04, mats.dark);
      break;
    case 'injection':
      add(w,0.95,d*0.92,0,0.48,0,mats.white);
      add(w*0.5,1.25,d*0.74,-w*0.19,1.27,0,mats.white);
      add(w*0.28,1.05,d*0.66,w*0.35,1.18,0,mats.white);
      add(w*0.22,0.12,d*0.58,-w*0.18,1.66,0,mats.dark);
      cyl(0.44,0.16,0.82,w*0.2,2.1,0,mats.white);
      add(0.65,1.02,0.36,-w*0.52,0.51,0,mats.orange);
      smallControlPanel(g, w*0.14, d*0.18, 1.45, 1.0);
      add(0.4,0.25,0.7,w*0.52,0.22,0,mats.dark);
      break;
    case 'bigCnc':
      add(w*0.98,h*0.78,d*0.92,0,h*0.4,0,mats.white);
      add(w*0.30,h*0.55,d*0.72,-w*0.24,h*0.48,0,mats.white);
      add(w*0.38,h*0.56,0.05,0,h*0.5,d*0.47,mats.glass);
      add(0.55,1.08,0.26,w*0.39,1.36,d*0.18,mats.white);
      add(0.5,1.05,0.5,-w*0.48,0.55,d*0.02,mats.teal);
      add(0.18,0.08,d*0.6,0.02,0.52,0,mats.steel);
      smallControlPanel(g, w*0.38, d*0.18, 1.45, 1.0);
      break;
    case 'forming':
      add(w*0.96,h*0.76,d*0.88,0,h*0.4,0,mats.white);
      add(w*0.82,0.12,d*0.56,0,0.58,0,mats.steel);
      [-w*0.34,w*0.34].forEach(x=>{
        cyl(0.27,0.27,0.55,x,h*0.85,-d*0.24,mats.dark,0,Math.PI/2,20);
        add(0.16,h*0.58,0.16,x,1.7,d*0.3,mats.yellow);
      });
      smallControlPanel(g, w*0.46, d*0.2, 1.35, 0.95);
      break;
    case 'blast':
      add(w,h*0.8,d*0.94,0,h*0.42,0,mats.steel);
      add(0.88,0.58,0.04,0,1.3,d*0.48,mats.glass);
      cyl(0.1,0.1,0.06,-0.22,1.14,d*0.49,mats.white,Math.PI/2,0,12);
      cyl(0.1,0.1,0.06,0.22,1.14,d*0.49,mats.white,Math.PI/2,0,12);
      smallControlPanel(g,w*0.42,d*0.22,0.95,0.6);
      break;
    case 'router':
      add(w*0.92,0.22,d*0.88,0,0.12,0,mats.dark);
      legFrame(g,w*0.94,d*0.9,0.8,mats.dark,0.12);
      add(w*0.68,0.12,d*0.55,0,0.84,0,mats.wood);
      add(w*0.92,0.14,0.18,0,1.72,0,mats.blue);
      add(0.22,1.1,0.22,0,1.16,0,mats.blue);
      add(0.24,0.28,0.24,0,0.96,0,mats.yellow);
      add(0.16,1.0,0.16,w*0.35,1.13,0,mats.steel);
      add(0.16,1.0,0.16,-w*0.35,1.13,0,mats.steel);
      addTube(g, [[-w*0.2,1.7,0],[0,2.0,0],[w*0.2,1.9,0]],0.05,mats.dark);
      break;
    case 'bandsaw':
      add(w*0.82,h*0.98,d*0.74,0,h*0.49,0,bodyMat);
      add(w*0.92,0.12,d*0.92,0,h*0.45,d*0.08,mats.steel);
      add(0.05,h*0.48,0.05,0,h*0.68,d*0.39,mats.dark);
      smallControlPanel(g,w*0.38,0,h*0.58,0.48);
      break;
    case 'miterSaw':
      add(w*0.94,0.84,d*0.82,0,0.42,0,mats.teal);
      add(w,0.08,d*0.84,0,0.91,0,mats.wood);
      cyl(0.32,0.32,0.08,0,1.13,0,mats.steel,Math.PI/2,0,22);
      add(0.18,0.45,0.14,0,1.28,0,mats.dark);
      add(0.24,0.12,0.48,0.34,0.98,0,mats.steel);
      add(0.24,0.12,0.48,-0.34,0.98,0,mats.steel);
      break;
    case 'lathe':
      add(w,0.45,d*0.9,0,0.22,0,mats.dark);
      add(w*0.9,0.16,d*0.34,0,0.56,0,mats.steel);
      add(0.8,0.46,d*0.42,-w*0.3,0.85,0,mats.steel);
      add(0.48,0.44,d*0.34,0.08,0.84,0,mats.steel);
      add(0.4,0.36,d*0.28,w*0.34,0.8,0,mats.steel);
      cyl(0.14,0.14,0.09,-w*0.45,0.83,0,mats.dark,0,Math.PI/2);
      cyl(0.12,0.12,0.06,w*0.43,0.82,0,mats.steel,0,Math.PI/2);
      smallControlPanel(g,-w*0.46,d*0.30,0.94,0.62);
      break;
    case 'press':
      add(w*0.9,0.32,d*0.9,0,0.16,0,mats.green);
      add(w*0.96,h*0.88,0.2,0,h*0.48,-d*0.34,mats.green);
      add(w*0.16,h*0.9,0.2,-w*0.36,h*0.48,0,mats.green);
      add(w*0.16,h*0.9,0.2,w*0.36,h*0.48,0,mats.green);
      [-w*0.22,0,w*0.22].forEach(x=>cyl(0.075,0.075,1.25,x,1.85,0.12,mats.steel));
      add(w*0.66,0.1,d*0.58,0,0.64,0.1,mats.wood);
      break;
    case 'sander':
      legFrame(g,w,d,0.75,mats.steel,0.1);
      add(w*0.98,0.12,d*0.48,0,0.82,0,mats.teal);
      add(0.28,0.36,d*0.64,-w*0.35,0.96,0,mats.dark);
      cyl(0.16,0.16,0.22,w*0.38,0.92,0,mats.steel,Math.PI/2,0);
      cyl(0.1,0.1,0.36,-w*0.45,0.9,0,mats.steel,Math.PI/2,0);
      break;
  
case 'rollers': {
  // ==========================================
  // CALANDRA INDUSTRIAL AGA — MODELO DETALHADO
  // ==========================================

  const inox = new THREE.MeshStandardMaterial({
    color: 0xd3dce2,
    metalness: 0.92,
    roughness: 0.17
  });

  const metalClaro = new THREE.MeshStandardMaterial({
    color: 0xb4bec7,
    metalness: 0.72,
    roughness: 0.32
  });

  const azulAGA = new THREE.MeshStandardMaterial({
    color: 0x075cba,
    metalness: 0.35,
    roughness: 0.35
  });

  const laranjaAGA = new THREE.MeshStandardMaterial({
    color: 0xff650e,
    metalness: 0.3,
    roughness: 0.38
  });

  const metalEscuro = new THREE.MeshStandardMaterial({
    color: 0x505a62,
    metalness: 0.65,
    roughness: 0.36
  });

  // ==========================================
  // 1. BASE ESTRUTURAL
  // ==========================================

  add(w * 0.98, 0.13, d * 0.82,
      0, 0.08, 0, metalClaro);

  // Travessas da base
  for (const z of [-d * 0.28, d * 0.28]) {
    add(w * 0.9, 0.09, 0.1,
        0, 0.20, z, metalEscuro);
  }

  // ==========================================
  // 2. SUPORTES LATERAIS
  // ==========================================

  const ladoX = w * 0.43;

  for (const x of [-ladoX, ladoX]) {

    // Corpo principal
    add(0.38, h * 0.68, d * 0.68,
        x, h * 0.44, 0, metalClaro);

    // Estrutura superior
    add(0.47, 0.14, d * 0.60,
        x, h * 0.83, 0, inox);

    // Reforços inferiores
    add(0.48, 0.20, d * 0.62,
        x, 0.28, 0, metalEscuro);

    // Suporte dos eixos
    for (const z of [-0.26, 0.19]) {
      cyl(0.25, 0.25, 0.12,
          x, h * 0.56, z,
          metalEscuro, 0, Math.PI / 2, 32);

      cyl(0.16, 0.16, 0.14,
          x, h * 0.56, z,
          inox, 0, Math.PI / 2, 32);
    }
  }

  // ==========================================
  // 3. TRÊS ROLOS CILÍNDRICOS POLIDOS
  // ==========================================

  const comprimentoRolo = w * 0.76;
  const raioRolo = Math.min(d * 0.115, 0.24);

  const rolos = [
    { y: h * 0.67, z: -0.22 },
    { y: h * 0.55, z:  0.23 },
    { y: h * 0.38, z: -0.20 }
  ];

  for (const rolo of rolos) {

    // Cilindro principal
    cyl(
      raioRolo,
      raioRolo,
      comprimentoRolo,
      0,
      rolo.y,
      rolo.z,
      inox,
      0,
      Math.PI / 2,
      64
    );

    // Eixos nas extremidades
    for (const lado of [-1, 1]) {
      cyl(
        0.085,
        0.085,
        0.27,
        lado * (comprimentoRolo / 2),
        rolo.y,
        rolo.z,
        metalEscuro,
        0,
        Math.PI / 2,
        24
      );
    }
  }

  // ==========================================
  // 4. REGULAGENS SUPERIORES COM MANÍPULOS
  // ==========================================

  for (const x of [-ladoX, ladoX]) {

    // Parafuso vertical
    cyl(
      0.065, 0.065, 0.38,
      x, h * 0.88, 0,
      metalEscuro, 0, 0, 24
    );

    // Porca de regulagem
    cyl(
      0.12, 0.12, 0.10,
      x, h * 0.96, 0,
      inox, 0, 0, 12
    );

    // Manípulo horizontal
    cyl(
      0.055, 0.055, 0.72,
      x, h * 0.99, 0,
      inox, 0, Math.PI / 2, 20
    );

    // Pegadores nas pontas
    for (const dx of [-0.36, 0.36]) {
      cyl(
        0.075, 0.075, 0.12,
        x + dx, h * 0.99, 0,
        metalEscuro, 0, Math.PI / 2, 16
      );
    }
  }

  // ==========================================
  // 5. CARENAGEM DO MOTOR — AZUL AGA
  // ==========================================

  const motorX = w * 0.34;

  add(
    w * 0.27, h * 0.50, d * 0.57,
    motorX, h * 0.49, -d * 0.16,
    azulAGA
  );

  // Tampa superior da carenagem
  add(
    w * 0.29, 0.09, d * 0.59,
    motorX, h * 0.77, -d * 0.16,
    azulAGA
  );

  // Aletas da carenagem
  for (let i = 0; i < 5; i++) {
    add(
      0.035, 0.23, d * 0.42,
      motorX + w * 0.14,
      h * 0.36 + i * 0.11,
      -d * 0.16,
      metalEscuro
    );
  }

  // ==========================================
  // 6. PAINEL DE CONTROLE BRANCO
  // ==========================================

  const painelX = w * 0.47;

  add(
    0.24, 0.72, 0.48,
    painelX, h * 0.51, d * 0.25,
    mats.white
  );

  // Visor
  add(
    0.035, 0.16, 0.23,
    painelX + 0.13,
    h * 0.68,
    d * 0.25,
    metalEscuro
  );

  // Botões do painel
  const coresBotoes = [
    mats.red,
    mats.yellow,
    mats.green,
    mats.dark
  ];

  for (let i = 0; i < 4; i++) {
    cyl(
      0.035, 0.035, 0.035,
      painelX + 0.13,
      h * 0.55 - i * 0.10,
      d * 0.25,
      coresBotoes[i],
      0, Math.PI / 2, 12
    );
  }

  // ==========================================
  // 7. BARRAS DE SEGURANÇA LARANJA
  // ==========================================

  const zFrente = d * 0.40;

  // Barra frontal principal
  add(
    w * 0.95, 0.045, 0.045,
    0, 0.32, zFrente,
    laranjaAGA
  );

  // Barra inferior
  add(
    w * 0.95, 0.045, 0.045,
    0, 0.15, zFrente + 0.13,
    laranjaAGA
  );

  // Hastes de proteção
  for (const x of [-w * 0.45, 0, w * 0.45]) {
    add(
      0.045, 0.22, 0.045,
      x, 0.23, zFrente,
      laranjaAGA
    );
  }

  // ==========================================
  // 8. DETALHES DE ACABAMENTO
  // ==========================================

  // Barras estabilizadoras
  for (const z of [-d * 0.32, d * 0.32]) {
    cyl(
      0.035, 0.035, w * 0.87,
      0, 0.26, z,
      metalClaro,
      0, Math.PI / 2, 16
    );
  }

  // Pequenos parafusos estruturais
  for (const x of [-ladoX, ladoX]) {
    for (const y of [0.25, 0.50, 0.76]) {
      cyl(
        0.035, 0.035, 0.025,
        x, y, d * 0.34,
        metalEscuro,
        Math.PI / 2, 0, 12
      );
    }
  }

  break;
}

    case 'brake':
      add(w*0.92,h*0.55,d*0.74,0,h*0.28,0,mats.green);
      add(w*0.95,0.12,d*0.18,0,h*0.62,0,mats.yellow);
      add(0.18,h*0.78,0.18,-w*0.35,h*0.45,0,mats.dark);
      add(0.18,h*0.78,0.18,w*0.35,h*0.45,0,mats.dark);
      break;
    case 'shear':
      add(w*0.94,h*0.72,d*0.84,0,h*0.37,0,bodyMat);
      add(w,0.12,d*0.18,0,h*0.55,0,mats.yellow);
      add(w*0.25,0.18,0.18,0,h*0.84,-d*0.2,mats.dark);
      break;
    case 'cabinet':
      add(w,h,d,0,h/2,0,bodyMat);
      add(w*0.46,h*0.74,0.04,-w*0.24,h*0.53,d*0.49,mats.glass);
      add(w*0.46,h*0.74,0.04,w*0.24,h*0.53,d*0.49,mats.glass);
      break;
    case 'workbench':
      legFrame(g,w,d,h-0.12,mats.steel,0.08);
      add(w,0.12,d,0,h-0.06,0,mats.wood);
      break;
    case 'woodbench':
      legFrame(g,w,d,h-0.14,mats.wood2,0.1);
      add(w,0.14,d,0,h-0.07,0,mats.wood);
      add(w*0.86,0.07,0.12,0,0.22,0,mats.wood2);
      break;
    case 'drill':
      add(w*0.76,0.78,d*0.66,0,0.39,0,mats.dark);
      cyl(0.1,0.1,h*0.66,0,1.28,0,mats.steel);
      add(w*0.74,0.22,d*0.64,0,1.92,0,bodyMat);
      add(w*0.65,0.08,d*0.56,0,1.12,0,mats.steel);
      break;
    case 'officeDesk':
      legFrame(g,w,d,h-0.12,mats.steel,0.06);
      add(w,0.08,d,0,h-0.04,0,mats.white);
      add(w*0.28,0.5,d*0.74,-w*0.32,0.26,0,mats.white);
      add(w*0.22,0.18,0.08,w*0.16,h+0.16,0,mats.dark);
      add(w*0.04,0.18,0.04,w*0.16,h+0.04,0,mats.steel);
      break;
    default:
      add(w,h,d,0,h/2,0,bodyMat);
  }
  // Componentes secundários procedurais para reconhecimento visual das máquinas.
  // Complementam a geometria básica sem substituir os equipamentos reais por cubos.
  if(type === 'injection') {
    for(let i=0;i<7;i++) add(w*.07,.025,d*.51,-w*.27+i*w*.08,.9,0,mats.steel);
    add(w*.26,.06,d*.62,-w*.22,1.71,0,mats.dark);
    add(w*.20,.38,.035,-w*.22,1.45,d*.37,mats.glass);
    for(let i=0;i<9;i++) add(.05,.025,d*.58,-w*.4+i*.14,.23,0,mats.steel);
    addTube(g,[[w*.18,2.45,-.15],[w*.24,1.95,-.15],[w*.29,1.65,-.05]],.055,mats.dark);
    addCylinder(g,.10,.10,.09,w*.38,.7,d*.38,mats.dark,Math.PI/2);
    addCylinder(g,.10,.10,.09,w*.38,.7,-d*.38,mats.dark,Math.PI/2);
  }
  if(type === 'bigCnc') {
    for(let i=0;i<8;i++)add(w*.035,.028,d*.44,-w*.30+i*.30,.49,0,mats.steel);
    add(w*.30,.12,d*.04,-w*.05,h*.35,d*.45,mats.dark);
    for(let i=0;i<9;i++)add(.018,.68,.015,w*.35,1.0+i*.11,d*.42,mats.dark);
    add(w*.10,.14,.12,-w*.12,h*.88,-d*.20,mats.steel);
    addTube(g,[[w*.38,1.55,-d*.22],[w*.48,1.3,-d*.12],[w*.46,.5,-d*.35]],.043,mats.dark);
  }
  if(type === 'lathe') {
    for(let i=0;i<4;i++)add(w*.75,.025,.028,0,.56+i*.065,-d*.26,mats.steel);
    for(const x of [-w*.25,w*.25])addCylinder(g,.10,.10,.06,x,.73,d*.47,mats.dark,Math.PI/2);
    for(let i=0;i<6;i++)addCylinder(g,.025,.025,.06,-w*.42,1.02+i*.095,d*.47,mats.steel,Math.PI/2);
    addTube(g,[[-w*.22,1.20,.04],[0,1.20,.04],[w*.20,1.20,.04]],.018,mats.steel);
  }
  if(type === 'router') {
    for(let i=0;i<16;i++)add(w*.58,.016,.016,0,.87,-d*.25+i*d*.035,mats.steel);
    addTube(g,[[-w*.3,1.65,-d*.35],[-w*.10,2.12,-d*.29],[0,2.22,0]],.08,mats.dark);
    for(let i=0;i<7;i++)add(.045,.05,d*.60,-w*.43+i*w*.14,.72,0,mats.steel);
  }
  if(type === 'forming') {
    for(let i=0;i<8;i++)add(w*.70,.028,.08,0,.58+i*.12,d*.14,mats.steel);
    add(w*.54,.13,d*.30,0,1.35,0,mats.orange);
    add(w*.28,.12,d*.30,0,1.65,0,mats.orange);
    for(const x of [-w*.36,w*.36])addBox(g,.12,1.6,.12,x,2.1,0,mats.yellow);
  }
  if(type === 'verticalSaw') {
    for(let i=0;i<10;i++)add(.016,h*.75,.016,-w*.40+i*w*.085,h*.50,d*.21,mats.steel);
    add(.24,.27,.18,-w*.24,1.08,d*.29,mats.orange);
    addTube(g,[[-w*.24,1.2,d*.19],[-w*.31,1.65,d*.32],[-w*.15,1.99,d*.35]],.08,mats.dark);
  }
  if(type === 'press') {
    for(let i=0;i<7;i++)add(w*.64,.03,.04,0,.68,-d*.24+i*d*.075,mats.steel);
    for(const x of [-w*.2,0,w*.2]){
      addCylinder(g,.08,.08,.16,x,h*.88,.06,mats.steel,0,0,20);
      addBox(g,.20,.12,.16,x,h*.78,.06,mats.dark);
    }
  }
  if(['bandsaw','miterSaw','drill','brake','shear'].includes(type)) {
    addBox(g,.23,.28,.11,w*.35,Math.min(h*.72,1.35),d*.34,mats.white);
    for(let i=0;i<3;i++)addCylinder(g,.025,.025,.02,w*.35,Math.min(h*.72,1.35)-.08+i*.07,d*.40,i===0?mats.red:mats.yellow,Math.PI/2,0,10);
  }
  return g;
}

const equipments = [];
function addEquipment(item) {
  const group = new THREE.Group();
  group.position.set(item.x, 0, item.z);
  group.rotation.y = item.rot || 0;
  const machine = machineModel(item.type, item.w, item.d, item.h, item.colorMaterial || mats.steel);
  group.add(machine);
  group.userData.equipmentId = item.id;
  scene.add(group);

 let sprite = null;

if (!item.hideLabel) {
  sprite = makeLabel(
    item.name,
    sectorColor[item.sector] || '#97aeb8',
    '#173344',
    'rgba(255,255,255,.95)',
    2.55
  );
  sprite.position.set(item.x, item.h + 1.1, item.z);
  labels.add(sprite);
}

  const pickables = [];
  group.traverse(child => {
    if (child.isMesh) {
      child.userData.equipmentId = item.id;
      pickables.push(child);
    }
  });

  equipments.push({ ...item, group, label: sprite, pickables });
}

const data = [
  // lado esquerdo frontal / marcenaria
  { id:'vertical-saw', name:'Serra seccionadora vertical', sector:'Marcenaria', x:-12.4, z:25.0, w:5.4, d:1.1, h:3.6, type:'verticalSaw', desc:'Serra vertical de painéis ao longo da parede envidraçada.', noise:'Desligada: 64,4 dB, Ligada: 82,2 dB', measured:true, measurements:{sourceName:'Seccionadora', off:64.4, on:82.2, operating:null, time:'20:26', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Protetor auricular, óculos, máscara para pó e calçado.', colorMaterial:mats.white },
  { id:'table-saw', name:'Serra de bancada', sector:'Marcenaria', x:-10.7, z:18.8, w:2.4, d:1.45, h:1.45, type:'miterSaw', desc:'Máquina de corte próxima ao conjunto da marcenaria.', noise:'94 dB(A) médios', exposure:'Aproximadamente 1 h 45 min.', ppe:'Protetor auricular, óculos e máscara para pó.', colorMaterial:mats.teal },
  { id:'long-sander', name:'Lixadeira longitudinal', sector:'Marcenaria', x:-12.2, z:9.8, w:5.8, d:1.45, h:1.4, type:'sander', desc:'Equipamento longitudinal para acabamento e lixamento.', noise:'Desligada: 57 dB, Ligada: 85 dB', measured:true, measurements:{sourceName:'Lixadeira', off:57, on:85, operating:null, time:'20:40', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Protetor auricular, PFF2, óculos e avental.', colorMaterial:mats.teal },
  { id:'manual-press', name:'Prensa verde', sector:'Marcenaria', x:-12.5, z:5.8, w:4.8, d:2.4, h:3.0, type:'press', desc:'Prensa de grande porte junto às janelas.', noise:'82 dB(A) médios', exposure:'Até 8 h/dia em condição controlada.', ppe:'Óculos, luvas e calçado.', colorMaterial:mats.green },
  { id:'calandra', name:'Calandra AGA', sector:'Conformação', x:-12.0, z:-0.2, w:3.4, d:1.95, h:1.65, type:'rollers', desc:'Calandra de rolos para conformação de chapas.', noise:'84 dB(A) médios', exposure:'Até 8 h/dia.', ppe:'Óculos, luvas e protetor auricular por precaução.', colorMaterial:mats.steel },
  { id:'dobradeira', name:'Dobradeira de chapas', sector:'Conformação', x:-11.4, z:-5.7, w:4.0, d:2.0, h:1.9, type:'brake', desc:'Dobradeira industrial próxima à calandra.', noise:'83 dB(A) médios', exposure:'Até 8 h/dia.', ppe:'Óculos, luvas e calçado.', colorMaterial:mats.green },
  { id:'guilhotina', name:'Guilhotina IMAG', sector:'Conformação', x:10.7, z:18.0, w:4.3, d:2.0, h:1.8, type:'shear', desc:'Guilhotina para corte de chapas.', noise:'Desligada: 54 dB, Ligada: 64,5 dB, Em operação: 106 dB', measured:true, measurements:{sourceName:'Guilhotina', off:54, on:64.5, operating:106, time:'20:44', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Óculos, protetor auricular e calçado.', colorMaterial:mats.green },
  { id:'esmeril', name:'Esmeril', sector:'Acabamento', x:-12.0, z:-17.1, w:1.4, d:1.0, h:1.55, type:'drill', desc:'Equipamento para afiação de ferramentas.', noise:'86 dB(A) médios', exposure:'Até 7 h/dia.', ppe:'Óculos/face shield e protetor auricular.', colorMaterial:mats.dark },

  // ilha central / direita
  { id:'router-cnc', name:'Router CNC', sector:'Marcenaria', x:3.4, z:22.2, w:3.8, d:2.9, h:2.35, type:'router', desc:'Router CNC azul na marcenaria.', noise:'89 dB(A) médios', exposure:'Até 4 h/dia.', ppe:'Óculos, PFF2, protetor auricular e calçado.', colorMaterial:mats.blue },
  { id:'showcase', name:'Armário expositor', sector:'Marcenaria', x:7.0, z:24.1, w:2.4, d:0.95, h:2.65, type:'cabinet', desc:'Vitrine técnica próxima ao corredor.', noise:'Sem emissão própria', exposure:'Não aplicável.', ppe:'Não aplicável.', colorMaterial:mats.dark },
  { id:'destopadeira', name:'Serra destopadeira', sector:'Marcenaria', x:-9.6, z:18.8, w:1.9, d:1.1, h:1.55, type:'miterSaw', desc:'Serra de esquadria sobre carrinho azul.', noise:'Desligada: 60 dB, Ligada: 94 dB', measured:true, measurements:{sourceName:'Makita (serra de esquadria)', off:60, on:94, operating:null, time:'20:25', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Óculos, máscara para pó e protetor auricular.', colorMaterial:mats.teal },
  { id:'bandsaw-blue', name:'Serra de fita azul', sector:'Marcenaria', x:5.1, z:2.4, w:1.45, d:1.25, h:2.45, type:'bandsaw', desc:'Serra de fita próxima ao pilar central.', noise:'89 dB(A) médios', exposure:'Até 4 h/dia.', ppe:'Óculos, máscara e protetor auricular.', colorMaterial:mats.teal },
  { id:'bandsaw-green', name:'Serra de fita verde', sector:'Marcenaria', x:8.7, z:2.2, w:1.45, d:1.25, h:2.4, type:'bandsaw', desc:'Segunda serra de fita junto às bancadas.', noise:'89 dB(A) médios', exposure:'Até 4 h/dia.', ppe:'Óculos, máscara e protetor auricular.', colorMaterial:mats.green },
  { id:'tupia', name:'Tupia moldureira', sector:'Marcenaria', x:5.8, z:-2.5, w:2.0, d:1.45, h:1.3, type:'workbench', desc:'Tupia moldureira representada como posto robusto de usinagem de madeira.', noise:'Desligada: 58 dB, Ligada: 99,2 dB', measured:true, measurements:{sourceName:'Tupia moldureira', off:58, on:99.2, operating:null, time:'20:33', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Óculos, máscara para pó e protetor auricular.', colorMaterial:mats.teal },
  { id:'plaina', name:'Plaina / desengrossadeira', sector:'Marcenaria', x:8.8, z:-6.2, w:2.6, d:1.6, h:1.75, type:'shear', desc:'Plaina/desengrossadeira na área de madeira.', noise:'Ligada: 82 dB', measured:true, measurements:{sourceName:'Plaina desengrossadeira', off:null, on:82, operating:null, time:'20:37', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'PFF2, óculos e protetor auricular.', colorMaterial:mats.green },
  { id:'wood-lathe', name:'Torno de madeira', sector:'Marcenaria', x:4.2, z:-8.9, w:2.45, d:1.05, h:1.6, type:'lathe', desc:'Torno de madeira próximo ao setor central.', noise:'87 dB(A) médios', exposure:'Até 6 h/dia.', ppe:'Óculos, protetor auricular e roupas ajustadas.', colorMaterial:mats.steel },
  { id:'pillar-drill', name:'Furadeira de coluna', sector:'Marcenaria', x:7.9, z:-11.0, w:1.3, d:1.2, h:2.05, type:'drill', desc:'Furadeira de coluna ao lado das bancadas.', noise:'Desligada: 60 dB, Ligada: 62 dB', measured:true, measurements:{sourceName:'Furadeira vertical', off:60, on:62, operating:null, time:'20:45', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Óculos e calçado.', colorMaterial:mats.dark },

  // fundo / lado direito mais ocupado
  { id:'romi', name:'Injetora ROMI P80', sector:'Plásticos', x:7.8, z:-28.1, w:5.8, d:2.5, h:2.6, type:'injection', desc:'Injetora de plástico ROMI P80 sob o grande duto.', noise:'86 dB(A) médios', exposure:'Até 7 h/dia.', ppe:'Óculos, protetor auricular, calçado e luvas adequadas.', colorMaterial:mats.white },
  { id:'petros', name:'Centro de usinagem CNC', sector:'Metalurgia', x:7.1, z:-21.4, w:5.8, d:3.2, h:3.0, type:'bigCnc', desc:'Grande máquina de usinagem enclausurada.', noise:'83 dB(A) médios', exposure:'Até 8 h/dia.', ppe:'Óculos, calçado e protetor auricular quando necessário.', colorMaterial:mats.white },
  { id:'lathe-ms205', name:'Torno mecânico', sector:'Metalurgia', x:3.0, z:-25.0, w:3.5, d:1.6, h:1.85, type:'lathe', desc:'Torno mecânico industrial.', noise:'Desligada: 60 dB, Ligada: 76 dB', measured:true, measurements:{sourceName:'Torno mecânico', off:60, on:76, operating:null, time:'20:42', weekday:'Quinta'}, exposure:'Exposição individual não avaliada', ppe:'Óculos, protetor auricular e calçado.', colorMaterial:mats.dark },
  { id:'forming', name:'Equipamento de forming', sector:'Ensaios', x:-10.5, z:-10.5, w:4.4, d:3.0, h:3.0, type:'forming', desc:'Máquina grande de ensaios/forming.', noise:'89 dB(A) médios', exposure:'Até 4 h/dia.', ppe:'Óculos, protetor auricular e calçado.', colorMaterial:mats.white },
  { id:'blast', name:'Jateadora', sector:'Ensaios', x:12.0, z:-28.0, w:2.4, d:1.9, h:2.05, type:'blast', desc:'Gabinete de jateamento.', noise:'92 dB(A) médios', exposure:'Até 2 h 15 min.', ppe:'Protetor auricular, óculos, luvas e máscara adequada.', colorMaterial:mats.steel },
  { id:'ensaios-bench', name:'Bancada de ensaios', sector:'Ensaios', x:6.4, z:-15.9, w:4.8, d:1.1, h:0.92, type:'workbench', desc:'Bancada longa da área de ensaios.', noise:'Sem emissão própria', exposure:'Não aplicável.', ppe:'Depende do experimento.', colorMaterial:mats.steel },
  { id:'support-cab', name:'Armário de apoio', sector:'Infraestrutura', x:14.5, z:-22.1, w:2.8, d:0.9, h:2.15, type:'cabinet', desc:'Armário de apoio do setor dos fundos.', noise:'Sem emissão própria', exposure:'Não aplicável.', ppe:'Não aplicável.', colorMaterial:mats.steel },

  // interior da entrada
  { id:'office', name:'Posto de apoio interno', sector:'Infraestrutura', x:-12.4, z:-15.2, w:1.8, d:0.8, h:0.8, type:'officeDesk', desc:'Sala interna visível na entrada sob o mezanino.', noise:'Sem emissão própria', exposure:'Não aplicável.', ppe:'Não aplicável.', colorMaterial:mats.white }
];

data.forEach(addEquipment);

// Leituras coletadas pelo grupo na oficina (dB, conforme a planilha original).
// A planilha não especifica a ponderação A, o instrumento nem o protocolo de calibração.
// Uma serra de fita foi medida, mas não há identificação para atribuir a leitura
// especificamente à serra azul ou à verde. Não atribuir arbitrariamente.
const MEDICOES_PENDENTES_DE_ASSOCIACAO = Object.freeze({
  serraFita: { off: 55.9, on: 82, operating: null, fonte: 'Serra fita — modelo não identificado' },
  serraCircular: { off: 60, on: 77, operating: 82, fonte: 'Serra circular — máquina não identificada no cadastro' },
  furadeiraHorizontal: { off: 58, on: 65, operating: null },
  desempenadeira: { off: 57, on: 90, operating: null },
  vacuumForming: { off: 54.6, on: null, operating: null },
  estufa: { off: 58, on: 62, operating: null },
  pinturaDePeca: { off: 55, on: 65, operating: null },
  corteLaser: { off: 60, on: 70, operating: null },
  centroUsinagemCNCVertical: { faixaInformada: '75 a 90 dB — sem condição de leitura especificada' },
  centroTorneamentoCNCPetrus: { faixaInformada: '78 a 95 dB — sem condição de leitura especificada' }
});
// Estas observações não foram atribuídas às máquinas para evitar associações indevidas.



// Camada visual demonstrativa: mostra APENAS máquinas com leituras associadas.
// Cor indica a maior leitura registrada entre ligada e em operação; não representa
// exposição pessoal, mapa de propagação acústica ou classificação normativa.
const acoustic = new THREE.Group();
scene.add(acoustic);
acoustic.visible = false;
const acousticMarkers = new Map();
for (const eq of equipments) {
  if (!eq.measured || !eq.measurements) continue;
  const m = eq.measurements;
  const n = m.operating ?? m.on ?? m.off;
  if (!Number.isFinite(n)) continue;
  const color = n >= 95 ? 0xcf4636 : n >= 90 ? 0xf0a52a : n >= 85 ? 0xe9d44a : 0x4ab59b;
  const r = Math.max(eq.w, eq.d) * 0.55;
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(r, r + 0.17, 64),
    new THREE.MeshBasicMaterial({color, side: THREE.DoubleSide, transparent: true, opacity: 0.87, depthWrite: false})
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(eq.x, 0.035, eq.z);
  acoustic.add(ring);
  acousticMarkers.set(eq.id, ring);
}
const heatToggle = document.getElementById('heat');
if (heatToggle) heatToggle.onchange = e => { acoustic.visible = e.target.checked; };
const sectorFilter = document.getElementById('sector-filter');
if (sectorFilter) sectorFilter.onchange = e => {
  for (const eq of equipments) {
    const show = e.target.value === 'Todos' || eq.sector === e.target.value;
    eq.group.visible = show;
    if (eq.label) eq.label.visible = show && document.getElementById('labels').checked;
    if (acousticMarkers.has(eq.id)) acousticMarkers.get(eq.id).visible = show;
  }
};

// lista lateral
const list = document.getElementById('equipment-list');
document.getElementById('equipment-count').textContent = `(${equipments.length})`;
equipments.forEach(eq => {
  const btn = document.createElement('button');
  btn.innerHTML = `${eq.name}<small>${eq.sector}</small>`;
  btn.onclick = () => {
    showEquipment(eq);
    moveCamera([eq.x + 9.5, Math.max(7, eq.h + 5), eq.z + 12], [eq.x, 1.0, eq.z]);
  };
  list.appendChild(btn);
});

function setMetric(id, title, content) {
  document.getElementById(id).innerHTML = `<strong>${title}</strong>${content}`;
}
// O cálculo de tempo pela NR-15 exige nível e duração de exposição avaliados
// nas condições apropriadas. Uma leitura isolada não determina dose diária.
function formatDb(value) {
  return Number(value).toLocaleString('pt-BR', {maximumFractionDigits: 2}) + ' dB';
}
function measuredNoiseDetails(eq) {
  const m = eq.measurements;
  return [
    m.off !== null ? `Desligada: ${formatDb(m.off)}` : null,
    m.on !== null ? `Ligada: ${formatDb(m.on)}` : null,
    m.operating !== null ? `Em operação: ${formatDb(m.operating)}` : null
  ].filter(Boolean).join(' | ') +
  `<br><small>Planilha do grupo: ${m.sourceName} — ${m.weekday}, ${m.time}. Ponderação acústica não informada.</small>`;
}
function showEquipment(eq) {
  document.getElementById('selection-name').textContent = eq.name;
  document.getElementById('selection-description').textContent = `${eq.desc} Setor: ${eq.sector}.`;
  setMetric('selection-dimensions', 'DIMENSÕES ESTIMADAS', `${eq.w.toFixed(1)} × ${eq.d.toFixed(1)} × ${eq.h.toFixed(1)} m`);
  if (eq.measured && eq.measurements) {
    setMetric('selection-noise', 'RUÍDO · MEDIÇÃO REAL DO GRUPO', measuredNoiseDetails(eq));
    setMetric('selection-exposure', 'EXPOSIÇÃO OCUPACIONAL · NÃO DETERMINADA',
      'Leituras pontuais por condição de operação. Não equivalem a uma dose ou média de exposição do trabalhador. A avaliação pela NR-15 ou NHO-01 exige considerar duração, método, condições de trabalho e instrumento adequado.');
  } else if (eq.noise.includes('dB')) {
    setMetric('selection-noise', 'RUÍDO · VALOR SIMULADO (NÃO MEDIDO)', eq.noise);
    setMetric('selection-exposure', 'EXPOSIÇÃO OCUPACIONAL · NÃO DETERMINADA',
      'O valor exibido é ilustrativo, não medido. Não é possível calcular exposição ou tempo admissível para esta máquina.');
  } else {
    setMetric('selection-noise', 'RUÍDO · SEM MEDIÇÃO ASSOCIADA', 'Sem leitura específica associada na planilha.');
    setMetric('selection-exposure', 'EXPOSIÇÃO OCUPACIONAL', 'Não aplicável ao item ou não determinada.');
  }
  setMetric('selection-ppe', 'EPI · INDICAÇÃO ILUSTRATIVA',
    `${eq.ppe}<br><small>Confirmar com avaliação de riscos da máquina e orientações de segurança do trabalho.</small>`);
  document.getElementById('selection').classList.remove('hidden');
}
document.getElementById('close-selection').onclick = () => document.getElementById('selection').classList.add('hidden');

function moveCamera(position, target) {
  camera.position.set(...position);
  controls.target.set(...target);
  controls.update();
}
function clearButtons(){document.querySelectorAll('.buttons button').forEach(b=>b.classList.remove('active'));}
function preset(id, pos, target){clearButtons(); document.getElementById(id).classList.add('active'); moveCamera(pos,target);}
document.getElementById('iso').onclick = ()=>preset('iso',[46,44,72],[0,0,0]);
document.getElementById('top').onclick = ()=>preset('top',[0.01,96,0],[0,0,0]);
document.getElementById('front').onclick = ()=>preset('front',[7,5.6,36],[4,2,-16]);
document.getElementById('walls').onchange = e => walls.visible = e.target.checked;
document.getElementById('roof').onchange = e => roof.visible = e.target.checked;
document.getElementById('labels').onchange = e => { labels.visible = e.target.checked; };

roof.visible = false;
document.getElementById('roof').checked=false;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
renderer.domElement.addEventListener('click', event => {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(equipments.flatMap(e => e.pickables), false);
  if (hits.length) {
    const eq = equipments.find(e => e.id === hits[0].object.userData.equipmentId);
    if (eq) showEquipment(eq);
  }
});

function resize() {
  const el = document.getElementById('scene');
  camera.aspect = el.clientWidth / el.clientHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(el.clientWidth, el.clientHeight, false);
}
window.addEventListener('resize', resize);

// ================================================
// CONTROLE DA BARRA LATERAL RETRÁTIL
// ================================================

const sidebar = document.querySelector('.sidebar');
const toggleSidebar = document.getElementById('toggle-sidebar');
const sidebarArrow = document.getElementById('sidebar-arrow');

toggleSidebar.addEventListener('click', () => {

  const collapsed = sidebar.classList.toggle('collapsed');

  sidebarArrow.textContent = collapsed ? '❯' : '❮';

  toggleSidebar.setAttribute(
    'aria-expanded',
    String(!collapsed)
  );

  toggleSidebar.setAttribute(
    'aria-label',
    collapsed ? 'Expandir barra lateral' : 'Recolher barra lateral'
  );

  toggleSidebar.title = collapsed
    ? 'Expandir barra lateral'
    : 'Recolher barra lateral';

});

// Atualiza a câmera durante a animação de recolhimento
sidebar.addEventListener('transitionend', resize);

resize();
document.getElementById('loading').remove();

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();
