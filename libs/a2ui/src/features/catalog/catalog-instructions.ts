/**
 * The guidance an agent reads with the catalog document, in the spec's `instructions` field. The
 * `a2ui` skill and the harness prompt carry the same rules with examples; this is the part that
 * travels with the catalog itself. Update all three together.
 */
export const CATALOG_INSTRUCTIONS = `Compose one tree of components rooted at "root". Use Row and Column for layout, Grid for equal columns, and Card only for forms or distinct blocks.

SEMOSS extensions to the A2UI basic catalog: Heading, Grid, Stat, Badge, Callout, Table and ComparisonTable (read-only display components); Text.variant also accepts h1 to h5; Row and Column accept gap (xs, sm, md, lg).

Label every Button with a Text child. Bind input values to absolute JSON Pointer paths with {"@path": "/field"} and initialize each one in the surface dataModel (string, boolean, number, or a string array for ChoicePicker). A form sends its values through the Button's action.event context, one {"@path": ...} entry per input. Use @checks with required, regex, length, numeric, email, and, or and not to validate inputs. A failing check disables a Button that carries the same check.

Do not send HTML, scripts, secrets or password fields.`;
