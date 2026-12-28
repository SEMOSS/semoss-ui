import type React from "react";
import { Badge } from "@semoss/ui/badge";
import { Button } from "@semoss/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@semoss/ui/dialog";
import { P } from "@semoss/ui/typography";

export interface ColumnMetadataModalProps {
	open: boolean;
	onClose: () => void;
	tableName?: string;
	columnName?: string;
	physicalType?: string;
	logicalNames?: string[];
	description?: string;
}

export const ColumnMetadataModal: React.FC<ColumnMetadataModalProps> = ({
	open,
	onClose,
	tableName,
	columnName,
	physicalType,
	logicalNames,
	description,
}) => {
	return (
		<Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
			<DialogContent className="max-h-[85vh] overflow-hidden sm:max-w-xl">
				<DialogHeader>
					<DialogTitle className="text-base leading-6 font-medium">
						Column Metadata
					</DialogTitle>
					<DialogDescription>
						View logical names and description.
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4 overflow-y-auto pe-1">
					<div className="flex flex-wrap items-center gap-2">
						{tableName && (
							<Badge variant="outline">Table: {tableName}</Badge>
						)}
						{columnName && (
							<Badge variant="outline">
								Column: {columnName}
							</Badge>
						)}
						{physicalType && (
							<Badge variant="outline">
								Physical Type: {physicalType}
							</Badge>
						)}
					</div>

					<div className="border-border space-y-2 rounded-md border p-3">
						<div className="space-y-1">
							<P className="text-foreground text-sm font-medium">
								Logical Names
							</P>
							<div className="flex flex-wrap gap-1">
								{logicalNames?.length ? (
									logicalNames.map((name) => (
										<Badge
											key={name}
											variant="default"
											className="text-xs"
										>
											{name}
										</Badge>
									))
								) : (
									<P className="text-muted-foreground text-sm">
										No logical names provided.
									</P>
								)}
							</div>
						</div>

						<div className="space-y-1">
							<P className="text-foreground text-sm font-medium">
								Description
							</P>
							<P className="text-muted-foreground text-sm">
								{description || "No description provided."}
							</P>
						</div>
					</div>
				</div>

				<DialogFooter>
					<Button
						variant="outline"
						onClick={onClose}
						data-testid="column-details-close-btn"
					>
						Close
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
