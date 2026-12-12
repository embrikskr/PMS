import {
  BarChart3,
  BookOpen,
  CalendarDays,
  CreditCard,
  Globe,
  KeyRound,
  MessagesSquare,
  Network,
  Sparkles,
  SprayCan,
  TrendingUp,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { FeatureIcon as Name } from "@/lib/marketing/features";

const map: Record<Name, LucideIcon> = {
  channels: Network,
  calendar: CalendarDays,
  inbox: MessagesSquare,
  ai: Sparkles,
  pricing: TrendingUp,
  direct: Globe,
  payments: CreditCard,
  tasks: SprayCan,
  reports: BarChart3,
  owners: UsersRound,
  guide: BookOpen,
  locks: KeyRound,
};

export function FeatureIcon({ name, className }: { name: Name; className?: string }) {
  const Icon = map[name];
  return <Icon className={className} aria-hidden />;
}
