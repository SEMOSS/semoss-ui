import { Check, ExternalLink, LockKeyhole } from "lucide-react";
import { useId, useState } from "react";
import { Link } from "react-router";
import type { Role } from "@semoss/sdk";
import { useSessionInsight } from "@semoss/sdk/react";
import {
	Alert,
	AlertDescription,
	Badge,
	Button,
	Checkbox,
	DialogFooter,
	Field,
	FieldContent,
	FieldDescription,
	FieldError,
	FieldLabel,
	FieldLegend,
	FieldSet,
	Form,
	FormField,
	FormRadioGroup,
	FormTextarea,
	RadioGroupItem,
	Spinner,
	toast,
	useForm,
	z,
	zodResolver,
} from "@semoss/ui/next";
import { getErrorMessage } from "@semoss/utility/error";
import type { CatalogDependencyAccess } from "@/api/catalog-dependencies";
import { requestCatalogAccess } from "@/api/user-access";
import { getResourcePagePath } from "@/utility/catalog";
import type {
	CatalogAccessRequestOwner,
	CatalogAccessRequestOwnerAccess,
} from "./catalog-access-request-dialog";
import {
	ACCESS_LEVELS,
	DEPENDENCY_ACCESS_LEVEL_LABELS,
	type DependencyAccessLevel,
	getDependencyTypeConfig,
	PRIVATE_DEPENDENCY_NAME,
} from "./catalog-dependency";

/** One row the user can ask for. */
interface RequestTarget {
	id: string;
	kind: "ENGINE" | "PROJECT";
	type: string;
	name: string;
	/** Under the name: its type, or the user's access to the owner */
	description: string;
	/** Private dependencies cannot be requested; the backend refuses them */
	isPrivate: boolean;
	/**
	 * Its page, to see what it is before asking; none for the owner, which is
	 * already open, or for a private dependency, whose page cannot be opened
	 */
	path: string | null;
}

const LEVELS = [
	{
		value: "READ_ONLY",
		description: "Use it. Enough for what depends on it to work for you.",
	},
	{
		value: "EDIT",
		description: "Change it, and everything Read-only allows.",
	},
	{
		value: "OWNER",
		description:
			"Manage it and who has access, and everything Editor allows.",
	},
] as const satisfies readonly {
	value: DependencyAccessLevel;
	description: string;
}[];

const schema = z.object({
	ids: z.array(z.string()).min(1, "Pick at least one to request"),
	level: z.enum(ACCESS_LEVELS),
	reason: z.string().trim().max(1000, "Use 1,000 characters or fewer"),
});

type RequestValues = z.infer<typeof schema>;

/** The level one above the user's own, so a change starts on a real change. */
const NEXT_LEVEL: Record<Role, DependencyAccessLevel> = {
	DISCOVERABLE: "READ_ONLY",
	READ_ONLY: "EDIT",
	EDIT: "OWNER",
	OWNER: "OWNER",
};

/** Props for {@link CatalogAccessRequestForm}. */
interface CatalogAccessRequestFormProps {
	/** The engine or project */
	owner: CatalogAccessRequestOwner;
	/** The user's access to the owner, when it is asked for too */
	ownerAccess?: CatalogAccessRequestOwnerAccess;
	/** Called when the form is done, with whether every request was sent */
	onClose: (didRequest: boolean) => void;
	/** What the user is missing, once per id */
	missing: CatalogDependencyAccess["missing"];
	/** Tells the dialog when a request is being sent, to block closing */
	onSubmittingChange: (isSubmitting: boolean) => void;
}

/**
 * The form of `CatalogAccessRequestDialog`, made once the missing
 * dependencies are known so they start picked: the owner (when asked for) and
 * each missing dependency, one level and an optional reason.
 */
