// Deploys the app with its secrets. A plain `cf deploy` can leave the Worker
// without secrets (the app then goes down), so we always upload them.
//
// - SESSION_SECRET / SETUP_KEY live in .deploy.vars (gitignored, created on the
//   first run). Keeping SESSION_SECRET stable means deploys don't sign everyone out.
// - YOUTUBE_API_KEY is read from .dev.vars.
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function readVars(file) {
	if (!existsSync(file)) return {};
	const vars = {};
	for (const line of readFileSync(file, 'utf8').split('\n')) {
		const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
		if (m) vars[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
	}
	return vars;
}

const deployVars = readVars('.deploy.vars');
let created = false;
if (!deployVars.SESSION_SECRET) {
	deployVars.SESSION_SECRET = randomBytes(32).toString('hex');
	created = true;
}
if (!deployVars.SETUP_KEY) {
	deployVars.SETUP_KEY = randomBytes(8).toString('hex');
	created = true;
}
if (created) {
	writeFileSync(
		'.deploy.vars',
		`SESSION_SECRET=${deployVars.SESSION_SECRET}\nSETUP_KEY=${deployVars.SETUP_KEY}\n`,
		{ mode: 0o600 }
	);
	console.log('Created .deploy.vars (new session secret: everyone has to pick a profile again once).');
}

const youtubeKey = readVars('.dev.vars').YOUTUBE_API_KEY;
if (!youtubeKey || youtubeKey === 'unset') {
	console.error('YOUTUBE_API_KEY is missing in .dev.vars; refusing to deploy without it.');
	process.exit(1);
}

const dir = mkdtempSync(join(tmpdir(), 'mentes-deploy-'));
const file = join(dir, 'secrets.env');
writeFileSync(
	file,
	`SESSION_SECRET=${deployVars.SESSION_SECRET}\nSETUP_KEY=${deployVars.SETUP_KEY}\nYOUTUBE_API_KEY=${youtubeKey}\n`,
	{ mode: 0o600 }
);

let status = 1;
try {
	const result = spawnSync(
		'npx',
		['cf', 'deploy', '--secrets-file', file, ...process.argv.slice(2)],
		{ stdio: 'inherit' }
	);
	status = result.status ?? 1;
} finally {
	rmSync(dir, { recursive: true, force: true });
}
process.exit(status);
