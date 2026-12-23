import { GitBranchIcon, ServerIcon } from "lucide-react";
import { type ChangeEvent, type FormEvent, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import { Button } from "@semoss/ui/button";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { PasswordInput } from "@semoss/ui/password-input";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { getErrorMessage } from "@semoss/utility/error";
import {
	connectGitServer,
	disconnectGitServer,
	type GitServerConnection,
} from "@/api/git";

interface GitServerCardProps {
	projectId: string;
	connection: GitServerConnection;
	onChange: (connection: GitServerConnection) => void;
}

const EMPTY = { url: "", username: "", token: "" };

/**
 * Connect an app to a repository on a Git server the admin allows, with a token
 * made for that app. The token is never shown again.
 */
export const GitServerCard = ({
	projectId,
	connection,
	onChange,
}: GitServerCardProps) => {
	const { t } = useTranslation("appBranches");
	const [form, setForm] = useState(EMPTY);
	const [isSaving, setIsSaving] = useState(false);

	/** Save a change and show what is connected after it. */
	const save = async (work: () => Promise<GitServerConnection>) => {
		setIsSaving(true);
		try {
			const next = await work();
			setForm(EMPTY);
			onChange(next);
			if (next.tokenKept) {
				toast.add({ type: "warning", title: t("server.tokenKept") });
			} else {
				toast.add({
					type: "success",
					title: t(
						next.linked
							? "server.connected"
							: "server.disconnected",
					),
				});
			}
		} catch (error) {
			console.error(error);
			toast.add({
				type: "error",
				title: getErrorMessage(error, t("server.failed")),
			});
		} finally {
			setIsSaving(false);
		}
	};

	const connect = (event: FormEvent) => {
		event.preventDefault();
		void save(() => connectGitServer(projectId, form));
	};

	if (connection.linked) {
		return (
			<div className="bg-card flex flex-wrap items-center justify-between gap-3 rounded-lg border p-4">
				<div className="flex min-w-0 flex-col gap-1">
					<span className="text-muted-foreground text-sm">
						{t("server.repository")}
					</span>
					<span className="flex items-center gap-1.5 font-medium break-all">
						<GitBranchIcon
							aria-hidden
							className="size-4 shrink-0"
						/>
						{connection.url}
					</span>
					<span className="text-muted-foreground text-sm">
						{t("server.linkedHint")}
					</span>
				</div>
				<Button
					variant="destructive"
					size="sm"
					disabled={isSaving}
					onClick={() =>
						void save(() => disconnectGitServer(projectId))
					}
				>
					{isSaving ? <Spinner className="size-4" /> : null}
					{t("server.disconnect")}
				</Button>
			</div>
		);
	}

	const fields = [
		{
			name: "url" as const,
			type: "url",
			placeholder: `https://${connection.hosts?.[0]?.replace(/^https?:\/\//, "") ?? "git.example.com"}/team/app.git`,
			required: true,
		},
		{ name: "username" as const, type: "text", required: false },
		{ name: "token" as const, required: true },
	];

	return (
		<form
			onSubmit={connect}
			className="bg-card flex flex-col gap-3.5 rounded-lg border p-4"
		>
			<div className="flex flex-col gap-1">
				<span className="flex items-center gap-2 font-medium">
					<ServerIcon aria-hidden className="size-4" />
					{t("server.title")}
				</span>
				<p className="text-muted-foreground text-sm">
					{t("server.description", {
						hosts: connection.hosts?.join(", "),
					})}
				</p>
			</div>
			{fields.map(({ name, ...field }) => {
				const props = {
					...field,
					id: `git-server-${name}`,
					value: form[name],
					disabled: isSaving,
					onChange: (event: ChangeEvent<HTMLInputElement>) =>
						setForm({ ...form, [name]: event.target.value }),
				};
				return (
					<div key={name} className="flex flex-col gap-1.5">
						<Label htmlFor={props.id}>{t(`server.${name}`)}</Label>
						{name === "token" ? (
							// the browser must not offer the person's own password
							<PasswordInput
								{...props}
								autoComplete="new-password"
							/>
						) : (
							<Input {...props} autoComplete="off" />
						)}
					</div>
				);
			})}
			<p className="text-muted-foreground text-sm">
				{t("server.tokenHint")}
			</p>
			<Button type="submit" className="self-start" disabled={isSaving}>
				{isSaving ? <Spinner className="size-4" /> : null}
				{t("server.connect")}
			</Button>
		</form>
	);
};