export const CatalogAccessRequestForm = ({
	owner,
	ownerAccess,
	missing,
	onSubmittingChange,
	onClose,
}: CatalogAccessRequestFormProps) => {
	const { insightId } = useSessionInsight();
	const idPrefix = useId();

	const request = ownerAccess?.request;
	const ownerStatus = request
		? `You asked for ${DEPENDENCY_ACCESS_LEVEL_LABELS[request.permission as DependencyAccessLevel] ?? request.permission}`
		: !ownerAccess || ownerAccess.permission === "DISCOVERABLE"
			? "You don't have access yet"
			: `You have ${DEPENDENCY_ACCESS_LEVEL_LABELS[ownerAccess.permission]} access`;

	const targets: RequestTarget[] = [
		...(ownerAccess
			? [
					{
						id: owner.id,
						kind: owner.kind,
						type: owner.type,
						name: owner.name,
						description: `${owner.label} · ${ownerStatus}`,
						isPrivate: false,
						path: null,
					},
				]
			: []),
		...missing.map((item) => ({
			id: item.id,
			kind: item.kind,
			type: item.type,
			name: item.isPrivate
				? PRIVATE_DEPENDENCY_NAME
				: item.name || item.id,
			description: getDependencyTypeConfig(item.type).label,
			isPrivate: item.isPrivate,
			path: item.isPrivate
				? null
				: getResourcePagePath(item.kind, item.type, item.id),
		})),
	];
	const requestable = targets.filter((target) => !target.isPrivate);

	// what happened to each request sent so far, by id
	const [results, setResults] = useState<
		ReadonlyMap<string, { sent: true } | { sent: false; message: string }>
	>(new Map());

	const form = useForm<RequestValues>({
		resolver: zodResolver(schema),
		defaultValues: {
			ids: requestable.map((target) => target.id),
			level:
				(request?.permission as DependencyAccessLevel) ??
				NEXT_LEVEL[ownerAccess?.permission ?? "DISCOVERABLE"],
			reason: request?.comment ?? `I need access to use ${owner.name}.`,
		},
	});
	const { errors, isSubmitting } = form.formState;
	const serverError = errors.root?.server?.message;

	const handleSubmit = async ({
		ids,
		level,
		reason,
	}: RequestValues): Promise<void> => {
		const picked = requestable.filter((target) => ids.includes(target.id));
		if (
			ownerAccess &&
			ids.includes(owner.id) &&
			level === ownerAccess.permission &&
			!ownerAccess.request
		) {
			form.setError("ids", {
				type: "validate",
				message: `You already have ${DEPENDENCY_ACCESS_LEVEL_LABELS[level]} access to ${owner.name}. Pick another level, or uncheck it.`,
			});
			return;
		}
		onSubmittingChange(true);
		const settled = await Promise.allSettled(
			picked.map((target) =>
				requestCatalogAccess(
					insightId,
					target.kind,
					target.id,
					level,
					reason,
				),
			),
		);
		onSubmittingChange(false);

		const next = new Map(results);
		const failedIds: string[] = [];
		settled.forEach((outcome, index) => {
			const target = picked[index];
			if (!target) {
				return;
			}
			if (outcome.status === "fulfilled") {
				next.set(target.id, { sent: true });
			} else {
				failedIds.push(target.id);
				next.set(target.id, {
					sent: false,
					message: getErrorMessage(
						outcome.reason,
						"Couldn't send the request",
					),
				});
			}
		});
		setResults(next);

		if (failedIds.length > 0) {
			// keep only the refused ones picked, so trying again sends just those
			form.setValue("ids", failedIds);
			form.setError("root.server", {
				type: "server",
				message: `${failedIds.length} of ${picked.length} requests weren't sent. Check them below and try again.`,
			});
			return;
		}
		toast.success(
			picked.length === 1
				? "Access requested. Its owners will be notified."
				: `${picked.length} access requests sent. Their owners will be notified.`,
		);
		onClose(true);
	};

	return (
		<Form
			form={form}
			onSubmit={handleSubmit}
			noValidate
			aria-busy={isSubmitting}
			className="flex flex-col gap-6"
		>
			<FormField
				control={form.control}
				name="ids"
				render={({ field, fieldState }) => (
					<FieldSet data-invalid={!!fieldState.error}>
						<FieldLegend variant="label">
							Request Access To
						</FieldLegend>
						{targets.length === 0 ? (
							<FieldDescription>
								{`You can use everything ${owner.name} uses.`}
							</FieldDescription>
						) : (
							<ul className="flex max-h-72 flex-col gap-3 overflow-auto">
								{targets.map((target) => {
									const checkboxId = `${idPrefix}-target-${target.id}`;
									const Icon = getDependencyTypeConfig(
										target.type,
									).icon;
									const result = results.get(target.id);
									const isSent = result?.sent === true;
									return (
										<li key={target.id}>
											<Field
												orientation="horizontal"
												className="items-start"
												data-invalid={
													result?.sent === false
												}
											>
												<Checkbox
													id={checkboxId}
													checked={
														!target.isPrivate &&
														!isSent &&
														field.value.includes(
															target.id,
														)
													}
													disabled={
														target.isPrivate ||
														isSent ||
														isSubmitting
													}
													onCheckedChange={(
														checked,
													) =>
														field.onChange(
															checked === true
																? [
																		...field.value,
																		target.id,
																	]
																: field.value.filter(
																		(id) =>
																			id !==
																			target.id,
																	),
														)
													}
													aria-describedby={`${checkboxId}-description`}
												/>
												<FieldContent>
													<FieldLabel
														htmlFor={checkboxId}
														className="font-normal"
													>
														<Icon
															className="text-muted-foreground size-4"
															aria-hidden="true"
														/>
														{target.path ? (
															// opens in a new tab, so the request stays open
															<Link
																to={target.path}
																target="_blank"
																rel="noopener noreferrer"
																className="text-primary inline-flex items-center gap-1 underline-offset-4 hover:underline"
															>
																{target.name}
																<ExternalLink
																	className="size-3"
																	aria-hidden="true"
																/>
																<span className="sr-only">
																	(opens in a
																	new tab)
																</span>
															</Link>
														) : (
															target.name
														)}
														{isSent ? (
															<Badge variant="secondary">
																<Check aria-hidden="true" />
																Requested
															</Badge>
														) : null}
													</FieldLabel>
													<FieldDescription
														id={`${checkboxId}-description`}
													>
														{target.isPrivate ? (
															<span className="inline-flex items-center gap-1">
																<LockKeyhole
																	className="size-3"
																	aria-hidden="true"
																/>
																{`Ask an owner of ${owner.name}, or an admin, for access.`}
															</span>
														) : (
															target.description
														)}
													</FieldDescription>
													{result?.sent === false ? (
														<FieldError>
															{result.message}
														</FieldError>
													) : null}
												</FieldContent>
											</Field>
										</li>
									);
								})}
							</ul>
						)}
						{fieldState.error?.message ? (
							<FieldError>{fieldState.error.message}</FieldError>
						) : null}
					</FieldSet>
				)}
			/>
			<FormRadioGroup
				name="level"
				label="Access Level"
				disabled={isSubmitting}
				className="gap-3"
			>
				{LEVELS.map(({ value, description }) => {
					const radioId = `${idPrefix}-level-${value}`;
					return (
						<Field
							key={value}
							orientation="horizontal"
							className="items-start"
						>
							<RadioGroupItem
								id={radioId}
								value={value}
								aria-describedby={`${radioId}-description`}
							/>
							<FieldContent>
								<FieldLabel htmlFor={radioId}>
									{DEPENDENCY_ACCESS_LEVEL_LABELS[value]}
								</FieldLabel>
								<FieldDescription id={`${radioId}-description`}>
									{description}
								</FieldDescription>
							</FieldContent>
						</Field>
					);
				})}
			</FormRadioGroup>
			<FormTextarea
				name="reason"
				label="Reason (Optional)"
				rows={3}
				disabled={isSubmitting}
			/>
			{serverError ? (
				<Alert variant="destructive">
					<AlertDescription>{serverError}</AlertDescription>
				</Alert>
			) : null}
			<DialogFooter>
				<Button
					type="button"
					variant="outline"
					disabled={isSubmitting}
					onClick={() => onClose(false)}
				>
					Cancel
				</Button>
				<Button
					type="submit"
					disabled={isSubmitting || requestable.length === 0}
				>
					{isSubmitting ? <Spinner className="size-4" /> : null}
					{isSubmitting
						? "Requesting..."
						: serverError
							? "Try Again"
							: "Request Access"}
				</Button>
			</DialogFooter>
		</Form>
	);
};
