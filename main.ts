// Embervale — the entrypoint the grader runs (Node 22, standard library only).
// It hands the game in: copies game/ and screenshots/ from this repository to
// /output (or $MAKEFUN_OUTPUT_DIR outside the grader) and writes
// /output/dossier.json with buildDossier from vendor/makefun-game.ts.
// It runs twice in grading and both runs must write the same bytes, so it
// reads nothing but the repository's own files and the time never enters it.
import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps (from the kit's RULES.txt): only text_max_bytes shapes
// the dossier's bytes; the others refuse an entry the scorer would refuse
// (more than 4 screenshots or one over 256 KiB; more than 993 files in game/
// or 48 MiB of game files in all, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(refusalReport(out, caps, err));
  process.exitCode = 1;
}

// What main.ts prints when buildDossier refuses: the refusal itself plus the
// plain facts a maker can check by hand (screenshot count and sizes, game
// file count and bytes), so the fix is visible without another tool.
function refusalReport(dir: string, caps: DossierCaps, err: Error): string {
  const lines: string[] = [`main.ts: no dossier.json written: ${err.message}`];
  try {
    const shots = readdirSync(join(dir, 'screenshots')).filter((n) => !n.startsWith('.'));
    lines.push(`  screenshots: ${shots.length} file(s) (max ${caps.screenshots.max})`);
    for (const name of shots) {
      const bytes = statSync(join(dir, 'screenshots', name)).size;
      lines.push(`    screenshots/${name}: ${bytes.toLocaleString('en-US')} bytes (max ${caps.screenshots.max_bytes.toLocaleString('en-US')})`);
    }
  } catch {
    lines.push('  screenshots: cannot be read');
  }
  try {
    let files = 0;
    let bytes = 0;
    const stack = [join(dir, 'game')];
    while (stack.length > 0) {
      const d = stack.pop()!;
      for (const e of readdirSync(d, { withFileTypes: true })) {
        const p = join(d, e.name);
        if (e.isDirectory()) stack.push(p);
        else if (e.isFile()) { files++; bytes += statSync(p).size; }
      }
    }
    lines.push(`  game: ${files} file(s) (max ${caps.game_max_files}), ${bytes.toLocaleString('en-US')} bytes (max ${caps.game_max_bytes.toLocaleString('en-US')})`);
  } catch {
    lines.push('  game: cannot be read');
  }
  return lines.join('\n');
}
