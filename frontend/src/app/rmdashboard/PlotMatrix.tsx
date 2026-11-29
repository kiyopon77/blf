// app/rmdashboard/PlotMatrix.tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { getPlotMatrix } from "@/services/plotMatrix";
import { ThreeDot } from "react-loading-indicators";
import type { FloorItem } from "./components/Tooltip";
import { useAuth } from "@/context/AuthContext";
import HoldModal from "@/components/HoldModal";
import { getFloorLogs } from "@/services/admin/floor";
import type { FloorLog } from "@/types/floor";
import ReleaseHoldModal from "@/components/ReleaseHoldModal";

type Plot = {
  plot: string;
  plot_id: number;
  area_sqyd?: number;
  area_sqft?: number;
  floors: FloorItem[];
};

const statusConfig: Record<
  FloorItem["status"],
  { bg: string; text: string; dot: string; label: string }
> = {
  available: {
    bg: "bg-white",
    text: "text-black",
    dot: "bg-white border",
    label: "Available",
  },
  sold: {
    bg: "bg-green-200",
    text: "text-green-900",
    dot: "bg-green-500",
    label: "Sold",
  },
  hold: {
    bg: "bg-yellow-200",
    text: "text-yellow-900",
    dot: "bg-yellow-400",
    label: "Hold",
  },
  cancelled: {
    bg: "bg-gray-300",
    text: "text-gray-800",
    dot: "bg-gray-500",
    label: "Cancelled",
  },
  investor_unit: {
    bg: "bg-blue-200",
    text: "text-blue-900",
    dot: "bg-[#213B8D]",
    label: "Investor Unit",
  },
};

const parsePlotLabel = (label: string) => {
  const match = label.match(/^([A-Za-z]*)(\d*)$/);
  return {
    alpha: match?.[1] ?? "",
    num: match?.[2] ? parseInt(match[2], 10) : -1,
  };
};

const sortPlots = (plots: Plot[]): Plot[] =>
  [...plots].sort((a, b) => {
    const aP = parsePlotLabel(a.plot);
    const bP = parsePlotLabel(b.plot);

    const aIsNumOnly = aP.alpha === "";
    const bIsNumOnly = bP.alpha === "";

    if (aIsNumOnly !== bIsNumOnly) return aIsNumOnly ? 1 : -1;
    if (aP.alpha !== bP.alpha) return aP.alpha.localeCompare(bP.alpha);

    return aP.num - bP.num;
  });

