import type React from "react";
import { useNavigate } from "@/hooks/useNavigate";

interface NewAppStepProps {
	children: React.ReactNode;
}

export const NewAppStep = (props: NewAppStepProps) => {
	const { children } = props;
	const navigate = useNavigate();
	return (
		<div className="flex flex-col gap-1">
			<div className="flex flex-col items-start gap-2">
				<div className="flex flex-row items-center gap-1">
					<button
						type="button"
						onClick={() => navigate("/")}
						className="text-foreground cursor-pointer text-base leading-6"
					>
						Home
					</button>
					<span className="text-muted-foreground text-base leading-6">
						/
					</span>
					<span className="text-muted-foreground/60 text-base leading-6">
						Start from prompt
					</span>
				</div>
				<h4 className="text-2xl font-semibold">Agent Builder</h4>
			</div>
			{children}
		</div>
	);
};
