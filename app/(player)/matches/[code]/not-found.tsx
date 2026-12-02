import { SearchX } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/states";

export default function MatchNotFound() {
  return <Card><EmptyState icon={<SearchX aria-hidden className="h-6 w-6" />} title="No match found with this ID" description="Check the match ID with your opponent. IDs are 8 letters and numbers." action={<ButtonLink href="/matches">Go to matches</ButtonLink>} /></Card>;
}
