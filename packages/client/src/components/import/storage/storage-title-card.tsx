/** biome-ignore-all lint/a11y/noStaticElementInteractions: TODO */
/** biome-ignore-all lint/a11y/useKeyWithClickEvents: TODO */
// biome-ignore-all lint/correctness/useExhaustiveDependencies: TODO
import { useEffect, useRef, useState } from "react";
import {
	Tooltip,
	TooltipContent,
	TooltipProvider,
	TooltipTrigger,
} from "@semoss/ui/tooltip";
import type { Storage } from "./storage-import.constants";

interface StorageTileCardProps {
	storage: Storage;
	onSelect?: (storage: Storage) => void;
}

export const StorageTitleCard: React.FC<StorageTileCardProps> = ({
	storage,
	onSelect,
}) => {
	const textRef = useRef<HTMLParagraphElement>(null);
	const [isTruncated, setIsTruncated] = useState(false);

	useEffect(() => {
		if (textRef.current) {
			setIsTruncated(
				textRef.current.scrollWidth > textRef.current.clientWidth,
			);
		}
	}, [storage.name]);

	const cardContent = (
		<div
			data-testid={`storage-card-${storage.id}`}
			className={`border-border bg-card flex min-h-[200px] w-full flex-col items-start gap-3 rounded-lg border p-4 transition-all sm:w-[215px] ${
				storage.disable
					? "cursor-auto opacity-60"
					: "hover:border-primary cursor-pointer hover:shadow-sm"
			}`}
			onClick={!storage.disable ? () => onSelect?.(storage) : undefined}
		>
			<div className="flex w-full items-start justify-between">
				<div className="from-primary/10 to-primary/5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-linear-to-br">
					<img
						src={storage.icon}
						alt={storage.name}
						className="h-6 w-6 rounded object-contain"
					/>
				</div>
				{storage.disable && (
					<span className="bg-muted text-muted-foreground rounded-full px-2.5 py-0.5 text-xs whitespace-nowrap">
						Coming Soon
					</span>
				)}
			</div>

			<div className="flex w-full flex-col gap-1">
				<TooltipProvider>
					<Tooltip>
						<TooltipTrigger
							delay={300}
							render={
								<p
									ref={textRef}
									data-testid={`storage-name-${storage.id}`}
									className="text-foreground overflow-hidden text-sm font-medium text-ellipsis whitespace-nowrap"
								/>
							}
						>
							{storage.name}
						</TooltipTrigger>
						{isTruncated && (
							<TooltipContent side="top" className="max-w-xs">
								<p className="text-sm">{storage.name}</p>
							</TooltipContent>
						)}
					</Tooltip>
				</TooltipProvider>
				<p className="text-muted-foreground line-clamp-2 text-xs">
					{storage.description || "Connect to storage service"}
				</p>
			</div>

			{!storage.disable ? (
				<button
					type="button"
					className="text-primary hover:text-primary/80 w-full px-0 py-0 text-left text-xs"
					onClick={(e) => {
						e.stopPropagation();
						// Add docs navigation logic here if needed
					}}
				>
					Docs
				</button>
			) : (
				<div />
			)}
		</div>
	);

	return cardContent;
};
