import {
	cleanup,
	fireEvent,
	render,
	screen,
	within,
} from "@testing-library/react";
import { afterAll, afterEach, beforeAll, expect, test, vi } from "vitest";
import "@testing-library/jest-dom";
import {
	type AccessPerson,
	searchForUser,
	type UserSearchResult,
} from "@semoss/sdk";
import { AddPeopleBar } from "./add-people-bar";

vi.mock("@semoss/sdk", async (importOriginal) => ({
	...(await importOriginal<typeof import("@semoss/sdk")>()),
	searchForUser: vi.fn(),
}));

const result = (id: string, name: string, type: string): UserSearchResult => ({
	id,
	name,
	type,
	email: `${id}@example.com`,
	username: null,
});

const EXISTING: UserSearchResult[] = [
	result("ann", "Ann Lee", "NATIVE"),
	result("bo", "Bo Chan", "MICROSOFT"),
	result("cy", "Cy Ray", "NATIVE"),
];

const toPerson = (item: UserSearchResult): AccessPerson => ({
	category: "USER",
	id: item.id,
	type: item.type ?? "",
	name: item.name,
	email: item.email,
});

// the results are a cmdk list, which scrolls to its choice and watches its size
const scrollIntoView = Element.prototype.scrollIntoView;
beforeAll(() => {
	Element.prototype.scrollIntoView = vi.fn();
	vi.stubGlobal(
		"ResizeObserver",
		class {
			observe() {}
			unobserve() {}
			disconnect() {}
		},
	);
});
afterAll(() => {
	vi.unstubAllGlobals();
	Element.prototype.scrollIntoView = scrollIntoView;
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

const renderBar = () => {
	const onAdd = vi.fn();
	render(
		<AddPeopleBar
			description="Find people to add."
			menuItems={[]}
			isDirectoryAvailable={false}
			isStaged={(person) => person.id === "cy"}
			onAdd={onAdd}
		/>,
	);
	return onAdd;
};

const openPicker = () =>
	fireEvent.click(
		screen.getByRole("combobox", {
			name: "Find people to add by name or email",
		}),
	);

test("adds the people picked, in the order they were picked", async () => {
	vi.mocked(searchForUser).mockResolvedValue(EXISTING);
	const onAdd = renderBar();

	openPicker();
	fireEvent.click(await screen.findByRole("option", { name: /Bo Chan/ }));
	fireEvent.click(screen.getByRole("option", { name: /Ann Lee/ }));

	expect(screen.getByRole("option", { name: /Cy Ray/ })).toHaveAttribute(
		"aria-disabled",
		"true",
	);
	expect(
		within(screen.getByRole("option", { name: /Cy Ray/ })).getByText(
			"In the List",
		),
	).toBeInTheDocument();
	expect(
		screen.getByRole("button", { name: "Remove Bo Chan" }),
	).toBeInTheDocument();

	fireEvent.click(screen.getByTestId("addPeopleBar-add-btn"));

	expect(onAdd).toHaveBeenCalledExactlyOnceWith([
		toPerson(EXISTING[1]),
		toPerson(EXISTING[0]),
	]);
	expect(
		screen.queryByRole("button", { name: "Remove Bo Chan" }),
	).not.toBeInTheDocument();
});

test("takes a person out again from their chip", async () => {
	vi.mocked(searchForUser).mockResolvedValue(EXISTING);
	const onAdd = renderBar();

	openPicker();
	fireEvent.click(await screen.findByRole("option", { name: /Ann Lee/ }));
	fireEvent.click(screen.getByRole("option", { name: /Bo Chan/ }));
	fireEvent.click(screen.getByRole("button", { name: "Remove Ann Lee" }));
	fireEvent.click(screen.getByTestId("addPeopleBar-add-btn"));

	expect(onAdd).toHaveBeenCalledExactlyOnceWith([toPerson(EXISTING[1])]);
});

test("asks for a person when Add is pressed with no one picked", () => {
	const onAdd = renderBar();

	fireEvent.click(screen.getByTestId("addPeopleBar-add-btn"));

	expect(screen.getByRole("alert")).toHaveTextContent(
		"Pick at least one person to add",
	);
	expect(onAdd).not.toHaveBeenCalled();
	expect(
		screen.getByRole("combobox", {
			name: "Find people to add by name or email",
		}),
	).toHaveAttribute("aria-invalid", "true");
});

test("reads no one until the picker opens", () => {
	renderBar();

	expect(searchForUser).not.toHaveBeenCalled();
});

test("folds the picks past eight into a button that shows them all", async () => {
	const many = Array.from({ length: 10 }, (_, index) =>
		result(`p${index}`, `Person ${index}`, "NATIVE"),
	);
	vi.mocked(searchForUser).mockResolvedValue(many);
	renderBar();

	openPicker();
	await screen.findByRole("option", { name: /Person 0/ });
	for (const item of many) {
		fireEvent.click(
			screen.getByRole("option", {
				name: new RegExp(`${item.name}(?!\\d)`),
			}),
		);
	}

	expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(7);
	fireEvent.click(screen.getByRole("button", { name: "+3 people" }));
	expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(
		10,
	);
	fireEvent.click(screen.getByRole("button", { name: "Show less" }));
	expect(screen.getAllByRole("button", { name: /^Remove / })).toHaveLength(7);
});
