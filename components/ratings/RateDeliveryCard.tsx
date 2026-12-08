"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Star, Truck, Warehouse } from "lucide-react";
import { RatingList, SCORE_WORDS, StarInput, StarRow } from "@/components/ratings/ratingUi";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { getOrderRatings, rateOrder } from "@/lib/ratingApi";
import { showToast } from "@/lib/toast";
import type { OrderRatings, RatingTarget } from "@/types/rating";

/**
 * After delivery the buyer and the seller rate each driver and Pit-Stop,
 * 1 to 5 stars with an optional comment, and may change it later. The System
 * Admin sees every rating on the order here. Hidden when there is nothing to
 * rate (before delivery, or a pick-up order).
 */
export function RateDeliveryCard({ orderId }: { orderId: number }) {
  const [data, setData] = useState<OrderRatings | null>(null);

  const load = useCallback(() => {
    getOrderRatings(orderId)
      .then(setData)
      .catch(() => setData(null));
  }, [orderId]);

  useEffect(() => {
    load();
  }, [load]);

  if (!data) return null;

  if (data.rater_role === null) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Star className="h-4 w-4 text-primary" /> Ratings
          </CardTitle>
          <CardDescription>What the buyer and the seller said about each driver and Pit-Stop.</CardDescription>
        </CardHeader>
        <CardContent className="p-5">
          <RatingList
            items={data.ratings}
            mode="given"
            empty="The buyer and the seller have not rated this delivery yet."
          />
        </CardContent>
      </Card>
    );
  }

  if (!data.can_rate) return null;
  const rated = data.targets.filter((t) => t.my_rating).length;
  const total = data.targets.length;

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <CardTitle className="flex items-center gap-2">
            <Star className="h-4 w-4 text-primary" /> Rate the delivery
          </CardTitle>
          <CardDescription>
            How did each driver{data.targets.some((t) => t.target_type === "pitstop") ? " and Pit-Stop" : ""} do? They see
            your stars and comment, and so does the System Admin.
          </CardDescription>
        </div>
        <span
          className={
            rated === total
              ? "shrink-0 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              : "shrink-0 rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-muted-foreground"
          }
        >
          {rated === total ? "All rated" : `${rated} of ${total} rated`}
        </span>
      </CardHeader>
      <CardContent className="space-y-3 p-5">
        {data.targets.map((target) => (
          <TargetRow key={`${target.target_type}-${target.target_id}`} orderId={orderId} target={target} onSaved={setData} />
        ))}
      </CardContent>
    </Card>
  );
}

function TargetRow({
  orderId,
  target,
  onSaved,
}: {
  orderId: number;
  target: RatingTarget;
  onSaved: (next: OrderRatings) => void;
}) {
  const mine = target.my_rating;
  const [editing, setEditing] = useState(!mine);
  const [score, setScore] = useState(mine?.score ?? 0);
  const [comment, setComment] = useState(mine?.comment ?? "");
  const [saving, setSaving] = useState(false);
  const Icon = target.target_type === "driver" ? Truck : Warehouse;
  const fieldId = `rating-comment-${target.target_type}-${target.target_id}`;

  const save = async () => {
    if (!score) return;
    setSaving(true);
    try {
      onSaved(await rateOrder(orderId, { target_type: target.target_type, target_id: target.target_id, score, comment }));
      setEditing(false);
      showToast(mine ? "Rating changed" : `Thanks, you rated ${target.name} ${score} of 5`, "success");
    } catch (err) {
      showToast(err instanceof Error ? err.message : "Could not save the rating", "error");
    } finally {
      setSaving(false);
    }
  };

  const cancel = () => {
    setScore(mine?.score ?? 0);
    setComment(mine?.comment ?? "");
    setEditing(false);
  };

  return (
    <div className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Icon className="h-4 w-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <p className="font-medium">{target.name}</p>
            <p className="text-xs text-muted-foreground">
              {target.target_type === "driver" ? "Driver" : "Pit-Stop"}
              {target.detail ? ` · ${target.detail}` : ""}
            </p>
          </div>
        </div>
        {mine && !editing ? (
          <div className="flex items-center gap-2">
            <StarRow score={mine.score} />
            <span className="text-sm font-medium">{SCORE_WORDS[mine.score]}</span>
            <Button variant="ghost" size="sm" onClick={() => setEditing(true)} aria-label={`Change your rating of ${target.name}`}>
              <Pencil className="h-3.5 w-3.5" /> Change
            </Button>
          </div>
        ) : null}
      </div>

      {mine && !editing && mine.comment ? (
        <p className="mt-3 rounded-lg bg-muted/60 px-3 py-2 text-sm">“{mine.comment}”</p>
      ) : null}

      {editing ? (
        <div className="mt-4 space-y-3">
          <StarInput value={score} onChange={setScore} disabled={saving} label={`Rate ${target.name}`} />
          {score ? (
            <div className="space-y-1">
              <label htmlFor={fieldId} className="text-xs font-medium text-muted-foreground">
                Comment (optional)
              </label>
              <Textarea
                id={fieldId}
                value={comment}
                maxLength={500}
                onChange={(e) => setComment(e.target.value)}
                placeholder={
                  target.target_type === "driver"
                    ? "Was the package on time and in good shape?"
                    : "Was the package kept well and ready on time?"
                }
                className="min-h-[72px]"
                disabled={saving}
              />
              <p className="text-right text-xs tabular-nums text-muted-foreground">{comment.length}/500</p>
            </div>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" onClick={save} disabled={!score || saving}>
              {saving ? "Saving…" : mine ? "Save change" : "Save rating"}
            </Button>
            {mine ? (
              <Button size="sm" variant="outline" onClick={cancel} disabled={saving}>
                Cancel
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
