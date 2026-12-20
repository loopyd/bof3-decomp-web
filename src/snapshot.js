const states = ["completed", "partial", "unlifted"];
const symbolStates = ["named", "raw"];
export function validateSnapshot(snapshot) {
  if (snapshot.schema !== "bof3.decomp-status/v3" || !/^[0-9a-f]{40,64}$/.test(snapshot.revision)
    || !Array.isArray(snapshot.targets) || !snapshot.targets.length || !Number.isFinite(Date.parse(snapshot.published_at))) {
    throw new Error("The progress snapshot has an unsupported format.");
  }
  const requiredCategories = ["header", "audio", "text", "texture", "code-unlifted", "code-lifted", "table", "unknown", "empty"];
  const categories = snapshot.binary_categories;
  if (!Array.isArray(categories) || categories.length < requiredCategories.length
    || categories.some((row) => !row || !/^[a-z][a-z0-9-]*$/.test(row.id) || typeof row.label !== "string" || !row.label || !/^#[0-9a-f]{6}$/i.test(row.color))
    || new Set(categories.map((row) => row.id)).size !== categories.length
    || requiredCategories.some((id) => !categories.some((row) => row.id === id))) {
    throw new Error("The binary classification legend is invalid.");
  }
  const seen = new Set();
  const countKeys = [...states, "total", "invalid"];
  for (const row of [...snapshot.targets, snapshot.counts]) {
    if (!row || countKeys.some((key) => !Number.isSafeInteger(row[key]) || row[key] < 0)
      || states.reduce((total, key) => total + row[key], 0) !== row.total || row.invalid > row.unlifted) {
      throw new Error("The progress snapshot contains inconsistent counts.");
    }
    const symbols = row.symbols;
    if (!symbols || [...symbolStates, "total"].some((key) => !Number.isSafeInteger(symbols[key]) || symbols[key] < 0)
      || symbols.named + symbols.raw !== symbols.total) {
      throw new Error("The progress snapshot contains inconsistent symbol counts.");
    }
  }
  for (const target of snapshot.targets) {
    if (!["exe", "emi"].includes(target.kind) || typeof target.id !== "string"
      || !target.id.startsWith(`${target.kind}/`) || seen.has(target.id)
      || typeof target.family !== "string" || typeof target.archive !== "string") {
      throw new Error("The progress snapshot contains an invalid target.");
    }
    seen.add(target.id);
    const binary = target.binary;
    if (!binary || !Number.isSafeInteger(binary.size) || binary.size <= 0 || !/^[0-9a-f]{64}$/.test(binary.sha256)
      || !binary.source || typeof binary.source.id !== "string" || !binary.source.id || !/^[0-9a-f]{64}$/.test(binary.source.sha256)
      || !Number.isSafeInteger(binary.source.offset) || binary.source.offset < 0
      || !Array.isArray(binary.spans) || !binary.spans.length || binary.spans.length > binary.size) {
      throw new Error("The target binary identity is invalid.");
    }
    let end = 0;
    for (const span of binary.spans) {
      if (!span || span.start !== end || !Number.isSafeInteger(span.end) || span.end <= end || span.end > binary.size
        || !categories.some((row) => row.id === span.category) || typeof span.detail !== "string" || !span.detail
        || (span.preview !== undefined && (typeof span.preview !== "string" || !span.preview
          || Array.from(span.preview).length > 160 || !["header", "text"].includes(span.category)))) {
        throw new Error("The target binary partition is invalid.");
      }
      const functions = span.functions;
      if (span.category.startsWith("code-") ? !Array.isArray(functions) || !functions.length
        || functions.some((fn) => !fn || !Number.isSafeInteger(fn.address) || fn.address < 0 || fn.address > 0xffffffff
          || (span.category === "code-lifted" ? !["exact", "partial"].includes(fn.status)
            || typeof fn.source !== "string" || !/^https:\/\/github\.com\/loopyd\/bof3-decompilation\/blob\/main\/src\/[^?#]+\.c#L[1-9][0-9]*$/.test(fn.source)
            : !["unlifted", "invalid"].includes(fn.status) || fn.source !== null))
        : functions !== undefined) {
        throw new Error("The target function metadata is invalid.");
      }
      end = span.end;
    }
    if (end !== binary.size) throw new Error("The target binary partition is incomplete.");
  }
  if (countKeys.some((key) => snapshot.targets.reduce((total, row) => total + row[key], 0) !== snapshot.counts[key])) {
    throw new Error("The progress totals do not match the targets.");
  }
  if ([...symbolStates, "total"].some((key) => snapshot.targets.reduce((total, row) => total + row.symbols[key], 0) !== snapshot.counts.symbols[key])) {
    throw new Error("The symbol totals do not match the targets.");
  }
}
