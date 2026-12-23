import { screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	type EchartVisualizationBlockDef,
	VisualizationBlock,
} from "../../components/block-defaults/echart-visualization-block";
import { useBlock, useBlocks } from "../../hooks";
import * as useFrameHook from "../../hooks/useFrame";
import { ActionMessages } from "../../store";
import { render, renderHook } from "../utils";

const chartEvents: {
	current: {
		brushselected?: (params: unknown) => void;
		brushend?: (params: unknown) => void;
		contextmenu?: (params: unknown) => void;
	} | null;
} = { current: null };

const chartOption: {
	current: { xAxis?: { data?: unknown[] } } | null;
} = { current: null };

vi.mock("echarts-for-react", () => ({
	default: ({
		option,
		onEvents,
	}: {
		option?: { xAxis?: { data?: unknown[] } };
		onEvents?: {
			brushselected?: (params: unknown) => void;
			brushend?: (params: unknown) => void;
			contextmenu?: (params: unknown) => void;
		};
	}) => {
		chartOption.current = option ?? null;
		chartEvents.current = onEvents ?? null;
		return <div data-testid="echarts-mock" />;
	},
}));

const mockBarChartBlocks = {
	barChart: {
		id: "barChart",
		widget: "e-chart",
		data: {
			variation: "echart-bar-graph",
			frame: { name: "test-frame" },
			style: { width: "450px", height: "350px" },
			option: {
				xAxis: {
					type: "category",
					data: ["Item A", "Item B", "Item C"],
				},
				yAxis: { type: "value" },
				series: [{ name: "Sales", type: "bar", data: [120, 200, 150] }],
				tooltip: { trigger: "axis" },
				legend: { show: true },
				_state: {
					fields: {
						xAxis: ["Item"],
						yAxis: ["Sales"],
						tooltip: ["Category"],
					},
				},
			},
			show: "true",
		},
		listeners: {},
		slots: {},
	},

	barChartString: {
		id: "barChartString",
		widget: "e-chart",
		data: {
			variation: "echart-bar-graph",
			frame: { name: "test-frame" },
			style: { width: "400px", height: "300px" },
			option: JSON.stringify({
				xAxis: { type: "category", data: ["Q1", "Q2", "Q3", "Q4"] },
				yAxis: { type: "value" },
				series: [
					{
						name: "Revenue",
						type: "bar",
						data: [1000, 1200, 800, 1500],
					},
				],
			}),
			show: "true",
		},
		listeners: {},
		slots: {},
	},

	barChartMultipleSeries: {
		id: "barChartMultipleSeries",
		widget: "e-chart",
		data: {
			variation: "echart-bar-graph",
			frame: { name: "test-frame" },
			style: { width: "500px", height: "400px" },
			option: {
				xAxis: { type: "category", data: ["Jan", "Feb", "Mar", "Apr"] },
				yAxis: { type: "value" },
				series: [
					{ name: "Sales", type: "bar", data: [120, 200, 150, 180] },
					{ name: "Profit", type: "bar", data: [30, 50, 40, 60] },
				],
				tooltip: { trigger: "axis" },
				legend: { show: true },
				_state: {
					fields: {
						xAxis: ["Month"],
						yAxis: ["Sales", "Profit"],
						tooltip: ["Category"],
					},
				},
			},
			show: "true",
		},
		listeners: {},
		slots: {},
	},

	barChartHorizontal: {
		id: "barChartHorizontal",
		widget: "e-chart",
		data: {
			variation: "echart-bar-graph",
			frame: { name: "test-frame" },
			style: { width: "450px", height: "350px" },
			option: {
				xAxis: { type: "value" },
				yAxis: {
					type: "category",
					data: ["Team A", "Team B", "Team C"],
				},
				series: [{ name: "Score", type: "bar", data: [85, 92, 78] }],
				tooltip: { trigger: "axis" },
				legend: { show: true },
				_state: {
					fields: {
						xAxis: ["Score"],
						yAxis: ["Team"],
						tooltip: ["Category"],
					},
				},
			},
			show: "true",
		},
		listeners: {},
		slots: {},
	},

	barChartNoOption: {
		id: "barChartNoOption",
		widget: "e-chart",
		data: {
			variation: "echart-bar-graph",
			frame: { name: "test-frame" },
			style: { width: "400px", height: "300px" },
			option: null,
			show: "true",
		},
		listeners: {},
		slots: {},
	},

	barChartInvalidJson: {
		id: "barChartInvalidJson",
		widget: "e-chart",
		data: {
			variation: "echart-bar-graph",
			frame: { name: "test-frame" },
			style: { width: "400px", height: "300px" },
			option: "{invalid json}",
			show: "true",
		},
		listeners: {},
		slots: {},
	},
};

