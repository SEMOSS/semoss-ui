import { Send } from "lucide-react";
import { useState } from "react";
import { NewEngineInput } from "@semoss/shared";
import {
	Alert,
	AlertDescription,
	AlertTitle,
	Button,
	Input,
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
	Small,
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
	Textarea,
	ToggleGroup,
	ToggleGroupItem,
} from "@semoss/ui/next";
import {
	draftPlaceholders,
	HTTP_METHODS,
	HTTP_PARAMETER_TYPES,
	type HttpAuthType,
	type HttpBodyType,
	type HttpParameterDraft,
	type HttpParameterType,
	keepsStoredSecret,
	parameterDraft,
	type RestEngineDraft,
	rowsFromRecord,
	suggestEngineName,
	validateRestEngineDraft,
} from "../../../api";
import {
	type CurlImportResult,
	parseCurlCommand,
} from "../../../domain/curl-import";
import { type ApiResponseData, ApiResponseView } from "./api-response-view";
import { ConfirmAlert } from "./confirm-alert";
import { RestRowTable } from "./rest-row-table";

const AUTH_OPTIONS: { value: HttpAuthType; label: string }[] = [
	{ value: "none", label: "None" },
	{ value: "bearer", label: "Bearer token" },
	{ value: "basic", label: "Basic (username and password)" },
	{ value: "api_key", label: "API key in a header" },
];

const BODY_TYPES: { value: HttpBodyType; label: string }[] = [
	{ value: "none", label: "None" },
	{ value: "json", label: "JSON" },
	{ value: "form", label: "Form" },
	{ value: "raw", label: "Raw" },
];

/** A form body's fields: a cURL import gives them as a JSON object of names and values. */
function formFields(body: string): Record<string, string> {
	try {
		const parsed: unknown = JSON.parse(body);
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			return Object.fromEntries(
				Object.entries(parsed).map(([name, value]) => [
					name,
					typeof value === "string" ? value : JSON.stringify(value),
				]),
			);
		}
	} catch {
		// not a JSON object: no fields
	}
	return {};
}

export interface RestEngineEditorProps {
	draft: RestEngineDraft;
	onChange: (draft: RestEngineDraft) => void;
	/** Set when changing an existing engine: its name is fixed and a blank secret keeps the stored one. */
	engineId?: string;
	/**
	 * Sends the saved call with these parameter values. Leave out when there is
	 * nothing saved yet to send; the Send button is then not shown.
	 */
	onTest?: (values: Record<string, unknown>) => Promise<ApiResponseData>;
}

/**
 * Where a reusable REST call is defined: where it goes, how it signs in, and
 * what it sends, with {{placeholders}} that become its parameters. Query,
 * headers and form fields are rows that can be switched off, as in Bruno. This
 * is the one place a REST engine's call is edited; automations only pick an
 * engine and give values for its parameters.
 */
