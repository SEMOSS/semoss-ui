import { Star } from "lucide-react";
import { Avatar, AvatarFallback } from "@semoss/ui/avatar";
import { cn } from "@semoss/ui/utils";
import { LoginTypeIcon } from "../../features/login/login-type-icon";
import { getLoginTypeName } from "../../features/login/login-type-names.constants";
import { getNameTint } from "../catalog-type-colors";

/** Props for {@link MemberAvatar}. */
export interface MemberAvatarProps {
	/** The name the initial comes from */
	name: string;
	/** The login the person uses, such as NATIVE or MICROSOFT, or empty when unknown */
	type: string;
	/** Whether this is the login the session is signed in with, shown with a star instead of the initial */
	isCurrentLogin?: boolean;
	/** How big it is: 32px, or 24px with `sm` for one line of text, such as a chosen person in a field */
	size?: "default" | "sm";
	/** Classes for the avatar */
	className?: string;
}

/**
 * A person's initial in a circle, or a star for the login the session is
 * signed in with, as the members table shows it, with the logo of the login
 * they use on a small badge at its corner, since two people can share an id on
 * different logins. The login's name is in the title and read out by screen
 * readers; the initial is not, so show the person's name beside it.
 */
export const MemberAvatar = ({
	name,
	type,
	isCurrentLogin = false,
	size = "default",
	className,
}: MemberAvatarProps) => {
	const isSmall = size === "sm";
	const loginName = type ? getLoginTypeName(type) : null;
	const loginLabel = loginName ? `${loginName} login` : null;
	const label =
		isCurrentLogin && loginLabel
			? `You are signed in with this ${loginLabel}`
			: loginLabel;
	return (
		<span
			className="relative inline-flex shrink-0"
			title={label ?? undefined}
		>
			{/* the initial repeats the name shown beside it */}
			<Avatar
				aria-hidden
				className={cn(isSmall ? "h-6 w-6" : "h-8 w-8", className)}
			>
				<AvatarFallback
					className={cn(
						isSmall ? "text-xs" : "text-sm",
						isCurrentLogin
							? "bg-info/10 text-info"
							: getNameTint(name),
					)}
				>
					{isCurrentLogin ? (
						<Star
							className={cn(
								"fill-info",
								isSmall ? "size-3" : "size-4",
							)}
							aria-hidden
						/>
					) : (
						name.charAt(0).toUpperCase()
					)}
				</AvatarFallback>
			</Avatar>
			{type ? (
				// the logo sits inside a round badge, small enough that a square
				// logo's corners stay within the circle
				<span
					aria-hidden
					className={cn(
						"bg-background ring-border absolute -end-0.5 -bottom-0.5 flex items-center justify-center overflow-hidden rounded-full ring-1",
						isSmall ? "size-3" : "size-4",
					)}
				>
					<LoginTypeIcon
						type={type}
						className={isSmall ? "size-2" : "size-2.5"}
					/>
				</span>
			) : null}
			{label ? <span className="sr-only">{label}</span> : null}
		</span>
	);
};
