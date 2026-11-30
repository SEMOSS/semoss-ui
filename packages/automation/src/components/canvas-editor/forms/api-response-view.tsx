import { Badge, Small } from "@semoss/ui/next";

export interface ApiResponseData {
	status: number;
	headers: Record<string, string>;
	body: unknown;
	truncated: boolean;
	durationMs: number;
}

function statusTone(status: number): "default" | "secondary" | "destructive" {
	if (status >= 400) return "destructive";
	if (status >= 300) return "secondary";
	return "default";
}

/** Shows a call's status, timing, headers and body. */
export function ApiResponseView({ response }: { response: ApiResponseData }) {
	return (
		<div className="flex flex-col gap-2 rounded-md border border-border p-3">
			<div className="flex items-center gap-2">
				<Badge variant={statusTone(response.status)}>
					{response.status}
				</Badge>
				<Small className="text-muted-foreground">
					{response.durationMs} ms
					{response.truncated ? " · body cut off" : ""}
				</Small>
			</div>
			<details>
				<summary className="cursor-pointer text-sm">Headers</summary>
				<pre className="mt-1 overflow-auto text-xs">
					{Object.entries(response.headers)
						.map(([name, value]) => `${name}: ${value}`)
						.join("\n")}
				</pre>
			</details>
			<pre className="max-h-80 overflow-auto rounded bg-muted/40 p-2 text-xs">
				{response.body === null || response.body === undefined
					? ""
					: typeof response.body === "string"
						? response.body
						: JSON.stringify(response.body, null, 2)}
			</pre>
		</div>
	);
}
