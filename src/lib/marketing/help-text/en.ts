import type { HelpText } from "../help-i18n";

const text: Record<string, HelpText> = {
  "opprett-konto-og-forste-enhet": {
    title: "Create an account and your first unit",
    intro: "We take on new customers by agreement. You send a request and get a personal link to create the account.",
    steps: [
      'Go to "Become a customer" and enter your name, email and how many units you have.',
      "We get in touch and send you a link. Open it and choose a password.",
      'Choose "New unit" in the dashboard. Give the unit a name, address, number of bedrooms and maximum number of guests.',
      "Enter the check-in and check-out times. These are used in messages and in the guidebook.",
      'Continue by connecting the channels, see "Connect Airbnb, Booking.com and Vrbo".',
    ],
    tip: "A unit is anything that can be booked on its own. If you rent out a flat and a bedsit in the same house separately, you create two units.",
  },
  "koble-kanalene": {
    title: "Connect Airbnb, Booking.com and Vrbo",
    intro: "We connect the channels together with you once the account has been created. After that, calendar, prices and availability are kept the same on all channels.",
    steps: [
      "Tell us which channels you use, and which listings belong to which unit.",
      "Sign in to the channel and approve the connection when you hear from us.",
      "We connect each listing to the right unit, and future bookings are brought into the calendar.",
      "Look over the calendar and the prices before you start changing them from here.",
    ],
    tip: "Do you use more channels than these three? Let us know, and we will look at them at the same time.",
  },
  "inviter-teamet": {
    title: "Invite your team",
    intro: "You can give colleagues, cleaners and your accountant access without sharing your password.",
    steps: [
      'Go to "Settings" and "Team".',
      "Enter the email address and choose a role, for example administrator, staff or cleaner.",
      "The person gets an invitation by email and creates their own password.",
    ],
    tip: "Cleaners only see their tasks and the units they are to clean, not guests or finances.",
  },
  "hvor-ofte-oppdateres-kalenderen": {
    title: "How often is the calendar updated?",
    intro: "Bookings, prices and availability are sent continuously between Northguest and the channels.",
    sections: [
      { h: "What happens when a booking comes in?", p: "The booking is added to the calendar, and the dates are closed on the other channels." },
      { h: "What about double bookings?", p: "If two bookings should overlap anyway, you are notified straight away, so you can sort it out before the guests arrive." },
    ],
  },
  "blokker-datoer-for-eier": {
    title: "Block dates for the owner",
    intro: "If you or the owner are going to use the place yourselves, you block the dates in the calendar, and they are closed on all channels.",
    steps: [
      "Open the calendar and select the dates by dragging across them.",
      'Choose "Block" and add a reason if you like, for example "Owner stay".',
      "The block is sent to all connected channels.",
    ],
  },
  "velg-hvor-mye-los-skal-gjore": {
    title: "Choose how much Polaris AI does on its own",
    intro: "Polaris AI has two levels: “Suggestions” and “Semi-automatic”. You decide which one is used.",
    sections: [
      { h: "Suggestions", p: 'Polaris AI writes a draft for every reply and always asks before anything is sent. You see the draft in the inbox and press "Send" or edit it first. This is the default.' },
      { h: "Semi-automatic", p: "Polaris AI answers simple questions itself, such as check-in, wifi and parking. Everything else, and anything it is unsure about, waits for you." },
      { h: "Off", p: "Polaris AI writes nothing. Automatic messages from your templates are still sent." },
    ],
    tip: "Polaris AI only answers based on what is in your guidebook and house rules. If it does not know the answer, it says so instead of guessing.",
  },
  "lag-en-velkomstmelding": {
    title: "Create a welcome message",
    intro: "A good welcome message saves you a lot of questions. Northguest sends it automatically before check-in.",
    steps: [
      'Go to "Messages" and "Templates".',
      'Choose "Welcome" and write the text. Use the fields for the guest\'s name and the check-in time.',
      "Choose when it should be sent, for example two days before arrival at 12:00.",
      "Save. The message is sent automatically to guests with new bookings.",
    ],
  },
  "oversettelse-av-meldinger": {
    title: "Translation of messages",
    intro: "If the guest writes in another language, you see both the original and a translation in the inbox.",
    sections: [
      { h: "When you reply", p: "Write in your own language as usual. Polaris AI translates the reply into the guest's language before it is sent, and you see both versions." },
      { h: "Which languages?", p: "Polaris AI handles most major languages, including English, German, French, Spanish, Dutch, Italian, Polish and the Nordic languages." },
    ],
  },
  "aktiver-kortbetaling": {
    title: "Activate card payment",
    intro: "With card payment, guests who book directly can pay by card, Apple Pay or Google Pay.",
    steps: [
      'Go to "Settings" and "Payments".',
      'Choose "Connect Stripe" and enter the details about your company and your bank account number at Stripe.',
      "Once Stripe has approved the account, you switch on card payment for your direct booking page.",
    ],
    tip: "The card fee is added and is deducted by Stripe. Northguest takes 2% per direct booking on Start, 1% on Proff and 0.5% on Byrå.",
  },
  "nar-kommer-utbetalingen": {
    title: "When does the payout arrive?",
    intro: "It depends on where the guest has paid.",
    sections: [
      { h: "Airbnb, Booking.com and Vrbo", p: "The channels pay out according to their own rules, often around check-in. Northguest shows the expected payout per booking." },
      { h: "Direct bookings", p: "Card payments are paid out from Stripe to your account, usually within a few business days." },
    ],
  },
  "automatisk-vask-etter-utsjekk": {
    title: "Automatic cleaning after check-out",
    intro: "Northguest can create a cleaning task every time a guest checks out, and assign it to the right cleaner.",
    steps: [
      'Go to "Cleaning" and "Rules".',
      'Choose "New rule: clean at check-out" and which units it applies to.',
      "Choose a cleaner or cleaning company, and add a checklist.",
      "The cleaner sees the task on their phone with the time and the checklist.",
    ],
  },
  "gi-vaskebyraet-tilgang": {
    title: "Give the cleaning company access",
    intro: "A cleaning company can get its own sign-in and see only the tasks it is to do.",
    steps: [
      'Go to "Settings" and "Team", and choose "Invite".',
      'Choose the role "Cleaner" and enter the email address of the company.',
      "Choose which units they should have access to.",
    ],
    tip: "The company does not see the guests' names, phone numbers or payments.",
  },
  "lag-en-sjekkliste": {
    title: "Create a checklist",
    intro: "Checklists make sure the cleaning is the same every time, no matter who does it.",
    steps: [
      'Go to "Cleaning" and "Checklists", and choose "New checklist".',
      'Add the items, for example "Change the bed linen" and "Top up the coffee".',
      "Link the checklist to a cleaning rule or a unit.",
    ],
  },
  "endre-abonnement": {
    title: "Change your subscription",
    intro: "You can switch plan or change the number of units whenever you like.",
    steps: [
      'Go to "Settings" and "Subscription".',
      "If you have 1 to 3 units (Start), you can change the number directly. The price is €26 per unit per month and is adjusted from the next invoice.",
      "If you get more than three units, you request a quote for Proff or Byrå.",
    ],
  },
  "last-ned-faktura": {
    title: "Download an invoice",
    intro: "All invoices are kept in Northguest and can be downloaded as PDF.",
    steps: ['Go to "Settings" and "Subscription".', 'Choose "Invoices" and press the invoice you want to download.'],
  },
  "slett-gjestedata": {
    title: "Delete guest data",
    intro: "Guests have the right to ask for their data to be deleted.",
    steps: [
      'Find the guest under "Guests".',
      "Request deletion for the guest. Name, contact details and messages are deleted or anonymised.",
      "The booking is kept without personal data, because the Norwegian Accounting Act requires that the sale can be documented.",
    ],
    tip: "Read more about how we process data in the privacy policy.",
  },
};

export default text;
