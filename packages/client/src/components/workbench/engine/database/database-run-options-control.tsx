import { Settings2Icon } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { FieldGroup } from "@semoss/ui/field";
import { Form, useForm, zodResolver } from "@semoss/ui/form";
import { Popover, PopoverContent, PopoverTrigger } from "@semoss/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { DatabaseRawOption } from "./database-raw-option";
import { DatabaseRowLimitOption } from "./database-row-limit-option";
import {
	DATABASE_RUN_OPTIONS_SCHEMA,
	type DatabaseRunOptions,
	type DatabaseRunOptionsInput,
	type DatabaseRunOptionsOffered,
	hasChangedRunOptions,
	toDatabaseRunOptionsInput,
} from "./database-run-options";
import { DatabaseTransactionOptions } from "./database-transaction-options";

/** Props for {@link DatabaseRunOptionsControl}. */
export interface DatabaseRunOptionsControlProps {
	/** The options the panel runs with, which the form opens on. */
	options: DatabaseRunOptions;
	/** Which options the panel's database takes; only those are shown. */
	offered: DatabaseRunOptionsOffered;
	/** Called with the checked options when Apply is pressed. */
	onApply: (options: DatabaseRunOptions) => void;
	/** Whether the button is locked, as it is while the script runs. */
	disabled?: boolean;
}

/**
 * The gear beside a query panel's Run button that holds its run options, so
 * the toolbar stays clear for the many runs that use the defaults. A dot on
 * the gear shows when a run would not use them. The popover has a form of its
 * own: Apply checks the options and shows any problem beside its field, so
 * the panel only ever runs with checked options, and closing without Apply
 * keeps the options it had. It is modal, so a click on Run while it is open
 * closes it rather than running past unapplied changes.
 */
export const DatabaseRunOptionsControl = ({
	options,
	offered,
	onApply,
	disabled = false,
}: DatabaseRunOptionsControlProps) => {
	const { t } = useTranslation("databaseWorkbench");
	const [isOpen, setIsOpen] = useState(false);
	const form = useForm<DatabaseRunOptionsInput, unknown, DatabaseRunOptions>({
		resolver: zodResolver(DATABASE_RUN_OPTIONS_SCHEMA),
		defaultValues: toDatabaseRunOptionsInput(options),
	});
	const isChanged = hasChangedRunOptions(options, offered);
	const label = isChanged
		? t("query.options.buttonChanged")
		: t("query.options.button");

	const handleOpenChange = (open: boolean) => {
		// each opening starts from the options the panel runs with, which drops
		// the edits and problems of a popover closed without Apply
		if (open) {
			form.reset(toDatabaseRunOptionsInput(options));
		}
		setIsOpen(open);
	};

	const handleApply = (values: DatabaseRunOptions) => {
		onApply(values);
		setIsOpen(false);
	};

	return (
		<Popover open={isOpen} onOpenChange={handleOpenChange} modal>
			<Tooltip>
				<TooltipTrigger
					render={
						<PopoverTrigger
							render={
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									disabled={disabled}
									aria-label={label}
									className="relative"
									data-testid="query-run-options-btn"
								/>
							}
						/>
					}
				>
					<Settings2Icon aria-hidden />
					{isChanged && (
						<span
							aria-hidden
							className="bg-primary absolute top-1 right-1 size-2 rounded-full"
							data-testid="query-run-options-changed"
						/>
					)}
				</TooltipTrigger>
				<TooltipContent>{label}</TooltipContent>
			</Tooltip>
			<PopoverContent
				align="end"
				className="w-80"
				data-testid="query-run-options"
			>
				<Form
					form={form}
					onSubmit={handleApply}
					aria-label={t("query.options.title")}
					className="flex flex-col gap-4"
				>
					<p className="text-sm font-medium">
						{t("query.options.title")}
					</p>
					<FieldGroup className="gap-4">
						{offered.transaction && <DatabaseTransactionOptions />}
						<DatabaseRowLimitOption />
						{offered.raw && <DatabaseRawOption />}
					</FieldGroup>
					<div className="flex justify-end gap-2">
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => setIsOpen(false)}
							data-testid="query-run-options-cancel-btn"
						>
							{t("common:buttons.cancel")}
						</Button>
						<Button
							type="submit"
							size="sm"
							data-testid="query-run-options-apply-btn"
						>
							{t("query.options.apply")}
						</Button>
					</div>
				</Form>
			</PopoverContent>
		</Popover>
	);
};
