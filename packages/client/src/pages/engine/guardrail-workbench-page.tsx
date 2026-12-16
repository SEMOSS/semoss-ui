import { ChevronRightIcon } from "lucide-react";
import { Link, Navigate } from "react-router";
import { InsightProvider } from "@semoss/sdk/react";
import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbLink,
	BreadcrumbList,
	BreadcrumbPage,
	BreadcrumbSeparator,
} from "@semoss/ui/breadcrumb";
import { NavbarHeader, NavbarLeft } from "@/components/shared";
import {
	GUARDRAIL_WORKBENCH_COMPONENTS,
	GuardrailWorkbench,
} from "@/components/workbench";
import { WorkbenchProvider } from "@/contexts";
import { useEngine } from "@/hooks";

export const GuardrailWorkbenchPage = () => {
	const { engine, permission, catalog } = useEngine();

	if (permission === "DISCOVERABLE") {
		return <Navigate to={`${catalog.path}/${engine.engine_id}`} replace />;
	}

	return (
		<InsightProvider>
			<WorkbenchProvider components={GUARDRAIL_WORKBENCH_COMPONENTS}>
				<NavbarLeft>
					<NavbarHeader logo={null} />
					<Breadcrumb>
						<BreadcrumbList>
							<BreadcrumbItem>
								<BreadcrumbLink
									render={<Link to={catalog.path} />}
								>
									{catalog.name} Catalog
								</BreadcrumbLink>
							</BreadcrumbItem>
							<BreadcrumbSeparator>
								<ChevronRightIcon />
							</BreadcrumbSeparator>
							<BreadcrumbItem>
								<BreadcrumbLink
									render={
										<Link
											to={`${catalog.path}/${engine.engine_id}`}
										/>
									}
								>
									{engine.engine_display_name ||
										engine.engine_name}
								</BreadcrumbLink>
							</BreadcrumbItem>
							<BreadcrumbSeparator>
								<ChevronRightIcon />
							</BreadcrumbSeparator>
							<BreadcrumbItem>
								<BreadcrumbPage>Workbench</BreadcrumbPage>
							</BreadcrumbItem>
						</BreadcrumbList>
					</Breadcrumb>
				</NavbarLeft>
				<GuardrailWorkbench />
			</WorkbenchProvider>
		</InsightProvider>
	);
};
