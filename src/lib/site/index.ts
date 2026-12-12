import "server-only";

/** Det andre deler av appen trenger fra vertsnettsidene. */
export { isSitePublished, loadSite } from "./load";
export { isReservedSlug, RESERVED_SLUGS } from "./reserved";
