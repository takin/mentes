// Scheduled sync Worker. Separate from the SvelteKit app because the SvelteKit adapter owns that
// Worker's entrypoint (fetch only). Shares the same D1 database and the same sync code.
//
//   cron ──► scheduled(): queue one message per active channel
//   queue ──► queue(): sync one channel per invocation (own subrequest budget, isolated failures)
import { activeChannelIds, syncChannelById } from '../../src/lib/server/youtube';

type Job = { channelId: number };

interface Env {
	DB: D1Database;
	YOUTUBE_API_KEY: string;
	SYNC_QUEUE: Queue<Job>;
}

const QUEUE_BATCH_LIMIT = 100; // sendBatch accepts at most 100 messages

export default {
	async scheduled(_controller, env) {
		const ids = await activeChannelIds(env.DB);
		for (let i = 0; i < ids.length; i += QUEUE_BATCH_LIMIT) {
			await env.SYNC_QUEUE.sendBatch(
				ids.slice(i, i + QUEUE_BATCH_LIMIT).map((channelId) => ({ body: { channelId } }))
			);
		}
		console.log(`queued ${ids.length} channel sync job(s)`);
	},

	async queue(batch, env) {
		for (const message of batch.messages) {
			try {
				const result = await syncChannelById(env.DB, env.YOUTUBE_API_KEY, message.body.channelId);
				console.log(`channel ${message.body.channelId}:`, result ?? 'skipped (missing or inactive)');
				message.ack();
			} catch (e) {
				const text = e instanceof Error ? e.message : String(e);
				// syncChannel has already stored the error on the channel row. Retrying only helps for
				// transient failures: a missing key or an exhausted daily quota won't fix itself soon.
				if (/exceeded your quota|YOUTUBE_API_KEY is not set/i.test(text)) {
					console.error(`channel ${message.body.channelId}: not retrying: ${text}`);
					message.ack();
				} else {
					console.error(`channel ${message.body.channelId}: will retry: ${text}`);
					message.retry({ delaySeconds: 120 });
				}
			}
		}
	}
} satisfies ExportedHandler<Env, Job>;
