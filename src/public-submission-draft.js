// Keep one unfinished public submission per browser profile and site origin.
// Media has already been uploaded. Only its identifiers and composition belong here.
const key = "songqi:public-submission:v1";

export function createSubmissionDraft(getStorage, warn) {
  let previous = null;
  let current = null;
  let warning;

  function report(reason) {
    if (warning !== reason) warn(reason);
    warning = reason;
  }

  function open() {
    previous = null;
    current = {};
    warning = null;
    try {
      previous = getStorage().getItem(key);
      if (previous) current = JSON.parse(previous) || {};
    } catch {
      report("storage");
    }
    return current;
  }

  function write(value) {
    try {
      const storage = getStorage();
      // An older open tab must not recreate a discarded draft or delete newer edits.
      if (storage.getItem(key) !== previous) {
        report("changed");
        return false;
      }
      if (value === null) storage.removeItem(key);
      else if (value !== previous) storage.setItem(key, value);
      previous = value;
      warning = null;
      return true;
    } catch {
      report("storage");
      return false;
    }
  }

  function save(changes) {
    if (!current) return;
    Object.assign(current, changes);
    if (previous || hasContent()) write(JSON.stringify(current));
  }

  function hasContent() {
    return Boolean(current && (current.photos?.length || current.name || current.email || current.message || current.accepted));
  }

  function clear() {
    if (!current) return true;
    if (previous !== null && !write(null)) return false;
    current = null;
    return true;
  }

  function captureField(field) {
    if (!["name", "email", "message"].includes(field.__id)) return;
    const text = field.innerText.replace(/\u200b/g, "");
    save({ [field.__id]: text === field.__defaultText ? "" : text });
  }

  function restoreFields(name, email, message, checkbox) {
    if (!current) return null;
    for (const field of [name, email, message]) {
      const text = current[field.__id];
      if (typeof text === "string" && text) field.textContent = text;
    }
    const accepted = current.accepted === true;
    checkbox.classList.toggle("selected", accepted);
    checkbox.setAttribute("aria-checked", String(accepted));
    if (accepted) return "terms";
    if (current.message) return "message";
    if (current.email) return "email";
    return null;
  }

  return { open, save, clear, hasContent, captureField, restoreFields };
}
