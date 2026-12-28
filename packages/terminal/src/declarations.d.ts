declare module "*.png" {
	const src: string;
	// biome-ignore lint/style/noDefaultExport: an asset module's only export is its default
	export default src;
}

declare module "*.svg" {
	const src: string;
	// biome-ignore lint/style/noDefaultExport: an asset module's only export is its default
	export default src;
}
