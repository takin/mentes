/// <reference types="@cloudflare/workers-types" />
import type { Profile, VideoCard } from '#lib/server/types';

declare global {
	namespace App {
		interface Locals {
			profile: Profile | null;
		}
		interface PageState {
			/** Video shown in the details sheet, so the browser's Back button closes it. */
			info?: VideoCard;
		}
	}
}

export {};
