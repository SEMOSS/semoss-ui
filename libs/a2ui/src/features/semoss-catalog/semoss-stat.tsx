import { createComponentImplementation } from "@a2ui/react";
import { TextApi } from "@a2ui/web_core/v1_0";
import { TrendingDownIcon, TrendingUpIcon } from "lucide-react";
import { z } from "zod/v3";
import { Badge } from "@semoss/ui/badge";
import { Card, CardContent } from "@semoss/ui/card";
import { Muted } from "@semoss/ui/typography";
import { toDisplayText } from "@semoss/utility/text";
import type { A2uiComponentProps } from "../catalog/catalog-types";

/** One headline figure with an optional change and a caption: a KPI tile. */
const api = {
	name: "Stat",
	schema: z.object({
		label: TextApi.schema.shape.text,
		value: TextApi.schema.shape.text,
		delta: TextApi.schema.shape.text.optional(),
		trend: z.enum(["up", "down", "neutral"]).optional(),
		caption: TextApi.schema.shape.text.optional(),
	}),
};

const TREND_VARIANTS = {
	up: "success",
	down: "destructive",
	neutral: "secondary",
} as const;

function Stat({ props }: A2uiComponentProps<typeof api>) {
	const trend = props.trend ?? "neutral";
	const delta = toDisplayText(props.delta).trim() || undefined;
	const caption = toDisplayText(props.caption).trim() || undefined;
	return (
		<Card size="sm" className="min-w-0">
			<CardContent className="flex min-w-0 flex-col gap-2">
				<div className="flex min-w-0 flex-col gap-1">
					<Muted className="truncate">
						{toDisplayText(props.label)}
					</Muted>
					<span className="text-2xl font-semibold tracking-tight wrap-anywhere tabular-nums">
						{toDisplayText(props.value)}
					</span>
				</div>
				{delta && (
					<Badge variant={TREND_VARIANTS[trend]}>
						{trend === "up" && (
							<TrendingUpIcon aria-hidden="true" />
						)}
						{trend === "down" && (
							<TrendingDownIcon aria-hidden="true" />
						)}
						{delta}
					</Badge>
				)}
				{caption && <Muted className="wrap-anywhere">{caption}</Muted>}
			</CardContent>
		</Card>
	);
}

/** The `Stat` catalog entry. */
export const semossStat = createComponentImplementation(api, Stat);
