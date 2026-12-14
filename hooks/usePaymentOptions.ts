"use client";

import { useEffect, useState } from "react";
import { getPaymentOptions } from "@/lib/paymentApi";
import type { PaymentOptions } from "@/types/payment";

/** Whether buyers can pay by card, and the currency new prices start in. Null until it is known. */
export function usePaymentOptions(): PaymentOptions | null {
  const [options, setOptions] = useState<PaymentOptions | null>(null);

  useEffect(() => {
    let alive = true;
    getPaymentOptions()
      .then((next) => alive && setOptions(next))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  return options;
}
