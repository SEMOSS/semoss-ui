import { useTranslation } from "@semoss/i18n";
import { PLATFORM_THEME_TOKENS, type PlatformAppTheme } from "@semoss/shared";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";

const MODES = ["light", "dark"] as const;

/** Props for {@link ThemeEditorTokenTable}. */
export interface ThemeEditorTokenTableProps {
	/** The app's overrides. */
	tokens: PlatformAppTheme["tokens"];
}

/**
 * Every color token of one app with the values it shows on light and dark pages: the app's
 * override, else the value the token ships with.
 */
export const ThemeEditorTokenTable = ({
	tokens,
}: ThemeEditorTokenTableProps) => {
	const { t } = useTranslation("themeEditor");
	return (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>{t("fields.appearance.tokens")}</TableHead>
					{MODES.map((mode) => (
						<TableHead key={mode}>{t(`mode.${mode}`)}</TableHead>
					))}
				</TableRow>
			</TableHeader>
			<TableBody>
				{PLATFORM_THEME_TOKENS.map((token) => (
					<TableRow key={token.name}>
						<TableCell>
							<code>--{token.name}</code>
						</TableCell>
						{MODES.map((mode) => {
							const value =
								tokens[mode][token.name] || token[mode];
							return (
								<TableCell key={mode}>
									<div className="flex items-center gap-2">
										<span
											aria-hidden
											className="inset-ring-edge size-6 shrink-0 rounded-md inset-ring"
											// the swatch shows the token's own color, the literal-value carve-out
											style={{ background: value }}
										/>
										{value}
									</div>
								</TableCell>
							);
						})}
					</TableRow>
				))}
			</TableBody>
		</Table>
	);
};
