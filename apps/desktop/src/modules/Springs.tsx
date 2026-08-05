import { Panel, NumberField, Pill, Readout } from "@atlas/ui";
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useState } from "react";

import { IS_TAURI } from "../lib/platform";
import { ModuleScaffold } from "./ModuleScaffold";

/** Mirrors `atlas_elastic::Axle`. Snake case because these cross serde. */
interface AxleInput {
  spring_rate: number;
  motion_ratio: number;
  tire_rate: number;
  bar_roll_rate: number;
  track: number;
  roll_centre_height: number;
  unsprung_mass: number;
  unsprung_cg_height: number;
}

/** Mirrors `atlas_elastic::RideRoll`. Every value is SI. */
interface RideRollInput {
  front: AxleInput;
  rear: AxleInput;
  sprung_mass: number;
  sprung_cg_height: number;
  front_sprung_fraction: number;
  lateral_acceleration: number;
}

/** Mirrors `atlas_elastic::AxleResponse`. */
interface AxleResponse {
  wheel_rate: number;
  ride_rate: number;
  spring_roll_rate: number;
  bar_roll_rate: number;
  tire_roll_rate: number;
  roll_rate: number;
  geometric_transfer: number;
  elastic_transfer: number;
  unsprung_transfer: number;
  total_transfer: number;
}

/** Mirrors `atlas_elastic::RideRollResponse`. */
interface RideRollResponse {
  front: AxleResponse;
  rear: AxleResponse;
  total_roll_rate: number;
  roll_axis_height_at_cg: number;
  cg_to_roll_axis: number;
  roll_gradient: number;
  roll_angle: number;
  front_transfer_fraction: number;
  total_transfer: number;
}

/** A plausible FSAE-scale car to open on, so the screen shows working numbers
 *  before anything has been typed. Not anyone's actual car. */
const DEFAULT_SETUP: RideRollInput = {
  front: {
    spring_rate: 35_000,
    motion_ratio: 0.6,
    tire_rate: 90_000,
    bar_roll_rate: 3_000,
    track: 1.2,
    roll_centre_height: 0.045,
    unsprung_mass: 24,
    unsprung_cg_height: 0.23,
  },
  rear: {
    spring_rate: 40_000,
    motion_ratio: 0.6,
    tire_rate: 90_000,
    bar_roll_rate: 2_000,
    track: 1.2,
    roll_centre_height: 0.075,
    unsprung_mass: 24,
    unsprung_cg_height: 0.23,
  },
  sprung_mass: 230,
  sprung_cg_height: 0.3,
  front_sprung_fraction: 0.47,
  lateral_acceleration: 1.4,
};

type AxleSide = "front" | "rear";

function AxlePanel({
  side,
  axle,
  onChange,
}: {
  side: AxleSide;
  axle: AxleInput;
  onChange: (next: AxleInput) => void;
}) {
  const set = <K extends keyof AxleInput>(key: K) => (value: number) =>
    onChange({ ...axle, [key]: value });

  return (
    <Panel title={side === "front" ? "Front axle" : "Rear axle"}>
      <div className="grid grid-cols-2 gap-x-4 gap-y-3">
        <NumberField
          label="Spring rate"
          unit="newton_per_millimetre"
          value={axle.spring_rate}
          onChange={set("spring_rate")}
          decimals={1}
        />
        <NumberField
          label="Motion ratio"
          unit="dimensionless"
          value={axle.motion_ratio}
          onChange={set("motion_ratio")}
          decimals={3}
          hint="Spring travel per unit wheel travel"
        />
        <NumberField
          label="Tire vertical rate"
          unit="newton_per_millimetre"
          value={axle.tire_rate}
          onChange={set("tire_rate")}
          decimals={1}
        />
        <NumberField
          label="Anti-roll bar"
          unit="newton_metre_per_degree"
          value={axle.bar_roll_rate}
          onChange={set("bar_roll_rate")}
          decimals={1}
          hint="At the wheel. Zero if no bar is fitted."
        />
        <NumberField
          label="Track"
          unit="millimetre"
          value={axle.track}
          onChange={set("track")}
          decimals={0}
        />
        <NumberField
          label="Roll centre height"
          unit="millimetre"
          value={axle.roll_centre_height}
          onChange={set("roll_centre_height")}
          decimals={1}
          hint="Above ground. Negative is below."
        />
        <NumberField
          label="Unsprung mass"
          unit="kilogram"
          value={axle.unsprung_mass}
          onChange={set("unsprung_mass")}
          decimals={1}
          hint="Both corners together"
        />
        <NumberField
          label="Unsprung CG height"
          unit="millimetre"
          value={axle.unsprung_cg_height}
          onChange={set("unsprung_cg_height")}
          decimals={0}
        />
      </div>
    </Panel>
  );
}

function AxleResults({
  label,
  axle,
}: {
  label: string;
  axle: AxleResponse | null;
}) {
  return (
    <Panel title={label}>
      <Readout
        label="Wheel rate"
        value={axle?.wheel_rate ?? null}
        unit="newton_per_millimetre"
        decimals={1}
      />
      <Readout
        label="Ride rate"
        value={axle?.ride_rate ?? null}
        unit="newton_per_millimetre"
        decimals={1}
        note="wheel rate through the tire"
      />
      <div className="my-2 border-t border-atlas-line" />
      <Readout
        label="Roll rate — springs"
        value={axle?.spring_roll_rate ?? null}
        unit="newton_metre_per_degree"
        decimals={1}
      />
      <Readout
        label="Roll rate — bar"
        value={axle?.bar_roll_rate ?? null}
        unit="newton_metre_per_degree"
        decimals={1}
      />
      <Readout
        label="Roll rate — axle"
        value={axle?.roll_rate ?? null}
        unit="newton_metre_per_degree"
        decimals={1}
        emphasis
        note="incl. tire"
      />
      <div className="my-2 border-t border-atlas-line" />
      <Readout
        label="Transfer — elastic"
        value={axle?.elastic_transfer ?? null}
        unit="newton"
        decimals={0}
      />
      <Readout
        label="Transfer — geometric"
        value={axle?.geometric_transfer ?? null}
        unit="newton"
        decimals={0}
      />
      <Readout
        label="Transfer — unsprung"
        value={axle?.unsprung_transfer ?? null}
        unit="newton"
        decimals={0}
      />
      <Readout
        label="Transfer — total"
        value={axle?.total_transfer ?? null}
        unit="newton"
        decimals={0}
        emphasis
      />
    </Panel>
  );
}

