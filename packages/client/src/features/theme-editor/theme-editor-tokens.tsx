import { TrashIcon } from "lucide-react";
import { useTranslation } from "@semoss/i18n";
import { PLATFORM_THEME_TOKENS, type PlatformAppTheme } from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import { useFormReadOnly } from "@semoss/ui/form";
import { Input } from "@semoss/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { sanitizeCssColor } from "@semoss/utility/sanitize";
import {
	listOverriddenTokens,
	removeThemeToken,
	setThemeToken,
} from "./theme-editor-model";
import { ThemeEditorTokenTable } from "./theme-editor-token-table";

type Tokens = PlatformAppTheme["tokens"];

/** Props for {@link ThemeEditorTokens}. */
export interface ThemeEditorTokensProps {
	tokens: Tokens;
	onChange: (tokens: Tokens) => void;
	disabled?: boolean;
}

/** Props for the internal colour input. */
interface TokenInputProps {
	label: string;
	value: string;
	placeholder: string;
	onChange: (value: string) => void;
	disabled?: boolean;
}

/**
 * One mode's colour for a token: a swatch of what applies and the typed value. An invalid colour
 * stays in the field so it can be fixed, but is not saved.
 */
const TokenInput = ({
	label,
	value,
	placeholder,
	onChange,
	disabled,
}: TokenInputProps) => {
	const shown = sanitizeCssColor(value) || placeholder;
	return (
		<div className="flex min-w-0 flex-1 items-center gap-2">
			<span
				aria-hidden
				className="inset-ring-edge size-6 shrink-0 rounded-md inset-ring"
				// the swatch shows an admin-chosen colour, the literal-value carve-out
				style={{ background: shown }}
			/>
			<Input
				aria-label={label}
				value={value}
				placeholder={placeholder}
				disabled={disabled}
				aria-invalid={!!value && !sanitizeCssColor(value)}
				onChange={(event) => onChange(event.target.value)}
			/>
		</div>
	);
};

/**
 * The token overrides of one app: none by default. Each row overrides one `globals.css` colour
 * token for light and dark pages; an empty mode keeps the token's own value, shown as the
 * placeholder. A read-only form lists every token with its value instead.
 */
export const ThemeEditorTokens = ({
	tokens,
	onChange,
	disabled,
}: ThemeEditorTokensProps) => {
	const { t } = useTranslation("themeEditor");
	const readOnly = useFormReadOnly();
	if (readOnly) return <ThemeEditorTokenTable tokens={tokens} />;

	const overridden = listOverriddenTokens(tokens);
	const available = PLATFORM_THEME_TOKENS.filter(
		(token) => !overridden.includes(token.name),
	);

	return (
		<div className="flex flex-col gap-3">
			{overridden.length === 0 ? (
				<p className="text-muted-foreground text-sm">
					{t("tokens.empty")}
				</p>
			) : (
				overridden.map((name) => {
					const token = PLATFORM_THEME_TOKENS.find(
						(item) => item.name === name,
					);
					return (
						<div
							key={name}
							className="flex flex-col gap-2 sm:flex-row sm:items-center"
						>
							<code className="w-full shrink-0 text-sm sm:w-48">
								--{name}
							</code>
							<TokenInput
								label={t("tokens.light", { name })}
								value={tokens.light[name] ?? ""}
								placeholder={token?.light ?? ""}
								disabled={disabled}
								onChange={(value) =>
									onChange(
										setThemeToken(
											tokens,
											"light",
											name,
											value,
										),
									)
								}
							/>
							<TokenInput
								label={t("tokens.dark", { name })}
								value={tokens.dark[name] ?? ""}
								placeholder={token?.dark ?? ""}
								disabled={disabled}
								onChange={(value) =>
									onChange(
										setThemeToken(
											tokens,
											"dark",
											name,
											value,
										),
									)
								}
							/>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								aria-label={t("tokens.remove", { name })}
								disabled={disabled}
								onClick={() =>
									onChange(removeThemeToken(tokens, name))
								}
							>
								<TrashIcon />
							</Button>
						</div>
					);
				})
			)}
			{available.length > 0 ? (
				<Select
					value=""
					disabled={disabled}
					onValueChange={(name) => {
						const token = PLATFORM_THEME_TOKENS.find(
							(item) => item.name === name,
						);
						if (!token) return;
						onChange(
							setThemeToken(
								setThemeToken(
									tokens,
									"light",
									token.name,
									token.light,
								),
								"dark",
								token.name,
								token.dark,
							),
						);
					}}
				>
					<SelectTrigger className="w-full sm:w-64">
						<SelectValue placeholder={t("tokens.add")} />
					</SelectTrigger>
					<SelectContent>
						{available.map((token) => (
							<SelectItem key={token.name} value={token.name}>
								--{token.name}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			) : null}
		</div>
	);
};
