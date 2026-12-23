import { Copy, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { useConfig, useSession } from "@semoss/sdk/react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardAction,
	CardContent,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import {
	CodeBlock,
	CodeBlockActions,
	CodeBlockContent,
	CodeBlockCopyButton,
	CodeBlockHeader,
	CodeBlockTitle,
} from "@semoss/ui/code-block";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Label } from "@semoss/ui/label";
import { Spinner } from "@semoss/ui/spinner";
import {
	Table,
	TableBody,
	TableCell,
	TableEmpty,
	TableHead,
	TableHeader,
	TableRow,
} from "@semoss/ui/table";
import { toast } from "@semoss/ui/toast";
import { Tooltip, TooltipContent, TooltipTrigger } from "@semoss/ui/tooltip";
import { formatDateTimeWithRelativeDay } from "@semoss/utility/date";
import { deleteUserAccessKeys, editMemberInfo } from "@/api/auth";
import { MicrosoftSubscriptions } from "@/components/settings/microsoft-subscriptions";
import { DefaultModelsCard } from "@/features/default-models/default-models-card";
import { MyModelUsageCard } from "@/features/my-model-usage/my-model-usage-card";
import { ProfileAccessKeyDialog } from "@/features/profile/profile-access-key-dialog";
import { useAPI } from "@/hooks/use-api";
import { getSDKSnippet } from "@/utility/general";
import { ChangePasswordModal } from "./change-password-modal";

interface EditUserInfoForm {
	NAME: string;
	USERNAME: string;
	EMAIL: string;
	USERID?: string | undefined;
}

/**
 * The signed in user's profile: account details and groups, editing a native
 * login's name and email, the password, access keys, default models, model
 * usage and Microsoft subscriptions.
 */
