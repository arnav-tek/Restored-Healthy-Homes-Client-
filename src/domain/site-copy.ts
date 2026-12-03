export function copyParagraphs(text: string) {
  return text
    .trim()
    .split(/\r?\n(?:[\t ]*\r?\n)+/)
    .filter(Boolean);
}

export function splitContactCopy(text: string) {
  const [first, ...rest] = copyParagraphs(text);
  const heading = first?.startsWith("## ") ? first.slice(3) : "Email Us";
  const paragraphs = first?.startsWith("## ")
    ? rest
    : first
      ? [first, ...rest]
      : [];
  const response: string[] = [];
  const reasons: { heading: string; paragraphs: string[] }[] = [];
  for (const paragraph of paragraphs) {
    if (paragraph.startsWith("## ")) {
      reasons.push({ heading: paragraph.slice(3), paragraphs: [] });
    } else {
      (reasons.at(-1)?.paragraphs ?? response).push(paragraph);
    }
  }
  return { heading, response, reasons };
}

export function splitDisclaimerCopy(text: string) {
  const [first, ...rest] = copyParagraphs(text);
  return first?.startsWith("Last updated: ")
    ? { revision: first, body: rest.join("\n\n") }
    : { revision: null, body: text };
}

export function legalListItems(paragraph: string) {
  const lines = paragraph.split(/\r?\n/);
  return lines.every((line) => /^- \S/.test(line))
    ? lines.map((line) => line.slice(2))
    : null;
}

export function isLegalEmailParagraph(paragraph: string) {
  return /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(
    paragraph,
  );
}
