import { useState } from "react";

/**
 * Whether the user has interacted with an input. `markTouched` goes on the input's change
 * (and blur) handler so its `@checks` messages appear only once there is something to judge.
 */
export function useCatalogTouched(): {
	touched: boolean;
	markTouched: () => void;
} {
	const [touched, setTouched] = useState(false);
	return { touched, markTouched: () => setTouched(true) };
}
