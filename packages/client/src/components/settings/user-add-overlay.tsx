import { Download, Shield, Upload } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import type { ModelUsageLimit, UserSearchResult } from "@semoss/sdk";
import { useConfig } from "@semoss/sdk/react";
import {
	findModelUsageLimitProblem,
	ModelUsageLimitEditor,
	type ModelUsageLimitEditorHandle,
	PersonIdentity,
	toExplicitUsageLimit,
	UsageLimitGuideButton,
} from "@semoss/shared";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Input } from "@semoss/ui/input";
import { Item, ItemActions, ItemContent } from "@semoss/ui/item";
import { Label } from "@semoss/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { Switch } from "@semoss/ui/switch";
import { toast } from "@semoss/ui/toast";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { createUser, editMemberInfo } from "@/api/auth";
import {
	DirectoryPersonSearch,
	getPersonLabel,
} from "@/features/directory-person-search/directory-person-search";
import { useSettings } from "@/hooks/useSettings";
import type { ApiResponse } from "@/types/types";

interface User {
	id: string;
	type: string;
	name?: string;
	admin?: boolean;
	publisher?: boolean;
	exporter?: boolean;
	email?: string;
	phone?: string;
	phoneextension?: string;
	username?: string;
	/** The person's default for all models, or null for no limit defined */
	model_usage_limit?: ModelUsageLimit | null;
}

interface EditUserForm {
	id: string;
	newId: string;
	username: string;
	newUsername: string;
	name: string;
	password: string;
	email: string;
	newEmail: string;
	phone: string;
	phoneextension: string;
	countrycode: string;
	admin: boolean;
	exporter: boolean;
	publisher: boolean;
	type: string;
}

