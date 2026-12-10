import { observer } from "mobx-react-lite";
import { useMemo, useState } from "react";
import {
	type Block,
	type BlockDef,
	type Paths,
	useBlocks,
} from "@semoss/renderer";
import {
	Accordion,
	AccordionContent,
	AccordionItem,
	AccordionTrigger,
} from "@semoss/ui/accordion";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";

interface SelectInputSettingsProps<D extends BlockDef = BlockDef> {
	id: string;
	path: Paths<Block<D>["data"], 4>;
}

export const FieldSettings = observer(
	<D extends BlockDef = BlockDef>({
		id,
		path: _path,
	}: SelectInputSettingsProps<D>) => {
		const { state } = useBlocks();
		const [expandedId, setExpandedId] = useState<string | null>(null);

		const block = useMemo(() => state.getBlock(id), [state, id]);
		const childrenIds: string[] = block?.slots?.children?.children ?? [];

		if (!block) {
			return (
				<p className="text-base font-normal">No block found for ID</p>
			);
		}

		const parseBoolean = (val: string) =>
			/^(true|1|yes)$/i.test(val.trim());

		const handleTextToggle = (
			childId: string,
			key: "required" | "disabled",
			nextValue: string,
		) => {
			const child = state.getBlock(childId);
			if (!child) {
				console.warn(`Child block not found: ${childId}`);
				return;
			}

			const next = parseBoolean(nextValue);

			if (!child.data || typeof child.data !== "object") {
				child.data = {};
			}

			try {
				child.data[key] = next;
			} catch {
				child.data = { ...(child.data || {}), [key]: next };
			}
		};

		return (
			<div className="mx-auto w-full max-w-[700px]">
				{childrenIds.length === 0 ? (
					<p className="text-muted-foreground text-base font-normal">
						No children found
					</p>
				) : (
					<Accordion
						value={expandedId ? [expandedId] : []}
						onValueChange={([val]) => setExpandedId(val ?? null)}
					>
						{childrenIds.map((childId) => {
							const child = state.getBlock(childId);
							const childData = child?.data || {};
							const requiredStr = String(!!childData.required);
							const disabledStr = String(!!childData.disabled);

							if (!child) {
								return (
									<AccordionItem
										key={childId}
										value={childId}
									>
										<AccordionTrigger>
											<span className="text-sm font-medium uppercase">
												{childId}
											</span>
										</AccordionTrigger>
										<AccordionContent />
									</AccordionItem>
								);
							}

							return (
								<AccordionItem key={childId} value={childId}>
									<AccordionTrigger>
										<span className="text-sm tracking-wide uppercase">
											{childId}
										</span>
									</AccordionTrigger>
									<AccordionContent>
										<div className="flex flex-col gap-1">
											<p className="text-muted-foreground text-sm font-normal">
												Required
											</p>
											<Select
												items={[
													{
														value: "true",
														label: "True",
													},
													{
														value: "false",
														label: "False",
													},
												]}
												value={requiredStr}
												onValueChange={(val) => {
													handleTextToggle(
														childId,
														"required",
														val,
													);
												}}
											>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="true">
														True
													</SelectItem>
													<SelectItem value="false">
														False
													</SelectItem>
												</SelectContent>
											</Select>

											<p className="text-muted-foreground text-sm font-normal">
												Disabled
											</p>
											<Select
												items={[
													{
														value: "true",
														label: "True",
													},
													{
														value: "false",
														label: "False",
													},
												]}
												value={disabledStr}
												onValueChange={(val) => {
													handleTextToggle(
														childId,
														"disabled",
														val,
													);
												}}
											>
												<SelectTrigger className="w-full">
													<SelectValue />
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="true">
														True
													</SelectItem>
													<SelectItem value="false">
														False
													</SelectItem>
												</SelectContent>
											</Select>
										</div>
									</AccordionContent>
								</AccordionItem>
							);
						})}
					</Accordion>
				)}
			</div>
		);
	},
);