// handles plot matrix functionality
export default function PlotMatrix({
  filter,
  onStatusChange,
}: {
  filter: string | null;
  onStatusChange: (oldStatus: string, newStatus: string) => void;
}) {
  const [plots, setPlots] = useState<Plot[]>([]);
  const [floorList, setFloorList] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [holdTarget, setHoldTarget] = useState<{
    floor: FloorItem;
    plotCode: string;
  } | null>(null);
  const [releaseTarget, setReleaseTarget] = useState<{
    floor: FloorItem;
    plotCode: string;
  } | null>(null);
  const [actionTarget, setActionTarget] = useState<{
    floor: FloorItem;
    plotCode: string;
    x: number;
    y: number;
  } | null>(null);
  const [statusLogs, setStatusLogs] = useState<FloorLog[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const actionPopupRef = useRef<HTMLDivElement>(null);
  const { user_society_id, user } = useAuth();

  useEffect(() => {
    if (!actionTarget) return;
    const closeOnOutsideClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest("[data-rm-property-button]")) return;
      if (!actionPopupRef.current?.contains(target)) setActionTarget(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActionTarget(null);
    };
    document.addEventListener("mousedown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [actionTarget]);

  useEffect(() => {
    const load = async () => {
      if (!user_society_id) return;

      setLoading(true);

      const data = await getPlotMatrix(user_society_id);
      setPlots(data);

      const maxFloor = Math.max(
        ...data.flatMap((p: Plot) => p.floors.map((f) => f.floor)),
      );

      setFloorList(
        isFinite(maxFloor)
          ? Array.from({ length: maxFloor }, (_, i) => i + 1)
          : [],
      );

      setLoading(false);
    };

    load();
  }, [user_society_id]);

  const handleStatusChange = (floorId: number, newStatus: string) => {
    let oldStatusValue: string | null = null;

    // find old status
    for (const plot of plots) {
      const floor = plot.floors.find((f) => f.floor_id === floorId);
      if (floor) {
        oldStatusValue = floor.status;
        break;
      }
    }

    if (!oldStatusValue) return;

    // update UI
    setPlots((prev) =>
      prev.map((plot) => ({
        ...plot,
        floors: plot.floors.map((f) =>
          f.floor_id === floorId
            ? { ...f, status: newStatus.toLowerCase() as any }
            : f,
        ),
      })),
    );

    // update dashboard counts
    onStatusChange(oldStatusValue, newStatus);

    setActionTarget(null);
  };

  const openUnitActions = async (
    event: React.MouseEvent<HTMLButtonElement>,
    floor: FloorItem,
    plotCode: string,
  ) => {
    const rect = event.currentTarget.getBoundingClientRect();
    setActionTarget({ floor, plotCode, x: rect.left, y: rect.bottom + 6 });
    setStatusLogs([]);
    setLogsLoading(true);
    try {
      setStatusLogs(await getFloorLogs(floor.floor_id));
    } catch {
      setStatusLogs([]);
    } finally {
      setLogsLoading(false);
    }
  };

  const sortedPlots = sortPlots(plots);

  const filteredPlots = sortedPlots
    .map((plot) => {
      if (!filter) return plot;

      const filteredFloors = plot.floors.filter((f) => {
        switch (filter) {
          case "available":
            return f.status === "available";
          case "sold":
            return f.status === "sold";
          case "on hold":
            return f.status === "hold";
          case "cancelled":
            return f.status === "cancelled";
          case "investor unit":
            return f.status === "investor_unit";
          case "total floors":
            return true;
          default:
            return true;
        }
      });

      return {
        ...plot,
        floors: filteredFloors,
      };
    })
    .filter((plot) => plot.floors.length > 0);

  if (loading)
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <ThreeDot color="#D4A22A" size="medium" text="" textColor="" />
      </div>
    );

  if (!plots.length)
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <p className="text-gray-500 text-lg font-medium">No plots available</p>
      </div>
    );

  return (
    <div className="px-4 md:px-10 pb-10">
      {holdTarget && user_society_id && (
        <HoldModal
          open
          floorId={holdTarget.floor.floor_id}
          unitLabel={`${holdTarget.plotCode}-${holdTarget.floor.floor}`}
          societyId={user_society_id}
          onClose={() => setHoldTarget(null)}
          onCreated={() =>
            handleStatusChange(holdTarget.floor.floor_id, "HOLD")
          }
        />
      )}
      {releaseTarget && (
        <ReleaseHoldModal
          open
          floorId={releaseTarget.floor.floor_id}
          unitLabel={`${releaseTarget.plotCode}-${releaseTarget.floor.floor}`}
          onClose={() => setReleaseTarget(null)}
          onReleased={() =>
            handleStatusChange(releaseTarget.floor.floor_id, "AVAILABLE")
          }
        />
      )}
      {actionTarget && (
        <div
          ref={actionPopupRef}
          className="fixed z-50 w-72 rounded-xl border border-gray-200 bg-white p-3 shadow-xl"
          style={{
            left: Math.min(actionTarget.x, window.innerWidth - 300),
            top: actionTarget.y,
          }}
        >
          <div className="border-b pb-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
              Selected property
            </p>
            <p className="text-lg font-extrabold text-gray-950">
              {actionTarget.plotCode}-{actionTarget.floor.floor}
            </p>
            <p className="text-xs font-semibold text-gray-500">
              Current status: {statusConfig[actionTarget.floor.status].label}
            </p>
          </div>
          {actionTarget.floor.status === "available" && (
            <button
              onClick={() => {
                setHoldTarget({
                  floor: actionTarget.floor,
                  plotCode: actionTarget.plotCode,
                });
                setActionTarget(null);
              }}
              className="mt-3 w-full rounded-md bg-black px-4 py-2 text-sm font-semibold text-white"
            >
              Mark {actionTarget.plotCode}-{actionTarget.floor.floor} on Hold
            </button>
          )}
          {actionTarget.floor.status === "hold" &&
            actionTarget.floor.hold_created_by === user?.user_id && (
              <button
                onClick={() => {
                  setReleaseTarget({
                    floor: actionTarget.floor,
                    plotCode: actionTarget.plotCode,
                  });
                  setActionTarget(null);
                }}
                className="mt-3 w-full rounded-md border border-red-300 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700"
              >
                Release Hold to Available
              </button>
            )}
          <div className="mt-3">
            <p className="text-xs font-bold uppercase tracking-wide text-gray-500">
              Status history
            </p>
            {logsLoading ? (
              <p className="mt-2 text-xs text-gray-400">Loading history...</p>
            ) : statusLogs.length === 0 ? (
              <p className="mt-2 text-xs text-gray-400">
                No previous status changes.
              </p>
            ) : (
              <div className="mt-2 max-h-44 space-y-2 overflow-y-auto">
                {statusLogs.map((log) => (
                  <div
                    key={log.log_id}
                    className="rounded-lg bg-gray-50 p-2 text-xs"
                  >
                    <p className="font-semibold text-gray-800">
                      {log.old_status || "Initial"} to{" "}
                      {log.new_status || "Updated"}
                    </p>
                    <p className="mt-0.5 text-gray-500">
                      By {log.changed_by_name || `User ${log.changed_by}`}
                    </p>
                    {log.note && (
                      <p className="mt-1 text-gray-600">Note: {log.note}</p>
                    )}
                    <p className="text-gray-400">
                      {new Date(log.changed_at).toLocaleString()}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-semibold text-gray-800">
            Plot Status Matrix
          </h2>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
            {Object.entries(statusConfig).map(([status, cfg]) => (
              <div key={status} className="flex items-center gap-1.5">
                <span className={`w-4 h-4 rounded-full ${cfg.dot}`} />
                <span className="text-base">{cfg.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Grid Wrapper */}
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <div
            className="grid min-w-[600px] bg-gray-200 gap-px"
            style={{
              gridTemplateColumns: `7rem repeat(${floorList.length}, minmax(80px, 1fr))`,
            }}
          >
            {/* Column headers */}
            <div className="sticky left-0 z-20 flex items-center bg-gray-50 px-3 py-3 text-xs font-bold uppercase tracking-wide text-gray-600">
              Plot
            </div>
            {floorList.map((floor) => (
              <div
                key={floor}
                className="bg-gray-50 py-3 text-center text-xs font-semibold text-gray-500 tracking-wide uppercase"
              >
                Floor {floor}
              </div>
            ))}

            {/* Rows */}
            {filteredPlots.map((plot) => (
              <div key={plot.plot_id} className="contents">
                {/* Plot label */}
                <div className="sticky left-0 z-10 flex flex-col justify-center bg-gray-50 px-3 py-2">
                  <span className="text-base font-extrabold text-gray-900">
                    {plot.plot}
                  </span>

                  {plot.area_sqft && (
                    <span className="text-sm text-gray-600">
                      {plot.area_sqft} sqft
                    </span>
                  )}

                  {plot.area_sqyd && (
                    <span className="text-sm text-gray-400">
                      {plot.area_sqyd} sqyd
                    </span>
                  )}
                </div>

                {/* Floor cells */}
                {floorList.map((floorNo) => {
                  const floorData = plot.floors.find(
                    (f) => f.floor === floorNo,
                  );

                  if (!floorData)
                    return (
                      <div
                        key={`${plot.plot_id}-${floorNo}-empty`}
                        className="min-h-16 bg-white"
                      />
                    );

                  const cfg = statusConfig[floorData.status];

                  return (
                    <div
                      key={`${plot.plot_id}-${floorNo}`}
                      className="bg-white p-1.5"
                    >
                      <button
                        data-rm-property-button
                        onClick={(event) =>
                          void openUnitActions(event, floorData, plot.plot)
                        }
                        className={`
                        w-full py-4 rounded-lg text-sm font-medium
                        border border-transparent cursor-pointer
                        ${cfg.bg} ${cfg.text}
                      `}
                      >
                        {plot.plot}-{floorData.floor}
                      </button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