/** Ride and roll: the first module that computes rather than describes.
 *
 *  The screen holds inputs and renders numbers. Every one of those numbers
 *  comes back from `atlas_elastic` across the IPC boundary — there is no
 *  arithmetic in this file on purpose, so the browser preview showing nothing
 *  is the honest outcome rather than a second implementation quietly
 *  disagreeing with the first. */
export function Springs() {
  const [setup, setSetup] = useState<RideRollInput>(DEFAULT_SETUP);
  const [result, setResult] = useState<RideRollResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!IS_TAURI) return;
    let cancelled = false;

    void (async () => {
      try {
        const r = await invoke<RideRollResponse>("ride_roll", {
          request: setup,
        });
        if (!cancelled) {
          setResult(r);
          setError(null);
        }
      } catch (e) {
        // Keep the last good result on screen rather than blanking it — an
        // engineer mid-edit has a half-typed number, not a broken car.
        if (!cancelled) setError(String(e));
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [setup]);

  const lltd = result ? result.front_transfer_fraction * 100 : null;

  return (
    <ModuleScaffold
      id="springs"
      status={<Pill tone="good">Ride &amp; roll</Pill>}
      showPlanned
    >
      {!IS_TAURI && (
        <Panel title="Solver">
          <p className="text-sm text-atlas-dim">
            The solver lives in Rust and is reached over Tauri IPC, which the
            browser preview has no access to. Inputs below still work; the
            numbers appear when this screen is opened in the desktop app.
          </p>
        </Panel>
      )}

      {error && (
        <Panel title="Solver rejected the setup">
          <p className="numeric text-sm text-red-300">{error}</p>
        </Panel>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AxlePanel
          side="front"
          axle={setup.front}
          onChange={(front) => setSetup({ ...setup, front })}
        />
        <AxlePanel
          side="rear"
          axle={setup.rear}
          onChange={(rear) => setSetup({ ...setup, rear })}
        />
      </div>

      <Panel title="Sprung mass">
        <div className="grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-4">
          <NumberField
            label="Sprung mass"
            unit="kilogram"
            value={setup.sprung_mass}
            onChange={(sprung_mass) => setSetup({ ...setup, sprung_mass })}
            decimals={1}
          />
          <NumberField
            label="Sprung CG height"
            unit="millimetre"
            value={setup.sprung_cg_height}
            onChange={(sprung_cg_height) =>
              setSetup({ ...setup, sprung_cg_height })
            }
            decimals={0}
          />
          <NumberField
            label="Front sprung fraction"
            unit="dimensionless"
            value={setup.front_sprung_fraction}
            onChange={(front_sprung_fraction) =>
              setSetup({ ...setup, front_sprung_fraction })
            }
            decimals={3}
            hint="0.47 means 47% on the front axle"
          />
          <NumberField
            label="Lateral acceleration"
            unit="dimensionless"
            value={setup.lateral_acceleration}
            onChange={(lateral_acceleration) =>
              setSetup({ ...setup, lateral_acceleration })
            }
            decimals={2}
            hint="In g — the point the transfers are evaluated at"
          />
        </div>
      </Panel>

      <Panel title="Attitude">
        <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2">
          <div>
            <Readout
              label="Roll gradient"
              value={result?.roll_gradient ?? null}
              unit="degree"
              decimals={2}
              emphasis
              note="per g"
            />
            <Readout
              label={`Roll angle at ${setup.lateral_acceleration.toFixed(2)} g`}
              value={result?.roll_angle ?? null}
              unit="degree"
              decimals={2}
            />
            <Readout
              label="Total roll rate"
              value={result?.total_roll_rate ?? null}
              unit="newton_metre_per_degree"
              decimals={1}
            />
          </div>
          <div>
            <Readout
              label="Roll axis height at CG"
              value={result?.roll_axis_height_at_cg ?? null}
              unit="millimetre"
              decimals={1}
            />
            <Readout
              label="CG to roll axis"
              value={result?.cg_to_roll_axis ?? null}
              unit="millimetre"
              decimals={1}
              note="the arm that rolls the car"
            />
            <Readout
              label="Total load transfer"
              value={result?.total_transfer ?? null}
              unit="newton"
              decimals={0}
            />
          </div>
        </div>

        <div className="mt-4 flex items-baseline justify-between gap-3 border-t border-atlas-line pt-3">
          <span className="text-xs font-medium text-atlas-text">
            Lateral load transfer distribution
          </span>
          <span className="numeric text-base font-semibold tabular-nums text-atlas-blue-bright">
            {lltd === null ? "—" : `${lltd.toFixed(1)}% front`}
          </span>
        </div>
      </Panel>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <AxleResults label="Front results" axle={result?.front ?? null} />
        <AxleResults label="Rear results" axle={result?.rear ?? null} />
      </div>
    </ModuleScaffold>
  );
}
