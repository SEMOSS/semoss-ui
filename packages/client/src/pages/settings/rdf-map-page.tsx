import { useEffect, useState } from "react";
import { runPixel } from "@semoss/sdk/react";
import { Card, CardContent, CardHeader, CardTitle } from "@semoss/ui/card";
import { CodeEditor, type CodeEditorMonaco } from "@semoss/ui/code-editor";

/** Monaco language id for `RDF_Map.prop` property files. */
const RDF_MAP_LANGUAGE = "rdfmap";

/**
 * Registers the `rdfmap` tokenizer once. Token names are the standard scopes the shared SEMOSS
 * code theme colours (`comment`, `keyword`, `delimiter`, `string`), so the page needs no theme of
 * its own and follows light and dark with every other editor.
 */
const registerRdfMapLanguage = (monaco: CodeEditorMonaco) => {
	if (
		monaco.languages
			.getLanguages()
			.some((language) => language.id === RDF_MAP_LANGUAGE)
	) {
		return;
	}

	monaco.languages.register({ id: RDF_MAP_LANGUAGE });
	monaco.languages.setMonarchTokensProvider(RDF_MAP_LANGUAGE, {
		tokenizer: {
			root: [
				// Comments (# or !)
				[/^\s*[#!].*$/, "comment"],

				// Key-value pairs with whitespace (space or tab)
				[
					/^(\s*)([^\s#!][^\s]*)([ \t]+)(.+)$/,
					["", "keyword", "delimiter", "string"],
				],

				// Key without value
				[/^(\s*)([^\s#!][^\s]*)$/, ["", "keyword"]],

				// Property continuation lines (indented)
				[/^\s+.+$/, "string"],
			],
		},
	});
};

export const RDFMapPage = () => {
	const [code, setCode] = useState<string>("");

	useEffect(() => {
		const fetchRDFMap = async () => {
			const response = await runPixel<[string]>(`AdminGetRDFMap()`);
			setCode(response.pixelReturn[0].output || "");
		};
		fetchRDFMap();
	}, []);

	return (
		<Card className="mt-6 min-h-[480px] gap-0 py-0">
			<CardHeader className="bg-secondary border-b pt-4 !pb-[1px]">
				<CardTitle className="text-sm leading-none">
					RDF_Map.prop
				</CardTitle>
			</CardHeader>
			<CardContent className="px-0">
				<div className="h-[460px] w-full">
					<CodeEditor
						code={code}
						language={RDF_MAP_LANGUAGE}
						disabled
						beforeMount={registerRdfMapLanguage}
					/>
				</div>
			</CardContent>
		</Card>
	);
};
