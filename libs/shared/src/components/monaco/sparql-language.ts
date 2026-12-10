const SPARQL_KEYWORDS = [
	"SELECT",
	"CONSTRUCT",
	"DESCRIBE",
	"ASK",
	"WHERE",
	"PREFIX",
	"BASE",
	"FROM",
	"NAMED",
	"OPTIONAL",
	"GRAPH",
	"UNION",
	"FILTER",
	"ORDER",
	"BY",
	"GROUP",
	"HAVING",
	"LIMIT",
	"OFFSET",
	"DISTINCT",
	"REDUCED",
	"AS",
	"BIND",
	"VALUES",
	"SERVICE",
	"MINUS",
	"INSERT",
	"DELETE",
	"LOAD",
	"CLEAR",
	"DROP",
	"CREATE",
	"ADD",
	"MOVE",
	"COPY",
	"WITH",
	"USING",
	"NOT",
	"EXISTS",
	"IN",
	"true",
	"false",
	"a",
];

const SPARQL_FUNCTIONS = [
	"STR",
	"LANG",
	"DATATYPE",
	"IRI",
	"URI",
	"BNODE",
	"RAND",
	"ABS",
	"CEIL",
	"FLOOR",
	"ROUND",
	"STRLEN",
	"LCASE",
	"UCASE",
	"ENCODE_FOR_URI",
	"CONTAINS",
	"STRSTARTS",
	"STRENDS",
	"STRBEFORE",
	"STRAFTER",
	"SUBSTR",
	"REPLACE",
	"REGEX",
	"YEAR",
	"MONTH",
	"DAY",
	"HOURS",
	"MINUTES",
	"SECONDS",
	"TIMEZONE",
	"TZ",
	"NOW",
	"UUID",
	"STRUUID",
	"MD5",
	"SHA1",
	"SHA256",
	"SHA384",
	"SHA512",
	"COALESCE",
	"IF",
	"STRLANG",
	"STRDT",
	"SAMETERM",
	"ISIRI",
	"ISURI",
	"ISBLANK",
	"ISLITERAL",
	"ISNUMERIC",
	"BOUND",
	"CONCAT",
	"COUNT",
	"SUM",
	"MIN",
	"MAX",
	"AVG",
	"SAMPLE",
	"GROUP_CONCAT",
];

export const SPARQL_LANGUAGE_ID = "sparql";
/**
 * @deprecated SPARQL no longer has its own Monaco theme: every editor uses the one SEMOSS code
 * theme owned by `@semoss/ui/code-editor`. Both names resolve to it so callers still compile;
 * pass `theme` and `beforeMount` from `useCodeEditorTheme` and drop these.
 */
export const SPARQL_THEME_DARK = "semoss";
/** @deprecated See `SPARQL_THEME_DARK`. */
export const SPARQL_THEME_LIGHT = "semoss";

// biome-ignore lint/suspicious/noExplicitAny: monaco-editor types vary across consumers
export function registerSparqlLanguage(monaco: any): void {
	const languages = monaco.languages.getLanguages();
	const alreadyRegistered = languages.some(
		(l: { id: string }) => l.id === SPARQL_LANGUAGE_ID,
	);

	if (!alreadyRegistered) {
		monaco.languages.register({ id: SPARQL_LANGUAGE_ID });

		monaco.languages.setMonarchTokensProvider(SPARQL_LANGUAGE_ID, {
			keywords: SPARQL_KEYWORDS.map((k) => k.toUpperCase()),
			builtins: SPARQL_FUNCTIONS,
			tokenizer: {
				root: [
					[/#.*$/, "comment"],
					[/<[^>]*>/, "type.identifier"],
					[/[a-zA-Z_][\w-]*:[a-zA-Z_][\w-]*/, "type"],
					[/[?$][a-zA-Z_]\w*/, "variable"],
					[/"([^"\\]|\\.)*"/, "string"],
					[/'([^'\\]|\\.)*'/, "string"],
					[/[+-]?\d+(\.\d+)?([eE][+-]?\d+)?/, "number"],
					[
						/[a-zA-Z_]\w*/,
						{
							cases: {
								"@keywords": "keyword",
								"@builtins": "predefined",
								"@default": "identifier",
							},
						},
					],
					[/[{}()[\]]/, "delimiter"],
					[/[,;.]/, "delimiter"],
					[/[=!<>|+\-*/&^~]+/, "operator"],
				],
			},
		});

		monaco.languages.registerCompletionItemProvider(SPARQL_LANGUAGE_ID, {
			// biome-ignore lint/suspicious/noExplicitAny: monaco types
			provideCompletionItems: (model: any, position: any) => {
				const word = model.getWordUntilPosition(position);
				const range = {
					startLineNumber: position.lineNumber,
					endLineNumber: position.lineNumber,
					startColumn: word.startColumn,
					endColumn: word.endColumn,
				};
				const keywordSuggestions = SPARQL_KEYWORDS.map((kw) => ({
					label: kw,
					kind: monaco.languages.CompletionItemKind.Keyword,
					insertText: kw,
					range,
				}));
				const functionSuggestions = SPARQL_FUNCTIONS.map((fn) => ({
					label: fn,
					kind: monaco.languages.CompletionItemKind.Function,
					insertText: `${fn}()`,
					insertTextRules:
						monaco.languages.CompletionItemInsertTextRule
							.InsertAsSnippet,
					range,
				}));
				return {
					suggestions: [
						...keywordSuggestions,
						...functionSuggestions,
					],
				};
			},
		});
	}
}
