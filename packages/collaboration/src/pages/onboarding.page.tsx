import { useEffect, useState } from "react";
import { Navigate } from "react-router";
import { useInsight } from "@semoss/sdk/react";
import { LiveOnboarding } from "@/features/onboarding/live-onboarding";
import { Onboarding } from "@/features/onboarding/onboarding";
import { getSetupState } from "@/features/onboarding/onboarding-api";

/** First run: Welcome + optional personalization in live mode, or full 8-step setup when Brain is enabled. */
export function OnboardingPage() {
	const { actions } = useInsight();
	const [setup, setSetup] = useState<{
		brainEnabled?: boolean;
		setupDone?: boolean;
		microsoftSignedIn?: boolean;
	} | null>(null);

	useEffect(() => {
		let active = true;
		getSetupState(actions)
			.then((result) => {
				if (active) setSetup(result);
			})
			.catch(() => {
				if (active) setSetup({ brainEnabled: true });
			});
		return () => {
			active = false;
		};
	}, [actions]);

	if (!setup)
		return (
			<div className="text-muted-foreground p-8 text-sm">
				Preparing your workspace...
			</div>
		);

	if (setup.brainEnabled === false) {
		if (setup.setupDone === true) return <Navigate to="/" replace />;
		return (
			<LiveOnboarding
				actions={actions}
				initialMicrosoftSignedIn={setup.microsoftSignedIn === true}
			/>
		);
	}

	return <Onboarding actions={actions} />;
}
