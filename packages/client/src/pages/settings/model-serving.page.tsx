import { Cpu, Server } from "lucide-react";
import { Navigate, useSearchParams } from "react-router";
import { Separator } from "@semoss/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { Muted } from "@semoss/ui/typography";
import { ModelServing } from "@/features/model-serving/model-serving";
import { RunaiModelServing } from "@/features/runai-serving/runai-serving";
import { useSettings } from "@/hooks/useSettings";

type ServingPlatform = "kserve" | "runai";

const isPlatform = (value: string | null): value is ServingPlatform =>
	value === "kserve" || value === "runai";

/**
 * Admin Model Serving page hosting KServe and NVIDIA Run:ai as separate
 * environments, so instances can run either one or both side by side.
 */
export const ModelServingPage = () => {
	const { adminMode } = useSettings();
	const [searchParams, setSearchParams] = useSearchParams();

	if (!adminMode) {
		return <Navigate to="/settings" replace />;
	}

	const param = searchParams.get("platform");
	const platform: ServingPlatform = isPlatform(param) ? param : "runai";

	const handlePlatformChange = (next: string): void => {
		if (!isPlatform(next) || next === platform) {
			return;
		}
		const updated = new URLSearchParams(searchParams);
		if (next === "runai") {
			updated.delete("platform");
		} else {
			updated.set("platform", next);
		}
		setSearchParams(updated, { replace: true });
	};

	return (
		<div className="flex w-full min-w-0 flex-col gap-5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-wrap items-center gap-3">
					<ToggleGroup
						variant="outline"
						value={[platform]}
						onValueChange={(next) =>
							handlePlatformChange(next[0] ?? "")
						}
						aria-label="Model serving platform"
					>
						<ToggleGroupItem value="runai" className="gap-1.5 px-3">
							<Cpu className="size-4" aria-hidden />
							NVIDIA Run:ai
						</ToggleGroupItem>
						<ToggleGroupItem
							value="kserve"
							className="gap-1.5 px-3"
						>
							<Server className="size-4" aria-hidden />
							KServe
						</ToggleGroupItem>
					</ToggleGroup>
					<Muted className="text-xs">
						{platform === "runai"
							? "Manage inference workloads, templates, GPU quotas, and metrics on NVIDIA Run:ai."
							: "Manage InferenceServices, catalog definitions, and GPUs on KServe."}
					</Muted>
				</div>
			</div>
			<Separator />
			{platform === "runai" ? (
				<RunaiModelServing
					onSwitchToKserve={() => handlePlatformChange("kserve")}
				/>
			) : (
				<ModelServing
					onSwitchToRunai={() => handlePlatformChange("runai")}
				/>
			)}
		</div>
	);
};
