import { LoaderCircleIcon, MessageSquarePlusIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Item } from "@semoss/ui/item";
import { cn } from "@semoss/ui/utils";
import { ConnectorIconButton } from "../components/connector-icon-button";
import { ConnectorItemMenu } from "../components/connector-item-menu";
import type { ConnectorItemRowProps } from "../components/connector-item-row";

/** A narrow mail row: sender and date precede a two-line subject. */
export const MailCompactRow = ({
	itemKey,
	title,
	description,
	meta,
	isEmphasized,
	onOpen,
	openLabel,
	isBusy,
	actions,
}: ConnectorItemRowProps) => {
	const { t } = useTranslation("connectors");
	return (
		<ConnectorItemMenu actions={actions}>
			<li
				className="border-border border-b px-1.5 py-0.5 last:border-b-0"
				aria-busy={isBusy || undefined}
			>
				<Item
					size="xs"
					className={cn(
						"focus-within:bg-accent hover:bg-accent/60 min-w-0 flex-nowrap gap-1 pe-2",
						isEmphasized && "bg-accent/30",
					)}
				>
					<Button
						type="button"
						variant="ghost"
						className="h-auto min-w-0 flex-1 flex-col items-stretch gap-1 rounded-none p-0 text-start font-normal whitespace-normal hover:bg-transparent dark:hover:bg-transparent"
						aria-label={openLabel}
						data-item-key={itemKey}
						onClick={onOpen}
					>
						<span className="text-muted-foreground flex min-w-0 items-center gap-2 text-xs">
							{isEmphasized ? (
								<span
									aria-hidden
									className="bg-info size-2 shrink-0 rounded-full"
								/>
							) : null}
							<span
								className="min-w-0 flex-1 truncate"
								title={description}
							>
								{description}
							</span>
							<span className="shrink-0 tabular-nums">
								{meta}
							</span>
						</span>
						<span
							className={cn(
								"text-foreground line-clamp-2 min-w-0 text-sm wrap-anywhere",
								isEmphasized && "font-medium",
							)}
							title={title}
						>
							{title}
						</span>
					</Button>
					{actions?.onAddToContext ? (
						<ConnectorIconButton
							icon={
								isBusy
									? LoaderCircleIcon
									: MessageSquarePlusIcon
							}
							label={t("actions.addToChat")}
							ariaLabel={t("actions.named", {
								action: t("actions.addToChat"),
								name: title,
							})}
							isInactive={isBusy}
							isSpinning={isBusy}
							onClick={actions.onAddToContext}
						/>
					) : null}
				</Item>
			</li>
		</ConnectorItemMenu>
	);
};
