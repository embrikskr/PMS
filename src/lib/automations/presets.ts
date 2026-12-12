/** Ferdige oppskrifter. Nye kontoer får disse (de fleste påslått) som utgangspunkt. */
import type { Locale } from "@/i18n/config";
import { presetContent, presetText, type PresetActionText, type PresetContent } from "@/i18n/messages/app/automations-presets";
import type { Action, AutomationInput } from "./types";

export interface Preset extends AutomationInput {
  preset: string;
  /** Kort forklaring i galleriet. */
  blurb: string;
  enabledByDefault: boolean;
}

export const PRESETS: Preset[] = [
  {
    preset: "booking_confirmation",
    name: "Bookingbekreftelse",
    blurb: "Takk for bookingen, rett etter at den kommer inn. Direktegjester får i tillegg kvittering på e-post.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "booking_created", delayMinutes: 5 },
    conditions: [],
    actions: [
      {
        type: "send_message",
        medium: "channel",
        aiPersonalize: true,
        body:
          "Hei {{guest.first_name}}!\n\nTusen takk for bookingen av {{property.name}} fra {{booking.check_in}} til {{booking.check_out}}. Vi gleder oss til å ha deg på besøk.\n\nNoen dager før ankomst får du innsjekkinfo og en lenke til gjesteguiden. Bare si fra hvis du lurer på noe.\n\nHilsen {{host.name}}",
      },
    ],
  },
  {
    preset: "check_in_info",
    name: "Innsjekkinfo og gjesteguide",
    blurb: "Dørkode, veibeskrivelse og guide tre dager før.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "check_in", offsetDays: -3, at: "12:00" },
    conditions: [],
    actions: [
      {
        type: "send_message",
        medium: "channel",
        aiPersonalize: true,
        subject: "Innsjekkinfo for {{property.name}}",
        body:
          "Hei {{guest.first_name}}, nå nærmer det seg!\n\nInnsjekk er fra kl. {{booking.check_in_time}} på {{booking.check_in}}.\n{{property.access_instructions}}\n\nDørkode:\n{{property.door_code}}\n\nAlt du trenger å vite om {{property.name}} (Wi-Fi, parkering, tips i nærområdet) finner du her: {{property.guidebook_url}}\n\nGod tur!",
      },
    ],
  },
  {
    preset: "guidebook",
    name: "Gjesteguide",
    blurb: "Lenke til gjesteguiden en uke før ankomst.",
    enabledByDefault: false,
    enabled: true,
    trigger: { type: "check_in", offsetDays: -7, at: "10:00" },
    conditions: [],
    actions: [
      {
        type: "send_message",
        medium: "channel",
        aiPersonalize: true,
        subject: "Gjesteguide for {{property.name}}",
        body:
          "Hei {{guest.first_name}}!\n\nSnart er det din tur på {{property.name}}. I gjesteguiden finner du veibeskrivelse, parkering, Wi-Fi, husregler og tips i nærområdet:\n{{property.guidebook_url}}\n\nInnsjekkinfo kommer noen dager før ankomst.\n\nHilsen {{host.name}}",
      },
    ],
  },
  {
    preset: "welcome_day",
    name: "Velkommen i dag",
    blurb: "Kort hilsen med Wi-Fi på innsjekkdagen.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "check_in", offsetDays: 0, at: "09:00" },
    conditions: [],
    actions: [
      {
        type: "send_message",
        medium: "sms",
        body:
          "Velkommen til {{property.name}} i dag, {{guest.first_name}}! Wi-Fi: {{property.wifi_name}} / {{property.wifi_password}}. Parkering: {{property.parking}} Gjesteguide: {{property.guidebook_url}} Ved, sengetøy eller sen utsjekk? Bestill her: {{booking.addon_url}}",
      },
    ],
  },
  {
    preset: "turnover_cleaning",
    name: "Utvask etter utsjekk",
    blurb: "Vaskeoppgave til fast renholder, med sjekkliste.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "booking_created" },
    conditions: [],
    actions: [
      {
        type: "create_task",
        taskType: "cleaning",
        title: "Utvask {{property.name}}",
        description: "{{guest.full_name}} sjekker ut {{booking.check_out}} kl. {{booking.check_out_time}}.",
        assignee: "property_cleaner",
        dueRelativeTo: "check_out",
        dueOffsetHours: 4,
        priority: "normal",
        checklist: ["Skift sengetøy og håndklær", "Vask bad og kjøkken", "Støvsug og vask gulv", "Fyll på kaffe, toalettpapir og såpe", "Sjekk for skader og glemte ting"],
      },
    ],
  },
  {
    preset: "cleaning_done",
    name: "Klar for neste gjest",
    blurb: "Varsle deg når vasken er ferdig.",
    enabledByDefault: false,
    enabled: true,
    trigger: { type: "task_completed" },
    conditions: [{ field: "task_type", op: "in", value: ["cleaning"] }],
    actions: [{ type: "notify", to: "owner", via: "app", message: "{{property.name}} er vasket og klar for neste gjest." }],
  },
  {
    preset: "late_checkout",
    name: "Tilbud om sen utsjekk",
    blurb: "Bare når neste natt er ledig.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "check_out", offsetDays: -1, at: "18:00" },
    conditions: [{ field: "gap_after_days", op: "gte", value: 1 }],
    actions: [
      {
        type: "send_message",
        medium: "channel",
        aiPersonalize: true,
        body:
          "Hei {{guest.first_name}}! Håper dere har hatt et fint opphold. Ingen sjekker inn etter dere i morgen, så dere kan få sen utsjekk til kl. 15:00 for 400 kr. Svar «ja» så ordner vi det.",
      },
    ],
  },
  {
    preset: "thank_you",
    name: "Takk for oppholdet",
    blurb: "En kort takk på utsjekkdagen.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "check_out", offsetDays: 0, at: "15:00" },
    conditions: [],
    actions: [
      {
        type: "send_message",
        medium: "channel",
        aiPersonalize: true,
        subject: "Takk for oppholdet på {{property.name}}",
        body:
          "Hei {{guest.first_name}}!\n\nTusen takk for at dere bodde på {{property.name}}. Vi håper dere hadde et fint opphold og kom trygt hjem. Glemte dere noe, eller er det noe vi burde vite om? Bare svar på denne meldingen.\n\nVelkommen tilbake!\n\nHilsen {{host.name}}",
      },
    ],
  },
  {
    preset: "review_request",
    name: "Be om anmeldelse",
    blurb: "Be om en anmeldelse dagen etter utsjekk.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "check_out", offsetDays: 1, at: "11:00" },
    conditions: [],
    actions: [
      {
        type: "send_message",
        medium: "channel",
        aiPersonalize: true,
        body:
          "Hei {{guest.first_name}}, takk for at dere bodde på {{property.name}}! Det betyr mye for oss om du tar deg tid til å skrive en kort anmeldelse. Velkommen tilbake en annen gang.\n\nHilsen {{host.name}}",
      },
    ],
  },
  {
    preset: "payment_reminder",
    name: "Betalingspåminnelse",
    blurb: "Direktebookinger med restbeløp 14 dager før.",
    enabledByDefault: false,
    enabled: true,
    trigger: { type: "check_in", offsetDays: -14, at: "10:00" },
    conditions: [
      { field: "channel", op: "in", value: ["direct"] },
      { field: "balance_due", op: "gte", value: 1 },
    ],
    actions: [
      {
        type: "send_message",
        medium: "email",
        subject: "Påminnelse om betaling for {{property.name}}",
        body:
          "Hei {{guest.first_name}}!\n\nDet gjenstår {{booking.balance_due}} for oppholdet ditt på {{property.name}} ({{booking.check_in}}–{{booking.check_out}}, bookingkode {{booking.code}}). Betal gjerne innen en uke før ankomst.\n\nHilsen {{host.name}}",
      },
    ],
  },
  {
    preset: "returning_guest",
    name: "Kjent gjest tilbake",
    blurb: "Merk gjenkommende gjester og si fra til deg.",
    enabledByDefault: false,
    enabled: true,
    trigger: { type: "booking_created" },
    conditions: [{ field: "returning_guest", op: "is_true" }],
    actions: [
      { type: "add_tag", target: "guest", tag: "Gjenkommende" },
      { type: "notify", to: "owner", via: "app", message: "{{guest.full_name}} har booket {{property.name}} igjen ({{booking.check_in}})." },
    ],
  },
  {
    preset: "long_stay_midclean",
    name: "Mellomvask ved lange opphold",
    blurb: "Vask midt i oppholdet når gjesten blir minst 7 netter.",
    enabledByDefault: false,
    enabled: true,
    trigger: { type: "check_in", offsetDays: 3, at: "11:00" },
    conditions: [{ field: "nights", op: "gte", value: 7 }],
    actions: [
      {
        type: "create_task",
        taskType: "cleaning",
        title: "Mellomvask {{property.name}}",
        assignee: "property_cleaner",
        dueRelativeTo: "trigger",
        dueOffsetHours: 2,
        priority: "normal",
        checklist: ["Bytt håndklær", "Tøm søppel", "Fyll på forbruksvarer"],
      },
    ],
  },
  {
    preset: "urgent_message",
    name: "Hastemelding fra gjest",
    blurb: "Varsle på SMS når gjesten skriver om lekkasje, strøm eller nøkkel.",
    enabledByDefault: true,
    enabled: true,
    trigger: { type: "message_received" },
    conditions: [{ field: "message_contains", op: "contains", value: "lekker, lekkasje, strøm, kald, nøkkel, låst ute, kommer ikke inn, brann, leak, power, locked" }],
    actions: [{ type: "notify", to: "owner", via: "sms", message: "Mulig hastesak fra {{guest.full_name}} på {{property.name}}. Sjekk innboksen." }],
  },
];

