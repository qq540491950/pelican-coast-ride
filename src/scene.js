import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* =========================================================================
   PELICAN COAST RIDE — a fully procedural Three.js scene.
   Everything below is generated in code: no external models, textures,
   SVG, or 2D canvases. Only Three.js itself is loaded from a CDN.
   ========================================================================= */

const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const UP = new THREE.Vector3(0, 1, 0);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const mod = (n, m) => ((n % m) + m) % m;
const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const damp = (current, target, rate, dt) => current + (target - current) * (1 - Math.exp(-rate * dt));

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261214);
const rr = (a, b) => a + (b - a) * rand();
const pick = (arr) => arr[Math.floor(rand() * arr.length)];

/* -------------------------------------------------------------------------
   Dimensions & drivetrain constants (metres, bike-local coordinates)
   ------------------------------------------------------------------------- */
const WHEEL_R = 0.42;
const BASE_RPM = 66;
const GEAR = 1.6;                    // wheel revolutions per crank revolution
const CRANK_R = 0.16;
const PEDAL_Z = 0.155;
const CRANK_Z = 0.102;
const RING_R = 0.106;
const COG_R = RING_R / GEAR;
const BB = V3(-0.08, 0.45, 0);
const REAR_AXLE = V3(-0.64, 0.42, 0);
const FRONT_AXLE = V3(0.70, 0.42, 0);
const SEAT_CLUSTER = V3(-0.33, 0.93, 0);
const HEAD_BOTTOM = V3(0.40, 0.92, 0);
const HEAD_TOP = V3(0.35, 1.15, 0);
const BODY_BASE = V3(-0.31, 1.14, 0);
const POUCH_BASE = V3(0.60, 0.292, 0);
const LIMB = { thigh: 0.42, shin: 0.52 };
const HIP_LOCAL = {
  1: V3(0.03, 0.06, PEDAL_Z),
  '-1': V3(0.03, 0.06, -PEDAL_Z),
};
const BASE_SPEED = (BASE_RPM / 60) * TAU * GEAR * WHEEL_R; // ≈ 4.65 m/s at 100 %

const VIEWS = {
  coast: { pos: V3(4.95, 2.32, 7.05), target: V3(0.04, 1.28, 0), fov: 38 },
  front: { pos: V3(6.35, 1.92, 2.75), target: V3(0.2, 1.38, 0), fov: 37 },
  rear: { pos: V3(-5.0, 2.28, 5.15), target: V3(-0.12, 1.34, 0), fov: 38 },
  close: { pos: V3(3.0, 1.94, 3.98), target: V3(0.25, 1.12, 0), fov: 34 },
};

/* -------------------------------------------------------------------------
   Lighting / atmosphere presets
   ------------------------------------------------------------------------- */
const THEMES = {
  dusk: {
    label: '黄昏', clock: '18:42', mood: 'Golden hour',
    top: '#0e2966', mid: '#d97880', horizon: '#ff8e57', lower: '#393150',
    sunColor: '#ffbb68', sunDir: [-0.4, 0.1, -0.92], sunDisc: 1.75, sunPower: 0.92,
    cloudColor: '#ffb27e', cloudShade: '#584a78', cloudCover: 0.86,
    oceanDeep: '#041c32', oceanShallow: '#14586a',
    fog: '#cd8f73', fogDensity: 0.0078,
    skyLight: '#8fa8ee', groundLight: '#8a6250', hemiIntensity: 0.56,
    keyColor: '#ffd2a6', keyIntensity: 2.0, keyPos: [5.5, 8.5, 6.5],
    rimColor: '#ff8b50', rimIntensity: 1.75, rimPos: [-6, 3.5, -7],
    fillColor: '#a9c4ff', fillIntensity: 0.18, fillPos: [4, 3, 8],
    exposure: 0.97, stars: 0.0, lantern: 1.0, lanternLight: 2.6,
    bloom: 0.2, envIntensity: 0.65, envGround: '#6f5343', envCard: '#ffd5a8', envCardIntensity: 0.8,
  },
  day: {
    label: '晴昼', clock: '12:10', mood: 'Sea breeze',
    top: '#1657b0', mid: '#7ab5e5', horizon: '#c3eaff', lower: '#83b6dc',
    sunColor: '#fff7e2', sunDir: [0.16, 0.48, -0.86], sunDisc: 2.6, sunPower: 0.48,
    cloudColor: '#ffffff', cloudShade: '#7f9fc4', cloudCover: 0.72,
    oceanDeep: '#073a61', oceanShallow: '#2392ab',
    fog: '#bcdcea', fogDensity: 0.007,
    skyLight: '#b9dbff', groundLight: '#ad9570', hemiIntensity: 0.82,
    keyColor: '#fff0d5', keyIntensity: 2.3, keyPos: [5, 10, 6],
    rimColor: '#ffffff', rimIntensity: 0.35, rimPos: [-4, 6, -6],
    fillColor: '#d6eaff', fillIntensity: 0.24, fillPos: [4, 3, 8],
    exposure: 0.94, stars: 0.0, lantern: 0.02, lanternLight: 0.0,
    bloom: 0.09, envIntensity: 0.75, envGround: '#8d7e65', envCard: '#ffffff', envCardIntensity: 0.95,
  },
  night: {
    label: '星夜', clock: '22:18', mood: 'Starry night',
    top: '#030614', mid: '#141f49', horizon: '#1d2b58', lower: '#060915',
    sunColor: '#dbe6ff', sunDir: [-0.3, 0.28, -0.91], sunDisc: 1.8, sunPower: 0.65,
    cloudColor: '#485577', cloudShade: '#0f142a', cloudCover: 0.68,
    oceanDeep: '#04101d', oceanShallow: '#0b2a43',
    fog: '#111b36', fogDensity: 0.009,
    skyLight: '#334b8b', groundLight: '#161a2e', hemiIntensity: 0.5,
    keyColor: '#a9c2ff', keyIntensity: 1.25, keyPos: [4.5, 8.5, 6],
    rimColor: '#6f92ff', rimIntensity: 0.75, rimPos: [-6, 4, -7],
    fillColor: '#5f7cc9', fillIntensity: 0.15, fillPos: [4, 3, 8],
    exposure: 1.04, stars: 1.0, lantern: 2.9, lanternLight: 14,
    bloom: 0.34, envIntensity: 0.62, envGround: '#0f1427', envCard: '#3a5194', envCardIntensity: 0.5,
  },
};

const ENV_COLORS = ['top', 'mid', 'horizon', 'lower', 'sunColor', 'cloudColor', 'cloudShade', 'oceanDeep', 'oceanShallow', 'fog', 'skyLight', 'groundLight', 'keyColor', 'rimColor', 'fillColor', 'envGround', 'envCard'];
const ENV_VECS = ['sunDir', 'keyPos', 'rimPos', 'fillPos'];
const ENV_NUMS = ['sunDisc', 'sunPower', 'cloudCover', 'fogDensity', 'hemiIntensity', 'keyIntensity', 'rimIntensity', 'fillIntensity', 'exposure', 'stars', 'lantern', 'lanternLight', 'bloom', 'envIntensity', 'envCardIntensity'];

function makeEnvState(preset) {
  const colors = {};
  const vecs = {};
  const nums = {};
  for (const key of ENV_COLORS) colors[key] = new THREE.Color(preset[key]);
  for (const key of ENV_VECS) vecs[key] = new THREE.Vector3().fromArray(preset[key]).normalize();
  for (const key of ENV_NUMS) nums[key] = preset[key];
  return { colors, vecs, nums };
}

function cloneEnvState(state) {
  const colors = {};
  const vecs = {};
  const nums = {};
  for (const key of ENV_COLORS) colors[key] = state.colors[key].clone();
  for (const key of ENV_VECS) vecs[key] = state.vecs[key].clone();
  for (const key of ENV_NUMS) nums[key] = state.nums[key];
  return { colors, vecs, nums };
}

function lerpEnvState(a, b, t, out) {
  for (const key of ENV_COLORS) out.colors[key].lerpColors(a.colors[key], b.colors[key], t);
  for (const key of ENV_VECS) out.vecs[key].lerpVectors(a.vecs[key], b.vecs[key], t).normalize();
  for (const key of ENV_NUMS) out.nums[key] = lerp(a.nums[key], b.nums[key], t);
}

/* -------------------------------------------------------------------------
   Runtime state
   ------------------------------------------------------------------------- */
let renderer, scene, camera, controls, composer, bloomPass;
let skyMat, stars, oceanMat;
let hemiLight, keyLight, rimLight, fillLight;
let envScene, envSkyMat, envGroundMesh, envCardMesh, pmrem, envRT = null;
let envNow = null, envTween = null, envMapStep = 0;
let lanternGlassMat = null;
let rig = {};
let scrollProps = null;
let islandBeaconMat = null;
let cameraTween = null;
let activeView = 'coast';
let currentTheme = 'dusk';

let phase = 0;
let simTime = 0;
let speedTarget = 1;
let speedCurrent = 1;
let paused = false;
let lastSliderValue = 100;
let bellStrike = -100;
let hasRenderedOnce = false;
let lampPool = [];

const clock = new THREE.Clock();
const tmp = {
  m: new THREE.Matrix4(),
  q: new THREE.Quaternion(),
  v1: new THREE.Vector3(),
  v2: new THREE.Vector3(),
  v3: new THREE.Vector3(),
  v4: new THREE.Vector3(),
  c1: new THREE.Color(),
  c2: new THREE.Color(),
};

const scrollDistance = () => phase * GEAR * WHEEL_R;

/* -------------------------------------------------------------------------
   Boot
   ------------------------------------------------------------------------- */
function boot() {
  const host = document.getElementById('scene');
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance', stencil: false });
  } catch (err) {
    window.__showSceneError('无法创建 WebGL 渲染器。请确认浏览器已开启硬件加速，或更换为最新版 Chrome / Edge / Firefox / Safari。');
    return;
  }
  if (!renderer.capabilities.isWebGL2) {
    window.__showSceneError('这个场景需要 WebGL 2。请升级浏览器或开启硬件加速后重试。');
    return;
  }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.setAttribute('role', 'img');
  renderer.domElement.setAttribute('aria-label', '鹈鹕骑着自行车行驶在黄昏的海岸木栈道上');
  host.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xe59a77, 0.0085);

  camera = new THREE.PerspectiveCamera(VIEWS.coast.fov, window.innerWidth / window.innerHeight, 0.08, 900);
  camera.position.copy(VIEWS.coast.pos);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(VIEWS.coast.target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.065;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.7;
  controls.enablePan = false;
  controls.minDistance = 2.9;
  controls.maxDistance = 11.4;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.53;
  controls.update();
  controls.addEventListener('start', () => {
    if (cameraTween) cameraTween = null;
    if (activeView !== null) setActiveView(null);
  });

  createPostProcessing();
  createSky();
  createLights();
  createEnvironmentMapTools();
  createOcean();
  buildWorld();
  buildBike();
  buildRider();
  buildScarfAndExtras();
  setupUI();
  applyResize();

  envNow = makeEnvState(THEMES.dusk);
  envTween = null;
  applyEnvironment(envNow);
  updateEnvironmentMap(envNow);

  window.addEventListener('resize', applyResize);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) clock.getDelta();
  });
  renderer.setAnimationLoop(animate);
}

function createPostProcessing() {
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const compact = Math.min(window.innerWidth, window.innerHeight) < 600;
  const supportsHdr = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
  const target = new THREE.WebGLRenderTarget(size.x, size.y, {
    type: supportsHdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
    samples: Math.min(renderer.capabilities.maxSamples || 4, compact ? 2 : 4),
  });
  composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  bloomPass = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.2, 0.55, 0.95);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());
}

function applyResize() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, w < 700 ? 1.5 : 2);
  renderer.setPixelRatio(dpr);
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  composer.setPixelRatio(dpr);
  composer.setSize(w, h);
  bloomPass.setSize(w * dpr, h * dpr);
}

/* -------------------------------------------------------------------------
   Sky, lights, ocean, image-based lighting
   ------------------------------------------------------------------------- */
const SKY_VERT = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_Position.z = gl_Position.w;
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uLower;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform vec3 uCloudColor;
  uniform vec3 uCloudShade;
  uniform float uCloudCover;
  uniform float uSunDisc;
  uniform float uSunPower;
  uniform float uStars;
  uniform float uTime;
  varying vec3 vDir;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float vnoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash21(i);
    float b = hash21(i + vec2(1.0, 0.0));
    float c = hash21(i + vec2(0.0, 1.0));
    float d = hash21(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0;
    float a = 0.5;
    mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
    for (int i = 0; i < 5; i++) {
      v += a * vnoise(p);
      p = rot * p * 2.03 + vec2(13.7, 7.1);
      a *= 0.5;
    }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float h = dir.y;
    vec3 sunDir = normalize(uSunDir);
    float sunDot = max(dot(dir, sunDir), 0.0);
    float tMid = smoothstep(-0.02, 0.22, h);
    float tTop = smoothstep(0.03, 0.44, h);
    vec3 col = mix(uHorizon, uMid, tMid);
    col = mix(col, uTop, tTop);
    col = mix(col, uLower, 1.0 - smoothstep(-0.32, 0.0, h));

    // warm scattering around the sun
    col += uSunColor * pow(sunDot, 5.0) * 0.07 * uSunPower;
    col += uSunColor * pow(sunDot, 44.0) * 0.17 * uSunPower;

    float cloudMask = 0.0;
    if (h > 0.0) {
      vec2 uv = dir.xz / (h + 0.17);
      uv *= vec2(0.78, 1.12);
      uv += vec2(uTime * 0.0032, uTime * 0.0011);
      float n = fbm(uv + vec2(3.2, 1.4));
      float d = fbm(uv * 2.35 + vec2(-1.5, 4.0) - vec2(uTime * 0.0042, 0.0));
      float density = n * 0.78 + d * 0.22;
      float cover = smoothstep(0.41, 0.67, density);
      cover *= smoothstep(0.015, 0.15, h);
      vec3 lit = mix(uCloudShade, uCloudColor, smoothstep(0.48, 0.82, density));
      lit += uSunColor * pow(sunDot, 6.0) * 0.36 * uSunPower * smoothstep(0.38, 0.8, density);
      lit = mix(lit, uCloudShade, smoothstep(0.66, 0.36, d) * 0.32);
      cloudMask = clamp(cover * uCloudCover, 0.0, 0.95);
      col = mix(col, lit, cloudMask);
    }

    // sun disc + tight halo
    float disc = smoothstep(0.99964, 0.99984, sunDot);
    float halo = pow(sunDot, 820.0) * 0.25 + pow(sunDot, 160.0) * 0.1;
    col += uSunColor * (disc * uSunDisc + halo * uSunPower);

    // procedural stars, hidden behind clouds
    if (uStars > 0.001 && h > 0.0) {
      vec2 suv = dir.xz / (h + 0.6) * 64.0;
      vec2 sc = floor(suv);
      vec2 sf = fract(suv) - 0.5;
      float sr = hash21(sc);
      float star = step(0.978, sr) * smoothstep(0.26, 0.015, length(sf));
      float twinkle = 0.65 + 0.35 * sin(uTime * 2.2 + sr * 90.0);
      vec3 starCol = mix(vec3(0.75, 0.84, 1.0), vec3(1.0, 0.9, 0.78), fract(sr * 31.7));
      col += starCol * star * twinkle * uStars * 1.9 * (1.0 - cloudMask) * smoothstep(0.015, 0.18, h);
    }

    gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const ENV_SKY_FRAG = /* glsl */ `
  uniform vec3 uTop;
  uniform vec3 uMid;
  uniform vec3 uHorizon;
  uniform vec3 uLower;
  uniform vec3 uSunColor;
  uniform vec3 uSunDir;
  uniform float uSunPower;
  varying vec3 vDir;
  void main() {
    vec3 d = normalize(vDir);
    float sd = max(dot(d, normalize(uSunDir)), 0.0);
    float h = d.y;
    vec3 c = mix(uHorizon, uMid, smoothstep(-0.02, 0.22, h));
    c = mix(c, uTop, smoothstep(0.03, 0.44, h));
    c = mix(c, uLower, 1.0 - smoothstep(-0.38, 0.0, h));
    c += uSunColor * (pow(sd, 38.0) * 0.45 + pow(sd, 6.0) * 0.22) * uSunPower;
    c += uSunColor * smoothstep(0.99955, 0.99986, sd) * 7.0 * uSunPower;
    gl_FragColor = vec4(c, 1.0);
  }
`;

let skyMesh = null;

function createSky() {
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uLower: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 0.1, -1) },
      uCloudColor: { value: new THREE.Color() },
      uCloudShade: { value: new THREE.Color() },
      uCloudCover: { value: 0.9 },
      uSunDisc: { value: 4.8 },
      uSunPower: { value: 1 },
      uStars: { value: 0 },
      uTime: { value: 0 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
  });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 28), skyMat);
  skyMesh.frustumCulled = false;
  skyMesh.renderOrder = -100;
  skyMesh.name = 'sky';
  scene.add(skyMesh);
}

function createLights() {
  hemiLight = new THREE.HemisphereLight(0xffffff, 0x555555, 0.85);
  scene.add(hemiLight);

  keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
  keyLight.castShadow = true;
  const shadowSize = Math.min(window.innerWidth, window.innerHeight) < 600 ? 1024 : 2048;
  keyLight.shadow.mapSize.set(shadowSize, shadowSize);
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 4.4;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.camera.near = 0.5;
  keyLight.shadow.camera.far = 34;
  keyLight.shadow.bias = -0.00022;
  keyLight.shadow.normalBias = 0.028;
  keyLight.shadow.radius = 3;
  keyLight.target.position.set(0, 1.08, 0);
  scene.add(keyLight, keyLight.target);

  rimLight = new THREE.DirectionalLight(0xffffff, 1.5);
  rimLight.target.position.set(0, 1.15, 0);
  scene.add(rimLight, rimLight.target);

  fillLight = new THREE.DirectionalLight(0xffffff, 0.25);
  fillLight.target.position.set(0, 1.1, 0);
  scene.add(fillLight, fillLight.target);
}

