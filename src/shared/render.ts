import Mustache from "mustache";

import shell from "../core/layout/shell.mustache" with { type: "text" };
import sidebar from "../core/layout/sidebar.mustache" with { type: "text" };
import progressBar from "./components/progress-bar.mustache" with { type: "text" };
import inlineForm from "./components/inline-form.mustache" with { type: "text" };

const SHARED_PARTIALS: Record<string, string> = {
  sidebar,
  progress_bar: progressBar,
  inline_form: inlineForm,
};

export function renderFragment(
  template: string,
  data: object,
  partials: Record<string, string> = {},
): string {
  return Mustache.render(template, data, { ...SHARED_PARTIALS, ...partials });
}

export function renderPage(
  template: string,
  data: object,
  pageTitle: string,
  partials: Record<string, string> = {},
): string {
  const content = renderFragment(template, data, partials);
  return Mustache.render(
    shell,
    { page_title: pageTitle, content },
    { ...SHARED_PARTIALS, ...partials },
  );
}
