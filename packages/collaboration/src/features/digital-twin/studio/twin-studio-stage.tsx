import { Camera, Sparkles } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@semoss/ui/next";
import type { Mood } from "./twin-studio-model";

interface StageProps {
	mood: Mood;
	image?: string;
	reference?: string;
	busy?: boolean;
	onMissing?: () => void;
	label: string;
	children?: ReactNode;
}

/** Keep the reference in view until a model-generated portrait is ready to take its place. */
export function TwinStudioStage({
	mood,
	image,
	reference,
	busy,
	onMissing,
	label,
	children,
}: StageProps) {
	return (
		<figure
			className={cn(
				"relative flex min-w-0 flex-col items-center justify-center gap-3 overflow-hidden px-4 py-3 transition-colors motion-reduce:transition-none @3xl/studio:p-7",
				{
					"bg-chart-4/15": mood === "warm",
					"bg-chart-2/10": mood === "calm",
					"bg-primary/10": mood === "bold",
					"bg-assistant/10": mood === "playful",
				},
			)}
		>
			<div
				className={cn(
					"relative flex w-full min-w-0 items-center justify-center",
					image ? "h-48 @3xl/studio:h-96" : "h-28 @3xl/studio:h-72",
				)}
			>
				{image ? (
					<img
						key={label}
						className="twin-studio-print h-auto max-h-full w-auto max-w-full rounded-xl object-contain"
						src={image}
						alt={label}
					/>
				) : (
					<div className="border-foreground/15 bg-card/70 relative grid aspect-square h-4/5 max-w-full place-items-center rounded-full border p-2 @3xl/studio:p-3">
						<div
							aria-hidden
							className={cn(
								"border-foreground/10 absolute -inset-3 rounded-full border @3xl/studio:-inset-6",
								busy && "motion-safe:animate-ping",
							)}
						/>
						<div
							aria-hidden
							className="border-foreground/5 absolute -inset-5 rounded-full border @3xl/studio:-inset-12"
						/>
						{reference ? (
							<img
								className="absolute size-full rounded-full object-cover p-2"
								src={reference}
								alt={label}
								onError={onMissing}
							/>
						) : onMissing ? (
							<Camera
								aria-hidden
								className="text-muted-foreground size-10"
							/>
						) : (
							<Sparkles
								aria-hidden
								className="text-assistant size-10"
							/>
						)}
					</div>
				)}
			</div>
			<figcaption className="text-foreground relative text-center text-sm font-medium">
				{children ?? label}
			</figcaption>
		</figure>
	);
}
