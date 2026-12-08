/** Draft WP12: the buyer and the seller rate each driver and Pit-Stop after delivery. */
export type RatingTargetType = "driver" | "pitstop";
export type RaterRole = "seller" | "buyer";

export interface MyRating {
  score: number;
  comment: string | null;
  updated_at: string;
}

export interface RatingTarget {
  target_type: RatingTargetType;
  /** The driver's account id, or the Pit-Stop's storage id. */
  target_id: number;
  name: string;
  detail: string;
  my_rating: MyRating | null;
}

export interface RatingEntry {
  id: number;
  order_id: number;
  order_title: string;
  target_type: RatingTargetType;
  target_user_id: number;
  target_name: string;
  storage_id: number | null;
  storage_name: string | null;
  rater_role: RaterRole;
  rater_name: string;
  score: number;
  comment: string | null;
  created_at: string;
  updated_at: string;
}

export interface OrderRatings {
  order_id: number;
  /** How the viewer rates this order; null for the System Admin. */
  rater_role: RaterRole | null;
  can_rate: boolean;
  waiting_reason: string | null;
  targets: RatingTarget[];
  /** Every rating on the order, for the System Admin. */
  ratings: RatingEntry[];
}

export interface RatingSummary {
  average: number | null;
  count: number;
  /** How many ratings gave 1, 2, 3, 4 and 5. */
  by_score: number[];
}

export interface RatingsBlock {
  summary: RatingSummary;
  items: RatingEntry[];
}

export interface RatingsReceived {
  driver: RatingsBlock;
  pitstop: RatingsBlock;
}
