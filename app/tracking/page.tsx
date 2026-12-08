import type { Metadata } from "next";
import { TrackingPage } from "@/components/home/TrackingPage";

export const metadata: Metadata = {
  title: "Tracking | Multi-Driver Transport",
  description: "Follow every leg of a delivery on one timeline and map, with package numbers, release codes and a custody log.",
};

export default function Page() {
  return <TrackingPage />;
}
