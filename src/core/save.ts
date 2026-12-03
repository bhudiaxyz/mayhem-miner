/**
 * Save — localStorage progress: best score, deepest cavern, per-cavern bests, and the mode.
 *
 * Purpose
 *   Lets the main menu offer Continue (from the deepest cavern reached, with fresh lives and
 *   score) and show the best score.
 *
 * Operations
 *   - save: the loaded state { best, reached, seenHelp, relaxed, clears, name }, merged over
 *     defaults so new fields never break an old save.
 *   - record(score, n): raises best and reached; writes only when something changed.
 *   - markHelpSeen(): first-run How to play is shown once.
 *   - recordClear(n, time, air): keeps cavern n's fastest clear and most air left (Classic
 *     mode only, so bests stay comparable); returns true for a new best time.
 *   - setRelaxed(on): the Relaxed assist mode (more air, slower creatures) for the next run.
 *   - setName(name): the name last signed on the online high-score board (db/scores.ts).
 *
 * Highlights
 *   - Every read and write is try / caught (private mode, quota): progress is nice to have,
 *     never a reason to crash.
 *
 * See also: main.ts (menu, game over); CONTRIBUTING.md "10. UI, menus and progress".
 */
const KEY = "mm-save";

export interface Save {
    best: number;
    /** Deepest cavern index reached (0-based). */
    reached: number;
    seenHelp: boolean;
    /** Relaxed assist mode (core/game.ts RELAXED_*). */
    relaxed: boolean;
    /** Per-cavern bests in Classic mode, keyed by 0-based cavern index. */
    clears: Record<string, Clear>;
    /** Name last signed on the online high-score board, offered again next time. */
    name: string;
}

export interface Clear {
    /** Fastest clear, seconds in the cavern. */
    time: number;
    /** Most air left at the portal, seconds. */
    air: number;
}

export const save: Save = load();

function load(): Save {
    const base: Save = { best: 0, reached: 0, seenHelp: false, relaxed: false, clears: {}, name: "" };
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

export function setRelaxed(on: boolean) {
    save.relaxed = on;
    write();
}
