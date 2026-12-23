import { describe, expect, it } from "vitest";
import {
	resourceKey,
	toPickedEngine,
	toPickedProject,
	toPickedResource,
} from "./picked-resource";

describe("toPickedEngine and toPickedProject", () => {
	it("read a picked engine and project as the sides of a permission", () => {
		const model = toPickedEngine({
			engine_id: "model1",
			engine_name: "orders_model",
			engine_display_name: "Orders Model",
			engine_type: "MODEL",
			engine_subtype: "OPEN_AI",
		});
		const agent = toPickedProject({
			project_id: "model1",
			project_name: "orders_agent",
			project_type: "WORKSPACE",
		});

		expect(model).toEqual({
			resourceType: "ENGINE",
			id: "model1",
			type: "MODEL",
			subtype: "OPEN_AI",
			name: "Orders Model",
		});
		expect(agent).toEqual({
			resourceType: "PROJECT",
			id: "model1",
			type: "PROJECT",
			subtype: "WORKSPACE",
			name: "orders_agent",
		});
		expect(model && resourceKey(model)).not.toBe(resourceKey(agent));
	});
});

describe("toPickedResource", () => {
	it("reads a page's own engine or project as a side of a permission", () => {
		expect(
			toPickedResource("PROJECT", "agent1", "WORKSPACE", "Orders Agent"),
		).toEqual({
			resourceType: "PROJECT",
			id: "agent1",
			type: "PROJECT",
			subtype: "WORKSPACE",
			name: "Orders Agent",
		});
		expect(
			toPickedResource("ENGINE", "model1", "MODEL", "Orders Model"),
		).toEqual({
			resourceType: "ENGINE",
			id: "model1",
			type: "MODEL",
			subtype: null,
			name: "Orders Model",
		});
	});

	it("reads nothing for a catalog type a permission does not name", () => {
		expect(
			toPickedResource("ENGINE", "x1", "NOT_A_TYPE", "Orders"),
		).toBeNull();
	});
});
