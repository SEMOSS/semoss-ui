import type { FormField } from "./import-form.types";

/** Whether a configured form field is visible for the current values. */
export function computeVisibility(
	field: Pick<FormField, "hidden" | "showWhen">,
	watched: Record<string, unknown>,
): boolean {
	if (!field.showWhen) return field.hidden !== true;
	const rules = Array.isArray(field.showWhen)
		? field.showWhen
		: [field.showWhen];
	return rules.every((rule) => {
		const val = String(watched[rule.field] ?? "").toLowerCase();
		if (rule.oneOf)
			return rule.oneOf.map((v) => v.toLowerCase()).includes(val);
		if (rule.notOneOf)
			return !rule.notOneOf.map((v) => v.toLowerCase()).includes(val);
		if (rule.eq !== undefined) return String(rule.eq).toLowerCase() === val;
		return true;
	});
}

export function computeOptions(
	field: FormField,
	watched: Record<string, unknown>,
): Array<{ display: string; value: string }> {
	const base = field.options?.options ?? [];
	if (!field.optionsWhen) return base;
	for (const rule of field.optionsWhen) {
		if (
			String(watched[rule.field] ?? "").toLowerCase() ===
			rule.eq.toLowerCase()
		) {
			return base.filter((o) => rule.restrictTo.includes(o.value));
		}
	}
	return base;
}

/**
 * Field types whose control needs the full row: a drop well, tags, a choice list, a checkbox
 * (it has no label above it, so it would sit out of line with its neighbour), or a list of
 * rows (guardrail parameter and string lists; the model form's tools, router and reasoning
 * editors).
 */
const WIDE_FIELD_TYPES = new Set([
	"file-upload",
	"zip-upload",
	"tags",
	"radio",
	"checkbox",
	"textarea",
	"code",
	"multiline",
	"parameter-list",
	"string-list",
	"builtin-tools",
	"router-config",
	"reasoning-config",
]);

/**
 * Field keys whose values run long: the name, the primary capability, descriptions (not a function's one-line
 * description, which pairs with its name), init and other scripts, URLs and extra parameters.
 */
const WIDE_FIELD_KEY =
	/^CATALOG_NAME$|^CAPABILITY$|^INIT_|(?<!FUNCTION_)DESCRIPTION|SCRIPT|URL|ADDITIONAL/i;

/**
 * Whether an import form field spans both columns of its section's grid. The board lays long
 * controls (text areas, drop wells, tags, the catalog name, URLs) across the row and pairs the
 * rest two-up; every engine form uses this one rule so their sections line up.
 */
export function isWideImportField(field: {
	key: string;
	type?: string;
}): boolean {
	return (
		WIDE_FIELD_TYPES.has(field.type ?? "") || WIDE_FIELD_KEY.test(field.key)
	);
}

/**
 * Up to two letters for an import tile or header when the engine has no logo: the first letter of
 * the first two words ("Other OpenAI Model" → "OO"), or the first two letters of a single word
 * ("Postgres" → "PO").
 */
export function getImportInitials(name: string): string {
	const words = name.trim().split(/\s+/).filter(Boolean);
	if (words.length === 0) return "";
	if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
	return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
