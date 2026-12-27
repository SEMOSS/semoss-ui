import { ArrowUpRight } from "lucide-react";
import { Badge } from "@semoss/ui/badge";
import { surfaceVariants } from "@semoss/ui/surface";
import { cn } from "@semoss/ui/utils";

type LandingCardType = "blocks" | "code" | "agent" | "automation" | "notebook";

/**
 * The board's start tiles, in order. `tone` colours the preview mock's tile and first line, so
 * neighbouring tiles read apart without a category colour.
 */
const BASE_CARDS: readonly {
	title: string;
	description: string;
	type: LandingCardType;
	testId: string;
	adminOnly: boolean;
	tone: string;
}[] = [
	{
		title: "Develop in code",
		description:
			"Choose a framework or start from scratch, and preview your app as you code.",
		type: "code",
		testId: "new-app-code-btn",
		adminOnly: false,
		tone: "bg-foreground",
	},
	{
		title: "Drag and drop blocks",
		description:
			"Drag UI blocks onto a page and shape the design in a low-code canvas.",
		type: "blocks",
		testId: "new-app-drag-btn",
		adminOnly: false,
		tone: "bg-muted-foreground/70",
	},
	{
		title: "Construct an agent",
		description:
			"Engineer a prompt for your LLM and structure its text and design inputs.",
		type: "agent",
		testId: "new-app-agent-btn",
		adminOnly: false,
		tone: "bg-muted-foreground/40",
	},
	{
		title: "Build an automation",
		description:
			"Connect engines, models and data sources into repeatable workflows.",
		type: "automation",
		testId: "new-app-automation-btn",
		adminOnly: true,
		tone: "bg-foreground",
	},
	{
		title: "Run interactive notebooks",
		description:
			"Write and run code cells, chart your data and keep the analysis live.",
		type: "notebook",
		testId: "new-notebook-btn",
		adminOnly: false,
		tone: "bg-muted-foreground/70",
	},
];

interface LandingHeaderProps {
	/** Trigger creation of a new app */
	onCreate: (type: LandingCardType) => void;
	/** Whether the current user is an admin — gates admin-only cards */
	isAdmin: boolean;
}

/**
 * The "Get started" tile grid (`grid-cols-4 gap-3`), per the board: one card-material tile per
 * way to start building, each a button that calls `onCreate` with its type. A tile holds its
 * title, a two-line description, a "Get Started" cue, and a 108px (`h-27`) preview mock. The
 * tile is a button rather than a `Card` because `Card` renders a `div` only.
 */
export const LandingHeader: React.FC<LandingHeaderProps> = ({
	onCreate = () => null,
	isAdmin,
}) => {
	const cards = BASE_CARDS.filter((card) => !card.adminOnly || isAdmin);

	return (
		<div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
			{cards.map((card) => (
				<button
					key={card.type}
					type="button"
					data-testid={card.testId}
					onClick={() => onCreate(card.type)}
					className={cn(
						surfaceVariants({ material: "card" }),
						"hover:bg-accent focus-visible:border-ring focus-visible:ring-ring/25 flex cursor-pointer flex-col gap-2 rounded-3xl p-4 text-start transition-colors outline-none focus-visible:ring-3",
					)}
				>
					<span className="flex items-center gap-1.5 text-sm font-medium">
						{card.title}
						{card.type === "automation" && (
							<Badge variant="info">Beta</Badge>
						)}
					</span>
					<span className="text-muted-foreground min-h-14 text-xs">
						{card.description}
					</span>
					<span className="inline-flex items-center gap-1 text-xs font-medium">
						Get Started
						<ArrowUpRight className="size-3.5" />
					</span>
					<span
						aria-hidden="true"
						className="bg-secondary flex h-27 gap-2.5 overflow-hidden rounded-xl p-3"
					>
						<span
							className={cn(
								"w-8.5 shrink-0 rounded-md opacity-80",
								card.tone,
							)}
						/>
						<span className="flex flex-1 flex-col gap-1.5">
							<span
								className={cn(
									"h-1.5 w-7/10 rounded-full",
									card.tone,
								)}
							/>
							<span className="bg-muted h-1.5 w-23/50 rounded-full" />
							<span className="bg-muted h-1.5 w-29/50 rounded-full" />
							<span className="bg-muted h-1.5 w-17/50 rounded-full" />
						</span>
					</span>
				</button>
			))}
		</div>
	);
};
