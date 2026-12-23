// ACUMEN-DEMO
import { Link } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Card, CardContent } from "@semoss/ui/card";
import { Empty, EmptyContent, EmptyHeader, EmptyTitle } from "@semoss/ui/empty";
import { Skeleton } from "@semoss/ui/skeleton";
import { H2 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { agentImageUrl } from "@/features/agents/api/agent-image";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import { CollaborationPageHeader } from "@/features/collaboration/components/collaboration-page-header";
import {
	type DigitalTwin,
	listTwins,
} from "@/features/digital-twin/api/digital-twin";
import { TWIN_ARCHETYPES } from "@/features/digital-twin/api/twin-archetype";
import { useTwinRead } from "@/features/digital-twin/use-twin-read";
import { twinChatPath } from "@/lib/workspace-paths";
import "./acumen.css";

interface AcumenGroup {
	id: string;
	label: string;
	twins: DigitalTwin[];
}

// where a group sits on the ring round the hub, as percentages of the stage
function ringPoint(index: number, count: number): { x: number; y: number } {
	const angle = -Math.PI / 2 + (index / count) * 2 * Math.PI;
	return { x: 50 + 38 * Math.cos(angle), y: 50 + 36 * Math.sin(angle) };
}

function Members({ twins, max }: { twins: DigitalTwin[]; max: number }) {
	return (
		<ul className="flex flex-wrap justify-center gap-1.5">
			{twins.slice(0, max).map((twin) => (
				<li key={twin.id}>
					<Link
						to={twinChatPath(twin.id)}
						title={twin.name}
						aria-label={`Chat: ${twin.name}`}
					>
						<AgentAvatar
							agent={{
								name: twin.name,
								avatar: agentImageUrl(twin.id),
							}}
							size="sm"
						/>
					</Link>
				</li>
			))}
			{twins.length > max && (
				<li className="text-muted-foreground flex items-center text-xs">
					+{twins.length - max}
				</li>
			)}
		</ul>
	);
}

/** The personas the signed-in person can reach, shown feeding one central Acumen. Demo only. */
export function AcumenPage() {
	const twins = useTwinRead(listTwins);
	const people = [...(twins.data?.mine ?? []), ...(twins.data?.shared ?? [])];
	const groups: AcumenGroup[] = TWIN_ARCHETYPES.map((archetype) => ({
		...archetype,
		twins: people.filter((twin) => twin.archetype === archetype.id),
	})).filter((group) => group.twins.length > 0);
	const untagged = people.filter((twin) => !twin.archetype);
	if (untagged.length > 0)
		groups.push({ id: "none", label: "No archetype yet", twins: untagged });

	return (
		<CollaborationPage>
			<CollaborationPageHeader
				title="Acumen"
				description="What the personas you can reach add up to. Each one feeds the archetype it is tagged with, and the archetypes feed the Acumen."
			/>
			{twins.isLoading && !twins.data ? (
				<Skeleton className="mx-auto aspect-16/10 w-full max-w-5xl rounded-3xl" />
			) : twins.error ? (
				<Alert variant="destructive">
					<AlertTitle>Could not load your personas</AlertTitle>
					<AlertDescription>{twins.error}</AlertDescription>
				</Alert>
			) : people.length === 0 ? (
				<Empty>
					<EmptyHeader>
						<EmptyTitle>
							You do not have any personas yet
						</EmptyTitle>
					</EmptyHeader>
					<EmptyContent>
						<Button
							size="sm"
							nativeButton={false}
							render={<Link to="/twins" />}
						>
							Go to Personas
						</Button>
					</EmptyContent>
				</Empty>
			) : (
				<>
					{/* wide: a ring of archetypes round the hub, with lines that run into it */}
					<div className="relative mx-auto hidden aspect-16/10 w-full max-w-5xl md:block">
						<svg
							aria-hidden="true"
							viewBox="0 0 100 100"
							preserveAspectRatio="none"
							className="text-primary/40 absolute inset-0 size-full"
						>
							{groups.map((group, index) => {
								const { x, y } = ringPoint(
									index,
									groups.length,
								);
								return (
									<line
										key={group.id}
										x1={x}
										y1={y}
										x2={50}
										y2={50}
										stroke="currentColor"
										strokeWidth={1.5}
										vectorEffect="non-scaling-stroke"
										className={
											group.id === "none"
												? "opacity-40"
												: "acumen-feed"
										}
									/>
								);
							})}
						</svg>
						<div className="bg-primary text-primary-foreground absolute top-1/2 left-1/2 flex size-36 -translate-x-1/2 -translate-y-1/2 flex-col items-center justify-center rounded-full text-center shadow-sm">
							<span className="text-2xl font-semibold">
								Acumen
							</span>
							<span className="text-xs opacity-80">
								{people.length}{" "}
								{people.length === 1 ? "persona" : "personas"}
							</span>
						</div>
						{groups.map((group, index) => {
							const { x, y } = ringPoint(index, groups.length);
							return (
								<section
									key={group.id}
									aria-label={group.label}
									style={{ left: `${x}%`, top: `${y}%` }}
									className={cn(
										"absolute w-44 -translate-x-1/2 -translate-y-1/2",
										group.id === "none" && "opacity-60",
									)}
								>
									<Card size="sm">
										<CardContent className="flex flex-col items-center gap-2 text-center">
											<H2 className="text-sm leading-tight font-semibold">
												{group.label}
											</H2>
											<Members
												twins={group.twins}
												max={6}
											/>
										</CardContent>
									</Card>
								</section>
							);
						})}
					</div>
					{/* narrow: the same groups as a list */}
					<div className="flex flex-col gap-4 md:hidden">
						{groups.map((group) => (
							<section key={group.id} aria-label={group.label}>
								<Card size="sm">
									<CardContent className="flex flex-col gap-2">
										<H2 className="text-sm font-semibold">
											{group.label}
										</H2>
										<Members twins={group.twins} max={12} />
									</CardContent>
								</Card>
							</section>
						))}
					</div>
				</>
			)}
		</CollaborationPage>
	);
}
