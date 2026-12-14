"use client";

import { Hash, Hexagon, Loader2, MapPin, Pentagon, Plane, Ship, Truck, X } from "lucide-react";
import { FormEvent, useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { getHexagonAreaAvg, getResolution, isValidCell } from "h3-js";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { usePaymentOptions } from "@/hooks/usePaymentOptions";
import { createDriverZone, getPricingConfig, listPricingRegions, updateDriverZone } from "@/lib/api";
import {
  chooseResolutionForArea,
  estimateCellCount,
  formatAreaKm2,
  formatDistanceKm,
  haversineKm,
  polygonAreaKm2,
} from "@/lib/geo";
import { cn, currencyLabel } from "@/lib/utils";
import { DEFAULT_BOOKING_FEE_RATE, formatBookingFeePercent } from "@/lib/pricing";
import { HUB_ROLE_COLORS, isHubMode, type HubRole } from "@/lib/transportMode";
import { defaultOperationEndDate, todayOperationDate, SCHEDULE_PATTERNS, WEEKDAY_OPTIONS } from "@/lib/zoneSchedule";
import type { SchedulePattern } from "@/types";
import { isLikelyWater, reverseGeocode } from "@/lib/places";
import { terminalHubName } from "@/lib/terminals";
import { TerminalSearchInput } from "./TerminalSearchInput";
import {
  CURRENCIES,
  type CellInputMode,
  type ConvertH3Response,
  type Currency,
  type DriverZone,
  type HubTerminal,
  type LatLngPoint,
  type TransportMode,
  type ZonePricingMode,
} from "@/types";

import { H3MapView } from "@/components/map/H3MapViewDynamic";
import {
  ZoneDraftSettings,
  draftFromZone,
  draftToPayload,
  type ZoneDraftValue,
} from "./ZoneDraftSettings";

const RESOLUTIONS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
/** Default H3 resolution for hub-derived cells on air/sea routes. */
const HUB_ROUTE_RESOLUTION = 7;

// Module-level constant so the "no cells" prop has a stable reference
// across renders. Prevents H3MapView from invalidating downstream memos.
const EMPTY_CELLS: string[] = [];

const TRANSPORT_OPTIONS: { mode: TransportMode; label: string; hint: string; icon: typeof Plane }[] = [
  { mode: "land", label: "Land", hint: "An area you drive in", icon: Truck },
  { mode: "air", label: "Air", hint: "Airport to airport", icon: Plane },
  { mode: "sea", label: "Sea", hint: "Port to port", icon: Ship },
];

const MODE_INTRO: Record<TransportMode, string> = {
  land: "The area you drive in, when you work and what you charge.",
  air: "The two airports, the flight times and what you charge.",
  sea: "The two ports, the sailing times and what you charge.",
};

const AREA_MODES: { mode: CellInputMode; label: string; icon: typeof Plane; hint: string }[] = [
  { mode: "draw", label: "Hexagons", icon: Hexagon, hint: "Click hexagons on the map to add or remove them." },
  {
    mode: "geofence",
    label: "Geofence",
    icon: Pentagon,
    hint: "Click the map to add corner points. Drag a point to move it.",
  },
  { mode: "manual", label: "Cell IDs", icon: Hash, hint: "Paste H3 cell IDs, one per line or separated by commas." },
];

/** "7 · about 5.16 km² each": the average hexagon size at a resolution. */
function resolutionLabel(resolution: number): string {
  return `${resolution} · about ${formatAreaKm2(getHexagonAreaAvg(resolution, "km2"))} each`;
}

interface Props {
  zones: DriverZone[];
  conversion: ConvertH3Response | null;
  editingZone: DriverZone | null;
  /** Driver name for a new zone (the signed-in driver's own name). */
  defaultDriverName?: string;
  onSaved: (zone: DriverZone) => void;
  onCancelEdit: () => void;
  onMessage: (text: string, type?: "success" | "error") => void;
}

function parseManualCells(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

interface ZoneRateInput {
  base_fee: number | null;
  cost_per_km: number | null;
  cost_per_hour: number | null;
  cost_per_h3_cell: null;
  cost_per_kg: null;
  cost_per_volume_unit: null;
  time_of_day_factor: null;
  minimum_fee: null;
}

/** Stored rate value → input string ("" when unset). */
function rateToInput(value: number | null | undefined): string {
  return value == null ? "" : String(value);
}

/**
 * Parse an optional pricing input. Empty string → null (not set). Throws with
 * a friendly message when the value is present but not a valid number ≥ 0.
 */
function parseOptionalRate(raw: string, label: string): number | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`${label} must be a number ≥ 0.`);
  }
  return n;
}

