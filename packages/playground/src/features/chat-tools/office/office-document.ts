import type { DocumentModel, Paragraph } from "ooxml-core/docx";

/** An isolated loaded document: mutations cannot affect an editor or the source file. */
export interface OfficeDocument {
	total: number;
	inspect(offset: number, limit: number): Record<string, unknown>[];
	addComments(comments: Record<string, unknown>[]): Promise<Uint8Array>;
}

const AUTHOR = "SEMOSS AI";
const PREVIEW_CHARACTERS = 4000;

const paragraphsOf = (model: DocumentModel): Paragraph[] =>
	model.blocks.flatMap((block) =>
		block.type === "paragraph"
			? [block]
			: block.rows.flatMap((row) =>
					row.flatMap((cell) => cell.paragraphs),
				),
	);

const commentText = (comment: Record<string, unknown>): string => {
	if (
		typeof comment.text !== "string" ||
		!comment.text.trim() ||
		comment.text.length > 2000
	) {
		throw new Error("Each comment needs 1–2000 characters of text.");
	}
	return comment.text;
};

/** Parse using the installed Office runtime, loaded only when a chat actually calls an Office tool. */
export const loadOfficeDocument = async (
	bytes: Uint8Array,
	format: "docx" | "pptx",
): Promise<OfficeDocument> => {
	if (format === "docx") {
		const { loadDocx, saveDocx } = await import("ooxml-core/docx");
		const { model } = await loadDocx(bytes);
		const paragraphs = paragraphsOf(model);
		return {
			total: paragraphs.length,
			inspect: (offset, limit) =>
				paragraphs
					.slice(offset - 1, offset - 1 + limit)
					.map((paragraph, index) => {
						const text = paragraph.runs
							.map((run) => run.text)
							.join("");
						return {
							paragraphNumber: offset + index,
							text: text.slice(0, PREVIEW_CHARACTERS),
							truncated: text.length > PREVIEW_CHARACTERS,
						};
					}),
			addComments: async (comments) => {
				if (model.protection?.enforced)
					throw new Error(
						"Comments on protected Word documents are unsupported.",
					);
				const additions = comments.map((comment) => {
					const text = commentText(comment);
					const number = comment.paragraphNumber;
					const paragraph =
						typeof number === "number" && Number.isInteger(number)
							? paragraphs[number - 1]
							: undefined;
					if (
						!paragraph ||
						typeof comment.quote !== "string" ||
						!comment.quote.length ||
						comment.slideNumber !== undefined
					)
						throw new Error(
							"Word comments need a valid paragraphNumber and a non-empty exact quote.",
						);
					if (
						paragraph.contentControl ||
						paragraph.runs.some(
							(run) =>
								run.field ||
								run.fieldChar ||
								run.fieldCode ||
								run.revision ||
								run.formatRevision ||
								run.equation ||
								run.image ||
								run.contentControl,
						)
					)
						throw new Error(
							"Comments on Word paragraphs containing fields, tracked changes, images, equations or content controls are unsupported.",
						);
					const content = paragraph.runs
						.map((run) => run.text)
						.join("");
					const start = content.indexOf(comment.quote);
					if (
						start < 0 ||
						content.indexOf(comment.quote, start + 1) >= 0
					)
						throw new Error(
							"The quote must occur exactly once in the numbered paragraph. Inspect the document again.",
						);
					return {
						paragraph,
						paragraphIndex: (number as number) - 1,
						quote: comment.quote,
						start,
						end: start + comment.quote.length,
						text,
					};
				});
				const ids = new Set(
					(model.comments ?? []).map((comment) => comment.id),
				);
				let next = 0;
				const anchors: {
					id: string;
					paragraphIndex: number;
					quote: string;
					text: string;
				}[] = [];
				for (const addition of additions) {
					while (ids.has(String(next))) next++;
					const id = String(next++);
					ids.add(id);
					anchors.push({
						id,
						paragraphIndex: addition.paragraphIndex,
						quote: addition.quote,
						text: addition.text,
					});
					model.comments ??= [];
					model.comments.push({
						id,
						text: addition.text,
						author: AUTHOR,
						date: new Date().toISOString(),
					});
					let cursor = 0;
					addition.paragraph.runs = addition.paragraph.runs.flatMap(
						(run) => {
							const start = cursor;
							cursor += run.text.length;
							if (
								cursor <= addition.start ||
								start >= addition.end ||
								!run.text.length
							)
								return [run];
							const from = Math.max(0, addition.start - start);
							const to = Math.min(
								run.text.length,
								addition.end - start,
							);
							return [
								...(from
									? [
											{
												...run,
												text: run.text.slice(0, from),
											},
										]
									: []),
								{
									...run,
									text: run.text.slice(from, to),
									commentIds: [...(run.commentIds ?? []), id],
								},
								...(to < run.text.length
									? [{ ...run, text: run.text.slice(to) }]
									: []),
							];
						},
					);
				}
				const output = await saveDocx(model);
				const reopened = await loadDocx(output);
				const reopenedParagraphs = paragraphsOf(reopened.model);
				for (const anchor of anchors) {
					const anchoredText = reopenedParagraphs[
						anchor.paragraphIndex
					]?.runs
						.filter((run) => run.commentIds?.includes(anchor.id))
						.map((run) => run.text)
						.join("");
					if (
						anchoredText !== anchor.quote ||
						!reopened.model.comments?.some(
							(comment) =>
								comment.id === anchor.id &&
								comment.author === AUTHOR &&
								comment.text === anchor.text,
						)
					)
						throw new Error(
							"Could not verify the saved Word comments.",
						);
				}
				return output;
			},
		};
	}
	const {
		loadPresentation,
		extractSlideText,
		manageComments,
		saveDeckBytes,
	} = await import("ooxml-core/pptx/automation");
	const { pptxData } = await loadPresentation("document.pptx", {
		filesystem: {
			readFile: async () => bytes,
			writeFile: async () => {
				throw new Error("Document review saves through Room Files.");
			},
		},
	});
	return {
		total: pptxData.slides.length,
		inspect: (offset, limit) =>
			pptxData.slides
				.slice(offset - 1, offset - 1 + limit)
				.map((slide, index) => {
					const text = extractSlideText(slide);
					return {
						slideNumber: offset + index,
						text: text.slice(0, PREVIEW_CHARACTERS),
						truncated: text.length > PREVIEW_CHARACTERS,
					};
				}),
		addComments: async (comments) => {
			if (pptxData.modifyVerifier)
				throw new Error(
					"Comments on write-protected presentations are unsupported.",
				);
			const additions = comments.map((comment) => {
				const text = commentText(comment);
				const number = comment.slideNumber;
				if (
					typeof number !== "number" ||
					!Number.isInteger(number) ||
					!pptxData.slides[number - 1] ||
					comment.paragraphNumber !== undefined ||
					comment.quote !== undefined
				)
					throw new Error(
						"PowerPoint comments need a valid slideNumber.",
					);
				return { text, slideIndex: number - 1 };
			});
			for (const addition of additions)
				manageComments(
					{ pptxData },
					{ action: "add", ...addition, author: AUTHOR },
				);
			const output = await saveDeckBytes({ pptxData }, bytes);
			const reopened = await loadPresentation("reviewed.pptx", {
				filesystem: {
					readFile: async () => output,
					writeFile: async () => {},
				},
			});
			const saved = manageComments(reopened, {
				action: "list",
				includeResolved: true,
			}).result.comments;
			for (const addition of additions) {
				if (
					!saved?.some(
						(comment) =>
							comment.slideIndex === addition.slideIndex &&
							comment.text === addition.text &&
							comment.author === AUTHOR,
					)
				)
					throw new Error(
						"Could not verify the saved slide comments.",
					);
			}
			return output;
		},
	};
};
