import type { Metadata } from "next";
import { FreshFoodPage } from "@/components/home/FreshFoodPage";

export const metadata: Metadata = {
  title: "Fresh food | Multi-Driver Transport",
  description: "Vegetables, fruit, meat and meals from local sellers, kept at the right temperature by cooler drivers and chilled Pit-Stops.",
};

export default function Page() {
  return <FreshFoodPage />;
}
