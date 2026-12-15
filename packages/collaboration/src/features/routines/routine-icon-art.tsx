import type { ReactNode } from "react";

/** Paints shared by the objects. The default fill is the object's own color. */
interface Paint {
	paper: string;
	gold: string;
	ink: string;
}

const blue = "var(--chart-13)";
const indigo = "var(--chart-6)";
const violet = "var(--chart-7)";
const pink = "var(--chart-11)";
const orange = "var(--chart-10)";
const teal = "var(--chart-2)";
// The details printed on white paper and gold need dark ink in both themes.
const inkStroke = "stroke-foreground dark:stroke-background";

interface IconArt {
	light: string;
	shade: string;
	draw: (paint: Paint) => ReactNode;
}

/** Object silhouettes on a 48-unit grid, with the same upper-left light and transparent margins. */
export const ROUTINE_ART = {
	envelope: {
		light: blue,
		shade: indigo,
		draw: ({ paper, ink }) => (
			<>
				<path d="M3 20q0-2 2-3.5L21 5q3-2 6 0l16 11.5q2 1.5 2 3.5v17a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Z" />
				<path
					d="m3 19 21 16 21-16-18-13q-3-2-6 0Z"
					fill={ink}
					opacity=".28"
				/>
				<rect
					x="9"
					y="8"
					width="30"
					height="29"
					rx="3.5"
					fill={paper}
					stroke={ink}
					strokeOpacity=".25"
				/>
				<path
					d="M15 15h18m-18 6h12"
					fill="none"
					stroke={blue}
					strokeWidth="3"
				/>
				<path d="M3 18.5 24 32l21-13.5V37a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Z" />
				<path
					d="m3 19 21 13 21-13"
					fill="none"
					stroke="currentColor"
					strokeOpacity=".45"
					strokeWidth="1.5"
				/>
				<path
					d="M4 39.5 21 27q3-2 6 0l17 12.5Q43 42 40 42H8q-3 0-4-2.5"
					fill={indigo}
					opacity=".4"
				/>
				<path d="m4 40 17-11q3-2 6 0l17 11q-1.5 2-4 2H8q-2.5 0-4-2" />
			</>
		),
	},
	draft: {
		light: violet,
		shade: indigo,
		draw: ({ gold, paper, ink }) => (
			<>
				<g transform="rotate(-7 21 23)">
					<rect x="5" y="5" width="32" height="38" rx="6" />
					<rect
						x="9"
						y="9"
						width="24"
						height="30"
						rx="3"
						fill={paper}
					/>
					<path
						d="M14 15h14m-14 6h10m-10 6h6"
						stroke={indigo}
						strokeWidth="2.7"
					/>
				</g>
				<g transform="rotate(39 33 28)">
					<path d="M28 15h10v24l-5 8-5-8Z" fill={ink} opacity=".32" />
					<rect
						x="28"
						y="10"
						width="10"
						height="29"
						rx="3"
						fill={gold}
					/>
					<path
						d="M35 16v22"
						stroke={orange}
						strokeWidth="3"
						strokeOpacity=".62"
					/>
					<path d="M28 16h10" stroke={paper} strokeWidth="2.5" />
					<path d="M28 37h10l-5 8Z" fill={paper} />
					<path d="M30.5 41h5L33 45Z" fill={ink} />
				</g>
			</>
		),
	},
	receipt: {
		light: teal,
		shade: "var(--chart-8)",
		draw: ({ gold, ink }) => (
			<>
				<g transform="rotate(-8 21 23)">
					<path d="M6 8q0-5 5-5h21q5 0 5 5v33l-5-3-5 3-5-3-5 3-5-3-6 3Z" />
					<path d="M12 11h19" stroke="currentColor" strokeWidth="4" />
					<path
						d="M12 19h9m6 0h3m-18 6h7m-7 6h5"
						stroke="currentColor"
						strokeOpacity=".85"
						strokeWidth="2.6"
					/>
				</g>
				<circle cx="33" cy="32" r="13" fill={ink} opacity=".18" />
				<circle cx="33" cy="31" r="12" fill={gold} />
				<circle
					cx="33"
					cy="31"
					r="10"
					fill="none"
					stroke="currentColor"
					strokeOpacity=".55"
					strokeWidth="1.5"
				/>
				<path
					d="M36 27.5C31 24.5 26.5 30 33 31s2 6.5-3 3.5M33 24.5v1.9m0 9.2v1.9"
					fill="none"
					className={inkStroke}
					strokeOpacity=".76"
					strokeWidth="2.2"
				/>
			</>
		),
	},
	messages: {
		light: teal,
		shade: blue,
		draw: ({ paper, ink }) => (
			<>
				<path
					d="M18 26q0-10 10-10h6q11 0 11 11 0 6-5 10l1 7-9-5h-4q-10 0-10-10Z"
					fill={paper}
					stroke={ink}
					strokeOpacity=".2"
				/>
				<path d="M3 19Q3 5 20 5t17 14q0 14-17 14h-3l-10 6 2-9q-6-3-6-11" />
				<path
					d="M12 19h.1m7.9 0h.1m7.9 0h.1"
					stroke="currentColor"
					strokeWidth="4.5"
				/>
			</>
		),
	},
	reply: {
		light: pink,
		shade: violet,
		draw: ({ paper, ink }) => (
			<>
				<rect
					x="6"
					y="13"
					width="37"
					height="28"
					rx="6"
					fill={paper}
					stroke={ink}
					strokeOpacity=".16"
				/>
				<path
					d="m8 17 14 11q2 2 5 0l14-11"
					fill="none"
					stroke={ink}
					strokeOpacity=".2"
					strokeWidth="3"
				/>
				<path d="M4 17 19 4q2-2 2 1v6q19 0 20 19-7-9-20-7v6q0 3-2 1L4 19q-1-1 0-2" />
			</>
		),
	},
	clock: {
		light: blue,
		shade: indigo,
		draw: ({ paper }) => (
			<>
				<circle cx="24" cy="24" r="20.5" />
				<circle cx="24" cy="23" r="15.5" fill={paper} />
				<path
					d="M24 13v10l7 4"
					fill="none"
					className={inkStroke}
					strokeOpacity=".78"
					strokeWidth="3.5"
				/>
				<circle cx="24" cy="23" r="3" fill={orange} />
			</>
		),
	},
	report: {
		light: blue,
		shade: teal,
		draw: ({ paper, ink, gold }) => (
			<g transform="rotate(6 24 24)">
				<rect x="7" y="5" width="34" height="38" rx="5" />
				<rect
					x="10.5"
					y="8"
					width="27"
					height="31"
					rx="2.5"
					fill={paper}
				/>
				<rect
					x="16"
					y="3"
					width="16"
					height="8"
					rx="3"
					fill={ink}
					opacity=".72"
				/>
				<rect x="14" y="26" width="5" height="8" rx="1.5" />
				<rect x="21.5" y="21" width="5" height="13" rx="1.5" />
				<rect
					x="29"
					y="15"
					width="5"
					height="19"
					rx="1.5"
					fill={gold}
				/>
			</g>
		),
	},
	flag: {
		light: orange,
		shade: pink,
		draw: ({ ink }) => (
			<g transform="rotate(7 24 24)">
				<path
					d="M10 6v37"
					stroke={ink}
					strokeOpacity=".68"
					strokeWidth="4"
				/>
				<path d="M10 7q8-6 17-2t16 0l-5 11 5 10q-8 4-16 0t-17 2Z" />
				<path
					d="M27 5q8 4 16 0l-5 11 5 10q-8 4-16 0Z"
					fill={ink}
					opacity=".13"
				/>
			</g>
		),
	},
	folder: {
		light: blue,
		shade: indigo,
		draw: ({ paper, ink }) => (
			<>
				<path d="M4 35V12q0-5 5-5h9l5 5h16q5 0 5 5v18Z" />
				<path d="M5 15h38v18H5Z" fill={ink} opacity=".2" />
				<rect x="8" y="15" width="32" height="18" rx="2" fill={paper} />
				<rect x="3" y="19" width="42" height="22" rx="5" />
				<path
					d="M24 25v10m-5-5h10"
					stroke="currentColor"
					strokeWidth="3.5"
				/>
			</>
		),
	},
	layers: {
		light: violet,
		shade: indigo,
		draw: ({ paper, ink }) => (
			<>
				<path d="M4 31 24 20l20 11q2 1 0 3L27 44q-3 1.5-6 0L4 34q-2-2 0-3" />
				<path
					d="M4 23 24 12l20 11q2 1 0 3L27 36q-3 1.5-6 0L4 26q-2-2 0-3"
					fill={paper}
					stroke={ink}
					strokeOpacity=".15"
				/>
				<path d="M4 14 21 4q3-1.5 6 0l17 10q2 1 0 3L27 27q-3 1.5-6 0L4 17q-2-2 0-3" />
				<path d="m26 8-10 8h7l-1 7 10-9h-7Z" fill="currentColor" />
			</>
		),
	},
} satisfies Record<string, IconArt>;
