import { act, render } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FileViewControls } from "../../types/file-view.types";
import { FilePptxView } from "./file-pptx-view";

const viewer = vi.hoisted(() => ({
	props: null as null | Record<string, unknown>,
}));
const saveFile = vi.hoisted(() => vi.fn());

vi.mock("pptx-react-viewer", async () => {
	const { forwardRef, useImperativeHandle } = await import("react");
	return {
		PowerPointViewer: forwardRef<unknown, Record<string, unknown>>(
			(props, ref) => {
				viewer.props = props;
				useImperativeHandle(ref, () => ({
					getContent: async () => new Uint8Array([1, 2, 3]),
				}));
				return null;
			},
		),
	};
});
vi.mock("pptx-react-viewer/i18n", () => ({ translationsEn: {} }));
vi.mock("pptx-react-viewer/styles", () => ({}));
vi.mock("@semoss/i18n", () => ({
	getI18n: () => undefined,
	useTranslation: () => ({ i18n: undefined }),
}));
vi.mock("./office/office-viewer-frame", () => ({
	OfficeViewerFrame: ({ children }: { children: ReactNode }) => children,
}));
vi.mock("../../hooks/use-office-file-commands", () => ({
	useOfficeFileCommands: () => undefined,
}));
vi.mock("../../hooks/use-file-panel", () => ({
	useFilePanel: () => ({
		gate: null,
		readGate: null,
		readOnly: false,
		access: { status: "ready" },
		isBusy: false,
		isDownloading: false,
		download: vi.fn(),
		save: saveFile,
		read: {
			status: "SUCCESS",
			data: "AQID",
			revision: 1,
			refresh: vi.fn(),
		},
	}),
}));

const config = {
	mode: { type: "APP" as const, app: "app-1" },
	name: "deck.pptx",
	path: "/deck.pptx",
};
const onControls = vi.fn<(controls: FileViewControls) => void>();
const lastControls = () => onControls.mock.lastCall?.[0];

const renderView = (selectOnly?: boolean) =>
	render(
		<FilePptxView
			config={{ ...config, selectOnly }}
			rename={vi.fn()}
			onControls={onControls}
		/>,
	);

const markDirty = () => {
	const onDirtyChange = viewer.props?.onDirtyChange as (d: boolean) => void;
	act(() => onDirtyChange(true));
};

/** Ask for a save the way the chrome button and the Ctrl+S shortcut both do. */
const requestSave = () =>
	act(async () => {
		lastControls()?.save?.();
		// Saving serializes the deck first, which takes a few async steps.
		await new Promise((resolve) => setTimeout(resolve, 0));
	});

describe("FilePptxView", () => {
	beforeEach(() => {
		viewer.props = null;
		onControls.mockClear();
		saveFile.mockClear();
	});

	it("keeps the editing chrome by default, and an edit marks the file dirty", () => {
		renderView();

		expect(viewer.props).toMatchObject({
			showToolbar: true,
			canEdit: true,
		});
		expect(viewer.props?.customization).not.toHaveProperty(
			"hiddenPanels",
			expect.arrayContaining(["inspector"]),
		);
		markDirty();
		expect(lastControls()?.isDirty).toBe(true);
	});

	it("saves the deck on a save request", async () => {
		renderView();
		markDirty();

		await requestSave();

		expect(saveFile).toHaveBeenCalledTimes(1);
	});

	it("hides the toolbar and properties pane but keeps slide navigation when select-only, and an edit never marks the file dirty", () => {
		renderView(true);

		expect(viewer.props).toMatchObject({
			showToolbar: false,
			canEdit: true,
		});
		expect(viewer.props?.showThumbnails).toBeUndefined();
		expect(viewer.props?.customization).toHaveProperty(
			"hiddenPanels",
			expect.arrayContaining(["inspector"]),
		);
		expect(viewer.props?.customization).not.toHaveProperty(
			"hiddenPanels",
			expect.arrayContaining(["slidesPane"]),
		);
		markDirty();
		expect(lastControls()).toMatchObject({
			isDirty: false,
			canSave: false,
		});
	});

	it("never saves a select-only deck, even on a save request", async () => {
		renderView(true);
		markDirty();

		await requestSave();

		expect(saveFile).not.toHaveBeenCalled();
	});
});
