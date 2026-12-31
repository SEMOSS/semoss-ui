/**
 * Every component an agent may place on a surface, the A2UI basic ones first.
 * The backend's `SUPPORTED_COMPONENTS` and the `a2ui` skill list the same names, and
 * `catalog.test.ts` fails when this list and the registered catalog disagree.
 */
export const A2UI_COMPONENT_NAMES = [
	"Text",
	"Row",
	"Column",
	"List",
	"Card",
	"Tabs",
	"Divider",
	"Button",
	"TextField",
	"CheckBox",
	"ChoicePicker",
	"Slider",
	"DateTimeInput",
	"Image",
	"Video",
	"AudioPlayer",
	"Icon",
	"Modal",
	"Heading",
	"Grid",
	"Stat",
	"Badge",
	"Callout",
	"Table",
	"ComparisonTable",
] as const;

/** A component name an agent may use. */
export type A2uiComponentName = (typeof A2UI_COMPONENT_NAMES)[number];

/**
 * The only functions a payload may call, all from the A2UI basic catalog: the validators behind
 * `@checks`, the boolean combinators, the formatting functions, `@index` for list items, and
 * `openUrl`. All run locally and take plain data; none routes a call to the agent.
 */
export const A2UI_FUNCTION_NAMES = [
	"required",
	"regex",
	"length",
	"numeric",
	"email",
	"and",
	"or",
	"not",
	"formatString",
	"formatNumber",
	"formatCurrency",
	"formatDate",
	"pluralize",
	"openUrl",
	"@index",
] as const;

/** Functions that act on the page, so they may run only from a button's `action`, never in a binding. */
export const A2UI_ACTION_FUNCTION_NAMES = ["openUrl"] as const;

/** Components that bind a value to the data model and so need a label and an initial value. */
export const A2UI_INPUT_COMPONENT_NAMES = [
	"TextField",
	"CheckBox",
	"ChoicePicker",
	"Slider",
	"DateTimeInput",
] as const satisfies readonly A2uiComponentName[];
