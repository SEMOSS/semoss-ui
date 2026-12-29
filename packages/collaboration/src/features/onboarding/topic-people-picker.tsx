import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@semoss/ui/button";
import {
	PeoplePickerPanel,
	type PickerPerson,
	peoplePickerRowButtonClassName,
} from "@/features/collaboration/components/people-picker-panel";
import { givenFirst } from "@/lib/person-name";
import type { InsightActions } from "@/lib/pixel";
import { listPeople, type OnboardingPerson } from "./onboarding-api";

// before a search: the people the owner works with most
const QUICK_SHOWN = 8;

interface TopicPeoplePickerProps {
	actions: InsightActions;
	/** VIPs, followed people and strongest contacts, loaded once for the step. */
	contacts: OnboardingPerson[];
	/** People already on the topic, kept or removed. */
	taken: Set<string>;
	disabled: boolean;
	searchOnly?: boolean;
	onAdd: (person: { id: string; name: string }) => void;
}

/** Add people to a topic from the people the owner works with most, or a search of their contacts. */
export function TopicPeoplePicker({
	actions,
	contacts,
	taken,
	disabled,
	searchOnly = false,
	onAdd,
}: TopicPeoplePickerProps) {
	const fieldId = useId();
	const searchRef = useRef<HTMLInputElement>(null);
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<OnboardingPerson[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [status, setStatus] = useState("");
	const text = query.trim();
	const candidates = text.length >= 2 ? results : searchOnly ? [] : contacts;
	const known = [...contacts, ...results].filter((person) =>
		taken.has(person.id),
	);
	const ids = new Set(taken);
	const emails = new Set(
		known.map((p) => p.email.toLowerCase()).filter(Boolean),
	);
	const pool = candidates.filter((person) => {
		const email = person.email.toLowerCase();
		if (
			person.automated ||
			ids.has(person.id) ||
			(email && emails.has(email))
		)
			return false;
		ids.add(person.id);
		if (email) emails.add(email);
		return true;
	});
	const shown = text.length >= 2 ? pool : pool.slice(0, QUICK_SHOWN);

	useEffect(() => {
		if (text.length < 2) {
			setResults([]);
			setIsSearching(false);
			return;
		}
		let isCurrent = true;
		setIsSearching(true);
		const timer = setTimeout(() => {
			listPeople(actions, { query: text })
				.then((people) => {
					if (isCurrent) setResults(people);
				})
				.catch(() => {
					if (isCurrent) setResults([]);
				})
				.finally(() => {
					if (isCurrent) setIsSearching(false);
				});
		}, 250);
		return () => {
			isCurrent = false;
			clearTimeout(timer);
		};
	}, [actions, text]);

	const row = (person: OnboardingPerson): PickerPerson => ({
		id: person.id,
		name: person.name,
		email: person.email,
		detail: [person.vip ? "VIP" : "", person.title || person.email]
			.filter(Boolean)
			.join(" \u00b7 "),
	});

	return (
		<PeoplePickerPanel
			fieldId={fieldId}
			title="Add people"
			query={query}
			onQuery={setQuery}
			searchRef={searchRef}
			groupLabel="People you work with most"
			people={shown.map(row)}
			isSearching={isSearching}
			emptyText="Search for anyone by name or email."
			status={status}
			actions={(person) => (
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={disabled}
					aria-label={`Add ${givenFirst(person.name)} to this topic`}
					className={peoplePickerRowButtonClassName}
					onClick={() => {
						onAdd({ id: person.id, name: person.name });
						setStatus(
							`Added ${givenFirst(person.name)} to this topic.`,
						);
						searchRef.current?.focus();
					}}
				>
					Add
				</Button>
			)}
		/>
	);
}
