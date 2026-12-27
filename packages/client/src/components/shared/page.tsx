import { observer } from "mobx-react-lite";
import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router";
import { Sidebar } from "./app-sidebar";
import { Navbar } from "./navbar";
import { PlatformMessages } from "./platform-messages";

interface PageProps {
	/** Content to include in the main section of the page */
	children: React.ReactNode;
}

/**
 * The page frame: the navigation, a transparent top bar, and a `px-9 py-7 gap-5` content column.
 * It paints no background, so the shared scene shows through. Every page scrolls in one box, so a
 * page opened from another starts at the top; a change to the address's query alone, such as
 * opening a sheet, keeps the place.
 */
export const Page: React.FC<PageProps> = observer(({ children }) => {
	const { pathname } = useLocation();
	const contentRef = useRef<HTMLDivElement>(null);
	const scrolledPathname = useRef(pathname);

	useLayoutEffect(() => {
		if (scrolledPathname.current !== pathname && contentRef.current) {
			scrolledPathname.current = pathname;
			contentRef.current.scrollTop = 0;
		}
	}, [pathname]);

	return (
		<div className="relative flex h-screen w-screen overflow-hidden">
			<Sidebar />
			<div className="relative h-full w-full flex-1 overflow-hidden pt-13">
				<Navbar />
				<div
					ref={contentRef}
					className="relative h-full w-full overflow-x-hidden overflow-y-auto"
					data-home-content="true"
				>
					<div
						className="mx-auto flex min-h-full w-full max-w-screen-2xl flex-col gap-5 px-9 py-7"
						data-home-container="true"
					>
						{children}
					</div>
				</div>
			</div>
			<PlatformMessages />
		</div>
	);
});
