import { ArrowDownIcon, ArrowUpIcon, TrashIcon } from "lucide-react";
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
	FormSelect,
	FormSelectItem,
	FormSwitch,
	FormTextarea,
	useFieldArray,
	useFormContext,
	useFormReadOnly,
} from "@semoss/ui/form";
import { Item, ItemActions, ItemContent } from "@semoss/ui/item";
import { ThemeEditorAddRow } from "./theme-editor-add-row";
import type { ThemeEditorFormValues } from "./theme-editor-form-values";
import { ThemeEditorImageField } from "./theme-editor-image-field";
import { ThemeEditorTokens } from "./theme-editor-tokens";

const SECTIONS = [
	"brand",
	"signIn",
	"appearance",
	"home",
	"navigation",
	"chat",
	"agents",
	"knowledge",
];
const ILLUSTRATIONS = [
	"landing",
	"landingDark",
	"workspace",
	"workspaceDark",
	"error",
	"errorDark",
] as const;
const AGENT_MODES = ["off", "choice", "followsAgent", "agentOnly"] as const;
const DEFAULT_MODES = ["default", "chat", "agent"] as const;
const COMPACTION_STRATEGIES = ["AUTO", "TOOL_PRUNE", "SUMMARY"] as const;
const EMPTY_NAV_ITEM = {
	name: "",
	tooltip: "",
	path: "",
	url: "",
	icon: "",
	iconDark: "",
	embed: false,
};

/** Bring a section's card into view. */
const scrollToSection = (section: string) =>
	document
		.getElementById(`theme-playground-${section}`)
		?.scrollIntoView({ behavior: "smooth", block: "start" });

/**
 * The playground's part of the theme form, section by section in the order an admin meets them
 * in the app, with a section list on the left. A value that only applies
 * while a switch is on shows only then.
 */
