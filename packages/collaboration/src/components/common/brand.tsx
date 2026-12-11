import { getPlatformThemeLogo, usePlatformTheme } from "@semoss/shared";
import { useTheme } from "@semoss/ui/theme-provider";
import { cn } from "@semoss/ui/utils";

/** The SEMOSS mark, the app's bundled mark, in the `primary` colour unless the class says otherwise. */
function SemossMark({ className }: { className?: string }) {
	return (
		<svg
			viewBox="0 0 24 28"
			fill="currentColor"
			aria-hidden="true"
			className={cn("text-primary h-6 w-auto shrink-0", className)}
		>
			<path d="M3.97336 10.9854V15.5672H6.53422V10.9854C8.81394 10.4185 10.5076 8.37632 10.5076 5.94985C10.5076 3.08761 8.15077 0.758606 5.25322 0.758606C2.35568 0.758606 0 3.08761 0 5.94985C0 8.37632 1.69364 10.4185 3.97336 10.9854Z" />
			<path d="M12.4517 16.3816L9.15403 18.5739C8.19158 17.5209 6.80062 16.8577 5.25436 16.8577C2.35681 16.8577 0 19.1867 0 22.0501C0 24.9123 2.35681 27.2413 5.25322 27.2413C8.14964 27.2413 10.5064 24.9123 10.5064 22.0501C10.5064 21.6277 10.4543 21.2177 10.3568 20.8234L13.8892 18.4753L12.4517 16.3816Z" />
			<path d="M18.7469 8.72565C17.3401 8.72565 16.0614 9.27681 15.1171 10.1697L11.4917 8.01093L10.1699 10.1786L13.7522 12.3116C13.5855 12.8179 13.4937 13.3568 13.4937 13.9169C13.4937 16.7791 15.8505 19.1081 18.7469 19.1081C21.6434 19.1081 24.0002 16.7791 24.0002 13.9169C24.0002 11.0546 21.6434 8.72565 18.7469 8.72565Z" />
		</svg>
	);
}

interface BrandNameProps {
	className?: string;
	/** Styles the accent character, which takes the `primary` colour by default. */
	accentClassName?: string;
}

/** The app's name from the platform theme as plain text, for a sentence. */
export function AppName() {
	return <>{usePlatformTheme("collaboration").brand.name}</>;
}

/** The app's name, with the theme's accent character (`brand.nameAccent`) in the `primary` colour. */
export function BrandName({
	className,
	accentClassName = "text-primary",
}: BrandNameProps) {
	const { brand } = usePlatformTheme("collaboration");
	const { name, nameAccent } = brand;
	const at = nameAccent ? name.indexOf(nameAccent) : -1;
	if (at < 0) return <span className={className}>{name}</span>;
	return (
		<span className={className}>
			{name.slice(0, at)}
			<span className={accentClassName}>{nameAccent}</span>
			{name.slice(at + nameAccent.length)}
		</span>
	);
}

/**
 * The sign-in page's logo: the theme's logo for the colour mode, or, since the app bundles no
 * wordmark, the SEMOSS mark beside the name.
 */
export function BrandLogo({ className }: { className?: string }) {
	const { brand } = usePlatformTheme("collaboration");
	const { resolvedTheme } = useTheme();
	const src = getPlatformThemeLogo(
		brand,
		resolvedTheme === "dark" ? "dark" : "light",
	);
	if (src) {
		return (
			<img
				src={src}
				alt=""
				aria-hidden="true"
				className={cn("h-5 w-auto shrink-0", className)}
			/>
		);
	}
	return (
		<span
			aria-hidden="true"
			className={cn("flex items-center gap-2", className)}
		>
			<SemossMark className="h-full" />
			<span className="text-2xl font-bold tracking-tight">
				{brand.name}
			</span>
		</span>
	);
}
