import * as THREE from '../vendor/three.min.mjs';
import { Kit, COLORS } from './kit.mjs';
import { random } from './filaments.mjs';
import { smooth } from './timeline.mjs';

const { accent, steel, deep, glass, line } = COLORS;
const TAU = Math.PI * 2;
const mix = (a, b, t) => a + (b - a) * t;
const fract = value => value - Math.floor(value);
const window01 = (value, from, to) => smooth((value - from) / (to - from));
const helper = new THREE.Object3D();

/* Every builder returns { fit, tilt, yaw, turn, update }.
   fit: size of the model in its own units. lift: vertical shift to centre it. update({ p, t, active }) poses it. */

function pcb(kit) {
  const board = kit.add(new THREE.Group());
  kit.box(2.5, .07, 1.7, { parent: board, color: 0x101714 });
  for (const [x, z] of [[-1.15, -.75], [1.15, -.75], [-1.15, .75], [1.15, .75]]) {
    kit.circle(.045, { parent: board, at: [x, .037, z], turn: [Math.PI / 2, 0, 0], color: accent, opacity: .9 }, 18);
  }
  const chip = (x, z, w, d, legs) => {
    const group = kit.add(new THREE.Group(), { parent: board, at: [x, .09, z] });
    const material = kit.own(new THREE.MeshStandardMaterial({ color: 0x171a1f, emissive: accent, emissiveIntensity: 0,
      roughness: .45, metalness: .4, clippingPlanes: [kit.plane], polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    kit.box(w, .09, d, { parent: group, material, opacity: .85 });
    const pins = [];
    for (let i = 0; i < legs; i++) {
      const u = mix(-.42, .42, i / (legs - 1));
      for (const side of [-1, 1]) {
        pins.push(u * w, -.02, side * d / 2, u * w, -.02, side * (d / 2 + .035), u * w, -.02, side * (d / 2 + .035), u * w, -.05, side * (d / 2 + .05));
        pins.push(side * w / 2, -.02, u * d, side * (w / 2 + .035), -.02, u * d, side * (w / 2 + .035), -.02, u * d, side * (w / 2 + .05), -.05, u * d);
      }
    }
    kit.segments(pins, { parent: group, opacity: .7 });
    kit.circle(.018, { parent: group, at: [-w * .36, .047, -d * .36], turn: [Math.PI / 2, 0, 0], color: accent, opacity: 1 }, 10);
    return { group, material };
  };
  const core = chip(0, 0, .46, .46, 11);
  const spots = [[-.82, -.42, .34, .3], [-.78, .42, .4, .26], [.02, .6, .34, .22], [.8, .4, .36, .34], [.78, -.44, .42, .26]];
  const modules = spots.map(([x, z, w, d]) => chip(x, z, w, d, 7));
  const traces = spots.map(([x, z], index) => {
    const lanes = [];
    for (let lane = -2; lane <= 2; lane++) {
      const o = lane * .028, bend = Math.min(Math.abs(x), Math.abs(z)) * .75;
      const start = [0, .038, o], knee = [x - Math.sign(x) * bend, .038, o], end = [x, .038, z + o];
      const points = index === 2 ? [[o, .038, 0], [o, .038, .3], [x + o, .038, z]] : [start, knee, [knee[0] + Math.sign(x) * bend * .6, .038, z * .8 + o], end];
      kit.path(points, { parent: board, color: lane ? line : accent, opacity: lane ? .28 : .75 });
      if (!lane) lanes.push(...points.map(point => new THREE.Vector3(...point)));
    }
    return polyline(lanes);
  });
  const guides = modules.map(({ group }, i) => {
    const [, , w, d] = spots[i], points = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) points.push(sx * w / 2, -.05, sz * d / 2, sx * w / 2, -1, sz * d / 2);
    const guide = kit.segments(points, { parent: group, color: accent, opacity: .5 });
    guide.userData.skip = true;
    return guide;
  });
  const pulses = traces.map(() => [0, .5].map(() => kit.solid(new THREE.SphereGeometry(.02, 8, 6), { parent: board, material: kit.glow(), outline: false })));
  kit.box(.26, .11, .2, { parent: board, at: [-1.17, .08, 0], color: steel });
  for (let i = 0; i < 10; i++) for (const row of [0, 1]) kit.box(.035, .16, .035, { parent: board, at: [-.3 + i * .075, .1, -.72 + row * .075], color: steel, opacity: .45 });
  for (const [x, z] of [[.38, -.32], [.38, .3], [-.36, .3], [-.38, -.3]]) kit.tube(.045, .045, .12, 16, { parent: board, at: [x, .09, z], color: steel });
  for (let i = 0; i < 9; i++) kit.box(.07, .03, .035, { parent: board, at: [1.12, .05, -.42 + i * .1], color: steel, opacity: .45 });
  return { fit: [3.15, 2.5], tilt: .82, yaw: -.35, turn: .7, update({ p, t, active = -1 }) {
    const open = Math.sin(Math.PI * window01(p, .02, .98)) ** .6;
    core.group.position.y = .09 + open * .16;
    core.material.emissiveIntensity = .03 + .03 * Math.sin(t * 2);
    modules.forEach(({ group, material }, i) => {
      const on = i === active, lift = .09 + open * (on ? .5 : .14);
      group.position.y += (lift - group.position.y) * (t ? .12 : 1);
      material.emissiveIntensity += ((on ? .85 : 0) - material.emissiveIntensity) * (t ? .12 : 1);
      guides[i].scale.y = Math.max(.001, group.position.y - .04);
      guides[i].visible = group.position.y > .16;
      pulses[i].forEach((pulse, n) => {
        pulse.position.copy(traces[i](fract(t * (on ? .55 : .22) + n * .5 + i * .17)));
        pulse.scale.setScalar(on ? 1.5 : .9);
      });
    });
  } };
}

function polyline(points) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++) lengths.push(lengths[i - 1] + points[i].distanceTo(points[i - 1]));
  const total = lengths.at(-1), out = new THREE.Vector3();
  return t => {
    const at = Math.max(0, Math.min(1, t)) * total;
    let i = 1;
    while (i < points.length - 1 && lengths[i] < at) i++;
    return out.lerpVectors(points[i - 1], points[i], (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1));
  };
}

