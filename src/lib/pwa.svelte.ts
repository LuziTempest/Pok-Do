/** Pemasangan ke layar utama HP atau komputer. */
interface InstallEvent extends Event {
	prompt(): Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

class Pwa {
	#event = $state.raw<InstallEvent | null>(null);
	installed = $state(false);
	ios = $state(false);
	canInstall = $derived(Boolean(this.#event));

	start() {
		this.installed = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
		this.ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
		addEventListener('beforeinstallprompt', (e) => {
			e.preventDefault();
			this.#event = e as InstallEvent;
		});
		addEventListener('appinstalled', () => {
			this.installed = true;
			this.#event = null;
		});
	}

	async install() {
		const e = this.#event;
		if (!e) return;
		this.#event = null; // hanya bisa dipakai sekali
		await e.prompt();
	}
}

export const pwa = new Pwa();
