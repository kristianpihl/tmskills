"use client";

import { useMemo, useState } from "react";
import PersonCard, { type PersonCardData } from "@/components/person-card";

function normalize(value: string) {
  return value.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
}

// Personsøk med kort. I avdelinger vises alle; høyere opp vises bare treff når man har skrevet noe.
export default function PeopleGrid({
  people,
  showAllWhenEmpty = true,
  placeholder = "Søk etter navn eller rolle",
}: {
  people: PersonCardData[];
  showAllWhenEmpty?: boolean;
  placeholder?: string;
}) {
  const [query, setQuery] = useState("");

  const matches = useMemo(() => {
    const q = normalize(query.trim());
    if (!q) return showAllWhenEmpty ? people : [];
    return people.filter((person) =>
      normalize(`${person.name} ${person.title} ${person.departmentName}`).includes(q)
    );
  }, [people, query, showAllWhenEmpty]);

  return (
    <div className="people">
      <div className="people-search">
        <svg viewBox="0 0 24 24" aria-hidden="true" className="people-search-icon">
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="1.8" />
          <path d="M16.5 16.5 21 21" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
        />
      </div>
      {(query.trim() || showAllWhenEmpty) && (
        <p className="people-count">
          Fant <em>{matches.length}</em> {matches.length === 1 ? "person" : "personer"}
        </p>
      )}
      {matches.length > 0 && (
        <div className="people-grid">
          {matches.map((person) => (
            <PersonCard key={person.id} person={person} showDepartment={!showAllWhenEmpty} />
          ))}
        </div>
      )}
    </div>
  );
}
