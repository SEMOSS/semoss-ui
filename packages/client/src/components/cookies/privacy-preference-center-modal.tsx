import { useState } from "react";
import { usePlatformTheme } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Tabs, TabsList, TabsTrigger } from "@semoss/ui/tabs";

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
	const { html, cookies } = usePlatformTheme<"client">();
	const { policies } = cookies;
	const cookiePolicyModalBody = html.cookieModalBody;
	const cookiePolicyModalHeader =
		html.cookieModalHeader || "Privacy Preference Center";
	const [selectedTab, setTab] = useState<string>("0");

	const renderPoliciesContent = () => {
		if (policies.length > 0) {
			const policy = policies[Number(selectedTab)]?.html ?? "";
			return (
				<div className="grid grid-cols-[250px_1fr] gap-6">
					<Tabs
						value={selectedTab}
						onValueChange={(val) => setTab(val)}
						className="flex flex-col"
					>
						<TabsList className="flex h-auto flex-col items-stretch gap-1 bg-transparent p-0">
							{policies.map(({ name }, idx) => (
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
							__html: policy,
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
