import { ExternalLink } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, AlertDescription, AlertTitle, Skeleton } from "@semoss/ui/next";
import {
	type CostSettings,
	costViewUrl,
	loadCostSettings,
} from "./cost-plugin";
import { CloudSummaryPanel } from "./usage-cloud-summary";
import { PlatformStatusPanel } from "./usage-platform-status";

type PluginState =
	| { status: "loading" }
	| { status: "off" }
	| { status: "error"; message: string }
	| { status: "ready"; settings: CostSettings };

/**
 * Cost by application and user, shown by the SEMOSS cost plugin inside a frame. The plugin
 * has no sign-in of its own: it uses the SEMOSS session the browser already holds and applies
 * SEMOSS permissions itself; an administrator sees every application and user. The page is only mounted inside the administrator-only usage route.
 */
export function UsageCost() {
	const [state, setState] = useState<PluginState>({ status: "loading" });

	useEffect(() => {
		const controller = new AbortController();
		loadCostSettings(controller.signal)
			.then((settings) => {
				if (controller.signal.aborted) return;
				setState(
					settings
						? { status: "ready", settings }
						: { status: "off" },
				);
			})
			.catch((error: unknown) => {
				if (controller.signal.aborted) return;
				setState({
					status: "error",
					message:
						error instanceof Error
							? error.message
							: "Unable to read the cost plugin configuration.",
				});
			});
		return () => controller.abort();
	}, []);

	if (state.status === "loading") {
		return (
			<div className="space-y-2">
				<output>Loading Cost...</output>
				<Skeleton className="h-28 w-full" />
			</div>
		);
	}
	if (state.status === "off") {
		return (
			<Alert>
				<AlertTitle>Cost Is Not Turned On</AlertTitle>
				<AlertDescription>
					Cost by application and user comes from the SEMOSS cost
					plugin. To turn it on, start the plugin and set{" "}
					<code>cost-plugin.json</code> beside this client to{" "}
					<code>{'{"enabled": true, "url": "https://…"}'}</code>.
				</AlertDescription>
			</Alert>
		);
	}
	if (state.status === "error") {
		return (
			<Alert variant="destructive">
				<AlertTitle>Cost Configuration Problem</AlertTitle>
				<AlertDescription>{state.message}</AlertDescription>
			</Alert>
		);
	}
	const { frame, apiPath } = state.settings;
	return (
		<div className="space-y-4">
			{apiPath && <PlatformStatusPanel apiPath={apiPath} />}
			{apiPath && <CloudSummaryPanel apiPath={apiPath} />}
			{frame && <CostFrame origin={frame} />}
		</div>
	);
}

function CostFrame({ origin }: { origin: string }) {
	const src = costViewUrl(origin);
	return (
		<div className="space-y-2">
			<iframe
				title="Cost by application and user"
				src={src}
				className="bg-background h-[calc(100vh-16rem)] min-h-[32rem] w-full rounded-md border"
				referrerPolicy="no-referrer"
				sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox"
			/>
			<p className="text-muted-foreground text-xs">
				Shown with your SEMOSS sign-in. If the view stays blank,{" "}
				<a
					href={src}
					target="_blank"
					rel="noopener noreferrer"
					className="inline-flex items-center gap-1 underline"
				>
					open it in its own tab
					<ExternalLink className="size-3" aria-hidden="true" />
				</a>{" "}
				and check that the plugin allows this page to frame it.
			</p>
		</div>
	);
}
