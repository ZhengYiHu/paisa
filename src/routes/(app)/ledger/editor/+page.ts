import { redirect } from "@sveltejs/kit";
import { ajax } from "$lib/utils";
import _ from "lodash";
import type { PageLoad } from "./$types";

export const load: PageLoad = async ({ parent }) => {
  // The parent layout loads USER_CONFIG.
  await parent();
  const { files } = await ajax("/api/editor/files");

  // Editor file names are relative to the journal's directory, so the
  // configured journal is always listed under its base name.
  const journal = _.last((USER_CONFIG?.journal_path || "").split(/[\\/]/));
  const file = _.find(files, (f) => f.name === journal) || files[0];
  redirect(307, `/ledger/editor/${encodeURIComponent(file.name)}`);
};
