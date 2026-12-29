import { useEffect, useState } from "react";
import { useInsight } from "@semoss/sdk/react";
import { listWorkCategories, type WorkCategory } from "../api/work-items";

/** The owner's Outlook categories, read once per mount; empty while loading or when not shared. */
export function useWorkCategories(): WorkCategory[] {
	const { actions } = useInsight();
	const [categories, setCategories] = useState<WorkCategory[]>([]);
	useEffect(() => {
		let live = true;
		listWorkCategories(actions)
			.then((list) => live && setCategories(list))
			.catch(() => undefined);
		return () => {
			live = false;
		};
	}, [actions]);
	return categories;
}