function bus(kit) {
  const rng = random(20), vehicle = kit.add(new THREE.Group(), { at: [0, .02, 0] });
  kit.plate(2.1, .74, .64, .13, { parent: vehicle, at: [0, .12, 0], color: 0x181b20, angle: 40 });
  const windows = kit.face(0x2b3643, { emissive: 0x6f8aa5, emissiveIntensity: .35 });
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) if (side < 0 || i % 4 !== 3) kit.box(.3, .27, .02, { parent: vehicle, at: [-.8 + i * .345, .25, side * .325], material: windows });
    kit.box(2.08, .035, .02, { parent: vehicle, at: [0, -.02, side * .325], material: kit.face(accent, { emissive: accent, emissiveIntensity: .7 }), edge: accent });
  }
  for (const x of [.85, .235]) for (const half of [-1, 1]) kit.box(.12, .5, .025, { parent: vehicle, at: [x + half * .062, .1, .33], color: deep });
  kit.box(.02, .36, .54, { parent: vehicle, at: [1.055, .2, 0], material: windows });
  kit.box(.025, .09, .44, { parent: vehicle, at: [1.06, .43, 0], material: kit.face(accent, { emissive: accent, emissiveIntensity: .9 }), edge: accent });
  kit.box(.7, .1, .42, { parent: vehicle, at: [-.3, .54, 0], color: steel });
  for (const z of [-.23, .23]) kit.solid(new THREE.SphereGeometry(.045, 10, 8), { parent: vehicle, at: [1.05, -.12, z], material: kit.glow(0xffe2c4), outline: false });
  const wheels = [];
  for (const x of [-.66, .62]) for (const z of [-.29, .29]) {
    const wheel = kit.add(new THREE.Group(), { parent: vehicle, at: [x, -.28, z] });
    kit.tube(.165, .165, .1, 24, { parent: wheel, turn: [Math.PI / 2, 0, 0], color: deep });
    for (let i = 0; i < 5; i++) kit.path([[0, 0, Math.sign(z) * .052], [Math.cos(i / 5 * TAU) * .12, Math.sin(i / 5 * TAU) * .12, Math.sign(z) * .052]], { parent: wheel, color: accent, opacity: .9 });
    wheels.push(wheel);
  }
  for (const z of [-.62, .62]) kit.path([[-1.6, -.43, z], [1.6, -.43, z]], { opacity: .5 });
  const dashes = Array.from({ length: 8 }, () => kit.box(.22, .008, .03, { at: [0, -.43, .47], color: steel, opacity: .8 }));
  const skyline = Array.from({ length: 11 }, () => {
    const h = .3 + rng() * .75;
    return kit.box(.24 + rng() * .1, h, .2, { at: [0, -.43 + h / 2, -.95], color: deep, opacity: .28 });
  });
  const stop = kit.add(new THREE.Group(), { at: [0, -.43, .8] });
  kit.tube(.012, .012, .8, 6, { parent: stop, at: [0, .4, 0], color: steel });
  kit.plate(.24, .24, .02, .05, { parent: stop, at: [0, .86, 0], material: kit.face(accent, { emissive: accent, emissiveIntensity: .4 }) });
  return { fit: [3.3, 2.1], tilt: .24, yaw: -.62, turn: .75, update({ p, t }) {
    const road = p * 5 + t * .55;
    vehicle.position.x = mix(-.3, .3, p);
    vehicle.position.y = .02 + Math.sin(t * 9) * .004;
    wheels.forEach(wheel => { wheel.rotation.z = -road / .165; });
    dashes.forEach((dash, i) => { dash.position.x = 1.6 - fract(i / 8 + road / 3.2) * 3.2; });
    skyline.forEach((building, i) => { building.position.x = 1.55 - fract(i / 11 + road / 14) * 3.1; });
    stop.position.x = 1.55 - fract(.2 + road / 6) * 3.1;
  } };
}

