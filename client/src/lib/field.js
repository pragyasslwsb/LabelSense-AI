export const LOW_CONFIDENCE = 0.6;

function isEmpty(value) {
  return value === null || value === undefined || (typeof value === "string" && value.trim() === "");
}

export function missingField(source, note = "", evidence = [], guards = []) {
  return {
    value: null,
    source,
    confidence: null,
    status: "missing",
    verified: false,
    note,
    evidence,
    guards,
  };
}

export function makeField({
  value,
  source,
  confidence = null,
  uncertain = false,
  note = "",
  evidence = [],
  guards = [],
}) {
  if (isEmpty(value)) return missingField(source, note, evidence, guards);
  if (!Array.isArray(evidence) || evidence.length === 0) {
    return missingField(source, "Source line evidence unavailable", [], [
      ...guards,
      { name: "source evidence", passed: false, note: "No source line was attached to this value." },
    ]);
  }
  const lowConfidence = confidence !== null && confidence < LOW_CONFIDENCE;
  return {
    value: typeof value === "string" ? value.trim() : value,
    source,
    confidence,
    status: uncertain || confidence === null || lowConfidence ? "uncertain" : "detected",
    verified: false,
    note,
    evidence,
    guards,
  };
}

export function displayText(field) {
  return field && !isEmpty(field.value) ? String(field.value) : "Not detected";
}
