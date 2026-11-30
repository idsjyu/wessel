#!/usr/bin/env node
// Release a new version of Wessel.
//
//   node scripts/release.mjs --message "What changed" [--bump patch|minor|major]
//
// Steps: integrate origin/main -> bump package.json version -> add a CHANGELOG
// entry -> typecheck + tests -> save (asset sync + commit) -> tag vX.Y.Z ->
// push to the Manus-managed repository (records the checkpoint) -> push main
// and the tag to GitHub (idsjyu/wessel).
//
// Requires GAME_RUNTIME (Manus game runtime directory) for the save step and an
// authenticated `gh` CLI for the GitHub push.

import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const GITHUB_REMOTE = 'github';
const GITHUB_URL = 'https://github.com/idsjyu/wessel.git';
const GH_CRED = `-c credential.helper= -c "credential.helper=!gh auth git-credential"`;

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const message = opt('message');
const bump = opt('bump', 'patch');
if (!message) fail('Missing --message "<summary of the change>"');
if (!['patch', 'minor', 'major'].includes(bump)) fail(`Unknown --bump ${bump}`);
const runtime = process.env.GAME_RUNTIME;
if (!runtime || !existsSync(`${runtime}/save-threejs.mjs`)) fail('Set GAME_RUNTIME to the active Manus game runtime.');

function sh(cmd, quiet = false) {
  if (!quiet) console.log(`$ ${cmd}`);
  return execSync(cmd, { stdio: quiet ? 'pipe' : 'inherit', encoding: 'utf8' });
}
function out(cmd) { return execSync(cmd, { encoding: 'utf8' }).trim(); }
function fail(msg) { console.error(`release: ${msg}`); process.exit(1); }

// 1. Integrate the latest canonical main (never force).
sh('git fetch -q origin main');
if (out('git rev-parse --abbrev-ref HEAD') !== 'main') fail('Run releases from the main branch.');
try { sh('git merge --ff-only -q origin/main'); }
catch {
  try { sh('git merge --no-edit origin/main'); }
  catch { fail('origin/main conflicts with local work. Resolve the merge, then rerun.'); }
}

// 2. Bump version.
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
const [ma, mi, pa] = pkg.version.split('.').map(Number);
const next = bump === 'major' ? `${ma + 1}.0.0` : bump === 'minor' ? `${ma}.${mi + 1}.0` : `${ma}.${mi}.${pa + 1}`;
const tag = `v${next}`;
if (out(`git tag -l ${tag}`)) fail(`Tag ${tag} already exists.`);
pkg.version = next;
writeFileSync('package.json', JSON.stringify(pkg, null, 2) + '\n');

// 3. Changelog entry (newest first).
const date = new Date().toISOString().slice(0, 10);
const head = '# Changelog\n';
const prev = existsSync('CHANGELOG.md') ? readFileSync('CHANGELOG.md', 'utf8').replace(head, '').trimStart() : '';
writeFileSync('CHANGELOG.md', `${head}\n## ${tag} - ${date}\n\n- ${message}\n\n${prev}`.trimEnd() + '\n');

// 4. Checks.
sh('npx tsc --noEmit');
sh('npx vitest run');

// 5. Save (syncs assets, commits all intended files), then tag.
sh(`node "${runtime}/save-threejs.mjs" --message "${tag}: ${message.replace(/"/g, "'")}"`);
sh(`git tag -a ${tag} -m "${tag}: ${message.replace(/"/g, "'")}"`);

// 6. Record the Manus checkpoint.
sh('git push origin HEAD:main');

// 7. Mirror to GitHub.
try { out(`git remote get-url ${GITHUB_REMOTE}`); } catch { sh(`git remote add ${GITHUB_REMOTE} ${GITHUB_URL}`); }
sh(`git ${GH_CRED} push ${GITHUB_REMOTE} main:main`);
sh(`git ${GH_CRED} push ${GITHUB_REMOTE} ${tag}`);

console.log(`\nReleased ${tag} (${out('git rev-parse --short HEAD')}).`);
