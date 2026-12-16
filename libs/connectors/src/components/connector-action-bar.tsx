import {
	DownloadIcon,
	ExternalLinkIcon,
	MessageSquarePlusIcon,
	XIcon,
} from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	Button,
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "@semoss/ui/next";
import { safeHttpsUrl } from "@semoss/utility/browser";
import { ConnectorSavedMark } from "./connector-saved-mark";

/** Props for {@link ConnectorActionBar}. */
interface ConnectorActionBarProps {
	/** Adds what is open to the conversation. Left out when not given. */
	onAddToContext?: () => void;
	/** Saves what is open into the insight's files. */
	onSave: () => void;
	/** The save action's label, such as `Save to Chat files`. */
	saveLabel: string;
	/**
	 * Set when the host already holds what is open, such as `In This Persona`:
	 * the bar says so in place of its save button.
	 */
	savedLabel?: string;
	/**
	 * Takes what is open out of the host. With `savedLabel`, a button beside
	 * the chip offers it.
	 */
	onUnsave?: () => void;
	/** The remove action's label, such as `Remove from Persona`. */
	unsaveLabel?: string;
	/** Opens it in its own app. Shown only when it is an absolute HTTPS URL. */
	webUrl?: string;
	/** The app's name, for the open action. */
	serviceName: string;
	/** Stops the actions while it is being saved. */
	isBusy?: boolean;
	/** More buttons, after the standard ones. */
	children?: ReactNode;
}

/**
 * The actions for an open email, thread, chat, or event: add it to the
 * conversation, save it into the insight's files, or open it in its own app.
 * What the host already holds says so where it would be saved, beside a button
 * to take it out when the host allows it.
 */
export const ConnectorActionBar = ({
	onAddToContext,
	onSave,
	saveLabel,
	savedLabel,
	onUnsave,
	unsaveLabel,
	webUrl,
	serviceName,
	isBusy = false,
	children,
}: ConnectorActionBarProps) => {
	const { t } = useTranslation("connectors");
	const href = safeHttpsUrl(webUrl);

	return (
		<div className="flex flex-wrap items-center gap-1">
			{onAddToContext ? (
				<Button
					size="sm"
					className="h-8 px-2 text-xs shadow-none aria-disabled:opacity-50"
					aria-disabled={isBusy || undefined}
					onClick={isBusy ? undefined : onAddToContext}
				>
					<MessageSquarePlusIcon aria-hidden />
					{t("actions.addToContext")}
				</Button>
			) : null}
			{savedLabel ? (
				<>
					{/* as tall as the button it stands in for */}
					<span className="bg-primary/10 flex h-8 items-center gap-1.5 rounded-md px-2 text-xs font-medium">
						<ConnectorSavedMark />
						{savedLabel}
					</span>
					{onUnsave && unsaveLabel ? (
						<Button
							variant="outline"
							size="sm"
							className="h-8 px-2 text-xs shadow-none aria-disabled:opacity-50"
							aria-disabled={isBusy || undefined}
							onClick={isBusy ? undefined : onUnsave}
						>
							<XIcon aria-hidden />
							{unsaveLabel}
						</Button>
					) : null}
				</>
			) : (
				<Button
					variant="outline"
					size="sm"
					className="h-8 px-2 text-xs shadow-none aria-disabled:opacity-50"
					aria-disabled={isBusy || undefined}
					onClick={isBusy ? undefined : onSave}
				>
					<DownloadIcon aria-hidden />
					{saveLabel}
				</Button>
			)}
			{href ? (
				<Tooltip disableHoverableContent={false}>
					<TooltipTrigger asChild>
						<Button
							variant="ghost"
							size="sm"
							className="h-8 px-2 text-xs"
							asChild
						>
							<a
								href={href}
								target="_blank"
								rel="noopener noreferrer"
							>
								<ExternalLinkIcon aria-hidden />
								{t("actions.openIn", { service: serviceName })}
							</a>
						</Button>
					</TooltipTrigger>
					<TooltipContent>
						{t("actions.openIn", { service: serviceName })}
					</TooltipContent>
				</Tooltip>
			) : null}
			{children}
		</div>
	);
};
