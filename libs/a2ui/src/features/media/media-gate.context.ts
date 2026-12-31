import { createContext, useContext } from "react";

/** What a surface lets its media do, and how the reader changes it. */
export interface MediaGate {
	/** Whether the reader has allowed media from other hosts on this surface. */
	remoteAllowed: boolean;
	/** Allows media from other hosts on this surface, once. */
	allowRemote: () => void;
}

/** Remote media stays hidden unless a surface host provides a gate and the reader opens it. */
export const MediaGateContext = createContext<MediaGate>({
	remoteAllowed: false,
	allowRemote: () => {},
});

/** Whether media of this source may load now: embedded and local always, remote once allowed. */
export function canLoadMedia(
	source: { kind: string },
	remoteAllowed: boolean,
): boolean {
	return (
		source.kind === "embedded" ||
		source.kind === "local" ||
		(source.kind === "remote" && remoteAllowed)
	);
}

/** The surface's media gate. */
export function useMediaGate(): MediaGate {
	return useContext(MediaGateContext);
}
