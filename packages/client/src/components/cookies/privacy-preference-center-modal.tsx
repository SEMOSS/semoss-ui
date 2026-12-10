import { useEffect, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { usePlatformTheme } from "@/hooks/use-platform-theme";

interface PrivacyPreferenceCenterProps {
	/** determines if the modal is displayed or not */
	isOpen: boolean;

	/** function called when the user attempts to close the modal. */
	onClose: (open: boolean) => void;
}

/**
 * The theme's cookie policies, a tab for each in the theme's order, or its
 * modal body when it lists none.
 */
export const PrivacyPreferenceCenterModal = (
	props: PrivacyPreferenceCenterProps,
) => {
	const { isOpen, onClose } = props;
	const theme = usePlatformTheme();
	const [cookiePolicyOrder, setCookiePolicyOrder] = useState<string[]>([]);
	const [cookiePolicies, setCookiePolicies] = useState<
		Record<string, unknown>
	>({});
	const [cookiePolicyModalHeader, setCookiePolicyModalHeader] = useState("");
	const [cookiePolicyModalBody, setCookiePolicyModalBody] = useState("");
	const [selectedTab, setTab] = useState<string>("0");

	useEffect(() => {
		try {
			const order = theme.cookiePolicyOrderReact
				? theme.cookiePolicyOrderReact
				: [];
			setCookiePolicyOrder(order);
			const policies = theme.cookiePoliciesReact
				? theme.cookiePoliciesReact
				: {};
			setCookiePolicies(policies);
			const body = theme.cookiePolicyModalBodyReact
				? theme.cookiePolicyModalBodyReact
				: "";
			setCookiePolicyModalBody(body);
			const header = theme.cookiePolicyModalHeaderReact
				? theme.cookiePolicyModalHeaderReact
				: "Privacy Preference Center";
			setCookiePolicyModalHeader(header);
		} catch {
			console.error(
				"Unable to parse theme for Privacy Preference Center",
			);
		}
	}, [theme]);

	const renderPoliciesContent = () => {
		if (
			cookiePolicyOrder.length > 0 &&
			Object.keys(cookiePolicies).length > 0
		) {
			const policy =
				cookiePolicies[cookiePolicyOrder[Number(selectedTab)]];
			return (
				<div className="grid grid-cols-[250px_1fr] gap-6">
					<Tabs
						value={selectedTab}
						onValueChange={(val) => setTab(val)}
						className="flex flex-col"
					>
						<TabsList className="flex h-auto flex-col items-stretch gap-1 bg-transparent p-0">
							{cookiePolicyOrder.map((name, idx) => (
								<TabsTrigger
									value={String(idx)}
									// biome-ignore lint/suspicious/noArrayIndexKey: no stable key available
									key={`tab-${name}-${idx}`}
									className="justify-start"
								>
									{name}
								</TabsTrigger>
							))}
						</TabsList>
					</Tabs>

					<div
						className="[&_a]:text-primary pt-6 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:opacity-80"
						id="modal-content"
						// biome-ignore lint/security/noDangerouslySetInnerHtml: third-party cookie script content
						dangerouslySetInnerHTML={{
							__html: typeof policy === "string" ? policy : "",
						}}
					/>
				</div>
			);
		}
		return (
			<div
				className="[&_a]:text-primary p-4 pt-0 [&_a]:underline [&_a]:underline-offset-4 [&_a:hover]:opacity-80"
				id="cookie-modal-body"
				// biome-ignore lint/security/noDangerouslySetInnerHtml: third-party cookie script content
				dangerouslySetInnerHTML={{
					__html: cookiePolicyModalBody,
				}}
			/>
		);
	};

	return (
		<Dialog open={isOpen} onOpenChange={onClose}>
			<DialogContent
				aria-describedby={undefined}
				className="max-h-[85vh] overflow-y-auto sm:max-w-3xl"
			>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						{cookiePolicyModalHeader}
					</DialogTitle>
				</DialogHeader>

				<div className="border-border w-full border-y pb-4">
					{renderPoliciesContent()}
				</div>

				<DialogFooter>
					<Button onClick={() => onClose(false)}>Close</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
