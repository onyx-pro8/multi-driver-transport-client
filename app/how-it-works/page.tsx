import type { Metadata } from "next";
import { HowItWorksPage } from "@/components/home/HowItWorksPage";

export const metadata: Metadata = {
  title: "How it works | Multi-Driver Transport",
  description: "How MDTMS carries one order across a relay of drivers, by road, air or sea, with Pit-Stops between hand-overs.",
};

export default function Page() {
  return <HowItWorksPage />;
}
