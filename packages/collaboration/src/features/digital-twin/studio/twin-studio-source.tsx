import { ArrowLeft, Check, Upload } from "lucide-react";
import { useId, useRef, useState } from "react";
import { useTranslation } from "@semoss/i18n";
import {
	CATALOG_IMAGE_ACCEPT,
	getCatalogImageValidationError,
} from "@semoss/sdk";
import { Alert, AlertDescription } from "@semoss/ui/alert";
import { Button } from "@semoss/ui/button";
import { Label } from "@semoss/ui/label";
import { Spinner } from "@semoss/ui/spinner";
import { Switch } from "@semoss/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@semoss/ui/toggle-group";
import { H4, P } from "@semoss/ui/typography";
import { encodeTwinImage } from "../api/main-twin";
import { TwinStudioActions } from "./twin-studio-actions";
import { type Mood, moods } from "./twin-studio-model";
import { TwinStudioStage } from "./twin-studio-stage";
import type { StudioDraft } from "./use-twin-studio";

interface SourceProps {
	draft: StudioDraft;
	reference?: string;
	suggestion?: Mood;
	existing: boolean;
}

/** A photo and optional direction for the model. No portrait is made until the owner asks. */
export function TwinStudioSource({
	draft,
	reference,
	suggestion,
	existing,
}: SourceProps) {
	const { t } = useTranslation("twinStudio");
	const upload = useRef<HTMLInputElement>(null);
	const inventId = useId();
	const [isReading, setReading] = useState(false);
	const [badPhoto, setBadPhoto] = useState(false);
	const { mood, setMood, invent, setInvent, photo, noPhoto } = draft;
	const missing = noPhoto && !photo;

	const readFile = async (file: File) => {
		setReading(true);
		setBadPhoto(false);
		try {
			if (getCatalogImageValidationError(file)) {
				setBadPhoto(true);
				return;
			}
			draft.setPhoto(await encodeTwinImage(file, 128));
			setInvent(false);
		} catch {
			setBadPhoto(true);
		} finally {
			setReading(false);
		}
	};
	return (
		<>
			<TwinStudioStage
				mood={mood}
				reference={reference}
				label={t(
					invent
						? "invent"
						: missing
							? "upload"
							: photo
								? "photo"
								: "microsoft",
				)}
				onMissing={
					invent
						? undefined
						: () => {
								if (!photo) draft.setNoPhoto(true);
							}
				}
			/>
			<div className="flex min-w-0 flex-col justify-center gap-3 px-4 py-3 @xl/studio:gap-5 @xl/studio:p-6 @3xl/studio:p-8">
				<div className="space-y-2">
					<H4>{t("start")}</H4>
					<P className="text-muted-foreground" role="status">
						{t(
							invent
								? "imagine"
								: missing
									? "noPhoto"
									: "reference",
						)}
					</P>
				</div>
				<div className="flex flex-col gap-1">
					<div className="flex min-w-0 flex-wrap items-center gap-2">
						<input
							type="file"
							hidden
							ref={upload}
							accept={CATALOG_IMAGE_ACCEPT}
							aria-label={t("upload")}
							onChange={(e) => {
								const file = e.target.files?.[0];
								e.target.value = "";
								if (file) void readFile(file);
							}}
						/>
						<Button
							type="button"
							variant="outline"
							className="h-auto min-h-8 max-w-full whitespace-normal pointer-coarse:min-h-11"
							disabled={isReading}
							onClick={() => upload.current?.click()}
						>
							{isReading ? (
								<Spinner aria-hidden />
							) : (
								<Upload aria-hidden />
							)}
							{t("upload")}
						</Button>
						{(photo || badPhoto || invent) && !noPhoto && (
							<Button
								type="button"
								variant="link"
								disabled={isReading}
								className="h-auto min-h-8 max-w-full px-1 whitespace-normal pointer-coarse:min-h-11"
								onClick={() => {
									draft.setPhoto(undefined);
									setInvent(false);
									setBadPhoto(false);
								}}
							>
								{t("useProfile")}
							</Button>
						)}
					</div>
					{badPhoto && (
						<Alert variant="destructive">
							<AlertDescription>{t("badPhoto")}</AlertDescription>
						</Alert>
					)}
					<Label
						htmlFor={inventId}
						className="cursor-pointer justify-between gap-3 pointer-coarse:min-h-11"
					>
						{t("invent")}
						<Switch
							id={inventId}
							checked={invent}
							disabled={isReading}
							onCheckedChange={(v) => {
								setInvent(v);
								setBadPhoto(false);
							}}
						/>
					</Label>
				</div>
				<div className="flex flex-col gap-3">
					<Label>{t("mood")}</Label>
					<ToggleGroup
						variant="outline"
						aria-label={t("mood")}
						value={[mood]}
						spacing={2}
						className="grid w-full grid-cols-2"
						onValueChange={([value]) => {
							const selected = moods.find((key) => key === value);
							if (selected) setMood(selected);
						}}
					>
						{moods.map((item) => (
							<ToggleGroupItem
								key={item}
								value={item}
								className="h-auto flex-col items-start gap-1 px-3 py-2 text-start whitespace-normal"
							>
								<span className="flex w-full items-center justify-between gap-2">
									{t(item)}
									{item === mood && <Check aria-hidden />}
								</span>
								<span className="text-muted-foreground text-xs font-normal">
									{t(`${item}Hint`)}
								</span>
							</ToggleGroupItem>
						))}
					</ToggleGroup>
					{suggestion && (
						<P className="text-muted-foreground">
							{t("suggestion", { mood: t(suggestion) })}
						</P>
					)}
				</div>
				<TwinStudioActions>
					{existing && (
						<Button
							type="button"
							variant="ghost"
							className="pointer-coarse:min-h-11"
							onClick={draft.back}
						>
							<ArrowLeft aria-hidden className="rtl:rotate-180" />
							{t("back")}
						</Button>
					)}
					<Button
						type="button"
						className="h-auto min-h-8 flex-1 whitespace-normal pointer-coarse:min-h-11"
						disabled={
							isReading || (!invent && (missing || badPhoto))
						}
						onClick={() => void draft.generate("headshot")}
					>
						{t("make")}
					</Button>
				</TwinStudioActions>
			</div>
		</>
	);
}
