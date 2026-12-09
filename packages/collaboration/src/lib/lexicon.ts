// Working labels pending outside validation; rename here, not at call sites.
// Since 2026-12 the words and the code are crossed: "Digital Twin" is only the signed-in person's own AI,
// a "persona" is an agent they share (the code's `twin`), and "Your Style" is how they write and decide
// (the code's `persona`).
export const lexicon = {
	// The browser tab's name is the <title> in index.html, which cannot read this: change both.
	app: "D.Work",
	twin: "Digital Twin",
	personas: "Personas",
	style: "Your Style",
	today: "Today",
	doToday: "When you're ready",
	everything: "See everything",
	chats: "Chats",
	twinChats: "Digital Twin Chats",
	settings: "Settings",
	search: "Search",
} as const;