function createEnvironmentMapTools() {
  envScene = new THREE.Scene();
  envSkyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color() },
      uMid: { value: new THREE.Color() },
      uHorizon: { value: new THREE.Color() },
      uLower: { value: new THREE.Color() },
      uSunColor: { value: new THREE.Color() },
      uSunDir: { value: new THREE.Vector3(0, 0.1, -1) },
      uSunPower: { value: 1 },
    },
    vertexShader: SKY_VERT,
    fragmentShader: ENV_SKY_FRAG,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 40, 20), envSkyMat);
  envScene.add(dome);

  envGroundMesh = new THREE.Mesh(new THREE.CircleGeometry(39, 48), new THREE.MeshBasicMaterial({ color: 0x555555 }));
  envGroundMesh.rotation.x = -Math.PI / 2;
  envGroundMesh.position.y = -1.4;
  envScene.add(envGroundMesh);

  envCardMesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  envCardMesh.position.set(9, 7, 20);
  envCardMesh.lookAt(0, 2, 0);
  envScene.add(envCardMesh);

  pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileCubemapShader();
}

function updateEnvironmentMap(state) {
  const u = envSkyMat.uniforms;
  u.uTop.value.copy(state.colors.top);
  u.uMid.value.copy(state.colors.mid);
  u.uHorizon.value.copy(state.colors.horizon);
  u.uLower.value.copy(state.colors.lower);
  u.uSunColor.value.copy(state.colors.sunColor);
  u.uSunDir.value.copy(state.vecs.sunDir);
  u.uSunPower.value = state.nums.sunPower;
  envGroundMesh.material.color.copy(state.colors.envGround).multiplyScalar(0.72);
  envCardMesh.material.color.copy(state.colors.envCard).multiplyScalar(state.nums.envCardIntensity * 1.45);
  const rt = pmrem.fromScene(envScene, 0.035, 0.1, 100);
  scene.environment = rt.texture;
  scene.environmentIntensity = state.nums.envIntensity;
  if (envRT) envRT.dispose();
  envRT = rt;
}

