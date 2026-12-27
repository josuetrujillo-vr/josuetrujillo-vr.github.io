import * as THREE from '../vendor/three.min.mjs';
import { buildModel } from './models.mjs';
import { random, sampleSegments, samplePortrait } from './filaments.mjs';
import { reveal, smooth } from './timeline.mjs';

const FOV = 26;
const PORTRAIT = 'portrait';

const filamentVertex = `
attribute vec3 aFrom; attribute vec3 aTo; attribute float aSeed;
uniform mat4 uFrom, uTo; uniform float uMix, uTime, uSpread, uSize;
varying float vSeed, vTravel;
void main() {
  float local = clamp(uMix * 1.55 - fract(aSeed * 7.31) * .55, 0., 1.);
  float m = local * local * (3. - 2. * local);
  vec4 world = mix(uFrom * vec4(aFrom, 1.), uTo * vec4(aTo, 1.), m);
  float travel = sin(3.14159 * m);
  float a = aSeed * 40. + uTime * .25;
  world.xyz += vec3(sin(a), cos(a * 1.37), sin(a * .71)) * travel * uSpread * (.35 + fract(aSeed * 13.7));
  vSeed = aSeed; vTravel = travel;
  gl_Position = projectionMatrix * viewMatrix * world;
  gl_PointSize = uSize * (1. + travel * .6);
}`;
const filamentFragment = `
uniform float uAlpha; uniform vec3 uLine, uAccent; varying float vSeed, vTravel;
void main() {
  float hot = step(.86, fract(vSeed * 3.7));
  gl_FragColor = vec4(mix(uLine, uAccent, hot), uAlpha * mix(.55, .26, vTravel) * (1. + hot * .6));
}`;
const portraitVertex = `
varying vec2 vUv; uniform float uGone;
void main() {
  vUv = uv; vec3 p = position;
  p.z = .35 * max(0., 1. - p.x * p.x - p.y * p.y * .6) + uGone * .25 * sin(uv.x * 9. + uv.y * 7.);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;
const portraitFragment = `
varying vec2 vUv; uniform sampler2D uMap; uniform float uGone;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
void main() {
  float light = dot(texture2D(uMap, vUv).rgb, vec3(.333));
  float order = noise(vUv * 26.) * .45 + distance(vUv, vec2(.52, .6)) * .9;
  float edge = 1.25 - uGone * 1.45;
  float keep = 1. - smoothstep(edge - .05, edge, order);
  float rim = smoothstep(edge - .13, edge - .03, order) * keep * step(.001, uGone);
  vec3 color = mix(vec3(1., .985, .955), vec3(1., .53, .35), rim);
  gl_FragColor = vec4(color, light * keep);
}`;

function readPixels(image, size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0, size, size);
  return context.getImageData(0, 0, size, size);
}

/**
 * Draws the models on the page. Units are CSS pixels, so a model can sit exactly
 * on the element that reserves its place. Returns null when WebGL is unavailable.
 */
export function createStage(canvas, { names, portrait, data = {}, compact = false }) {
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' }); } catch { return null; }
  renderer.localClippingEnabled = true;
  renderer.setClearColor(0, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(FOV, 1, 10, 10000);
  scene.add(new THREE.HemisphereLight(0xdfe7f2, 0x14100d, 1.5));
  const key = new THREE.DirectionalLight(0xffffff, 2.6), rim = new THREE.DirectionalLight(0xff8759, 2.4);
  key.position.set(-.5, 1, .9);
  rim.position.set(1, .15, -.5);
  scene.add(key, rim);

  const count = compact ? 2200 : 6500, seeds = new Float32Array(count * 2), rng = random(5);
  for (let i = 0; i < count; i++) seeds[i * 2] = seeds[i * 2 + 1] = rng();
  const targets = new Map(), models = new Map(), attribute = array => new THREE.BufferAttribute(array, 3);

  const picture = new THREE.Group();
  const pictureMaterial = new THREE.ShaderMaterial({ vertexShader: portraitVertex, fragmentShader: portraitFragment,
    transparent: true, depthWrite: false, uniforms: { uMap: { value: null }, uGone: { value: 0 } } });
  if (portrait) {
    const texture = new THREE.Texture(portrait);
    texture.colorSpace = THREE.NoColorSpace;
    texture.needsUpdate = true;
    pictureMaterial.uniforms.uMap.value = texture;
    picture.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2, 40, 40), pictureMaterial));
    targets.set(PORTRAIT, attribute(samplePortrait(readPixels(portrait, 220), count, random(11))));
    models.set(PORTRAIT, { group: picture, fit: [2, 2], tilt: 0, yaw: 0, turn: 0 });
    scene.add(picture);
  }

  function ensure(name) {
    if (!models.has(name)) {
      const model = buildModel(name, data[name]);
      targets.set(name, attribute(sampleSegments(model.edges, count, random(name.length * 31 + 7), .11)));
      models.set(name, model);
      scene.add(model.group);
    }
    return models.get(name);
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
  const filamentMaterial = new THREE.ShaderMaterial({ vertexShader: filamentVertex, fragmentShader: filamentFragment,
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: {
      uFrom: { value: new THREE.Matrix4() }, uTo: { value: new THREE.Matrix4() }, uMix: { value: 0 }, uTime: { value: 0 },
      uSpread: { value: 120 }, uSize: { value: 1.6 }, uAlpha: { value: 0 },
      uLine: { value: new THREE.Color(0xf2eee7).convertLinearToSRGB() }, uAccent: { value: new THREE.Color(0xff8759).convertLinearToSRGB() } } });
  filamentMaterial.uniforms.uLine.value.setRGB(.95, .933, .906);
  filamentMaterial.uniforms.uAccent.value.setRGB(1, .53, .35);
  const filaments = new THREE.Group();
  for (const object of [new THREE.LineSegments(geometry, filamentMaterial), new THREE.Points(geometry, filamentMaterial)]) {
    object.frustumCulled = false;
    filaments.add(object);
  }
  scene.add(filaments);
  let width = 1, height = 1, pair = '', closed = false;

  function resize(w, h, dpr) {
    width = Math.max(1, w); height = Math.max(1, h);
    const ratio = Math.min(dpr || 1, compact ? 1.5 : 2);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.position.z = height / 2 / Math.tan(FOV * Math.PI / 360);
    camera.near = camera.position.z / 20;
    camera.far = camera.position.z * 4;
    camera.updateProjectionMatrix();
    filamentMaterial.uniforms.uSize.value = 1.25 * ratio;
    filamentMaterial.uniforms.uSpread.value = Math.min(width, height) * .16;
  }

  function pose(name, rect, { p, time, active, pointer, shown }) {
    const model = ensure(name), scale = Math.min(rect.width / model.fit[0], rect.height / model.fit[1]);
    const x = rect.left + rect.width / 2 - width / 2, y = height / 2 - rect.top - rect.height / 2 + (model.lift || 0) * scale;
    model.group.position.set(x, y, 0);
    model.group.scale.setScalar(scale);
    model.group.rotation.set(model.tilt + pointer.y * .07, model.yaw + (p - .5) * model.turn + pointer.x * .14 + Math.sin(time * .35) * .035, 0);
    if (name === PORTRAIT) pictureMaterial.uniforms.uGone.value = 1 - shown;
    else {
      const half = model.fit[1] * scale * .62;
      model.plane.constant = y - half + shown * half * 2;
      model.update({ p, t: time, active });
    }
    model.group.visible = shown > .004;
    model.group.updateMatrixWorld(true);
    return model;
  }

  /** frame: { from, to, mix }. rects and progress are keyed by stage name. */
  function render({ frame, rects, progress = {}, time = 0, active = -1, pointer = { x: 0, y: 0 } }) {
    if (closed) return;
    for (const model of models.values()) model.group.visible = false;
    const { from, to } = frame, uniforms = filamentMaterial.uniforms;
    for (const name of new Set([from, to])) {
      pose(name, rects[name], { p: progress[name] ?? .5, time, active, pointer, shown: reveal(name, frame) });
    }
    if (pair !== `${from}>${to}`) {
      geometry.setAttribute('aFrom', targets.get(from));
      geometry.setAttribute('aTo', targets.get(to));
      // Three.js takes the vertex count from "position".
      geometry.setAttribute('position', targets.get(from));
      pair = `${from}>${to}`;
    }
    uniforms.uFrom.value.copy(models.get(from).group.matrixWorld);
    uniforms.uTo.value.copy(models.get(to).group.matrixWorld);
    uniforms.uMix.value = frame.mix;
    uniforms.uTime.value = time;
    uniforms.uAlpha.value = from === to ? 0 : smooth(Math.min(frame.mix / (from === PORTRAIT ? .34 : .14), (1 - frame.mix) / .14));
    filaments.visible = uniforms.uAlpha.value > .001;
    renderer.render(scene, camera);
  }

  function dispose() {
    if (closed) return;
    closed = true;
    for (const [name, model] of models) if (name !== PORTRAIT) model.dispose();
    pictureMaterial.uniforms.uMap.value?.dispose();
    pictureMaterial.dispose();
    geometry.dispose();
    filamentMaterial.dispose();
    renderer.dispose();
  }
  return { resize, render, dispose, prepare: () => names.forEach(name => name !== PORTRAIT && ensure(name)), prepareNext: () => {
    const next = names.find(name => name !== PORTRAIT && !models.has(name));
    if (next) ensure(next);
    return Boolean(next);
  } };
}
