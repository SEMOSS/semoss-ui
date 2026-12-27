import type { ReactNode } from "react";
import { H1, H2 } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { AgentAvatar } from "@/components/common/agent-avatar";
import { topicTone } from "@/features/collaboration/topic-tone";
import "./twin-gallery.css";

interface TwinPageCoverProps {
	/** Stable twin id for its fallback cover color. */
	twinId: string;
	/** Saved twin name and portrait, including any revision for a new upload. */
	name: string;
	portrait: string;
	/** A section inside an already titled twin page can use its own heading. */
	sectionTitle?: string;
	/** Introductory copy or actions below the name. */
	children: ReactNode;
}

/** The twin's portrait and heading across its chat, profile, and document library. */
export function TwinPageCover({
	twinId,
	name,
	portrait,
	sectionTitle,
	children,
}: TwinPageCoverProps) {
	const Heading = sectionTitle ? H2 : H1;
	return (
		<header className="twin-gallery-cover bg-card relative isolate grid min-w-0 grid-cols-[auto_1fr] items-center gap-x-3 gap-y-2 overflow-hidden rounded-xl border p-4 @lg/twins:flex @lg/twins:min-h-48 @lg/twins:border-0 @lg/twins:p-8 @3xl/twins:min-h-52">
			<div
				aria-hidden="true"
				className={cn(
					"twin-gallery-art pointer-events-none absolute inset-0 -z-10 hidden overflow-hidden @lg/twins:block",
					topicTone(twinId),
				)}
			>
				<span
					className="twin-gallery-wash"
					style={{
						backgroundImage: `url("${portrait}")`,
					}}
				/>
			</div>
			<AgentAvatar
				agent={{ name, avatar: portrait }}
				size="lg"
				shape="rounded"
				className="twin-gallery-portrait size-14 @lg/twins:max-w-56"
			/>
			<div className="@lg/twins:text-primary-foreground contents @lg/twins:relative @lg/twins:z-10 @lg/twins:flex @lg/twins:w-3/5 @lg/twins:flex-col @lg/twins:gap-3">
				<Heading className="font-display min-w-0 text-3xl leading-none font-medium tracking-tight wrap-anywhere @lg/twins:text-4xl @3xl/twins:text-5xl">
					{sectionTitle ?? name}
				</Heading>
				{children}
			</div>
		</header>
	);
}
