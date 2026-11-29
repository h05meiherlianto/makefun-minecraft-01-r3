import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('./', import.meta.url));
const OUT = join(ROOT, 'out');
const GAME = join(ROOT, 'game');
const SHOTS = join(ROOT, 'screenshots');

type FileEntry = { path: string; bytes: number; sha256: string };
type ShotScene = {
  file: string;
  mode?: string;
  title?: string;
  caption?: string;
  query?: string;
};

async function readShotScenes(): Promise<ShotScene[]> {
  try {
    const doc = JSON.parse(await readFile(join(SHOTS, 'shots.json'), 'utf8'));
    if (Array.isArray(doc?.scenes)) return doc.scenes as ShotScene[];
  } catch {
    /* no shot manifest: fall back to the directory listing */
  }
  return [];
}

async function walk(dir: string): Promise<string[]> {
  const found: string[] = [];
  const entries = await readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...(await walk(full)));
    else if (entry.isFile()) found.push(full);
  }
  return found.sort();
}

async function manifest(dir: string, prefix: string): Promise<FileEntry[]> {
  const files = await walk(dir);
  const result: FileEntry[] = [];
  for (const file of files) {
    const data = await readFile(file);
    result.push({
      path: `${prefix}/${relative(dir, file).split('\\').join('/')}`,
      bytes: data.length,
      sha256: createHash('sha256').update(data).digest('hex'),
    });
  }
  return result;
}

function fileExists(path: string): Promise<boolean> {
  return stat(path).then(
    (info) => info.isFile(),
    () => false
  );
}

async function readAnchor(): Promise<{ anchor: string; round: number | null; wallet: string | null }> {
  try {
    const beacon = JSON.parse(await readFile(join(ROOT, '.makefun', 'freshness.json'), 'utf8'));
    return {
      anchor: beacon.signature ? String(beacon.signature).slice(0, 40) : 'unknown',
      round: typeof beacon.round === 'number' ? beacon.round : null,
      wallet: beacon.wallet || null,
    };
  } catch {
    return { anchor: 'unknown', round: null, wallet: null };
  }
}

async function main(): Promise<void> {
  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });

  await cp(GAME, join(OUT, 'game'), { recursive: true });
  const hasShots = await stat(SHOTS).then(
    () => true,
    () => false
  );
  if (hasShots) await cp(SHOTS, join(OUT, 'screenshots'), { recursive: true });
  else await mkdir(join(OUT, 'screenshots'), { recursive: true });

  const gameFiles = await manifest(GAME, 'game');
  const screenshotFiles = hasShots ? await manifest(SHOTS, 'screenshots') : [];
  const anchor = await readAnchor();
  const scenes = await readShotScenes();
  const images = scenes.map((scene) => ({
    src: `screenshots/${scene.file}`,
    mode: scene.mode ?? null,
    title: scene.title ?? scene.file,
    caption: scene.caption ?? '',
    query: scene.query ?? null,
  }));
  const cover = images[0]?.src ?? null;
  const readme = await readFile(join(ROOT, 'README.md'), 'utf8').catch(() => '');

  const dossier = {
    kit: 'makefun',
    name: 'Skyfall Isle',
    tagline: 'Bridge a crumbling archipelago and recover twelve sunstones before the sky lets go.',
    version: '1.0.0',
    license: 'MIT',
    builtAt: new Date().toISOString(),
    kitAnchor: anchor,
    cover,
    images,
    schema: {
      name: 'makefun/dossier',
      version: 1,
      imageFields: ['src', 'mode', 'title', 'caption', 'query'],
    },
    text: {
      title: 'Skyfall Isle',
      summary:
        'A first-person voxel sky-sandbox: bridge a crumbling archipelago and recover twelve sunstones before the sky lets go.',
      readme,
    },
    entry: 'game/index.html',
    runtime: 'plain static files · ES modules · three.js vendored locally',
    offline: true,
    screenShots: {
      modes: ['start', 'play', 'end'],
      usage: '?shot=start|play|end&seed=N',
      readySignal: 'window.__shotReady',
      defaultSeed: 20261129,
    },
    controls: {
      move: 'WASD',
      jump: 'Space',
      sprint: 'Shift',
      look: 'mouse (pointer lock)',
      mine: 'left click',
      place: 'right click',
      hotbar: '1-9 or mouse wheel',
      restart: 'R',
    },
    world: {
      name: 'The Skyfall Chain',
      islands: ['Hearthrise', 'Ember Reach', 'Gloam Hollow', 'Frostspire', 'Prism Deck'],
      homeIsland: 'Hearthrise',
      skyIsles: 4,
      sunstones: 12,
      blockTypes: ['Sunbrick', 'Cloudstone', 'Mosscap', 'Amberwood', 'Skyglass', 'Frostleaf', 'Emberrock', 'Starquartz', 'Prismite'],
      collapseIntervalSeconds: 30,
      collapseRule: 'The outermost band of every island shears away each wave, taking any player blocks built there with it.',
      fallPenalty: 'respawn on last safe island, -8s on the collapse clock, -30 score',
    },
    audio: 'all effects synthesised with WebAudio (no audio files)',
    art: 'procedural pixel-art atlas painted at boot (no image files)',
    files: gameFiles,
    screenshots: screenshotFiles,
    verification: {
      jsSyntax: 'node --check across every authored JS module',
      browserPlayTest: 'Playwright Chromium: movement, mining, placing, sunstone pickup, rim collapse, win screen, restart',
      runtimeNetwork: 'no external requests; three.js served from game/vendor',
    },
  };

  await writeFile(join(OUT, 'dossier.json'), `${JSON.stringify(dossier, null, 2)}\n`, 'utf8');

  const totalBytes = [...gameFiles, ...screenshotFiles].reduce((sum, f) => sum + f.bytes, 0);
  console.log('Skyfall Isle hand-in built');
  console.log(`  out/game        ${gameFiles.length} files`);
  console.log(`  out/screenshots ${screenshotFiles.length} files`);
  console.log(`  out/dossier.json`);
  console.log(`  payload ${(totalBytes / 1024).toFixed(1)} KiB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