export const ThemeEditorPlaygroundForm = () => {
	const { t } = useTranslation("themeEditor");
	const { control, formState, watch } =
		useFormContext<ThemeEditorFormValues>();
	const headerItems = useFieldArray({
		control,
		name: "playground.navigation.headerItems",
	});
	const footerItems = useFieldArray({
		control,
		name: "playground.navigation.footerItems",
	});
	const readOnly = useFormReadOnly();
	const busy = formState.isSubmitting || readOnly;
	const flag = (
		name: keyof ThemeEditorFormValues["playground"]["featureFlags"],
	) => (
		<FormSwitch
			key={name}
			name={`playground.featureFlags.${name}`}
			label={t(`featureFlags.${name}.label`)}
			description={t(`featureFlags.${name}.description`)}
		/>
	);
	const options = (key: string, values: readonly string[]) =>
		values.map((value) => ({
			value,
			label: t(`fields.agents.${key}.${value}`),
		}));
	const agentModes = options("agentModes", AGENT_MODES);
	const defaultModes = options("defaultModes", DEFAULT_MODES);
	const compactionStrategies = options(
		"compactionStrategies",
		COMPACTION_STRATEGIES,
	);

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
				<Card id="theme-playground-brand" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.brand.title")}</CardTitle>
						<CardDescription>
							{t("sections.brand.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="playground.brand.name"
							label={t("fields.brand.name")}
						/>
						<ThemeEditorImageField
							name="playground.brand.logo"
							label={t("fields.brand.logo")}
						/>
						<ThemeEditorImageField
							name="playground.brand.logoDark"
							label={t("fields.brand.logoDark")}
							description={t("fields.brand.logoDarkHint")}
						/>
						<ThemeEditorImageField
							name="playground.brand.favicon"
							label={t("fields.brand.favicon")}
							description={t("fields.brand.faviconHint")}
						/>
						<FormTextarea
							name="playground.html.description"
							label={t("fields.brand.description")}
							description={t("fields.brand.descriptionHint")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card id="theme-playground-signIn" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.signIn.title")}</CardTitle>
						<CardDescription>
							{t("sections.signIn.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormInput
							name="playground.login.title"
							label={t("fields.signIn.title")}
						/>
						<FormTextarea
							name="playground.login.message"
							label={t("fields.signIn.message")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card id="theme-playground-appearance" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.appearance.title")}</CardTitle>
						<CardDescription>
							{t("sections.appearance.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						{flag("enableDarkMode")}
						<ThemeEditorImageField
							name="playground.background.image"
							label={t("fields.appearance.image")}
							description={t("fields.appearance.imageHint")}
						/>
						<ThemeEditorImageField
							name="playground.background.imageDark"
							label={t("fields.appearance.imageDark")}
							description={t("fields.appearance.imageDarkHint")}
						/>
						{ILLUSTRATIONS.map((name) => (
							<ThemeEditorImageField
								key={name}
								name={`playground.background.illustrations.${name}`}
								label={t(
									`fields.appearance.illustrations.${name}`,
								)}
							/>
						))}
						<Field className="gap-1.5">
							<FieldTitle>
								{t("fields.appearance.tokens")}
							</FieldTitle>
							<FieldDescription>
								{t("fields.appearance.tokensHint")}
							</FieldDescription>
							<FormField
								control={control}
								name="playground.tokens"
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

				<Card id="theme-playground-home" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.home.title")}</CardTitle>
						<CardDescription>
							{t("sections.home.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormTextarea
							name="playground.html.banner"
							label={t("fields.banner")}
							description={t("fields.bannerHint")}
							placeholder="<p>…</p>"
						/>
						<FormTextarea
							name="playground.html.landing"
							label={t("fields.home.landing")}
							placeholder="<p>…</p>"
						/>
						<FormTextarea
							name="playground.html.altLanding"
							label={t("fields.home.altLanding")}
							placeholder="<p>…</p>"
						/>
						<FormInput
							name="playground.home.altLandingKey"
							label={t("fields.home.altLandingKey")}
							description={t("fields.home.altLandingKeyHint")}
						/>
						<FormTextarea
							name="playground.html.footer"
							label={t("fields.home.footer")}
							placeholder="<p>…</p>"
						/>
						<FieldTitle>{t("fields.home.announcement")}</FieldTitle>
						<FormInput
							name="playground.announcement.key"
							label={t("fields.home.announcementKey")}
							description={t("fields.home.announcementKeyHint")}
						/>
						<FormInput
							name="playground.announcement.title"
							label={t("fields.home.announcementTitle")}
						/>
						<FormTextarea
							name="playground.announcement.content"
							label={t("fields.home.announcementContent")}
							placeholder="<p>…</p>"
						/>
					</CardContent>
				</Card>

				<Card id="theme-playground-navigation" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.navigation.title")}</CardTitle>
						<CardDescription>
							{t("sections.navigation.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						{flag("enableAgent")}
						{flag("showPlatformLinks")}
						{flag("hideChatHistory")}
						{flag("showActivityLog")}
						<FormSwitch
							name="playground.navigation.expandedByDefault"
							label={t("fields.navigation.expandedByDefault")}
							description={t(
								"fields.navigation.expandedByDefaultHint",
							)}
						/>
						<FormSwitch
							name="playground.navigation.chatHistoryDate"
							label={t("fields.navigation.chatHistoryDate")}
							description={t(
								"fields.navigation.chatHistoryDateHint",
							)}
						/>
						{(
							[
								["headerItems", headerItems],
								["footerItems", footerItems],
							] as const
						).map(([list, items]) => (
							<div key={list} className="flex flex-col gap-3">
								<FieldTitle>
									{t(`fields.navigation.${list}`)}
								</FieldTitle>
								{items.fields.map((item, index) => {
									const path =
										`playground.navigation.${list}.${index}` as const;
									return (
										<Item
											key={item.id}
											variant="outline"
											size="sm"
											className="items-start"
										>
											<ItemContent className="grid gap-3 sm:grid-cols-2">
												<FormInput
													name={`${path}.name`}
													label={t(
														"fields.navigation.item.name",
													)}
												/>
												<FormInput
													name={`${path}.tooltip`}
													label={t(
														"fields.navigation.item.tooltip",
													)}
												/>
												<FormInput
													name={`${path}.path`}
													label={t(
														"fields.navigation.item.path",
													)}
												/>
												<FormInput
													name={`${path}.url`}
													label={t(
														"fields.navigation.item.url",
													)}
												/>
												<FormInput
													name={`${path}.icon`}
													label={t(
														"fields.navigation.item.icon",
													)}
												/>
												<FormInput
													name={`${path}.iconDark`}
													label={t(
														"fields.navigation.item.iconDark",
													)}
												/>
												<FormSwitch
													name={`${path}.embed`}
													label={t(
														"fields.navigation.item.embed",
													)}
												/>
											</ItemContent>
											<ItemActions>
												<Button
													type="button"
													variant="ghost"
													size="icon-sm"
													aria-label={t(
														"rows.moveUp",
													)}
													disabled={
														busy || index === 0
													}
													onClick={() =>
														items.move(
															index,
															index - 1,
														)
													}
												>
													<ArrowUpIcon />
												</Button>
												<Button
													type="button"
													variant="ghost"
													size="icon-sm"
													aria-label={t(
														"rows.moveDown",
													)}
													disabled={
														busy ||
														index ===
															items.fields
																.length -
																1
													}
													onClick={() =>
														items.move(
															index,
															index + 1,
														)
													}
												>
													<ArrowDownIcon />
												</Button>
												<Button
													type="button"
													variant="ghost"
													size="icon-sm"
													aria-label={t(
														"rows.remove",
													)}
													disabled={busy}
													onClick={() =>
														items.remove(index)
													}
												>
													<TrashIcon />
												</Button>
											</ItemActions>
										</Item>
									);
								})}
								<ThemeEditorAddRow
									label={t("fields.navigation.item.add")}
									isEmpty={items.fields.length === 0}
									disabled={busy}
									onAdd={() =>
										items.append({ ...EMPTY_NAV_ITEM })
									}
								/>
							</div>
						))}
						<FormTextarea
							name="playground.navigation.tour"
							label={t("fields.navigation.tour")}
							description={t("fields.navigation.tourHint")}
							placeholder="{ }"
						/>
					</CardContent>
				</Card>

				<Card id="theme-playground-chat" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.chat.title")}</CardTitle>
						<CardDescription>
							{t("sections.chat.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						{flag("enableModelSelect")}
						<FormTextarea
							name="playground.chat.defaults.model"
							label={t("fields.chat.model")}
							description={t("fields.chat.modelHint")}
							placeholder="{ }"
						/>
						{flag("enableTemperature")}
						{watch("playground.featureFlags.enableTemperature") ? (
							<FormInput
								name="playground.chat.defaults.temperature"
								label={t("fields.chat.temperature")}
								description={t("fields.chat.temperatureHint")}
								type="number"
								min={0}
								max={1}
								step={0.1}
							/>
						) : null}
						{flag("enableSuggestions")}
						{flag("enableRewrite")}
						{flag("enablePromptOptimizer")}
						{flag("enableFeedbackText")}
						{flag("enableTableExport")}
						<FormInput
							name="playground.chat.allowedFileTypes"
							label={t("fields.chat.allowedFileTypes")}
							description={t("fields.chat.allowedFileTypesHint")}
						/>
						<FormTextarea
							name="playground.html.fileDragDisclaimer"
							label={t("fields.chat.fileDragDisclaimer")}
							placeholder="<p>…</p>"
						/>
						<FormInput
							name="playground.chat.allowedUrlPrefixes"
							label={t("fields.chat.allowedUrlPrefixes")}
							description={t(
								"fields.chat.allowedUrlPrefixesHint",
							)}
						/>
						<FormTextarea
							name="playground.chat.gracefulErrors"
							label={t("fields.chat.gracefulErrors")}
							description={t("fields.chat.gracefulErrorsHint")}
							placeholder="[ ]"
						/>
						<FormTextarea
							name="playground.chat.globalSystemPrompt"
							label={t("fields.chat.globalSystemPrompt")}
							description={t(
								"fields.chat.globalSystemPromptHint",
							)}
						/>
						<FormTextarea
							name="playground.chat.systemPromptVars"
							label={t("fields.chat.systemPromptVars")}
							description={t("fields.chat.systemPromptVarsHint")}
							placeholder="{ }"
						/>
						<FormSwitch
							name="playground.chat.hideSystemMessages"
							label={t("fields.chat.hideSystemMessages")}
							description={t(
								"fields.chat.hideSystemMessagesHint",
							)}
						/>
					</CardContent>
				</Card>

				<Card id="theme-playground-agents" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.agents.title")}</CardTitle>
						<CardDescription>
							{t("sections.agents.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						<FormSelect
							name="playground.chat.agentMode"
							label={t("fields.agents.agentMode")}
							description={t("fields.agents.agentModeHint")}
							items={agentModes}
							triggerClassName="sm:w-80"
						>
							{agentModes.map((item) => (
								<FormSelectItem
									key={item.value}
									value={item.value}
								>
									{item.label}
								</FormSelectItem>
							))}
						</FormSelect>
						{watch("playground.chat.agentMode") === "off" ? null : (
							<>
								<FormSelect
									name="playground.chat.defaults.mode"
									label={t("fields.agents.defaultMode")}
									items={defaultModes}
									triggerClassName="sm:w-80"
								>
									{defaultModes.map((item) => (
										<FormSelectItem
											key={item.value}
											value={item.value}
										>
											{item.label}
										</FormSelectItem>
									))}
								</FormSelect>
								<FormInput
									name="playground.chat.defaults.agentId"
									label={t("fields.agents.agentId")}
									description={t("fields.agents.agentIdHint")}
								/>
							</>
						)}
						<FormTextarea
							name="playground.chat.defaultTools"
							label={t("fields.agents.defaultTools")}
							description={t("fields.agents.defaultToolsHint")}
							placeholder="[ ]"
						/>
						<FormTextarea
							name="playground.chat.preChatTool"
							label={t("fields.agents.preChatTool")}
							description={t("fields.agents.preChatToolHint")}
							placeholder="{ }"
						/>
						<FormInput
							name="playground.chat.toolAutoExecutionLimit"
							label={t("fields.agents.toolAutoExecutionLimit")}
							description={t(
								"fields.agents.toolAutoExecutionLimitHint",
							)}
							type="number"
							min={0}
							step={1}
						/>
						<FormSelect
							name="playground.chat.compactionStrategy"
							label={t("fields.agents.compactionStrategy")}
							items={compactionStrategies}
							triggerClassName="sm:w-80"
						>
							{compactionStrategies.map((item) => (
								<FormSelectItem
									key={item.value}
									value={item.value}
								>
									{item.label}
								</FormSelectItem>
							))}
						</FormSelect>
						{flag("showSystemTools")}
						{flag("showSystemSkills")}
						{flag("hideToolsInIframe")}
					</CardContent>
				</Card>

				<Card id="theme-playground-knowledge" className="scroll-mt-4">
					<CardHeader>
						<CardTitle>{t("sections.knowledge.title")}</CardTitle>
						<CardDescription>
							{t("sections.knowledge.description")}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex flex-col gap-4">
						{flag("enableKnowledgeMCP")}
						{flag("allowEmbeddingOptions")}
						{watch(
							"playground.featureFlags.allowEmbeddingOptions",
						) ? null : (
							<FormInput
								name="playground.knowledge.defaultEmbedderId"
								label={t("fields.knowledge.defaultEmbedderId")}
								description={t(
									"fields.knowledge.defaultEmbedderIdHint",
								)}
							/>
						)}
					</CardContent>
				</Card>
			</div>
		</div>
	);
};
