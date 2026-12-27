import { useReactFlow } from "@xyflow/react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from "lucide-react";
import { Button } from "@semoss/ui/button";
import { FlowControls } from "@semoss/ui/flow";

/** View controls include a keyboard and single-pointer alternative to dragging. */
export function AutomationFlowControls() {
	const flow = useReactFlow();
	const pan = (x: number, y: number): void => {
		const viewport = flow.getViewport();
		void flow.setViewport({
			...viewport,
			x: viewport.x + x,
			y: viewport.y + y,
		});
	};
	return (
		<FlowControls position="bottom-left">
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={() => pan(160, 0)}
				aria-label="Pan left"
				title="Pan left"
			>
				<ArrowLeft aria-hidden />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={() => pan(-160, 0)}
				aria-label="Pan right"
				title="Pan right"
			>
				<ArrowRight aria-hidden />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={() => pan(0, 160)}
				aria-label="Pan up"
				title="Pan up"
			>
				<ArrowUp aria-hidden />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={() => pan(0, -160)}
				aria-label="Pan down"
				title="Pan down"
			>
				<ArrowDown aria-hidden />
			</Button>
		</FlowControls>
	);
}
