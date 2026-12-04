/**
 * Scores — the High scores and Hall of fame sheets, and the game-over name prompt.
 *
 * Purpose
 *   Two top-ten tables, after bedrock-dash: High scores on this device (store/local_scores.ts) and the
 *   online Hall of Fame (store/remote_scores.ts, schema mayhem_miner).
 *
 * Operations
 *   - highScores(then?, mine?): this device's table; `mine` is highlighted.
 *   - hallOfFame(then?, mine?): the online table, loaded on open; the matching row is highlighted.
 *   - offerScore(g, current, refocus): at game over, if the score makes either table, one name
 *     prompt signs both it qualifies for, then shows the best table it made. Skipping still
 *     keeps the run on this device (under the last name used).
 *
 * Usage
 *   main.ts opens the tables from the main menu and calls offerScore when a run ends.
 *
 * Highlights
 *   - The Hall of Fame takes Classic runs only: Relaxed's extra air inflates the bonus.
 *   - level_reached reads "Cavern 7 - Bellows Shaft" (+ " (Relaxed)").
 *   - Names and levels go through esc(); the online board is untrusted input.
 *
 * See also: ui/menu.ts (sheets), store/local_scores.ts, store/remote_scores.ts; CONTRIBUTING.md "10.2a High scores and Hall of Fame".
 */
import type { Game } from "../core/game";
import { addLocalScore, localQualifies, save, setName } from "../store/local_scores";
import { NAME_MAX, scoreboard, type ScoreRow } from "../store/remote_scores";
import { closeSheet, esc, sheetOpen, showSheet } from "./menu";

const board = scoreboard("mayhem_miner");

function scoresBody(rows: ScoreRow[], mine?: ScoreRow, empty = "No scores yet. Be the first on the board.") {
    if (!rows.length) return `<p class="cr-note">${empty}</p>`;
    const li = (r: ScoreRow) =>
        `<li${r === mine ? ` class="mine"` : ""}><span>${esc(r.username)}</span><em>${esc(r.level_reached ?? "")}</em><b>${r.score}</b></li>`;
    return `<ol class="scores">${rows.map(li).join("")}</ol>`;
}

/** A scores sheet; `then` runs on Back (the game-over panel gets its focus back). */
function scoresSheet(title: string, body: string, then?: () => void) {
    const back = () => (closeSheet(), then?.());
    showSheet({ title, body, actions: [{ label: "Back", primary: true, kbd: "Esc", action: back }], onBack: back });
}

export function highScores(then?: () => void, mine?: ScoreRow) {
    const note = save.best
        ? `<p class="cr-note">On this device. Your best is ${save.best}.</p>`
        : `<p class="cr-note">On this device.</p>`;
    scoresSheet("High scores", note + scoresBody(save.scores, mine, "No scores yet. Finish a game to set one."), then);
}

export async function hallOfFame(then?: () => void, mine?: { username: string; score: number }) {
    const open = (body: string) => scoresSheet("Hall of fame", body, then);
    if (!board.enabled) return open(`<p class="cr-note">The Hall of Fame isn't available in this version.</p>`);
    open(`<p class="cr-note">Loading&hellip;</p>`);
    try {
        const rows = await board.top();
        const hit = mine && rows.find((r) => r.username === mine.username && r.score === mine.score);
        if (sheetOpen()) open(scoresBody(rows, hit));
    } catch (err) {
        console.warn(err);
        if (sheetOpen()) open(`<p class="cr-note">The Hall of Fame can't be reached right now.</p>`);
    }
}

/**
 * `current()` says whether `g` is still the finished run on screen (the board lookup is async);
 * `refocus` returns to the game-over panel.
 */
export async function offerScore(g: Game, current: () => boolean, refocus: () => void) {
    const local = localQualifies(g.score);
    let fame = false;
    if (board.enabled && !g.relaxed)
        try {
            fame = board.qualifies(g.score, await board.top());
        } catch (err) {
            console.warn(err);
        }
    if (!current() || (!local && !fame) || sheetOpen()) return;
    // Well under level_reached's 64 characters.
    const level = `Cavern ${g.n + 1} - ${g.cavern.name}${g.relaxed ? " (Relaxed)" : ""}`;
    const form = document.createElement("form");
    form.className = "name-form";
    const made =
        fame && local ? "your High scores and the Hall of Fame" : fame ? "the Hall of Fame" : "your High scores";
    form.innerHTML = `<p class="cr-note">Score ${g.score} makes ${made}. Sign it, miner.</p>
<label for="hs-name">Your name</label>
<input id="hs-name" name="name" maxlength="${NAME_MAX}" autocomplete="nickname" spellcheck="false" required />`;
    const input = form.querySelector("input")!;
    input.value = save.name;
    const send = async () => {
        const name = input.value.trim().slice(0, NAME_MAX);
        if (!name) return input.focus();
        setName(name);
        const row = local ? addLocalScore(name, g.score, level) : undefined;
        if (fame)
            try {
                await board.submit(name, g.score, level);
            } catch (err) {
                console.warn(err);
            }
        if (!sheetOpen()) return;
        if (fame) hallOfFame(refocus, { username: name, score: g.score });
        else highScores(refocus, row);
    };
    const skip = () => {
        if (local) addLocalScore(save.name || "Miner", g.score, level);
        closeSheet();
        refocus();
    };
    form.addEventListener("submit", (e) => (e.preventDefault(), send()));
    showSheet({
        title: "New high score",
        body: form,
        actions: [
            { label: "Submit", kbd: "Enter", primary: true, action: send },
            { label: "Skip", kbd: "Esc", action: skip },
        ],
        onBack: skip,
    });
    input.focus({ preventScroll: true });
    input.select();
}
