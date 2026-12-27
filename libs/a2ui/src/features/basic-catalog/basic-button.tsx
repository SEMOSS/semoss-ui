import { createComponentImplementation } from "@a2ui/react";
import { ButtonApi } from "@a2ui/web_core/v1_0";
import { Button } from "@semoss/ui/button";
import { renderChild } from "../catalog/catalog-children";
import type { A2uiComponentProps } from "../catalog/catalog-types";
import { withWeight } from "../catalog/catalog-weight";

/**
 * The spec's button: a `Text` child, a variant, an action and checks.
 */
const api = {
	...ButtonApi,
	schema: ButtonApi.schema.pick({
		weight: true,
		child: true,
		variant: true,
		action: true,
		"@checks": true,
	}),
};

const VARIANTS = {
	primary: "default",
	borderless: "ghost",
} as const;

// A `Text` child renders a block; inside a button it must flow inline in the button's type.
function ButtonEntry({ props, buildChild }: A2uiComponentProps<typeof api>) {
	const variant =
		props.variant === "primary" || props.variant === "borderless"
			? VARIANTS[props.variant]
			: "outline";
	return (
		<Button
			type="button"
			variant={variant}
			// A failing `@checks` rule disables the button, as the spec asks.
			disabled={props.isValid === false}
			className="h-auto min-h-8 max-w-full whitespace-normal *:inline *:font-medium *:text-inherit"
			onClick={() => {
				if (typeof props.action === "function") {
					void props.action();
				}
			}}
		>
			{renderChild(buildChild, props.child)}
		</Button>
	);
}

/** The `Button` catalog entry. */
export const basicButton = createComponentImplementation(
	api,
	withWeight(ButtonEntry),
);
