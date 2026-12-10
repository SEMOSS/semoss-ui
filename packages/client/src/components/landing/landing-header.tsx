import {
	Blocks,
	Bot,
	Code2,
	type LucideIcon,
	NotebookPen,
	Workflow,
} from "lucide-react";
import { Badge } from "@semoss/ui/badge";
import {
	Item,
	ItemContent,
	ItemDescription,
	ItemMedia,
	ItemTitle,
} from "@semoss/ui/item";

type LandingCardType = "blocks" | "code" | "agent" | "automation" | "notebook";

const BASE_CARDS: readonly {
	title: string;
	description: string;
	icon: LucideIcon;
	type: LandingCardType;
	testId: string;
	adminOnly: boolean;
}[] = [
	{
		title: "Develop in code",
		description:
			"Choose a framework or start from scratch—code and preview your app seamlessly in our editor!",
		icon: Code2,
		type: "code",
		testId: "new-app-code-btn",
		adminOnly: false,
	},
	{
		title: "Drag and drop blocks",
		description:
			"Drag and drop UI components to make your app come to life. Customize the design of your app in this low code environment.",
		icon: Blocks,
		type: "blocks",
		testId: "new-app-drag-btn",
		adminOnly: false,
	},
	{
		title: "Construct an agent",
		description:
			"Engineer a prompt to interact with your LLM. Structure the text and design inputs to generate the optimal AI response.",
		icon: Bot,
		type: "agent",
		testId: "new-app-agent-btn",
		adminOnly: false,
	},
	{
		title: "Build an automation",
		description:
			"Connect engines, models, and data sources into repeatable automated workflows, triggered manually.",
		icon: Workflow,
		type: "automation",
		testId: "new-app-automation-btn",
		adminOnly: true,
	},
	{
		title: "Run interactive notebooks",
		description:
			"Write and execute code cells, visualize data, and document your analysis in a live, interactive notebook environment.",
		icon: NotebookPen,
		type: "notebook",
		testId: "new-notebook-btn",
		adminOnly: false,
	},
];

interface LandingHeaderProps {
	/** Trigger creation of a new app */
	onCreate: (type: LandingCardType) => void;
	/** Whether the current user is an admin — gates admin-only cards */
	isAdmin: boolean;
}

/**
 * The "Get started" tile grid (`grid-cols-4 gap-3`): one 108px (`h-27`) glass `Item` tile per way
 * to start building, a 34px media column beside the copy, each a button that calls `onCreate`
 * with its type.
 */
export const LandingHeader: React.FC<LandingHeaderProps> = ({
	onCreate = () => null,
	isAdmin,
}) => {
	const cards = BASE_CARDS.filter((card) => !card.adminOnly || isAdmin);

	return (
		<div className="grid w-full grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
			{cards.map((card) => (
				<Item
					key={card.type}
					variant="outline"
					render={
						<button
							type="button"
							data-testid={card.testId}
							onClick={() => onCreate(card.type)}
						/>
					}
					className="grid h-27 cursor-pointer grid-cols-[34px_1fr] content-start items-start gap-2.5 p-3 text-start"
				>
					<ItemMedia variant="icon">
						<card.icon />
					</ItemMedia>
					<ItemContent>
						<ItemTitle>
							{card.title}
							{card.type === "automation" && (
								<Badge variant="outline">Beta</Badge>
							)}
						</ItemTitle>
						<ItemDescription>{card.description}</ItemDescription>
					</ItemContent>
				</Item>
			))}
		</div>
	);
};
