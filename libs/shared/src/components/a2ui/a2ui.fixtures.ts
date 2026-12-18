/** Synthetic interactive `ShowUI` request shared by unit tests. */
export const a2uiRequest = {
	title: "Choose the next task",
	messages: [
		{
			version: "1.0",
			createSurface: {
				surfaceId: "task-choice",
				catalogId: "urn:semoss:a2ui:1",
				dataModel: { notes: "" },
				components: [
					{
						id: "root",
						component: "Column",
						children: ["intro", "notes", "continue"],
					},
					{
						id: "intro",
						component: "Text",
						text: "Add context for the next task.",
					},
					{
						id: "notes",
						component: "TextField",
						label: "Additional context",
						value: { "@path": "/notes" },
					},
					{
						id: "continue",
						component: "Button",
						child: "continue_label",
						variant: "primary",
						action: {
							event: {
								name: "prepare",
								context: { notes: { "@path": "/notes" } },
							},
						},
					},
					{
						id: "continue_label",
						component: "Text",
						text: "Prepare task",
					},
				],
			},
		},
	],
};

/** Non-blocking `RenderUI` dashboard fixture covering layout, KPI cards, badges, tabs, list, and table. */
export const a2uiDashboardRequest = {
	title: "Weekly Signups Overview",
	messages: [
		{
			version: "1.0",
			createSurface: {
				surfaceId: "weekly-signups",
				catalogId: "urn:semoss:a2ui:1",
				components: [
					{
						id: "root",
						component: "Column",
						children: ["kpis", "details_tabs"],
					},
					{
						id: "kpis",
						component: "Row",
						justify: "spaceBetween",
						children: ["kpi_total", "kpi_rate"],
					},
					{
						id: "kpi_total",
						component: "Card",
						child: "kpi_total_col",
					},
					{
						id: "kpi_total_col",
						component: "Column",
						children: [
							"kpi_total_lbl",
							"kpi_total_val",
							"kpi_total_badge",
						],
					},
					{
						id: "kpi_total_lbl",
						component: "Text",
						text: "New Signups",
						variant: "caption",
					},
					{
						id: "kpi_total_val",
						component: "Text",
						text: "1,428",
						variant: "h2",
					},
					{
						id: "kpi_total_badge",
						component: "Badge",
						label: "+18% WoW",
						variant: "secondary",
					},
					{
						id: "kpi_rate",
						component: "Card",
						child: "kpi_rate_col",
					},
					{
						id: "kpi_rate_col",
						component: "Column",
						children: ["kpi_rate_lbl", "kpi_rate_val"],
					},
					{
						id: "kpi_rate_lbl",
						component: "Text",
						text: "Activation Rate",
						variant: "caption",
					},
					{
						id: "kpi_rate_val",
						component: "Text",
						text: "68.9%",
						variant: "h2",
					},
					{
						id: "details_tabs",
						component: "Tabs",
						tabs: [
							{ title: "Channels", child: "channel_table" },
							{ title: "Highlights", child: "highlight_list" },
						],
					},
					{
						id: "channel_table",
						component: "Table",
						columns: [
							{ key: "channel", label: "Channel" },
							{
								key: "signups",
								label: "Signups",
								align: "right",
							},
						],
						rows: [
							{ channel: "Organic", signups: 640 },
							{ channel: "Referral", signups: 422 },
						],
					},
					{
						id: "highlight_list",
						component: "List",
						children: ["highlight_one", "highlight_two"],
					},
					{
						id: "highlight_one",
						component: "Text",
						text: "Organic signups rose 24% week-over-week.",
					},
					{
						id: "highlight_two",
						component: "Text",
						text: "Referral conversion held steady at 72%.",
					},
				],
			},
		},
	],
};
