/**
 * A payload the agent can repair. Its message is sent back to the agent verbatim, so it
 * names the offending component and says what to change; anything else that throws is a
 * bug in this package and is reported to the user instead.
 */
export class A2uiPayloadError extends Error {
	constructor(message: string) {
		super(message);
		this.name = "A2uiPayloadError";
	}
}
