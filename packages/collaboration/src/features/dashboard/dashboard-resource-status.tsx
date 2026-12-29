import { Link } from "react-router";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button, buttonVariants } from "@semoss/ui/button";
import { Skeleton } from "@semoss/ui/skeleton";

/** Remove raw HTTP request URLs and query strings so widget errors stay concise inside cards. */
export function sanitizeErrorMessage(raw: string): string {
	const normalized = raw.trim();
	if (!normalized) return "Something went wrong. Please try again.";
	if (!/https?:\/\/\S+/i.test(normalized)) return normalized;
	const causeMatch = /\bCause:\s*(.+)$/i.exec(normalized);
	if (causeMatch?.[1]) {
		const cause = causeMatch[1].replace(/https?:\/\/\S+/gi, "").trim();
		if (cause) {
			const prefix = normalized
				.split(/:\s*Failed to execute/i)[0]
				?.trim();
			return prefix && prefix !== normalized
				? `${prefix}: ${cause}`
				: cause;
		}
	}
	const stripped = normalized
		.replace(
			/Failed to execute\s+\w+\s+request\s+to\s+https?:\/\/\S+/gi,
			"Request failed",
		)
		.replace(/https?:\/\/[^\s?]+\?\S+/gi, (url) => {
			try {
				return new URL(url).origin;
			} catch {
				return "";
			}
		})
		.replace(/\s{2,}/g, " ")
		.trim();
	return stripped || "Request failed. Please try again.";
}

/** Backend errors can arrive as raw JSON; show their message, and flag a lost Microsoft sign-in. */
function readError(error: string): { message: string; signIn: boolean } {
	try {
		const parsed: unknown = JSON.parse(error);
		if (parsed && typeof parsed === "object" && "message" in parsed) {
			const rawMessage = String(parsed.message);
			const signIn =
				"type" in parsed &&
				parsed.type === "MICROSOFT" &&
				/log ?in|sign ?in/i.test(rawMessage);
			return { message: sanitizeErrorMessage(rawMessage), signIn };
		}
	} catch {
		// plain text
	}
	return { message: sanitizeErrorMessage(error), signIn: false };
}

/** Widget-local errors preserve the other sections and their last successful snapshots. */
export function DashboardResourceStatus({
	error,
	loading,
	disconnected,
	onRetry,
	onConnect,
	isConnecting,
	hideDisconnectedAction = false,
}: {
	error?: string;
	loading?: boolean;
	disconnected?: string;
	onRetry?: () => void;
	onConnect?: () => void;
	isConnecting?: boolean;
	hideDisconnectedAction?: boolean;
}) {
	if (disconnected)
		return (
			<div className="text-muted-foreground space-y-3 text-sm">
				<p>{disconnected}</p>
				{!hideDisconnectedAction && (
					<div className="flex flex-wrap gap-2">
						{onConnect ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={isConnecting}
								onClick={onConnect}
							>
								{isConnecting
									? "Connecting..."
									: "Connect Microsoft 365"}
							</Button>
						) : (
							<Link
								to="/brain/sources"
								className={buttonVariants({
									variant: "outline",
									size: "sm",
								})}
							>
								Manage connections
							</Link>
						)}
					</div>
				)}
			</div>
		);
	const readable = error ? readError(error) : null;
	if (readable?.signIn)
		return (
			<div className="text-muted-foreground space-y-3 text-sm">
				<p>Sign in to Microsoft to see this.</p>
				{onConnect ? (
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={isConnecting}
						onClick={onConnect}
					>
						{isConnecting
							? "Connecting..."
							: "Connect Microsoft 365"}
					</Button>
				) : (
					<Link
						to="/brain/sources"
						className={buttonVariants({
							variant: "outline",
							size: "sm",
						})}
					>
						Manage connections
					</Link>
				)}
			</div>
		);
	if (readable)
		return (
			<Alert variant="destructive" className="min-w-0 overflow-hidden">
				<AlertDescription className="min-w-0 [overflow-wrap:anywhere] break-words">
					{readable.message}
				</AlertDescription>
				{onRetry && (
					<Button size="sm" variant="outline" onClick={onRetry}>
						Retry
					</Button>
				)}
			</Alert>
		);
	if (loading)
		return (
			<output className="block space-y-3">
				<span className="sr-only">Loading this section</span>
				<Skeleton className="h-16 w-full" />
				<Skeleton className="h-16 w-full" />
			</output>
		);
	return null;
}
