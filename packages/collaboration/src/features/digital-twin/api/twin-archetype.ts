// the ids are stored on the server; keep in step with PersonaArchetype.java
export const TWIN_ARCHETYPES = [
	{ id: "chief_of_staff", label: "Chief of Staff" },
	{ id: "operations_leader", label: "Operations Leader" },
	{ id: "offering_leader", label: "Offering Leader" },
	{ id: "product_leader", label: "Product Leader" },
	{ id: "industry_leader", label: "Industry Leader" },
	{ id: "sector_leader", label: "Sector Leader" },
	{ id: "talent_leader", label: "Talent Leader" },
	{ id: "sales_excellence", label: "Sales Excellence" },
	{ id: "marketing_leader", label: "Marketing Leader" },
	{ id: "growth_leader", label: "Growth Leader" },
] as const;

export type TwinArchetype = (typeof TWIN_ARCHETYPES)[number]["id"];

/** What a form holds for a persona with no archetype: a select item cannot have an empty value. */
export const ARCHETYPE_NONE = "none";
export type TwinArchetypeChoice = TwinArchetype | typeof ARCHETYPE_NONE;

export const TWIN_ARCHETYPE_IDS = TWIN_ARCHETYPES.map(
	(archetype) => archetype.id,
) as [TwinArchetype, ...TwinArchetype[]];

/** The archetype a server value names, or undefined for none or one this build does not know. */
export function toArchetype(value: unknown): TwinArchetype | undefined {
	return TWIN_ARCHETYPES.find((archetype) => archetype.id === value)?.id;
}

export const toArchetypeChoice = (value: unknown): TwinArchetypeChoice =>
	toArchetype(value) ?? ARCHETYPE_NONE;

export function archetypeLabel(id: TwinArchetype): string {
	return (
		TWIN_ARCHETYPES.find((archetype) => archetype.id === id)?.label ?? id
	);
}
