import { ExternalLinkIcon } from "lucide-react";
import { useIteratorPixel } from "@semoss/sdk/react";
import { type Engine, EngineSubtypeIcon } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { CommandGroup, CommandItem } from "@semoss/ui/command";
import { Spinner } from "@semoss/ui/spinner";
import { useNavigate } from "@/hooks/useNavigate";

const LIMIT = 5;

interface PlatformSearchEngineProps {
	/** Name of the group */
	name: string;

	/** Types of engines to pre-filter on */
	type: Engine["engine_type"] | "GUARDRAIL";

	/** Search to filter on */
	search: string;

	/** Callback when an engine is selected */
	onSelect: (engine: Engine) => void;
}

export const PlatformSearchEngine = ({
	name,
	type,
	search,
	onSelect,
}: PlatformSearchEngineProps) => {
	const navigate = useNavigate();

	/**
	 * Get all of the engines with lazy loading
	 */
	const getEngines = useIteratorPixel<Engine[], Engine>(
		(limit, offset) => {
			return `MyEngines(${search ? `filterWord=["${search}"], ` : ""} engineTypes=["${type}"], limit=[${limit}], offset=[${offset}]);`;
		},
		(response) => {
			// if its less than the limit, we know its the end
			if (response.length < LIMIT) {
				return -1;
			}

			return Infinity;
		},
		(response) => {
			return response;
		},
		{
			limit: LIMIT,
		},
		[search],
	);

	// don't show if there are none
	if (getEngines.data.length === 0) {
		return null;
	}

	return (
		<CommandGroup heading={name}>
			{getEngines.data.map((engine) => {
				const engineId = engine.engine_id;
				const engineName =
					engine.engine_display_name || engine.engine_name;
				// MyEngines returns engine_subtype; its database_subtype and
				// app_subtype aliases select the same column, so a fallback to
				// them could never produce a different value.
				const engineSubtype = engine.engine_subtype;
				return (
					<CommandItem
						key={engineId}
						value={engineId}
						className="group rounded-md px-2 py-2.5"
						onSelect={() => {
							// manually navigate since it doesn't propagate with a link
							navigate(`/${type.toLowerCase()}/${engineId}`);

							// close it
							onSelect(engine);
						}}
					>
						<EngineSubtypeIcon
							engineType={type}
							engineSubtype={engineSubtype}
							alt={`${engineName} icon`}
							className="size-8 shrink-0 object-contain"
						/>
						<div className="flex flex-1 flex-col truncate">
							<span className="truncate text-sm font-medium">
								{engineName}
							</span>
							<span className="text-muted-foreground truncate text-xs">
								{engineId}
							</span>
							{engine.description && (
								<span className="text-muted-foreground line-clamp-1 text-xs">
									{engine.description}
								</span>
							)}
						</div>
						<a
							className="text-muted-foreground hover:bg-accent hover:text-accent-foreground rounded-sm p-1 transition-colors"
							target="_blank"
							href={`./#/${type.toLowerCase()}/${engineId}`}
							onClick={(e) => {
								e.stopPropagation();
							}}
							rel="noopener"
						>
							<ExternalLinkIcon />
						</a>
					</CommandItem>
				);
			})}

			{/* Loading more indicator */}
			{getEngines.isLoading && getEngines.data.length > 0 && (
				<div className="flex items-center justify-center p-2">
					<Spinner className="size-4" />
				</div>
			)}
			{!getEngines.isLoading && getEngines.hasMore && (
				<div className="flex items-center justify-center">
					<Button
						className="text-muted-foreground h-7 rounded-md text-xs"
						size="sm"
						variant="ghost"
						onClick={() => getEngines.next()}
					>
						Load more
					</Button>
				</div>
			)}
		</CommandGroup>
	);
};
