import { Env, post } from "@semoss/sdk/react";

/** The username / password logins whose password the backend can reset. */
export type ResetPasswordLoginType = "native" | "ldap" | "linotp";

/**
 * Ask the server to email a password reset link for one of the username / password logins. The
 * server builds the link itself and answers the same whether or not an account has the email, so
 * the message it sends is what the user should read. User-facing fallbacks are left to the caller,
 * which translates them.
 *
 * @param email - The account's email.
 * @param type - The login whose password to reset.
 * @returns The server's message for the user, or an empty string when it sent none.
 * @throws When the server refuses the request, with its message, or an empty message when it
 * gave no reason.
 */
export const requestPasswordReset = async (
	email: string,
	type: ResetPasswordLoginType,
): Promise<string> => {
	const response = await post<{ success: boolean; message?: string }>(
		`${Env.MODULE}/api/auth/user/setupResetPassword`,
		{ email: email, type: type.toUpperCase() },
	).catch((error) => {
		const data = error?.response?.data;
		throw Error(
			data?.errorMessage ||
				data?.ERROR_MESSAGE ||
				data?.message ||
				error?.message ||
				"",
		);
	});

	if (!response) {
		throw Error("");
	}

	return response.data?.message || "";
};
