import * as THREE from 'three';

// Authentic standard FTO scheme (BURP clockwise around White):
// White ↔ Yellow, Gray ↔ Purple, Red ↔ Orange, Green ↔ Blue
const FTO_FACE_COLORS: ReadonlyArray<{ normal: [number, number, number]; color: string }> = [
  { normal: [1, 1, 1], color: '#dfd9cf' },   // White / Warm Ivory (opp Yellow [-1,-1,-1])
  { normal: [-1, -1, -1], color: '#d6ab28' },// Yellow / Rich Gold (opp White [1,1,1])
  { normal: [1, 1, -1], color: '#2158b8' },  // Blue / Cobalt (opp Green [-1,-1,1])
  { normal: [-1, -1, 1], color: '#158259' }, // Green / Deep Emerald (opp Blue [1,1,-1])
  { normal: [1, -1, 1], color: '#bf3434' },  // Red / Competition Crimson (opp Orange [-1,1,-1])
  { normal: [-1, 1, -1], color: '#d06720' }, // Orange / Burnt Orange (opp Red [1,-1,1])
  { normal: [-1, 1, 1], color: '#643bb5' },  // Purple / Royal Violet (opp Gray [1,-1,-1])
  { normal: [1, -1, -1], color: '#788292' }, // Gray / Satin Slate (opp Purple [-1,1,1])
];

function createInsetTriangleGeometry(
  a: THREE.Vector3,
  b: THREE.Vector3,
  c: THREE.Vector3,
  normal: THREE.Vector3,
  insetFactor: number,
  thickness: number,
): THREE.BufferGeometry {
  const centroid = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3);
  const aIn = a.clone().lerp(centroid, insetFactor);
  const bIn = b.clone().lerp(centroid, insetFactor);
  const cIn = c.clone().lerp(centroid, insetFactor);

  // Build local 2D basis in the triangle plane so ExtrudeGeometry gives clean bevels
  const xAxis = new THREE.Vector3().subVectors(bIn, aIn).normalize();
  const yAxis = new THREE.Vector3().crossVectors(normal, xAxis).normalize();

  const to2D = (p: THREE.Vector3) => {
    const rel = new THREE.Vector3().subVectors(p, centroid);
    return new THREE.Vector2(rel.dot(xAxis), rel.dot(yAxis));
  };

  const p0 = to2D(aIn);
  const p1 = to2D(bIn);
  const p2 = to2D(cIn);

  const shape = new THREE.Shape();
  shape.moveTo(p0.x, p0.y);
  shape.lineTo(p1.x, p1.y);
  shape.lineTo(p2.x, p2.y);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.012,
    bevelSegments: 2,
    steps: 1,
  });

  // Transform from local XY plane back to face plane
  const basis = new THREE.Matrix4().makeBasis(xAxis, yAxis, normal);
  geo.applyMatrix4(basis);
  geo.translate(centroid.x, centroid.y, centroid.z);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds an authentic composite 3D Face-Turning Octahedron:
 * - Matte dark machined core with beveled edges
 * - Subtle brushed metallic inner equator frame
 * - 8 faces × 9 equilateral beveled glossy tiles (72 stickers total)
 */
export function buildFtoMesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'fto-assembly';

  const radius = 1.48;

  // 1. Primary dark machined core (deep matte contrast so tiles pop softly)
  const coreGeo = new THREE.OctahedronGeometry(radius * 0.985, 0);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x100b0e,
    roughness: 0.86,
    metalness: 0.12,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  group.add(core);

  // 2. Brushed metallic vertex caps catching the PS5 corner light softly
  const capGeo = new THREE.SphereGeometry(0.105, 16, 16);
  const capMat = new THREE.MeshStandardMaterial({
    color: 0xc99c67,
    roughness: 0.32,
    metalness: 0.84,
  });
  const vertices: [number, number, number][] = [
    [radius, 0, 0],
    [-radius, 0, 0],
    [0, radius, 0],
    [0, -radius, 0],
    [0, 0, radius],
    [0, 0, -radius],
  ];
  for (const [vx, vy, vz] of vertices) {
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(vx * 0.96, vy * 0.96, vz * 0.96);
    group.add(cap);
  }

  // 3. 8 triangular faces, each subdivided into 9 beveled equilateral tiles (1 + 3 + 5)
  const subdivisions = 3;
  for (const face of FTO_FACE_COLORS) {
    const [nx, ny, nz] = face.normal;
    const vTop = new THREE.Vector3(0, ny * radius, 0);
    const vX = new THREE.Vector3(nx * radius, 0, 0);
    const vZ = new THREE.Vector3(0, 0, nz * radius);

    const normal = new THREE.Vector3(nx, ny, nz).normalize();
    // Ensure outward CCW winding
    const triCross = new THREE.Vector3()
      .subVectors(vX, vTop)
      .cross(new THREE.Vector3().subVectors(vZ, vTop));
    const a = triCross.dot(normal) >= 0 ? vTop : vTop;
    const b = triCross.dot(normal) >= 0 ? vX : vZ;
    const c = triCross.dot(normal) >= 0 ? vZ : vX;

    const tileMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(face.color),
      roughness: 0.36,
      metalness: 0.03,
      clearcoat: 0.28,
      clearcoatRoughness: 0.38,
    });

    const lift = normal.clone().multiplyScalar(0.014);

    // Barycentric subdivision for 3×3 triangular lattice
    const pt = (i: number, j: number) => {
      const k = subdivisions - i - j;
      return new THREE.Vector3()
        .addScaledVector(a, i / subdivisions)
        .addScaledVector(b, j / subdivisions)
        .addScaledVector(c, k / subdivisions)
        .add(lift);
    };

    for (let i = 0; i < subdivisions; i++) {
      for (let j = 0; j < subdivisions - i; j++) {
        // Upward sub-triangle
        const upGeo = createInsetTriangleGeometry(
          pt(i, j),
          pt(i + 1, j),
          pt(i, j + 1),
          normal,
          0.11,
          0.036,
        );
        group.add(new THREE.Mesh(upGeo, tileMat));

        // Inverted sub-triangle filling the gap between upward tiles
        if (i + j + 1 < subdivisions) {
          const downGeo = createInsetTriangleGeometry(
            pt(i + 1, j),
            pt(i + 1, j + 1),
            pt(i, j + 1),
            normal,
            0.11,
            0.036,
          );
          group.add(new THREE.Mesh(downGeo, tileMat));
        }
      }
    }
  }

  return group;
}