export const MyProfilePage = () => {
	const nativeRegistration = useConfig(
		(state) => state.config?.nativeRegistration ?? false,
	);
	const logins = useConfig((state) => state.config?.logins ?? {});
	const loginDetails = useConfig((state) => state.config?.loginDetails ?? {});
	const { email, id, name, isAdmin, isNative, lastLogin, groupInfo } =
		useSession((state) => ({
			email: state.user?.email ?? "",
			id: state.user?.id ?? "",
			name: state.user?.name ?? "",
			isAdmin: state.user?.isAdmin === true,
			isNative: state.user?.isNative === true,
			lastLogin: state.user?.lastLogin,
			groupInfo: state.user?.groupInfo,
		}));
	const groups = groupInfo?.groups ?? [];

	const [addModal, setAddModal] = useState(false);
	const [passwordModal, setPasswordModal] = useState(false);
	const [editName, setEditName] = useState(name);
	const [editEmail, setEditEmail] = useState(email);

	const getUserAccessKeys = useAPI(["getUserAccessKeys"]);

	const nativeLogin = (logins as unknown as { NATIVE: string })?.NATIVE;
	// the config keys logins by auth provider, so a Microsoft entry is the only
	// sign that somebody has a Microsoft login to subscribe with
	const microsoftLogin = (logins as unknown as { MICROSOFT?: string })
		?.MICROSOFT;

	const {
		control: userInfoControl,
		reset: userInfoReset,
		handleSubmit: userInfoHandleSubmit,
		watch: userInfoWatch,
	} = useForm<EditUserInfoForm>({
		defaultValues: {
			NAME: name,
			USERNAME: id,
			USERID: id,
			EMAIL: email,
		},
	});

	const profileEditSubmit = async (data: EditUserInfoForm) => {
		try {
			console.log(data);
			const userObj: Record<string, unknown> = {
				password: "",
				id: nativeLogin,
				email: email,
				username: id,
				name: data.NAME,
				type: nativeRegistration ? "NATIVE" : "CUSTOM",
				admin: isAdmin,
			};
			userObj.id =
				data.USERID !== nativeLogin ? data.USERID : nativeLogin;
			userObj.newUsername = data.USERNAME !== id ? data.USERNAME : null;
			userObj.newEmail = data.EMAIL;

			const response = await editMemberInfo(false, userObj);
			setEditName(data.NAME);
			setEditEmail(data.EMAIL);

			if (response.data) {
				toast.add({
					title: "Successfully edited profile information",
					type: "success",
				});
			} else {
				toast.add({
					title: "Error editing profile information",
					type: "error",
				});
			}
		} catch (_e) {
			toast.add({
				title: "Error editing profile information",
				type: "error",
			});
		}
	};

	const [accessKeyToDelete, setAccessKeyToDelete] = useState<{
		ACCESSKEY: string;
		TOKENNAME?: string;
	} | null>(null);
	const [isDeletingAccessKey, setIsDeletingAccessKey] = useState(false);

	const confirmDeleteAccessKey = async () => {
		if (!accessKeyToDelete) return;
		setIsDeletingAccessKey(true);
		try {
			const response = await deleteUserAccessKeys(
				accessKeyToDelete.ACCESSKEY,
			);
			if (!response) throw new Error("Error deleting key");
			getUserAccessKeys.refresh();
			toast.add({ title: "Successfully deleted key", type: "success" });
			setAccessKeyToDelete(null);
		} catch (e) {
			if (e instanceof Error) {
				toast.add({ title: e.message, type: "error" });
			}
		} finally {
			setIsDeletingAccessKey(false);
		}
	};

	const copy = async (text: string) => {
		try {
			await navigator.clipboard.writeText(text);
			toast.add({ title: "Successfully copied code", type: "success" });
		} catch (_e) {
			toast.add({ title: "Unable to copy code", type: "error" });
		}
	};

	// empty keys draw the placeholders the examples show before a key exists
	const pySnippet = getSDKSnippet("py", "", "");
	const jsSnippet = getSDKSnippet("js", "", "");

	const watchedName = userInfoWatch("NAME");
	const watchedEmail = userInfoWatch("EMAIL");
	const isChanged = watchedName !== editName || watchedEmail !== editEmail;

	return (
		<div className="my-profile-page flex flex-col gap-4">
			{/* Profile Info */}
			<Card>
				<CardContent className="grid gap-6 md:grid-cols-3">
					{/* Left: account details */}
					<div className="flex flex-col gap-3">
						<CardTitle>Account Details</CardTitle>
						<div className="flex flex-col gap-4">
							<div className="flex flex-col gap-1">
								<Label className="text-muted-foreground text-xs">
									User Id
								</Label>
								<span className="text-sm">{id}</span>
							</div>
							{isNative && (
								<div className="flex flex-col gap-1">
									<Label className="text-muted-foreground text-xs">
										Username
									</Label>
									<span className="text-sm">{id}</span>
								</div>
							)}
							<div className="flex flex-col gap-1">
								<Label className="text-muted-foreground text-xs">
									Last Login
								</Label>
								<span className="text-sm">
									{lastLogin
										? formatDateTimeWithRelativeDay(
												lastLogin,
											) || lastLogin
										: "—"}
								</span>
							</div>
							<div className="flex flex-col gap-1">
								<Label className="text-muted-foreground text-xs">
									Groups
								</Label>
								{groups.length > 0 ? (
									<div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pt-0.5">
										{groups.map((g) => (
											<Badge key={g} variant="tag">
												{g}
											</Badge>
										))}
									</div>
								) : (
									<span className="text-muted-foreground text-sm">
										No groups
									</span>
								)}
							</div>
						</div>
					</div>
					{/* Right: edit form */}
					<div className="flex flex-col gap-3 md:col-span-2">
						<CardTitle>
							{isNative
								? "Edit profile information"
								: "Profile Info"}
						</CardTitle>
						{isNative ? (
							<form
								onSubmit={userInfoHandleSubmit(
									profileEditSubmit,
								)}
							>
								<div className="flex flex-col gap-3">
									<div className="grid grid-cols-2 gap-3">
										<Controller
											name="NAME"
											control={userInfoControl}
											rules={{ required: true }}
											render={({ field }) => (
												<div className="flex flex-col gap-1">
													<Label className="text-xs">
														Name
													</Label>
													<Input
														value={
															field.value ?? ""
														}
														onChange={
															field.onChange
														}
														maxLength={255}
													/>
												</div>
											)}
										/>
										<Controller
											name="EMAIL"
											control={userInfoControl}
											render={({ field }) => (
												<div className="flex flex-col gap-1">
													<Label className="text-xs">
														Email
													</Label>
													<Input
														value={
															field.value ?? ""
														}
														onChange={
															field.onChange
														}
														maxLength={500}
													/>
												</div>
											)}
										/>
									</div>
									<div>
										<Button
											type="button"
											variant="link"
											onClick={() =>
												setPasswordModal(true)
											}
										>
											Change Password
										</Button>
									</div>
									<div className="flex gap-2">
										<Button
											type="submit"
											disabled={
												!isChanged ||
												!(
													(watchedName ?? "")
														.toString()
														.trim().length > 0 &&
													(watchedEmail ?? "")
														.toString()
														.trim().length > 0
												)
											}
											data-testid="myProfilePage-save-btn"
										>
											Save
										</Button>
										<Button
											type="button"
											variant="ghost"
											onClick={() => userInfoReset()}
											disabled={!isChanged}
											data-testid="myProfilePage-reset-btn"
										>
											Reset
										</Button>
									</div>
								</div>
							</form>
						) : (
							<div className="flex flex-col gap-2">
								<div className="flex flex-col gap-1">
									<Label className="text-xs">
										Login Type
									</Label>
									<Input
										value={
											Object.keys(
												loginDetails as object,
											)[0]
										}
										maxLength={500}
										disabled
									/>
								</div>
								{name && (
									<div className="flex flex-col gap-1">
										<Label className="text-xs">Name</Label>
										<Input
											value={name}
											maxLength={500}
											disabled
										/>
									</div>
								)}
								{email && (
									<div className="flex flex-col gap-1">
										<Label className="text-xs">Email</Label>
										<Input
											value={email}
											maxLength={500}
											disabled
										/>
									</div>
								)}
							</div>
						)}
					</div>
				</CardContent>
			</Card>

			<DefaultModelsCard />

			<MyModelUsageCard />

			<MicrosoftSubscriptions
				signedIntoMicrosoft={microsoftLogin !== undefined}
			/>

			{/* JS SDK */}
			<Card>
				<CardHeader>
					<CardTitle>Javascript SDK</CardTitle>
				</CardHeader>
				<CardContent>
					<CodeBlock>
						<CodeBlockHeader>
							<CodeBlockTitle>javascript</CodeBlockTitle>
							<CodeBlockActions>
								<CodeBlockCopyButton
									value={jsSnippet}
									data-testid="myProfilePage-js-copy-btn"
								/>
							</CodeBlockActions>
						</CodeBlockHeader>
						<CodeBlockContent>{jsSnippet}</CodeBlockContent>
					</CodeBlock>
				</CardContent>
			</Card>

			{/* Python SDK */}
			<Card>
				<CardHeader>
					<CardTitle>Python SDK</CardTitle>
				</CardHeader>
				<CardContent>
					<CodeBlock>
						<CodeBlockHeader>
							<CodeBlockTitle>python</CodeBlockTitle>
							<CodeBlockActions>
								<CodeBlockCopyButton
									value={pySnippet}
									data-testid="myProfilePage-py-copy-btn"
								/>
							</CodeBlockActions>
						</CodeBlockHeader>
						<CodeBlockContent>{pySnippet}</CodeBlockContent>
					</CodeBlock>
				</CardContent>
			</Card>

			{/* Personal Access Tokens */}
			<Card>
				<CardHeader>
					<CardTitle>Personal Access Tokens</CardTitle>
					<CardAction>
						<Tooltip>
							<TooltipTrigger
								render={
									<Button
										aria-label="New Key"
										size="icon"
										onClick={() => setAddModal(true)}
										data-testid="myProfilePage-new-key-btn"
									/>
								}
							>
								<Plus className="size-4" />
							</TooltipTrigger>
							<TooltipContent sideOffset={4}>
								New Key
							</TooltipContent>
						</Tooltip>
					</CardAction>
				</CardHeader>
				<CardContent>
					<Table className="min-w-240 table-fixed">
						<TableHeader>
							<TableRow>
								<TableHead className="w-1/6">Name</TableHead>
								<TableHead className="w-1/5">
									Description
								</TableHead>
								<TableHead className="w-1/6">
									Date Created
								</TableHead>
								<TableHead className="w-1/6">
									Last Used
								</TableHead>
								<TableHead>Access Key</TableHead>
								<TableHead className="w-16">
									<span className="sr-only">Actions</span>
								</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{(getUserAccessKeys.status === "INITIAL" ||
								getUserAccessKeys.status === "LOADING") && (
								<TableEmpty colSpan={6}>
									<Spinner className="size-4" />
									Loading keys...
								</TableEmpty>
							)}
							{getUserAccessKeys.status === "SUCCESS"
								? getUserAccessKeys.data?.map((k) => (
										<TableRow key={k.TOKENNAME}>
											<TableCell className="truncate">
												{k.TOKENNAME}
											</TableCell>
											<TableCell className="truncate">
												{k.TOKENDESCRIPTION || ""}
											</TableCell>
											<TableCell className="truncate">
												{k.DATECREATED}
											</TableCell>
											<TableCell className="truncate">
												{k.LASTUSED}
											</TableCell>
											<TableCell>
												<div className="flex items-center gap-1">
													<Tooltip>
														<TooltipTrigger
															render={
																<Button
																	aria-label="Copy"
																	variant="ghost"
																	size="icon"
																	className="size-6 shrink-0"
																	onClick={() =>
																		copy(
																			k.ACCESSKEY,
																		)
																	}
																	data-testid="myProfilePage-access-key-copy-btn"
																/>
															}
														>
															<Copy className="size-3.5" />
														</TooltipTrigger>
														<TooltipContent
															sideOffset={4}
															className="max-w-xs break-words"
														>
															Copy
														</TooltipContent>
													</Tooltip>
													<span className="truncate font-mono text-xs">
														{k.ACCESSKEY}
													</span>
												</div>
											</TableCell>
											<TableCell className="text-end">
												<Tooltip>
													<TooltipTrigger
														render={
															<Button
																aria-label="Delete"
																variant="ghost"
																size="icon"
																onClick={() =>
																	setAccessKeyToDelete(
																		{
																			ACCESSKEY:
																				k.ACCESSKEY,
																			TOKENNAME:
																				k.TOKENNAME,
																		},
																	)
																}
																data-testid="myProfilePage-access-key-delete-btn"
															/>
														}
													>
														<Trash2 className="size-4" />
													</TooltipTrigger>
													<TooltipContent
														sideOffset={4}
														className="max-w-xs break-words"
													>
														Delete
													</TooltipContent>
												</Tooltip>
											</TableCell>
										</TableRow>
									))
								: null}
							{getUserAccessKeys.status === "SUCCESS" &&
								getUserAccessKeys.data?.length === 0 && (
									<TableEmpty colSpan={6}>
										No personal access tokens yet. Select
										New Key to create one.
									</TableEmpty>
								)}
						</TableBody>
					</Table>
				</CardContent>
			</Card>

			<ProfileAccessKeyDialog
				open={addModal}
				onClose={(created) => {
					setAddModal(false);
					if (created) {
						getUserAccessKeys.refresh();
					}
				}}
			/>

			<ChangePasswordModal
				open={passwordModal}
				onClose={() => setPasswordModal(false)}
			/>

			<Dialog
				open={Boolean(accessKeyToDelete)}
				onOpenChange={(open) => {
					if (!open) setAccessKeyToDelete(null);
				}}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle className="text-base leading-6 font-medium">
							Delete personal access token
						</DialogTitle>
						<DialogDescription>
							{accessKeyToDelete?.TOKENNAME ? (
								<>
									Are you sure you want to delete{" "}
									<span className="text-foreground font-medium">
										{accessKeyToDelete.TOKENNAME}
									</span>
									? Any clients using this token will lose
									access. This action cannot be undone.
								</>
							) : (
								"Are you sure you want to delete this token? Any clients using it will lose access. This action cannot be undone."
							)}
						</DialogDescription>
					</DialogHeader>
					<DialogFooter>
						<Button
							variant="ghost"
							onClick={() => setAccessKeyToDelete(null)}
							disabled={isDeletingAccessKey}
							data-testid="myProfilePage-delete-key-cancel-btn"
						>
							Cancel
						</Button>
						<Button
							variant="destructive"
							onClick={confirmDeleteAccessKey}
							disabled={isDeletingAccessKey}
							data-testid="myProfilePage-delete-key-confirm-btn"
						>
							{isDeletingAccessKey ? "Deleting..." : "Delete"}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
};
