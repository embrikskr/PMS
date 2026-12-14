import type { SubprocessorText } from "../../subprocessors";

const SCC = "EU Standard Contractual Clauses (SCCs)";

const text: Record<string, SubprocessorText> = {
  supabase: {
    entity: "Supabase Inc., USA",
    purpose: "Database, file storage and sign-in",
    data: "Everything stored in the service: customer accounts, guests, bookings, messages and payment status",
    location: "EU region (data is stored in the EU)",
    transfer: `${SCC} for any support access from countries outside the EU/EEA`,
  },
  vercel: {
    entity: "Vercel Inc., USA",
    purpose: "Hosting of the website and the app",
    data: "Requests to the service (content in transit, IP addresses and technical logs)",
    location: "EU and global network; processing may take place outside the EU/EEA",
    transfer: SCC,
  },
  stripe: {
    entity: "Stripe Payments Europe Ltd., Ireland",
    purpose: "Card payments for subscriptions and direct bookings, and payouts to the host",
    data: "Name, email, amount and payment details. Card numbers go straight to Stripe and are never stored by us",
    location: "EU and USA",
    transfer: SCC,
  },
  anthropic: {
    entity: "Anthropic PBC, USA",
    purpose: "The AI assistant: suggested replies, translation and summaries",
    data: "Messages and booking details needed to produce the suggestion",
    location: "Processing may take place outside the EU/EEA (USA)",
    transfer: SCC,
    condition: "Only when the AI features are used",
  },
  channex: {
    entity: "Channex.io",
    purpose: "Channel sync: bookings, prices and availability with Airbnb, Booking.com and other channels",
    data: "Bookings with the guest's name and contact details, and messages from the channels",
    location: "See the supplier's data processing agreement",
    transfer: `${SCC} where processing takes place outside the EU/EEA`,
    condition: "Only when channel sync via Channex is connected. Calendar links (iCal) are fetched directly from the channels without Channex",
  },
  email: {
    entity: "Resend Inc., USA, or ActiveCampaign LLC (Postmark), USA. One of them is in use",
    purpose: "Sending email: confirmations to guests, notifications and forms from the website",
    data: "Email address, name and the content of the email",
    location: "Processing may take place outside the EU/EEA (USA)",
    transfer: SCC,
  },
  sentry: {
    entity: "Functional Software Inc., USA",
    purpose: "Error monitoring, so that we detect and fix errors",
    data: "Technical error messages. We do not intentionally send names, email addresses or message content, but an error message may in exceptional cases contain such data",
    location: "Processing may take place outside the EU/EEA (USA)",
    transfer: SCC,
    condition: "Only when error monitoring is switched on at our end",
  },
  seam: {
    entity: "Seam Labs Inc., USA",
    purpose: "Smart lock: creates and removes door codes for stays",
    data: "Name of the code holder (guest or cleaner), time period and door code",
    location: "Processing may take place outside the EU/EEA (USA)",
    transfer: SCC,
    condition: "Only when the customer has connected a smart lock via Seam",
  },
  nuki: {
    entity: "Nuki Home Solutions GmbH, Austria",
    purpose: "Smart lock: creates and removes door codes for stays",
    data: "Name of the code holder (guest or cleaner), time period and door code",
    location: "EU",
    condition: "Only when the customer has connected a Nuki lock",
  },
  twilio: {
    entity: "Twilio Ireland Ltd., Ireland / Twilio Inc., USA",
    purpose: "Text messages (SMS) to and from guests",
    data: "Phone number and the content of the message",
    location: "Processing may take place outside the EU/EEA (USA)",
    transfer: SCC,
    condition: "Only when SMS has been set up. Not in use by default",
  },
  vipps: {
    entity: "Vipps MobilePay AS, Norway",
    purpose: "Payment with Vipps and MobilePay",
    data: "Phone number, name and amount",
    location: "EU/EEA",
    condition: "Only when mobile payment is switched on",
  },
  met: {
    name: "Norwegian Meteorological Institute (MET)",
    entity: "Norwegian Meteorological Institute, Norway",
    purpose: "Weather data for pricing and operations (for example frost and snow warnings)",
    data: "No personal data. Only the approximate location of the property",
    location: "Norway",
    condition: "Only when weather is used in pricing or cabin care",
  },
};

export default text;
