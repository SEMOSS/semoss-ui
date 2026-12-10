import { CheckIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { Checkbox } from "@/components/checkbox";
import { Input } from "@/components/input";
import { Label } from "@/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@/components/select";
import { Spinner } from "@/components/spinner";
import { surfaceVariants } from "@/components/surface";
import { Textarea } from "@/components/textarea";
import { toast } from "@/components/toast";
import { cn } from "@/lib/utils";

/** One selectable option in an AgentUserInputCard question. */
export interface AgentUserInputOption {
	/** Display label of the option. */
	label: string;
	/** Value submitted when the option is chosen. */
	value: string;
	/** Optional helper text shown under the label. */
	description?: string;
	/** True when the agent marked this option as recommended. */
	recommended?: boolean;
}

/** One question inside an AgentUserInputCard request. */
export interface AgentUserInputQuestion {
	/** Stable id the answer is keyed by. */
	id: string;
	/** Question text shown to the user. */
	question: string;
	/** Input control the question renders as. */
	type: "single_select" | "multi_select" | "text" | "confirm";
	/** Choices for select-type questions. */
	options?: AgentUserInputOption[];
	/** Whether a free-form "other" answer is allowed; defaults to true. */
	allowOther?: boolean;
}

/** The full structured request rendered as a form. */
export interface AgentUserInputRequest {
	/** Optional heading above the questions. */
	title?: string;
	/** The questions to render, in order. */
	questions: AgentUserInputQuestion[];
}

/** A single question's answer: text, selected values, or a confirmation. */
export type AgentUserInputAnswer = string | string[] | boolean;

/** Every string AgentUserInputCard shows or submits; each has an English default. */
export interface AgentUserInputCardLabels {
	/** Heading when the request has no `title`. */
	title: string;
	/** Line under the heading. */
	description: string;
	/** Per-question button that skips it. */
	skip: string;
	/** The same button once the question is skipped. */
	answerInstead: string;
	/** Notice shown in place of a skipped question's control. */
	skippedNotice: string;
	/** The answer submitted for a skipped question, which the agent reads. */
	skippedAnswer: string;
	/** The submit button. */
	submit: string;
	/** The free-form choice appended to select questions. */
	other: string;
	/** Placeholder of the free-form answer field. */
	otherPlaceholder: string;
	/** Badge on a recommended option. */
	recommended: string;
	/** The confirm question's choices. */
	yes: string;
	no: string;
	/** Placeholders of the confirm and single-select pickers. */
	confirmPlaceholder: string;
	selectPlaceholder: string;
	/** Error when questions are neither answered nor skipped, given their text. */
	unanswered: (questions: string[]) => string;
	/** Error when `onSubmit` fails without a message. */
	submitError: string;
}

/** The English labels; pass `labels` to replace any of them. */
export const DEFAULT_AGENT_USER_INPUT_CARD_LABELS: AgentUserInputCardLabels = {
	title: "The assistant needs your input",
	description:
		"Your answers will be returned to the assistant so it can continue.",
	skip: "Skip",
	answerInstead: "Answer instead",
	skippedNotice:
		"Skipped. The assistant will be told that you chose not to answer this question.",
	skippedAnswer:
		"The user skipped this question and did not provide an answer.",
	submit: "Submit answers",
	other: "Other",
	otherPlaceholder: "Enter another answer",
	recommended: "Recommended",
	yes: "Yes",
	no: "No",
	confirmPlaceholder: "Choose yes or no",
	selectPlaceholder: "Choose an option",
	unanswered: (questions) =>
		`Please answer or skip: ${questions.map((question) => `"${question}"`).join(", ")}`,
	submitError: "Unable to submit these answers.",
};

/** The answer key of a question's free-form "Other" choice; it cannot clash with an option value. */
const otherKeyFor = (questionId: string) => `__other__:${questionId}`;

/** Small "Recommended" badge appended to a recommended option label. */
const RecommendedBadge = ({ label }: { label: string }) => (
	<Badge variant="secondary" className="ms-1.5">
		{label}
	</Badge>
);

/** Props for `AgentUserInputCard`: the parsed request and the submit handler. */
export interface AgentUserInputCardProps {
	/** The parsed request to render as a form. */
	request: AgentUserInputRequest;
	/** Called with the answers, keyed by question id, once validated. */
	onSubmit: (
		answers: Record<string, AgentUserInputAnswer>,
	) => Promise<void> | void;
	/** Disables the form while a submission is already in flight upstream. */
	disabled?: boolean;
	/** Replaces any of the English labels. */
	labels?: Partial<AgentUserInputCardLabels>;
}

/**
 * A structured request for input from an agent, as a form: text, confirm, single-select, and
 * multi-select questions with optional "Other" answers and a per-question skip. Every question
 * must be answered or explicitly skipped before `onSubmit` runs. Mount it once a tool call's
 * arguments are parsed into an `AgentUserInputRequest`.
 *
 * The board's `card` material, `rounded-2xl` with 14px padding; option lists sit on a `rounded-xl`
 * `border` and a skipped question on `muted`, rather than a third translucent layer. Skip is a
 * `ghost` and Submit a `default` button, both `sm` (28px). Every string comes from `labels`.
 */
export const AgentUserInputCard = ({
	request,
	onSubmit,
	disabled,
	labels: labelOverrides,
}: AgentUserInputCardProps) => {
	const labels = {
		...DEFAULT_AGENT_USER_INPUT_CARD_LABELS,
		...labelOverrides,
	};
	// Items for the yes/no Select, so `SelectValue` shows the label rather than the raw value.
	const confirmItems = [
		{ value: "true", label: labels.yes },
		{ value: "false", label: labels.no },
	];
	const [answers, setAnswers] = useState<
		Record<string, AgentUserInputAnswer>
	>({});
	const [otherValues, setOtherValues] = useState<Record<string, string>>({});
	const [skippedQuestions, setSkippedQuestions] = useState<
		Record<string, boolean>
	>({});
	const [submitting, setSubmitting] = useState(false);

	const updateAnswer = (questionId: string, value: AgentUserInputAnswer) => {
		setAnswers((current) => ({ ...current, [questionId]: value }));
		setSkippedQuestions((current) => ({ ...current, [questionId]: false }));
	};

	const toggleSkipped = (questionId: string) => {
		setSkippedQuestions((current) => ({
			...current,
			[questionId]: !current[questionId],
		}));
	};

	const submit = async () => {
		if (submitting || disabled) return;

		const normalized: Record<string, AgentUserInputAnswer> = {};
		const unansweredQuestions: string[] = [];
		for (const question of request.questions) {
			if (skippedQuestions[question.id]) {
				normalized[question.id] = labels.skippedAnswer;
				continue;
			}
			const otherKey = otherKeyFor(question.id);
			let answer = answers[question.id];
			if (question.type === "single_select" && answer === otherKey) {
				answer = (otherValues[question.id] || "").trim();
			} else if (question.type === "multi_select") {
				const selected = Array.isArray(answer) ? answer : [];
				answer = selected.filter((value) => value !== otherKey);
				if (
					selected.includes(otherKey) &&
					otherValues[question.id]?.trim()
				) {
					answer = [...answer, otherValues[question.id].trim()];
				}
			}
			const missing =
				answer === undefined ||
				(typeof answer === "string" && !answer.trim()) ||
				(Array.isArray(answer) && answer.length === 0);
			if (missing) {
				unansweredQuestions.push(question.question);
				continue;
			}
			if (answer !== undefined) {
				normalized[question.id] = answer;
			}
		}

		if (unansweredQuestions.length > 0) {
			toast.add({
				type: "error",
				title: labels.unanswered(unansweredQuestions),
			});
			return;
		}

		setSubmitting(true);
		try {
			await onSubmit(normalized);
		} catch (error) {
			toast.add({
				type: "error",
				title:
					error instanceof Error ? error.message : labels.submitError,
			});
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<div
			data-slot="agent-user-input-card"
			className={cn(
				surfaceVariants({ material: "card" }),
				"rounded-2xl p-3.5",
			)}
		>
			<p className="text-sm font-medium">
				{request.title?.trim() || labels.title}
			</p>
			<p className="text-muted-foreground mt-0.5 text-xs">
				{labels.description}
			</p>

			<div className="mt-3 flex flex-col gap-3">
				{request.questions.map((question) => {
					const options = Array.isArray(question.options)
						? question.options
						: [];
					const allowOther = question.allowOther !== false;
					const otherKey = otherKeyFor(question.id);
					const current = answers[question.id];
					const selected = Array.isArray(current) ? current : [];
					const skipped = skippedQuestions[question.id] === true;
					const fieldDisabled = submitting || disabled || skipped;
					return (
						<div
							key={question.id}
							className="flex flex-col gap-1.5"
						>
							<div className="flex items-start justify-between gap-3">
								<Label className="text-xs leading-5 font-medium">
									{question.question}
								</Label>
								<Button
									type="button"
									variant="ghost"
									size="sm"
									className="text-muted-foreground shrink-0"
									disabled={submitting || disabled}
									onClick={() => toggleSkipped(question.id)}
								>
									{skipped
										? labels.answerInstead
										: labels.skip}
								</Button>
							</div>

							{skipped ? (
								<div className="border-border bg-muted text-muted-foreground rounded-xl border px-3 py-2 text-xs">
									{labels.skippedNotice}
								</div>
							) : null}

							{question.type === "text" ? (
								<Textarea
									value={
										typeof current === "string"
											? current
											: ""
									}
									onChange={(event) =>
										updateAnswer(
											question.id,
											event.target.value,
										)
									}
									disabled={fieldDisabled}
									className="min-h-20 text-xs"
								/>
							) : null}

							{question.type === "confirm" ? (
								<Select
									items={confirmItems}
									value={
										typeof current === "boolean"
											? String(current)
											: null
									}
									onValueChange={(value) => {
										if (value !== null) {
											updateAnswer(
												question.id,
												value === "true",
											);
										}
									}}
									disabled={fieldDisabled}
								>
									<SelectTrigger
										className="w-full text-xs"
										size="sm"
									>
										<SelectValue
											placeholder={
												labels.confirmPlaceholder
											}
										/>
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="true">
											{labels.yes}
										</SelectItem>
										<SelectItem value="false">
											{labels.no}
										</SelectItem>
									</SelectContent>
								</Select>
							) : null}

							{question.type === "single_select" ? (
								<>
									<Select
										items={[
											...options,
											...(allowOther
												? [
														{
															value: otherKey,
															label: labels.other,
														},
													]
												: []),
										]}
										value={
											typeof current === "string"
												? current
												: null
										}
										onValueChange={(value) => {
											if (value !== null) {
												updateAnswer(
													question.id,
													value,
												);
											}
										}}
										disabled={fieldDisabled}
									>
										<SelectTrigger
											className="w-full text-xs"
											size="sm"
										>
											<SelectValue
												placeholder={
													labels.selectPlaceholder
												}
											/>
										</SelectTrigger>
										<SelectContent>
											{options.map((option) => (
												<SelectItem
													key={option.value}
													value={option.value}
												>
													{option.label}
													{option.recommended ? (
														<RecommendedBadge
															label={
																labels.recommended
															}
														/>
													) : null}
												</SelectItem>
											))}
											{allowOther ? (
												<SelectItem value={otherKey}>
													{labels.other}
												</SelectItem>
											) : null}
										</SelectContent>
									</Select>
									{current === otherKey ? (
										<Input
											value={
												otherValues[question.id] || ""
											}
											onChange={(event) =>
												setOtherValues((values) => ({
													...values,
													[question.id]:
														event.target.value,
												}))
											}
											placeholder={
												labels.otherPlaceholder
											}
											disabled={fieldDisabled}
											className="h-8 text-xs"
										/>
									) : null}
								</>
							) : null}

							{question.type === "multi_select" ? (
								<div className="border-border flex flex-col gap-2 rounded-xl border p-2">
									{options.map((option) => (
										<label
											key={option.value}
											htmlFor={`${question.id}-${option.value}`}
											className="flex cursor-pointer items-start gap-2 text-xs leading-5"
										>
											<Checkbox
												id={`${question.id}-${option.value}`}
												checked={selected.includes(
													option.value,
												)}
												onCheckedChange={(checked) =>
													updateAnswer(
														question.id,
														checked
															? [
																	...selected,
																	option.value,
																]
															: selected.filter(
																	(value) =>
																		value !==
																		option.value,
																),
													)
												}
												disabled={fieldDisabled}
												className="mt-0.5"
											/>
											<span>
												<span className="font-medium">
													{option.label}
													{option.recommended ? (
														<RecommendedBadge
															label={
																labels.recommended
															}
														/>
													) : null}
												</span>
												{option.description ? (
													<span className="text-muted-foreground block text-xs">
														{option.description}
													</span>
												) : null}
											</span>
										</label>
									))}
									{allowOther ? (
										<div className="flex flex-col gap-1.5">
											<label
												htmlFor={`${question.id}-${otherKey}`}
												className="flex cursor-pointer items-center gap-2 text-xs"
											>
												<Checkbox
													id={`${question.id}-${otherKey}`}
													checked={selected.includes(
														otherKey,
													)}
													onCheckedChange={(
														checked,
													) =>
														updateAnswer(
															question.id,
															checked
																? [
																		...selected,
																		otherKey,
																	]
																: selected.filter(
																		(
																			value,
																		) =>
																			value !==
																			otherKey,
																	),
														)
													}
													disabled={fieldDisabled}
												/>
												{labels.other}
											</label>
											{selected.includes(otherKey) ? (
												<Input
													value={
														otherValues[
															question.id
														] || ""
													}
													onChange={(event) =>
														setOtherValues(
															(values) => ({
																...values,
																[question.id]:
																	event.target
																		.value,
															}),
														)
													}
													placeholder={
														labels.otherPlaceholder
													}
													disabled={fieldDisabled}
													className="h-8 text-xs"
												/>
											) : null}
										</div>
									) : null}
								</div>
							) : null}
						</div>
					);
				})}
			</div>

			<div className="mt-3 flex justify-end">
				<Button
					type="button"
					size="sm"
					variant="default"
					disabled={disabled || submitting}
					aria-busy={submitting || undefined}
					onClick={() => void submit()}
				>
					{submitting ? (
						<Spinner data-icon="inline-start" />
					) : (
						<CheckIcon data-icon="inline-start" />
					)}
					{labels.submit}
				</Button>
			</div>
		</div>
	);
};
