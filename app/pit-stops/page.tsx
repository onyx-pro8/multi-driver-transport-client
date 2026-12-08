import type { Metadata } from "next";
import { PitStopsPage } from "@/components/home/PitStopsPage";

export const metadata: Metadata = {
  title: "Pit-Stops | Multi-Driver Transport",
  description: "Approved storage boxes where drivers hand packages over, normal, chilled or frozen, released to the next driver by code.",
};

export default function Page() {
  return <PitStopsPage />;
}
