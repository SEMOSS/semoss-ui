import type { LucideIcon } from "lucide-react";

/** A term and what it means, or a goal and how to reach it */
export interface GuideEntry {
	/** The term, or the goal */
	term: string;
	/** What it means, or how */
	text: string;
}

/** Props for {@link GuideEntries}. */
interface GuideEntriesProps {
	/** Terms and what each means */
	entries: readonly GuideEntry[];
	/** Each term's icon, in the same order */
	icons: readonly LucideIcon[];
}

/** A guide's terms as framed rows, each with its icon and what it means. */
export const GuideEntries = ({ entries, icons }: GuideEntriesProps) => (
	<dl className="flex flex-col gap-3">
		{entries.map((entry, index) => {
			const Icon = icons[index];
			return (
				<div
					key={entry.term}
					className="border-border rounded-lg border p-3"
				>
					<dt className="flex items-center gap-2 font-medium">
						{Icon ? (
							<span className="bg-info/10 text-info flex size-7 shrink-0 items-center justify-center rounded-md">
								<Icon className="size-4" aria-hidden />
							</span>
						) : null}
						{entry.term}
					</dt>
					<dd className="text-muted-foreground mt-2">{entry.text}</dd>
				</div>
			);
		})}
	</dl>
);
