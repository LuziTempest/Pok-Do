declare module 'web-push' {
	export interface PushSubscription { endpoint: string; keys: { p256dh: string; auth: string } }
	export function generateVAPIDKeys(): { publicKey: string; privateKey: string };
	export function sendNotification(
		sub: PushSubscription, payload: string,
		options: { vapidDetails: { subject: string; publicKey: string; privateKey: string }; TTL?: number; urgency?: 'very-low' | 'low' | 'normal' | 'high'; timeout?: number }
	): Promise<{ statusCode: number }>;
}