const blockIds = {
	barChart: "barChart",
	barChartString: "barChartString",
	barChartMultipleSeries: "barChartMultipleSeries",
	barChartHorizontal: "barChartHorizontal",
	barChartNoOption: "barChartNoOption",
	barChartInvalidJson: "barChartInvalidJson",
};

describe("BarChart Block Component", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	beforeEach(() => {
		Object.defineProperties(HTMLElement.prototype, {
			clientWidth: {
				configurable: true,
				value: 800,
			},
			clientHeight: {
				configurable: true,
				value: 600,
			},
		});
	});

	it("should use useBlock hook", async () => {
		const { result } = renderHook(
			() => useBlock<EchartVisualizationBlockDef>(blockIds.barChart),
			{
				blocks: mockBarChartBlocks,
				renderEngineId: blockIds.barChart,
			},
		);

		await waitFor(() => {
			expect(result.current).toBeDefined();
			expect(result.current.data.variation).toBe("echart-bar-graph");
		});
	});

	it("should render Bar chart correctly", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChart} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		const barChart = container.querySelector(
			`[data-block='${blockIds.barChart}']`,
		);
		expect(barChart).toBeInTheDocument();
	});

	it("should render Bar chart with string option correctly", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChartString} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		const barChart = container.querySelector(
			`[data-block='${blockIds.barChartString}']`,
		);
		expect(barChart).toBeInTheDocument();
	});

	it("should render Bar chart with multiple series correctly", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChartMultipleSeries} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		const barChart = container.querySelector(
			`[data-block='${blockIds.barChartMultipleSeries}']`,
		);
		expect(barChart).toBeInTheDocument();
	});

	it("should render horizontal Bar chart correctly", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChartHorizontal} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		const barChart = container.querySelector(
			`[data-block='${blockIds.barChartHorizontal}']`,
		);
		expect(barChart).toBeInTheDocument();
	});

	it("should show 'Add JSON' message when no option is provided", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChartNoOption} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		expect(
			screen.getByText("Add JSON to render your visualization"),
		).toBeInTheDocument();
		const barChart = container.querySelector(
			`[data-block='${blockIds.barChartNoOption}']`,
		);
		expect(barChart).toBeInTheDocument();
	});

	it("should have correct chart data structure for single series", () => {
		expect(mockBarChartBlocks.barChart.data.option.series[0].type).toBe(
			"bar",
		);
		expect(mockBarChartBlocks.barChart.data.option.series[0].name).toBe(
			"Sales",
		);
		expect(mockBarChartBlocks.barChart.data.option.series[0].data).toEqual([
			120, 200, 150,
		]);
		expect(mockBarChartBlocks.barChart.data.option.xAxis.data).toEqual([
			"Item A",
			"Item B",
			"Item C",
		]);
	});

	it("should have correct chart data structure for multiple series", () => {
		const multiSeries =
			mockBarChartBlocks.barChartMultipleSeries.data.option;
		expect(multiSeries.series).toHaveLength(2);
		expect(multiSeries.series[0].type).toBe("bar");
		expect(multiSeries.series[1].type).toBe("bar");
		expect(multiSeries.series[0].name).toBe("Sales");
		expect(multiSeries.series[1].name).toBe("Profit");
		expect(multiSeries.series[0].data).toEqual([120, 200, 150, 180]);
		expect(multiSeries.series[1].data).toEqual([30, 50, 40, 60]);
	});

	it("should have correct chart configuration", () => {
		const { result } = renderHook(
			() => useBlock<EchartVisualizationBlockDef>(blockIds.barChart),
			{
				blocks: mockBarChartBlocks,
				renderEngineId: blockIds.barChart,
			},
		);

		const option = result.current.data.option as Record<string, unknown>;
		expect(option.tooltip).toEqual({ trigger: "axis" });
		expect(option.legend).toEqual({ show: true });
		expect((option._state as Record<string, unknown>).fields).toEqual({
			xAxis: ["Item"],
			yAxis: ["Sales"],
			tooltip: ["Category"],
		});
	});

	it("should handle horizontal bar chart configuration", () => {
		const horizontalChart =
			mockBarChartBlocks.barChartHorizontal.data.option;
		expect(horizontalChart.xAxis.type).toBe("value");
		expect(horizontalChart.yAxis.type).toBe("category");
		expect(horizontalChart.yAxis.data).toEqual([
			"Team A",
			"Team B",
			"Team C",
		]);
		expect(horizontalChart.series[0].data).toEqual([85, 92, 78]);
	});

	it("should handle chart styling correctly", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChart} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		const barChart = container.querySelector(
			`[data-block='${blockIds.barChart}']`,
		);
		expect(barChart).toHaveStyle({
			width: "450px",
			height: "350px",
		});
	});

	it("should handle different chart sizes correctly", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChartMultipleSeries} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		const barChart = container.querySelector(
			`[data-block='${blockIds.barChartMultipleSeries}']`,
		);
		expect(barChart).toHaveStyle({
			width: "500px",
			height: "400px",
		});
	});

	it("should show an error message for invalid JSON string", () => {
		const { container } = render(
			<VisualizationBlock id={blockIds.barChartInvalidJson} />,
			{
				blocks: mockBarChartBlocks,
			},
		);

		expect(
			screen.getByText("There was an issue parsing your JSON."),
		).toBeInTheDocument();
		const barChart = container.querySelector(
			`[data-block='${blockIds.barChartInvalidJson}']`,
		);
		expect(barChart).toBeInTheDocument();
	});

	it("keeps the parse error after a nonempty frame would rewrite the option", async () => {
		vi.spyOn(useFrameHook, "useFrame").mockReturnValue({
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [
					["A", 1],
					["B", 2],
				],
			},
			count: 2,
			error: undefined,
			filter: vi.fn().mockResolvedValue(true),
			unfilter: vi.fn().mockResolvedValue(true),
		});

		const blocks = {
			...mockBarChartBlocks,
			barChartInvalidJson: {
				...mockBarChartBlocks.barChartInvalidJson,
				data: {
					...mockBarChartBlocks.barChartInvalidJson.data,
					option: "{invalid json}",
				},
			},
		};

		const { result } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChartInvalidJson,
		});

		expect(
			screen.getByText("There was an issue parsing your JSON."),
		).toBeInTheDocument();

		await vi.advanceTimersByTimeAsync(400);

		await waitFor(() => {
			expect(
				screen.getByText("There was an issue parsing your JSON."),
			).toBeInTheDocument();
		});
		expect(
			result.current.getBlock(blockIds.barChartInvalidJson)?.data.option,
		).toBe("{invalid json}");
	});

	it("does not let a queued frame write replace newer invalid JSON", async () => {
		vi.spyOn(useFrameHook, "useFrame").mockReturnValue({
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [
					["A", 1],
					["B", 2],
				],
			},
			count: 2,
			error: undefined,
			filter: vi.fn().mockResolvedValue(true),
			unfilter: vi.fn().mockResolvedValue(true),
		});

		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					option: {
						...mockBarChartBlocks.barChart.data.option,
					},
				},
			},
		};

		const { result } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		void result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "option",
				value: "{invalid json}",
			},
		});

		await waitFor(() => {
			expect(
				screen.getByText("There was an issue parsing your JSON."),
			).toBeInTheDocument();
		});

		await vi.advanceTimersByTimeAsync(400);

		await waitFor(() => {
			expect(
				screen.getByText("There was an issue parsing your JSON."),
			).toBeInTheDocument();
		});
		expect(result.current.getBlock(blockIds.barChart)?.data.option).toBe(
			"{invalid json}",
		);
	});

	it("does not let a queued frame write replace a newer option binding", async () => {
		vi.spyOn(useFrameHook, "useFrame").mockReturnValue({
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [
					["A", 1],
					["B", 2],
				],
			},
			count: 2,
			error: undefined,
			filter: vi.fn().mockResolvedValue(true),
			unfilter: vi.fn().mockResolvedValue(true),
		});

		const option = {
			...mockBarChartBlocks.barChart.data.option,
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					option,
				},
			},
		};

		const { result, unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		await result.current.dispatch({
			message: ActionMessages.ADD_VARIABLE,
			payload: {
				id: "chartOption",
				type: "JSON",
				value: JSON.stringify(option),
			},
		});
		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "option",
				value: "{{chartOption}}",
			},
		});

		await vi.advanceTimersByTimeAsync(400);

		expect(result.current.getBlock(blockIds.barChart)?.data.option).toBe(
			"{{chartOption}}",
		);
		unmount();
	});

	it("does not let a queued frame write replace a newer nested option edit", async () => {
		vi.spyOn(useFrameHook, "useFrame").mockReturnValue({
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [
					["A", 1],
					["B", 2],
				],
			},
			count: 2,
			error: undefined,
			filter: vi.fn().mockResolvedValue(true),
			unfilter: vi.fn().mockResolvedValue(true),
		});

		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					option: {
						...mockBarChartBlocks.barChart.data.option,
					},
				},
			},
		};

		const { result, unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "option.legend.show",
				value: false,
			},
		});

		await vi.advanceTimersByTimeAsync(400);

		const storedOption = result.current.getBlock(blockIds.barChart)?.data
			.option as { legend?: { show?: boolean } } | undefined;
		expect(storedOption?.legend?.show).toBe(false);
		unmount();
	});

	it("does not let a queued frame write replace a binding whose value became invalid", async () => {
		const frame = {
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [] as unknown[][],
			},
			count: 0,
			error: undefined,
			filter: vi.fn().mockResolvedValue(true),
			unfilter: vi.fn().mockResolvedValue(true),
		};
		vi.spyOn(useFrameHook, "useFrame").mockImplementation(() => frame);

		const option = {
			...mockBarChartBlocks.barChart.data.option,
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					style: { width: "400px", height: "300px" },
					option,
				},
			},
		};

		const { result, unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		await result.current.dispatch({
			message: ActionMessages.ADD_VARIABLE,
			payload: {
				id: "chartOption",
				type: "JSON",
				value: JSON.stringify(option),
			},
		});
		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "option",
				value: "{{chartOption}}",
			},
		});

		frame.data.values = [
			["A", 1],
			["B", 2],
		];
		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "style.width",
				value: "401px",
			},
		});

		await result.current.dispatch({
			message: ActionMessages.EDIT_VARIABLE,
			payload: {
				id: "chartOption",
				from: {
					id: "chartOption",
					type: "JSON",
					value: JSON.stringify(option),
				},
				to: {
					type: "string",
					value: "{invalid json}",
				},
			},
		});

		await waitFor(() => {
			expect(
				screen.getByText("There was an issue parsing your JSON."),
			).toBeInTheDocument();
		});

		await vi.advanceTimersByTimeAsync(400);

		await waitFor(() => {
			expect(
				screen.getByText("There was an issue parsing your JSON."),
			).toBeInTheDocument();
		});
		expect(result.current.getBlock(blockIds.barChart)?.data.option).toBe(
			"{{chartOption}}",
		);
		unmount();
	});

	it("does not let a queued frame write replace a nested option binding", async () => {
		const frame = {
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [] as unknown[][],
			},
			count: 0,
			error: undefined,
			filter: vi.fn().mockResolvedValue(true),
			unfilter: vi.fn().mockResolvedValue(true),
		};
		vi.spyOn(useFrameHook, "useFrame").mockImplementation(() => frame);

		const option = {
			...mockBarChartBlocks.barChart.data.option,
			title: { text: "{{chartTitle}}" },
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					style: { width: "400px", height: "300px" },
					option,
				},
			},
		};

		const { result, unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		await result.current.dispatch({
			message: ActionMessages.ADD_VARIABLE,
			payload: {
				id: "chartTitle",
				type: "string",
				value: "Before",
			},
		});

		frame.data.values = [
			["A", 1],
			["B", 2],
		];
		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "style.width",
				value: "401px",
			},
		});

		await result.current.dispatch({
			message: ActionMessages.EDIT_VARIABLE,
			payload: {
				id: "chartTitle",
				from: {
					id: "chartTitle",
					type: "string",
					value: "Before",
				},
				to: {
					type: "string",
					value: "After",
				},
			},
		});

		await vi.advanceTimersByTimeAsync(400);

		const storedOption = result.current.getBlock(blockIds.barChart)?.data
			.option as { title?: { text?: string } } | undefined;
		expect(storedOption?.title?.text).toBe("{{chartTitle}}");
		unmount();
	});

	it("filters brushed bars from the plotted axis after a nested binding change", async () => {
		const filter = vi.fn().mockResolvedValue(true);
		const frame = {
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [] as unknown[][],
			},
			count: 0,
			error: undefined,
			filter,
			unfilter: vi.fn().mockResolvedValue(true),
		};
		vi.spyOn(useFrameHook, "useFrame").mockImplementation(() => frame);

		const option = {
			...mockBarChartBlocks.barChart.data.option,
			title: { text: "{{chartTitle}}" },
			xAxis: {
				type: "category",
				name: "Item",
				pixelvalue: ["Item"],
				data: [98, 99],
			},
			yAxis: { type: "value", name: ["Sales"] },
			series: [{ name: "Sales", type: "bar", data: [1, 2] }],
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					style: { width: "400px", height: "300px" },
					option,
				},
			},
		};

		const { result, unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		await result.current.dispatch({
			message: ActionMessages.ADD_VARIABLE,
			payload: {
				id: "chartTitle",
				type: "string",
				value: "Before",
			},
		});

		frame.data.values = [
			[1, 10],
			[2, 20],
		];
		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "style.width",
				value: "401px",
			},
		});

		await result.current.dispatch({
			message: ActionMessages.EDIT_VARIABLE,
			payload: {
				id: "chartTitle",
				from: {
					id: "chartTitle",
					type: "string",
					value: "Before",
				},
				to: {
					type: "string",
					value: "After",
				},
			},
		});

		await vi.advanceTimersByTimeAsync(400);

		chartEvents.current?.brushselected?.({
			batch: [{ selected: [{ dataIndex: [0] }] }],
		});
		chartEvents.current?.brushend?.({ batch: [] });

		expect(filter).toHaveBeenCalledWith("SetFrameFilter(Item==[1])");
		const storedOption = result.current.getBlock(blockIds.barChart)?.data
			.option as { title?: { text?: string } } | undefined;
		expect(storedOption?.title?.text).toBe("{{chartTitle}}");
		unmount();
	});

	it("filters brushed and right-clicked bars from the original frame values", async () => {
		const filter = vi.fn().mockResolvedValue(true);
		vi.spyOn(useFrameHook, "useFrame").mockReturnValue({
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [
					[1.234, 10],
					["Widget A", 20],
				],
			},
			count: 2,
			error: undefined,
			filter,
			unfilter: vi.fn().mockResolvedValue(true),
		});

		const option = {
			...mockBarChartBlocks.barChart.data.option,
			customSettings: { toolsUpdated: true },
			xAxis: {
				type: "category",
				name: "Item",
				pixelvalue: ["Item"],
				data: [1.234, "Widget A"],
			},
			yAxis: { type: "value", name: ["Sales"] },
			series: [{ name: "Sales", type: "bar", data: [10, 20] }],
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					option,
				},
			},
		};

		const { unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		chartEvents.current?.brushselected?.({
			batch: [{ selected: [{ dataIndex: [0] }] }],
		});
		chartEvents.current?.brushend?.({ batch: [] });
		expect(filter).toHaveBeenCalledWith("SetFrameFilter(Item==[1.234])");

		expect(() =>
			chartEvents.current?.contextmenu?.({
				data: {},
				dataIndex: 1,
				event: {
					event: {
						clientX: 0,
						clientY: 0,
						preventDefault: vi.fn(),
					},
				},
			}),
		).not.toThrow();
		unmount();
	});

	it("filters from the displayed stored category while a frame reload is pending", async () => {
		const filter = vi.fn().mockResolvedValue(true);
		const frame = {
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [[20, 2]] as unknown[][],
			},
			count: 1,
			error: undefined,
			filter,
			unfilter: vi.fn().mockResolvedValue(true),
		};
		vi.spyOn(useFrameHook, "useFrame").mockImplementation(() => frame);

		const option = {
			...mockBarChartBlocks.barChart.data.option,
			customSettings: { toolsUpdated: true },
			xAxis: {
				type: "category",
				name: "Item",
				pixelvalue: ["Item"],
				data: [10],
			},
			yAxis: { type: "value", name: ["Sales"] },
			series: [{ name: "Sales", type: "bar", data: [1] }],
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					option,
				},
			},
		};

		const { result, unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		expect(chartOption.current?.xAxis?.data?.[0]).toBe(20);

		frame.isLoading = true;
		await result.current.dispatch({
			message: ActionMessages.SET_BLOCK_DATA,
			payload: {
				id: blockIds.barChart,
				path: "style.width",
				value: "401px",
			},
		});

		expect(chartOption.current?.xAxis?.data?.[0]).toBe(10);

		chartEvents.current?.brushselected?.({
			batch: [{ selected: [{ dataIndex: [0] }] }],
		});
		chartEvents.current?.brushend?.({ batch: [] });
		expect(filter).toHaveBeenCalledWith("SetFrameFilter(Item==[10])");

		chartEvents.current?.contextmenu?.({
			data: {},
			dataIndex: 0,
			event: {
				event: {
					clientX: 0,
					clientY: 0,
					preventDefault: vi.fn(),
				},
			},
		});
		await waitFor(() => {
			expect(
				screen.getByRole("menuitem", { name: "Filter Item ==10" }),
			).toBeInTheDocument();
		});
		expect(
			screen.queryByRole("menuitem", { name: "Filter Item ==20" }),
		).not.toBeInTheDocument();
		unmount();
	});

	it("clears a brush selection when no series is selected", async () => {
		const filter = vi.fn().mockResolvedValue(true);
		vi.spyOn(useFrameHook, "useFrame").mockReturnValue({
			isLoading: false,
			data: {
				headers: ["Item", "Sales"],
				values: [[10, 1]],
			},
			count: 1,
			error: undefined,
			filter,
			unfilter: vi.fn().mockResolvedValue(true),
		});

		const option = {
			...mockBarChartBlocks.barChart.data.option,
			customSettings: { toolsUpdated: true },
			xAxis: {
				type: "category",
				name: "Item",
				pixelvalue: ["Item"],
				data: [10],
			},
			yAxis: { type: "value", name: ["Sales"] },
			series: [{ name: "Sales", type: "bar", data: [1] }],
		};
		const blocks = {
			barChart: {
				...mockBarChartBlocks.barChart,
				data: {
					...mockBarChartBlocks.barChart.data,
					option,
				},
			},
		};

		const { unmount } = renderHook(() => useBlocks().state, {
			blocks,
			renderEngineId: blockIds.barChart,
		});

		chartEvents.current?.brushselected?.({
			batch: [{ selected: [{ dataIndex: [0] }] }],
		});
		expect(() =>
			chartEvents.current?.brushselected?.({
				batch: [{ selected: [] }],
			}),
		).not.toThrow();
		chartEvents.current?.brushend?.({ batch: [] });
		expect(filter).toHaveBeenCalledWith("SetFrameFilter(Item==[])");
		unmount();
	});

	it("should handle string option parsing correctly", () => {
		const stringOption = mockBarChartBlocks.barChartString.data.option;
		const parsedOption = JSON.parse(stringOption as string);

		expect(parsedOption.series[0].type).toBe("bar");
		expect(parsedOption.series[0].name).toBe("Revenue");
		expect(parsedOption.series[0].data).toEqual([1000, 1200, 800, 1500]);
		expect(parsedOption.xAxis.data).toEqual(["Q1", "Q2", "Q3", "Q4"]);
	});

	it("should have correct axis configuration for vertical bars", () => {
		const verticalChart = mockBarChartBlocks.barChart.data.option;
		expect(verticalChart.xAxis.type).toBe("category");
		expect(verticalChart.yAxis.type).toBe("value");
	});

	it("should validate chart state fields", () => {
		const chartState =
			mockBarChartBlocks.barChartMultipleSeries.data.option._state;
		expect(chartState.fields.xAxis).toEqual(["Month"]);
		expect(chartState.fields.yAxis).toEqual(["Sales", "Profit"]);
		expect(chartState.fields.tooltip).toEqual(["Category"]);
	});
});