/** Startmaler i malbiblioteket. */
export const STARTER_TEMPLATES: { name: string; subject?: string; body: string }[] = [
  {
    name: "Veibeskrivelse",
    body: "Hei {{guest.first_name}}! Her er veibeskrivelse til {{property.name}}: {{property.address}}. {{property.parking}} Mer info i gjesteguiden: {{property.guidebook_url}}",
  },
  {
    name: "Wi-Fi",
    body: "Wi-Fi-nettverket heter {{property.wifi_name}} og passordet er {{property.wifi_password}}.",
  },
  {
    name: "Utsjekk i morgen",
    body: "Hei {{guest.first_name}}! Bare en påminnelse om utsjekk i morgen kl. {{booking.check_out_time}}. Legg nøkkelen tilbake der du fant den, og start oppvaskmaskinen før dere drar. God tur hjem!",
  },
  {
    name: "Takk for forespørselen",
    body: "Hei {{guest.first_name}}, takk for forespørselen om {{property.name}} {{booking.check_in}}–{{booking.check_out}}. Datoene er ledige. Vil du at jeg sender et tilbud?",
  },
];

function localizeAction(a: Action, text: PresetActionText | undefined): Action {
  if (!text) return a;
  switch (a.type) {
    case "send_message":
      return { ...a, body: text.body ?? a.body, subject: text.subject ?? a.subject };
    case "create_task":
      return { ...a, title: text.title ?? a.title, description: text.description ?? a.description, checklist: text.checklist ?? a.checklist };
    case "notify":
      return { ...a, message: text.message ?? a.message };
    case "add_tag":
      return { ...a, tag: text.tag ?? a.tag };
  }
}

/**
 * Oppskriften på dashbordets språk: navn og forklaring, og på andre språk enn norsk også
 * meldingstekst, oppgaver og varsler. Brukes når verten oppretter en automatisering fra en oppskrift.
 */
export function localizePreset(p: Preset, locale: Locale): Preset {
  const text = (presetText[locale] as Record<string, { name: string; blurb: string } | undefined>)[p.preset];
  if (!text) return p;
  const content = locale === "nb" ? undefined : (presetContent[locale] as Record<string, PresetContent | undefined>)[p.preset];
  return {
    ...p,
    name: text.name,
    blurb: text.blurb,
    actions: content ? p.actions.map((a, i) => localizeAction(a, content.actions[i])) : p.actions,
    conditions: content?.keywords ? p.conditions.map((c) => (c.field === "message_contains" ? { ...c, value: content.keywords } : c)) : p.conditions,
  };
}
