/** Langganan notifikasi untuk perangkat ini. */
const json = (method: string, data?: unknown) => fetch('/api/push', { method, headers: { 'content-type': 'application/json', accept: 'application/json' }, body: data === undefined ? undefined : JSON.stringify(data) });

async function call(method: string, data?: unknown) {
	const res = await json(method, data);
	const out = await res.json().catch(() => ({}));
	if (!res.ok) throw new Error(out.message ?? 'Server belum bisa memproses notifikasi.');
	return out;
}

const bytes = (key: string) => Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

class Push {
	supported = $state(false);
	on = $state(false);
	/** null berarti belum dicek */
	scheduler = $state<boolean | null>(null);

	#reg = () => navigator.serviceWorker.getRegistration();

	/** Dipanggil saat aplikasi dibuka: cocokkan status, dan perbarui langganan bila perlu. */
	async start(wanted: boolean) {
		this.supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
		if (!this.supported) return;
		const reg = await this.#reg();
		const sub = await reg?.pushManager.getSubscription();
		this.on = Boolean(sub) && Notification.permission === 'granted' && wanted;
		if (wanted && Notification.permission === 'granted' && reg) await this.enable().catch(() => {});
	}
	async check() {
		try {
			this.scheduler = (await call('GET')).scheduler;
		} catch {
			/* dicoba lagi nanti */
		}
	}
	async enable() {
		const { key, scheduler } = await call('GET');
		this.scheduler = scheduler;
		const reg = await Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error('Aplikasi belum siap. Muat ulang halaman, lalu coba lagi.')), 8000))]);
		const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes(key) }));
		await call('POST', { subscription: sub.toJSON() });
		this.on = true;
	}
	async disable() {
		this.on = false;
		if (!('serviceWorker' in navigator)) return;
		const sub = await (await this.#reg())?.pushManager?.getSubscription();
		if (!sub) return;
		await call('DELETE', { endpoint: sub.endpoint }).catch(() => {});
		await sub.unsubscribe();
	}
	test = () => call('PUT', {});
}
export const push = new Push();
