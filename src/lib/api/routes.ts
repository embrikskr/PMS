/** Tabellen over alle kall: rute, tilgang, innhold og hva som kjøres. Dokumentasjonen lages av den samme tabellen. */
import "server-only";

import { z } from "zod";
import type { Scope } from "./keys";
import * as r from "./resources";
import * as S from "./schemas";

export type Method = "GET" | "POST" | "PATCH";
export interface RouteInfo {
  method: Method;
  /** {id} er alltid en uuid. */
  path: string;
  /** null: alle gyldige nøkler. */
  scope: Scope | null;
  group: "Account" | "Properties" | "Calendar and prices" | "Bookings" | "Guests" | "Tasks" | "Events";
  summary: string;
  description?: string;
  query?: z.ZodType;
  body?: z.ZodType;
  /** Et kall uten innhold er lov. */
  bodyOptional?: boolean;
  response: z.ZodType;
  status?: 201;
}
export interface Route extends RouteInfo {
  run: (ctx: r.Ctx, id: string, input: never) => Promise<unknown>;
}

const list = (item: z.ZodType) => z.strictObject({ data: z.array(item), next_cursor: z.string().nullable().describe("null on the last page.") });

/** Knytter skjema og handler sammen, så TypeScript sjekker at de passer. */
function get<Q extends z.ZodType>(info: Omit<RouteInfo, "method" | "query" | "body"> & { query: Q }, run: (ctx: r.Ctx, id: string, q: z.output<Q>) => Promise<unknown>): Route {
  return { ...info, method: "GET", run };
}
function write<B extends z.ZodType>(method: "POST" | "PATCH", info: Omit<RouteInfo, "method" | "query" | "body"> & { body: B }, run: (ctx: r.Ctx, id: string, b: z.output<B>) => Promise<unknown>): Route {
  return { ...info, method, run };
}
const none = z.strictObject({});

export const routes: Route[] = [
  get({ path: "/me", scope: null, group: "Account", summary: "Check your key", query: none, response: S.MeOut }, (c) => r.me(c)),

  get({ path: "/properties", scope: "properties:read", group: "Properties", summary: "List properties", query: S.PropertyList, response: list(S.PropertyOut) }, (c, _, q) => r.listProperties(c, q)),
  write("POST", { path: "/properties", scope: "properties:write", group: "Properties", summary: "Create a property", description: "New properties are drafts unless you set status.", body: S.PropertyCreate, response: S.PropertyOut, status: 201 }, (c, _, b) => r.createProperty(c, b)),
  get({ path: "/properties/{id}", scope: "properties:read", group: "Properties", summary: "Get a property", query: none, response: S.PropertyOut }, (c, id) => r.getProperty(c, id)),
  write("PATCH", { path: "/properties/{id}", scope: "properties:write", group: "Properties", summary: "Update a property", body: S.PropertyUpdate, response: S.PropertyOut }, r.updateProperty),

  get({ path: "/properties/{id}/calendar", scope: "calendar:read", group: "Calendar and prices", summary: "Get prices and availability", query: S.CalendarQuery, response: S.CalendarOut }, r.getCalendar),
  write("PATCH", { path: "/properties/{id}/calendar", scope: "calendar:write", group: "Calendar and prices", summary: "Change prices and availability", description: "If automatic pricing is on for the property, it can later replace prices you set here.", body: S.CalendarUpdate, response: z.strictObject({ property_id: z.uuid(), nights_updated: z.number() }) }, r.updateCalendar),
  get({ path: "/properties/{id}/quote", scope: "calendar:read", group: "Calendar and prices", summary: "Get the price of a stay", query: S.QuoteQuery, response: S.QuoteOut }, r.getQuote),

  get({ path: "/bookings", scope: "bookings:read", group: "Bookings", summary: "List bookings", description: "Includes bookings from every connected channel.", query: S.BookingList, response: list(S.BookingOut) }, (c, _, q) => r.listBookings(c, q)),
  write("POST", { path: "/bookings", scope: "bookings:write", group: "Bookings", summary: "Create a booking", description: "Refused with 409 dates_unavailable if any night is taken. Sending guest needs the guests:write permission.", body: S.BookingCreate, response: S.BookingOut, status: 201 }, (c, _, b) => r.createBooking(c, b)),
  get({ path: "/bookings/{id}", scope: "bookings:read", group: "Bookings", summary: "Get a booking", query: none, response: S.BookingOut }, (c, id) => r.getBooking(c, id)),
  write("PATCH", { path: "/bookings/{id}", scope: "bookings:write", group: "Bookings", summary: "Update a booking", description: "Dates, guests and price can only be changed when editable is true.", body: S.BookingUpdate, response: S.BookingOut }, r.updateBooking),
  write("POST", { path: "/bookings/{id}/cancel", scope: "bookings:write", group: "Bookings", summary: "Cancel a booking", description: "Frees the dates. Does not refund the guest: do that in Northguest or in your own payment system.", body: S.BookingCancel, bodyOptional: true, response: S.BookingOut }, r.cancelBooking),

  get({ path: "/guests", scope: "guests:read", group: "Guests", summary: "List guests", query: S.GuestList, response: list(S.GuestOut) }, (c, _, q) => r.listGuests(c, q)),
  write("POST", { path: "/guests", scope: "guests:write", group: "Guests", summary: "Create a guest", body: S.GuestCreate, response: S.GuestOut, status: 201 }, (c, _, b) => r.createGuest(c, b)),
  get({ path: "/guests/{id}", scope: "guests:read", group: "Guests", summary: "Get a guest", query: none, response: S.GuestOut }, (c, id) => r.getGuest(c, id)),
  write("PATCH", { path: "/guests/{id}", scope: "guests:write", group: "Guests", summary: "Update a guest", body: S.GuestUpdate, response: S.GuestOut }, r.updateGuest),

  get({ path: "/tasks", scope: "tasks:read", group: "Tasks", summary: "List tasks", description: "Cleaning, maintenance and other work.", query: S.TaskList, response: list(S.TaskOut) }, (c, _, q) => r.listTasks(c, q)),
  write("POST", { path: "/tasks", scope: "tasks:write", group: "Tasks", summary: "Create a task", body: S.TaskCreate, response: S.TaskOut, status: 201 }, (c, _, b) => r.createTask(c, b)),
  get({ path: "/tasks/{id}", scope: "tasks:read", group: "Tasks", summary: "Get a task", query: none, response: S.TaskOut }, (c, id) => r.getTask(c, id)),
  write("PATCH", { path: "/tasks/{id}", scope: "tasks:write", group: "Tasks", summary: "Update a task", body: S.TaskUpdate, response: S.TaskOut }, r.updateTask),

  get({ path: "/events", scope: null, group: "Events", summary: "List recent changes", description: "The last 30 days, oldest first. Use it to catch up if your webhook has been down. You only see the types your key can read.", query: S.EventList, response: z.strictObject({ data: z.array(S.EventOut), next_after: z.string().nullable() }) }, (c, _, q) => r.listEvents(c, q)),
];
