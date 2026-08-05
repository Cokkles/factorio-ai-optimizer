export interface NumericDraftRules {
  label: string;
  minimum: number;
  maximum: number;
  whole?: boolean;
  minimumExclusive?: boolean;
}

export interface NumericDraftResult {
  ok: boolean;
  value: number | null;
  error: string;
}

export function parseNumericDraft(raw: string, rules: NumericDraftRules): NumericDraftResult {
  const trimmed = raw.trim();
  if (trimmed === "") return { ok: false, value: null, error: `${rules.label} is required.` };

  const value = Number(trimmed);
  if (!Number.isFinite(value)) return { ok: false, value: null, error: `${rules.label} must be a finite number.` };
  if (rules.minimumExclusive ? value <= rules.minimum : value < rules.minimum) {
    const error = rules.minimumExclusive
      ? `${rules.label} must be greater than ${rules.minimum.toLocaleString()}.`
      : `${rules.label} must be at least ${rules.minimum.toLocaleString()}.`;
    return { ok: false, value: null, error };
  }
  if (value > rules.maximum) {
    return { ok: false, value: null, error: `${rules.label} cannot exceed ${rules.maximum.toLocaleString()}.` };
  }
  if (rules.whole && !Number.isInteger(value)) {
    return { ok: false, value: null, error: `${rules.label} must be a whole number.` };
  }
  return { ok: true, value, error: "" };
}

export function preserveLastValidNumber(lastValid: number, raw: string, rules: NumericDraftRules): number {
  const parsed = parseNumericDraft(raw, rules);
  return parsed.ok ? parsed.value! : lastValid;
}
