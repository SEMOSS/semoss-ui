import { Link } from "react-router";
import { useTranslation } from "@semoss/i18n";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { NavbarLeft } from "@/components/shared/navbar-left";

/** Props for {@link ThemeEditorBreadcrumb}. */
export interface ThemeEditorBreadcrumbProps {
	/** The open theme's name; empty while the themes load. */
	name: string;
}

/**
 * The theme page's breadcrumb in the top bar, Settings › Admin Theme › the theme, as the import
 * pages draw theirs: its links are the way back to the gallery and to Settings.
 */
export const ThemeEditorBreadcrumb = ({ name }: ThemeEditorBreadcrumbProps) => {
	const { t } = useTranslation("themeEditor");
	return (
		<NavbarLeft>
			<Breadcrumb>
				<BreadcrumbList>
					<BreadcrumbItem>
						<BreadcrumbLink render={<Link to="/settings" />}>
							{t("breadcrumb.settings")}
						</BreadcrumbLink>
					</BreadcrumbItem>
					<BreadcrumbSeparator />
					<BreadcrumbItem>
						<BreadcrumbLink
							render={<Link to="/settings/admin-theme" />}
						>
							{t("breadcrumb.gallery")}
						</BreadcrumbLink>
					</BreadcrumbItem>
					{name ? (
						<>
							<BreadcrumbSeparator />
							<BreadcrumbItem>
								<BreadcrumbPage>{name}</BreadcrumbPage>
							</BreadcrumbItem>
						</>
					) : null}
				</BreadcrumbList>
			</Breadcrumb>
		</NavbarLeft>
	);
};
