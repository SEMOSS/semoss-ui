/** Whether the page is on its way to the address `leavePage` was given. */
let isLeaving = false;

/**
 * Whether the page is already on its way out, so anything else that would move
 * it, such as a request sent away to sign in, leaves it alone.
 *
 * @returns True from `leavePage` until the page is gone.
 */
export const isLeavingPage = (): boolean => isLeaving;

/**
 * Take the page to an address the backend answered with, in place of the
 * current entry in the history. The first address wins. Does nothing outside a
 * browser or for an address that is not http or https.
 *
 * @param url - Where to go, relative to the page when not absolute.
 */
export const leavePage = (url: string): void => {
	if (typeof window === "undefined" || isLeaving) {
		return;
	}

	let target: URL;
	try {
		target = new URL(url, window.location.href);
	} catch {
		return;
	}
	if (target.protocol !== "http:" && target.protocol !== "https:") {
		return;
	}

	isLeaving = true;
	// the browser's Back button can bring the page back just as it was left, so
	// it starts over
	window.addEventListener("pageshow", (event) => {
		if (event.persisted) {
			window.location.reload();
		}
	});
	window.location.replace(target.href);
};
