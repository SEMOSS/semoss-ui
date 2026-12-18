import { type LucideIcon, SearchIcon, XIcon } from "lucide-react";
import { useId } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	InputGroup,
	InputGroupAddon,
	InputGroupButton,
	InputGroupInput,
} from "@semoss/ui/input-group";
import { Muted } from "@semoss/ui/typography";

/** Props for {@link ConnectorSearchField}. */
interface ConnectorSearchFieldProps {
	/** What is typed. */
	value: string;
	/** Called as the user types. */
	onChange: (value: string) => void;
	/** The hint, also read as the field's name. */
	placeholder: string;
	/** How the search reads what is typed, shown under the field when given. */
	description?: string;
	/** Drawn at the start of the field. Defaults to a lens. */
	icon?: LucideIcon;
}

/** A viewer's search box, with a button to clear it. */
export const ConnectorSearchField = ({
	value,
	onChange,
	placeholder,
	description,
	icon: Icon = SearchIcon,
}: ConnectorSearchFieldProps) => {
	const { t } = useTranslation("connectors");
	const descriptionId = useId();

	// the description follows the field rather than wrapping it, so the field
	// keeps its place, and its focus, when the description comes and goes
	return (
		<>
			<InputGroup className="bg-background h-8 rounded-md shadow-none">
				<InputGroupInput
					type="search"
					value={value}
					placeholder={placeholder}
					aria-label={placeholder}
					aria-describedby={description ? descriptionId : undefined}
					onChange={(event) => onChange(event.target.value)}
				/>
				<InputGroupAddon>
					<Icon aria-hidden />
				</InputGroupAddon>
				{value ? (
					<InputGroupAddon align="inline-end">
						<InputGroupButton
							size="icon-xs"
							aria-label={t("common.clearSearch")}
							onClick={() => onChange("")}
						>
							<XIcon aria-hidden />
						</InputGroupButton>
					</InputGroupAddon>
				) : null}
			</InputGroup>
			{description ? (
				<Muted id={descriptionId} className="text-xs">
					{description}
				</Muted>
			) : null}
		</>
	);
};
