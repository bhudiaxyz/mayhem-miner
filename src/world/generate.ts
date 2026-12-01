/**
 * Generate — endless procedural caverns after the twentieth, each proven completable.
 *
 * Purpose
 *   Once the hand-built caverns are cleared the run keeps going. Every generated cavern is
 *   deterministic in its number, gets harder with depth, and is checked by the solver before
 *   it is ever shown, so the generator can be loose and the result still fair.
 *
 * Operations
 *   - cavernFor(n): hand-built cavern n (0-based) if there is one, else generate(n).
 *   - generate(n): seeded generate-and-test. Each attempt builds a layout (below), parses it
 *     with the same parser as the hand-built maps, and solves it. Unreachable crystals are
 *     removed; the attempt is rejected if the portal is unreachable, fewer than five crystals
 *     remain, or a guardian patrols the start. Results are memoised.
 *   - Layout, in order:
 *       1. Two tiers on rows 16 and 9 (seven rows apart: a jump's headroom over walkers), runs
 *          of segments 5-12 cells long with 2-4 cell gaps; a segment is a ledge, a crumbling
 *          ledge, a conveyor or rock, with crumble odds rising with depth. Between them, short
 *          steps (2-4 cells) on rows 20, 13 and 6, each 3-4 rows from a tier: one jump up.
 *       2. Rock pillars hanging under random upper-tier segments (block walking, force routes).
 *          Then one of the LAYOUTS: open (as is); shaft (a 2-cell rock column from the upper
 *          tier to the floor, crossed over the top); vault (a full-height wall with a door at
 *          the upper tier, a lever on the start side, the portal beyond); bridge (the middle
 *          third of the lower tier becomes one long crumbling ledge).
 *       3. Spikes: on the floor away from the start, and on the middle of long ledges.
 *       4. Start in a bottom corner; the portal on a ledge or the floor, far from the start.
 *       5. Crystals on cells just above segments, at least three cells apart in a row.
 *       6. Guardians: walkers on long tier ledges, chosen in step 1 so steps and pillars keep
 *          clear above them (caverns.clearAbove still drops any that end up boxed in), lifts in open columns, fliers mid-cavern (from 31); then a few
 *          become sprinters (from 41).
 *
 * Usage
 *   core/game.ts: this.cavern = cavernFor(n).
 *
 * Highlights
 *   - Generation is ~1-3 solver runs, typically well under 100 ms.
 *   - Difficulty: every knob (air, crystals, guardian counts, crumble and conveyor odds,
 *     spikes, pillars, fliers from 31, sprinters from 41) comes from core/difficulty.ts.
 *
 * See also: world/solver.ts, world/caverns.ts (parse, legend, clearAbove), core/random.ts;
 * CONTRIBUTING.md "7. Generation".
 */
import { difficulty, SPRINT } from "../core/difficulty";
import { rng } from "../core/random";
import { CAVERNS, H, HEADROOM, W, clearAbove, parse, type Cavern } from "./caverns";
import { solve } from "./solver";

const ADJ = [
    "Lower",
    "Upper",
    "Old",
    "Black",
    "Silent",
    "Hollow",
    "Sunken",
    "Copper",
    "Ashen",
    "Bitter",
    "Weeping",
    "Iron",
];
const NOUN = [
    "Drift",
    "Gallery",
    "Stope",
    "Seam",
    "Shaft",
    "Level",
    "Heading",
    "Winze",
    "Cut",
    "Vault",
    "Sump",
    "Adit",
];
/** Map rows. Tiers are 7 rows apart; steps sit 3-4 rows from a tier, so every climb is one jump. */
const TIERS = [16, 9];
const STEPS = [20, 13, 6];
/** Inner grid: cols 0..IW-1, map rows 1..IH (the floor walk row is IH). */
const IW = W - 2,
    IH = H - 2;
/** Layout templates, weighted by repetition (see the header). */
const LAYOUTS = ["open", "open", "shaft", "vault", "bridge"] as const;

const cache = new Map<number, Cavern>();

export function cavernFor(n: number): Cavern {
    return n < CAVERNS.length ? CAVERNS[n] : generate(n);
}

export function generate(n: number): Cavern {
    const hit = cache.get(n);
    if (hit) return hit;
    for (let attempt = 0; ; attempt++) {
        const cv = build(n, rng(n * 7919 + 1337 + attempt * 104729));
        if (cv) {
            cache.set(n, cv);
            return cv;
        }
    }
}

