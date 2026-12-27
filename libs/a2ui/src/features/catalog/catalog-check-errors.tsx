import { FieldError } from "@semoss/ui/field";

/** Props for {@link CatalogCheckErrors}. */
export interface CatalogCheckErrorsProps {
	/** The messages of the failing `@checks`, from the binder's `validationErrors`. */
	errors: readonly string[] | undefined;
	/** Whether the user has interacted yet; a pristine form is not scolded on first paint. */
	show: boolean;
	/** The renderer's ref; it links the input's `aria-describedby` to this element. */
	validationErrorsRef: ((element: Element | null) => void) | undefined;
}

/**
 * The failing `@checks` messages of one input. The binder computes validity immediately, but the
 * messages, and the renderer's `aria-invalid`/`aria-describedby` (wired by giving the input the
 * `accessibilityRef` only once touched), appear after the user touches the field. A form's
 * `Button` stays disabled until every check passes.
 */
export function CatalogCheckErrors({
	errors,
	show,
	validationErrorsRef,
}: CatalogCheckErrorsProps) {
	if (!show || !errors || errors.length === 0) {
		return null;
	}
	return (
		<FieldError ref={validationErrorsRef}>
			{errors.length === 1 ? (
				errors[0]
			) : (
				<ul className="ms-4 flex list-disc flex-col gap-1">
					{errors.map((message) => (
						<li key={message}>{message}</li>
					))}
				</ul>
			)}
		</FieldError>
	);
}