const CUBE_FACES: ReadonlyArray<{
  dir: [number, number, number];
  up: [number, number, number];
  color: string;
}> = [
  { dir: [0, 1, 0], up: [0, 0, -1], color: '#dfdad0' },  // U Warm Ivory
  { dir: [0, -1, 0], up: [0, 0, 1], color: '#d4ac26' },  // D Rich Gold
  { dir: [0, 0, 1], up: [0, 1, 0], color: '#148056' },   // F Deep Emerald
  { dir: [0, 0, -1], up: [0, 1, 0], color: '#1f56b0' },  // B Cobalt Blue
  { dir: [1, 0, 0], up: [0, 1, 0], color: '#bd3232' },   // R Competition Crimson
  { dir: [-1, 0, 0], up: [0, 1, 0], color: '#cf641e' },  // L Burnt Orange
];

function createRoundedStickerGeometry(size: number, radius: number, depth: number): THREE.BufferGeometry {
  const half = size / 2;
  const r = Math.min(radius, half * 0.45);
  const shape = new THREE.Shape();
  shape.moveTo(-half + r, -half);
  shape.lineTo(half - r, -half);
  shape.quadraticCurveTo(half, -half, half, -half + r);
  shape.lineTo(half, half - r);
  shape.quadraticCurveTo(half, half, half - r, half);
  shape.lineTo(-half + r, half);
  shape.quadraticCurveTo(-half, half, -half, half - r);
  shape.lineTo(-half, -half + r);
  shape.quadraticCurveTo(-half, -half, -half + r, -half);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
    steps: 1,
  });
  geo.center();
  return geo;
}

/**
 * Builds a composite procedural 3x3 speedcube with dark matte internal body
 * and 54 beveled rounded glossy tiles.
 */
export function buildCube3x3Mesh(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'cube-3x3-assembly';

  const bodySize = 1.92;
  const coreGeo = new THREE.BoxGeometry(bodySize, bodySize, bodySize);
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x100b0e,
    roughness: 0.86,
    metalness: 0.12,
  });
  group.add(new THREE.Mesh(coreGeo, coreMat));

  // Shared beveled rounded tile geometry (zero duplication!)
  const tileGeo = createRoundedStickerGeometry(0.54, 0.09, 0.04);
  const cellStep = 0.625;
  const faceDist = bodySize / 2 + 0.015;

  for (const face of CUBE_FACES) {
    const normal = new THREE.Vector3(...face.dir).normalize();
    const up = new THREE.Vector3(...face.up).normalize();
    const right = new THREE.Vector3().crossVectors(up, normal).normalize();

    const tileMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(face.color),
      roughness: 0.35,
      metalness: 0.03,
      clearcoat: 0.28,
      clearcoatRoughness: 0.38,
    });

    const basis = new THREE.Matrix4().makeBasis(right, up, normal);
    const quat = new THREE.Quaternion().setFromRotationMatrix(basis);

    for (let row = -1; row <= 1; row++) {
      for (let col = -1; col <= 1; col++) {
        const mesh = new THREE.Mesh(tileGeo, tileMat);
        mesh.quaternion.copy(quat);
        mesh.position
          .copy(normal)
          .multiplyScalar(faceDist)
          .addScaledVector(right, col * cellStep)
          .addScaledVector(up, row * cellStep);
        group.add(mesh);
      }
    }
  }

  return group;
}

export function disposeGroup(group: THREE.Group): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      if (!seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
}
