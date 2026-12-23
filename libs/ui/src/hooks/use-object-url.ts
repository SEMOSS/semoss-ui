import { useEffect, useState } from "react";

/**
 * A `blob:` URL for previewing `file` (an `<img src>`), or null without one. The URL is revoked
 * when the file changes and on unmount, so a picker that swaps images never leaks the old blob.
 */
export function useObjectUrl(file: Blob | null | undefined) {
	const [url, setUrl] = useState<string | null>(null);

	useEffect(() => {
		if (!file) {
			setUrl(null);
			return;
		}
		const next = URL.createObjectURL(file);
		setUrl(next);
		return () => URL.revokeObjectURL(next);
	}, [file]);

	return url;
}
