/**
 * Voxel — the shared voxel builder and cavern-cell geometry.
 *
 * Purpose
 *   One source for voxel and block shapes and sizes, so the characters, the cavern (view.ts) and
 *   How to play's dioramas (props.ts) are built alike.
 *
 * Operations
 *   - voxelFaces(boxes): fills a voxel grid from boxes (later boxes paint over earlier ones)
 *     and returns only the faces exposed to air, split into lit and glowing sets. Each voxel
 *     gets a small brightness jitter so the cubes read individually. Pure, no DOM.
 *   - voxelPart(boxes, offset, at, extra): a voxel part hung from a joint, as at most two meshes
 *     (lit + glow).
 *   - blockGeometry() / slabGeometry(w): a rock or door cell, and a SLAB-thick ledge or belt.
 *   - edgeStripGeometry(): the glowing strip along a standable top (at STRIP_Z, the block's front).
 *   - crumbleGeometry() / crumbleStripGeometry(): a crumbling ledge cell, the slab broken into
 *     four uneven voxel chunks with gaps and crumbs hanging below, and its broken strip.
 *
 * Highlights
 *   - One voxel is VOX (1/8) world units, one game pixel. A cell is 1 × 1 × DEPTH, centred on z = 0.
 *   - Crumbling cells wear the same way in play and in Help: thin by CRUMBLE_THIN, sink by
 *     CRUMBLE_SINK and jitter by CRUMBLE_SHAKE as wear goes 0 → 1.
 *
 * See also: render/characters.ts, render/view.ts (build), render/props.ts; CONTRIBUTING.md "9. Rendering".
 */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { rng } from "../core/random";

/** World units per voxel: one game pixel (a cell is 8 voxels). */
export const VOX = 1 / 8;
/** Block depth (z). */
export const DEPTH = 1.2;
/** Ledge and belt thickness (rock and doors are full cells). */
export const SLAB = 0.32;
/** z of the glow strips: just proud of the blocks' front faces. */
export const STRIP_Z = DEPTH / 2 + 0.02;
/** HDR strength of the thin glowing strip along every ledge top (1 = just under bloom). */
export const EDGE_GLOW = 1.05;
/** Crumbling ledges' broken strip, as a fraction of EDGE_GLOW: dimmer, so it reads as unsafe. */
export const CRUMBLE_STRIP = 0.55;
/** A crumbling slab at full wear: thinned by this fraction, sunk this far, and jittering this much. */
export const CRUMBLE_THIN = 0.8;
export const CRUMBLE_SINK = 0.25;
export const CRUMBLE_SHAKE = 0.06;

/** [x, y, z, w, h, d, colour, glow?] in voxels. glow > 0 makes the voxels emit at that HDR strength. */
export type Box = [number, number, number, number, number, number, number, number?];

export interface FaceSet {
    pos: number[];
    nrm: number[];
    col: number[];
}

/** Unit-cube faces as [normal, 4 corners], wound counter-clockwise seen from outside. */
const FACES = [0, 1, 2].flatMap((ax) =>
    [1, -1].map((s) => {
        const u = (ax + 1) % 3,
            v = (ax + 2) % 3;
        const corner = (a: number, b: number) => {
            const p = [0, 0, 0];
            p[ax] = s > 0 ? 1 : 0;
            p[u] = a;
            p[v] = b;
            return p;
        };
        const quad = [corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)];
        const n = [0, 0, 0];
        n[ax] = s;
        return { n, quad: s > 0 ? quad : quad.reverse() };
    })
);

const key = (x: number, y: number, z: number) => `${x},${y},${z}`;

