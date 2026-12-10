import type { ReactNode } from "react";

type Tone = "default" | "success" | "warning" | "destructive";

const toneClasses: Record<Tone, string> = {
	default: "text-foreground",
	success: "text-success",
	warning: "text-warning",
	destructive: "text-destructive",
};

export const KpiCard = (props: {
	label: string;
	value: ReactNode;
	sub?: ReactNode;
	tone?: Tone;
	loading?: boolean;
}) => {
	const { label, value, sub, tone = "default", loading } = props;

	return (
		<div className="bg-card flex min-w-[160px] flex-1 flex-col gap-1 rounded-md border p-4">
			<span className="text-muted-foreground text-xs font-medium tracking-wide uppercase">
				{label}
			</span>
			{loading ? (
				<span className="bg-muted h-7 w-16 animate-pulse rounded" />
			) : (
				<span
					className={`text-2xl leading-none font-semibold ${toneClasses[tone]}`}
				>
					{value}
				</span>
			)}
			{sub ? (
				<span className="text-muted-foreground text-xs">{sub}</span>
			) : null}
		</div>
	);
};