function tv(kit) {
  kit.box(1.9, 1.1, .07, { at: [.15, .18, -.2], color: 0x14171b, opacity: .85 });
  const screen = kit.own(new THREE.MeshStandardMaterial({ color: 0x0b0d10, emissive: accent, emissiveIntensity: 0, roughness: .2, metalness: .1, clippingPlanes: [kit.plane] }));
  kit.box(1.78, .98, .01, { at: [.15, .18, -.16], material: screen, opacity: .35 });
  for (const x of [-.45, .75]) kit.path([[x, -.37, -.2], [x - .1, -.52, .02], [x, -.37, -.2], [x + .1, -.52, -.42]], { opacity: .9 });
  kit.box(2.5, .05, .75, { at: [.05, -.56, -.15], color: steel, opacity: .4 });
  const phone = kit.add(new THREE.Group(), { at: [-.95, -.2, .5], turn: [-.12, .5, .08] });
  kit.plate(.36, .7, .04, .05, { parent: phone, color: 0x1b1f25, opacity: .9 });
  kit.plate(.31, .6, .005, .03, { parent: phone, at: [0, 0, .025], color: deep, edge: accent, opacity: .7 });
  const picture = kit.add(new THREE.Group());
  const frame = kit.path([[-.5, -.28, 0], [.5, -.28, 0], [.5, .28, 0], [-.5, .28, 0], [-.5, -.28, 0]], { parent: picture, color: accent, opacity: 1 });
  frame.userData.skip = true;
  const shape = new THREE.Shape();
  shape.moveTo(-.09, -.12).lineTo(.13, 0).lineTo(-.09, .12).lineTo(-.09, -.12);
  kit.solid(new THREE.ShapeGeometry(shape), { parent: picture, material: kit.glow(), outline: false });
  const waves = [0, 1, 2, 3].map(() => {
    const material = kit.glow(accent, .8);
    return { material, mesh: kit.solid(new THREE.TorusGeometry(.3, .006, 6, 28, 1.3), { material, outline: false, at: [-.85, .1, .42], turn: [0, .35, -.35] }) };
  });
  const bars = Array.from({ length: 13 }, (_, i) => kit.box(.055, 1, .02, { at: [-.4 + i * .092, 0, -.14], material: kit.glow(accent, .85), outline: false }));
  const from = new THREE.Vector3(-.92, -.2, .55), to = new THREE.Vector3(.15, .24, -.13);
  return { fit: [2.9, 1.9], tilt: .12, yaw: -.18, turn: .8, update({ p, t }) {
    const sent = window01(p, .22, .52);
    picture.position.lerpVectors(from, to, sent);
    picture.position.y += Math.sin(Math.PI * sent) * .25;
    picture.scale.setScalar(mix(.28, 1.25, sent));
    picture.rotation.y = mix(.5, 0, sent);
    screen.emissiveIntensity = .1 * window01(p, .45, .6);
    waves.forEach(({ mesh, material }, i) => {
      const life = fract(t * .5 + i / 4);
      mesh.scale.setScalar(.4 + life * 2.6);
      material.opacity = (1 - life) * .8;
    });
    const level = window01(p, .48, .62);
    bars.forEach((bar, i) => {
      const height = level * (.03 + .09 * Math.abs(Math.sin(t * 2.4 + i * 1.3) * Math.cos(t * 1.1 + i * .7)));
      bar.scale.y = Math.max(.001, height);
      bar.position.y = -.26 + height / 2;
    });
  } };
}

// QR code for https://josuetrujillo-vr.github.io/ (one row per string).
const QR = '11111110110000011001101111111 10000010000000110010001000001 10111010100111110001101011101 10111010110100000101001011101 10111010111101000111101011101 10000010010010100101101000001 11111110101010101010101111111 00000000010101111101000000000 11110010100001111100010011101 00101000010000000111111110001 01011011100000101010110000110 11011100000111110001111100001 11101111010100000101000101100 00101000001101011101011000111 10000110000010100111011110111 01011101111011010000110010010 01011110110100010011110011010 00001001000011010100110101110 10011110100110010010110100100 00100000000010011110101010100 01000011100111011110111111100 00000000110011100000100011111 11111110010111000111101011010 10000010011000011000100011010 10111010011010110100111110110 10111010101110111000010111001 10111010101101000001110100101 10000010110100111010100001010 11111110110010101011110110010'.split(' ');