export function voxelFaces(boxes: Box[]): { solid: FaceSet; glow: FaceSet } {
    const grid = new Map<string, { x: number; y: number; z: number; c: number; g: number }>();
    for (const [x0, y0, z0, w, h, d, c, g = 0] of boxes)
        for (let x = x0; x < x0 + w; x++)
            for (let y = y0; y < y0 + h; y++)
                for (let z = z0; z < z0 + d; z++) grid.set(key(x, y, z), { x, y, z, c, g });
    const solid: FaceSet = { pos: [], nrm: [], col: [] };
    const glow: FaceSet = { pos: [], nrm: [], col: [] };
    const rgb = new THREE.Color();
    for (const { x, y, z, c, g } of grid.values()) {
        const j = 0.9 + 0.16 * hash(x, y, z);
        rgb.setHex(c).multiplyScalar(g > 0 ? g : j);
        const set = g > 0 ? glow : solid;
        for (const { n, quad } of FACES) {
            if (grid.has(key(x + n[0], y + n[1], z + n[2]))) continue;
            for (const i of [0, 1, 2, 0, 2, 3]) {
                const q = quad[i];
                set.pos.push(x + q[0], y + q[1], z + q[2]);
                set.nrm.push(n[0], n[1], n[2]);
                set.col.push(rgb.r, rgb.g, rgb.b);
            }
        }
    }
    return { solid, glow };
}

function hash(x: number, y: number, z: number) {
    const h = Math.imul(x + 101, 73856093) ^ Math.imul(y + 211, 19349663) ^ Math.imul(z + 307, 83492791);
    return ((h >>> 0) % 997) / 997;
}

function voxelMesh(f: FaceSet, mat: THREE.Material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(f.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(f.nrm, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(f.col, 3));
    g.scale(VOX, VOX, VOX);
    return new THREE.Mesh(g, mat);
}

/**
 * A voxel part hung from a joint: the joint sits at `at` (voxels, parent space) and the boxes
 * are shifted by `offset` (voxels) so the joint lands where the part should pivot.
 */
export function voxelPart(
    boxes: Box[],
    offset: number[],
    at: number[],
    extra: THREE.MeshStandardMaterialParameters = {}
) {
    const joint = new THREE.Group();
    joint.position.set(at[0] * VOX, at[1] * VOX, at[2] * VOX);
    const { solid, glow } = voxelFaces(boxes);
    for (const [f, mat] of [
        [solid, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, ...extra })],
        [glow, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })],
    ] as const) {
        if (!f.pos.length) continue;
        const m = voxelMesh(f, mat);
        m.position.set(offset[0] * VOX, offset[1] * VOX, offset[2] * VOX);
        joint.add(m);
    }
    return joint;
}

// ---- Cavern cells ------------------------------------------------------------------------------------
// Slightly rounded, so every edge catches a highlight.

export const blockGeometry = () => new RoundedBoxGeometry(1, 1, DEPTH, 2, 0.05);
export const slabGeometry = (w = 1) => new RoundedBoxGeometry(w, SLAB, DEPTH, 2, 0.04);
export const edgeStripGeometry = () => new THREE.BoxGeometry(1.02, 0.05, 0.05);

export function crumbleGeometry() {
    const r = rng(9301);
    const parts: THREE.BufferGeometry[] = [];
    const n = 4,
        gap = 0.035,
        w = (1 - gap * (n - 1)) / n;
    for (let i = 0; i < n; i++) {
        const h = 0.24 + r() * 0.1;
        const g = new THREE.BoxGeometry(w, h, DEPTH * (0.9 + r() * 0.1));
        g.translate(-0.5 + w / 2 + i * (w + gap), SLAB / 2 - h / 2 - r() * 0.03, (r() - 0.5) * 0.06);
        parts.push(g);
    }
    for (let i = 0; i < 3; i++) {
        const s = 0.06 + r() * 0.04;
        const g = new THREE.BoxGeometry(s, s, s);
        g.translate(-0.35 + r() * 0.7, -0.2 - r() * 0.06, (r() - 0.5) * DEPTH * 0.6);
        parts.push(g);
    }
    const merged = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    return merged;
}

export function crumbleStripGeometry() {
    return mergeGeometries([-0.33, 0, 0.33].map((x) => new THREE.BoxGeometry(0.22, 0.05, 0.05).translate(x, 0, 0)));
}
