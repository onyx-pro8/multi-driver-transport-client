import { apiRequest } from "./http";
import type { OrderRatings, RatingTargetType, RatingsReceived } from "@/types/rating";

/** Draft WP12: ratings after delivery. */
export function getOrderRatings(orderId: number): Promise<OrderRatings> {
  return apiRequest(`/api/ratings/orders/${orderId}`);
}

export function rateOrder(
  orderId: number,
  input: { target_type: RatingTargetType; target_id: number; score: number; comment?: string | null }
): Promise<OrderRatings> {
  return apiRequest(`/api/ratings/orders/${orderId}`, {
    method: "PUT",
    body: JSON.stringify({ ...input, comment: input.comment?.trim() || null }),
  });
}

/** What the signed-in driver or Pit-Stop provider was given. */
export function getMyRatings(): Promise<RatingsReceived> {
  return apiRequest(`/api/ratings/me`);
}