const passwordValidate = (password: string) => {
	if (!password) {
		return true;
	}
	if (!password.match(/[a-z]/g)) {
		return false;
	}

	if (!password.match(/[A-Z]/g)) {
		return false;
	}

	if (!password.match(/[0-9]/g)) {
		return false;
	}

	if (!password.match(/[!@#$%^&*]/g)) {
		return false;
	}

	return true;
};

const numberValidate = (number: string) => {
	if (!number) {
		return false;
	}

	const formatOne = /^\(\d{3}\) \d{3}-\d{4}$/;
	const formatTwo = /^\d{3}-\d{3}-\d{4}$/;
	const formatThree = /^\d{10}$/;

	return (
		formatOne.test(number) ||
		formatTwo.test(number) ||
		formatThree.test(number)
	);
};

const emailValidate = (email: string) => {
	if (!email) {
		return true;
	}

	const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
	return emailRegex.test(email);
};

/** How a new member's details are entered */
type EntryMode = "directory" | "manual";

/** Narrows a toggle value to an entry mode */
const isEntryMode = (value: string): value is EntryMode =>
	value === "directory" || value === "manual";

/** Values the form starts from for a new member */
const NEW_USER_VALUES: Partial<EditUserForm> = {};

/** Lets a toggle label wrap instead of overflowing a narrow dialog */
const ENTRY_MODE_ITEM_CLASS = "h-auto min-h-9 flex-1 whitespace-normal py-1.5";

interface UserAddOverlayProps {
	/**
	 * Track if the model is open or close
	 */
	open: boolean;

	/**
	 * User that is being edited
	 */
	user: User | null;

	/**
	 * Called on close
	 *
	 * @returns - method that is called onClose
	 */
	onClose: (success: boolean) => void;
}

/**
 * Adds a member, or edits one, in a dialog: their sign in and contact details,
 * their User's Total Model Limit and their platform permissions. A new member
 * can be found in the organization's directory when it is available.
 */
export const UserAddOverlay = (props: UserAddOverlayProps) => {
	const { open = false, user = null, onClose = () => null } = props;

	const availableProviders = useConfig(
		(state) => state.config?.availableProviders ?? [],
	);
	const { adminMode } = useSettings();

	const isNewUser = user === null;
	const isDirectoryAvailable = useConfig(
		(state) => state.config?.msGraphLookup === true,
	);
	const [entryMode, setEntryMode] = useState<EntryMode>("directory");
	const [selectedPerson, setSelectedPerson] =
		useState<UserSearchResult | null>(null);
	const entryModeLabelId = useId();
	const entryModeHintId = useId();
	// a new member can be found in the organization's directory instead of typed in
	const canFindInDirectory = isNewUser && isDirectoryAvailable;
	const isFindingInDirectory =
		canFindInDirectory && entryMode === "directory";
	// the default for all models, kept beside the form; a new key starts its editor again
	const [usageLimit, setUsageLimit] = useState<ModelUsageLimit | null>(
		user?.model_usage_limit ?? null,
	);
	const [limitKey, setLimitKey] = useState(0);
	const limitProblem = findModelUsageLimitProblem(usageLimit, {
		source: "ALL_MODELS",
		isCostAvailable: true,
	});
	// the limit's problems show from the first save they stop
	const [shouldShowLimitProblems, setShouldShowLimitProblems] =
		useState(false);
	const limitEditorRef = useRef<ModelUsageLimitEditorHandle>(null);

	const {
		control,
		reset,
		handleSubmit,
		watch,
		formState: { errors, isSubmitting },
	} = useForm<EditUserForm>({
		defaultValues: {
			id: user?.id,
			username: user?.username,
			name: user?.name,
			email: user?.email,
			phone: user?.phone,
			phoneextension: user?.phoneextension,
			admin: user?.admin,
			exporter: user?.exporter,
			publisher: user?.exporter,
			type: user?.type,
		},
	});

	useEffect(() => {
		// reset on open or close
		reset({ ...(user || {}) });
		setUsageLimit(user?.model_usage_limit ?? null);
		setLimitKey((key) => key + 1);
		setShouldShowLimitProblems(false);
	}, [user, reset]);

	const type = watch("type", "");
	const email = watch("email");
	const userId = watch("id", "");
	const userName = watch("name", "");
	const isSaveDisabled =
		!userId?.trim() ||
		!userName?.trim() ||
		(isFindingInDirectory && !selectedPerson) ||
		isSubmitting;

	/**
	 * Closes the overlay, clearing the directory choice and, for a new member,
	 * the entered values
	 */
	const handleClose = (success: boolean) => {
		setEntryMode("directory");
		setSelectedPerson(null);
		setShouldShowLimitProblems(false);
		if (isNewUser) {
			reset(NEW_USER_VALUES);
			setUsageLimit(null);
			setLimitKey((key) => key + 1);
		}
		onClose(success);
	};

	/** Fills the form from the person picked in the directory */
	const handleSelectPerson = (person: UserSearchResult) => {
		setSelectedPerson(person);
		reset({
			...NEW_USER_VALUES,
			type: person.type ?? "MICROSOFT",
			id: person.id,
			name: person.name ?? "",
			email: person.email ?? "",
			username: person.username ?? "",
		});
	};

	/** Starts the directory search over */
	const handleClearPerson = () => {
		setSelectedPerson(null);
		reset(NEW_USER_VALUES);
	};

	const handleEntryModeChange = (values: string[]) => {
		// pressing the active item again sends an empty list
		const value = values[0];
		if (!value || !isEntryMode(value)) {
			return;
		}
		setEntryMode(value);
		// typing details keeps whoever was picked; searching starts over
		if (value === "directory") {
			handleClearPerson();
		}
	};

	/**
	 * Create / edit the user
	 */
	const editUser = handleSubmit(
		async (data: EditUserForm) => {
			// a limit that cannot be saved stops the save and shows why
			if (limitProblem) {
				setShouldShowLimitProblems(true);
				limitEditorRef.current?.focusFirstProblem();
				return;
			}
			if (email !== user?.email) {
				data.newEmail = email;
			}
			let success = false;

			try {
				let response:
					| ApiResponse<boolean>
					| {
							response: Response;
							data: boolean;
					  }
					| null = null;

				if (isNewUser) {
					response = await createUser(adminMode, {
						...data,
						model_usage_limit: usageLimit,
					});
				} else {
					if (
						data.exporter === undefined ||
						data.publisher === undefined
					) {
						if (data.exporter) {
							data.publisher = false;
						} else if (data.publisher) {
							data.exporter = false;
						} else {
							data.publisher = false;
							data.exporter = false;
						}
					}
					response = await editMemberInfo(adminMode, {
						...data,
						exporter: data.exporter,
						publisher: data.publisher,
						// an empty limit says no limit defined, which clears a limit the member has
						model_usage_limit: toExplicitUsageLimit(usageLimit),
					});
				}

				if (!response) {
					return;
				}

				// ignore if there is no response
				if (response.data) {
					toast.add({
						type: "success",
						title: isNewUser
							? "Successfully added user"
							: "Successfully editted user",
					});

					success = true;
				} else {
					toast.add({
						type: "error",
						title: isNewUser
							? "Error adding user"
							: "Error editting user",
					});
				}
			} catch (e) {
				toast.add({ type: "error", title: String(e) });
			} finally {
				// close the overlay
				handleClose(success);
			}
		},
		(e) => {
			console.warn(e);
			// the limit's problems show beside the fields' errors
			if (limitProblem) {
				setShouldShowLimitProblems(true);
			}

			const errorMessages = [];
			for (const error in e) {
				if (
					Object.hasOwn(e[error], "message") &&
					e[error].message !== ""
				) {
					errorMessages.push(`${e[error].message}.`);
				} else if (
					Object.hasOwn(e[error], "type") &&
					e[error].type === "required"
				) {
					errorMessages.push(`${error} is a required field.`);
				}
			}

			toast.add({
				type: "error",
				title: `Form is Invalid. ${errorMessages.join(" ")}`,
			});
		},
	);

	return (
		<Dialog
			open={open}
			onOpenChange={(isOpen) => !isOpen && handleClose(false)}
		>
			<DialogContent
				aria-describedby={undefined}
				className="max-h-[85vh] max-w-3xl overflow-y-auto"
			>
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						{isNewUser ? "Add Member" : "Edit Member"}
					</DialogTitle>
				</DialogHeader>
				<form onSubmit={editUser} className="space-y-6">
					{canFindInDirectory ? (
						<section className="space-y-3">
							<p
								id={entryModeLabelId}
								className="text-sm font-medium"
							>
								How do you want to add this person?
							</p>
							<ToggleGroup
								variant="outline"
								value={[entryMode]}
								onValueChange={handleEntryModeChange}
								aria-labelledby={entryModeLabelId}
								aria-describedby={entryModeHintId}
								className="w-full"
							>
								<ToggleGroupItem
									value="directory"
									className={ENTRY_MODE_ITEM_CLASS}
								>
									Find in Your Organization
								</ToggleGroupItem>
								<ToggleGroupItem
									value="manual"
									className={ENTRY_MODE_ITEM_CLASS}
								>
									Enter Details Myself
								</ToggleGroupItem>
							</ToggleGroup>
							<p
								id={entryModeHintId}
								className="text-muted-foreground text-xs"
							>
								{entryMode === "directory"
									? "Search by name and their details are filled in for you. They sign in with their Microsoft account."
									: "Type in the person's sign in details yourself."}
							</p>
						</section>
					) : null}

					{isFindingInDirectory ? (
						<section className="space-y-3">
							<p className="text-sm font-medium">Person</p>
							{selectedPerson ? (
								<Item variant="outline" size="sm">
									<ItemContent className="min-w-0">
										<PersonIdentity
											name={getPersonLabel(
												selectedPerson,
											)}
											type={selectedPerson.type ?? ""}
											id={selectedPerson.id}
											email={selectedPerson.email}
										/>
									</ItemContent>
									<ItemActions>
										<Button
											type="button"
											variant="ghost"
											size="sm"
											onClick={handleClearPerson}
										>
											Choose Someone Else
										</Button>
									</ItemActions>
								</Item>
							) : (
								<DirectoryPersonSearch
									onSelect={handleSelectPerson}
								/>
							)}
						</section>
					) : null}

					<section
						className="space-y-3"
						hidden={isFindingInDirectory}
					>
						<p className="text-sm font-medium">Credentials</p>
						<div className="grid gap-4">
							<Controller
								name="type"
								control={control}
								rules={{ required: isNewUser }}
								render={({ field }) => {
									const availableTypeLabels =
										availableProviders.map(
											(option) => option.label,
										);
									const fieldValue = field.value || "";
									const shouldShowCurrentTypeFallback =
										!isNewUser &&
										!!fieldValue &&
										!availableTypeLabels.includes(
											fieldValue,
										);

									return (
										<div className="grid gap-1.5">
											<Label>
												{isNewUser ? "Type *" : "Type"}
											</Label>
											<Select
												items={[
													...availableProviders.map(
														(option) => ({
															value: option.label,
															label: option.label,
														}),
													),
													...(shouldShowCurrentTypeFallback
														? [
																{
																	value: fieldValue,
																	label: fieldValue,
																},
															]
														: []),
												]}
												disabled={!isNewUser}
												value={
													field.value
														? field.value
														: ""
												}
												onValueChange={(value) => {
													field.onChange(value);
												}}
											>
												<SelectTrigger>
													<SelectValue placeholder="Select type" />
												</SelectTrigger>
												<SelectContent>
													{availableProviders.map(
														(option) => {
															return (
																<SelectItem
																	value={
																		option.label
																	}
																	key={`type-${option.label}`}
																>
																	{
																		option.label
																	}
																</SelectItem>
															);
														},
													)}
													{shouldShowCurrentTypeFallback ? (
														<SelectItem
															value={fieldValue}
															key={`type-${fieldValue}-current`}
														>
															{fieldValue}
														</SelectItem>
													) : null}
												</SelectContent>
											</Select>
										</div>
									);
								}}
							/>
							<Controller
								name="id"
								control={control}
								rules={{}}
								render={({ field }) => {
									return (
										<div className="grid gap-1.5">
											<Label>User Id *</Label>
											<Input
												disabled={!isNewUser}
												value={
													field.value
														? field.value
														: ""
												}
												onChange={(e) => {
													field.onChange(
														e.target.value,
													);
												}}
											/>
										</div>
									);
								}}
							/>
							<Controller
								name="username"
								control={control}
								rules={{}}
								render={({ field }) => {
									return (
										<div className="grid gap-1.5">
											<Label>Username</Label>
											<Input
												disabled={
													!!(
														user?.type ===
															"NATIVE" ||
														type === "NATIVE"
													)
												}
												value={
													isNewUser &&
													type === "NATIVE"
														? "This wil match the User Id"
														: field.value
															? field.value
															: ""
												}
												onChange={(e) => {
													field.onChange(
														e.target.value,
													);
												}}
											/>
										</div>
									);
								}}
							/>
						</div>
						{type.toLowerCase() === "native" && (
							<div className="grid gap-2">
								<Controller
									name="password"
									control={control}
									rules={{
										// a new native user signs in with the password the admin sets here
										required: isNewUser,
										minLength: 8,
										validate: (value) =>
											passwordValidate(value),
									}}
									render={({ field }) => {
										return (
											<div className="grid gap-1.5">
												<Label>
													{isNewUser
														? "Password *"
														: "Password"}
												</Label>
												<Input
													type="password"
													value={
														field.value
															? field.value
															: ""
													}
													onChange={(e) => {
														field.onChange(
															e.target.value,
														);
													}}
												/>
											</div>
										);
									}}
								/>

								{errors.password && (
									<p className="text-destructive text-xs">
										Note: Password must have one letter, one
										capital, one number, one special
										character, and be a minimum of 8
										characters.
									</p>
								)}
							</div>
						)}
					</section>

					<section
						className="space-y-3"
						hidden={isFindingInDirectory}
					>
						<p className="text-sm font-medium">Details</p>
						<div className="grid gap-4">
							<Controller
								name="name"
								control={control}
								rules={{
									required: true,
								}}
								render={({ field }) => {
									return (
										<div className="grid gap-1.5">
											<Label>Name *</Label>
											<Input
												value={
													field.value
														? field.value
														: ""
												}
												onChange={(e) =>
													field.onChange(
														e.target.value,
													)
												}
											/>
										</div>
									);
								}}
							/>
							<Controller
								name="email"
								control={control}
								rules={{
									required: false,
									validate: (value) => {
										if (value === "") {
											return true;
										}
										emailValidate(value);
									},
									pattern: {
										value: /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/,
										message:
											"Email does not match a valid format",
									},
								}}
								render={({ field }) => {
									return (
										<div className="grid gap-1.5">
											<Label>Email</Label>
											<Input
												type="email"
												value={
													field.value
														? field.value
														: ""
												}
												onChange={(e) =>
													field.onChange(
														e.target.value,
													)
												}
											/>
										</div>
									);
								}}
							/>
							<div className="flex flex-col gap-3 md:flex-row">
								<Controller
									name="phone"
									control={control}
									rules={{
										validate: (value) => {
											if (value === "") {
												return true;
											}
											numberValidate(value);
										},
										pattern: {
											value: /^\(\d{3}\) \d{3}-\d{4}$|^\d{3}-\d{3}-\d{4}$|^\d{10}$/,
											message:
												"Phone number must be in the format (XXX) XXX-XXXX or XXX-XXX-XXXX",
										},
									}}
									render={({ field }) => {
										return (
											<div className="flex-1 space-y-1.5">
												<Label>Phone Number</Label>
												<Input
													value={
														field.value
															? field.value
															: ""
													}
													onChange={(e) =>
														field.onChange(
															e.target.value,
														)
													}
												/>
												{errors.phone && (
													<p className="text-destructive text-xs">
														Note: Phone number must
														be in the format (XXX)
														XXX-XXXX or XXX-XXX-XXXX
													</p>
												)}
											</div>
										);
									}}
								/>
								<Controller
									name="phoneextension"
									control={control}
									rules={{
										pattern: /^[+0-9]{0,6}$/,
									}}
									render={({ field }) => {
										return (
											<div className="w-full max-w-[180px] space-y-1.5">
												<Label>Extension</Label>
												<Input
													value={
														field.value
															? field.value
															: ""
													}
													onChange={(e) =>
														field.onChange(
															e.target.value,
														)
													}
												/>
											</div>
										);
									}}
								/>
							</div>
						</div>
					</section>

					<section
						className="space-y-3"
						hidden={isFindingInDirectory && !selectedPerson}
					>
						<p className="text-sm font-medium">
							User's Total Model Limit
						</p>
						<p className="text-muted-foreground text-xs">
							This member's limit on any model where nothing more
							specific applies: a Direct Limit, a Team Limit or
							the Public Use Limit. Cost rules do not count models
							without known prices.
						</p>
						<ModelUsageLimitEditor
							key={limitKey}
							ref={limitEditorRef}
							defaultValue={usageLimit}
							onChange={setUsageLimit}
							source="ALL_MODELS"
							label="Usage Limit"
							shouldShowProblems={shouldShowLimitProblems}
							disabled={isSubmitting}
						/>
						<UsageLimitGuideButton viewer={{ isAdminMode: true }} />
					</section>

					<section
						className="space-y-3"
						hidden={isFindingInDirectory && !selectedPerson}
					>
						<p className="text-sm font-medium">Permissions</p>
						<div className="space-y-2">
							<div className="border-border/60 flex items-start justify-between gap-4 rounded-md border p-3">
								<div className="flex items-start gap-3">
									<Shield className="text-muted-foreground mt-0.5 size-4" />
									<div>
										<p className="text-sm font-medium">
											Admin
										</p>
										<p className="text-muted-foreground text-sm">
											Complete access to platform
										</p>
									</div>
								</div>
								<Controller
									name="admin"
									control={control}
									render={({ field }) => {
										return (
											<Switch
												checked={Boolean(field.value)}
												onCheckedChange={(value) =>
													field.onChange(value)
												}
												data-testid={`admin-switch-${field.value}`}
											/>
										);
									}}
								/>
							</div>

							<div className="border-border/60 flex items-start justify-between gap-4 rounded-md border p-3">
								<div className="flex items-start gap-3">
									<Upload className="text-muted-foreground mt-0.5 size-4" />
									<div>
										<p className="text-sm font-medium">
											Publisher
										</p>
										<p className="text-muted-foreground text-sm">
											Able to upload data to platform
										</p>
									</div>
								</div>
								<Controller
									name="publisher"
									control={control}
									render={({ field }) => {
										return (
											<Switch
												checked={Boolean(field.value)}
												onCheckedChange={(value) =>
													field.onChange(value)
												}
												data-testid={`publisher-switch-${field.value}`}
											/>
										);
									}}
								/>
							</div>

							<div className="border-border/60 flex items-start justify-between gap-4 rounded-md border p-3">
								<div className="flex items-start gap-3">
									<Download className="text-muted-foreground mt-0.5 size-4" />
									<div>
										<p className="text-sm font-medium">
											Exporter
										</p>
										<p className="text-muted-foreground text-sm">
											Able to export data from platform
										</p>
									</div>
								</div>
								<Controller
									name="exporter"
									control={control}
									render={({ field }) => {
										return (
											<Switch
												checked={Boolean(field.value)}
												onCheckedChange={(value) =>
													field.onChange(value)
												}
												data-testid={`exporter-switch-${field.value}`}
											/>
										);
									}}
								/>
							</div>
						</div>
					</section>

					<DialogFooter>
						<Button
							variant="outline"
							type="button"
							onClick={() => handleClose(false)}
						>
							Cancel
						</Button>
						<Button type="submit" disabled={isSaveDisabled}>
							Save
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
};
