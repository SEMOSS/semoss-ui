import { useId, useState } from "react";
import { usePlatformTheme } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import { Label } from "@semoss/ui/label";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { useTheme } from "@semoss/ui/theme-provider";
import { AppName } from "@/components/common/brand";
/**
 * Uses the app's existing persisted theme, including the system preference. Renders nothing when
 * the platform theme turns dark mode off, since `PlatformTheme` then holds every user on light.
 */
export function AppearanceSettings() {
	const { theme, setTheme } = useTheme();
	const [error, setError] = useState("");
	const id = useId();
	const { enableDarkMode } = usePlatformTheme<"collaboration">().featureFlags;
	if (!enableDarkMode) return null;
	return (
		<section className="min-w-0" aria-labelledby={`${id}-title`}>
			<Card>
				<CardHeader className="border-b">
					<CardTitle id={`${id}-title`}>Appearance</CardTitle>
					<CardDescription>
						Choose how <AppName /> looks. Changes apply immediately
						and are saved in this browser.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<RadioGroup
						aria-label="Theme"
						value={theme}
						className="divide-border gap-0 divide-y"
						onValueChange={(value) => {
							if (
								value !== "light" &&
								value !== "dark" &&
								value !== "system"
							)
								return;
							try {
								setTheme(value);
								setError("");
							} catch {
								setError(
									"Your theme could not be saved in this browser. Allow browser storage and try again.",
								);
							}
						}}
					>
						{[
							{
								value: "light",
								label: "Light",
								description: "A light background.",
							},
							{
								value: "dark",
								label: "Dark",
								description: "A dark background.",
							},
							{
								value: "system",
								label: "System",
								description:
									"Follow your device’s appearance setting.",
							},
						].map(({ value, label, description }) => (
							<Label
								key={value}
								htmlFor={`${id}-${value}`}
								className="flex min-h-16 cursor-pointer items-center gap-4 py-4"
							>
								<RadioGroupItem
									className="border-muted-foreground"
									id={`${id}-${value}`}
									value={value}
									aria-labelledby={`${id}-${value}-label`}
									aria-describedby={`${id}-${value}-description`}
								/>
								<span className="min-w-0 space-y-1">
									<span
										id={`${id}-${value}-label`}
										className="block text-base font-medium"
									>
										{label}
									</span>
									<span
										id={`${id}-${value}-description`}
										className="text-muted-foreground block text-base font-normal"
									>
										{description}
									</span>
								</span>
							</Label>
						))}
					</RadioGroup>
					{error && (
						<Alert variant="destructive" className="mt-4">
							<AlertDescription>{error}</AlertDescription>
						</Alert>
					)}
				</CardContent>
			</Card>
		</section>
	);
}
