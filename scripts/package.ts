// Builds the Windows distribution when the release packaging command is run.
import { execSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';

const NODE_VERSION = '26.12.1';

const PROJECT_ROOT = resolve(import.meta.dirname, '..');

const NODE_MODULES = join(PROJECT_ROOT, 'node_modules');

const CACHE_DIR = join(PROJECT_ROOT, '.cache');

const BUILD_DIR = join(PROJECT_ROOT, 'build');

const DIST_DIR = join(BUILD_DIR, 'h2h-iracing');

const DESKTOP_TARGET_DIR = join(PROJECT_ROOT, 'src-desktop-app', 'target');

const DESKTOP_EXE = 'h2h-iracing-app.exe';

const CACHED_NODE = join(CACHE_DIR, 'node.exe');

const CACHED_NODE_VERSION = join(CACHE_DIR, 'node.exe.version');

const VERSION = process.env.npm_package_version;

const ZIP_FILE = join(BUILD_DIR, `h2h-iracing-${VERSION}.zip`);

console.log('\n=== H2H iRacing Packager ===\n');

mkdirSync(CACHE_DIR, { recursive: true });

rmSync(join(PROJECT_ROOT, 'dist'), { recursive: true, force: true });

execSync('npm ci', { cwd: PROJECT_ROOT, stdio: 'inherit' });

const cachedVersion = existsSync(CACHED_NODE_VERSION)
  ? readFileSync(CACHED_NODE_VERSION, 'utf-8').trim()
  : null;

if (existsSync(CACHED_NODE) && cachedVersion === NODE_VERSION) {
  console.log(`Using cached node.exe (v${NODE_VERSION})`);
} else {
  console.log(`Downloading Node.js v${NODE_VERSION}...`);
  const url = `https://nodejs.org/dist/v${NODE_VERSION}/win-x64/node.exe`;
  const res = await fetch(url);

  if (!res.ok) throw new Error(`Failed to download node.exe: ${res.status}`);
  writeFileSync(CACHED_NODE, Buffer.from(await res.arrayBuffer()));
  writeFileSync(CACHED_NODE_VERSION, NODE_VERSION);
  console.log('Downloaded node.exe');
}

if (existsSync(BUILD_DIR)) {
  console.log('Cleaning previous build...');
  rmSync(BUILD_DIR, { recursive: true, force: true });
}

mkdirSync(DIST_DIR, { recursive: true });

console.log('Building dashboards...');

execSync('npm run h2h:build', {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
});

execSync('npm run weather:build', {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
});

execSync('npm run car:build', {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
});

execSync('npm run fuel:build', {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
});

execSync('npm run spotter:build', {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
});

execSync('npm run traffic:build', {
  cwd: PROJECT_ROOT,
  stdio: 'inherit',
});

console.log('Building desktop app exe...');

execSync('npm run desktop:build:windows', {
  cwd: PROJECT_ROOT,
  env: { ...process.env, CARGO_TARGET_DIR: DESKTOP_TARGET_DIR },
  stdio: 'inherit',
});

console.log('Installing production dependencies...');

execSync('npm ci --omit=dev', { cwd: PROJECT_ROOT, stdio: 'inherit' });

console.log('Assembling distribution...');

cpSync(CACHED_NODE, join(DIST_DIR, 'node.exe'));

cpSync(
  join(DESKTOP_TARGET_DIR, 'x86_64-pc-windows-msvc', 'release', DESKTOP_EXE),
  join(DIST_DIR, DESKTOP_EXE),
);

cpSync(join(PROJECT_ROOT, '.env'), join(DIST_DIR, '.env'));

cpSync(join(PROJECT_ROOT, 'package.json'), join(DIST_DIR, 'package.json'));

cpSync(join(PROJECT_ROOT, 'src/server'), join(DIST_DIR, 'src/server'), {
  recursive: true,
  filter: (src) => !src.endsWith('.test.ts'),
});

cpSync(join(PROJECT_ROOT, 'src/common'), join(DIST_DIR, 'src/common'), {
  recursive: true,
  filter: (src) => statSync(src).isDirectory() || src.endsWith('.ts'),
});

cpSync(join(PROJECT_ROOT, 'dist/h2h-dashboard'), join(DIST_DIR, 'dist/h2h-dashboard'), {
  recursive: true,
});

cpSync(join(PROJECT_ROOT, 'dist/weather-dashboard'), join(DIST_DIR, 'dist/weather-dashboard'), {
  recursive: true,
});

cpSync(join(PROJECT_ROOT, 'dist/car-dashboard'), join(DIST_DIR, 'dist/car-dashboard'), {
  recursive: true,
});

cpSync(join(PROJECT_ROOT, 'dist/fuel-dashboard'), join(DIST_DIR, 'dist/fuel-dashboard'), {
  recursive: true,
});

cpSync(join(PROJECT_ROOT, 'dist/spotter-dashboard'), join(DIST_DIR, 'dist/spotter-dashboard'), {
  recursive: true,
});

cpSync(join(PROJECT_ROOT, 'dist/traffic-dashboard'), join(DIST_DIR, 'dist/traffic-dashboard'), {
  recursive: true,
});

console.log('Copying node_modules (production)...');

cpSync(NODE_MODULES, join(DIST_DIR, 'node_modules'), {
  recursive: true,
});

console.log('Creating zip archive...');

globSync('h2h-iracing-*.zip', { cwd: PROJECT_ROOT }).forEach((file) => {
  rmSync(join(PROJECT_ROOT, file));
});

execSync(`zip -r -q "${ZIP_FILE}" h2h-iracing`, {
  cwd: BUILD_DIR,
  stdio: 'inherit',
});

const sizeMB = (statSync(ZIP_FILE).size / 1024 / 1024).toFixed(1);

console.log('\n=== Build complete ===');

console.log(`Output: ${ZIP_FILE} (${sizeMB} MB)`);

console.log(`Extract the ZIP and open ${DESKTOP_EXE}.\n`);

cpSync(ZIP_FILE, join(PROJECT_ROOT, `h2h-iracing-${VERSION}.zip`));

console.log('Restoring dev dependencies...');

execSync('npm ci', { cwd: PROJECT_ROOT, stdio: 'inherit' });
