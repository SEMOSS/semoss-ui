import { useTranslation } from "@semoss/i18n";
import { ErrorState, usePlatformTheme } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { Card, CardContent } from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";
import { cn } from "@semoss/ui/utils";

interface ErrorPageProps {
	/** Fill the main area beside the navigation rather than the whole page. */
	isInnerComponent?: boolean;
	/** Offers Retry in place of reloading the page. */
	onRetry?: () => void;
	/** Whether the retry is running; disables Retry. */
	isRetrying?: boolean;
}

/**
 * Full-page or inner-area error screen with Retry, or Refresh.
 * Built on the shared `ErrorState`, with the theme's own error drawing when it
 * sets one. The wrapper is deliberately transparent so the app's wallpaper
 * shows through and the translucent `Card` has something to blur.
 */
export const ErrorPage = ({
	isInnerComponent = false,
	onRetry,
	isRetrying = false,
}: ErrorPageProps) => {
	const { t } = useTranslation("room");
	const theme = usePlatformTheme<"playground">();
	const src = theme.background.illustrations.error;

	return (
		<div
			className={cn(
				"relative flex w-full items-center justify-center overflow-auto p-6",
				isInnerComponent ? "h-full" : "min-h-svh",
			)}
		>
			<Card className="relative w-full max-w-md">
				<CardContent>
					<ErrorState
						title={t("studio.errorTitle")}
						description={t("studio.errorDescription")}
						illustration={src ? { light: src } : undefined}
						className="h-auto w-auto p-0"
					>
						<div className="mt-2 flex flex-wrap justify-center gap-2">
							{onRetry ? (
								<Button
									type="button"
									disabled={isRetrying}
									onClick={onRetry}
								>
									{isRetrying ? (
										<Spinner aria-hidden="true" />
									) : null}
									{t("studio.retry")}
								</Button>
							) : (
								<Button
									type="button"
									onClick={() => window.location.reload()}
								>
									{t("studio.refresh")}
								</Button>
							)}
						</div>
					</ErrorState>
				</CardContent>
			</Card>
		</div>
	);
};
