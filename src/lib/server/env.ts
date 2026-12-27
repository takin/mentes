import { env as workerEnv } from 'cloudflare:workers';

export type Env = {
	DB: D1Database;
	SESSION_SECRET: string;
	YOUTUBE_API_KEY: string;
	SETUP_KEY: string;
};

/** Worker bindings and secrets. Only usable while handling a request. */
export const env = workerEnv as unknown as Env;
