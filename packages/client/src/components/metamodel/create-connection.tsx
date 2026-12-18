import { ArrowRight, Edit, Eye, Trash2 } from "lucide-react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { Field, FieldLabel } from "@semoss/ui/field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@semoss/ui/select";
import { P } from "@semoss/ui/typography";

type CustomNode = {
	id: string;
	type: string;
	data: {
		name: string;
		properties: {
			id: string;
			name: string;
			type: string;
		}[];
	};
	position: { x: number; y: number };
};

interface Conn {
	id?: string;
	parentTable: string;
	childTable: string;
}

interface ConnectionProps {
	open: boolean;
	onClose: () => void;
	nodes: CustomNode[];
	onCreateConnection: (params: Conn) => void;
	initialConnections?: Conn[];
	onEditConnection?: (updated: Conn) => void;
	onDeleteConnection?: (id: string) => void;
	isRdf?: boolean;
}

const EMPTY_CONNECTIONS: Conn[] = [];

const makeId = (c: Conn) =>
	`${c.parentTable}_${c.childTable}`.replace(/\s+/g, "_");

export const CreateConnection: React.FC<ConnectionProps> = ({
	open,
	onClose,
	nodes,
	onCreateConnection,
	initialConnections = EMPTY_CONNECTIONS,
	onEditConnection,
	onDeleteConnection,
	isRdf = false,
}) => {
	const tableOptions = useMemo(() => nodes.map((n) => n.data.name), [nodes]);
	// the Select shows a table by its name, so the root maps each value to a label
	const tableItems = useMemo(
		() => tableOptions.map((name) => ({ value: name, label: name })),
		[tableOptions],
	);

	const [parentTable, setParentTable] = useState("");
	const [childTable, setChildTable] = useState("");
	const [connections, setConnections] = useState<Conn[]>([]);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [error, setError] = useState<string>("");
	const [save, setSave] = useState(true);

	// Snapshot of connections at dialog open — used to diff on Save
	const snapshotRef = useRef<Conn[]>([]);
	const wasOpenRef = useRef(false);

	useEffect(() => {
		if (open && !wasOpenRef.current) {
			const normalized = initialConnections.map((c) => {
				const copy = { ...c };
				if (!copy.id) copy.id = makeId(copy);
				return copy;
			});
			snapshotRef.current = normalized;
			setConnections(normalized);
			setEditingId(null);
			setParentTable("");
			setChildTable("");
			setError("");
			setSave(true);
		}
		wasOpenRef.current = open;
	}, [open, initialConnections]);

	useEffect(() => {
		if (parentTable && !tableOptions.includes(parentTable)) {
			setParentTable("");
			setError("");
		}
		if (childTable && !tableOptions.includes(childTable)) {
			setChildTable("");
			setError("");
		}
	}, [parentTable, childTable, tableOptions]);

	const sanitizeForForm = (c: Conn) => {
		const sanitized: Conn = { ...c };
		const parentNode = nodes.find((n) => n.data.name === c.parentTable);
		if (!parentNode) {
			sanitized.parentTable = "";
		}
		const childNode = nodes.find((n) => n.data.name === c.childTable);
		if (!childNode) {
			sanitized.childTable = "";
		}
		return sanitized;
	};

	const isFormValid = Boolean(
		parentTable?.toString().trim() && childTable?.toString().trim(),
	);

	const handleStartEdit = (conn: Conn) => {
		const id = conn.id ?? makeId(conn);
		setEditingId(id);

		const sanitized = sanitizeForForm(conn);
		setParentTable(sanitized.parentTable || "");
		setChildTable(sanitized.childTable || "");
		setError("");
	};

	const normalize = (s: string) => s.trim().toLowerCase();

	const connectionExists = (
		pt: string,
		ct: string,
		ignoreId?: string | null,
	) => {
		const npt = normalize(pt);
		const nct = normalize(ct);
		return connections.some((c) => {
			const cid = c.id ?? makeId(c);
			if (ignoreId && cid === ignoreId) return false;
			return (
				normalize(c.parentTable) === npt &&
				normalize(c.childTable) === nct
			);
		});
	};

	const handleAdd = () => {
		setError("");
		if (!isFormValid) return;

		const pt = parentTable.trim();
		const ct = childTable.trim();

		if (editingId) {
			if (connectionExists(pt, ct, editingId)) {
				setError(
					"A connection with the same parent and child already exists.",
				);
				return;
			}
		} else {
			if (connectionExists(pt, ct, null)) {
				setError(
					"A connection with the same parent and child already exists.",
				);
				return;
			}
		}

		const idToUse =
			editingId ?? makeId({ parentTable: pt, childTable: ct });

		const newConn: Conn = {
			id: idToUse,
			parentTable: pt,
			childTable: ct,
		};

		if (editingId) {
			setConnections((prev) =>
				prev.map((p) => (p.id === editingId ? newConn : p)),
			);
			setEditingId(null);
		} else {
			setConnections((prev) => [...prev, newConn]);
		}

		setParentTable("");
		setChildTable("");
		setError("");
		setSave(false);
	};

	const handleDelete = (conn: Conn) => {
		const id = conn.id ?? makeId(conn);
		setConnections((prev) =>
			prev.filter((c) => (c.id ?? makeId(c)) !== id),
		);

		if (editingId === id) {
			setEditingId(null);
			setParentTable("");
			setChildTable("");
		}
		setError("");
		setSave(false);
	};

	const handleSave = () => {
		const snapshot = snapshotRef.current;
		const snapshotIds = new Set(snapshot.map((c) => c.id ?? makeId(c)));
		const currentIds = new Set(connections.map((c) => c.id ?? makeId(c)));

		// Deleted: in snapshot but not in current
		for (const c of snapshot) {
			const id = c.id ?? makeId(c);
			if (!currentIds.has(id)) {
				onDeleteConnection?.(id);
			}
		}

		// Added: in current but not in snapshot
		for (const c of connections) {
			const id = c.id ?? makeId(c);
			if (!snapshotIds.has(id)) {
				onCreateConnection?.(c);
			}
		}

		// Edited: same id but different tables
		for (const c of connections) {
			const id = c.id ?? makeId(c);
			if (snapshotIds.has(id)) {
				const orig = snapshot.find(
					(ic) => (ic.id ?? makeId(ic)) === id,
				);
				if (
					orig &&
					(orig.parentTable !== c.parentTable ||
						orig.childTable !== c.childTable)
				) {
					onEditConnection?.(c);
				}
			}
		}

		onClose();
	};

	return (
		<Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
			<DialogContent
				aria-describedby={undefined}
				className="max-w-[600px] overflow-y-auto"
			>
				<DialogHeader>
					<DialogTitle className="pr-8 text-base leading-6 font-medium">
						Create Connection
					</DialogTitle>
				</DialogHeader>

				<div className="flex flex-col gap-4 pb-2">
					<Field>
						<FieldLabel className="mb-1.5 block text-xs">
							{isRdf ? "Start Node" : "Parent Table"}{" "}
							<span className="text-destructive">*</span>
						</FieldLabel>
						<Select
							value={parentTable || ""}
							items={tableItems}
							onValueChange={(value) => {
								setParentTable(value ?? "");
								setError("");
							}}
						>
							<SelectTrigger className="w-full">
								<SelectValue
									placeholder={
										isRdf
											? "Select start node"
											: "Select parent table"
									}
								/>
							</SelectTrigger>
							<SelectContent>
								{tableOptions.map((table) => (
									<SelectItem key={table} value={table}>
										{table}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>

					<Field>
						<FieldLabel className="mb-1.5 block text-xs">
							{isRdf ? "Child Node" : "Child Table"}{" "}
							<span className="text-destructive">*</span>
						</FieldLabel>
						<Select
							value={childTable || ""}
							items={tableItems}
							onValueChange={(value) => {
								setChildTable(value ?? "");
								setError("");
							}}
						>
							<SelectTrigger className="w-full">
								<SelectValue
									placeholder={
										isRdf
											? "Select child node"
											: "Select child table"
									}
								/>
							</SelectTrigger>
							<SelectContent>
								{tableOptions.map((table) => (
									<SelectItem key={table} value={table}>
										{table}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</Field>

					{/* Live Relationship Preview */}
					<div className="border-border bg-muted/40 flex h-11 w-full items-center gap-2 rounded-md border px-3">
						<Eye className="text-muted-foreground size-4 shrink-0" />
						{parentTable || childTable ? (
							<div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
								<span
									className={`truncate font-medium ${parentTable ? "text-foreground" : "text-muted-foreground italic"}`}
								>
									{parentTable ||
										(isRdf ? "Start Node" : "Parent Table")}
								</span>
								<ArrowRight className="text-muted-foreground size-3.5 shrink-0" />
								<span
									className={`truncate font-medium ${childTable ? "text-foreground" : "text-muted-foreground italic"}`}
								>
									{childTable ||
										(isRdf ? "Child Node" : "Child Table")}
								</span>
							</div>
						) : (
							<span className="text-muted-foreground text-sm">
								Select {isRdf ? "nodes" : "tables"} above to
								preview
							</span>
						)}
					</div>

					{/* Error Message */}
					{error && (
						<P className="text-destructive mb-2 text-sm">{error}</P>
					)}

					{/* Connections List */}
					<div className="mx-4 mb-2 max-h-[110px] overflow-auto">
						{connections.map((c) => {
							const id = c.id ?? makeId(c);
							return (
								<div
									key={id}
									className="mb-1 flex items-center"
								>
									<div className="flex min-w-0 flex-1 items-center gap-1.5 text-sm">
										<span className="text-foreground truncate font-medium">
											{c.parentTable}
										</span>
										<ArrowRight className="text-muted-foreground size-3.5 shrink-0" />
										<span className="text-foreground truncate font-medium">
											{c.childTable}
										</span>
									</div>

									<div className="ml-auto flex gap-1">
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8"
											onClick={() => handleStartEdit(c)}
											aria-label="edit-connection"
											data-testid="edit-connection"
										>
											<Edit className="size-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											className="h-8 w-8"
											onClick={() => handleDelete(c)}
											aria-label="delete-connection"
											data-testid="delete-connection"
										>
											<Trash2 className="size-4" />
										</Button>
									</div>
								</div>
							);
						})}
					</div>
				</div>

				<DialogFooter className="gap-2">
					<Button variant="outline" onClick={onClose}>
						Cancel
					</Button>
					<Button
						variant="outline"
						onClick={handleAdd}
						disabled={!isFormValid || error !== ""}
						data-testid="add-connection"
					>
						{editingId ? "Update" : "Add"}
					</Button>
					<Button
						variant="default"
						onClick={handleSave}
						disabled={error !== "" || save}
						data-testid="save-connection"
					>
						Save
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