export function AddDriverZoneForm({
  zones,
  conversion,
  editingZone,
  defaultDriverName = "",
  onSaved,
  onCancelEdit,
  onMessage,
}: Props) {
  const titleId = useId();
  const [driverName, setDriverName] = useState(defaultDriverName);
  const [zoneName, setZoneName] = useState("");
  const [resolution, setResolution] = useState("7");
  const [mode, setMode] = useState<CellInputMode>("draw");
  const [selectedCells, setSelectedCells] = useState<string[]>([]);
  const [boundary, setBoundary] = useState<LatLngPoint[]>([]);
  const [transportMode, setTransportMode] = useState<TransportMode>("land");
  // Milestone 5 — detailed per-zone pricing. Empty string means "not set".
  const [baseFee, setBaseFee] = useState("");
  const [costPerKm, setCostPerKm] = useState("");
  const [costPerHour, setCostPerHour] = useState("");
  const [pricingMode, setPricingMode] = useState<ZonePricingMode>("system");
  const [pricingRegionId, setPricingRegionId] = useState<string>("");
  const [pricingRegions, setPricingRegions] = useState<
    import("@/types").PricingRegion[]
  >([]);
  const defaultCurrency: Currency = usePaymentOptions()?.default_currency ?? "USD";
  const [currency, setCurrency] = useState<Currency>(defaultCurrency);
  const [bookingFeeRate, setBookingFeeRate] = useState(DEFAULT_BOOKING_FEE_RATE);
  const [available, setAvailable] = useState(true);
  const [trustForwarder, setTrustForwarder] = useState(false);
  const [draftSettings, setDraftSettings] = useState<ZoneDraftValue>(() => draftFromZone(null));
  const [manualText, setManualText] = useState("");
  const [saving, setSaving] = useState(false);
  /**
   * In geofence mode, picking H3 resolution by hand for a large area is
   * a footgun — at res 7 a city-sized polygon explodes into thousands of
   * cells and the map can stall. When enabled, the form derives the
   * coarsest resolution that keeps the total cell count under a budget.
   * The user can still flip it off and choose manually.
   */
  const [autoResolution, setAutoResolution] = useState(true);
  const [departureHub, setDepartureHub] = useState<HubTerminal | null>(null);
  const [arrivalHub, setArrivalHub] = useState<HubTerminal | null>(null);
  const [departureTime, setDepartureTime] = useState("");
  const [arrivalTime, setArrivalTime] = useState("");
  const [operationStartDate, setOperationStartDate] = useState(todayOperationDate);
  const [operationEndDate, setOperationEndDate] = useState(defaultOperationEndDate);
  const [schedulePattern, setSchedulePattern] = useState<SchedulePattern>("daily");
  const [weekdayStart, setWeekdayStart] = useState("1");
  const [weekdayEnd, setWeekdayEnd] = useState("5");
  const [monthDayStart, setMonthDayStart] = useState("1");
  const [monthDayEnd, setMonthDayEnd] = useState("15");
  const [operatingStartTime, setOperatingStartTime] = useState("");
  const [operatingEndTime, setOperatingEndTime] = useState("");
  const [activeHubPick, setActiveHubPick] = useState<HubRole>("departure");
  const [hubWaterWarning, setHubWaterWarning] = useState<string | null>(null);

  const isHubRoute = isHubMode(transportMode);

  // Air/sea legs are a line between two terminals; show the route distance so
  // the transporter can price it per km.
  const routeDistanceKm = useMemo(() => {
    if (
      !isHubRoute ||
      !departureHub ||
      !arrivalHub ||
      !Number.isFinite(departureHub.lat) ||
      !Number.isFinite(departureHub.lng) ||
      !Number.isFinite(arrivalHub.lat) ||
      !Number.isFinite(arrivalHub.lng)
    ) {
      return null;
    }
    return haversineKm(
      { lat: departureHub.lat, lng: departureHub.lng },
      { lat: arrivalHub.lat, lng: arrivalHub.lng }
    );
  }, [isHubRoute, departureHub, arrivalHub]);

  const selectedPricingRegion = useMemo(() => {
    const id = Number(pricingRegionId);
    if (!Number.isFinite(id)) return null;
    return pricingRegions.find((r) => r.id === id) ?? null;
  }, [pricingRegionId, pricingRegions]);

  useEffect(() => {
    getPricingConfig()
      .then((cfg) => setBookingFeeRate(cfg.booking_fee_rate))
      .catch(() => setBookingFeeRate(DEFAULT_BOOKING_FEE_RATE));
    listPricingRegions()
      .then(setPricingRegions)
      .catch(() => setPricingRegions([]));
  }, []);

  useEffect(() => {
    if (editingZone) {
      setDriverName(editingZone.driver_name);
      setZoneName(editingZone.zone_name);
      setResolution(String(editingZone.resolution));
      setSelectedCells(editingZone.h3_cells);
      setManualText(editingZone.h3_cells.join("\n"));
      setTransportMode(editingZone.transport_mode ?? "land");
      setBaseFee(rateToInput(editingZone.base_fee));
      setCostPerKm(rateToInput(editingZone.cost_per_km));
      setCostPerHour(rateToInput(editingZone.cost_per_hour));
      setPricingMode(editingZone.pricing_mode ?? "system");
      setPricingRegionId(
        editingZone.pricing_region_id != null ? String(editingZone.pricing_region_id) : ""
      );
      setCurrency(editingZone.currency ?? "USD");
      setAvailable(editingZone.available ?? true);
      setTrustForwarder(editingZone.trust_payment_forwarder ?? false);
      setDraftSettings(draftFromZone(editingZone));
      setDepartureHub(editingZone.departure_hub);
      setArrivalHub(editingZone.arrival_hub);
      setDepartureTime(editingZone.departure_time ?? "");
      setArrivalTime(editingZone.arrival_time ?? "");
      const start =
        editingZone.operation_start_date ?? editingZone.operation_date ?? todayOperationDate();
      const end =
        editingZone.operation_end_date ?? editingZone.operation_date ?? start;
      setOperationStartDate(start);
      setOperationEndDate(end);
      setSchedulePattern(editingZone.schedule_pattern ?? "daily");
      setWeekdayStart(String(editingZone.weekday_start ?? 1));
      setWeekdayEnd(String(editingZone.weekday_end ?? 5));
      setMonthDayStart(String(editingZone.month_day_start ?? 1));
      setMonthDayEnd(String(editingZone.month_day_end ?? 15));
      setOperatingStartTime(editingZone.operating_start_time ?? "");
      setOperatingEndTime(editingZone.operating_end_time ?? "");
      if (editingZone.boundary && editingZone.boundary.length >= 3) {
        setBoundary(editingZone.boundary);
        setMode("geofence");
        // Loading an existing geofence — respect the stored resolution
        // unless the user explicitly turns auto-tune on again.
        setAutoResolution(false);
      } else {
        setBoundary([]);
        setMode("draw");
      }
    }
  }, [editingZone]);

  useEffect(() => {
    if (editingZone || !conversion) return;
    setResolution(String(conversion.resolution));
  }, [conversion, editingZone]);

  useEffect(() => {
    if (!editingZone) setCurrency(defaultCurrency);
  }, [defaultCurrency, editingZone]);

  useEffect(() => {
    if (mode !== "manual") {
      setManualText(selectedCells.join("\n"));
    }
  }, [selectedCells, mode]);

  // Best-effort land/water check: warn (don't block) if a terminal hub looks
  // like it was dropped on open water. Client requirement: transfers must
  // happen on land. Coastal ports sit on the waterline, so this is advisory.
  useEffect(() => {
    if (!isHubRoute) {
      setHubWaterWarning(null);
      return;
    }
    const depValid = departureHub && Number.isFinite(departureHub.lat) && Number.isFinite(departureHub.lng);
    const arrValid = arrivalHub && Number.isFinite(arrivalHub.lat) && Number.isFinite(arrivalHub.lng);
    if (!depValid && !arrValid) {
      setHubWaterWarning(null);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      const offenders: string[] = [];
      if (depValid) {
        const r = await reverseGeocode(departureHub!.lat, departureHub!.lng, controller.signal);
        if (isLikelyWater(r)) offenders.push("departure");
      }
      if (arrValid) {
        const r = await reverseGeocode(arrivalHub!.lat, arrivalHub!.lng, controller.signal);
        if (isLikelyWater(r)) offenders.push("arrival");
      }
      if (offenders.length > 0) {
        setHubWaterWarning(
          `The ${offenders.join(" and ")} terminal${
            offenders.length > 1 ? "s appear" : " appears"
          } to be on water. Transfers must happen on land — place ${
            offenders.length > 1 ? "them" : "it"
          } on the airport/port itself.`
        );
      } else {
        setHubWaterWarning(null);
      }
    }, 700);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [isHubRoute, departureHub, arrivalHub]);

  const resolutionNum = Number(resolution);

  // Area + cell-count estimate for the current geofence. Memoized so the
  // (mildly expensive) spherical polygon math doesn't run on every keystroke.
  const geofenceArea = useMemo(() => {
    if (mode !== "geofence" || boundary.length < 3) return 0;
    return polygonAreaKm2(boundary);
  }, [mode, boundary]);

  const recommendedResolution = useMemo(() => {
    if (geofenceArea <= 0) return null;
    return chooseResolutionForArea(geofenceArea, 400, 1, 10);
  }, [geofenceArea]);

  const estimatedCells = useMemo(() => {
    if (geofenceArea <= 0) return 0;
    return estimateCellCount(geofenceArea, resolutionNum);
  }, [geofenceArea, resolutionNum]);

  // Auto-snap the resolution dropdown to the recommendation while the
  // user is drawing a geofence and hasn't opted out of auto-tune.
  useEffect(() => {
    if (mode !== "geofence") return;
    if (!autoResolution) return;
    if (recommendedResolution == null) return;
    const next = String(recommendedResolution);
    setResolution((prev) => (prev === next ? prev : next));
  }, [mode, autoResolution, recommendedResolution]);

  useEffect(() => {
    if (mode === "manual") {
      const parsed = parseManualCells(manualText);
      const valid = parsed.filter(
        (c) => isValidCell(c) && getResolution(c) === resolutionNum
      );
      setSelectedCells(valid);
    }
  }, [manualText, mode, resolutionNum]);

  useEffect(() => {
    if (mode === "geofence") return;
    setSelectedCells((prev) => {
      const filtered = prev.filter(
        (c) => isValidCell(c) && getResolution(c) === resolutionNum
      );
      return filtered.length === prev.length ? prev : filtered;
    });
  }, [resolutionNum, mode]);

  const invalidManual = useMemo(() => {
    if (mode !== "manual") return [];
    return parseManualCells(manualText).filter(
      (c) => !isValidCell(c) || getResolution(c) !== resolutionNum
    );
  }, [manualText, mode, resolutionNum]);

  // Stabilize the props handed to the (heavy) map so unrelated form state
  // changes — e.g. typing in the driver/zone name input — don't trigger a
  // full re-layout of every saved-zone polygon on every keystroke.
  const savedZonesForMap = useMemo(
    () => zones.filter((z) => z.id !== editingZone?.id),
    [zones, editingZone?.id]
  );
  const selectedCellsForMap = useMemo(
    () => (mode !== "geofence" ? selectedCells : EMPTY_CELLS),
    [mode, selectedCells]
  );

  const clearForm = useCallback(() => {
    setDriverName(defaultDriverName);
    setZoneName("");
    setSelectedCells([]);
    setBoundary([]);
    setManualText("");
    setTransportMode("land");
    setBaseFee("");
    setCostPerKm("");
    setCostPerHour("");
    setPricingMode("system");
    setPricingRegionId("");
    setCurrency(defaultCurrency);
    setAvailable(true);
    setTrustForwarder(false);
    setDraftSettings(draftFromZone(null));
    setMode("draw");
    setAutoResolution(true);
    setDepartureHub(null);
    setArrivalHub(null);
    setDepartureTime("");
    setArrivalTime("");
    setOperationStartDate(todayOperationDate());
    setOperationEndDate(defaultOperationEndDate());
    setSchedulePattern("daily");
    setWeekdayStart("1");
    setWeekdayEnd("5");
    setMonthDayStart("1");
    setMonthDayEnd("15");
    setOperatingStartTime("");
    setOperatingEndTime("");
    setActiveHubPick("departure");
  }, [defaultDriverName, defaultCurrency]);

  function handleTransportModeChange(next: TransportMode) {
    if (next === transportMode) return;
    setTransportMode(next);
    if (isHubMode(next)) {
      setMode("draw");
      setSelectedCells([]);
      setBoundary([]);
      setManualText("");
      setResolution(String(HUB_ROUTE_RESOLUTION));
      // An airport is not a port: switching between air and sea starts the terminals over.
      setDepartureHub(null);
      setArrivalHub(null);
      setActiveHubPick("departure");
    } else {
      setDepartureHub(null);
      setArrivalHub(null);
      setDepartureTime("");
      setArrivalTime("");
    }
  }

  const handleCancel = useCallback(() => {
    clearForm();
    onCancelEdit();
  }, [clearForm, onCancelEdit]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!driverName.trim()) {
      onMessage("Driver name is required.", "error");
      return;
    }

    let rateFields: ZoneRateInput;
    try {
      rateFields = {
        base_fee: parseOptionalRate(baseFee, "Base cost"),
        cost_per_km: parseOptionalRate(costPerKm, "Cost per km"),
        cost_per_hour: parseOptionalRate(costPerHour, "Cost per hour"),
        cost_per_h3_cell: null,
        cost_per_kg: null,
        cost_per_volume_unit: null,
        time_of_day_factor: null,
        minimum_fee: null,
      };
    } catch (err) {
      onMessage(err instanceof Error ? err.message : "Invalid rate value.", "error");
      return;
    }

    if (pricingMode === "system") {
      const region = selectedPricingRegion;
      const hasRegionRates =
        region != null &&
        (region.base_fee != null || region.cost_per_km != null || region.cost_per_hour != null);
      const hasZoneRates =
        rateFields.base_fee != null ||
        rateFields.cost_per_km != null ||
        rateFields.cost_per_hour != null;
      if (!hasRegionRates && !hasZoneRates) {
        onMessage(
          "System pricing requires a region with rates or at least one rate field on this zone.",
          "error"
        );
        return;
      }
    }

    let draftFields: ReturnType<typeof draftToPayload>;
    try {
      draftFields = draftToPayload(draftSettings, isHubRoute);
    } catch (err) {
      onMessage(err instanceof Error ? err.message : "Check the delivery settings.", "error");
      return;
    }

    const finalZoneName = zoneName.trim() || `${driverName.trim()} Zone`;

    if (!operationStartDate.trim() || !operationEndDate.trim()) {
      onMessage("Operation start and end dates are required.", "error");
      return;
    }
    if (operationStartDate > operationEndDate) {
      onMessage("Operation end date must be on or after the start date.", "error");
      return;
    }
    if (schedulePattern === "weekly" && (!weekdayStart || !weekdayEnd)) {
      onMessage("Select the weekday range for this zone.", "error");
      return;
    }
    if (schedulePattern === "monthly" && (!monthDayStart || !monthDayEnd)) {
      onMessage("Select the day-of-month range for this zone.", "error");
      return;
    }

    const schedulePayload = {
      operation_start_date: operationStartDate.trim(),
      operation_end_date: operationEndDate.trim(),
      schedule_pattern: schedulePattern,
      weekday_start: schedulePattern === "weekly" ? Number(weekdayStart) : null,
      weekday_end: schedulePattern === "weekly" ? Number(weekdayEnd) : null,
      month_day_start: schedulePattern === "monthly" ? Number(monthDayStart) : null,
      month_day_end: schedulePattern === "monthly" ? Number(monthDayEnd) : null,
    };

    if (isHubRoute) {
      if (transportMode !== "air" && transportMode !== "sea") {
        onMessage("Select Air or Sea transport mode for terminal routes.", "error");
        return;
      }
      if (!departureHub?.name.trim()) {
        onMessage("Departure terminal name is required.", "error");
        return;
      }
      if (!Number.isFinite(departureHub.lat) || !Number.isFinite(departureHub.lng)) {
        onMessage("Place the departure terminal on the map.", "error");
        return;
      }
      if (!arrivalHub?.name.trim()) {
        onMessage("Arrival terminal name is required.", "error");
        return;
      }
      if (!Number.isFinite(arrivalHub.lat) || !Number.isFinite(arrivalHub.lng)) {
        onMessage("Place the arrival terminal on the map.", "error");
        return;
      }
      if (!departureTime.trim()) {
        onMessage("Departure time is required for air/sea routes.", "error");
        return;
      }
      if (!arrivalTime.trim()) {
        onMessage("Arrival time is required for air/sea routes.", "error");
        return;
      }
    } else if (mode === "geofence") {
      if (boundary.length < 3) {
        onMessage("Draw a geofence with at least 3 points on the map.", "error");
        return;
      }
    } else if (selectedCells.length === 0) {
      onMessage("Select at least one H3 cell.", "error");
      return;
    }

    if (!isHubRoute) {
      if (!operatingStartTime.trim()) {
        onMessage("Operating start time is required for land zones.", "error");
        return;
      }
      if (!operatingEndTime.trim()) {
        onMessage("Operating end time is required for land zones.", "error");
        return;
      }
    }

    const payload = isHubRoute
      ? {
          driver_name: driverName.trim(),
          zone_name: finalZoneName,
          resolution: HUB_ROUTE_RESOLUTION,
          transport_mode: transportMode,
          departure_hub: {
            name: departureHub!.name.trim(),
            lat: departureHub!.lat,
            lng: departureHub!.lng,
          },
          arrival_hub: {
            name: arrivalHub!.name.trim(),
            lat: arrivalHub!.lat,
            lng: arrivalHub!.lng,
          },
          departure_time: departureTime.trim(),
          arrival_time: arrivalTime.trim(),
          ...schedulePayload,
          ...rateFields,
          pricing_mode: pricingMode,
          pricing_region_id: pricingRegionId ? Number(pricingRegionId) : null,
          currency,
          available,
          trust_payment_forwarder: trustForwarder,
          ...draftFields,
        }
      : {
          driver_name: driverName.trim(),
          zone_name: finalZoneName,
          resolution: resolutionNum,
          transport_mode: transportMode,
          operating_start_time: operatingStartTime.trim(),
          operating_end_time: operatingEndTime.trim(),
          ...schedulePayload,
          ...rateFields,
          pricing_mode: pricingMode,
          pricing_region_id: pricingRegionId ? Number(pricingRegionId) : null,
          currency,
          available,
          trust_payment_forwarder: trustForwarder,
          ...draftFields,
          ...(mode === "geofence"
            ? { boundary, h3_cells: undefined }
            : { h3_cells: selectedCells, boundary: null }),
        };

    setSaving(true);
    try {
      const saved = editingZone
        ? await updateDriverZone(editingZone.id, payload)
        : await createDriverZone(payload);
      onMessage(editingZone ? "Driver zone updated." : "Driver zone saved.", "success");
      clearForm();
      onSaved(saved);
    } catch (err) {
      onMessage(err instanceof Error ? err.message : "Failed to save zone", "error");
    } finally {
      setSaving(false);
    }
  }

  function clearSelection() {
    setSelectedCells([]);
    setBoundary([]);
    setManualText("");
    setAutoResolution(true);
    if (isHubRoute) {
      setDepartureHub(null);
      setArrivalHub(null);
      setDepartureTime("");
      setArrivalTime("");
    }
  }

  const ModeIcon = TRANSPORT_OPTIONS.find((o) => o.mode === transportMode)?.icon ?? Truck;
  const hubNoun = transportMode === "air" ? "airport" : "port";
  const areaHint = AREA_MODES.find((m) => m.mode === mode)?.hint;
  const terminalsPlaced =
    (departureHub && Number.isFinite(departureHub.lat) ? 1 : 0) +
    (arrivalHub && Number.isFinite(arrivalHub.lat) ? 1 : 0);
  const selectionReady = isHubRoute
    ? terminalsPlaced === 2
    : mode === "geofence"
      ? boundary.length >= 3
      : selectedCells.length > 0;
  const selectionSummary = isHubRoute
    ? `${terminalsPlaced} of 2 ${hubNoun}s placed`
    : mode === "geofence"
      ? boundary.length >= 3
        ? `Geofence with ${boundary.length} points`
        : `Geofence: ${boundary.length} of at least 3 points`
      : `${selectedCells.length} ${selectedCells.length === 1 ? "hexagon" : "hexagons"} selected`;

  return (
    <Modal
      open
      onClose={handleCancel}
      labelledBy={titleId}
      busy={saving}
      className="h-[calc(100dvh-1rem)] max-w-[1320px] sm:h-[min(92vh,960px)]"
    >
      <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
        <header className="flex shrink-0 items-center justify-between gap-4 border-b border-border px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <ModeIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <h2 id={titleId} className="truncate text-lg font-semibold tracking-tight">
                {editingZone ? `Edit ${editingZone.zone_name}` : "Add a zone"}
              </h2>
              <p className="truncate text-sm text-muted-foreground">{MODE_INTRO[transportMode]}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            aria-label="Close"
            disabled={saving}
            onClick={handleCancel}
          >
            <X className="h-4 w-4" />
          </Button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto lg:grid lg:grid-cols-[minmax(0,32rem)_minmax(0,1fr)] lg:grid-rows-1 lg:overflow-hidden">
          <div className="relative h-80 border-b border-border sm:h-[26rem] lg:order-2 lg:h-full lg:border-b-0 lg:border-l">
            <H3MapView
              height="100%"
              className="rounded-none"
              resolution={isHubRoute ? HUB_ROUTE_RESOLUTION : resolutionNum}
              selectedCells={selectedCellsForMap}
              onCellsChange={!isHubRoute && mode === "draw" ? setSelectedCells : undefined}
              geofenceEnabled={!isHubRoute && mode === "geofence"}
              boundary={boundary}
              onBoundaryChange={!isHubRoute && mode === "geofence" ? setBoundary : undefined}
              geofenceAppendOnMapClick={!editingZone}
              savedZones={savedZonesForMap}
              conversion={conversion}
              drawEnabled={!isHubRoute && mode === "draw"}
              focusZone={editingZone}
              interactive
              hubPlacementEnabled={isHubRoute}
              hubTransportMode={transportMode === "sea" ? "sea" : "air"}
              activeHubPick={activeHubPick}
              departureHub={departureHub}
              arrivalHub={arrivalHub}
              onDepartureHubChange={setDepartureHub}
              onArrivalHubChange={setArrivalHub}
            />
          </div>

          <div className="divide-y divide-border px-5 lg:order-1 lg:overflow-y-auto">
            <FormSection title="Zone">
              <div className="grid grid-cols-3 gap-2">
                {TRANSPORT_OPTIONS.map(({ mode: m, label, hint, icon: Icon }) => {
                  const active = transportMode === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleTransportModeChange(m)}
                      className={cn(
                        "flex flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors",
                        active
                          ? "border-primary bg-primary/5 ring-1 ring-primary/30"
                          : "border-border hover:bg-muted/60"
                      )}
                    >
                      <Icon className={cn("h-5 w-5", active ? "text-primary" : "text-muted-foreground")} />
                      <span className="text-sm font-semibold">{label}</span>
                      <span className="text-[11px] leading-tight text-muted-foreground">{hint}</span>
                    </button>
                  );
                })}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Driver name">
                  <Input
                    placeholder="Who drives this zone"
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    required
                  />
                </Field>
                <Field label="Zone name (optional)">
                  <Input
                    placeholder={driverName.trim() ? `${driverName.trim()} Zone` : "e.g. Downtown West"}
                    value={zoneName}
                    onChange={(e) => setZoneName(e.target.value)}
                  />
                </Field>
              </div>
            </FormSection>

            {isHubRoute ? (
              <FormSection
                title={transportMode === "air" ? "Airports" : "Ports"}
                hint={`Search for each ${hubNoun}, or press "Pick on map" and click the map.`}
              >
                {(["departure", "arrival"] as const).map((role) => {
                  const hub = role === "departure" ? departureHub : arrivalHub;
                  const setHub = role === "departure" ? setDepartureHub : setArrivalHub;
                  const picking = activeHubPick === role;
                  const placed = hub != null && Number.isFinite(hub.lat) && Number.isFinite(hub.lng);
                  return (
                    <div
                      key={role}
                      className={cn(
                        "space-y-2 rounded-xl border p-3 transition-colors",
                        picking ? "border-primary/50 bg-primary/5" : "border-border"
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="flex items-center gap-2 text-sm font-medium">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ background: HUB_ROLE_COLORS[role] }}
                          />
                          {role === "departure" ? "Departure" : "Arrival"} {hubNoun}
                        </p>
                        <button
                          type="button"
                          aria-pressed={picking}
                          onClick={() => setActiveHubPick(role)}
                          className={cn(
                            "inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium transition-colors",
                            picking
                              ? "bg-primary text-primary-foreground"
                              : "text-muted-foreground hover:bg-muted hover:text-foreground"
                          )}
                        >
                          <MapPin className="h-3.5 w-3.5" />
                          {picking ? "Click the map" : "Pick on map"}
                        </button>
                      </div>
                      <TerminalSearchInput
                        kind={transportMode === "sea" ? "sea" : "air"}
                        placeholder={
                          transportMode === "air"
                            ? role === "departure"
                              ? "Airport, town or code (e.g. Toronto, YYZ)"
                              : "Airport, town or code (e.g. Montréal, YUL)"
                            : role === "departure"
                              ? "Port or town (e.g. Halifax)"
                              : "Port or town (e.g. Montreal)"
                        }
                        value={hub?.name ?? ""}
                        onChange={(text) =>
                          setHub((prev) => ({ name: text, lat: prev?.lat ?? NaN, lng: prev?.lng ?? NaN }))
                        }
                        onPick={(terminal) => {
                          setActiveHubPick(role);
                          setHub({ name: terminalHubName(terminal), lat: terminal.lat, lng: terminal.lng });
                        }}
                      />
                      <p className="text-[11px] text-muted-foreground">
                        {placed ? `${hub.lat.toFixed(4)}, ${hub.lng.toFixed(4)}` : "Not on the map yet"}
                      </p>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between rounded-lg bg-muted/60 px-3 py-2 text-xs">
                  <span className="text-muted-foreground">Route distance</span>
                  <span className="font-medium">
                    {routeDistanceKm != null ? formatDistanceKm(routeDistanceKm) : `Place both ${hubNoun}s`}
                  </span>
                </div>
                {hubWaterWarning && (
                  <p className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                    {hubWaterWarning}
                  </p>
                )}
              </FormSection>
            ) : (
              <FormSection title="Area" hint={areaHint}>
                <div className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
                  {AREA_MODES.map(({ mode: m, label, icon: Icon }) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={mode === m}
                      onClick={() => setMode(m)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-medium transition-colors",
                        mode === m
                          ? "bg-card text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      {label}
                    </button>
                  ))}
                </div>
                {mode === "manual" && (
                  <div className="space-y-1">
                    <textarea
                      aria-label="H3 cell IDs"
                      className="flex min-h-[120px] w-full rounded-lg border border-border bg-card px-3 py-2 font-mono text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder="87283473fffffff&#10;87283475fffffff"
                    />
                    {invalidManual.length > 0 && (
                      <p className="text-xs text-danger">
                        {invalidManual.length} cell ID(s) are invalid or don&apos;t match resolution{" "}
                        {resolutionNum}
                      </p>
                    )}
                  </div>
                )}
                <Field
                  label={
                    <>
                      Hexagon size (H3 resolution)
                      {mode === "geofence" && autoResolution && (
                        <span className="ml-1.5 font-medium text-primary">auto</span>
                      )}
                    </>
                  }
                >
                  <Select
                    value={resolution}
                    onChange={(e) => {
                      if (mode === "geofence") setAutoResolution(false);
                      setResolution(e.target.value);
                    }}
                  >
                    {RESOLUTIONS.map((r) => (
                      <option key={r} value={String(r)}>
                        {resolutionLabel(r)}
                      </option>
                    ))}
                  </Select>
                </Field>
                {mode === "geofence" && geofenceArea > 0 && (
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                    <span>
                      Area: <span className="font-medium text-foreground">{formatAreaKm2(geofenceArea)}</span>
                    </span>
                    <span>
                      ≈{" "}
                      <span
                        className={cn("font-medium", estimatedCells > 1500 ? "text-danger" : "text-foreground")}
                      >
                        {estimatedCells.toLocaleString()}
                      </span>{" "}
                      hexagons
                    </span>
                    {!autoResolution &&
                      recommendedResolution != null &&
                      recommendedResolution !== resolutionNum && (
                        <button
                          type="button"
                          className="text-primary hover:underline"
                          onClick={() => {
                            setAutoResolution(true);
                            setResolution(String(recommendedResolution));
                          }}
                        >
                          Use auto (r{recommendedResolution})
                        </button>
                      )}
                  </div>
                )}
              </FormSection>
            )}

            <FormSection title="Hours" hint="Routes only use the zone inside these dates, days and hours.">
              <div className="grid grid-cols-2 gap-3">
                <Field label="Start date">
                  <Input
                    type="date"
                    value={operationStartDate}
                    onChange={(e) => setOperationStartDate(e.target.value)}
                    required
                  />
                </Field>
                <Field label="End date">
                  <Input
                    type="date"
                    value={operationEndDate}
                    onChange={(e) => setOperationEndDate(e.target.value)}
                    required
                  />
                </Field>
              </div>
              <Field label="Repeats">
                <Select
                  value={schedulePattern}
                  onChange={(e) => setSchedulePattern(e.target.value as SchedulePattern)}
                >
                  {SCHEDULE_PATTERNS.map((p) => (
                    <option key={p.value} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                </Select>
              </Field>
              {schedulePattern === "weekly" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="From">
                    <Select value={weekdayStart} onChange={(e) => setWeekdayStart(e.target.value)}>
                      {WEEKDAY_OPTIONS.map((d) => (
                        <option key={d.value} value={String(d.value)}>
                          {d.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <Field label="To">
                    <Select value={weekdayEnd} onChange={(e) => setWeekdayEnd(e.target.value)}>
                      {WEEKDAY_OPTIONS.map((d) => (
                        <option key={d.value} value={String(d.value)}>
                          {d.label}
                        </option>
                      ))}
                    </Select>
                  </Field>
                </div>
              )}
              {schedulePattern === "monthly" && (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="From day of the month">
                    <Input
                      type="number"
                      min={1}
                      max={31}
                      value={monthDayStart}
                      onChange={(e) => setMonthDayStart(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="To day of the month">
                    <Input
                      type="number"
                      min={1}
                      max={31}
                      value={monthDayEnd}
                      onChange={(e) => setMonthDayEnd(e.target.value)}
                      required
                    />
                  </Field>
                </div>
              )}
              {isHubRoute ? (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Departure time">
                    <Input
                      type="time"
                      value={departureTime}
                      onChange={(e) => setDepartureTime(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="Arrival time">
                    <Input
                      type="time"
                      value={arrivalTime}
                      onChange={(e) => setArrivalTime(e.target.value)}
                      required
                    />
                  </Field>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Start time">
                    <Input
                      type="time"
                      value={operatingStartTime}
                      onChange={(e) => setOperatingStartTime(e.target.value)}
                      required
                    />
                  </Field>
                  <Field label="End time">
                    <Input
                      type="time"
                      value={operatingEndTime}
                      onChange={(e) => setOperatingEndTime(e.target.value)}
                      required
                    />
                  </Field>
                </div>
              )}
            </FormSection>

            <FormSection
              title="Pricing"
              hint={
                pricingMode === "system" ? (
                  <>
                    The system prices each route: base × package factor, plus distance and waiting time, plus a{" "}
                    {formatBookingFeePercent(bookingFeeRate)} platform booking fee.
                    {isHubRoute && " Air routes always need a manual quote when an order is priced."}
                  </>
                ) : (
                  "You quote your own price when an order needs this zone."
                )
              }
              action={
                <Select
                  className="h-8 w-24 shrink-0"
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as Currency)}
                  aria-label="Currency"
                  title={currencyLabel(currency)}
                >
                  {CURRENCIES.map((c) => (
                    <option key={c} value={c} title={currencyLabel(c)}>
                      {c}
                    </option>
                  ))}
                </Select>
              }
            >
              <div className="grid grid-cols-2 gap-3">
                <Field label="Pricing mode">
                  <Select
                    value={pricingMode}
                    onChange={(e) => setPricingMode(e.target.value as ZonePricingMode)}
                  >
                    <option value="system">System calculates</option>
                    <option value="manual">I set my own price</option>
                  </Select>
                </Field>
                <Field label="Region">
                  <Select value={pricingRegionId} onChange={(e) => setPricingRegionId(e.target.value)}>
                    <option value="">No region</option>
                    {pricingRegions.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {r.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Base cost">
                  <Input
                    inputMode="decimal"
                    placeholder={
                      selectedPricingRegion?.base_fee != null
                        ? `Region: ${selectedPricingRegion.base_fee}`
                        : "e.g. 20"
                    }
                    value={baseFee}
                    onChange={(e) => setBaseFee(e.target.value)}
                  />
                </Field>
                <Field label="Per km">
                  <Input
                    inputMode="decimal"
                    placeholder={
                      selectedPricingRegion?.cost_per_km != null
                        ? `Region: ${selectedPricingRegion.cost_per_km}`
                        : "e.g. 1.5"
                    }
                    value={costPerKm}
                    onChange={(e) => setCostPerKm(e.target.value)}
                  />
                </Field>
                <Field label="Waiting, per hour">
                  <Input
                    inputMode="decimal"
                    placeholder={
                      selectedPricingRegion?.cost_per_hour != null
                        ? `Region: ${selectedPricingRegion.cost_per_hour}`
                        : "e.g. 25"
                    }
                    value={costPerHour}
                    onChange={(e) => setCostPerHour(e.target.value)}
                  />
                </Field>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Leave a rate empty to use the region&apos;s default.
              </p>
            </FormSection>

            <FormSection
              title="Delivery settings"
              hint="Routes only use this zone for packages that fit these limits."
            >
              <ZoneDraftSettings
                value={draftSettings}
                onChange={setDraftSettings}
                boundary={boundary}
                cells={selectedCells}
                isHubRoute={isHubRoute}
                zone={editingZone}
                currency={currency}
              />
            </FormSection>

            <FormSection title="Status">
              <SwitchRow
                label="Available for orders"
                hint="Turn this off to stop new routes from using the zone."
                checked={available}
                onChange={setAvailable}
              />
              <SwitchRow label="Trust payment forwarder" checked={trustForwarder} onChange={setTrustForwarder} />
            </FormSection>
          </div>
        </div>

        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-border bg-muted/30 px-5 py-3">
          <p
            className={cn(
              "flex items-center gap-2 text-sm",
              selectionReady ? "text-foreground" : "text-muted-foreground"
            )}
          >
            <span className={cn("h-2 w-2 rounded-full", selectionReady ? "bg-success" : "bg-warning")} />
            {selectionSummary}
          </p>
          <div className="flex items-center gap-2">
            <Button type="button" variant="ghost" disabled={saving} onClick={clearSelection}>
              Clear map
            </Button>
            <Button type="button" variant="outline" disabled={saving} onClick={handleCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingZone ? "Save changes" : "Save zone"}
            </Button>
          </div>
        </footer>
      </form>
    </Modal>
  );
}

/** One titled group of fields in the zone form. */
function FormSection({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-3 py-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold">{title}</h3>
          {hint ? <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

/** A label above one input. */
function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-medium">{label}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} />
    </div>
  );
}
