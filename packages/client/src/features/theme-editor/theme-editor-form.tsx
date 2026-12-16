import { useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Form, FormInput, useForm, zodResolver } from "@semoss/ui/form";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@semoss/ui/tabs";
import { getErrorMessage } from "@semoss/utility/error";
import type { AdminTheme } from "@/api/theme";
import { ThemeEditorClientForm } from "./theme-editor-client-form";
import { ThemeEditorCollaborationForm } from "./theme-editor-collaboration-form";
import {
	buildThemeEditorSchema,
	fromThemeEditorFormValues,
	type ThemeEditorFormValues,
	toThemeEditorFormValues,
} from "./theme-editor-form-values";
import { THEME_EDITOR_APPS } from "./theme-editor-model";
import { ThemeEditorPlaygroundForm } from "./theme-editor-playground-form";
import { ThemeEditorPreview } from "./theme-editor-preview";
import { ThemeEditorToolbar } from "./theme-editor-toolbar";
import type { ThemeEditorState } from "./use-theme-editor";

/** Props for {@link ThemeEditorForm}. */
export interface ThemeEditorFormProps {
	editor: ThemeEditorState;
	/** The saved theme being edited. */
	theme: AdminTheme;
}

/**
 * A saved theme as a form, one tab per app, beside a mock preview of the tab's app. Mount it with a
 * `key` per theme so it starts from that theme's values. Every edit shows on the mock alone; Save
 * persists it.
 */
export const ThemeEditorForm = ({ editor, theme }: ThemeEditorFormProps) => {
	const { t } = useTranslation("themeEditor");
	const [app, setApp] =
		useState<(typeof THEME_EDITOR_APPS)[number]>("client");
	const form = useForm<ThemeEditorFormValues>({
		resolver: zodResolver(
			buildThemeEditorSchema({
				nameRequired: t("errors.nameRequired"),
				invalidJson: t("errors.invalidJson"),
				invalidTemperature: t("errors.invalidTemperature"),
				invalidLimit: t("errors.invalidLimit"),
			}),
		),
		defaultValues: toThemeEditorFormValues(theme.name, theme.theme),
	});
	const { isDirty, isSubmitting, errors } = form.formState;
	// every edit re-renders the form, so the mock follows each keystroke
	const values = form.watch();

	const handleSubmit = async (values: ThemeEditorFormValues) => {
		const name = values.name.trim();
		const theme = fromThemeEditorFormValues(values);
		try {
			await editor.save(name, theme);
		} catch (error) {
			form.setError("root.server", {
				message: getErrorMessage(error, t("errors.save")),
			});
			return;
		}
		form.reset(toThemeEditorFormValues(name, theme));
	};

	return (
		<Form form={form} onSubmit={handleSubmit} className="gap-4">
			<ThemeEditorToolbar
				editor={editor}
				theme={theme}
				isDirty={isDirty}
				isSaving={isSubmitting}
			/>
			{errors.root?.server ? (
				<Alert variant="destructive">
					<AlertDescription>
						{errors.root.server.message}
					</AlertDescription>
				</Alert>
			) : null}
			{theme.isCurrentShape ? null : (
				<Alert>
					<AlertDescription>{t("reset")}</AlertDescription>
				</Alert>
			)}
			<div className="grid gap-6 2xl:grid-cols-5">
				<aside className="w-full max-w-2xl 2xl:sticky 2xl:top-4 2xl:order-last 2xl:col-span-2 2xl:max-w-none 2xl:self-start">
					<ThemeEditorPreview
						name={values.name || theme.name}
						theme={fromThemeEditorFormValues(values)}
						app={app}
						onAppChange={setApp}
					/>
				</aside>
				<div className="flex min-w-0 flex-col gap-4 2xl:col-span-3">
					{/* one name for the whole theme, above the app switch rather than in each tab's side column */}
					<FormInput
						name="name"
						label={t("name.label")}
						placeholder={t("name.placeholder")}
					/>
					<Tabs
						value={app}
						onValueChange={(value) => setApp(value)}
						className="gap-4"
					>
						<TabsList>
							{THEME_EDITOR_APPS.map((item) => (
								<TabsTrigger key={item} value={item}>
									{t(`apps.${item}`)}
								</TabsTrigger>
							))}
						</TabsList>
						<TabsContent value="client">
							<ThemeEditorClientForm />
						</TabsContent>
						<TabsContent value="playground">
							<ThemeEditorPlaygroundForm />
						</TabsContent>
						<TabsContent value="collaboration">
							<ThemeEditorCollaborationForm />
						</TabsContent>
					</Tabs>
				</div>
			</div>
		</Form>
	);
};
