/** How an external agent is signed in to. */
export type ExternalAgentAuthType = "none" | "bearer" | "api_key";

/** An external agent's connection as its form holds it. */
export interface ExternalAgentConnection {
	/** The agent's address, or its agent card's. */
	address: string;
	/** How it is signed in to. */
	authType: ExternalAgentAuthType;
	/** The header an API key goes in. */
	authHeader: string;
	/** The token or key. Empty keeps the saved one. */
	authToken: string;
}

/** What an external agent says about itself in its card. */
export interface ExternalAgentCard {
	/** The agent's name. */
	name: string;
	/** What it does. */
	description?: string;
	/** The agent's version. */
	version?: string;
	/** Who runs it. */
	provider?: string;
	/** The names of what it can do. */
	skills?: string[];
}

/** An external agent's saved connection. The token is never sent back. */
export interface SavedExternalAgent {
	/** The agent's id. */
	workspace_id: string;
	/** Its address. */
	address: string;
	/** How it is signed in to. */
	auth_type: ExternalAgentAuthType;
	/** The header an API key goes in. */
	auth_header?: string;
	/** A mask when a token is saved. */
	auth_token?: string;
}

/** The connection a new external agent starts from. */
export const EMPTY_EXTERNAL_AGENT_CONNECTION: ExternalAgentConnection = {
	address: "",
	authType: "none",
	authHeader: "X-API-Key",
	authToken: "",
};

/** The connection as pixel arguments. */
const connectionArguments = (connection: ExternalAgentConnection): string => {
	const { address, authType, authHeader, authToken } = connection;
	return `address=${JSON.stringify([address.trim()])}, authType=${JSON.stringify([authType])}, authHeader=${JSON.stringify([authType === "api_key" ? authHeader.trim() : ""])}, authToken=${JSON.stringify([authType === "none" ? "" : authToken.trim()])}`;
};

/**
 * The pixel that reads an external agent's card.
 *
 * @param connection - The connection to try.
 * @param workspaceId - A saved agent, whose token is used when none is given.
 * @returns The pixel.
 */
export const buildTestExternalAgentPixel = (
	connection: ExternalAgentConnection,
	workspaceId?: string,
): string =>
	`TestExternalAgent(${connectionArguments(connection)}${workspaceId ? `, workspaceId=${JSON.stringify([workspaceId])}` : ""});`;

/**
 * The pixel that adds an external agent.
 *
 * @param name - Its name.
 * @param description - Its description.
 * @param connection - Its connection.
 * @returns The pixel.
 */
export const buildAddExternalAgentPixel = (
	name: string,
	description: string,
	connection: ExternalAgentConnection,
): string =>
	`AddExternalAgent(name=${JSON.stringify([name.trim()])}, description=${JSON.stringify([description.trim()])}, ${connectionArguments(connection)});`;

/**
 * The pixel that changes an external agent's connection.
 *
 * @param workspaceId - The agent.
 * @param connection - Its new connection.
 * @returns The pixel.
 */
export const buildSetExternalAgentPixel = (
	workspaceId: string,
	connection: ExternalAgentConnection,
): string =>
	`SetExternalAgent(workspaceId=${JSON.stringify([workspaceId])}, ${connectionArguments(connection)});`;

/**
 * Whether a connection has what it needs to be tried.
 *
 * @param connection - The connection.
 * @param hasSavedToken - Whether a token is saved, so none needs entering.
 * @returns True when nothing is missing.
 */
export const isConnectionComplete = (
	connection: ExternalAgentConnection,
	hasSavedToken = false,
): boolean =>
	Boolean(
		connection.address.trim() &&
			(connection.authType === "none" ||
				connection.authToken.trim() ||
				hasSavedToken) &&
			(connection.authType !== "api_key" || connection.authHeader.trim()),
	);