interface Seg {
    row: number;
    c0: number;
    c1: number;
    kind: string;
}

function build(n: number, r: () => number): Cavern | null {
    const d = difficulty(n);
    const pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
    const g = Array.from({ length: IH }, () => Array<string>(IW).fill("."));
    const get = (c: number, row: number) => (c < 0 || c >= IW || row < 1 || row > IH ? "#" : g[row - 1][c]);
    const set = (c: number, row: number, ch: string) => {
        if (c >= 0 && c < IW && row >= 1 && row <= IH) g[row - 1][c] = ch;
    };
    const segs: Seg[] = [];
    const run = (row: number, c0: number, c1: number, kind: string) => {
        for (let i = c0; i <= c1; i++) set(i, row, kind);
        segs.push({ row, c0, c1, kind });
    };

    // 1. Tiers: long segments. Steps: short ones with wide gaps, so long stretches of each
    //    tier keep a jump's headroom for walkers.
    for (const row of TIERS)
        for (let c = Math.floor(r() * 3); c < IW;) {
            const roll = r();
            const kind =
                roll < d.crumble
                    ? "~"
                    : roll < d.crumble + d.conveyor
                      ? pick(["<", ">"])
                      : roll < d.crumble + d.conveyor + 0.06
                        ? "#"
                        : "=";
            const c1 = Math.min(IW - 1, c + 4 + Math.floor(r() * 8));
            run(row, c, c1, kind);
            c = c1 + 3 + Math.floor(r() * 3);
        }
    // Walkers' ledges are chosen now, so steps and pillars keep out of the space above them.
    const walks = segs
        .filter((s) => s.kind !== "#" && s.c1 - s.c0 >= 4)
        .sort(() => r() - 0.5)
        .slice(0, d.walkers);
    const overWalk = (c: number, row: number) =>
        walks.some((s) => c >= s.c0 && c <= s.c1 && row >= s.row - HEADROOM && row <= s.row - 3);
    for (const row of STEPS)
        for (let c = Math.floor(r() * 6); c < IW;) {
            const c1 = Math.min(IW - 1, c + 1 + Math.floor(r() * 3));
            let free = true;
            for (let i = c; i <= c1; i++) free &&= !overWalk(i, row);
            if (free) run(row, c, c1, r() < d.crumble ? "~" : "=");
            c = c1 + 5 + Math.floor(r() * 7);
        }

    const layout = pick([...LAYOUTS]);
    // A vault's door wall stands on the right, so the start is on the left.
    const wall = IW - 12;

    // 4 (first, so later steps can keep clear of it). Start in a bottom corner.
    const sc = layout === "vault" || r() < 0.5 ? 1 : IW - 2;
    set(sc, IH, "S");
    const nearStart = (c: number) => Math.abs(c - sc) < 5;

    // 2. Pillars of rock hanging under a few upper-tier segments.
    const upper = segs.filter((s) => s.row === TIERS[1]);
    for (let i = 0, k = Math.round(d.pillars * (0.5 + 0.5 * r())); i < k; i++) {
        const s = pick(upper);
        const c = s.c0 + Math.floor(r() * (s.c1 - s.c0 + 1));
        if (nearStart(c) || [0, 1, 2].some((k) => overWalk(c, s.row + k))) continue;
        for (let row = s.row; row <= s.row + 2; row++) set(c, row, "#");
    }
    if (layout === "shaft")
        for (let row = TIERS[1]; row <= IH; row++) (set((IW >> 1) - 1, row, "#"), set(IW >> 1, row, "#"));
    if (layout === "vault") {
        for (let row = 1; row <= IH; row++) set(wall, row, row >= TIERS[1] - 2 && row < TIERS[1] ? "D" : "#");
        // Ledge on both sides of the door, and a lever on the start side.
        for (const c of [wall - 2, wall - 1, wall + 1, wall + 2]) if (get(c, TIERS[1]) === ".") set(c, TIERS[1], "=");
        const near = segs.filter((s) => s.c1 < wall - 2);
        for (let tries = 0; tries < 20; tries++) {
            const s = pick(near);
            const c = s.c0 + Math.floor(r() * (s.c1 - s.c0 + 1));
            if (get(c, s.row - 1) === "." && get(c, s.row - 2) === ".") {
                set(c, s.row - 1, "k");
                break;
            }
        }
    }
    if (layout === "bridge") for (let c = Math.round(IW / 3); c <= Math.round((2 * IW) / 3); c++) set(c, TIERS[0], "~");

    // 3. Spikes.
    for (let i = 0; i < d.floorSpikes; i++) {
        const c = 4 + Math.floor(r() * (IW - 8));
        if (!nearStart(c)) set(c, IH, "^");
    }
    for (const s of segs)
        if (s.kind === "=" && s.c1 - s.c0 >= 5 && r() < d.ledgeSpikes) set((s.c0 + s.c1) >> 1, s.row - 1, "^");

    // 4. Portal: on a ledge (2 × 2 of air above two ledge cells) or on the floor.
    const spots: [number, number][] = [];
    for (const s of segs)
        for (let c = s.c0; c < s.c1; c++)
            if (s.kind !== "~" && [0, 1].every((d) => get(c + d, s.row - 1) === "." && get(c + d, s.row - 2) === "."))
                spots.push([c, s.row - 2]);
    for (let c = 1; c < IW - 2; c++)
        if (Math.abs(c - sc) > 16 && get(c, IH) === "." && get(c + 1, IH) === ".") spots.push([c, IH - 1]);
    const far = spots.filter(
        ([c, row]) => Math.abs(c - sc) + Math.abs(row - IH) > 20 && (layout !== "vault" || c > wall)
    );
    if (!far.length) return null;
    const [pc, pr] = pick(far);
    set(pc, pr, "P");
    const portalCell = (c: number, row: number) => c >= pc && c <= pc + 1 && row >= pr && row <= pr + 1;

    // 5. Crystals above segments.
    const want = d.crystals + Math.floor(r() * 2);
    const placed: [number, number][] = [];
    for (let tries = 0; placed.length < want && tries < 300; tries++) {
        const s = pick(segs);
        const c = s.c0 + Math.floor(r() * (s.c1 - s.c0 + 1));
        const row = s.row - 1 - (r() < 0.3 ? 1 : 0);
        if (get(c, row) !== "." || portalCell(c, row)) continue;
        if (placed.some(([pc2, pr2]) => pr2 === row && Math.abs(pc2 - c) < 3)) continue;
        set(c, row, "*");
        placed.push([c, row]);
    }

    // 6. Guardians: walkers on long tier segments, lifts in open columns, fliers mid-cavern
    //    (from 31). Walkers without a jump's headroom are dropped after parsing.
    for (const s of walks) {
        const c = s.c0 + 1 + Math.floor(r() * (s.c1 - s.c0 - 1));
        if (get(c, s.row - 1) === "." && get(c, s.row - 2) === ".") set(c, s.row - 1, pick(["E", "e"]));
    }
    for (let i = 0; i < d.lifts; i++) {
        const c = 2 + Math.floor(r() * (IW - 4));
        const row = 4 + Math.floor(r() * 12);
        if (!nearStart(c) && get(c, row) === "." && get(c, row + 1) === ".") set(c, row, pick(["V", "v"]));
    }
    for (let i = 0; i < d.fliers; i++) {
        const c = 3 + Math.floor(r() * (IW - 6)),
            row = 10 + Math.floor(r() * 4);
        if ([row - 1, row, row + 1].every((rr) => get(c, rr) === ".")) set(c, row, pick(["E", "e"]));
    }

    const cv = parse({ name: `${pick(ADJ)} ${pick(NOUN)}`, rows: g.map((row) => row.join("")) }, n);
    cv.air = d.air;
    cv.guardians = cv.guardians.filter((gd) => clearAbove(cv, gd));
    // Sprinters: a few guardians (seeded) move SPRINT times faster.
    [...cv.guardians]
        .sort(() => r() - 0.5)
        .slice(0, d.sprinters)
        .forEach((gd) => (gd.speed = SPRINT));
    // Nothing that moves may sweep the start: lifts near its column, fliers in the bottom rows.
    const startCol = sc + 1;
    if (
        cv.guardians.some((gd) =>
            gd.kind === "lift" ? Math.abs(gd.x / 8 - startCol) < 3 : gd.kind !== "walk" && gd.y >= (H - 8) * 8
        )
    )
        return null;
    const sol = solve(cv);
    if (!sol.portal) return null;
    cv.crystals = cv.crystals.filter((_, i) => sol.crystals[i]);
    return cv.crystals.length >= 5 ? cv : null;
}
