import Link from "next/link";
import { guideCategories, parseGuideSection } from "@/domain/homeowner-guide";
import type { ContentFields } from "@/domain/site-content";

export function EducationDestinations() {
  return (
    <nav
      className="public-page-actions education-destinations"
      aria-label="Certification resources"
    >
      <a href="#homeowner-guide" className="button">
        Homeowner certification guide
      </a>
      <a href="#professional-training" className="button button-secondary">
        Professional training pathways
      </a>
    </nav>
  );
}

export function HomeownerGuide({
  fields,
  catalog = [],
  preview = false,
  unavailable = false,
}: {
  fields?: ContentFields;
  catalog?: readonly { id: string; name: string }[];
  preview?: boolean;
  unavailable?: boolean;
}) {
  const sections = fields
    ? guideCategories.flatMap(([id, fallback]) => {
        const section = parseGuideSection(
          fields[id] ?? "",
          id === "healthy-trades",
        );
        return section
          ? [
              {
                ...section,
                id,
                label:
                  catalog.find((category) => category.id === id)?.name ??
                  fallback,
              },
            ]
          : [];
      })
    : [];

  return (
    <section
      className="homeowner-guide"
      id={preview ? undefined : "homeowner-guide"}
      tabIndex={preview ? undefined : -1}
    >
      <header className="public-section-heading">
        <h2>{fields?.title || "Homeowner certification guide"}</h2>
        {fields?.introduction && <p>{fields.introduction}</p>}
        {!fields && (
          <p>
            {unavailable
              ? "The guide is temporarily unavailable. Please try again later."
              : "The guide is awaiting editorial approval."}
          </p>
        )}
        <Link href="/disclaimer" className="text-link">
          Legal Disclaimer
        </Link>
      </header>
      {!preview && sections.length > 0 && (
        <nav
          aria-label="Homeowner guide specialties"
          className="specialty-nav-panel"
        >
          <ul className="specialty-nav-grid guide-specialty-index">
            {sections.map(({ id, label }) => (
              <li key={id}>
                <a className="specialty-nav-card" href={`#guide-${id}`}>
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {sections.map((section) => (
        <section
          key={section.id}
          className="panel guide-specialty"
          id={preview ? undefined : `guide-${section.id}`}
          tabIndex={preview ? undefined : -1}
        >
          <h3>{section.label}</h3>
          <p>{section.introduction}</p>
          <h4>{section.credentialsHeading}</h4>
          <dl className="guide-credentials">
            {section.credentials.map(({ name, meaning }, index) => (
              <div key={index}>
                <dt>{name}</dt>
                <dd>{meaning}</dd>
              </div>
            ))}
          </dl>
          {section.trades && (
            <>
              <h4>{section.trades.heading}</h4>
              <ul>
                {section.trades.items.map((text, i) => (
                  <li key={i}>{text}</li>
                ))}
              </ul>
            </>
          )}
          <h4>{section.questionsHeading}</h4>
          <ul>
            {section.questions.map((text, i) => (
              <li key={i}>{text}</li>
            ))}
          </ul>
          <p className="guide-note">{section.closing}</p>
        </section>
      ))}
    </section>
  );
}
