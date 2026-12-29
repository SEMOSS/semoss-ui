/** The key the server's config gives the SAML login. */
export const SAML_LOGIN_PROVIDER = "saml";

/**
 * Whether a login signs in with a button of its own: OAuth in a popup, or SAML
 * by leaving the page. The other logins take a username and password.
 *
 * @param provider - A login from the config's `availableProviders`.
 * @returns True for a login to show as a button.
 */
export const isButtonLoginProvider = (provider: {
	provider: string;
	isOauth: boolean;
}): boolean => provider.isOauth || provider.provider === SAML_LOGIN_PROVIDER;
