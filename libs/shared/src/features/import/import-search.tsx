import { UploadIcon } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { SearchInput } from "@semoss/ui/search-input";

export interface ImportSearchProps {
	/** The query. */
	value: string;
	/** Called as the query changes. */
	onValueChange: (value: string) => void;
	/** Placeholder, such as "Search". */
	placeholder: string;
	/** Opens the upload dialog; omit to hide the Upload button. */
	onUpload?: () => void;
	/** Accessible name of the Upload button. */
	uploadLabel?: string;
	/** Prefix for the search and upload test ids (e.g. "database"). */
	testIdPrefix?: string;
}

/** A catalog's search row: a full-width search with an icon Upload button at the end. */
export const ImportSearch = ({
	value,
	onValueChange,
	placeholder,
	onUpload,
	uploadLabel,
	testIdPrefix,
}: ImportSearchProps) => (
	<div className="flex items-center gap-2">
		<SearchInput
			value={value}
			onValueChange={onValueChange}
			delay={0}
			placeholder={placeholder}
			aria-label={placeholder}
			className="flex-1"
			data-testid={testIdPrefix ? `${testIdPrefix}-search` : undefined}
		/>
		{onUpload ? (
			<Button
				type="button"
				variant="outline"
				size="icon"
				aria-label={uploadLabel}
				title={uploadLabel}
				onClick={onUpload}
				data-testid={
					testIdPrefix ? `${testIdPrefix}-upload-button` : undefined
				}
			>
				<UploadIcon aria-hidden="true" />
			</Button>
		) : null}
	</div>
);
