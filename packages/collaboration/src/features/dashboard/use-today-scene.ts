import { useEffect, useState, useSyncExternalStore } from "react";
import { useInsight } from "@semoss/sdk/react";
import { useTheme } from "@semoss/ui/theme-provider";
import { getTwinScene } from "@/features/digital-twin/studio/api/twin-studio";

// Match CollaborationHeroPage's xl:not-dark visibility before requesting a picture.
const wide = "(min-width: 80rem)";
const cursorKey = "collaboration-next-twin-scene";

function subscribe(onChange: () => void) {
	const query = window.matchMedia?.(wide);
	query?.addEventListener("change", onChange);
	document.addEventListener("visibilitychange", onChange);
	return () => {
		query?.removeEventListener("change", onChange);
		document.removeEventListener("visibilitychange", onChange);
	};
}

// Store only a number. In a browser with storage disabled, still rotate on in-app visits.
let inMemorySlot = 0;

function nextSlot() {
	try {
		const slot = sessionStorage.getItem(cursorKey);
		return slot === "1" || slot === "2" ? Number(slot) : 0;
	} catch {
		return inMemorySlot;
	}
}

function rememberNext(index: number) {
	// Use the returned slot in case the server had to skip one.
	inMemorySlot = (index + 1) % 3;
	try {
		sessionStorage.setItem(cursorKey, String(inMemorySlot));
	} catch {
		// Storage may be unavailable in a private window.
	}
}

/** Pick once per visit. The saved thumbnail identifies the look locally and never goes in the request. */
export function useTodayScene(avatar: string | undefined) {
	const { actions, insightId } = useInsight();
	const { resolvedTheme } = useTheme();
	const inView = useSyncExternalStore(
		subscribe,
		() => !document.hidden && !!window.matchMedia?.(wide).matches,
		() => false,
	);
	const [loaded, setLoaded] = useState<{
		insightId: string;
		avatar: string;
		image?: string;
	}>();
	const current =
		loaded?.insightId === insightId && loaded?.avatar === avatar
			? loaded
			: undefined;
	const scene = current?.image;
	const visible = inView && resolvedTheme === "light";

	useEffect(() => {
		if (!visible || avatar === undefined || scene) return;
		const look = { insightId, avatar };
		let active = true;
		let timer: ReturnType<typeof setTimeout>;
		const start = nextSlot();
		async function read() {
			try {
				const result = await getTwinScene(actions, start);
				if (!active) return;
				if (!result || "pending" in result) {
					setLoaded(look);
					if (result) timer = setTimeout(read, 10_000);
					return;
				}
				// Only advance when this visit has a picture the browser can paint.
				const preview = new Image();
				preview.src = result.image;
				await preview.decode();
				if (!active) return;
				setLoaded({ ...look, image: result.image });
				rememberNext(result.index);
			} catch {
				// Fall back to the usual artwork on older servers or unreadable pictures.
				if (active) setLoaded(look);
			}
		}
		void read();
		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [actions, insightId, avatar, visible, scene]);
	// Avoid flashing the desk photo before the first response.
	return visible && avatar !== undefined && !current ? null : scene;
}
