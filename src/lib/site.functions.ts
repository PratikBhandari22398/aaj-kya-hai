import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";

/** The address this request came in on, so shared links can carry a full image URL. */
export const getSiteOrigin = createServerFn({ method: "GET" }).handler(
  () => new URL(getRequest().url).origin,
);
