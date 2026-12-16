import type React from "react";
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useState,
} from "react";
import { cn } from "@/lib/utils";
import { Spinner } from "./spinner";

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
					className={cn(
						"bg-background/50 z-[1501] flex items-center justify-center",
						relative ? "absolute inset-0" : "fixed inset-0",
					)}
				>
					<div className="flex flex-col items-center gap-2">
						<Spinner className="size-8" />
						{message && <p className="text-sm">{message}</p>}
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
 * A loading overlay laid over its children, which stay mounted underneath,
 * so a refresh never rebuilds what it covers. It covers the viewport, or its
 * nearest positioned parent with `relative`. `LoadingScreen.Trigger` shows it
 * for as long as the trigger is rendered.
 */
export const LoadingScreen = Object.assign(LoadingScreenRoot, {
	Trigger: LoadingScreenTrigger,
});
