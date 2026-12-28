import type React from "react";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";
import { Spinner } from "@/components/spinner";
import { surfaceBlur } from "@/lib/recipes";
import { cn } from "@/lib/utils";

/** What `useLoadingScreen` returns. */
type LoadingScreenContextType = {
	loading: boolean;
	start: (message?: React.ReactNode, description?: React.ReactNode) => void;
	stop: () => void;
	set: (
		open: boolean,
		message?: React.ReactNode,
		description?: React.ReactNode,
	) => void;
};

const LoadingScreenContext = createContext<
	LoadingScreenContextType | undefined
>(undefined);

/**
 * Reads the nearest `LoadingScreen`: whether it shows, and `start`/`stop` to
 * count a piece of work in and out (it shows while any is counted) or `set`
 * to show or clear it outright.
 */
export function useLoadingScreen() {
	const ctx = useContext(LoadingScreenContext);
	if (!ctx)
		throw new Error("useLoadingScreen must be used within a LoadingScreen");
	return ctx;
}

interface LoadingScreenProps {
	/** Covers the nearest positioned parent instead of the viewport. */
	relative?: boolean;
	children: React.ReactNode;
}

function LoadingScreenRoot({ relative = false, children }: LoadingScreenProps) {
	const [count, setCount] = useState(0);
	const [message, setMessage] = useState<React.ReactNode>(null);
	const [description, setDescription] = useState<React.ReactNode>(null);

	const loading = count > 0;

	const start = useCallback(
		(msg: React.ReactNode = "Loading", desc?: React.ReactNode) => {
			setMessage(msg);
			if (desc) setDescription(desc);
			setCount((c) => c + 1);
		},
		[],
	);

	const stop = useCallback(() => {
		setCount((c) => Math.max(0, c - 1));
	}, []);

	const set = useCallback(
		(open: boolean, msg?: React.ReactNode, desc?: React.ReactNode) => {
			if (open) {
				start(msg, desc);
			} else {
				setCount(0);
			}
		},
		[start],
	);

	return (
		<LoadingScreenContext.Provider value={{ loading, start, stop, set }}>
			{loading && (
				<div
					role="status"
					data-slot="loading-screen"
					className={cn(
						"bg-scrim z-100 flex items-center justify-center",
						relative ? "absolute inset-0" : "fixed inset-0",
					)}
				>
					<div
						data-slot="loading-screen-panel"
						className={cn(
							"border-edge bg-control text-foreground flex min-w-56 flex-col items-center gap-1.5 rounded-2xl border px-6 py-5 text-center",
							surfaceBlur,
						)}
					>
						<Spinner size="lg" aria-hidden="true" />
						{message && (
							<p className="text-sm font-medium">{message}</p>
						)}
						{description && (
							<p className="text-muted-foreground text-xs">
								{description}
							</p>
						)}
					</div>
				</div>
			)}
			{children}
		</LoadingScreenContext.Provider>
	);
}

interface TriggerProps {
	message?: React.ReactNode;
	description?: React.ReactNode;
}

/** Shows the nearest `LoadingScreen` while rendered, with an optional message. */
function LoadingScreenTrigger({ message, description }: TriggerProps) {
	const { set } = useLoadingScreen();

	useEffect(() => {
		set(true, message, description);
		return () => set(false);
	}, [message, description, set]);

	return null;
}

/**
 * A loading overlay laid over its children, which stay mounted underneath, so a refresh never
 * rebuilds what it covers. It dims with the `scrim` token and covers the viewport, or its nearest
 * positioned parent with `relative`; the spinner, message, and description sit on the board's
 * translucent panel (`control` fill, `edge` border, 12px blur, `rounded-2xl`). `LoadingScreen.Trigger`
 * shows it for as long as the trigger is rendered.
 *
 * It sits at `z-100`: every other overlay here (dialog, sheet, popover, menu, tooltip) is `z-50`
 * and portals after this element, so an equal z-index would put an open dialog on top. Toasts
 * stack from `z-1000` down and stay above it, so a failure reported mid-load is still readable.
 * There is no z-index token scale, so the value is a plain Tailwind step, not an arbitrary one.
 */
export const LoadingScreen = Object.assign(LoadingScreenRoot, {
	Trigger: LoadingScreenTrigger,
});