export function RestEngineEditor({
	draft,
	onChange,
	engineId,
	onTest,
}: RestEngineEditorProps) {
	const editing = Boolean(engineId);
	const [curl, setCurl] = useState("");
	const [curlMessage, setCurlMessage] = useState<{
		error: boolean;
		text: string;
	} | null>(null);
	const [samples, setSamples] = useState<Record<string, string>>({});
	const [confirming, setConfirming] = useState(false);
	// A cURL command waiting for the user to agree to replace an existing engine's call.
	const [pendingCurl, setPendingCurl] = useState<CurlImportResult | null>(
		null,
	);
	const [sending, setSending] = useState(false);
	const [response, setResponse] = useState<ApiResponseData | null>(null);
	const [sendError, setSendError] = useState<string | null>(null);

	const set = (patch: Partial<RestEngineDraft>) =>
		onChange({ ...draft, ...patch });
	const names = draftPlaceholders(draft);
	const isRead = draft.method === "GET" || draft.method === "HEAD";
	const problem = validateRestEngineDraft(draft, editing);
	const missingSamples = names.filter(
		(name) =>
			!parameterDraft(draft, name).defaultValue.trim() &&
			!(samples[name] ?? "").trim(),
	);

	const setParameter = (name: string, patch: Partial<HttpParameterDraft>) =>
		set({
			parameters: {
				...draft.parameters,
				[name]: { ...parameterDraft(draft, name), ...patch },
			},
		});

	const importCurl = () => {
		try {
			const result = parseCurlCommand(curl);
			if (engineId) {
				// An existing engine's call is replaced only after the user agrees on the page.
				setPendingCurl(result);
				setCurlMessage(null);
				return;
			}
			applyCurl(result);
		} catch (error) {
			setCurlMessage({
				error: true,
				text: error instanceof Error ? error.message : String(error),
			});
		}
	};

	const applyCurl = (result: CurlImportResult) => {
		setPendingCurl(null);
		// A command without a credential must not switch off the engine's sign-in.
		const keepAuth = Boolean(engineId) && result.auth.type === "none";
		set({
			name: draft.name || suggestEngineName(result.origin),
			baseUrl: result.origin,
			method: result.method,
			path: result.pathname,
			query: rowsFromRecord(result.query),
			headers: rowsFromRecord(result.headers),
			bodyType: result.bodyType,
			body: result.bodyType === "form" ? "" : result.body,
			formRows:
				result.bodyType === "form"
					? rowsFromRecord(formFields(result.body))
					: [],
			...(keepAuth
				? {}
				: {
						authType: result.auth.type,
						authValue: result.auth.value ?? "",
						authUsername: result.auth.username ?? "",
						authHeaderName:
							result.auth.headerName ?? draft.authHeaderName,
					}),
		});
		setCurl("");
		setCurlMessage({
			error: false,
			text: result.warnings.length
				? result.warnings.join(" ")
				: "Imported. Add {{placeholders}} where values should change between uses.",
		});
	};

	const send = async () => {
		if (!onTest) return;
		setConfirming(false);
		setSending(true);
		setSendError(null);
		try {
			const given = Object.fromEntries(
				Object.entries(samples).filter(
					([name, value]) => names.includes(name) && value.trim(),
				),
			);
			setResponse(await onTest(given));
		} catch (error) {
			setResponse(null);
			setSendError(
				error instanceof Error ? error.message : String(error),
			);
		} finally {
			setSending(false);
		}
	};

	const sendDisabled =
		sending || !onTest || problem !== null || missingSamples.length > 0;

	return (
		<div className="flex flex-col gap-4">
			<div className="grid grid-cols-2 gap-3">
				<div className="flex flex-col gap-1">
					<Small className="font-medium">Name</Small>
					{editing ? (
						<Input
							aria-label="Engine name"
							value={draft.name}
							disabled
						/>
					) : (
						<NewEngineInput
							value={draft.name}
							onChange={(name) => set({ name })}
							placeholder="GitHub get repository"
							inputProps={{ "aria-label": "Engine name" }}
						/>
					)}
				</div>
				<div className="flex flex-col gap-1">
					<Small className="font-medium">
						Description (agents read this)
					</Small>
					<Input
						aria-label="Description"
						value={draft.description}
						placeholder="Reads one GitHub repository"
						onChange={(event) =>
							set({ description: event.target.value })
						}
					/>
				</div>
			</div>

			<div className="grid grid-cols-2 gap-3">
				<div className="flex flex-col gap-1">
					<Small className="font-medium">Base URL</Small>
					<Input
						aria-label="Base URL"
						className="font-mono text-xs"
						value={draft.baseUrl}
						placeholder="https://api.example.com"
						onChange={(event) =>
							set({ baseUrl: event.target.value })
						}
					/>
				</div>
				<div className="flex flex-col gap-1">
					<Small className="font-medium">Authentication</Small>
					<Select
						value={draft.authType}
						onValueChange={(value) =>
							// A secret typed for one kind of sign-in must not carry over to another.
							set({
								authType: value as HttpAuthType,
								authValue: "",
								authUsername: "",
							})
						}
					>
						<SelectTrigger aria-label="Authentication">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{AUTH_OPTIONS.map((option) => (
								<SelectItem
									key={option.value}
									value={option.value}
								>
									{option.label}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
			</div>
			{draft.authType !== "none" && (
				<div className="grid grid-cols-2 gap-3">
					{draft.authType === "basic" && (
						<div className="flex flex-col gap-1">
							<Small className="font-medium">Username</Small>
							<Input
								aria-label="Username"
								autoComplete="off"
								value={draft.authUsername}
								onChange={(event) =>
									set({ authUsername: event.target.value })
								}
							/>
						</div>
					)}
					{draft.authType === "api_key" && (
						<div className="flex flex-col gap-1">
							<Small className="font-medium">Header name</Small>
							<Input
								aria-label="Header name"
								className="font-mono text-xs"
								value={draft.authHeaderName}
								onChange={(event) =>
									set({ authHeaderName: event.target.value })
								}
							/>
						</div>
					)}
					<div className="flex flex-col gap-1">
						<Small className="font-medium">
							{draft.authType === "basic"
								? "Password"
								: draft.authType === "api_key"
									? "API key"
									: "Token"}
						</Small>
						<Input
							aria-label="Secret"
							type="password"
							autoComplete="new-password"
							value={draft.authValue}
							placeholder={
								keepsStoredSecret(draft, editing)
									? "Leave blank to keep the stored secret"
									: ""
							}
							onChange={(event) =>
								set({ authValue: event.target.value })
							}
						/>
					</div>
				</div>
			)}

			<div className="flex items-end gap-2">
				<div className="flex w-32 flex-col gap-1">
					<Small className="font-medium">Method</Small>
					<Select
						value={draft.method}
						onValueChange={(method) =>
							set({
								method,
								...(method === "GET" || method === "HEAD"
									? { bodyType: "none" as const, body: "" }
									: {}),
							})
						}
					>
						<SelectTrigger aria-label="Method">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{HTTP_METHODS.map((method) => (
								<SelectItem key={method} value={method}>
									{method}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
				<div className="flex min-w-0 flex-1 flex-col gap-1">
					<Small className="font-medium">Path</Small>
					<Input
						aria-label="Path"
						className="font-mono text-xs"
						value={draft.path}
						placeholder="/repos/{{owner}}/{{repo}}"
						onChange={(event) => set({ path: event.target.value })}
					/>
				</div>
				{onTest && (
					<Button
						type="button"
						disabled={sendDisabled}
						title={problem ?? undefined}
						onClick={() => (isRead ? send() : setConfirming(true))}
					>
						<Send className="size-4" />{" "}
						{sending ? "Sending…" : "Send"}
					</Button>
				)}
			</div>

			{confirming && (
				<ConfirmAlert
					title={`Send a real ${draft.method} request?`}
					confirmLabel={`Send ${draft.method}`}
					onConfirm={send}
					onCancel={() => setConfirming(false)}
				>
					This calls the service now, with the real credentials, and
					may change data.
				</ConfirmAlert>
			)}

			{pendingCurl && (
				<ConfirmAlert
					title="Replace this engine's call?"
					confirmLabel="Replace"
					onConfirm={() => applyCurl(pendingCurl)}
					onCancel={() => setPendingCurl(null)}
				>
					The address, method, path, query, headers and body are
					replaced with the cURL command. Authentication is kept
					unless the command carries its own.
				</ConfirmAlert>
			)}

			<details className="border-border rounded-md border p-3">
				<summary className="cursor-pointer text-sm font-medium">
					Import from cURL
				</summary>
				<div className="mt-3 flex flex-col gap-2">
					<Textarea
						aria-label="cURL command"
						className="font-mono text-xs"
						rows={3}
						value={curl}
						placeholder={`curl -X POST https://api.example.com/items -H 'Content-Type: application/json' -d '{"name":"demo"}'`}
						onChange={(event) => setCurl(event.target.value)}
					/>
					<div>
						<Button
							type="button"
							size="sm"
							variant="outline"
							disabled={!curl.trim()}
							onClick={importCurl}
						>
							Import
						</Button>
					</div>
					{curlMessage && (
						<Small
							role={curlMessage.error ? "alert" : "status"}
							className={
								curlMessage.error
									? "text-destructive"
									: "text-muted-foreground"
							}
						>
							{curlMessage.text}
						</Small>
					)}
				</div>
			</details>

			<Tabs defaultValue="parameters">
				<TabsList>
					<TabsTrigger value="parameters">
						Parameters ({names.length})
					</TabsTrigger>
					<TabsTrigger value="query">Query</TabsTrigger>
					<TabsTrigger value="headers">Headers</TabsTrigger>
					<TabsTrigger value="body">Body</TabsTrigger>
					<TabsTrigger value="settings">Settings</TabsTrigger>
				</TabsList>
				<TabsContent
					value="parameters"
					className="flex flex-col gap-2 pt-3"
				>
					{names.length === 0 ? (
						<Small className="text-muted-foreground">
							No parameters yet. Write {"{{name}}"} in the path,
							query, headers or body wherever a value should
							change between uses.
						</Small>
					) : (
						names.map((name) => {
							const spec = parameterDraft(draft, name);
							return (
								<div
									key={name}
									className="grid grid-cols-[8rem_7rem_1fr_1fr] items-center gap-2"
								>
									<span className="truncate font-mono text-xs">
										{name}
									</span>
									<Select
										value={spec.type}
										onValueChange={(value) =>
											setParameter(name, {
												type: value as HttpParameterType,
											})
										}
									>
										<SelectTrigger
											aria-label={`Type of ${name}`}
											size="sm"
										>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{HTTP_PARAMETER_TYPES.map(
												(type) => (
													<SelectItem
														key={type}
														value={type}
													>
														{type}
													</SelectItem>
												),
											)}
										</SelectContent>
									</Select>
									<Input
										aria-label={`Default for ${name}`}
										className="text-xs"
										value={spec.defaultValue}
										placeholder="Default (blank = required)"
										onChange={(event) =>
											setParameter(name, {
												defaultValue:
													event.target.value,
											})
										}
									/>
									<Input
										aria-label={`Description of ${name}`}
										className="text-xs"
										value={spec.description}
										placeholder="Description"
										onChange={(event) =>
											setParameter(name, {
												description: event.target.value,
											})
										}
									/>
								</div>
							);
						})
					)}
				</TabsContent>
				<TabsContent value="query" className="pt-3">
					<RestRowTable
						label="Query"
						rows={draft.query}
						onChange={(query) => set({ query })}
						namePlaceholder="name"
					/>
				</TabsContent>
				<TabsContent value="headers" className="pt-3">
					<RestRowTable
						label="Headers"
						rows={draft.headers}
						onChange={(headers) => set({ headers })}
						namePlaceholder="Header-Name"
						hint="Secrets belong in Authentication above, not in a header."
					/>
				</TabsContent>
				<TabsContent value="body" className="flex flex-col gap-3 pt-3">
					<ToggleGroup
						type="single"
						variant="outline"
						size="sm"
						value={isRead ? "none" : draft.bodyType}
						aria-label="Body type"
						onValueChange={(value) => {
							if (value) set({ bodyType: value as HttpBodyType });
						}}
					>
						{BODY_TYPES.map((type) => (
							<ToggleGroupItem
								key={type.value}
								value={type.value}
								disabled={isRead && type.value !== "none"}
							>
								{type.label}
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					{isRead && (
						<Small className="text-muted-foreground">
							{draft.method} requests cannot send a body.
						</Small>
					)}
					{!isRead && draft.bodyType === "form" && (
						<RestRowTable
							label="Form fields"
							rows={draft.formRows}
							onChange={(formRows) => set({ formRows })}
							namePlaceholder="field"
						/>
					)}
					{!isRead &&
						(draft.bodyType === "json" ||
							draft.bodyType === "raw") && (
							<Textarea
								aria-label="Body"
								className="font-mono text-xs"
								rows={6}
								value={draft.body}
								placeholder={
									draft.bodyType === "json"
										? '{"name": "{{name}}", "count": {{count}}}'
										: "Text to send"
								}
								onChange={(event) =>
									set({ body: event.target.value })
								}
							/>
						)}
					{!isRead && draft.bodyType === "json" && (
						<Small className="text-muted-foreground">
							Inside quotes a placeholder inserts text; on its own
							it inserts a typed value (a number, true/false, a
							list or an object).
						</Small>
					)}
				</TabsContent>
				<TabsContent value="settings" className="pt-3">
					<div className="flex w-40 flex-col gap-1">
						<Small className="font-medium">Timeout (seconds)</Small>
						<Input
							type="number"
							min={1}
							max={120}
							aria-label="Timeout in seconds"
							value={draft.timeoutSeconds}
							onChange={(event) =>
								set({ timeoutSeconds: event.target.value })
							}
						/>
					</div>
					<Small className="text-muted-foreground mt-2 block">
						Every status code, including 404 and 500, comes back as
						a result. Redirects are not followed. Calls to private
						or internal addresses are refused unless an
						administrator allows the host.
					</Small>
				</TabsContent>
			</Tabs>

			{onTest && names.length > 0 && (
				<div className="border-border bg-muted/30 rounded-md border p-3">
					<p className="text-sm font-medium">Values for testing</p>
					<Small className="text-muted-foreground">
						Sends the engine as last saved, so save changes first.
						These values are not stored.
					</Small>
					<div className="mt-2 flex flex-col gap-2">
						{names.map((name) => {
							const spec = parameterDraft(draft, name);
							return (
								<div
									key={name}
									className="flex items-center gap-2"
								>
									<span className="w-2/5 truncate font-mono text-xs">
										{name}
									</span>
									<Input
										aria-label={`Test value for ${name}`}
										className="flex-1 font-mono text-xs"
										value={samples[name] ?? ""}
										placeholder={
											spec.defaultValue
												? `Default: ${spec.defaultValue}`
												: "Required"
										}
										onChange={(event) =>
											setSamples({
												...samples,
												[name]: event.target.value,
											})
										}
									/>
								</div>
							);
						})}
					</div>
				</div>
			)}
			{problem && (
				<Small className="text-muted-foreground">
					To save{onTest ? " or send" : ""}: {problem}.
				</Small>
			)}
			{sendError && (
				<Alert variant="destructive">
					<AlertTitle>Request did not complete</AlertTitle>
					<AlertDescription>{sendError}</AlertDescription>
				</Alert>
			)}
			{response && <ApiResponseView response={response} />}
		</div>
	);
}
