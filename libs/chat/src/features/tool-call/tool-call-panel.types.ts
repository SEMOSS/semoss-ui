/** Which tool a panel is showing. `toolId` is what dedupes it. */
export interface RoomToolParams {
	/** The tool call's id. */
	toolId: string;
	/** The app that runs the call; empty for a server tool. */
	app: string;
	/** The id of the message that made the call. */
	message: string;
	/** Show the call's details (its info, inputs and output) in place of its view. */
	showsDetails?: boolean;
}
