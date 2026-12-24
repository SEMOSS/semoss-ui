/**
 * The mode for a File
 */
export type FileMode =
	| {
			type: "APP";
			app: string;
			/** A branch other than the default one; it has its own files. */
			branch?: string;
	  }
	| {
			type: "ENGINE";
			engine: string;
	  }
	| {
			type: "STORAGE";
			storage: string;
	  }
	| {
			type: "INSIGHT";
			insightId?: string;
	  }
	| {
			// User-home-scoped asset tree. Reactors mirror the INSIGHT family
			// but against the current user's space (BrowseUserAssets,
			// GetUserAssets, SaveUserAssets, DownloadUserAsset,
			// DeleteUserAssets, RenameUserAsset, CopyUserAsset,
			// SearchUserAssets). Surfaced by `@semoss/terminal`'s ScopePicker
			// and the client's Settings > My Files page.
			type: "USER";
	  };

/**
 * Name an app's files the way the backend addresses them.
 *
 * @param app - The app's project id.
 * @param branch - A branch other than the default one.
 * @return The project id, or `<projectId>::<branch>`.
 */
export const getAppSpace = (app: string, branch?: string): string =>
	branch ? `${app}::${branch}` : app;

/**
 * A single item
 */
export type FileItem = {
	/**
	 * Name of the file
	 */
	name: string;

	/**
	 * Path of the file
	 */
	path: string;

	/**
	 * Track if it is a directory
	 */
	type?: "directory";

	/**
	 * Last modified date
	 */
	lastModified?: string;

	/**
	 * What a custom adapter knows about the item beyond its path, such as a
	 * drive item's ids, for the host's row actions to read back.
	 */
	data?: unknown;
};