function kiosk(kit) {
  kit.tube(.46, .52, .07, 32, { at: [0, -1.02, 0], color: steel });
  kit.box(.16, 1.05, .1, { at: [0, -.5, -.06], color: 0x181b20 });
  const tablet = kit.add(new THREE.Group(), { at: [0, .3, .05], turn: [-.2, 0, 0] });
  kit.plate(1.12, 1.4, .08, .08, { parent: tablet, color: 0x15181c, opacity: .9 });
  kit.plate(1.02, 1.28, .01, .04, { parent: tablet, at: [0, 0, .042], color: deep, opacity: .3 });
  const size = QR.length, step = .82 / size, cells = [];
  QR.forEach((row, y) => [...row].forEach((cell, x) => { if (cell === '1') cells.push([(x - size / 2 + .5) * step, (size / 2 - y - .5) * step + .1]); }));
  const modules = new THREE.InstancedMesh(new THREE.BoxGeometry(step * .92, step * .92, .03), kit.face(0xf2eee7, { emissive: 0xf2eee7, emissiveIntensity: .35 }), cells.length);
  kit.add(modules, { parent: tablet, at: [0, 0, .06] });
  modules.frustumCulled = false;
  const outline = [];
  const square = (x, y, s) => outline.push(x - s, y - s, .06, x + s, y - s, .06, x + s, y - s, .06, x + s, y + s, .06, x + s, y + s, .06, x - s, y + s, .06, x - s, y + s, .06, x - s, y - s, .06);
  square(0, .1, .46);
  for (const [sx, sy] of [[-1, 1], [1, 1], [-1, -1]]) square(sx * (.41 - 3.5 * step), .1 + sy * (.41 - 3.5 * step), 3.6 * step);
  kit.segments(outline, { parent: tablet, color: accent, opacity: .8 });
  const beam = kit.box(.98, .012, .012, { parent: tablet, material: kit.glow(), outline: false });
  const phone = kit.add(new THREE.Group());
  kit.plate(.34, .66, .04, .05, { parent: phone, color: 0x1b1f25, opacity: .9 });
  kit.plate(.29, .57, .005, .03, { parent: phone, at: [0, 0, .024], color: deep, edge: accent, opacity: .7 });
  const badge = kit.add(new THREE.Group(), { parent: phone, at: [0, 0, .04] });
  kit.circle(.1, { parent: badge, color: accent, opacity: 1 }, 32);
  kit.path([[-.045, 0, 0], [-.01, -.035, 0], [.05, .04, 0]], { parent: badge, color: accent, opacity: 1 });
  return { fit: [2.3, 2.5], tilt: .08, yaw: .3, turn: .9, update({ p, t }) {
    const built = window01(p, .08, .42);
    cells.forEach(([x, y], i) => {
      const wave = smooth(built * 2 - (x + .41) / .82), flip = .5 + .5 * Math.sin(t * 1.4 - x * 5 + y * 3);
      helper.position.set(x, y, (1 - wave) * .6);
      helper.rotation.set(0, (1 - wave) * 3, 0);
      helper.scale.set(wave || .001, wave || .001, .5 + flip * 1.3);
      helper.updateMatrix();
      modules.setMatrixAt(i, helper.matrix);
    });
    modules.instanceMatrix.needsUpdate = true;
    beam.position.set(0, .1 + Math.sin(t * 1.6) * .42, .1);
    const near = window01(p, .3, .56);
    phone.position.set(mix(1.05, .62, near), mix(-.55, -.18, near), mix(.3, .6, near));
    phone.rotation.set(-.15, mix(-.9, -.45, near), -.12);
    badge.scale.setScalar(.001 + window01(p, .52, .62));
  } };
}

