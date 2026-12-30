import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import { Field, FieldDescription, FieldTitle } from "@semoss/ui/field";
import {
	FormField,
	FormInput,
	FormSwitch,
	FormTextarea,
	useFormContext,
	useFormReadOnly,
} from "@semoss/ui/form";
import { DigitalTwinMcpField } from "@/features/admin-theme/admin-theme-digital-twin-mcp-field";
import type { ThemeEditorFormValues } from "./theme-editor-form-values";
import { ThemeEditorImageField } from "./theme-editor-image-field";
import { ThemeEditorTokens } from "./theme-editor-tokens";

const SECTIONS = [
	"brand",
	"signIn",
	"appearance",
	"banner",
	"email",
	"digitalTwin",
];

/** The routine email's colours, in the order the email draws them. */
const EMAIL_COLORS = [
	"headerBackground",
	"headerText",
	"headerMuted",
	"accent",
	"text",
	"muted",
	"line",
	"fill",
	"link",
] as const;

/** Bring a section's card into view. */
const scrollToSection = (section: string) =>
	document
		.getElementById(`theme-collaboration-${section}`)
		?.scrollIntoView({ behavior: "smooth", block: "start" });

/**
 * Collaboration's part of the theme form, section by section, with a
 * section list on the left.
 */
export const ThemeEditorCollaborationForm = () => {
	const { t } = useTranslation("themeEditor");
	const { control, formState } = useFormContext<ThemeEditorFormValues>();
	const readOnly = useFormReadOnly();

	return (
		<div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
			<aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
				<nav
					aria-label={t("sections.label")}
					className="flex gap-1 overflow-x-auto lg:flex-col"
				>
					{SECTIONS.map((section) => (
						<Button
							key={section}
							type="button"
							variant="ghost"
							className="justify-start"
							onClick={() => scrollToSection(section)}
						>
							{t(`sections.${section}.title`)}
						</Button>
					))}
				</nav>
			</aside>

			<div className="flex min-w-0 flex-col gap-4">
				<Card id="theme-collaboration-brand" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.brand.title")}</CardTitle>
						<CardDescription>
							{t("sections.brand.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="collaboration.brand.name"
							label={t("fields.brand.name")}
						/>
						<FormInput
							name="collaboration.brand.nameAccent"
							label={t("fields.brand.nameAccent")}
							description={t("fields.brand.nameAccentHint")}
						/>
						<ThemeEditorImageField
							name="collaboration.brand.logo"
							label={t("fields.brand.logo")}
						/>
						<ThemeEditorImageField
							name="collaboration.brand.logoDark"
							label={t("fields.brand.logoDark")}
							description={t("fields.brand.logoDarkHint")}
						/>
						<ThemeEditorImageField
							name="collaboration.brand.favicon"
							label={t("fields.brand.favicon")}
							description={t("fields.brand.faviconHint")}
						/>
					</CardContent>
				</Card>

				<Card id="theme-collaboration-signIn" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.signIn.title")}</CardTitle>
						<CardDescription>
							{t("sections.signIn.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="collaboration.login.title"
							label={t("fields.signIn.title")}
						/>
						<FormTextarea
							name="collaboration.login.message"
							label={t("fields.signIn.message")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card
					id="theme-collaboration-appearance"
					className="scroll-mt-4"
				>
					<CardHeader>
						<CardTitle>{t("sections.appearance.title")}</CardTitle>
						<CardDescription>
							{t("sections.appearance.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormSwitch
							name="collaboration.featureFlags.enableDarkMode"
							label={t("featureFlags.enableDarkMode.label")}
							description={t(
								"featureFlags.enableDarkMode.description",
							)}
						/>
						<ThemeEditorImageField
							name="collaboration.background.image"
							label={t("fields.appearance.image")}
							description={t("fields.appearance.imageHint")}
						/>
						<ThemeEditorImageField
							name="collaboration.background.imageDark"
							label={t("fields.appearance.imageDark")}
							description={t("fields.appearance.imageDarkHint")}
						/>
						<Field className="gap-1.5">
							<FieldTitle>
								{t("fields.appearance.tokens")}
							</FieldTitle>
							<FieldDescription>
								{t("fields.appearance.tokensHint")}
							</FieldDescription>
							<FormField
								control={control}
								name="collaboration.tokens"
								render={({ field }) => (
									<ThemeEditorTokens
										tokens={field.value}
										disabled={formState.isSubmitting}
										onChange={field.onChange}
									/>
								)}
							/>
						</Field>
					</CardContent>
				</Card>

				<Card id="theme-collaboration-banner" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.banner.title")}</CardTitle>
						<CardDescription>
							{t("sections.banner.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormTextarea
							name="collaboration.html.banner"
							label={t("fields.banner")}
							description={t("fields.bannerHint")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card id="theme-collaboration-email" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.email.title")}</CardTitle>
						<CardDescription>
							{t("sections.email.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="collaboration.email.draftFolderName"
							label={t("fields.email.draftFolderName")}
							description={t("fields.email.draftFolderNameHint")}
						/>
						<FormInput
							name="collaboration.email.header"
							label={t("fields.email.header")}
							description={t("fields.email.headerHint")}
						/>
						<FormInput
							name="collaboration.email.headerAccent"
							label={t("fields.email.headerAccent")}
							description={t("fields.email.headerAccentHint")}
						/>
						<FormInput
							name="collaboration.email.preparedBy"
							label={t("fields.email.preparedBy")}
							description={t("fields.email.preparedByHint")}
						/>
						<FormInput
							name="collaboration.email.font"
							label={t("fields.email.font")}
							description={t("fields.email.fontHint")}
						/>
						<Field>
							<FieldTitle>{t("fields.email.colors")}</FieldTitle>
							<FieldDescription>
								{t("fields.email.colorsHint")}
							</FieldDescription>
							<div className="grid gap-4 sm:grid-cols-3">
								{EMAIL_COLORS.map((key) => (
									<FormInput
										key={key}
										name={`collaboration.email.${key}`}
										label={t(`fields.email.color.${key}`)}
										placeholder="#000000"
									/>
								))}
							</div>
						</Field>
					</CardContent>
				</Card>

				<Card
					id="theme-collaboration-digitalTwin"
					className="scroll-mt-4"
				>
					<CardHeader>
						<CardTitle>{t("sections.digitalTwin.title")}</CardTitle>
						<CardDescription>
							{t("sections.digitalTwin.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormField
							control={control}
							name="collaboration.digitalTwinMcpAppIds"
							render={({ field }) => (
								<DigitalTwinMcpField
									value={field.value}
									disabled={
										formState.isSubmitting || readOnly
									}
									onChange={field.onChange}
								/>
							)}
						/>
					</CardContent>
				</Card>
			</div>
		</div>
	);
};
