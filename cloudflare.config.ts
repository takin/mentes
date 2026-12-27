import { bindings, defineConfig } from '@cloudflare/config/public';

export default defineConfig({
	worker: {
		name: 'mentes',
		compatibilityDate: '2026-12-01',
		compatibilityFlags: ['nodejs_compat'],
		// Keep the public workers.dev URL, but drop version/preview URLs so
		// Cloudflare Access only has one hostname to cover.
		workersDev: true,
		previewUrls: false,
		env: {
			DB: // Must match wrangler.jsonc and workers/sync/wrangler.jsonc.
			bindings.d1({ name: 'mentes', id: '6668068c-0afa-4f1f-83b5-130753785e84' }),
			SESSION_SECRET: bindings.secret(),
			YOUTUBE_API_KEY: bindings.secret(),
			SETUP_KEY: bindings.secret()
		}
	}
});
