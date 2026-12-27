import { FileText } from "lucide-react";
import { useContext, useLayoutEffect, useState } from "react";
import { Muted } from "@semoss/ui/typography";
import { cn } from "@semoss/ui/utils";
import { ToolWorkbenchContext } from "@/features/tools/tool-workbench.context";

const CARD_CLASS =
	"flex items-start gap-3 rounded-xl border border-border/50 bg-muted/20 p-3";

/** A file attached to a message: an image shows as itself, any other file as a compact card; opens in the dock when one is available. */
export function MessageMediaPart({
	fileName,
	fileLocation,
	mimeType,
	image,
}: {
	fileName: string;
	/** Path in the room folder; present once the message is saved. */
	fileLocation?: string;
	mimeType?: string;
	/** The image to show in place of the card: its `data:` address, or the file itself. */
	image?: string | File;
}) {
	const workbench = useContext(ToolWorkbenchContext);
	// a file is shown from an address made for it; a layout effect so the card never flashes first
	const [fileUrl, setFileUrl] = useState<string>();
	useLayoutEffect(() => {
		if (!(image instanceof File)) return;
		const url = URL.createObjectURL(image);
		setFileUrl(url);
		return () => URL.revokeObjectURL(url);
	}, [image]);
	const src = typeof image === "string" ? image : image && fileUrl;
	// an image the browser cannot draw goes back to the card, which still opens the file
	const [brokenSrc, setBrokenSrc] = useState<string>();
	const isImage = !!src && src !== brokenSrc;
	const content = isImage ? (
		<img
			src={src}
			alt={fileName}
			className="max-h-80 max-w-full rounded-lg"
			onError={() => setBrokenSrc(src)}
		/>
	) : (
		<>
			<span className="bg-background text-muted-foreground flex size-8 shrink-0 items-center justify-center rounded-md">
				<FileText aria-hidden="true" className="size-4" />
			</span>
			<span className="min-w-0">
				<span className="block text-sm font-medium wrap-anywhere">
					{fileName}
				</span>
				{mimeType && (
					<Muted className="block text-xs wrap-anywhere">
						{mimeType}
					</Muted>
				)}
			</span>
		</>
	);
	if (!workbench || !fileLocation)
		return isImage ? content : <div className={CARD_CLASS}>{content}</div>;
	return (
		<button
			type="button"
			className={cn(
				"focus-visible:outline-ring focus-visible:outline-2",
				isImage
					? "block w-fit max-w-full rounded-lg hover:opacity-90"
					: cn(CARD_CLASS, "hover:bg-muted/40 w-full text-left"),
			)}
			aria-label={`Open ${fileName}`}
			onClick={() => workbench.openFile(fileLocation, fileName)}
		>
			{content}
		</button>
	);
}
