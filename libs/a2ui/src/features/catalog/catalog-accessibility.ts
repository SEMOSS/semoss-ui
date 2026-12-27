/** The props that can carry the spec's `@accessibility` block, under either of its names. */
interface AccessibilityProps {
	accessibility?: unknown;
	"@accessibility"?: unknown;
}

/**
 * Whether an input should be handed the SDK's `accessibilityRef`. The ref also marks the input
 * `aria-invalid` the moment a check fails, which would paint every required field red on first
 * paint, so it is held back until the user touches the field. A payload that declares its own
 * `@accessibility` label or description gets it at once, because the spec requires renderers to
 * map those.
 */
export function wiresAccessibility(
	props: AccessibilityProps,
	touched: boolean,
): boolean {
	return (
		touched ||
		props["@accessibility"] !== undefined ||
		props.accessibility !== undefined
	);
}
