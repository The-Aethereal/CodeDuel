// Builds every sandbox image. Usage: node build-images.mjs [judge-cpp judge-python ...]
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ALL = ['judge-cpp', 'judge-python', 'judge-java', 'judge-node', 'judge-go', 'judge-rust', 'judge-native'];
const prefix = process.env.JUDGE_IMAGE_PREFIX || 'codeduel';
const tag = process.env.JUDGE_IMAGE_TAG || 'latest';
const targets = process.argv.length > 2 ? process.argv.slice(2) : ALL;

const unknown = targets.filter((t) => !ALL.includes(t));
if (unknown.length) {
  console.error(`Unknown image: ${unknown.join(', ')}\nAvailable: ${ALL.join(', ')}`);
  process.exit(1);
}

/** Resolves to true on success. Output is only shown for failures; seven interleaved logs help nobody. */
function attempt(target) {
  const started = Date.now();
  return new Promise((resolve) => {
    const child = spawn(
      'docker',
      ['build', '--progress', 'plain', '--target', target, '--tag', `${prefix}/${target}:${tag}`, '.'],
      { cwd: fileURLToPath(new URL('.', import.meta.url)), stdio: ['ignore', 'pipe', 'pipe'] },
    );
    let log = '';
    child.stdout.on('data', (d) => (log += d));
    child.stderr.on('data', (d) => (log += d));
    child.on('error', (err) => {
      console.error(`Could not run docker: ${err.message}`);
      resolve(false);
    });
    child.on('close', (code) => {
      const seconds = ((Date.now() - started) / 1000).toFixed(1);
      if (code === 0) console.log(`built ${prefix}/${target}:${tag} in ${seconds}s`);
      else {
        console.error(`${log}\nfailed ${target} after ${seconds}s`);
        // On GitHub the log needs a sign-in, but annotations do not.
        if (process.env.GITHUB_ACTIONS) console.log(`::warning title=${target}::${log.trim().split('\n').slice(-15).join('%0A')}`);
      }
      resolve(code === 0);
    });
  });
}

/** Builds download from several registries and mirrors, so one failure is often just the network. */
async function build(target) {
  if (await attempt(target)) return true;
  console.error(`retrying ${target}`);
  return attempt(target);
}

// BuildKit runs shared stages once even across concurrent builds.
const results = await Promise.all(targets.map(build));
process.exit(results.every(Boolean) ? 0 : 1);
