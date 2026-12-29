import { useEffect, useRef, useState } from "react";

/** `value`, updated only once it has stopped changing for `delay` ms (300 by default). */
export const useDebouncedValue = <T>(value: T, delay: number = 300) => {
	const [debouncedValue, setDebouncedValue] = useState<T>(value);
	const timeoutRef = useRef<ReturnType<typeof setTimeout>>(undefined);

	useEffect(() => {
		timeoutRef.current = setTimeout(() => {
			setDebouncedValue(value);
		}, delay);

		return () => {
			if (timeoutRef.current) {
				clearTimeout(timeoutRef.current);
			}
		};
	}, [value, delay]);

	return debouncedValue;
};
