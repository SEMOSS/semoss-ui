import { Avatar, AvatarFallback, AvatarImage } from "@semoss/ui/avatar";

/** Props for {@link ThemeEditorMockBrand}. */
export interface ThemeEditorMockBrandProps {
	name: string;
	/** The logo for the preview's mode; empty shows the name's initial. */
	logo: string;
	/** Whether the name shows beside the logo. */
	showName: boolean;
	/** One character of the name drawn in the primary colour. */
	accent?: string;
}

/** A mock app's brand: the theme's logo (or the name's initial) and, when asked, its name. */
export const ThemeEditorMockBrand = ({
	name,
	logo,
	showName,
	accent,
}: ThemeEditorMockBrandProps) => {
	const index = accent ? name.indexOf(accent) : -1;
	return (
		<div className="flex items-center gap-3">
			<Avatar size="lg" className="rounded-lg">
				{logo ? <AvatarImage src={logo} alt="" /> : null}
				<AvatarFallback className="rounded-lg">
					{name.slice(0, 1)}
				</AvatarFallback>
			</Avatar>
			{showName || !logo ? (
				<span className="text-lg font-semibold">
					{index < 0 ? (
						name
					) : (
						<>
							{name.slice(0, index)}
							<span className="text-primary">{accent}</span>
							{name.slice(index + 1)}
						</>
					)}
				</span>
			) : null}
		</div>
	);
};