function terrarium(kit) {
  const rng = random(4), height = (x, z) => .13 * Math.sin(x * 3.1 + .6) * Math.cos(z * 3.4) + .08 * Math.sin(x * 6 + z * 4) + .1 * Math.max(0, x);
  kit.box(2.15, .1, 1.35, { at: [0, -.8, 0], color: steel });
  kit.box(2, .2, 1.2, { at: [0, -.65, 0], color: 0x17130f, opacity: .4 });
  const ground = new THREE.PlaneGeometry(1.98, 1.18, 18, 11).rotateX(-Math.PI / 2), position = ground.getAttribute('position');
  for (let i = 0; i < position.count; i++) position.setY(i, height(position.getX(i), position.getZ(i)));
  ground.computeVertexNormals();
  kit.solid(ground, { at: [0, -.48, 0], material: kit.face(0x1d2620, { side: THREE.DoubleSide }), angle: 4, opacity: .22 });
  const pane = kit.own(new THREE.MeshStandardMaterial({ color: glass, transparent: true, opacity: .06, roughness: .05, metalness: .2, depthWrite: false, side: THREE.DoubleSide, clippingPlanes: [kit.plane] }));
  kit.box(2, 1.5, 1.2, { at: [0, .02, 0], material: pane, opacity: .95 }).renderOrder = 2;
  kit.box(2.08, .06, 1.28, { at: [0, .8, 0], color: steel });
  const place = (x, z) => [x, -.48 + height(x, z), z];
  const trees = Array.from({ length: 15 }, (_, i) => {
    const x = mix(-.88, .1, rng()), z = mix(-.5, .5, rng()), tree = kit.add(new THREE.Group(), { at: place(x, z) }), s = .7 + rng() * .7;
    kit.tube(.012, .018, .1 * s, 5, { parent: tree, at: [0, .05 * s, 0], color: steel, opacity: .3 });
    for (let n = 0; n < 3; n++) kit.tube(0, (.1 - n * .022) * s, .14 * s, 7, { parent: tree, at: [0, (.14 + n * .085) * s, 0], color: 0x24342a, opacity: .45 });
    return { tree, delay: i / 15 };
  });
  const lights = kit.own(new THREE.MeshBasicMaterial({ color: accent, clippingPlanes: [kit.plane] }));
  const houses = Array.from({ length: 6 }, (_, i) => {
    const x = .3 + (i % 3) * .24 + rng() * .05, z = -.3 + Math.floor(i / 3) * .45 + rng() * .12, house = kit.add(new THREE.Group(), { at: place(x, z), turn: [0, rng() - .5, 0] });
    kit.box(.13, .11, .12, { parent: house, at: [0, .05, 0], color: 0x22252b });
    kit.tube(0, .115, .1, 4, { parent: house, at: [0, .155, 0], turn: [0, Math.PI / 4, 0], color: 0x3a2119, edge: accent, opacity: .8 });
    kit.box(.03, .035, .005, { parent: house, at: [0, .055, .062], material: lights, outline: false });
    return house;
  });
  const people = Array.from({ length: 7 }, () => kit.solid(new THREE.SphereGeometry(.018, 8, 6), { material: kit.glow(line), outline: false }));
  const sun = kit.solid(new THREE.IcosahedronGeometry(.09, 1), { material: kit.glow(), outline: false });
  const orbit = kit.circle(.98, { at: [0, -.35, 0], color: accent, opacity: .3 }, 40, Math.PI);
  orbit.scale.y = .95;
  return { fit: [2.75, 2.4], lift: .09, tilt: .22, yaw: -.5, turn: .95, update({ p, t }) {
    const grown = window01(p, .1, .6);
    trees.forEach(({ tree, delay }) => { tree.scale.setScalar(.05 + .95 * smooth(grown * 1.8 - delay * .8)); tree.rotation.z = Math.sin(t * 1.1 + delay * 9) * .035; });
    houses.forEach((house, i) => { house.scale.setScalar(.05 + .95 * smooth(grown * 2.2 - .5 - i * .12)); });
    people.forEach((person, i) => {
      const a = t * (.25 + i * .04) + i * 1.7, x = .45 + Math.cos(a) * (.2 + i * .035), z = Math.sin(a * 1.3) * .4;
      person.position.set(x, -.455 + height(x, z) + Math.abs(Math.sin(t * 5 + i)) * .02, z);
    });
    const angle = Math.PI * (1 - fract(p * .9 + t * .02));
    sun.position.set(Math.cos(angle) * .9, -.35 + Math.sin(angle) * .93, 0);
    sun.rotation.y = t * .5;
  } };
}

// The sample image of the project in 36 x 36 gray levels (one row per string).
const PICTURE = 'dd5344339edddddddddddddddddd966535ab ee94555538eeedddddddddddddd9666437dd eeb67666648deedddddddddded96776549dc eed667666547bdeedddddeedc96776555bdc eee85677655569bdeedddc99a88876545cdc eefa4577666558a9bcbba856778876658dcb eeec78887667576698897645667777658ccc deee96787777763677967455666665544acc eeee95678887884964647346776655554adb deee97789899983a54338748887775555cdb eeeeb8589989a73b54229739a89986569dcb eeefc99abbbbc83b53248629babaa987accb eeeedcccdda66768745753475479abb99bcb deedccccd932017977761450001476688abb ddecbba8a867224d99864a200347952258bb ddcaa9536b56044acba58913045c974116bb deb8732447844528edd895032486344323ab ddb7326743587734deec811579434332029b ddc8567654346b54cdeb602a96444333118b ddd7666775565589bdda435765532234339a ddd6356654568adc988737bb843223420599 cdc856521358bced534229cc953200121599 bbb96433457cdcdfc4327cbaa73220012578 aaaa877667aedcdefa06ccbab96444334678 aaaa997657bddcddc938bbba997554444677 9a99998889accbbb95169999986655445666 99999999889aba9853335777776665555666 99999a999899887667665444466565555566 9999a9998999877898777544345655565566 999b99988889988777665433334555556566 99bca9999888898643332223333454555545 99bbaa999889888754223323334555465555 9abbba999998888655423333345545545565 9baab99a9aaa887556633445544445545565 9abaaaa988aba87667743456665543454555 9abb99aa8877997677654556666542354444'.split(' ');

