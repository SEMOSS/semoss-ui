import { Home, OctagonAlert } from "lucide-react";
import { useNavigate } from "react-router";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { useTheme } from "@semoss/ui/theme-provider";
import { H2, P } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { usePlaygroundTheme } from "@/hooks/use-playground-theme";

interface ErrorPageProps {
	/** Fill the main area beside the navigation rather than the whole page. */
	isInnerComponent?: boolean;
	/** Offers Retry in place of going home or reloading. */
	onRetry?: () => void;
	/** Whether the retry is running; disables Retry. */
	isRetrying?: boolean;
}

export const ErrorPage = ({
	isInnerComponent = false,
	onRetry,
	isRetrying = false,
}: ErrorPageProps) => {
	const { t } = useTranslation("room");
	const navigate = useNavigate();
	const theme = usePlaygroundTheme();
	const { resolvedTheme } = useTheme();
	const src =
		resolvedTheme === "dark"
			? theme.background.illustrations.errorDark
			: theme.background.illustrations.error;

	return (
		<div
			className={cn(
				"bg-background relative flex w-full items-center justify-center overflow-auto p-6",
				isInnerComponent ? "h-full" : "min-h-svh",
			)}
		>
			{src && (
				<img
					src={src}
					alt=""
					className="pointer-events-none absolute inset-0 h-full w-full object-cover"
				/>
			)}
			<div className="bg-card relative flex w-full max-w-md flex-col items-center gap-4 rounded-xl border p-6 text-center">
				<OctagonAlert
					className="text-destructive size-10"
					aria-hidden="true"
				/>
				<H2 className="text-2xl">{t("studio.errorTitle")}</H2>
				<P className="text-muted-foreground text-base">
					{t("studio.errorDescription")}
				</P>
				<div className="flex flex-wrap justify-center gap-2">
					{onRetry ? (
						<Button
							type="button"
							disabled={isRetrying}
							onClick={onRetry}
						>
							{isRetrying ? <Spinner aria-hidden="true" /> : null}
							{t("studio.retry")}
						</Button>
					) : (
						<>
							<Button
								type="button"
								onClick={() => navigate("/")}
								variant="outline"
							>
								<Home aria-hidden="true" />
								{t("studio.backHome")}
							</Button>
							<Button
								type="button"
								onClick={() => window.location.reload()}
							>
								{t("studio.refresh")}
							</Button>
						</>
					)}
				</div>
			</div>
		</div>
	);
};
