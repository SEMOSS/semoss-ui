import { Box, Text } from "ink";
import { useEffect, useRef, useState } from "react";

export interface Task {
	title: string;
	run: (ctx: Record<string, unknown>) => Promise<void>;
}

type Status = "pending" | "running" | "done" | "error";

interface TaskState {
	status: Status;
	error?: string;
}

const FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];

export function TaskList({
	tasks,
	onDone,
}: {
	tasks: Task[];
	onDone?: (error?: Error) => void;
}) {
	const [states, setStates] = useState<TaskState[]>(
		tasks.map(() => ({ status: "pending" })),
	);
	const [frame, setFrame] = useState(0);
	const ran = useRef(false);

	useEffect(() => {
		const t = setInterval(
			() => setFrame((f) => (f + 1) % FRAMES.length),
			80,
		);
		return () => clearInterval(t);
	}, []);

	useEffect(() => {
		if (ran.current) return;
		ran.current = true;

		const ctx: Record<string, unknown> = {};

		async function run() {
			for (let i = 0; i < tasks.length; i++) {
				setStates((s) =>
					s.map((t, j) => (j === i ? { status: "running" } : t)),
				);
				try {
					await tasks[i].run(ctx);
					setStates((s) =>
						s.map((t, j) => (j === i ? { status: "done" } : t)),
					);
				} catch (err) {
					const msg =
						err instanceof Error ? err.message : String(err);
					setStates((s) =>
						s.map((t, j) =>
							j === i ? { status: "error", error: msg } : t,
						),
					);
					onDone?.(err instanceof Error ? err : new Error(msg));
					return;
				}
			}
			onDone?.();
		}

		void run();
		// tasks and onDone are fixed at mount — ran.current guards against re-runs
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [tasks, onDone]);

	return (
		<Box flexDirection="column" marginY={1}>
			{tasks.map((task, i) => {
				const { status, error } = states[i] ?? { status: "pending" };
				const icon =
					status === "done"
						? "✓"
						: status === "error"
							? "✗"
							: status === "running"
								? (FRAMES[frame] ?? "⠋")
								: "○";
				const color =
					status === "done"
						? "green"
						: status === "error"
							? "red"
							: status === "running"
								? "cyan"
								: "gray";

				return (
					<Box key={task.title} gap={1}>
						<Text color={color}>{icon}</Text>
						<Text dimColor={status === "pending"}>
							{task.title}
						</Text>
						{error && <Text color="red"> — {error}</Text>}
					</Box>
				);
			})}
		</Box>
	);
}
