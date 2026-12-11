import { ArrowDownIcon, ArrowUpIcon, PlusIcon, TrashIcon } from "lucide-react";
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
	useFieldArray,
	useFormContext,
} from "@semoss/ui/form";
import { Item, ItemActions, ItemContent } from "@semoss/ui/item";
import type { ThemeEditorFormValues } from "./theme-editor-form-values";
import { ThemeEditorImageField } from "./theme-editor-image-field";
import { ThemeEditorTokens } from "./theme-editor-tokens";

const SECTIONS = ["brand", "signIn", "appearance", "banner", "help", "legal"];

/** Bring a section's card into view. */
const scrollToSection = (section: string) =>
	document
		.getElementById(`theme-client-${section}`)
		?.scrollIntoView({ behavior: "smooth", block: "start" });

/**
 * The client's part of the theme form, section by section in the order an admin meets them in
 * the app, with the theme's name and a section list on the left.
 */
export const ThemeEditorClientForm = () => {
	const { t } = useTranslation("themeEditor");
	const { control, formState } = useFormContext<ThemeEditorFormValues>();
	const links = useFieldArray({ control, name: "client.help.links" });
	const policies = useFieldArray({
		control,
		name: "client.cookies.policies",
	});
	const busy = formState.isSubmitting;

	return (
		<div className="grid gap-4 lg:grid-cols-[14rem_minmax(0,1fr)]">
			<aside className="flex flex-col gap-4 lg:sticky lg:top-4 lg:self-start">
				<FormInput
					name="name"
					label={t("name.label")}
					placeholder={t("name.placeholder")}
				/>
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
				<Card id="theme-client-brand" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.brand.title")}</CardTitle>
						<CardDescription>
							{t("sections.brand.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="client.brand.name"
							label={t("fields.brand.name")}
						/>
						<FormInput
							name="client.brand.navName"
							label={t("fields.brand.navName")}
							description={t("fields.brand.navNameHint")}
						/>
						<FormSwitch
							name="client.featureFlags.showNameWithLogo"
							label={t("featureFlags.showNameWithLogo.label")}
							description={t(
								"featureFlags.showNameWithLogo.description",
							)}
						/>
						<ThemeEditorImageField
							name="client.brand.logo"
							label={t("fields.brand.logo")}
						/>
						<ThemeEditorImageField
							name="client.brand.logoDark"
							label={t("fields.brand.logoDark")}
							description={t("fields.brand.logoDarkHint")}
						/>
						<ThemeEditorImageField
							name="client.brand.favicon"
							label={t("fields.brand.favicon")}
							description={t("fields.brand.faviconHint")}
						/>
					</CardContent>
				</Card>

				<Card id="theme-client-signIn" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.signIn.title")}</CardTitle>
						<CardDescription>
							{t("sections.signIn.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="client.login.title"
							label={t("fields.signIn.title")}
						/>
						<FormTextarea
							name="client.login.message"
							label={t("fields.signIn.message")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card id="theme-client-appearance" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.appearance.title")}</CardTitle>
						<CardDescription>
							{t("sections.appearance.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormSwitch
							name="client.featureFlags.enableDarkMode"
							label={t("featureFlags.enableDarkMode.label")}
							description={t(
								"featureFlags.enableDarkMode.description",
							)}
						/>
						<ThemeEditorImageField
							name="client.background.image"
							label={t("fields.appearance.image")}
							description={t("fields.appearance.imageHint")}
						/>
						<ThemeEditorImageField
							name="client.background.imageDark"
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
								name="client.tokens"
								render={({ field }) => (
									<ThemeEditorTokens
										tokens={field.value}
										disabled={busy}
										onChange={field.onChange}
									/>
								)}
							/>
						</Field>
					</CardContent>
				</Card>

				<Card id="theme-client-banner" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.banner.title")}</CardTitle>
						<CardDescription>
							{t("sections.banner.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormTextarea
							name="client.html.banner"
							label={t("fields.banner")}
							description={t("fields.bannerHint")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card id="theme-client-help" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.help.title")}</CardTitle>
						<CardDescription>
							{t("sections.help.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						{links.fields.map((link, index) => (
							<Item
								key={link.id}
								variant="outline"
								size="sm"
								className="items-start"
							>
								<ItemContent className="grid gap-3 sm:grid-cols-2">
									<FormInput
										name={`client.help.links.${index}.label`}
										label={t("fields.help.label")}
									/>
									<FormInput
										name={`client.help.links.${index}.url`}
										label={t("fields.help.url")}
									/>
									<FormSwitch
										name={`client.help.links.${index}.disabled`}
										label={t("fields.help.disabled")}
									/>
								</ItemContent>
								<ItemActions>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("rows.moveUp")}
										disabled={busy || index === 0}
										onClick={() =>
											links.move(index, index - 1)
										}
									>
										<ArrowUpIcon />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("rows.moveDown")}
										disabled={
											busy ||
											index === links.fields.length - 1
										}
										onClick={() =>
											links.move(index, index + 1)
										}
									>
										<ArrowDownIcon />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("rows.remove")}
										disabled={busy}
										onClick={() => links.remove(index)}
									>
										<TrashIcon />
									</Button>
								</ItemActions>
							</Item>
						))}
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="self-start"
							disabled={busy}
							onClick={() =>
								links.append({
									label: "",
									url: "",
									disabled: false,
								})
							}
						>
							<PlusIcon />
							{t("fields.help.add")}
						</Button>
					</CardContent>
				</Card>

				<Card id="theme-client-legal" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.legal.title")}</CardTitle>
						<CardDescription>
							{t("sections.legal.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="client.html.termsHeader"
							label={t("fields.legal.termsHeader")}
						/>
						<FormTextarea
							name="client.html.terms"
							label={t("fields.legal.terms")}
							description={t("fields.legal.termsHint")}
							placeholder="<p>…</p>"
						/>
						<FormTextarea
							name="client.html.cookieBanner"
							label={t("fields.legal.cookieBanner")}
							placeholder="<p>…</p>"
						/>
						<FormInput
							name="client.html.cookieModalHeader"
							label={t("fields.legal.cookieModalHeader")}
						/>
						<FormTextarea
							name="client.html.cookieModalBody"
							label={t("fields.legal.cookieModalBody")}
							placeholder="<p>…</p>"
						/>
						<FieldTitle>{t("fields.legal.policies")}</FieldTitle>
						{policies.fields.map((policy, index) => (
							<Item
								key={policy.id}
								variant="outline"
								size="sm"
								className="items-start"
							>
								<ItemContent className="flex flex-col gap-3">
									<FormInput
										name={`client.cookies.policies.${index}.name`}
										label={t("fields.legal.policyName")}
									/>
									<FormTextarea
										name={`client.cookies.policies.${index}.html`}
										label={t("fields.legal.policyHtml")}
										placeholder="<p>…</p>"
									/>
								</ItemContent>
								<ItemActions>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("rows.moveUp")}
										disabled={busy || index === 0}
										onClick={() =>
											policies.move(index, index - 1)
										}
									>
										<ArrowUpIcon />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("rows.moveDown")}
										disabled={
											busy ||
											index === policies.fields.length - 1
										}
										onClick={() =>
											policies.move(index, index + 1)
										}
									>
										<ArrowDownIcon />
									</Button>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("rows.remove")}
										disabled={busy}
										onClick={() => policies.remove(index)}
									>
										<TrashIcon />
									</Button>
								</ItemActions>
							</Item>
						))}
						<Button
							type="button"
							variant="outline"
							size="sm"
							className="self-start"
							disabled={busy}
							onClick={() =>
								policies.append({ name: "", html: "" })
							}
						>
							<PlusIcon />
							{t("fields.legal.addPolicy")}
						</Button>
						<FormTextarea
							name="client.html.privacyNoticePage"
							label={t("fields.legal.privacyNoticePage")}
							placeholder="<p>…</p>"
						/>
						<FormTextarea
							name="client.html.cookieNoticePage"
							label={t("fields.legal.cookieNoticePage")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>
			</div>
		</div>
	);
};
