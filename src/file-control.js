// A file picker that speaks the page's language.
//
// The browser draws "Choose File / No file chosen" in its own UI language, so
// a Dari or Pashto page showed English there. The native input stays the real
// control: it keeps its label, keyboard focus, required state, drag-and-drop
// and the file list assistive technology announces. It is laid transparently
// over a localized button and file-name line that only mirror its state.
// fa/ps strings are UNREVIEWED pending fluent human review (see docs/TRANSLATION-REVIEW.json).
export const fileControlCopy = {
  en: {choose: 'Choose file', none: 'No file chosen'},
  fa: {choose: 'انتخاب فایل', none: 'هیچ فایلی انتخاب نشده است'},
  ps: {choose: 'فایل وټاکئ', none: 'هېڅ فایل نه دی ټاکل شوی'}
};

export function localizeFileInput(input, language = 'en') {
  const nativeValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  const nativeFiles = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'files');
  const t = fileControlCopy[language] ?? fileControlCopy.en;
  const control = document.createElement('span');
  control.className = 'file-control';
  input.before(control);
  const button = document.createElement('span');
  button.className = 'file-control-button';
  button.textContent = t.choose;
  const name = document.createElement('span');
  name.className = 'file-control-name';
  name.dir = 'auto';
  // The input itself announces its file; these two only draw it.
  button.setAttribute('aria-hidden', 'true');
  name.setAttribute('aria-hidden', 'true');
  control.append(input, button, name);
  const sync = () => {
    const files = nativeFiles.get.call(input);
    name.textContent = files?.length ? [...files].map(file => file.name).join(', ') : t.none;
    control.toggleAttribute('data-empty', !files?.length);
  };
  // Callers clear or replace the selection in code (after an import, on a
  // drop), which fires no event; mirror those writes as well.
  Object.defineProperty(input, 'value', {
    configurable: true,
    get() { return nativeValue.get.call(this); },
    set(next) { nativeValue.set.call(this, next); sync(); }
  });
  Object.defineProperty(input, 'files', {
    configurable: true,
    get() { return nativeFiles.get.call(this); },
    set(next) { nativeFiles.set.call(this, next); sync(); }
  });
  input.addEventListener('change', sync);
  input.form?.addEventListener('reset', () => queueMicrotask(sync));
  sync();
  return control;
}
