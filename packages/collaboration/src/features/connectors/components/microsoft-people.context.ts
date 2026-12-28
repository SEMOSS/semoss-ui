import { createContext } from "react";
import type { InsightActions } from "@/lib/pixel";

/** The draft's signed-in Microsoft connector, available to its address fields. */
export const MicrosoftPeopleContext = createContext<InsightActions | null>(
	null,
);
