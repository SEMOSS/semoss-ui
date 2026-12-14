import { Card, CardContent } from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";

export interface ImportFormLoadingProps {
	/** What is happening, such as "Connecting to PostgreSQL". */
	title: string;
	/** A second line, such as the current step. */
	description?: string;
}

/** The centred card a form shows while it connects, uploads or imports. */
export const ImportFormLoading = ({
	title,
	description,
}: ImportFormLoadingProps) => (
	<Card role="status">
		<CardContent className="items-center gap-2.5 py-2 text-center">
			<Spinner size="lg" />
			<span className="font-medium">{title}</span>
			{description ? (
				<span className="text-muted-foreground text-sm">
					{description}
				</span>
			) : null}
		</CardContent>
	</Card>
);
