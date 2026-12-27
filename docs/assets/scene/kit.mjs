import * as THREE from '../vendor/three.min.mjs';

export const COLORS = { ink: 0x121519, deep: 0x090a0c, steel: 0x2a2e35, line: 0xf2eee7, accent: 0xff8759, glass: 0x9fb4c8 };

/** Shared look for every model: dark solid faces, light edges and one orange accent. */
export class Kit {
  constructor() {
    this.group = new THREE.Group();
    // Moved by the stage to make the solid model appear from the bottom up.
    this.plane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
    this.materials = new Map();
    this.extra = [];
  }

  face(color = COLORS.ink, options = {}) {
    const key = color + JSON.stringify(options);
    if (!this.materials.has(key)) this.materials.set(key, new THREE.MeshStandardMaterial({
      color, roughness: .5, metalness: .35, flatShading: true, clippingPlanes: [this.plane],
      polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, ...options }));
    return this.materials.get(key);
  }

  stroke(color = COLORS.line, opacity = .6) {
    const key = `line${color}/${opacity}`;
    if (!this.materials.has(key)) this.materials.set(key, new THREE.LineBasicMaterial({
      color, transparent: true, opacity, clippingPlanes: [this.plane] }));
    return this.materials.get(key);
  }

  glow(color = COLORS.accent, opacity = 1) {
    return this.own(new THREE.MeshBasicMaterial({ color, transparent: true, opacity, clippingPlanes: [this.plane] }));
  }

  /** For materials that one part animates by itself. */
  own(material) { this.extra.push(material); return material; }

  add(object, { parent = this.group, at, turn } = {}) {
    if (at) object.position.set(...at);
    if (turn) object.rotation.set(...turn);
    parent.add(object);
    return object;
  }

  solid(geometry, { color, material, edge = COLORS.line, opacity = .6, angle = 24, outline = true, ...place } = {}) {
    const mesh = new THREE.Mesh(geometry, material || this.face(color));
    if (outline) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(geometry, angle), this.stroke(edge, opacity)));
    return this.add(mesh, place);
  }

  box(w, h, d, options) { return this.solid(new THREE.BoxGeometry(w, h, d), options); }
  tube(top, bottom, h, sides, options) { return this.solid(new THREE.CylinderGeometry(top, bottom, h, sides), options); }

  plate(w, h, d, radius, options) {
    const x = -w / 2, y = -h / 2, shape = new THREE.Shape();
    shape.moveTo(x + radius, y).lineTo(x + w - radius, y).quadraticCurveTo(x + w, y, x + w, y + radius)
      .lineTo(x + w, y + h - radius).quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
      .lineTo(x + radius, y + h).quadraticCurveTo(x, y + h, x, y + h - radius)
      .lineTo(x, y + radius).quadraticCurveTo(x, y, x + radius, y);
    const geometry = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 5 });
    geometry.translate(0, 0, -d / 2);
    return this.solid(geometry, options);
  }

  /** points: [[x,y,z], ...] joined in order. */
  path(points, { color = COLORS.line, opacity = .6, ...place } = {}) {
    const values = [];
    for (let i = 1; i < points.length; i++) values.push(...points[i - 1], ...points[i]);
    return this.segments(values, { color, opacity, ...place });
  }

  segments(values, { color = COLORS.line, opacity = .6, ...place } = {}) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(values, 3));
    return this.add(new THREE.LineSegments(geometry, this.stroke(color, opacity)), place);
  }

  circle(radius, options = {}, steps = 48, arc = Math.PI * 2) {
    const points = Array.from({ length: steps + 1 }, (_, i) => [Math.cos(i / steps * arc) * radius, Math.sin(i / steps * arc) * radius, 0]);
    return this.path(points, options);
  }

  /** Every visible edge in the space of the group, for the travelling filaments. */
  edges() {
    this.group.updateMatrixWorld(true);
    const inverse = this.group.matrixWorld.clone().invert(), point = new THREE.Vector3(), out = [];
    this.group.traverse(object => {
      if (!object.isLineSegments || object.userData.skip) return;
      const matrix = inverse.clone().multiply(object.matrixWorld), position = object.geometry.getAttribute('position');
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(matrix);
        out.push(point.x, point.y, point.z);
      }
    });
    return new Float32Array(out);
  }

  dispose() {
    this.group.traverse(object => { object.geometry?.dispose(); object.dispose?.(); });
    for (const material of [...this.materials.values(), ...this.extra]) { material.map?.dispose(); material.dispose(); }
  }
}
