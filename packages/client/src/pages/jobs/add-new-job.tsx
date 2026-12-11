import { Navigate, useParams, useSearchParams } from "react-router";
import { Alert, AlertDescription, AlertTitle } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Spinner } from "@semoss/ui/spinner";
import { useJobById } from "@/features/jobs/use-job-by-id";
import { useNavigate } from "@/hooks/useNavigate";
import { useSettings } from "@/hooks/useSettings";
import { JobForm } from "./job-form";

/** The search parameter that names the job a new job starts as a copy of. */
const COPY_FROM_PARAM = "from";

/**
 * Admin page to add a scheduled job, or edit the one whose id the address
 * names. A new job can start as a copy of the job the address names in
 * `from`. The job is read from the server, so the page works when opened
 * directly or refreshed. Outside admin mode it sends the user back to
 * Settings.
 */
export const AddNewJob = () => {
	const { adminMode } = useSettings();
	const { id } = useParams<{ id: string }>();
	const [searchParams] = useSearchParams();
	const navigate = useNavigate();
	// the job to read: the one to edit, or else the one to copy
	const readId = id ?? searchParams.get(COPY_FROM_PARAM) ?? null;
	const read = useJobById(adminMode ? readId : null);

	if (!adminMode) {
		return <Navigate to={"/settings"} />;
	}

	if (!readId) {
		return <JobForm />;
	}

	if (read.job) {
		return id ? (
			<JobForm key={read.job.id} job={read.job} />
		) : (
			<JobForm key={`copy:${read.job.id}`} copyOf={read.job} />
		);
	}

	const message = read.isMissing
		? `No scheduled job has the ID ${readId}.`
		: read.error;
	if (read.isLoading || message === null) {
		return (
			<div className="flex justify-center py-8">
				<Spinner />
			</div>
		);
	}

	return (
		<Alert variant="destructive" className="my-4">
			<AlertTitle>Job Not Loaded</AlertTitle>
			<AlertDescription className="flex flex-col items-start gap-3">
				{message}
				<div className="flex gap-2">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={read.refresh}
					>
						Try Again
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => navigate("/settings/jobs")}
					>
						Back to Jobs
					</Button>
				</div>
			</AlertDescription>
		</Alert>
	);
};