function diffusion(kit) {
  const rng = random(21), size = PICTURE.length, step = 1.5 / size, top = .32;
  kit.plate(1.72, 1.72, .07, .06, { at: [0, top, -.06], color: 0x15181c, opacity: .9 });
  kit.path([[-.78, top - .78, 0], [.78, top - .78, 0], [.78, top + .78, 0], [-.78, top + .78, 0], [-.78, top - .78, 0]], { color: accent, opacity: .8 });
  const cells = [];
  for (let row = 0; row < size; row++) for (let column = 0; column < size; column++) {
    const gray = .12 + rng() * .75, light = (parseInt(PICTURE[size - 1 - row][column], 16) / 15) ** 1.7;
    const u = (column + .5) / size, v = 1 - (row + .5) / size, eye = Math.min(Math.hypot(u - .345, v - .42), Math.hypot(u - .672, v - .405)) < .062;
    cells.push({ x: (column + .5) * step - .75, y: (row + .5) * step - .75 + top, final: eye && light > .03 ? new THREE.Color(accent).multiplyScalar(.45 + light * 1.6) : new THREE.Color(light, light * .97, light * .92),
      noise: rng() < .16 ? new THREE.Color(accent) : new THREE.Color(gray, gray, gray * .97), order: rng(), drift: rng() - .3, phase: rng() * TAU });
  }
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(step * .9, step * .9, .04), kit.own(new THREE.MeshBasicMaterial({ clippingPlanes: [kit.plane] })), cells.length);
  mesh.frustumCulled = false;
  kit.add(mesh);
  const chip = kit.add(new THREE.Group(), { at: [0, -.98, .3] });
  kit.box(1.15, .05, .8, { parent: chip, color: 0x101714 });
  kit.box(.6, .1, .5, { parent: chip, at: [0, .08, 0], color: 0x1b1f25, opacity: .9 });
  const core = kit.own(new THREE.MeshStandardMaterial({ color: 0x3a1a10, emissive: accent, emissiveIntensity: .5, clippingPlanes: [kit.plane] }));
  kit.box(.34, .03, .28, { parent: chip, at: [0, .145, 0], material: core, edge: accent });
  const pins = [];
  for (let i = 0; i < 14; i++) for (const side of [-1, 1]) { const x = -.27 + i * .0415; pins.push(x, .03, side * .25, x, .03, side * .34); }
  kit.segments(pins, { parent: chip, opacity: .6 });
  const wires = [-.36, -.18, 0, .18, .36].map(x => {
    const points = [[x * .35, -.83, .3], [x, -.7, .1], [x, top - .8, 0]];
    kit.path(points, { color: accent, opacity: .5 });
    return { run: polyline(points.map(point => new THREE.Vector3(...point))), dot: kit.solid(new THREE.SphereGeometry(.018, 8, 6), { material: kit.glow(), outline: false }) };
  });
  const color = new THREE.Color();
  return { fit: [2.5, 2.55], tilt: .14, yaw: -.42, turn: .9, update({ p, t }) {
    const clean = window01(p, .14, .56);
    cells.forEach((cell, i) => {
      const done = smooth(clean * 1.9 - cell.order * .9), left = 1 - done;
      helper.position.set(cell.x, cell.y, left * (cell.drift * .75 + Math.sin(t * 1.6 + cell.phase) * .05));
      helper.rotation.set(0, 0, 0);
      helper.scale.setScalar(1 - left * .35);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
      color.copy(cell.noise).multiplyScalar(.75 + .25 * Math.sin(t * 5 + cell.phase)).lerp(cell.final, done);
      mesh.setColorAt(i, color);
    });
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
    core.emissiveIntensity = .45 + .35 * Math.sin(t * 3) * (1 - clean * .6);
    wires.forEach(({ run, dot }, i) => { dot.position.copy(run(fract(t * .5 + i * .23))); });
  } };
}

