import { useState } from "react";
import { z } from "@semoss/ui/form";
import { RadioGroup, RadioGroupItem } from "@semoss/ui/radio-group";
import { P } from "@semoss/ui/typography";
import type { DialsStep as DialsStepData } from "../api/persona-interview";

const STOPS = [1, 2, 3, 4, 5];
const movedSchema = z.object({
	values: z.record(z.string(), z.number().int().min(1).max(5)),
});

interface DialsStepProps {
	step: DialsStepData;
	/** Where the owner left the dials before, as this step sent it; anything else is ignored. */
	initial?: unknown;
	/** Told where every dial stands each time one is moved. */
	onChange: (answer: { values: Record<string, number> }) => void;
}

/**
 * Four dials between two ways of writing, each with the same message said
 * the way its stop sounds, so moving a dial is heard and not guessed. They
 * open where the interview put them from what it read.
 */
// five named stops and not a slider: the shared slider's thumb cannot be given a name
export function DialsStep({ step, initial, onChange }: DialsStepProps) {
	const [values, setValues] = useState<Record<string, number>>(() => {
		const moved = movedSchema.safeParse(initial).data?.values;
		return Object.fromEntries(
			step.dials.map((dial) => [
				dial.key,
				moved?.[dial.key] ?? dial.value,
			]),
		);
	});

	return (
		<div className="flex min-w-0 flex-col gap-4">
			{step.dials.map((dial) => {
				const value = values[dial.key] ?? dial.value;
				return (
					<div
						key={dial.key}
						className="bg-card flex min-w-0 flex-col gap-3 rounded-xl border p-4"
					>
						<div className="flex items-center justify-between gap-4 text-sm font-medium">
							<span>{dial.left}</span>
							<span>{dial.right}</span>
						</div>
						<RadioGroup
							aria-label={`${dial.left} to ${dial.right}`}
							value={String(value)}
							className="before:bg-border relative flex items-center justify-between gap-0 before:absolute before:inset-x-3 before:h-px"
							onValueChange={(next) => {
								const moved = {
									...values,
									[dial.key]: Number(next),
								};
								setValues(moved);
								onChange({ values: moved });
							}}
						>
							{STOPS.map((stop) => (
								<RadioGroupItem
									key={stop}
									value={String(stop)}
									aria-label={`${stop} of 5, from ${dial.left} to ${dial.right}`}
									className="bg-background data-checked:border-primary data-checked:bg-primary relative size-7 transition-transform data-checked:scale-110 pointer-coarse:size-9"
								/>
							))}
						</RadioGroup>
						<div className="bg-muted flex flex-col gap-1 rounded-lg p-3">
							<span className="text-muted-foreground text-xs">
								{dial.about}
							</span>
							<P
								aria-live="polite"
								className="text-sm wrap-anywhere"
							>
								{dial.samples[value - 1]}
							</P>
						</div>
					</div>
				);
			})}
		</div>
	);
}