/* ------------------------------- ocean ---------------------------------- */
function createOcean() {
  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 1 },
    uDeep: { value: new THREE.Color('#0a2a43') },
    uShallow: { value: new THREE.Color('#1a6574') },
    uHorizon: { value: new THREE.Color('#ff9a63') },
    uSkyMid: { value: new THREE.Color('#d97880') },
    uSkyTop: { value: new THREE.Color('#1c3160') },
    uSunColor: { value: new THREE.Color('#ffd08a') },
    uSunDir: { value: new THREE.Vector3(0, 0.1, -1) },
    uFogColor: { value: new THREE.Color('#e59a77') },
    uFogDensity: { value: 0.0085 },
    uShoreZ: { value: -2.58 },
    uSunPower: { value: 1 },
  };

  const vertexShader = /* glsl */ `
    uniform float uTime;
    uniform float uAmp;
    varying vec3 vWorld;
    float waveH(vec2 p, float t) {
      return 0.046 * sin(p.x * 0.52 + p.y * 0.36 + t * 1.05)
           + 0.03 * sin(p.x * 0.95 - p.y * 0.62 - t * 0.82)
           + 0.018 * sin(p.x * 1.75 + p.y * 1.15 + t * 1.6);
    }
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      float shoreFactor = 1.0 - smoothstep(-10.0, -2.6, wp.z);
      float att = mix(0.28, 1.0, shoreFactor);
      wp.y += waveH(wp.xz, uTime) * att * uAmp;
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `;

  const fragmentShader = /* glsl */ `
    uniform float uTime;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uHorizon;
    uniform vec3 uSkyMid;
    uniform vec3 uSkyTop;
    uniform vec3 uSunColor;
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;
    uniform float uFogDensity;
    uniform float uShoreZ;
    uniform float uSunPower;
    varying vec3 vWorld;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 345.45));
      p += dot(p, p + 34.345);
      return fract(p.x * p.y);
    }
    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
                 mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
    }
    float fbm2(vec2 p) {
      float v = 0.0;
      float a = 0.55;
      for (int i = 0; i < 3; i++) {
        v += a * vnoise(p);
        p = p * 2.06 + vec2(9.2, 3.7);
        a *= 0.5;
      }
      return v;
    }
    float waveH(vec2 p, float t) {
      return 0.046 * sin(p.x * 0.52 + p.y * 0.36 + t * 1.05)
           + 0.03 * sin(p.x * 0.95 - p.y * 0.62 - t * 0.82)
           + 0.018 * sin(p.x * 1.75 + p.y * 1.15 + t * 1.6);
    }
    vec3 waveNormal(vec2 p, float t) {
      float e = 0.16;
      float hL = waveH(p - vec2(e, 0.0), t);
      float hR = waveH(p + vec2(e, 0.0), t);
      float hD = waveH(p - vec2(0.0, e), t);
      float hU = waveH(p + vec2(0.0, e), t);
      return normalize(vec3(hL - hR, 2.0 * e, hD - hU));
    }

    void main() {
      float dist = length(cameraPosition - vWorld);
      vec3 V = (cameraPosition - vWorld) / dist;
      float t = uTime;

      float shoreFactor = 1.0 - smoothstep(-10.0, -2.6, vWorld.z);
      float att = mix(0.28, 1.0, shoreFactor);
      vec3 N = waveNormal(vWorld.xz, t);
      N = normalize(vec3(N.x * att, 1.0, N.z * att));
      N.x += (sin(vWorld.x * 3.4 + vWorld.z * 2.8 + t * 2.0) + sin(vWorld.x * 5.3 - vWorld.z * 4.1 - t * 1.5)) * 0.012 * att;
      N.z += (cos(vWorld.x * 2.7 - vWorld.z * 3.9 + t * 1.7) + cos(vWorld.x * 4.9 + vWorld.z * 5.2 + t * 1.25)) * 0.012 * att;
      N = normalize(N);

      float farBlend = smoothstep(18.0, 80.0, dist);
      N = normalize(mix(N, vec3(0.0, 1.0, 0.0), farBlend * 0.78));

      float ndv = max(dot(N, V), 0.0);
      float fres = (0.025 + 0.975 * pow(1.0 - ndv, 6.2)) * 0.78;

      float shore = 1.0 - smoothstep(-8.0, uShoreZ, vWorld.z);
      vec3 base = mix(uDeep, uShallow, clamp(shore * 0.7 + 0.08, 0.0, 1.0));
      vec3 R = reflect(-V, N);
      float ry = clamp(R.y, 0.0, 1.0);
      vec3 skyRef = mix(uHorizon * 0.74, uSkyMid, smoothstep(0.0, 0.24, ry));
      skyRef = mix(skyRef, uSkyTop, smoothstep(0.08, 0.7, ry));
      skyRef *= 0.84;

      vec3 L = normalize(uSunDir);
      float rl = max(dot(R, L), 0.0);
      float spec = pow(rl, 280.0) * 3.2 + pow(rl, 40.0) * 0.16;
      float sparkleNoise = vnoise(vWorld.xz * vec2(7.0, 4.5) + vec2(t * 0.7, -t * 0.4));
      float sparkle = pow(rl, 24.0) * smoothstep(0.55, 0.9, sparkleNoise) * 0.42;

      vec3 col = mix(base, skyRef, fres);
      col += uSunColor * (spec + sparkle) * uSunPower;

      // shoreline foam
      float edgeWave = 0.16 * sin(vWorld.x * 0.85 + vWorld.z * 2.0 + t * 1.5) + 0.08 * sin(vWorld.x * 2.1 - t * 1.1);
      float foamBand = smoothstep(uShoreZ - 0.78, uShoreZ + 0.05, vWorld.z + edgeWave);
      float fn = fbm2(vWorld.xz * vec2(2.2, 3.4) + vec2(t * 0.28, -t * 0.16));
      float fn2 = vnoise(vWorld.xz * 7.0 + vec2(-t * 0.55, t * 0.3));
      float foam = foamBand * smoothstep(0.32, 0.75, fn * 0.75 + fn2 * 0.42);
      float lace = (1.0 - smoothstep(uShoreZ - 2.4, uShoreZ - 0.25, vWorld.z)) * smoothstep(0.72, 0.93, fn * 0.65 + fn2 * 0.55) * 0.22;
      foam = clamp(foam + lace * shore, 0.0, 0.9);
      col = mix(col, vec3(0.94, 0.9, 0.84), foam);

      float fogF = 1.0 - exp(-pow(dist * uFogDensity, 2.15));
      col = mix(col, uFogColor, clamp(fogF, 0.0, 1.0));

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;

  oceanMat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
  });
  const geo = new THREE.PlaneGeometry(460, 300, 150, 88);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, oceanMat);
  mesh.position.set(0, -0.25, -152.3);
  mesh.frustumCulled = false;
  mesh.renderOrder = -5;
  scene.add(mesh);
}

function applyEnvironment(state) {
  const { colors, vecs, nums } = state;

  const su = skyMat.uniforms;
  su.uTop.value.copy(colors.top);
  su.uMid.value.copy(colors.mid);
  su.uHorizon.value.copy(colors.horizon);
  su.uLower.value.copy(colors.lower);
  su.uSunColor.value.copy(colors.sunColor);
  su.uCloudColor.value.copy(colors.cloudColor);
  su.uCloudShade.value.copy(colors.cloudShade);
  su.uCloudCover.value = nums.cloudCover;
  su.uSunDisc.value = nums.sunDisc;
  su.uSunPower.value = nums.sunPower;
  su.uStars.value = nums.stars;
  su.uSunDir.value.copy(vecs.sunDir);

  const ou = oceanMat.uniforms;
  ou.uDeep.value.copy(colors.oceanDeep);
  ou.uShallow.value.copy(colors.oceanShallow);
  ou.uHorizon.value.copy(colors.horizon);
  ou.uSkyMid.value.copy(colors.mid);
  ou.uSkyTop.value.copy(colors.top);
  ou.uSunColor.value.copy(colors.sunColor);
  ou.uSunDir.value.copy(vecs.sunDir);
  ou.uFogColor.value.copy(colors.fog);
  ou.uFogDensity.value = nums.fogDensity;
  ou.uSunPower.value = nums.sunPower;

  scene.fog.color.copy(colors.fog);
  scene.fog.density = nums.fogDensity;

  hemiLight.color.copy(colors.skyLight);
  hemiLight.groundColor.copy(colors.groundLight);
  hemiLight.intensity = nums.hemiIntensity;

  keyLight.color.copy(colors.keyColor);
  keyLight.intensity = nums.keyIntensity;
  keyLight.position.copy(vecs.keyPos).multiplyScalar(12).add(keyLight.target.position);

  rimLight.color.copy(colors.rimColor);
  rimLight.intensity = nums.rimIntensity;
  rimLight.position.copy(vecs.rimPos).multiplyScalar(12).add(rimLight.target.position);

  fillLight.color.copy(colors.fillColor);
  fillLight.intensity = nums.fillIntensity;
  fillLight.position.copy(vecs.fillPos).multiplyScalar(10).add(fillLight.target.position);

  renderer.toneMappingExposure = nums.exposure;
  bloomPass.strength = nums.bloom;
  scene.environmentIntensity = nums.envIntensity;

  if (lanternGlassMat) lanternGlassMat.emissiveIntensity = nums.lantern;
  if (islandBeaconMat) islandBeaconMat.emissiveIntensity = 0.25 + nums.lantern * 1.15;
  if (rig.lampLensMat) rig.lampLensMat.emissiveIntensity = 0.2 + nums.lantern * 0.85;
}

function setTheme(name) {
  if (!THEMES[name] || (name === currentTheme && !envTween)) return;
  const state = makeEnvState(THEMES[name]);
  envTween = { from: cloneEnvState(envNow), to: state, elapsed: 0, duration: 1.9 };
  envMapStep = 0;
  currentTheme = name;
  document.documentElement.dataset.theme = name;
  refreshThemeUI(name);
}

function updateEnvironment(dt) {
  if (!envTween) return;
  envTween.elapsed += dt;
  const k = clamp(envTween.elapsed / envTween.duration, 0, 1);
  const e = easeInOutCubic(k);
  lerpEnvState(envTween.from, envTween.to, e, envNow);
  applyEnvironment(envNow);

  if (envMapStep === 0 && k > 0.34) {
    updateEnvironmentMap(envNow);
    envMapStep = 1;
  } else if (envMapStep === 1 && k > 0.68) {
    updateEnvironmentMap(envNow);
    envMapStep = 2;
  } else if (envMapStep === 2 && k >= 1) {
    updateEnvironmentMap(envNow);
    envMapStep = 3;
  }
  if (k >= 1) envTween = null;
}
/* -------------------------------------------------------------------------
   Materials, reusable geometry helpers
   ------------------------------------------------------------------------- */
const M = {};
const G = {};

function makeMaterials() {
  M.teal = new THREE.MeshPhysicalMaterial({ color: '#1d8387', roughness: 0.3, metalness: 0.32, clearcoat: 1, clearcoatRoughness: 0.16, envMapIntensity: 0.9 });
  M.tealDark = new THREE.MeshPhysicalMaterial({ color: '#126064', roughness: 0.36, metalness: 0.3, clearcoat: 0.8, clearcoatRoughness: 0.22, envMapIntensity: 0.85 });
  M.fender = new THREE.MeshPhysicalMaterial({ color: '#eee2cc', roughness: 0.28, metalness: 0.12, clearcoat: 0.85, clearcoatRoughness: 0.2, envMapIntensity: 0.8 });
  M.chrome = new THREE.MeshStandardMaterial({ color: '#d8dde4', roughness: 0.16, metalness: 1, envMapIntensity: 1.15 });
  M.chromeDim = new THREE.MeshStandardMaterial({ color: '#aab1ba', roughness: 0.3, metalness: 0.95, envMapIntensity: 0.95 });
  M.brass = new THREE.MeshStandardMaterial({ color: '#c99c52', roughness: 0.24, metalness: 1, envMapIntensity: 1.05 });
  M.iron = new THREE.MeshStandardMaterial({ color: '#28343a', roughness: 0.46, metalness: 0.62, envMapIntensity: 0.7 });
  M.ironDark = new THREE.MeshStandardMaterial({ color: '#33343b', roughness: 0.38, metalness: 0.85, envMapIntensity: 0.8 });
  M.rubber = new THREE.MeshStandardMaterial({ color: '#292524', roughness: 0.9, metalness: 0.0, envMapIntensity: 0.25 });
  M.tireWall = new THREE.MeshStandardMaterial({ color: '#e9dcc5', roughness: 0.83, metalness: 0.0, envMapIntensity: 0.25 });
  M.leather = new THREE.MeshStandardMaterial({ color: '#7c4a2d', roughness: 0.58, metalness: 0.02, envMapIntensity: 0.45 });
  M.leatherDark = new THREE.MeshStandardMaterial({ color: '#5c3622', roughness: 0.64, metalness: 0.02, envMapIntensity: 0.4 });
  M.reflector = new THREE.MeshStandardMaterial({ color: '#ff9f45', emissive: '#ff7e32', emissiveIntensity: 0.25, roughness: 0.3, metalness: 0.1 });

  M.featherWhite = new THREE.MeshPhysicalMaterial({ color: '#f7f1e5', roughness: 0.82, metalness: 0, sheen: 0.55, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffdcc0'), clearcoat: 0.04, envMapIntensity: 0.32 });
  M.featherCream = new THREE.MeshPhysicalMaterial({ color: '#ece1cd', roughness: 0.85, metalness: 0, sheen: 0.45, sheenRoughness: 0.75, sheenColor: new THREE.Color('#ffd7b5'), envMapIntensity: 0.3 });
  M.featherWarm = new THREE.MeshPhysicalMaterial({ color: '#f1ddb2', roughness: 0.82, metalness: 0, sheen: 0.4, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffe1ad'), envMapIntensity: 0.3 });
  M.featherDark = new THREE.MeshPhysicalMaterial({ color: '#383a47', roughness: 0.76, metalness: 0, sheen: 0.32, sheenRoughness: 0.7, sheenColor: new THREE.Color('#66708f'), envMapIntensity: 0.55 });
  M.featherGrey = new THREE.MeshPhysicalMaterial({ color: '#b9b2a7', roughness: 0.84, metalness: 0, sheen: 0.35, sheenRoughness: 0.75, sheenColor: new THREE.Color('#ffe0c2'), envMapIntensity: 0.3 });
  M.brow = new THREE.MeshStandardMaterial({ color: '#8b6a48', roughness: 0.8 });

  M.beak = new THREE.MeshPhysicalMaterial({ color: '#f5b157', roughness: 0.36, metalness: 0.02, clearcoat: 0.4, clearcoatRoughness: 0.28, sheen: 0.25, sheenColor: new THREE.Color('#ffdba9'), envMapIntensity: 0.5 });
  M.beakTip = new THREE.MeshPhysicalMaterial({ color: '#dd6438', roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.25, envMapIntensity: 0.5 });
  M.beakRidge = new THREE.MeshStandardMaterial({ color: '#ffdc9b', roughness: 0.4 });
  M.beakLine = new THREE.MeshStandardMaterial({ color: '#b4612c', roughness: 0.55 });
  M.pouch = new THREE.MeshPhysicalMaterial({ color: '#f6a65c', roughness: 0.48, metalness: 0, sheen: 0.55, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffd4a0'), clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.45 });
  M.pouchCrease = new THREE.MeshStandardMaterial({ color: '#d98643', roughness: 0.6 });

  M.leg = new THREE.MeshStandardMaterial({ color: '#ec8b38', roughness: 0.58, metalness: 0, envMapIntensity: 0.35 });
  M.foot = new THREE.MeshStandardMaterial({ color: '#f09a44', roughness: 0.56, metalness: 0, envMapIntensity: 0.35 });
  M.eyeSclera = new THREE.MeshPhysicalMaterial({ color: '#f3dc9b', roughness: 0.18, clearcoat: 0.8, clearcoatRoughness: 0.1 });
  M.pupil = new THREE.MeshPhysicalMaterial({ color: '#0b0c10', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.6 });
  M.glint = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });

  M.scarf = new THREE.MeshStandardMaterial({ color: '#d65a42', roughness: 0.82, metalness: 0.0, envMapIntensity: 0.3 });
  M.scarfDark = new THREE.MeshStandardMaterial({ color: '#b34432', roughness: 0.85, metalness: 0.0, envMapIntensity: 0.3 });
  M.scarfRibbon = new THREE.MeshStandardMaterial({ color: '#d65a42', roughness: 0.84, metalness: 0.0, side: THREE.DoubleSide, envMapIntensity: 0.3 });

  M.woodPost = new THREE.MeshStandardMaterial({ color: '#5d4838', roughness: 0.92, envMapIntensity: 0.25 });
  M.rope = new THREE.MeshStandardMaterial({ color: '#b79a71', roughness: 0.95, envMapIntensity: 0.2 });
  M.wickerA = new THREE.MeshStandardMaterial({ color: '#b78650', roughness: 0.82, envMapIntensity: 0.3 });
  M.wickerB = new THREE.MeshStandardMaterial({ color: '#96683c', roughness: 0.86, envMapIntensity: 0.3 });
  M.wickerC = new THREE.MeshStandardMaterial({ color: '#d0a36c', roughness: 0.8, envMapIntensity: 0.3 });
  M.fishBody = new THREE.MeshPhysicalMaterial({ color: '#93b6c8', roughness: 0.28, metalness: 0.55, clearcoat: 0.55, clearcoatRoughness: 0.2, envMapIntensity: 0.9 });
  M.fishBelly = new THREE.MeshPhysicalMaterial({ color: '#dfe7e5', roughness: 0.35, metalness: 0.3, envMapIntensity: 0.7 });
  M.fishFin = new THREE.MeshStandardMaterial({ color: '#4d8a9d', roughness: 0.5, metalness: 0.2, side: THREE.DoubleSide });
  M.fishDark = new THREE.MeshStandardMaterial({ color: '#20313c', roughness: 0.5 });

  M.lampIron = new THREE.MeshStandardMaterial({ color: '#222d33', roughness: 0.52, metalness: 0.62, envMapIntensity: 0.65 });
  lanternGlassMat = new THREE.MeshStandardMaterial({ color: '#ffdfae', emissive: new THREE.Color('#ffb15c'), emissiveIntensity: 1, roughness: 0.25, metalness: 0.0 });
  M.hull = new THREE.MeshStandardMaterial({ color: '#223b58', roughness: 0.55, metalness: 0.05 });
  M.hullTrim = new THREE.MeshStandardMaterial({ color: '#e8d9c0', roughness: 0.65 });
  M.sail = new THREE.MeshStandardMaterial({ color: '#f4ead8', roughness: 0.86, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  M.sailShade = new THREE.MeshStandardMaterial({ color: '#e7d8bf', roughness: 0.88, side: THREE.DoubleSide, envMapIntensity: 0.3 });
  M.rockA = new THREE.MeshStandardMaterial({ color: '#7c746b', roughness: 0.95, flatShading: true });
  M.rockB = new THREE.MeshStandardMaterial({ color: '#8d8275', roughness: 0.95, flatShading: true });
  M.rockC = new THREE.MeshStandardMaterial({ color: '#67615d', roughness: 0.95, flatShading: true });
  M.grass = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25 });
  M.gull = new THREE.MeshStandardMaterial({ color: '#f6f3ed', roughness: 0.8, side: THREE.DoubleSide });
  M.gullDark = new THREE.MeshStandardMaterial({ color: '#555a63', roughness: 0.8, side: THREE.DoubleSide });
}

function createFeatherGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.0);
  shape.bezierCurveTo(-0.26, 0.05, -0.48, 0.38, -0.31, 0.78);
  shape.bezierCurveTo(-0.2, 0.94, -0.07, 1.0, 0, 1.025);
  shape.bezierCurveTo(0.17, 1.0, 0.43, 0.85, 0.38, 0.56);
  shape.bezierCurveTo(0.31, 0.3, 0.17, 0.07, 0, 0.0);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.04,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.021,
    bevelThickness: 0.017,
    curveSegments: 7,
    steps: 1,
  });
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const halfW = Math.max(-bb.min.x, bb.max.x);
  const h = bb.max.y - bb.min.y;
  const d = bb.max.z - bb.min.z;
  geo.translate(0, -bb.min.y, -(bb.min.z + bb.max.z) * 0.5);
  geo.scale(1 / halfW, 1 / h, 1 / d);
  geo.computeVertexNormals();
  return geo;
}

function makeSharedGeometry() {
  G.unitCyl = new THREE.CylinderGeometry(1, 1, 1, 14, 1, false);
  G.sphereHi = new THREE.SphereGeometry(1, 44, 30);
  G.sphere = new THREE.SphereGeometry(1, 26, 18);
  G.sphereLo = new THREE.SphereGeometry(1, 14, 10);
  G.feather = createFeatherGeometry();
}

function setShadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function rodMesh(a, b, r, material, cast = true, receive = true) {
  const dir = tmp.v1.subVectors(b, a);
  const len = dir.length();
  const mesh = new THREE.Mesh(G.unitCyl, material);
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
  mesh.scale.set(r, len, r);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function addRod(parent, a, b, r, material, cast = true, receive = true) {
  const mesh = rodMesh(a, b, r, material, cast, receive);
  parent.add(mesh);
  return mesh;
}

function blob(parent, material, pos, scale, geo = G.sphere, cast = true, receive = true) {
  const mesh = new THREE.Mesh(geo, material);
  if (Array.isArray(pos)) mesh.position.fromArray(pos);
  else mesh.position.copy(pos);
  if (typeof scale === 'number') mesh.scale.setScalar(scale);
  else if (Array.isArray(scale)) mesh.scale.fromArray(scale);
  else mesh.scale.copy(scale);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}

function tubeMesh(points, radius, material, tubular = 24, radial = 8, closed = false) {
  const curve = points.isCurve ? points : new THREE.CatmullRomCurve3(points, closed, 'centripetal');
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, tubular, radius, radial, closed), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function addTube(parent, points, radius, material, tubular = 24, radial = 8, closed = false) {
  const mesh = tubeMesh(points, radius, material, tubular, radial, closed);
  parent.add(mesh);
  return mesh;
}

/** A tapered tube built along a Catmull-Rom curve. radiusFn(t) -> radius. */
function taperedTubeGeometry(points, radiusFn, segments = 36, radial = 16) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const frames = curve.computeFrenetFrames(segments, false);
  const positions = new Float32Array((segments + 1) * radial * 3);
  const normals = new Float32Array((segments + 1) * radial * 3);
  const uvs = new Float32Array((segments + 1) * radial * 2);
  const indices = [];
  const p = new THREE.Vector3();
  const n = new THREE.Vector3();
  let ptr = 0;
  let uvPtr = 0;
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    curve.getPointAt(t, p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    const radius = typeof radiusFn === 'function' ? radiusFn(t) : lerp(radiusFn[0], radiusFn[1], t);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * TAU;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      n.set(N.x * cs + B.x * sn, N.y * cs + B.y * sn, N.z * cs + B.z * sn).normalize();
      const idx = (i * radial + j) * 3;
      positions[idx] = p.x + n.x * radius;
      positions[idx + 1] = p.y + n.y * radius;
      positions[idx + 2] = p.z + n.z * radius;
      normals[idx] = n.x;
      normals[idx + 1] = n.y;
      normals[idx + 2] = n.z;
      uvs[uvPtr++] = t;
      uvs[uvPtr++] = j / radial;
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const j1 = (j + 1) % radial;
      const a = i * radial + j;
      const b = i * radial + j1;
      const c = (i + 1) * radial + j1;
      const d = (i + 1) * radial + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

function taperedTubeMesh(points, radiusFn, material, segments = 36, radial = 16) {
  const mesh = new THREE.Mesh(taperedTubeGeometry(points, radiusFn, segments, radial), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Swept elliptical tube for a curve lying in the XY plane (beak, mandibles). */
function sweepXYGeometry(points, widthFn, heightFn, segments = 34, radial = 14) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const positions = [];
  const uvs = [];
  const indices = [];
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const side = V3(0, 0, 1);
  const up = new THREE.Vector3();
  for (let i = 0; i <= segments; i++) {
    const k = i / segments;
    curve.getPointAt(k, p);
    curve.getTangentAt(k, t).normalize();
    up.crossVectors(side, t).normalize();
    const w = widthFn(k);
    const h = heightFn(k);
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * TAU;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      positions.push(p.x + up.x * cs * h + side.x * sn * w, p.y + up.y * cs * h + side.y * sn * w, p.z + up.z * cs * h + side.z * sn * w);
      uvs.push(k, j / radial);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let j = 0; j < radial; j++) {
      const j1 = (j + 1) % radial;
      const a = i * radial + j;
      const b = i * radial + j1;
      const c = (i + 1) * radial + j1;
      const d = (i + 1) * radial + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function addFeather(parent, root, dir, normal, halfWidth, length, material, opts = {}) {
  const y = tmp.v1.copy(dir).normalize();
  const z = tmp.v2.copy(normal);
  z.addScaledVector(y, -z.dot(y));
  if (z.lengthSq() < 1e-5) {
    z.set(0, 0, 1).addScaledVector(y, -y.z);
    if (z.lengthSq() < 1e-5) z.set(1, 0, 0);
  }
  z.normalize();
  const x = tmp.v3.crossVectors(y, z).normalize();
  const mesh = new THREE.Mesh(G.feather, material);
  mesh.matrixAutoUpdate = false;
  const thickness = opts.thickness ?? 0.03;
  mesh.matrix.makeBasis(x.multiplyScalar(halfWidth), y.multiplyScalar(length), z.multiplyScalar(thickness));
  if (Array.isArray(root)) mesh.matrix.setPosition(root[0], root[1], root[2]);
  else mesh.matrix.setPosition(root.x, root.y, root.z);
  mesh.castShadow = opts.cast ?? true;
  mesh.receiveShadow = opts.receive ?? true;
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

/* -------------------------------------------------------------------------
   Terrain shape helpers
   ------------------------------------------------------------------------- */
const C_SAND_DRY = new THREE.Color('#cfa97a');
const C_SAND_DARK = new THREE.Color('#b69063');
const C_SAND_WET = new THREE.Color('#846850');
const C_SAND_DUNE = new THREE.Color('#d9b786');

function terrainHeight(x, z) {
  if (z < -1.65) {
    const t = smoothstep(-1.65, -2.95, z);
    return -0.055 - 0.26 * t - 0.11 * smoothstep(-2.9, -4.4, z);
  }
  if (z < 1.72) return -0.085;
  const start = smoothstep(1.7, 2.4, z);
  const d = smoothstep(8, 30, z);
  const rough = 0.05 * Math.sin(x * 0.85 + z * 0.6) * smoothstep(2.4, 6.0, z);
  const duneField = 0.55 * Math.sin(x * 0.085 + 1.2) + 0.3 * Math.sin(x * 0.041 - z * 0.06 + 0.4) + 0.15 * Math.sin(z * 0.21 + 2.2);
  return -0.085 + 0.03 * start + rough + (0.55 + duneField) * d;
}

function terrainColor(x, z, out) {
  const n = 0.5 + 0.5 * Math.sin(x * 0.31 + z * 0.47) * Math.sin(x * 0.13 - z * 0.21 + 1.3);
  out.copy(C_SAND_DRY).lerp(C_SAND_DARK, n * 0.42);
  if (z < 1.72) {
    out.copy(C_SAND_WET).lerp(C_SAND_DRY, 0.12 + 0.6 * smoothstep(-2.8, -1.78, z));
  } else {
    const d = smoothstep(6, 24, z);
    out.lerp(C_SAND_DUNE, d * (0.38 + 0.3 * n));
  }
  return out;
}

function buildTerrain() {
  const width = 184;
  const depth = 54;
  const geo = new THREE.PlaneGeometry(width, depth, 116, 56);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, 22);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, terrainHeight(x, z));
    terrainColor(x, z, c);
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96, metalness: 0, envMapIntensity: 0.3 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);

  // A broad, quiet sand sheet beyond the detailed terrain hides the world's edge.
  const far = new THREE.Mesh(
    new THREE.PlaneGeometry(1400, 460),
    new THREE.MeshStandardMaterial({ color: '#cba878', roughness: 1, metalness: 0, envMapIntensity: 0.25 })
  );
  far.rotation.x = -Math.PI / 2;
  far.position.set(0, -0.105, 230);
  scene.add(far);
}

const WRAP_SPAN = 70;
const spreadX = (i, count, span = WRAP_SPAN, jitter = 0.55) => -span / 2 + ((i + 0.5 + (rand() - 0.5) * jitter) / count) * span;

/* ------------------------------ boardwalk -------------------------------- */
function buildBoardwalk() {
  const bw = {
    rows: 200,
    spacing: 0.68,
    span: 136,
    length: 0.645,
    cols: [-1.13, 0, 1.13],
  };
  const plankGeo = new THREE.BoxGeometry(bw.length, 0.06, 1.1);
  const plankMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0.02, envMapIntensity: 0.28 });
  const inst = new THREE.InstancedMesh(plankGeo, plankMat, bw.rows * 3);
  inst.frustumCulled = false;
  inst.receiveShadow = true;
  inst.castShadow = false;
  const palette = ['#8f7359', '#997c60', '#836952', '#9f8265', '#8a6e55', '#94785d'].map((c) => new THREE.Color(c));
  const c = new THREE.Color();
  for (let r = 0; r < bw.rows; r++) {
    for (let k = 0; k < 3; k++) {
      const idx = r * 3 + k;
      c.copy(palette[(r * 3 + k * 5 + ((r * r) % 4)) % palette.length]).multiplyScalar(rr(0.84, 1.08));
      inst.setColorAt(idx, c);
    }
  }
  inst.instanceColor.needsUpdate = true;
  scene.add(inst);
  bw.inst = inst;
  scrollProps.boardwalk = bw;

  const length = bw.span + 30;
  const under = new THREE.Mesh(
    new THREE.BoxGeometry(length, 0.09, 3.36),
    new THREE.MeshStandardMaterial({ color: '#2e2119', roughness: 0.96, envMapIntensity: 0.15 })
  );
  under.position.set(0, -0.108, 0);
  under.receiveShadow = true;
  scene.add(under);

  const beamMat = new THREE.MeshStandardMaterial({ color: '#5c402c', roughness: 0.86, envMapIntensity: 0.2 });
  for (const s of [-1, 1]) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(length, 0.14, 0.075), beamMat);
    beam.position.set(0, -0.058, s * 1.722);
    beam.receiveShadow = true;
    scene.add(beam);
  }
  const trimMat = new THREE.MeshStandardMaterial({ color: '#e5d4b6', roughness: 0.7, envMapIntensity: 0.25 });
  for (const s of [-1, 1]) {
    const trim = new THREE.Mesh(new THREE.BoxGeometry(length, 0.008, 0.028), trimMat);
    trim.position.set(0, 0.004, s * 1.585);
    trim.receiveShadow = true;
    scene.add(trim);
  }

  updateBoardwalk(0);
}

function updateBoardwalk(scrollVal) {
  const bw = scrollProps.boardwalk;
  const inst = bw.inst;
  for (let r = 0; r < bw.rows; r++) {
    const x = mod(r * bw.spacing - scrollVal, bw.span) - bw.span / 2;
    for (let k = 0; k < 3; k++) {
      tmp.m.makeTranslation(x, -0.03, bw.cols[k]);
      inst.setMatrixAt(r * 3 + k, tmp.m);
    }
  }
  inst.instanceMatrix.needsUpdate = true;
}

/* --------------------------- sea-side rope rail ------------------------- */
function buildSeaRailing() {
  const span = 48;
  const spacing = 2.4;
  const count = 20;
  const copies = 5;
  const z = -2.03;
  const baseY = terrainHeight(0, z) - 0.035;

  const postCyl = new THREE.CylinderGeometry(0.037, 0.05, 0.5, 9, 1);
  postCyl.translate(0, 0.25, 0);
  const postCap = new THREE.SphereGeometry(0.053, 10, 7);
  postCap.translate(0, 0.5, 0);
  const postGeo = mergeGeometries([postCyl, postCap], false);
  const inst = new THREE.InstancedMesh(postGeo, M.woodPost, count * copies);
  inst.frustumCulled = false;
  inst.castShadow = false;
  inst.receiveShadow = true;
  scene.add(inst);

  const ropeTop = baseY + 0.43;
  const sag = 0.095;
  const pts = [];
  for (let i = 0; i < count; i++) {
    for (let j = 0; j < 8; j++) {
      const u = j / 8;
      pts.push(V3((i + u) * spacing, ropeTop - sag * Math.sin(Math.PI * u) ** 2, z));
    }
  }
  pts.push(V3(span, ropeTop, z));
  const curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
  const ropeGeo = new THREE.TubeGeometry(curve, 440, 0.016, 6, false);
  const ropes = [];
  for (let k = 0; k < copies; k++) {
    const rope = new THREE.Mesh(ropeGeo, M.rope);
    rope.frustumCulled = false;
    rope.castShadow = false;
    rope.receiveShadow = false;
    scene.add(rope);
    ropes.push(rope);
  }
  scrollProps.railing = { span, spacing, count, copies, z, baseY, inst, ropes };
  updateSeaRailing(0);
}

function updateSeaRailing(scrollVal) {
  const r = scrollProps.railing;
  const shift = mod(scrollVal, r.span);
  let idx = 0;
  for (let k = 0; k < r.copies; k++) {
    const copyX = (k - 2) * r.span - shift;
    r.ropes[k].position.x = copyX;
    for (let i = 0; i < r.count; i++) {
      tmp.m.makeTranslation(copyX + i * r.spacing, r.baseY, r.z);
      r.inst.setMatrixAt(idx++, tmp.m);
    }
  }
  r.inst.instanceMatrix.needsUpdate = true;
}

/* ----------------------------- harbor lamps ------------------------------ */
function buildLamps() {
  const span = 48;
  const spacing = 9.6;
  const count = 5;
  const copies = 5;
  const lampZ = -2.36;
  const armOff = 0.36;
  const baseY = terrainHeight(0, lampZ) - 0.035;

  const parts = [];
  let g = new THREE.CylinderGeometry(0.042, 0.062, 3.0, 10, 1);
  g.translate(0, 1.5, 0);
  parts.push(g);
  g = new THREE.CylinderGeometry(0.1, 0.15, 0.2, 12, 1);
  g.translate(0, 0.08, 0);
  parts.push(g);
  g = new THREE.CylinderGeometry(0.07, 0.07, 0.05, 12, 1);
  g.translate(0, 0.34, 0);
  parts.push(g);
  g = new THREE.CylinderGeometry(0.062, 0.062, 0.04, 12, 1);
  g.translate(0, 2.76, 0);
  parts.push(g);
  const armCurve = new THREE.CatmullRomCurve3([V3(0, 2.84, 0), V3(0, 2.965, 0.07), V3(0, 2.99, 0.2), V3(0, 2.93, armOff)]);
  parts.push(new THREE.TubeGeometry(armCurve, 18, 0.023, 7, false));
  g = new THREE.CylinderGeometry(0.011, 0.011, 0.12, 6, 1);
  g.translate(0, 2.89, armOff);
  parts.push(g);
  g = new THREE.ConeGeometry(0.17, 0.13, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, 2.89, armOff);
  parts.push(g);
  g = new THREE.SphereGeometry(0.028, 8, 6);
  g.translate(0, 2.962, armOff);
  parts.push(g);
  g = new THREE.BoxGeometry(0.21, 0.026, 0.21);
  g.translate(0, 2.6, armOff);
  parts.push(g);
  g = new THREE.CylinderGeometry(0.025, 0.06, 0.075, 4, 1);
  g.rotateY(Math.PI / 4);
  g.translate(0, 2.552, armOff);
  parts.push(g);
  const ironGeo = mergeGeometries(parts, false);

  const glassGeo = new THREE.CylinderGeometry(0.084, 0.118, 0.22, 4, 1);
  glassGeo.rotateY(Math.PI / 4);
  glassGeo.translate(0, 2.72, armOff);

  const ironInst = new THREE.InstancedMesh(ironGeo, M.lampIron, count * copies);
  ironInst.frustumCulled = false;
  ironInst.castShadow = false;
  ironInst.receiveShadow = false;
  scene.add(ironInst);

  const glassInst = new THREE.InstancedMesh(glassGeo, lanternGlassMat, count * copies);
  glassInst.frustumCulled = false;
  glassInst.castShadow = false;
  glassInst.receiveShadow = false;
  scene.add(glassInst);

  for (let i = 0; i < 3; i++) {
    const light = new THREE.PointLight(0xffb361, 0, 7.5, 2.0);
    scene.add(light);
    lampPool.push(light);
  }

  scrollProps.lamps = { span, spacing, count, copies, lampZ, armOff, baseY, lampX0: 1.4, glassY: baseY + 2.72, ironInst, glassInst, nearest: [] };
  updateLamps(0);
}

function updateLamps(scrollVal) {
  const L = scrollProps.lamps;
  const shift = mod(scrollVal, L.span);
  let idx = 0;
  const xs = L.nearest;
  xs.length = 0;
  for (let k = 0; k < L.copies; k++) {
    const copyX = (k - 2) * L.span - shift;
    for (let i = 0; i < L.count; i++) {
      const x = copyX + i * L.spacing + L.lampX0;
      tmp.m.makeTranslation(x, L.baseY, L.lampZ);
      L.ironInst.setMatrixAt(idx, tmp.m);
      L.glassInst.setMatrixAt(idx, tmp.m);
      xs.push(x);
      idx++;
    }
  }
  L.ironInst.instanceMatrix.needsUpdate = true;
  L.glassInst.instanceMatrix.needsUpdate = true;
  xs.sort((a, b) => Math.abs(a) - Math.abs(b));
}

function updateLampLights(time) {
  const L = scrollProps.lamps;
  const base = envNow ? envNow.nums.lanternLight : 0;
  for (let i = 0; i < lampPool.length; i++) {
    const light = lampPool[i];
    const x = L.nearest[i] ?? 0;
    light.position.set(x, L.glassY - 0.06, L.lampZ + L.armOff + 0.02);
    light.intensity = base * (0.92 + 0.08 * Math.sin(time * 4.1 + i * 2.3 + x * 0.6));
  }
}

/* ------------------------------- dune grass ------------------------------ */
const C_BLADE_BASE = new THREE.Color('#526034');
const BLADE_TIPS = ['#cdb96d', '#a3aa60', '#d8c27c', '#b7b06b'].map((c) => new THREE.Color(c));
const C_FLOWER_A = new THREE.Color('#ffe3a1');
const C_FLOWER_B = new THREE.Color('#fff3dd');

function buildGrassGeometry(bladeCount, flowerCount) {
  const parts = [];
  const base = C_BLADE_BASE;
  for (let b = 0; b < bladeCount; b++) {
    const h = rr(0.3, 0.72);
    const w = rr(0.028, 0.052);
    const bend = rr(0.1, 0.36);
    const rotY = rr(0, TAU);
    const tilt = rr(-0.24, 0.24);
    const ox = rr(-0.1, 0.1);
    const oz = rr(-0.1, 0.1);
    const tip = BLADE_TIPS[Math.floor(rand() * BLADE_TIPS.length)].clone().lerp(new THREE.Color('#e6d494'), rr(0, 0.28));
    const segs = 4;
    const pos = [];
    const col = [];
    const c = new THREE.Color();
    const row = [];
    for (let s = 0; s <= segs; s++) {
      const t = s / segs;
      const ww = w * Math.pow(1 - t, 0.85) * (0.88 + 0.12 * Math.sin(t * Math.PI));
      const y = h * (t - 0.1 * t * t);
      const x = bend * t * t;
      c.copy(base).lerp(tip, Math.pow(t, 1.35));
      row.push({
        l: [x, y, -ww * 0.5, c.r, c.g, c.b],
        r: [x, y, ww * 0.5, c.r, c.g, c.b],
      });
    }
    for (let s = 0; s < segs; s++) {
      const a = row[s];
      const d = row[s + 1];
      const quad = [a.l, d.l, a.r, a.r, d.l, d.r];
      for (const v of quad) {
        pos.push(v[0], v[1], v[2]);
        col.push(v[3], v[4], v[5]);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    geo.rotateZ(tilt);
    geo.rotateY(rotY);
    geo.translate(ox, 0, oz);
    parts.push(geo);
  }
  for (let f = 0; f < flowerCount; f++) {
    const geo = new THREE.OctahedronGeometry(rr(0.022, 0.034), 0);
    const c = rand() > 0.45 ? C_FLOWER_A : C_FLOWER_B;
    const count = geo.attributes.position.count;
    const cols = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      cols[i * 3] = c.r;
      cols[i * 3 + 1] = c.g;
      cols[i * 3 + 2] = c.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    if (geo.hasAttribute('uv')) geo.deleteAttribute('uv');
    const a = rr(0, TAU);
    const rad = rr(0.03, 0.11);
    geo.translate(Math.cos(a) * rad, rr(0.36, 0.62), Math.sin(a) * rad);
    parts.push(geo);
  }
  const merged = mergeGeometries(parts, false);
  merged.computeBoundingSphere();
  return merged;
}

/* ------------------------------- rocks etc. ------------------------------ */
function buildRockGeometry(seed) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + 0.2 * Math.sin(v.x * 3.13 + seed) + 0.14 * Math.sin(v.y * 5.1 + seed * 2.3) + 0.1 * Math.sin(v.z * 4.2 + seed * 0.7);
    v.multiplyScalar(k);
    v.y *= 0.82;
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

function buildGulls() {
  const wingPos = [
    0.12, 0.0, 0.03, 0.17, 0.0, 0.26, -0.03, 0.02, 0.62,
    0.12, 0.0, 0.03, -0.03, 0.02, 0.62, -0.17, 0.0, 0.3,
    0.12, 0.0, 0.03, -0.17, 0.0, 0.3, -0.12, 0.0, 0.05,
  ];
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute(wingPos, 3));
  wingGeo.computeVertexNormals();
  const wingTipGeo = new THREE.BufferGeometry();
  wingTipGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0.09, 0.005, 0.36, -0.03, 0.025, 0.65, -0.16, 0.0, 0.31,
  ], 3));
  wingTipGeo.computeVertexNormals();

  const defs = [
    { cx: 5, cz: -8, rx: 7, rz: 4.5, y: 6.3, speed: 0.24, phase: 0.3, scale: 1.0 },
    { cx: -4, cz: -12, rx: 9, rz: 6, y: 8.6, speed: -0.18, phase: 1.8, scale: 0.82 },
    { cx: 12.5, cz: -4, rx: 5, rz: 3.2, y: 5.1, speed: 0.3, phase: 4.2, scale: 0.68 },
    { cx: -11, cz: -6, rx: 6, rz: 5, y: 9.6, speed: 0.16, phase: 2.9, scale: 0.64 },
    { cx: 2, cz: -22, rx: 13, rz: 6, y: 11.2, speed: -0.12, phase: 5.2, scale: 0.8 },
  ];
  const gulls = [];
  for (const def of defs) {
    const bird = new THREE.Group();
    blob(bird, M.gull, [0, 0, 0], [0.16, 0.052, 0.052], G.sphereLo, false, false);
    blob(bird, M.gull, [0.15, 0.03, 0], [0.05, 0.046, 0.044], G.sphereLo, false, false);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.018, 0.075, 6), M.reflector);
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.225, 0.026, 0);
    bird.add(beak);
    const wings = {};
    for (const s of [-1, 1]) {
      const root = new THREE.Group();
      root.position.set(0, 0.02, s * 0.03);
      const wing = new THREE.Mesh(wingGeo, M.gull);
      wing.scale.z = s;
      root.add(wing);
      const tip = new THREE.Mesh(wingTipGeo, M.gullDark);
      tip.scale.z = s * 1.02;
      tip.position.z = s * 0.005;
      root.add(tip);
      bird.add(root);
      wings[s] = root;
    }
    bird.scale.setScalar(def.scale);
    scene.add(bird);
    gulls.push({ obj: bird, wingL: wings[-1], wingR: wings[1], def });
  }
  scrollProps.gulls = gulls;
}

function updateGulls(t) {
  for (const g of scrollProps.gulls) {
    const d = g.def;
    const a = t * d.speed + d.phase;
    const x = d.cx + Math.cos(a) * d.rx;
    const z = d.cz + Math.sin(a) * d.rz;
    const y = d.y + Math.sin(t * 0.55 + d.phase) * 0.55;
    const vx = -Math.sin(a) * d.rx * d.speed;
    const vz = Math.cos(a) * d.rz * d.speed;
    g.obj.position.set(x, y, z);
    g.obj.rotation.set(Math.sin(t * 0.6 + d.phase) * 0.08, Math.atan2(-vz, vx), 0.12 * Math.sin(t * 0.8 + d.phase));
    const flap = Math.sin(t * 4.4 + d.phase * 2.1) * 0.48 + 0.1;
    g.wingR.rotation.x = -flap;
    g.wingL.rotation.x = flap;
  }
}

/* --------------------------- distant landmarks --------------------------- */
function addHill(parent, x, y, z, sx, sy, sz, material) {
  const mesh = new THREE.Mesh(G.sphere, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  parent.add(mesh);
  return mesh;
}

function buildLighthouse(parent, x, y, z, scale) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  group.scale.setScalar(scale);
  parent.add(group);
  const white = new THREE.MeshStandardMaterial({ color: '#f1e6d4', roughness: 0.8, metalness: 0, envMapIntensity: 0.3 });
  const coral = new THREE.MeshStandardMaterial({ color: '#cd5d47', roughness: 0.8, metalness: 0, envMapIntensity: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: '#253842', roughness: 0.6, metalness: 0.25 });

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.8, 0.55, 14), dark);
  base.position.y = 0.275;
  group.add(base);
  const segs = [
    { h: 1.5, r0: 0.43, r1: 0.36, y: 1.25, mat: white },
    { h: 1.25, r0: 0.36, r1: 0.3, y: 2.625, mat: coral },
    { h: 1.5, r0: 0.3, r1: 0.24, y: 3.99, mat: white },
  ];
  for (const s of segs) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(s.r1, s.r0, s.h, 14), s.mat);
    m.position.y = s.y;
    group.add(m);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16), dark);
  gallery.position.y = 4.78;
  group.add(gallery);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.022, 6, 20), dark);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 5.03;
  group.add(rail);
  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.46, 12), islandBeaconMat);
  lantern.position.y = 5.07;
  group.add(lantern);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.52, 14), dark);
  roof.position.y = 5.56;
  group.add(roof);
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dark);
  finial.position.y = 5.86;
  group.add(finial);
  return group;
}

function buildIslands() {
  const mats = ['#4e5a79', '#586584', '#45506b', '#62708f'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0 }));
  islandBeaconMat = new THREE.MeshStandardMaterial({ color: '#fff1cf', emissive: new THREE.Color('#ffb45d'), emissiveIntensity: 1.2, roughness: 0.25, metalness: 0 });

  const a = new THREE.Group();
  a.position.set(-37, -0.25, -52);
  scene.add(a);
  addHill(a, 0, -0.65, 0, 12, 3.7, 8.5, mats[0]);
  addHill(a, 7.5, -0.4, 1.2, 8, 2.4, 6.2, mats[1]);
  addHill(a, -8.5, -0.5, 1.4, 7, 2.2, 6, mats[2]);
  addHill(a, -1.5, -0.6, 3.5, 5.5, 1.6, 4.5, mats[1]);
  buildLighthouse(a, -5.2, 2.28, 2.5, 0.86);

  const b = new THREE.Group();
  b.position.set(29, -0.25, -88);
  scene.add(b);
  addHill(b, 0, -0.6, 0, 14, 3.0, 8, mats[3]);
  addHill(b, 7, -0.3, 1, 6, 1.7, 5, mats[1]);
  addHill(b, -9, -0.5, 1, 8, 2.2, 6, mats[2]);

  const c = new THREE.Group();
  c.position.set(-74, -0.25, -108);
  scene.add(c);
  addHill(c, 0, -0.7, 0, 22, 4.2, 10, mats[3]);
  addHill(c, 15, -0.4, 2, 11, 2.6, 7, mats[0]);

  const d = new THREE.Group();
  d.position.set(64, -0.25, -136);
  scene.add(d);
  addHill(d, 0, -0.6, 0, 18, 3.4, 9, mats[0]);
  addHill(d, -13, -0.4, 1, 9, 2.2, 6, mats[2]);
}

function makeSailGeometry(points, bulgeZ) {
  const [A, B, C] = points;
  const mid = V3((A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3, bulgeZ);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    ...A, ...B, mid.x, mid.y, mid.z,
    ...B, ...C, mid.x, mid.y, mid.z,
    ...C, ...A, mid.x, mid.y, mid.z,
  ], 3));
  geo.computeVertexNormals();
  return geo;
}

function buildSailboat(x, z, scale, yaw, sailMat, jibMat) {
  const group = new THREE.Group();
  group.position.set(x, -0.22, z);
  group.rotation.y = yaw;
  group.scale.setScalar(scale);
  scene.add(group);
  const hull = new THREE.Mesh(G.sphere, M.hull);
  hull.scale.set(1.5, 0.32, 0.42);
  hull.position.y = 0.08;
  group.add(hull);
  const stripe = new THREE.Mesh(G.sphere, M.hullTrim);
  stripe.scale.set(1.515, 0.09, 0.432);
  stripe.position.y = 0.2;
  group.add(stripe);
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.5), new THREE.MeshStandardMaterial({ color: '#c9ad85', roughness: 0.8 }));
  deck.position.y = 0.3;
  group.add(deck);
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.24, 0.3), M.hullTrim);
  cabin.position.set(-0.35, 0.43, 0);
  group.add(cabin);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 3.1, 7), M.hullTrim);
  mast.position.set(0.12, 1.85, 0);
  group.add(mast);
  const boom = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.35, 6), M.hullTrim);
  boom.rotation.z = Math.PI / 2;
  boom.position.set(-0.55, 0.82, 0);
  group.add(boom);
  const main = new THREE.Mesh(makeSailGeometry([[0.1, 3.35, 0.02], [-1.3, 0.86, 0.02], [0.1, 0.86, 0.02]], 0.2), sailMat);
  group.add(main);
  const jib = new THREE.Mesh(makeSailGeometry([[0.1, 3.2, 0.04], [1.48, 0.42, 0.04], [0.34, 0.42, 0.04]], -0.16), jibMat);
  group.add(jib);
  return { obj: group, baseY: -0.22, phase: rr(0, TAU) };
}

function buildBoats() {
  scrollProps.boats = [
    buildSailboat(21, -24, 1.05, -0.35, M.sail, M.sailShade),
    buildSailboat(-23, -38, 0.8, 2.45, M.sailShade, M.sail),
    buildSailboat(42, -58, 1.25, 0.5, M.sail, M.sailShade),
  ];
}

/* ------------------------------ small props ------------------------------ */
function buildPropLayer() {
  const wrap = [];
  const add = (obj, baseX, y, z, span = WRAP_SPAN) => {
    obj.position.set(baseX, y, z);
    scene.add(obj);
    wrap.push({ obj, baseX, span });
    return obj;
  };

  // grass tuft variants
  const tuftGeos = [
    buildGrassGeometry(11, 0),
    buildGrassGeometry(14, 0),
    buildGrassGeometry(10, 3),
    buildGrassGeometry(13, 2),
  ];

  const landCount = 34;
  for (let i = 0; i < landCount; i++) {
    const x = spreadX(i, landCount);
    const z = rr(1.98, 8.8) ** 1.0;
    const geo = i % 4 === 2 || i % 7 === 3 ? tuftGeos[2 + (i % 2)] : tuftGeos[i % 2];
    const mesh = new THREE.Mesh(geo, M.grass);
    mesh.rotation.y = rr(0, TAU);
    mesh.scale.setScalar(rr(0.8, 1.55) * (z > 6 ? 1.15 : 1));
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    add(mesh, x, terrainHeight(x, z) - 0.02, z);
  }
  const seaCount = 7;
  for (let i = 0; i < seaCount; i++) {
    const x = spreadX(i, seaCount);
    const z = rr(-1.9, -2.22);
    const mesh = new THREE.Mesh(tuftGeos[i % 2], M.grass);
    mesh.rotation.y = rr(0, TAU);
    mesh.scale.setScalar(rr(0.42, 0.72));
    add(mesh, x, terrainHeight(x, z) - 0.015, z);
  }

  // rocks
  const rockGeos = [buildRockGeometry(1.3), buildRockGeometry(4.1), buildRockGeometry(8.7)];
  const rockMats = [M.rockA, M.rockB, M.rockC];
  const rockCount = 15;
  for (let i = 0; i < rockCount; i++) {
    const x = spreadX(i, rockCount);
    const sea = i < 6;
    const z = sea ? rr(-2.25, -4.15) : rr(2.15, 8.4);
    const s = sea ? rr(0.16, 0.44) : rr(0.13, 0.36);
    const mesh = new THREE.Mesh(rockGeos[i % 3], rockMats[i % 3]);
    mesh.scale.set(s * rr(0.85, 1.35), s * rr(0.7, 1.05), s * rr(0.85, 1.3));
    mesh.rotation.set(rr(-0.2, 0.2), rr(0, TAU), rr(-0.2, 0.2));
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    add(mesh, x, terrainHeight(x, z) + s * 0.28, z);
  }

  // wind-bent driftwood on the dunes
  const driftMat = new THREE.MeshStandardMaterial({ color: '#8f8172', roughness: 0.94, envMapIntensity: 0.25 });
  for (let i = 0; i < 2; i++) {
    const x = spreadX(i + 0.5, 2);
    const z = rr(2.8, 4.4);
    const g = new THREE.Group();
    addRod(g, V3(-0.62, 0.05, 0), V3(0.58, 0.13, 0.06), 0.055, driftMat, false, false);
    addRod(g, V3(0.15, 0.1, 0.02), V3(0.42, 0.32, 0.22), 0.025, driftMat, false, false);
    addRod(g, V3(-0.3, 0.08, 0.0), V3(-0.52, 0.24, -0.16), 0.021, driftMat, false, false);
    g.rotation.y = rr(0, TAU);
    g.rotation.z = rr(-0.05, 0.05);
    add(g, x, terrainHeight(x, z) + 0.04, z);
  }

  // soft dune mounds further back on the land side
  const duneMats = ['#c9a574', '#d1ae7d', '#be9968', '#d6b586'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 1, metalness: 0, envMapIntensity: 0.25 }));
  const duneCount = 8;
  for (let i = 0; i < duneCount; i++) {
    const x = spreadX(i, duneCount);
    const z = rr(12.5, 20);
    const mesh = new THREE.Mesh(G.sphere, duneMats[i % duneMats.length]);
    mesh.scale.set(rr(2.7, 4.4), rr(0.55, 1.0), rr(2.1, 3.1));
    mesh.rotation.y = rr(-0.4, 0.4);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    add(mesh, x, terrainHeight(x, z) - 0.12, z);
  }

  scrollProps.wrap = wrap;
}

function buildBuoys() {
  const defs = [{ z: -7.2, x: spreadX(0.2, 2), phase: 0.4 }, { z: -11.6, x: spreadX(1.2, 2), phase: 2.3 }];
  scrollProps.buoys = [];
  for (const d of defs) {
    const g = new THREE.Group();
    const red = new THREE.MeshStandardMaterial({ color: '#c74e3c', roughness: 0.5, metalness: 0.1, envMapIntensity: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: '#eee2cf', roughness: 0.55, envMapIntensity: 0.4 });
    blob(g, red, [0, 0.0, 0], [0.24, 0.36, 0.24], G.sphereLo, false, false);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.225, 0.16, 16), white);
    band.position.y = 0.06;
    g.add(band);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.022, 0.62, 6), M.iron);
    pole.position.y = 0.58;
    g.add(pole);
    blob(g, lanternGlassMat, [0, 0.92, 0], 0.075, G.sphereLo, false, false);
    addRod(g, V3(-0.02, 0.8, 0), V3(0.3, 0.7, 0.05), 0.012, M.iron, false, false);
    blob(g, red, [0.3, 0.675, 0.05], [0.09, 0.075, 0.018], G.sphereLo, false, false);
    g.position.set(d.x, -0.2, d.z);
    scene.add(g);
    scrollProps.buoys.push({ obj: g, baseX: d.x, z: d.z, phase: d.phase });
  }
}

function updateWorld(scrollVal, t) {
  updateBoardwalk(scrollVal);
  updateSeaRailing(scrollVal);
  updateLamps(scrollVal);
  updateLampLights(t);

  for (const item of scrollProps.wrap) {
    item.obj.position.x = mod(item.baseX - scrollVal + item.span / 2, item.span) - item.span / 2;
  }
  for (const b of scrollProps.buoys) {
    b.obj.position.x = mod(b.baseX - scrollVal + WRAP_SPAN / 2, WRAP_SPAN) - WRAP_SPAN / 2;
    b.obj.position.y = -0.22 + Math.sin(t * 1.35 + b.phase) * 0.055;
    b.obj.rotation.z = Math.sin(t * 1.1 + b.phase) * 0.08;
    b.obj.rotation.x = Math.cos(t * 0.9 + b.phase * 1.3) * 0.06;
    b.obj.rotation.y = t * 0.1 + b.phase;
  }
  for (const boat of scrollProps.boats) {
    boat.obj.position.y = boat.baseY + Math.sin(t * 0.85 + boat.phase) * 0.035;
    boat.obj.rotation.z = Math.sin(t * 0.75 + boat.phase) * 0.028;
    boat.obj.rotation.x = Math.sin(t * 0.62 + boat.phase * 1.4) * 0.022;
  }
  updateGulls(t);
}

function buildWorld() {
  scrollProps = { wrap: [], buoys: [], boats: [], gulls: [] };
  makeMaterials();
  makeSharedGeometry();
  buildTerrain();
  buildBoardwalk();
  buildSeaRailing();
  buildLamps();
  buildIslands();
  buildBoats();
  buildGulls();
  buildPropLayer();
  buildBuoys();
  updateWorld(0, 0);
}
/* -------------------------------------------------------------------------
   The bicycle
   ------------------------------------------------------------------------- */
const CHAIN_Z = 0.092;

function makeWheel(axle, isRear) {
  const wheel = new THREE.Group();
  wheel.position.copy(axle);
  rig.root.add(wheel);

  const tire = new THREE.Mesh(new THREE.TorusGeometry(0.385, 0.035, 16, 72), M.rubber);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);

  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.TorusGeometry(0.3835, 0.0075, 8, 72), M.tireWall);
    wall.position.z = s * 0.027;
    wheel.add(wall);
  }

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.332, 0.013, 10, 64), M.chrome);
  rim.castShadow = false;
  wheel.add(rim);

  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.125, 16), M.chrome);
  hub.rotation.x = Math.PI / 2;
  hub.castShadow = true;
  wheel.add(hub);

  for (const s of [-1, 1]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.008, 18), M.chrome);
    flange.rotation.x = Math.PI / 2;
    flange.position.z = s * 0.038;
    wheel.add(flange);
  }

  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * TAU + 0.17;
    const side = i % 2 === 0 ? 1 : -1;
    const aRim = a + side * 0.27;
    const p1 = V3(Math.cos(a) * 0.043, Math.sin(a) * 0.043, side * 0.034);
    const p2 = V3(Math.cos(aRim) * 0.318, Math.sin(aRim) * 0.318, side * 0.004);
    wheel.add(rodMesh(p1, p2, 0.0023, M.chromeDim, false, false));
  }

  // valve stem
  const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 6), M.ironDark);
  valve.position.set(Math.cos(0.6) * 0.335, Math.sin(0.6) * 0.335, 0.012);
  valve.rotation.z = 0.6;
  wheel.add(valve);

  // amber spoke reflector
  const refl = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.064, 0.012), M.reflector);
  refl.position.set(Math.cos(-1.05) * 0.205, Math.sin(-1.05) * 0.205, 0.035);
  refl.rotation.z = -1.05;
  wheel.add(refl);

  if (isRear) {
    const cog = new THREE.Mesh(new THREE.TorusGeometry(COG_R, 0.009, 8, 40), M.ironDark);
    cog.position.z = 0.084;
    wheel.add(cog);
    const cogCore = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.03, 12), M.ironDark);
    cogCore.rotation.x = Math.PI / 2;
    cogCore.position.z = 0.088;
    wheel.add(cogCore);
  }
  return wheel;
}

function addFender(axle, rotZ, arc, stayAngles) {
  const fender = new THREE.Mesh(new THREE.TorusGeometry(0.462, 0.024, 10, 52, arc), M.fender);
  fender.position.set(axle.x, axle.y, 0);
  fender.rotation.z = rotZ;
  fender.castShadow = true;
  fender.receiveShadow = true;
  rig.root.add(fender);
  addRod(rig.root, V3(axle.x, axle.y, -0.078), V3(axle.x, axle.y, 0.078), 0.0125, M.chrome, false, false);
  for (const s of [-1, 1]) {
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.014, 8), M.chromeDim);
    nut.rotation.x = Math.PI / 2;
    nut.position.set(axle.x, axle.y, s * 0.08);
    nut.castShadow = false;
    rig.root.add(nut);
    for (const a of stayAngles) {
      const pF = V3(axle.x + 0.462 * Math.cos(a), axle.y + 0.462 * Math.sin(a), s * 0.028);
      const pA = V3(axle.x, axle.y, s * 0.074);
      rig.root.add(rodMesh(pA, pF, 0.006, M.chrome, false, false));
    }
  }
}

function createSaddleGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(-0.13, 0.025);
  shape.bezierCurveTo(-0.155, 0.115, -0.04, 0.14, 0.035, 0.085);
  shape.bezierCurveTo(0.09, 0.065, 0.145, 0.04, 0.17, 0);
  shape.bezierCurveTo(0.145, -0.04, 0.09, -0.065, 0.035, -0.085);
  shape.bezierCurveTo(-0.04, -0.14, -0.155, -0.115, -0.13, -0.025);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelSegments: 3,
    bevelSize: 0.012,
    bevelThickness: 0.011,
    curveSegments: 8,
    steps: 1,
  });
  geo.translate(0, 0, -0.016);
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  geo.computeVertexNormals();
  return geo;
}

function helixPoints(cx, cz, y0, y1, radius, turns, segments) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const a = t * turns * TAU;
    pts.push(V3(cx + Math.cos(a) * radius, lerp(y0, y1, t), cz + Math.sin(a) * radius));
  }
  return pts;
}

function buildFrame() {
  const root = rig.root;
  const frame = new THREE.Group();
  root.add(frame);

  // main triangle
  addRod(frame, BB, SEAT_CLUSTER, 0.029, M.teal);
  addRod(frame, SEAT_CLUSTER, HEAD_TOP, 0.025, M.teal);
  addRod(frame, BB, HEAD_BOTTOM, 0.032, M.teal);
  addRod(frame, HEAD_BOTTOM, HEAD_TOP, 0.038, M.teal);

  // rear triangle
  for (const s of [-1, 1]) {
    addRod(frame, V3(BB.x, BB.y, s * 0.055), V3(REAR_AXLE.x, REAR_AXLE.y, s * 0.06), 0.015, M.teal);
    addRod(frame, V3(SEAT_CLUSTER.x, SEAT_CLUSTER.y, s * 0.028), V3(REAR_AXLE.x, REAR_AXLE.y, s * 0.06), 0.012, M.teal);
    addRod(frame, V3(REAR_AXLE.x, REAR_AXLE.y, s * 0.048), V3(REAR_AXLE.x, REAR_AXLE.y, s * 0.078), 0.024, M.chromeDim, false, false);
  }
  addRod(frame, V3(-0.36, 0.72, -0.058), V3(-0.36, 0.72, 0.058), 0.007, M.tealDark, false, false);
  addRod(frame, V3(-0.42, 0.777, -0.036), V3(-0.42, 0.777, 0.036), 0.007, M.tealDark, false, false);

  // brass head-tube bands & badge
  const hd = HEAD_TOP.clone().sub(HEAD_BOTTOM).normalize();
  addRod(frame, HEAD_TOP.clone().addScaledVector(hd, 0.038), HEAD_TOP.clone().addScaledVector(hd, -0.002), 0.041, M.brass);
  addRod(frame, HEAD_BOTTOM.clone().addScaledVector(hd, 0.03), HEAD_BOTTOM.clone().addScaledVector(hd, 0.002), 0.041, M.brass);
  const badge = blob(frame, M.brass, [0.414, 1.035, 0], [0.012, 0.034, 0.036], G.sphereLo, false, false);
  badge.rotation.z = -0.2;

  // fork crown and swept fork blades
  addRod(frame, V3(0.432, 0.86, -0.062), V3(0.432, 0.86, 0.062), 0.027, M.tealDark);
  for (const s of [-1, 1]) {
    const pts = [
      V3(0.402, 0.9, s * 0.05),
      V3(0.445, 0.815, s * 0.056),
      V3(0.52, 0.63, s * 0.06),
      V3(0.605, 0.49, s * 0.063),
      V3(FRONT_AXLE.x, FRONT_AXLE.y, s * 0.064),
    ];
    const blade = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 28, 0.0215, 10, false), M.teal);
    blade.castShadow = true;
    blade.receiveShadow = true;
    frame.add(blade);
    addRod(frame, V3(FRONT_AXLE.x, FRONT_AXLE.y, s * 0.046), V3(FRONT_AXLE.x, FRONT_AXLE.y, s * 0.076), 0.022, M.chromeDim, false, false);
  }

  // seatpost & headset
  addRod(frame, SEAT_CLUSTER, V3(-0.366, 1.045, 0), 0.019, M.chrome);
  addRod(frame, HEAD_TOP.clone().addScaledVector(hd, -0.008), HEAD_TOP.clone().addScaledVector(hd, 0.03), 0.033, M.chrome);
  addRod(frame, HEAD_TOP.clone().addScaledVector(hd, 0.02), V3(0.362, 1.185, 0), 0.021, M.chrome);
  addRod(frame, V3(0.362, 1.18, 0), V3(0.367, 1.27, 0), 0.02, M.chrome);

  // swept-back cruiser handlebar
  const barPts = [
    V3(0.235, 1.228, -0.302),
    V3(0.315, 1.246, -0.283),
    V3(0.367, 1.272, -0.22),
    V3(0.382, 1.286, -0.11),
    V3(0.368, 1.275, 0),
    V3(0.382, 1.286, 0.11),
    V3(0.367, 1.272, 0.22),
    V3(0.315, 1.246, 0.283),
    V3(0.235, 1.228, 0.302),
  ];
  addTube(frame, barPts, 0.0155, M.chrome, 54, 10);
  blob(frame, M.chrome, [0.368, 1.275, 0], [0.031, 0.031, 0.062], G.sphereLo);
  for (const s of [-1, 1]) {
    const gripA = V3(0.348, 1.253, s * 0.262);
    const gripB = V3(0.216, 1.223, s * 0.305);
    addRod(frame, gripA, gripB, 0.03, M.leather);
    blob(frame, M.leather, gripA, 0.034, G.sphereLo);
    blob(frame, M.leather, gripB, 0.035, G.sphereLo);
    // brake lever blade + cable housing hints
    addRod(frame, V3(0.36, 1.25, s * 0.235), V3(0.42, 1.205, s * 0.25), 0.0065, M.chrome, false, false);
  }

  // saddle
  const saddle = new THREE.Mesh(createSaddleGeometry(), M.leather);
  saddle.position.set(-0.375, 1.113, 0);
  saddle.castShadow = true;
  saddle.receiveShadow = true;
  frame.add(saddle);

  // saddle rails & rivets
  for (const s of [-1, 1]) {
    addRod(frame, V3(-0.455, 1.062, s * 0.07), V3(-0.31, 1.07, s * 0.026), 0.008, M.chrome, false, false);
    addRod(frame, V3(-0.3, 1.072, s * 0.026), V3(-0.27, 1.063, s * 0.018), 0.008, M.chrome, false, false);
    for (const [bx, bz] of [[-0.492, 0.063], [-0.47, 0.098], [-0.435, 0.114]]) {
      blob(frame, M.brass, [bx, 1.143, s * bz], 0.009, G.sphereLo, false, false);
    }
    // coil springs under the rear of the saddle
    const springCurve = new THREE.CatmullRomCurve3(helixPoints(-0.458, s * 0.072, 0.998, 1.078, 0.026, 3.25, 44));
    const spring = new THREE.Mesh(new THREE.TubeGeometry(springCurve, 70, 0.0065, 6, false), M.chrome);
    spring.castShadow = false;
    frame.add(spring);
    addRod(frame, V3(-0.458, 1.08, s * 0.072), V3(-0.44, 1.112, s * 0.072), 0.008, M.chrome, false, false);
  }

  // a little brass frame pump on the seat tube
  addRod(frame, V3(-0.315, 0.92, 0.05), V3(-0.165, 0.62, 0.05), 0.018, M.brass);
  addRod(frame, V3(-0.305, 0.905, 0.05), V3(-0.285, 0.872, 0.05), 0.022, M.leatherDark, false, false);
  addRod(frame, V3(-0.185, 0.656, 0.05), V3(-0.163, 0.617, 0.05), 0.022, M.leatherDark, false, false);
}

function buildDrivetrain() {
  const root = rig.root;
  const crank = new THREE.Group();
  crank.position.copy(BB);
  root.add(crank);
  rig.crank = crank;
  rig.pedals = {};

  const ring = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.01, 8, 48), M.chromeDim);
  ring.position.z = 0.084;
  ring.castShadow = false;
  crank.add(ring);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.35;
    addRod(crank, V3(0, 0, 0.085), V3(Math.cos(a) * 0.091, Math.sin(a) * 0.091, 0.085), 0.011, M.chromeDim, false, false);
  }
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.055, 14), M.chrome);
  cap.rotation.x = Math.PI / 2;
  cap.position.z = 0.052;
  cap.castShadow = false;
  crank.add(cap);

  for (const s of [-1, 1]) {
    // crank arm
    addRod(crank, V3(0, 0, s * CRANK_Z), V3(s * CRANK_R, 0, s * CRANK_Z), 0.017, M.chrome);
    blob(crank, M.chrome, [0, 0, s * CRANK_Z], [0.031, 0.031, 0.018], G.sphereLo);
    blob(crank, M.chrome, [s * CRANK_R, 0, s * CRANK_Z], [0.024, 0.024, 0.018], G.sphereLo);
    addRod(crank, V3(s * (CRANK_R - 0.06), 0, s * (CRANK_Z + 0.012)), V3(s * (CRANK_R - 0.01), 0, s * (CRANK_Z + 0.012)), 0.016, M.brass, false, false);

    const pedal = new THREE.Group();
    pedal.position.set(s * CRANK_R, 0, s * PEDAL_Z);
    crank.add(pedal);
    rig.pedals[s] = pedal;

    const platform = new THREE.Mesh(new THREE.BoxGeometry(0.108, 0.024, 0.094), M.iron);
    platform.castShadow = true;
    platform.receiveShadow = true;
    pedal.add(platform);
    for (const dir of [-1, 1]) {
      const refl = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.018, 0.058), M.reflector);
      refl.position.set(dir * 0.056, 0, 0);
      refl.castShadow = false;
      pedal.add(refl);
    }
    // two grip bars across the platform
    for (const dz of [-0.028, 0.028]) {
      const grip = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.018, 0.016), M.chromeDim);
      grip.position.set(0, 0.012, dz);
      grip.castShadow = false;
      pedal.add(grip);
    }
    addRod(pedal, V3(0, 0, -s * (PEDAL_Z - CRANK_Z)), V3(0, 0, 0), 0.011, M.chrome, false, false);
  }

  // chain path
  const c1 = new THREE.Vector2(BB.x, BB.y);
  const c2 = new THREE.Vector2(REAR_AXLE.x, REAR_AXLE.y);
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const D = Math.hypot(dx, dy);
  const alpha = Math.atan2(dy, dx);
  const u = new THREE.Vector2(dx / D, dy / D);
  const nTop = new THREE.Vector2(u.y, -u.x);
  const T1t = c1.clone().addScaledVector(nTop, RING_R);
  const T2t = c2.clone().addScaledVector(nTop, COG_R);
  const T1b = c1.clone().addScaledVector(nTop, -RING_R);
  const T2b = c2.clone().addScaledVector(nTop, -COG_R);
  const topLen = T1t.distanceTo(T2t);
  const arc1 = RING_R * Math.PI;
  const arc2 = COG_R * Math.PI;
  const total = topLen * 2 + arc1 + arc2;
  const sample = (sIn, pos, tan) => {
    const s = mod(sIn, total);
    if (s < topLen) {
      const k = s / topLen;
      pos.lerpVectors(T2t, T1t, k);
      tan.copy(u).multiplyScalar(-1);
    } else if (s < topLen + arc1) {
      const q = (s - topLen) / RING_R;
      const ang = alpha - Math.PI / 2 - q;
      pos.set(c1.x + RING_R * Math.cos(ang), c1.y + RING_R * Math.sin(ang));
      tan.set(Math.sin(ang), -Math.cos(ang));
    } else if (s < topLen * 2 + arc1) {
      const k = (s - topLen - arc1) / topLen;
      pos.lerpVectors(T1b, T2b, k);
      tan.copy(u);
    } else {
      const q = (s - topLen * 2 - arc1) / COG_R;
      const ang = alpha + Math.PI / 2 - q;
      pos.set(c2.x + COG_R * Math.cos(ang), c2.y + COG_R * Math.sin(ang));
      tan.set(Math.sin(ang), -Math.cos(ang));
    }
  };
  const count = 50;
  const linkGeo = new THREE.BoxGeometry(0.028, 0.012, 0.018);
  const links = new THREE.InstancedMesh(linkGeo, M.ironDark, count);
  links.frustumCulled = false;
  links.castShadow = false;
  links.receiveShadow = false;
  root.add(links);
  rig.chain = { inst: links, sample, length: total, count };
}

function updateChain() {
  const c = rig.chain;
  if (!c) return;
  const pos = new THREE.Vector2();
  const tan = new THREE.Vector2();
  const offset = phase * RING_R;
  for (let i = 0; i < c.count; i++) {
    c.sample((i * c.length) / c.count + offset, pos, tan);
    tmp.m.makeRotationZ(Math.atan2(tan.y, tan.x));
    tmp.m.setPosition(pos.x, pos.y, CHAIN_Z);
    c.inst.setMatrixAt(i, tmp.m);
  }
  c.inst.instanceMatrix.needsUpdate = true;
}

function buildBasket() {
  const root = rig.root;
  const basket = new THREE.Group();
  basket.position.set(0.705, 0.945, 0);
  root.add(basket);

  const bx = 0.125, bz = 0.105, tx = 0.175, tz = 0.148, H = 0.275;
  const levels = 7;
  for (let l = 0; l <= levels; l++) {
    const t = l / levels;
    const rx = lerp(bx, tx, t) + 0.006 * Math.sin(t * Math.PI);
    const rz = lerp(bz, tz, t) + 0.006 * Math.sin(t * Math.PI);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(rx, 0.007, 5, 40), l % 2 === 0 ? M.wickerA : M.wickerC);
    ring.geometry.rotateX(Math.PI / 2);
    ring.scale.z = rz / rx;
    ring.position.y = t * H;
    ring.castShadow = true;
    basket.add(ring);
  }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(bx, bx, 0.02, 26), M.wickerB);
  base.scale.z = bz / bx;
  base.position.y = 0.006;
  base.castShadow = true;
  basket.add(base);

  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * TAU;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const pts = [
      V3(ca * (bx + 0.004), 0.01, sa * (bz + 0.004)),
      V3(ca * ((bx + tx) * 0.5 + 0.013), H * 0.5, sa * ((bz + tz) * 0.5 + 0.011)),
      V3(ca * (tx + 0.004), H, sa * (tz + 0.004)),
    ];
    addTube(basket, pts, 0.0055, M.wickerB, 8, 5);
  }
  const rim = new THREE.Mesh(new THREE.TorusGeometry(tx + 0.002, 0.0125, 8, 52), M.wickerC);
  rim.geometry.rotateX(Math.PI / 2);
  rim.scale.z = (tz + 0.002) / (tx + 0.002);
  rim.position.y = H;
  rim.castShadow = true;
  basket.add(rim);

  // leather straps back to the handlebar
  for (const s of [-1, 1]) {
    addRod(root, V3(0.56, 1.195, s * 0.105), V3(0.372, 1.268, s * 0.1), 0.011, M.leatherDark);
    addRod(root, V3(0.69, 0.95, s * 0.095), V3(FRONT_AXLE.x, FRONT_AXLE.y, s * 0.082), 0.007, M.chromeDim, false, false);
  }

  // a silver fish peeking out of the basket
  const fish = new THREE.Group();
  fish.position.set(0.752, 1.13, 0.012);
  fish.rotation.set(0.1, 0.08, -0.62);
  root.add(fish);
  blob(fish, M.fishBody, [0, 0, 0], [0.045, 0.112, 0.026], G.sphere);
  blob(fish, M.fishBelly, [0.004, -0.018, 0.017], [0.036, 0.082, 0.015], G.sphereLo);
  blob(fish, M.fishDark, [0.025, -0.086, 0.022], 0.0085, G.sphereLo, false, false);
  blob(fish, M.fishDark, [-0.025, -0.086, 0.022], 0.0085, G.sphereLo, false, false);
  blob(fish, M.glint, [0.028, -0.083, 0.03], 0.0028, G.sphereLo, false, false);
  const fin = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.085, 4), M.fishFin);
  fin.scale.z = 0.35;
  fin.position.set(-0.036, 0.02, 0);
  fin.rotation.z = 1.2;
  fish.add(fin);
  const tail = new THREE.Group();
  tail.position.set(0, 0.1, 0);
  fish.add(tail);
  for (const s of [-1, 1]) {
    const lobe = new THREE.Mesh(G.feather, M.fishFin);
    lobe.matrixAutoUpdate = false;
    const y = tmp.v1.set(0.32, 0.94, 0).normalize();
    const x = tmp.v2.set(0.94, -0.32, 0).normalize().multiplyScalar(s);
    const z = tmp.v3.crossVectors(x, y).normalize();
    lobe.matrix.makeBasis(x.multiplyScalar(0.045), y.multiplyScalar(0.115), z.multiplyScalar(0.012));
    lobe.matrix.setPosition(s * 0.005, 0.0, 0);
    lobe.castShadow = true;
    tail.add(lobe);
  }
  rig.fish = fish;
  rig.fishTail = tail;
  rig.fishBaseRot = fish.rotation.z;
  rig.basket = basket;
}

function buildHeadlampAndBell() {
  const root = rig.root;
  // head lamp above the front fender
  const lamp = new THREE.Group();
  lamp.position.set(0.495, 0.965, 0);
  root.add(lamp);
  rig.lampLensMat = new THREE.MeshStandardMaterial({ color: '#ffe3b0', emissive: new THREE.Color('#ffbd72'), emissiveIntensity: 1.0, roughness: 0.2, metalness: 0.0 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.046, 0.085, 20), M.chrome);
  body.rotation.z = -Math.PI / 2;
  body.position.x = 0.002;
  body.castShadow = true;
  lamp.add(body);
  const back = blob(lamp, M.chrome, [-0.043, 0, 0], [0.02, 0.04, 0.04], G.sphereLo);
  const lens = blob(lamp, rig.lampLensMat, [0.046, 0, 0], [0.015, 0.036, 0.036], G.sphere);
  lens.castShadow = false;
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.041, 0.007, 8, 26), M.chrome);
  bezel.rotation.y = Math.PI / 2;
  bezel.position.x = 0.044;
  lamp.add(bezel);
  addRod(root, V3(0.438, 0.858, 0), V3(0.486, 0.92, 0), 0.011, M.chrome);
  addRod(root, V3(0.468, 0.966, -0.048), V3(0.468, 0.966, 0.048), 0.007, M.brass, false, false);

  rig.headlight = new THREE.SpotLight(0xffd2a0, 0, 16, 0.52, 0.65, 1.2);
  rig.headlight.position.set(0.56, 0.97, 0);
  rig.headlight.target.position.set(7.5, 0.1, 0);
  root.add(rig.headlight, rig.headlight.target);

  // brass bell
  const bell = new THREE.Group();
  bell.position.set(0.376, 1.292, 0.16);
  root.add(bell);
  rig.bellGroup = bell;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.03, 0.014, 16), M.brass);
  base.position.y = 0.004;
  base.castShadow = false;
  bell.add(base);
  const domeGeo = new THREE.SphereGeometry(0.046, 20, 12, 0, TAU, 0, Math.PI / 2);
  const dome = new THREE.Mesh(domeGeo, M.brass);
  dome.position.y = 0.012;
  dome.castShadow = true;
  bell.add(dome);
  const knob = blob(bell, M.brass, [0, 0.062, 0], 0.011, G.sphereLo, false, false);
  const leverArm = new THREE.Group();
  leverArm.position.set(0, 0.018, 0);
  bell.add(leverArm);
  addRod(leverArm, V3(0, 0, 0.03), V3(0.03, -0.018, 0.07), 0.006, M.chrome, false, false);
  blob(leverArm, M.leatherDark, [0.031, -0.019, 0.072], 0.011, G.sphereLo, false, false);

  rig.bellRings = [];
  for (let i = 0; i < 2; i++) {
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.006, 6, 36), ringMat);
    ring.position.copy(bell.position);
    ring.visible = false;
    root.add(ring);
    rig.bellRings.push(ring);
  }
}

function buildBike() {
  rig.root = new THREE.Group();
  rig.root.name = 'pelican-bicycle';
  scene.add(rig.root);

  rig.frontWheel = makeWheel(FRONT_AXLE, false);
  rig.rearWheel = makeWheel(REAR_AXLE, true);
  addFender(FRONT_AXLE, 0.28, 2.1, [0.7, 2.0]);
  addFender(REAR_AXLE, 0.3, 2.3, [0.75, 2.15]);
  buildFrame();
  buildDrivetrain();
  buildBasket();
  buildHeadlampAndBell();
  updateChain();
}
/* -------------------------------------------------------------------------
   The pelican
   ------------------------------------------------------------------------- */
const FM = () => ({
  white: M.featherWhite,
  cream: M.featherCream,
  warm: M.featherWarm,
  grey: M.featherGrey,
  dark: M.featherDark,
});

function createFootGeometry() {
  const shape = new THREE.Shape();
  shape.moveTo(0.0, 0.026);
  shape.bezierCurveTo(0.012, 0.062, 0.045, 0.074, 0.082, 0.071);
  shape.bezierCurveTo(0.108, 0.086, 0.14, 0.087, 0.158, 0.065);
  shape.quadraticCurveTo(0.137, 0.045, 0.148, 0.024);
  shape.quadraticCurveTo(0.166, 0.011, 0.19, 0.0);
  shape.quadraticCurveTo(0.166, -0.011, 0.148, -0.024);
  shape.quadraticCurveTo(0.137, -0.045, 0.158, -0.065);
  shape.bezierCurveTo(0.14, -0.087, 0.108, -0.086, 0.082, -0.071);
  shape.bezierCurveTo(0.045, -0.074, 0.012, -0.062, 0.0, -0.026);
  shape.quadraticCurveTo(-0.012, 0.0, 0.0, 0.026);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.009,
    bevelThickness: 0.008,
    curveSegments: 5,
    steps: 1,
  });
  geo.translate(0, 0, -0.009);
  geo.rotateX(Math.PI / 2);
  geo.computeBoundingBox();
  geo.translate(0, -geo.boundingBox.min.y, 0);
  geo.computeVertexNormals();
  return geo;
}

function addBodyFeathers(body) {
  const f = FM();
  const rows = [
    // x, y, |z|, dx, dy, |dz|, halfWidth, length, material
    [0.15, 0.50, 0.252, -0.25, -0.95, 0.08, 0.066, 0.22, 'white'],
    [0.03, 0.52, 0.266, -0.36, -0.92, 0.10, 0.070, 0.24, 'cream'],
    [-0.10, 0.51, 0.270, -0.48, -0.86, 0.10, 0.070, 0.25, 'white'],
    [-0.21, 0.46, 0.258, -0.60, -0.78, 0.08, 0.068, 0.24, 'cream'],
    [0.18, 0.36, 0.274, -0.22, -0.96, 0.05, 0.068, 0.23, 'cream'],
    [0.06, 0.39, 0.284, -0.35, -0.92, 0.08, 0.072, 0.25, 'white'],
    [-0.07, 0.39, 0.288, -0.50, -0.85, 0.10, 0.072, 0.26, 'cream'],
    [-0.20, 0.34, 0.272, -0.64, -0.76, 0.08, 0.070, 0.25, 'white'],
    [0.14, 0.23, 0.270, -0.28, -0.95, 0.06, 0.062, 0.21, 'white'],
    [0.01, 0.24, 0.278, -0.42, -0.90, 0.08, 0.066, 0.23, 'cream'],
    [-0.12, 0.23, 0.266, -0.58, -0.81, 0.08, 0.064, 0.22, 'white'],
    [0.27, 0.42, 0.08, -0.08, -0.99, 0.15, 0.050, 0.18, 'cream'],
    [0.24, 0.28, 0.12, -0.16, -0.97, 0.20, 0.048, 0.17, 'white'],
  ];
  for (const s of [-1, 1]) {
    for (const r of rows) {
      addFeather(
        body,
        V3(r[0], r[1], r[2] * s),
        V3(r[3], r[4], r[5] * s),
        V3(0, 0, s),
        r[6],
        r[7],
        f[r[8]],
        { thickness: 0.026 }
      );
    }
  }
}

function addWingAndTrailingFeathers(body) {
  const f = FM();
  const armFeathers = [
    [0.10, 0.47, 0.288, -0.25, -0.95, 0.10, 0.070, 0.26, 'white'],
    [0.20, 0.40, 0.346, -0.35, -0.92, 0.10, 0.072, 0.29, 'cream'],
    [0.30, 0.33, 0.386, -0.45, -0.88, 0.12, 0.074, 0.31, 'white'],
    [0.40, 0.25, 0.398, -0.55, -0.82, 0.12, 0.070, 0.30, 'cream'],
    [0.44, 0.21, 0.386, -0.05, -0.99, 0.10, 0.058, 0.22, 'white'],
    [0.50, 0.17, 0.352, -0.10, -0.98, 0.10, 0.054, 0.20, 'cream'],
    [0.56, 0.13, 0.308, -0.15, -0.96, 0.10, 0.048, 0.17, 'white'],
  ];
  const trailing = [
    [[-0.03, 0.025, 0.012], [-0.9, 0.28, 0.14], 0.078, 0.36, 'white'],
    [[-0.02, 0.0, 0.02], [-0.96, 0.16, 0.17], 0.082, 0.44, 'cream'],
    [[-0.005, -0.02, 0.02], [-0.96, 0.02, 0.2], 0.08, 0.5, 'dark'],
    [[0.03, -0.04, 0.012], [-0.92, -0.16, 0.22], 0.078, 0.46, 'grey'],
    [[0.07, -0.01, 0.0], [-0.78, -0.5, 0.14], 0.074, 0.34, 'white'],
  ];
  for (const s of [-1, 1]) {
    const pts = [
      V3(0.06, 0.50, s * 0.25),
      V3(0.16, 0.43, s * 0.315),
      V3(0.28, 0.36, s * 0.37),
      V3(0.38, 0.29, s * 0.40),
      V3(0.50, 0.20, s * 0.365),
      V3(0.56, 0.15, s * 0.33),
      V3(0.61, 0.10, s * 0.282),
    ];
    const arm = taperedTubeMesh(pts, (t) => lerp(0.106, 0.048, smoothstep(0, 1, t)), M.featherWhite, 40, 16);
    body.add(arm);
    blob(body, M.featherWhite, [0.068, 0.50, s * 0.25], [0.108, 0.1, 0.102], G.sphere);
    blob(body, M.featherWhite, [0.38, 0.29, s * 0.40], [0.084, 0.078, 0.078], G.sphere);
    blob(body, M.featherCream, [0.605, 0.10, s * 0.284], [0.07, 0.056, 0.066], G.sphere);
    // three soft "fingers" curled around the leather grip
    for (const off of [-0.028, 0, 0.028]) {
      blob(body, M.featherCream, [0.605 + off, 0.088, s * 0.318], [0.019, 0.043, 0.026], G.sphereLo);
    }
    for (const r of armFeathers) {
      addFeather(body, V3(r[0], r[1], r[2] * s), V3(r[3], r[4], r[5] * s), V3(0, 0, s), r[6], r[7], f[r[8]], { thickness: 0.028 });
    }
    // long primaries hanging from the shoulder / elbow, gently fluttering
    const trail = new THREE.Group();
    trail.position.set(0.40, 0.31, s * 0.415);
    body.add(trail);
    for (const r of trailing) {
      addFeather(trail, V3(r[0][0], r[0][1], r[0][2] * s), V3(r[1][0], r[1][1], r[1][2] * s), V3(0, 0, s), r[2], r[3], f[r[4]], { thickness: 0.026 });
    }
    rig.flutterGroups.push({
      obj: trail,
      ampZ: 0.032,
      ampX: 0.022,
      baseZ: s * 0.015,
      baseX: s * -0.02,
      phase: s > 0 ? 0.2 : 1.5,
    });
  }
}

function buildHeadRig(body) {
  const headRig = new THREE.Group();
  headRig.position.set(0.30, 0.57, 0);
  body.add(headRig);
  rig.headRig = headRig;

  // neck
  const neckPts = [V3(-0.02, -0.02, 0), V3(0.06, 0.09, 0), V3(0.09, 0.20, 0), V3(0.18, 0.31, 0), V3(0.29, 0.40, 0)];
  const neck = taperedTubeMesh(neckPts, (t) => lerp(0.132, 0.087, t), M.featherWhite, 36, 20);
  headRig.add(neck);

  // head
  const head = blob(headRig, M.featherWhite, [0.28, 0.40, 0], [0.15, 0.145, 0.133], G.sphereHi);
  head.rotation.z = -0.05;
  // warm cheek / crown wash
  const cheek = blob(headRig, M.featherWarm, [0.235, 0.455, 0], [0.075, 0.07, 0.126], G.sphere, false, false);
  cheek.rotation.z = -0.35;

  // eyes
  rig.eyes = [];
  for (const s of [-1, 1]) {
    const eg = new THREE.Group();
    eg.position.set(0.345, 0.438, s * 0.109);
    headRig.add(eg);
    rig.eyes.push(eg);
    blob(eg, M.eyeSclera, [0, 0, 0], [0.03, 0.028, 0.023], G.sphere);
    blob(eg, M.pupil, [0.007, 0, s * 0.014], [0.0175, 0.019, 0.011], G.sphere);
    blob(eg, M.glint, [0.013, 0.011, s * 0.023], [0.0052, 0.0052, 0.0035], G.sphereLo, false, false);
    blob(eg, M.glint, [-0.002, -0.007, s * 0.024], [0.0025, 0.0025, 0.002], G.sphereLo, false, false);
    const brow = blob(headRig, M.brow, [0.343, 0.486, s * 0.109], [0.034, 0.0052, 0.009], G.sphereLo, false, false);
    brow.rotation.z = 0.08;
    brow.rotation.x = s * 0.28;
  }

  // swept-back crown feathers
  for (let k = -2; k <= 2; k++) {
    const ak = Math.abs(k);
    addFeather(
      headRig,
      V3(0.238 + 0.014 * ak, 0.512 - 0.022 * ak, k * 0.027),
      V3(-0.55, 0.8, k * 0.34),
      V3(0, 0, 1),
      0.024,
      0.145 - 0.012 * ak,
      k % 2 === 0 ? M.featherWarm : M.featherCream,
      { thickness: 0.022 }
    );
  }

  // upper bill
  const upperPts = [V3(0.365, 0.405, 0), V3(0.5, 0.43, 0), V3(0.64, 0.42, 0), V3(0.78, 0.375, 0), V3(0.862, 0.333, 0)];
  const upperGeo = sweepXYGeometry(
    upperPts,
    (t) => lerp(0.086, 0.027, smoothstep(0, 1, t)),
    (t) => lerp(0.06, 0.022, smoothstep(0, 1, t)),
    36,
    18
  );
  const upper = new THREE.Mesh(upperGeo, M.beak);
  upper.castShadow = true;
  upper.receiveShadow = true;
  headRig.add(upper);

  // hooked coral tip
  const hookPts = [V3(0.83, 0.352, 0), V3(0.878, 0.334, 0), V3(0.905, 0.306, 0), V3(0.892, 0.26, 0)];
  const hookGeo = sweepXYGeometry(
    hookPts,
    (t) => lerp(0.036, 0.006, smoothstep(0, 1, t)),
    (t) => lerp(0.032, 0.008, smoothstep(0, 1, t)),
    20,
    14
  );
  const hook = new THREE.Mesh(hookGeo, M.beakTip);
  hook.castShadow = true;
  headRig.add(hook);

  // pale ridge along the top of the bill
  const ridge = tubeMesh([V3(0.39, 0.465, 0), V3(0.52, 0.481, 0), V3(0.65, 0.463, 0), V3(0.77, 0.412, 0), V3(0.84, 0.36, 0)], 0.008, M.beakRidge, 28, 6);
  ridge.castShadow = false;
  headRig.add(ridge);

  // dark seam of the mouth, both sides
  for (const s of [-1, 1]) {
    const seamPts = [
      V3(0.368, 0.398, s * 0.081),
      V3(0.5, 0.422, s * 0.074),
      V3(0.64, 0.412, s * 0.058),
      V3(0.78, 0.37, s * 0.039),
      V3(0.86, 0.328, s * 0.02),
    ];
    const seam = tubeMesh(seamPts, 0.0052, M.beakLine, 24, 6);
    seam.castShadow = false;
    headRig.add(seam);
  }

  // lower mandible + hanging gular pouch, grouped so it can jiggle
  const pouch = new THREE.Group();
  pouch.position.copy(POUCH_BASE);
  headRig.add(pouch);
  rig.pouch = pouch;
  const mainPouch = blob(pouch, M.pouch, [0, 0, 0], [0.225, 0.148, 0.072], G.sphereHi);
  mainPouch.rotation.z = -0.115;
  const throatPouch = blob(pouch, M.pouch, [-0.14, 0.05, 0], [0.125, 0.112, 0.073], G.sphere);
  throatPouch.rotation.z = -0.03;
  const frontPouch = blob(pouch, M.pouch, [0.1, 0.012, 0], [0.12, 0.095, 0.063], G.sphere);
  frontPouch.rotation.z = -0.18;
  for (const s of [-1, 1]) {
    const creasePts = [
      V3(-0.115, -0.05, s * 0.062),
      V3(-0.04, -0.1, s * 0.069),
      V3(0.06, -0.105, s * 0.064),
      V3(0.15, -0.065, s * 0.053),
      V3(0.2, 0.0, s * 0.038),
    ];
    const crease = tubeMesh(creasePts, 0.0036, M.pouchCrease, 20, 5);
    crease.castShadow = false;
    pouch.add(crease);
  }

  // a few small soft feathers where neck meets chest
  for (const s of [-1, 1]) {
    addFeather(headRig, V3(0.02, 0.005, s * 0.075), V3(0.25, -0.95, s * 0.2), V3(0, 0, s), 0.045, 0.14, M.featherCream, { thickness: 0.02 });
  }
}

function buildTail(body) {
  const tail = new THREE.Group();
  tail.position.set(-0.26, 0.21, 0);
  body.add(tail);
  rig.tail = tail;
  const mats = [M.featherCream, M.featherWhite, M.featherGrey, M.featherWhite, M.featherCream];
  for (let i = -2; i <= 2; i++) {
    const a = Math.abs(i);
    addFeather(
      tail,
      V3(0.0, 0.0, i * 0.026),
      V3(-0.92, 0.11 - a * 0.07, i * 0.23),
      V3(0, 0.4, 1),
      0.062 - a * 0.003,
      0.31 - a * 0.02,
      mats[i + 2],
      { thickness: 0.026 }
    );
  }
}

function setLimbMesh(mesh, a, b) {
  const dir = tmp.v1.subVectors(b, a);
  const len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  dir.normalize();
  mesh.quaternion.setFromUnitVectors(UP, dir);
  mesh.scale.set(1, len, 1);
}

function solveLegIK(leg, hip, ankle) {
  const L1 = LIMB.thigh;
  const L2 = LIMB.shin;
  const dx = ankle.x - hip.x;
  const dy = ankle.y - hip.y;
  const dz = ankle.z - hip.z;
  const rawD = Math.hypot(dx, dy, dz);
  const d = clamp(rawD, Math.abs(L1 - L2) + 0.02, L1 + L2 - 0.002);
  const ux = dx / rawD;
  const uy = dy / rawD;
  const uz = dz / rawD;
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  // knee points forward (+X), a little upward and outward
  let px = 1.0, py = 0.42, pz = 0.2 * leg.side;
  const proj = px * ux + py * uy + pz * uz;
  px -= proj * ux;
  py -= proj * uy;
  pz -= proj * uz;
  const pl = Math.hypot(px, py, pz) || 1;
  px /= pl;
  py /= pl;
  pz /= pl;
  const knee = tmp.v2.set(hip.x + ux * a + px * h, hip.y + uy * a + py * h, hip.z + uz * a + pz * h);
  const end = tmp.v3.set(knee.x, knee.y, knee.z);
  const sdx = ankle.x - knee.x;
  const sdy = ankle.y - knee.y;
  const sdz = ankle.z - knee.z;
  const sl = Math.hypot(sdx, sdy, sdz) || 1;
  end.x += (sdx / sl) * L2;
  end.y += (sdy / sl) * L2;
  end.z += (sdz / sl) * L2;
  setLimbMesh(leg.thigh, hip, knee);
  setLimbMesh(leg.shin, knee, end);
  leg.knee.position.copy(knee);
  leg.ankle.position.copy(end);
}

function buildLegs(body) {
  const root = rig.root;
  const thighGeo = new THREE.CylinderGeometry(0.058, 0.1, 1, 16, 1, false);
  const shinGeo = new THREE.CylinderGeometry(0.026, 0.04, 1, 14, 1, false);
  const footGeo = createFootGeometry();
  const nailMat = new THREE.MeshStandardMaterial({ color: '#c87532', roughness: 0.55 });
  rig.legs = [];
  rig.hipPuffs = [];
  for (const s of [-1, 1]) {
    const leg = { side: s, hipLocal: HIP_LOCAL[s] };
    leg.thigh = new THREE.Mesh(thighGeo, M.featherWhite);
    leg.thigh.castShadow = true;
    leg.thigh.receiveShadow = true;
    root.add(leg.thigh);
    leg.knee = blob(root, M.featherWhite, [0, 0, 0], 0.062, G.sphere);
    leg.shin = new THREE.Mesh(shinGeo, M.leg);
    leg.shin.castShadow = true;
    leg.shin.receiveShadow = true;
    root.add(leg.shin);
    leg.ankle = blob(root, M.leg, [0, 0, 0], 0.035, G.sphereLo);
    const foot = new THREE.Group();
    root.add(foot);
    const footMesh = new THREE.Mesh(footGeo, M.foot);
    footMesh.castShadow = true;
    footMesh.receiveShadow = true;
    foot.add(footMesh);
    for (const z of [-0.064, 0, 0.064]) {
      const nail = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.042, 6), nailMat);
      nail.rotation.z = -Math.PI / 2;
      nail.position.set(0.185 + (z === 0 ? 0.008 : 0), 0.024, z * 0.95);
      nail.castShadow = false;
      foot.add(nail);
    }
    leg.foot = foot;
    rig.legs.push(leg);
    rig.hipPuffs.push(blob(body, M.featherCream, [0.03, 0.06, s * 0.155], [0.108, 0.115, 0.102], G.sphere));
  }
}

function buildRider() {
  const body = new THREE.Group();
  body.position.copy(BODY_BASE);
  rig.root.add(body);
  rig.body = body;
  rig.flutterGroups = [];

  const torso = blob(body, M.featherWhite, [0.04, 0.34, 0], [0.32, 0.39, 0.30], G.sphereHi);
  torso.rotation.z = -0.13;
  rig.torso = torso;
  const chest = blob(body, M.featherCream, [0.21, 0.34, 0.0], [0.155, 0.28, 0.238], G.sphere);
  chest.rotation.z = -0.2;
  rig.chest = chest;

  addBodyFeathers(body);
  addWingAndTrailingFeathers(body);
  buildHeadRig(body);
  buildTail(body);
  buildLegs(body);
}

/* -------------------------------------------------------------------------
   Scarf & streaming ribbons
   ------------------------------------------------------------------------- */
function createRibbon(base, width, phase, lift, zSpread, length) {
  const segments = 24;
  const geo = new THREE.BufferGeometry();
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const indices = [];
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    indices.push(a, c, b, b, c, d);
  }
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, M.scarfRibbon);
  mesh.frustumCulled = false;
  mesh.castShadow = true;
  mesh.receiveShadow = false;
  rig.body.add(mesh);
  return { mesh, geo, positions, segments, base: base.clone(), width, phase, lift, zSpread, length };
}

function updateRibbons(t, windStrength) {
  const calm = clamp(windStrength, 0, 1.25);
  const windAmt = smoothstep(0.04, 0.7, calm);
  for (const rib of rig.ribbons) {
    const S = rib.segments;
    const L = rib.length;
    const pos = rib.positions;
    const base = rib.base;
    const phase = rib.phase;
    const amp = (0.06 + 0.035 * rib.lift) * (0.25 + 0.75 * Math.min(calm, 1.15));
    const droop = (1 - windAmt) * (0.34 + 0.1 * rib.lift) * L;
    for (let i = 0; i <= S; i++) {
      const u = i / S;
      const bendU = u * (0.94 + 0.06 * windAmt);
      const x = base.x - L * bendU;
      const waveY = (Math.sin(u * 5.1 - t * 4.5 + phase) * amp + Math.sin(u * 9.4 - t * 6.3 + phase * 1.7) * amp * 0.34) * u;
      const waveZ = (Math.cos(u * 4.3 - t * 3.8 + phase * 1.25) * amp + Math.sin(u * 7.6 - t * 5.3 + phase) * amp * 0.38) * u;
      const y = base.y + rib.lift * 0.02 * u + waveY - droop * u * u;
      const z = base.z + rib.zSpread * u + waveZ;
      const widthHere = rib.width * (1 - 0.34 * Math.pow(u, 1.5));
      const twist = 0.5 + 1.15 * Math.sin(u * 3.9 - t * 2.9 + phase * 0.7) * (0.25 + 0.75 * Math.min(calm, 1.15));
      const cy = Math.cos(twist) * widthHere;
      const cz = Math.sin(twist) * widthHere;
      const a = i * 2 * 3;
      pos[a] = x;
      pos[a + 1] = y + cy;
      pos[a + 2] = z + cz;
      pos[a + 3] = x;
      pos[a + 4] = y - cy;
      pos[a + 5] = z - cz;
    }
    rib.geo.attributes.position.needsUpdate = true;
    rib.geo.computeVertexNormals();
  }
}

function buildScarfAndExtras() {
  const body = rig.body;
  const scarf = new THREE.Group();
  scarf.position.set(0.33, 0.64, 0);
  body.add(scarf);
  const axis = V3(0.38, 0.92, 0.04).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(V3(0, 0, 1), axis);

  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.142, 0.042, 16, 42), M.scarf);
  ring1.quaternion.copy(q);
  ring1.position.addScaledVector(axis, -0.03);
  ring1.castShadow = true;
  ring1.receiveShadow = true;
  scarf.add(ring1);

  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.03, 12, 42), M.scarfDark);
  ring2.quaternion.copy(q);
  ring2.position.addScaledVector(axis, 0.035);
  ring2.castShadow = true;
  scarf.add(ring2);

  const stripe = new THREE.Mesh(new THREE.TorusGeometry(0.148, 0.011, 8, 42), M.featherWarm);
  stripe.quaternion.copy(q);
  stripe.position.addScaledVector(axis, 0.003);
  scarf.add(stripe);

  // knot at the back of the neck
  blob(body, M.scarf, [0.25, 0.642, 0.105], [0.05, 0.05, 0.045], G.sphere);
  blob(body, M.scarfDark, [0.238, 0.622, 0.126], [0.035, 0.038, 0.034], G.sphereLo);
  rig.scarf = { group: scarf, ring1, ring2 };

  rig.ribbons = [
    createRibbon(V3(0.242, 0.662, 0.1), 0.062, 0.35, 1.0, 0.12, 0.98),
    createRibbon(V3(0.232, 0.62, 0.13), 0.054, 1.75, 0.3, 0.2, 0.88),
  ];
  updateRibbons(0, 1);
}
/* -------------------------------------------------------------------------
   Per-frame rig animation
   ------------------------------------------------------------------------- */
const _hip = new THREE.Vector3();
const _ankle = new THREE.Vector3();

function updateRig(dt) {
  const p = phase;
  const v = speedCurrent;
  const moving = Math.min(v, 1.3);
  const idle = 1 - smoothstep(0.03, 0.4, v);

  // wheels, crank and chain are driven by the same pedal phase
  rig.frontWheel.rotation.z = -p * GEAR;
  rig.rearWheel.rotation.z = -p * GEAR;
  rig.crank.rotation.z = -p;
  updateChain();

  // subtle counter-sway of the torso, synced to the pedal strokes
  const bob = 0.011 * moving * Math.sin(2 * p - 0.6) + 0.003 * moving * Math.sin(4 * p + 1.2);
  const breathe = idle * 0.004 * Math.sin(simTime * 1.7);
  const body = rig.body;
  body.position.set(BODY_BASE.x + 0.002 * moving * Math.sin(p), BODY_BASE.y + bob + breathe, 0);
  body.rotation.set(
    0.015 * moving * Math.sin(p + 0.2),
    0.006 * moving * Math.sin(p + 1.0),
    0.011 * moving * Math.sin(2 * p + 0.5) + idle * 0.01 * Math.sin(simTime * 0.9)
  );
  body.updateMatrix();

  // neck and head stay steadier than the body; when stopped, look around a little
  const headLook = idle * 0.42 * Math.sin(simTime * 0.55) * (0.6 + 0.4 * Math.sin(simTime * 0.21 + 1.0));
  rig.headRig.position.y = 0.57 - bob * 0.35 + idle * 0.004 * Math.sin(simTime * 1.6);
  rig.headRig.rotation.set(
    0.016 * moving * Math.sin(p + 0.8) + idle * 0.025 * Math.sin(simTime * 0.37),
    0.02 * moving * Math.sin(p + 0.6) + headLook,
    0.022 * moving * Math.sin(2 * p + 0.2) + idle * 0.035 * Math.sin(simTime * 0.7)
  );

  // the gular pouch wobbles with each pedal stroke and settles when idle
  const pouchWave = 0.028 * moving * Math.sin(2 * p + 1.0) + idle * 0.02 * Math.sin(simTime * 2.0);
  rig.pouch.scale.set(1 - pouchWave * 0.35, 1 + pouchWave, 1 + pouchWave * 0.2);
  rig.pouch.position.set(POUCH_BASE.x, POUCH_BASE.y + 0.0045 * moving * Math.sin(2 * p + 1.0), 0);

  // blink
  const blinkCycle = mod(simTime + 0.9, 4.3);
  const blink = blinkCycle < 0.16 ? Math.sin((blinkCycle / 0.16) * Math.PI) : 0;
  const eyeY = Math.max(0.08, 1 - 0.9 * blink);
  for (const eye of rig.eyes) eye.scale.y = eyeY;

  // feathers flutter in the wind
  for (const g of rig.flutterGroups) {
    g.obj.rotation.z = g.baseZ + g.ampZ * Math.sin(2 * p + g.phase) * moving + 0.02 * Math.sin(simTime * 5.1 + g.phase * 2.0) * (0.25 + 0.75 * moving);
    g.obj.rotation.x = g.baseX + g.ampX * Math.sin(p + g.phase * 1.4 + 0.4) * moving + 0.012 * Math.sin(simTime * 4.2 + g.phase) * (0.25 + 0.75 * moving);
  }
  rig.tail.rotation.z = 0.028 * Math.sin(2 * p + 0.9) * moving + idle * 0.02 * Math.sin(simTime * 0.9);
  rig.tail.rotation.x = 0.02 * Math.sin(p + 1.2) * moving;

  // scarf ribbons
  updateRibbons(simTime, v);

  // the fish in the basket is not entirely comfortable
  rig.fish.rotation.z = rig.fishBaseRot + 0.045 * Math.sin(2 * p + 1.1) * moving + idle * 0.03 * Math.sin(simTime * 1.4);
  rig.fishTail.rotation.z = (0.3 * Math.sin(simTime * 5.4) + 0.14 * Math.sin(simTime * 8.1)) * (0.55 + 0.45 * Math.min(v, 1));
  rig.fishTail.rotation.x = 0.12 * Math.sin(simTime * 3.2 + 0.5);

  // bell wobble + visual rings
  const bellAge = simTime - bellStrike;
  if (bellAge >= 0 && bellAge < 1.3) {
    const wob = Math.sin(bellAge * 39) * 0.36 * Math.exp(-bellAge * 4.3);
    rig.bellGroup.rotation.z = wob;
    rig.bellGroup.rotation.x = wob * 0.55;
  } else {
    rig.bellGroup.rotation.set(0, 0, 0);
  }
  for (let i = 0; i < rig.bellRings.length; i++) {
    const ring = rig.bellRings[i];
    const rt = bellAge - i * 0.13;
    if (rt > 0 && rt < 0.78) {
      ring.visible = true;
      const k = rt / 0.78;
      ring.scale.setScalar(0.8 + k * 3.4);
      ring.material.opacity = 0.55 * Math.pow(1 - k, 1.6);
      ring.position.copy(rig.bellGroup.position);
      ring.position.y += 0.04;
      ring.lookAt(camera.position);
    } else {
      ring.visible = false;
      ring.material.opacity = 0;
    }
  }

  // pedals, webbed feet and the two-bone leg IK
  const movingLegs = smoothstep(0.02, 0.3, v);
  for (const leg of rig.legs) {
    const s = leg.side;
    const legPhase = p + (s === 1 ? 0 : Math.PI);
    const pitch = -0.075 * Math.sin(legPhase + 0.35) * movingLegs + idle * 0.012 * Math.sin(simTime * 0.8 + s);
    rig.pedals[s].rotation.z = pitch;

    const px = BB.x + s * CRANK_R * Math.cos(p);
    const py = BB.y - s * CRANK_R * Math.sin(p);
    const pz = s * PEDAL_Z;
    const fbx = px - 0.045;
    const fby = py + 0.013;
    leg.foot.position.set(fbx, fby, pz);
    leg.foot.rotation.z = pitch;
    const ax = fbx - Math.sin(pitch) * 0.085;
    const ay = fby + Math.cos(pitch) * 0.085;
    _ankle.set(ax, ay, pz);
    _hip.copy(leg.hipLocal).applyMatrix4(rig.body.matrix);
    solveLegIK(leg, _hip, _ankle);
  }

  // headlight follows the lantern intensity
  if (rig.headlight) rig.headlight.intensity = envNow ? envNow.nums.lanternLight * 1.9 : 0;
}

/* -------------------------------------------------------------------------
   Camera, readouts, main loop
   ------------------------------------------------------------------------- */
function updateCamera(dt) {
  if (cameraTween) {
    cameraTween.t = Math.min(1, cameraTween.t + dt / cameraTween.dur);
    const k = easeInOutCubic(cameraTween.t);
    camera.position.lerpVectors(cameraTween.fromPos, cameraTween.toPos, k);
    controls.target.lerpVectors(cameraTween.fromTarget, cameraTween.toTarget, k);
    camera.fov = lerp(cameraTween.fromFov, cameraTween.toFov, k);
    camera.updateProjectionMatrix();
    if (cameraTween.t >= 1) cameraTween = null;
  }
  controls.update();
  if (camera.position.y < 0.32) camera.position.y = 0.32;
  skyMesh.position.set(camera.position.x, 0, camera.position.z);
}

let lastHudUpdate = -10;
function updateReadouts() {
  if (simTime - lastHudUpdate < 0.1) return;
  lastHudUpdate = simTime;
  const kmh = BASE_SPEED * 3.6 * speedCurrent;
  const rpm = BASE_RPM * speedCurrent;
  if (ui.hudSpeed) ui.hudSpeed.textContent = kmh.toFixed(1);
  if (ui.hudRpm) ui.hudRpm.textContent = String(Math.round(rpm));
}

function finalizeReveal() {
  if (hasRenderedOnce) return;
  hasRenderedOnce = true;
  window.__sceneReady = true;
  requestAnimationFrame(() => {
    document.body.classList.add('is-ready');
    const loader = document.getElementById('loader');
    if (loader) {
      loader.classList.add('is-done');
      window.setTimeout(() => loader.remove(), 1500);
    }
  });
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  simTime += dt;
  const goal = paused ? 0 : speedTarget;
  speedCurrent = damp(speedCurrent, goal, paused ? 3.1 : 2.2, dt);
  if (Math.abs(speedCurrent - goal) < (paused ? 0.03 : 0.0008)) speedCurrent = goal;

  phase += (BASE_RPM / 60) * TAU * speedCurrent * dt;

  updateEnvironment(dt);
  updateRig(dt);
  updateWorld(scrollDistance(), simTime);
  updateCamera(dt);
  updateReadouts();

  skyMat.uniforms.uTime.value = simTime;
  oceanMat.uniforms.uTime.value = simTime;

  composer.render();
  finalizeReveal();
}
/* -------------------------------------------------------------------------
   Interface, keyboard shortcuts, bell audio
   ------------------------------------------------------------------------- */
const ui = {};
let audioCtx = null;
let lastNonZero = 100;

function refreshThemeUI(name) {
  const th = THEMES[name];
  if (!th) return;
  if (ui.hudClock) ui.hudClock.textContent = th.clock;
  if (ui.hudTheme) ui.hudTheme.textContent = th.label;
  if (ui.heroMood) ui.heroMood.textContent = th.mood;
  document.querySelectorAll('#themeSeg button').forEach((btn) => {
    const on = btn.dataset.theme === name;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', name === 'day' ? '#245d97' : name === 'night' ? '#070b18' : '#101a2c');
}

function setPausedVisual(isPaused) {
  if (!ui.pauseBtn) return;
  ui.pauseBtn.classList.toggle('is-paused', isPaused);
  ui.pauseBtn.setAttribute('aria-label', isPaused ? '继续骑行' : '暂停骑行');
  ui.pauseBtn.title = isPaused ? '继续骑行（空格）' : '暂停骑行（空格）';
}

function applySlider(value, allowUnpause = true) {
  const v = clamp(Math.round(value), 0, 150);
  ui.speedRange.value = String(v);
  ui.speedOut.textContent = v + '%';
  ui.speedRange.style.setProperty('--fill', ((v / 150) * 100).toFixed(1) + '%');
  if (v > 0) {
    lastNonZero = v;
    if (allowUnpause) paused = false;
  } else {
    paused = true;
  }
  speedTarget = v / 100;
  setPausedVisual(paused || v === 0);
}

function togglePlay() {
  if (paused || speedTarget === 0) {
    paused = false;
    if (speedTarget === 0) applySlider(lastNonZero > 0 ? lastNonZero : 100, false);
    setPausedVisual(false);
  } else {
    paused = true;
    setPausedVisual(true);
  }
}

function setActiveView(name) {
  activeView = name;
  document.body.dataset.view = name || '';
  document.querySelectorAll('#viewSeg button').forEach((btn) => {
    const on = btn.dataset.view === name;
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
}

function setView(name) {
  const v = VIEWS[name];
  if (!v || !camera) return;
  cameraTween = {
    fromPos: camera.position.clone(),
    toPos: v.pos.clone(),
    fromTarget: controls.target.clone(),
    toTarget: v.target.clone(),
    fromFov: camera.fov,
    toFov: v.fov,
    t: 0,
    dur: 1.5,
  };
  setActiveView(name);
}

function cycleTheme() {
  const order = ['dusk', 'day', 'night'];
  setTheme(order[(order.indexOf(currentTheme) + 1) % order.length]);
}

function playBellSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime + 0.012;
    const master = audioCtx.createGain();
    master.gain.value = 0.3;
    master.connect(audioCtx.destination);
    const partials = [[1, 1], [2.71, 0.42], [5.16, 0.22], [8.86, 0.09]];
    const base = 1875;
    const strike = (start, gainScale) => {
      partials.forEach(([ratio, amp], i) => {
        const osc = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * ratio + (i === 0 ? 16 : 0), start);
        osc.frequency.exponentialRampToValueAtTime(base * ratio, start + 0.06);
        g.gain.setValueAtTime(0.0001, start);
        g.gain.exponentialRampToValueAtTime(0.105 * amp * gainScale, start + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, start + 1.15 / (0.65 + ratio * 0.28));
        osc.connect(g);
        g.connect(master);
        osc.start(start);
        osc.stop(start + 1.4);
      });
    };
    strike(now, 1);
    strike(now + 0.14, 0.82);
    window.setTimeout(() => {
      try { master.disconnect(); } catch (err) { /* ignore */ }
    }, 2400);
  } catch (err) {
    /* Audio is an optional garnish — never let it interrupt the ride. */
  }
}

function ringBell() {
  bellStrike = simTime;
  playBellSound();
}

function setupUI() {
  ui.pauseBtn = document.getElementById('pauseBtn');
  ui.speedRange = document.getElementById('speedRange');
  ui.speedOut = document.getElementById('speedOut');
  ui.themeSeg = document.getElementById('themeSeg');
  ui.viewSeg = document.getElementById('viewSeg');
  ui.bellBtn = document.getElementById('bellBtn');
  ui.hudSpeed = document.getElementById('hudSpeed');
  ui.hudRpm = document.getElementById('hudRpm');
  ui.hudClock = document.getElementById('hudClock');
  ui.hudTheme = document.getElementById('hudTheme');
  ui.heroMood = document.getElementById('heroMood');

  refreshThemeUI(currentTheme);
  applySlider(Number(ui.speedRange.value) || 100, false);
  setActiveView('coast');

  ui.pauseBtn.addEventListener('click', togglePlay);
  ui.bellBtn.addEventListener('click', ringBell);
  ui.speedRange.addEventListener('input', () => {
    applySlider(Number(ui.speedRange.value), true);
  });
  ui.themeSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-theme]');
    if (btn) setTheme(btn.dataset.theme);
  });
  ui.viewSeg.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-view]');
    if (btn) setView(btn.dataset.view);
  });

  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    const el = e.target;
    if (el && el.closest && el.closest('input, button, textarea, select')) return;
    if (e.code === 'Space') {
      e.preventDefault();
      togglePlay();
    } else if (e.key === 'b' || e.key === 'B') {
      ringBell();
    } else if (e.key === 't' || e.key === 'T') {
      cycleTheme();
    } else if (e.key === '1') {
      setView('coast');
    } else if (e.key === '2') {
      setView('front');
    } else if (e.key === '3') {
      setView('rear');
    } else if (e.key === '4') {
      setView('close');
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      applySlider(Number(ui.speedRange.value) + (e.shiftKey ? 25 : 10), true);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      applySlider(Number(ui.speedRange.value) - (e.shiftKey ? 25 : 10), true);
    }
  });
}

try {
  boot();
} catch (err) {
  console.error(err);
  window.__showSceneError('场景初始化失败：' + (err && err.message ? err.message : String(err)) + '。请确认浏览器支持 WebGL 2 并已开启硬件加速。');
}
