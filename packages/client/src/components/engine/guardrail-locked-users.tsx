import { LockOpen } from "lucide-react";
import { useState } from "react";
import { usePixel, useSessionInsight } from "@semoss/sdk/react";
import { PersonIdentity } from "@semoss/shared";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@semoss/ui/card";
import { Spinner } from "@semoss/ui/spinner";
import { toast } from "@semoss/ui/toast";
import { Muted } from "@semoss/ui/typography";
import { formatLocalDateTime } from "@semoss/utility/date";
import { getErrorMessage } from "@semoss/utility/error";
import {
	clearEngineGuardrailLockPixel,
	type EngineGuardrailLock,
	engineGuardrailLocksQuery,
	parseEngineGuardrailLocks,
} from "@/api/guardrails";

interface GuardrailLockedUsersProps {
	/** The engine whose locks are listed */
	engineId: string;

	/** Whether the viewer can unlock a user */
	isEditable: boolean;
}

/** A lock's user, by login type and id, as a list key */
const lockKey = (lock: EngineGuardrailLock): string =>
	`${lock.userType}:${lock.userId}`;

/**
 * The users locked out of an engine after their guardrail hits reached one of
 * its limits, each with when the lock ends and a way to unlock them now.
 */
export const GuardrailLockedUsers = ({
	engineId,
	isEditable,
}: GuardrailLockedUsersProps) => {
	const { run: runPixel } = useSessionInsight();
	const locks = usePixel<unknown>(engineGuardrailLocksQuery(engineId));
	const [unlockingKey, setUnlockingKey] = useState<string | null>(null);

	let rows: EngineGuardrailLock[] = [];
	let readError = locks.error?.message ?? null;
	if (locks.status === "SUCCESS") {
		try {
			rows = parseEngineGuardrailLocks(locks.data);
		} catch (cause: unknown) {
			readError = getErrorMessage(
				cause,
				"Unable to read the locked users.",
			);
		}
	}

	const handleUnlock = async (lock: EngineGuardrailLock) => {
		setUnlockingKey(lockKey(lock));
		try {
			const response = await runPixel(
				clearEngineGuardrailLockPixel(
					engineId,
					lock.userId,
					lock.userType,
				),
			);
			const result = response.pixelReturn?.[0];
			if (
				response.errors.length > 0 ||
				String(result?.operationType || "").includes("ERROR")
			) {
				throw new Error(
					response.errors.join("") ||
						String(result?.output || "Unable to unlock the user."),
				);
			}
			toast.add({
				type: "success",
				title: `${lock.name ?? lock.userId} can use this engine again`,
			});
			locks.refresh();
		} catch (error: unknown) {
			toast.add({
				type: "error",
				title: getErrorMessage(error, "Unable to unlock the user."),
			});
		} finally {
			setUnlockingKey(null);
		}
	};

	const isReading = locks.status === "INITIAL" || locks.status === "LOADING";

	return (
		<Card data-testid="engine-guardrail-locked-users">
			<CardHeader className="border-b">
				<CardTitle>Locked Users</CardTitle>
				<CardDescription>
					Users locked out of this engine after their hits reached a
					hit limit. Unlocking lets them use it again now.
				</CardDescription>
			</CardHeader>
			<CardContent>
				{readError ? (
					<Alert variant="destructive">
						<AlertDescription>{readError}</AlertDescription>
					</Alert>
				) : isReading ? (
					<div className="flex min-h-16 items-center justify-center">
						<Spinner />
					</div>
				) : rows.length === 0 ? (
					<Muted>No one is locked out of this engine.</Muted>
				) : (
					<ul className="divide-y">
						{rows.map((lock) => {
							const key = lockKey(lock);
							const isUnlocking = unlockingKey === key;
							return (
								<li
									key={key}
									className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
								>
									<PersonIdentity
										name={lock.name ?? lock.userId}
										type={lock.userType}
										id={lock.userId}
										email={lock.email}
										className="min-w-0 flex-1"
									>
										<span className="text-muted-foreground text-xs">
											Locked until{" "}
											{formatLocalDateTime(
												lock.lockedUntil,
											) ?? lock.lockedUntil}
										</span>
									</PersonIdentity>
									{isEditable && (
										<Button
											type="button"
											variant="outline"
											size="sm"
											onClick={() => handleUnlock(lock)}
											disabled={unlockingKey !== null}
											data-testid={`engine-guardrail-locked-users-unlock-${key}`}
										>
											{isUnlocking ? (
												<Spinner className="size-4" />
											) : (
												<LockOpen
													className="size-4"
													aria-hidden
												/>
											)}
											{isUnlocking
												? "Unlocking..."
												: "Unlock"}
										</Button>
									)}
								</li>
							);
						})}
					</ul>
				)}
			</CardContent>
		</Card>
	);
};