function radio(kit) {
  kit.plate(2.1, 1.1, .5, .12, { at: [0, -.15, 0], color: 0x181b20, angle: 40, opacity: .8 });
  kit.plate(1.98, .98, .02, .08, { at: [0, -.15, .255], color: 0x101215, opacity: .3 });
  const speaker = kit.add(new THREE.Group(), { at: [-.52, -.15, .27] });
  kit.tube(.4, .4, .03, 40, { parent: speaker, turn: [Math.PI / 2, 0, 0], color: deep });
  const rings = [.34, .28, .22, .16, .1].map(radius => kit.circle(radius, { parent: speaker, at: [0, 0, .02], opacity: .5 }, 40));
  kit.solid(new THREE.SphereGeometry(.07, 16, 10), { parent: speaker, at: [0, 0, .01], color: steel, outline: false });
  kit.box(.95, .3, .03, { at: [.45, .1, .265], material: kit.face(0x1b1410, { emissive: accent, emissiveIntensity: .16 }), edge: accent });
  const ticks = [];
  for (let i = 0; i <= 40; i++) { const x = .03 + i * .021, h = i % 5 ? .04 : .09; ticks.push(x, .19, .285, x, .19 - h, .285); }
  kit.segments(ticks, { opacity: .8 });
  const needle = kit.box(.014, .27, .012, { material: kit.glow(), outline: false });
  const knobs = [.16, .74].map(x => {
    const knob = kit.add(new THREE.Group(), { at: [x, -.36, .3] });
    kit.tube(.13, .14, .1, 24, { parent: knob, turn: [Math.PI / 2, 0, 0], color: steel });
    kit.path([[0, .02, .055], [0, .12, .055]], { parent: knob, color: accent, opacity: 1 });
    return knob;
  });
  for (let i = 0; i < 3; i++) kit.box(.06, .06, .04, { at: [.36 + i * .09, -.36, .28], color: steel });
  kit.path([[-.8, .4, 0], [-.8, .58, 0], [.55, .58, 0], [.55, .4, 0]], { opacity: .8 });
  const antenna = kit.add(new THREE.Group(), { at: [.85, .4, -.1], turn: [0, 0, -.28] });
  kit.tube(.009, .014, .8, 6, { parent: antenna, at: [0, .4, 0], color: steel });
  kit.solid(new THREE.SphereGeometry(.028, 10, 8), { parent: antenna, at: [0, .82, 0], material: kit.glow(), outline: false });
  const waves = [0, 1, 2].map(() => { const material = kit.glow(accent, .7); return { material, mesh: kit.solid(new THREE.TorusGeometry(.2, .005, 6, 40), { parent: antenna, at: [0, .82, 0], material, outline: false }) }; });
  const sign = kit.own(new THREE.MeshStandardMaterial({ color: 0x3a1a10, emissive: accent, emissiveIntensity: 1, clippingPlanes: [kit.plane] }));
  kit.box(.62, .2, .08, { at: [-.12, .685, 0], material: sign, edge: accent, opacity: 1 });
  return { fit: [2.95, 2.75], lift: -.28, tilt: .12, yaw: -.4, turn: .85, update({ p, t }) {
    const tuned = smooth(p) * .7 + .15 + Math.sin(t * .7) * .02;
    needle.position.set(.03 + tuned * .84, .1, .295);
    knobs[0].rotation.z = -tuned * 9;
    knobs[1].rotation.z = Math.sin(t * .4) * .5;
    rings.forEach((circle, i) => { circle.position.z = .02 + Math.sin(t * 14 + i * .8) * .006 * (1 + Math.sin(t * 1.7)); });
    waves.forEach(({ mesh, material }, i) => { const life = fract(t * .4 + i / 3); mesh.scale.setScalar(.3 + life * 2.2); material.opacity = (1 - life) * .7; });
    sign.emissiveIntensity = Math.sin(t * 23) * Math.sin(t * 3.1) > .82 ? .25 : 1;
  } };
}

export const LEVELS = [0x23262b, 0x6b3a28, 0xa35437, 0xd57048, 0xff8759];

