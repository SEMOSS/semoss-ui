import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router";
import { H2, H3, Small } from "@semoss/ui/typography";
import { CollaborationPage } from "@/features/collaboration/components/collaboration-page";
import {
	TaskContextView,
	useTaskContext,
} from "@/features/collaboration/components/task-context";

/** One work item (a Microsoft To Do task): its notes, due day, priority, status and checklist steps. */
export function WorkItemPage() {
	const { taskId = "" } = useParams();
	const navigate = useNavigate();
	// a deleted task has nothing left to show
	const context = useTaskContext({ taskId }, () => navigate("/work"));
	return (
		<CollaborationPage>
			<div className="mx-auto w-full max-w-3xl pt-4 pb-12 sm:pt-12">
				<Link
					to="/work"
					className="text-muted-foreground hover:text-foreground focus-visible:outline-ring mb-4 inline-flex items-center gap-1.5 rounded-sm text-sm focus-visible:outline-2 focus-visible:outline-offset-2"
				>
					<ArrowLeft aria-hidden="true" className="size-4" />
					Tasks
				</Link>
				{context.loading ? (
					<Small className="text-muted-foreground">Loading...</Small>
				) : context.task ? (
					<>
						<H2 className="mb-6 text-2xl font-semibold">
							{context.task.title}
						</H2>
						<section
							aria-label="Where it stands"
							className="space-y-3"
						>
							<H3 className="text-base font-semibold">
								Where it stands
							</H3>
							<div className="bg-card overflow-hidden rounded-xl border">
								<TaskContextView
									task={context.task}
									steps={context.steps}
									item={context.item}
									className="p-5"
								/>
							</div>
						</section>
					</>
				) : (
					<Small className="text-muted-foreground">
						{context.error ||
							"This task is no longer in your To Do list."}
					</Small>
				)}
			</div>
		</CollaborationPage>
	);
}
