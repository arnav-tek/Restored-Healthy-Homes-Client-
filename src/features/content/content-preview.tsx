import Link from "next/link";
import type { PublishedContent } from "@/domain/site-content";
import { HomeownerGuide } from "@/features/education/homeowner-guide";
import {
  copyParagraphs,
  isLegalEmailParagraph,
  legalListItems,
  splitContactCopy,
  splitDisclaimerCopy,
} from "@/domain/site-copy";

function PublicEmail({ email }: { email: string }) {
  const at = email.lastIndexOf("@");
  return (
    <a
      className="text-link content-email"
      href={`mailto:${encodeURIComponent(email.slice(0, at))}${email.slice(at)}`}
    >
      {email}
    </a>
  );
}

export function PlainContent({
  text,
  disclaimer = false,
}: {
  text: string;
  disclaimer?: boolean;
}) {
  return copyParagraphs(text).map((paragraph, index) => {
    if (paragraph.startsWith("## "))
      return <h2 key={index}>{paragraph.slice(3)}</h2>;
    const items = disclaimer && legalListItems(paragraph);
    if (items)
      return (
        <ul className="legal-content-list" key={index}>
          {items.map((item, i) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    return (
      <p className="session-resource-paragraph" key={index}>
        {disclaimer && isLegalEmailParagraph(paragraph) ? (
          <PublicEmail email={paragraph} />
        ) : (
          paragraph
        )}
      </p>
    );
  });
}
// The same escaped text renderer is used by public content and authenticated previews.
export function ContentPreview({
  content,
  categories,
}: {
  content: PublishedContent;
  categories?: readonly { id: string; name: string }[];
}) {
  const f = content.fields;
  if (content.kind === "homeowner-guide")
    return <HomeownerGuide fields={f} catalog={categories} preview />;
  if (content.kind === "contact") {
    const { heading, response, reasons } = splitContactCopy(f.body);
    return (
      <>
        <header className="public-page-intro">
          <div>
            <h1>{f.title}</h1>
          </div>
          <div className="public-intro-copy">
            <p>{f.summary}</p>
          </div>
        </header>
        <div className="contact-content">
          <section className="panel contact-email-panel">
            <h2>{heading}</h2>
            {(f.email || f.phone) && (
              <address>
                {f.email && (
                  <p>
                    <PublicEmail email={f.email} />
                  </p>
                )}
                {f.phone && (
                  <p>
                    <a href={`tel:${f.phone.replace(/[^+0-9]/g, "")}`}>
                      {f.phone}
                    </a>
                  </p>
                )}
              </address>
            )}
            {response.map((paragraph, i) => (
              <p key={i}>{paragraph}</p>
            ))}
          </section>
          {reasons.length > 0 && (
            <ul
              className="contact-reasons"
              aria-label="Contact reasons"
              role="list"
            >
              {reasons.map((reason, i) => (
                <li className="panel" key={i}>
                  <h2>{reason.heading}</h2>
                  {reason.paragraphs.map((paragraph, index) => (
                    <p key={index}>{paragraph}</p>
                  ))}
                </li>
              ))}
            </ul>
          )}
        </div>
      </>
    );
  }
  if (content.kind === "disclaimer") {
    const { revision, body } = splitDisclaimerCopy(f.body);
    return (
      <article className="resource-article legal-content">
        <header>
          <h1>{f.title}</h1>
          {revision ? (
            <p>{revision}</p>
          ) : (
            <p className="resource-lead">{f.summary}</p>
          )}
        </header>
        <PlainContent text={body} disclaimer />
      </article>
    );
  }
  if (content.kind === "pathway")
    return (
      <article className="resource-article">
        <h2>{f.providerName}</h2>
        <p>{f.introduction}</p>
        <p>{f.kind}</p>
        <a href={f.providerUrl} target="_blank" rel="noopener noreferrer">
          External provider reference
        </a>
        <PlainContent text={f.description} />
        <h3>Entry requirements</h3>
        <PlainContent text={f.requirements} />
        <ol>
          {f.steps
            .split(/\r?\n/)
            .filter(Boolean)
            .map((s, i) => (
              <li key={i}>{s}</li>
            ))}
        </ol>
        <h3>Typical timeline</h3>
        <p>{f.timeline}</p>
        <h3>External program costs</h3>
        <p>{f.costs}</p>
        <p>
          Restored Healthy Homes does not issue certifications. Educational
          references do not verify listing credentials.
        </p>
      </article>
    );
  return (
    <article className="resource-article">
      <header>
        <h1>{f.title}</h1>
        <p className="resource-lead">{f.summary}</p>
      </header>
      {content.kind === "about" ? (
        <>
          <h2>Our company story</h2>
          <PlainContent text={f.story} />
          <h2>Our why</h2>
          <PlainContent text={f.why} />
          {f.videoSrc ? (
            <>
              <video
                controls
                preload="none"
                poster={f.posterSrc || undefined}
                className="about-video"
                aria-label="The Restored Healthy Homes story"
              >
                <source src={f.videoSrc} />
                <track
                  kind="captions"
                  src={f.captionsSrc}
                  srcLang="en"
                  label="English"
                  default
                />
              </video>
              <details>
                <summary>Video transcript</summary>
                <PlainContent text={f.transcript} />
              </details>
            </>
          ) : (
            <p>Company video is awaiting approved assets.</p>
          )}
        </>
      ) : (
        <PlainContent text={f.body} />
      )}{" "}
      {content.kind === "resource" && (
        <aside className="panel">
          <h2>Explore further</h2>
          <Link
            className="text-link"
            href={f.category === "professionals" ? "/education" : "/directory"}
          >
            {f.category === "professionals"
              ? "Explore education pathways"
              : "Find professionals"}
          </Link>
        </aside>
      )}
    </article>
  );
}
