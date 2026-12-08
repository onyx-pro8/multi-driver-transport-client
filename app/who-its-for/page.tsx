import type { Metadata } from "next";
import { WhoItsForPage } from "@/components/home/WhoItsForPage";

export const metadata: Metadata = {
  title: "Who it's for | Multi-Driver Transport",
  description: "Join MDTMS as a seller, driver, buyer or Pit-Stop Provider.",
};

export default function Page() {
  return <WhoItsForPage />;
}
