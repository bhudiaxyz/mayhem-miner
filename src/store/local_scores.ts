/**
 * Local scores — localStorage progress and this device's High scores: best score, deepest cavern, per-cavern bests, and the mode.
 *
 * Purpose
 *   Lets the main menu offer Continue (from the deepest cavern reached, with fresh lives and
 *   score) and show the best score.
 *
 * Operations
 *   - save: the loaded state { best, reached, seenHelp, relaxed, clears, name, scores }, merged over
 *     defaults so new fields never break an old save.
 *   - record(score, n): raises best and reached; writes only when something changed.
 *   - markHelpSeen(): first-run How to play is shown once.
 *   - recordClear(n, time, air): keeps cavern n's fastest clear and most air left (Classic
 *     mode only, so bests stay comparable); returns true for a new best time.
 *   - setRelaxed(on): the Relaxed assist mode (more air, slower creatures) for the next run.
 *   - setName(name): the name last signed on a high-score table.
 *   - localQualifies(score) / addLocalScore(name, score, level): this device's High scores
 *     table (top LOCAL_MAX runs; the online Hall of Fame is store/remote_scores.ts).
 *
 * Highlights
 *   - Every read and write is try / caught (private mode, quota): progress is nice to have,
 *     never a reason to crash.
 *
 * See also: main.ts (menu, game over), ui/scores.ts; CONTRIBUTING.md "10. UI, menus and progress".
 */
import type { ScoreRow } from "./remote_scores";

const KEY = "mm-save";
/** How many runs the local High scores table keeps. */
export const LOCAL_MAX = 10;

export interface Save {
    best: number;
    /** Deepest cavern index reached (0-based). */
    reached: number;
    seenHelp: boolean;
    /** Relaxed assist mode (core/game.ts RELAXED_*). */
    relaxed: boolean;
    /** Per-cavern bests in Classic mode, keyed by 0-based cavern index. */
    clears: Record<string, Clear>;
    /** Name last signed on a high-score table, offered again next time. */
    name: string;
    /** This device's High scores, best first: the same rows as the online Hall of Fame's. */
    scores: ScoreRow[];
}

export interface Clear {
    /** Fastest clear, seconds in the cavern. */
    time: number;
    /** Most air left at the portal, seconds. */
    air: number;
}

export const save: Save = load();

function load(): Save {
    const base: Save = { best: 0, reached: 0, seenHelp: false, relaxed: false, clears: {}, name: "", scores: [] };
    try {
        return { ...base, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
    } catch {
        return base;
    }
}

function write() {
    try {
        localStorage.setItem(KEY, JSON.stringify(save));
    } catch {
        /* private mode or quota: play on */
    }
}

export function record(score: number, n: number) {
    if (score <= save.best && n <= save.reached) return;
    save.best = Math.max(save.best, score);
    save.reached = Math.max(save.reached, n);
    write();
}

export function markHelpSeen() {
    save.seenHelp = true;
    write();
}

export function recordClear(n: number, time: number, air: number) {
    if (save.relaxed) return false;
    // Tenths of a second: enough to rank, and the saved JSON stays readable.
    time = Math.round(time * 10) / 10;
    air = Math.round(air * 10) / 10;
    const old = save.clears[n];
    const faster = !old || time < old.time;
    if (!faster && air <= old.air) return false;
    save.clears[n] = { time: Math.min(time, old?.time ?? time), air: Math.max(air, old?.air ?? air) };
    write();
    return faster;
}

export function setName(name: string) {
    save.name = name;
    write();
}

/** Whether a score makes this device's High scores table. */
export const localQualifies = (score: number) =>
    score > 0 && (save.scores.length < LOCAL_MAX || score > save.scores[save.scores.length - 1].score);

/**
 * Adds a run to the local table: best first, ties to whoever got there first (like the Hall of
 * Fame), the top LOCAL_MAX kept. Returns the row (the table highlights it), or undefined if it
 * didn't make it.
 */
export function addLocalScore(username: string, score: number, level: string, at = new Date().toISOString()) {
    if (!localQualifies(score)) return undefined;
    const row: ScoreRow = { username, score, level_reached: level, played_at: at };
    save.scores = [...save.scores, row]
        .sort((a, b) => b.score - a.score || a.played_at.localeCompare(b.played_at))
        .slice(0, LOCAL_MAX);
    write();
    return row;
}

export function setRelaxed(on: boolean) {
    save.relaxed = on;
    write();
}