function city(kit, { days = [] } = {}) {
  const first = days.length ? new Date(`${days[0].date}T00:00:00Z`).getUTCDay() : 0, step = .1;
  const weeks = Math.max(1, Math.ceil((days.length + first) / 7)), top = Math.max(1, ...days.map(day => day.count));
  const bars = days.map((day, i) => ({ week: Math.floor((i + first) / 7), row: (i + first) % 7, h: day.count ? .08 + 1.05 * Math.sqrt(day.count / top) : .018, level: day.level }));
  const x = week => (week - (weeks - 1) / 2) * step, z = row => (row - 3) * step;
  kit.box(weeks * step + .12, .05, 7 * step + .12, { at: [0, -.45, 0], color: 0x0f1114 });
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(step * .8, 1, step * .8), kit.face(0xffffff, { roughness: .6, metalness: .1 }), Math.max(1, bars.length));
  mesh.count = bars.length;
  mesh.frustumCulled = false;
  bars.forEach((bar, i) => mesh.setColorAt(i, new THREE.Color(LEVELS[bar.level])));
  kit.add(mesh);
  const outline = [], s = step * .4;
  for (const { week, row, h } of bars) {
    if (h < .05) continue;
    const cx = x(week), cz = z(row), y = -.425 + h, c = [[cx - s, cz - s], [cx + s, cz - s], [cx + s, cz + s], [cx - s, cz + s]];
    c.forEach(([ax, az], i) => { const [bx, bz] = c[(i + 1) % 4]; outline.push(ax, y, az, bx, y, bz, ax, -.425, az, ax, y, az); });
  }
  const lines = kit.segments(outline, { color: line, opacity: .3 });
  return { fit: [weeks * step + .4, 2.2], tilt: .5, yaw: -.12, turn: .5, update({ p, t }) {
    const risen = window01(p, .08, .5);
    bars.forEach((bar, i) => {
      const grow = smooth(risen * 2 - bar.week / weeks), h = Math.max(.004, bar.h * grow);
      helper.position.set(x(bar.week), -.425 + h / 2, z(bar.row));
      helper.rotation.set(0, 0, 0);
      helper.scale.set(1, h, 1);
      helper.updateMatrix();
      mesh.setMatrixAt(i, helper.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    lines.visible = risen > .98 || !t;
  } };
}

function climb(kit) {
  const count = 5, spot = u => new THREE.Vector3(Math.cos(u * 4.4 + .4) * .62, -1.05 + u * 2.05, Math.sin(u * 4.4 + .4) * .62);
  const steps = Array.from({ length: count }, (_, i) => {
    const last = i === count - 1, step = kit.add(new THREE.Group(), { at: spot(i / (count - 1)).toArray() });
    kit.tube(.3, .26, .1, 6, { parent: step, at: [0, -.07, 0], color: last ? 0x3a2119 : 0x1a1d22, edge: last ? accent : line, opacity: .85 });
    kit.path([[0, -.12, 0], [0, -.34, 0]], { parent: step, opacity: .35 });
    return step;
  });
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 30 }, (_, i) => spot(i / 29)));
  kit.path(curve.getPoints(120).map(point => point.toArray()), { color: accent, opacity: .55 });
  const marker = kit.solid(new THREE.IcosahedronGeometry(.075, 1), { material: kit.glow(), outline: false });
  return { fit: [2.1, 2.75], tilt: .3, yaw: .2, turn: 1.6, update({ p, t }) {
    const u = window01(p, .12, .88);
    marker.position.copy(curve.getPoint(u));
    marker.position.y += .1 + Math.abs(Math.sin(t * 3)) * .03;
    marker.rotation.y = t;
    steps.forEach((step, i) => { step.scale.setScalar(.75 + .25 * smooth((u - i / (count - 1) + .12) / .12)); });
  } };
}

function signature(kit) {
  const letter = (build, x) => {
    const shape = new THREE.Shape();
    build(shape);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: .3, bevelEnabled: false, curveSegments: 14 });
    geometry.translate(0, 0, -.15);
    return kit.solid(geometry, { at: [x, 0, 0], color: 0x1a1d22, opacity: .95, angle: 30 });
  };
  const j = letter(s => { s.moveTo(.12, .75).lineTo(.4, .75).lineTo(.4, -.35).absarc(0, -.35, .4, 0, -Math.PI, true).lineTo(-.12, -.35).absarc(0, -.35, .12, -Math.PI, 0, false).lineTo(.12, .75); }, -.62);
  const t = letter(s => { s.moveTo(-.55, .75).lineTo(.55, .75).lineTo(.55, .47).lineTo(.14, .47).lineTo(.14, -.75).lineTo(-.14, -.75).lineTo(-.14, .47).lineTo(-.55, .47).lineTo(-.55, .75); }, .55);
  const ring = kit.circle(1.3, { turn: [Math.PI / 2 - .25, .2, 0], color: accent, opacity: .8 }, 90);
  const moon = kit.solid(new THREE.SphereGeometry(.05, 14, 10), { parent: ring, material: kit.glow(), outline: false });
  return { fit: [2.9, 2.1], tilt: .08, yaw: -.35, turn: .9, update({ p, t: time }) {
    const close = window01(p, .05, .5);
    j.rotation.y = (1 - close) * -1.6;
    t.rotation.y = (1 - close) * 1.6;
    moon.position.set(Math.cos(time * .7) * 1.3, Math.sin(time * .7) * 1.3, 0);
  } };
}

const BUILDERS = { pcb, bus, tv, kiosk, terrarium, diffusion, radio, city, climb, signature };

export function buildModel(name, data) {
  const kit = new Kit(), model = BUILDERS[name](kit, data);
  model.update({ p: .5, t: 0, active: -1 });
  return Object.assign(model, { group: kit.group, plane: kit.plane, edges: kit.edges(), dispose: () => kit.dispose() });
}
