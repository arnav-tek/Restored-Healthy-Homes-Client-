import { copyParagraphs, legalListItems } from "./site-copy";

export const guideCategories = [
  ["mold-inspection", "Mold Testing / Inspectors"],
  ["mold-remediation", "Mold Remediation"],
  ["healthy-renovations", "Healthy Home Renovations"],
  ["healthy-builders", "Healthy Home Builders"],
  ["healthy-trades", "Healthy Home Trades"],
  ["healthy-designers", "Healthy Home Designers"],
  ["health-practitioners", "Health Practitioners"],
  ["mold-detection-dogs", "Mold Detection Dogs"],
] as const;

export function parseGuideSection(body: string, hasTradesNotes: boolean) {
  const blocks = copyParagraphs(body);
  if (blocks.length !== (hasTradesNotes ? 8 : 6)) return null;
  const [introduction, credentialsHeading, pairs] = blocks;
  const [questionsHeading, questionBlock, closing] = blocks.slice(-3);
  const [tradesHeading, tradesBlock] = blocks.slice(3, 5);
  const heading = (value: string) =>
    value.startsWith("## ") && !!value.slice(3).trim() && !value.includes("\n");
  const questions = legalListItems(questionBlock);
  const trades = hasTradesNotes ? legalListItems(tradesBlock) : null;
  if (
    !heading(credentialsHeading) ||
    !heading(questionsHeading) ||
    !questions ||
    (hasTradesNotes && (!heading(tradesHeading) || !trades))
  )
    return null;
  const credentials = [];
  for (const row of pairs.split(/\r?\n/)) {
    const parts = row.split(" | ");
    if (parts.length !== 2 || parts.some((p) => !p.trim())) return null;
    credentials.push({ name: parts[0].trim(), meaning: parts[1].trim() });
  }
  return {
    introduction,
    credentialsHeading: credentialsHeading.slice(3),
    credentials,
    questionsHeading: questionsHeading.slice(3),
    questions,
    trades: trades ? { heading: tradesHeading.slice(3), items: trades } : null,
    closing,
  };
}
