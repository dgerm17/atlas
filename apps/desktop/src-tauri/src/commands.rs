//! IPC surface exposed to the webview.
//!
//! `app_info` and `sweep_preview` exist to keep the UI → Rust →
//! engineering-crate path exercised end to end. `ride_roll` is the first real
//! engineering command: it does no arithmetic itself, it hands SI values to
//! `atlas_elastic` and stringifies the typed error at the boundary.

use atlas_core::{Bounds, ParameterId, ParameterSet};
use atlas_elastic::{RideRoll, RideRollResponse};
use atlas_solve::{sample_points, DesignVariable, Study, StudyKind};
use serde::{Deserialize, Serialize};

/// What build the user is actually running. Surfaced in Settings so a bug
/// report from the paddock identifies itself.
#[derive(Debug, Clone, Serialize)]
pub struct AppInfo {
    pub name: String,
    pub version: String,
    pub tauri_version: String,
}

#[tauri::command]
pub fn app_info(app: tauri::AppHandle) -> AppInfo {
    let pkg = app.package_info();
    AppInfo {
        name: pkg.name.clone(),
        version: pkg.version.to_string(),
        tauri_version: tauri::VERSION.to_string(),
    }
}

/// Ask the solver what values a single-parameter sweep would actually visit.
#[derive(Debug, Clone, Deserialize)]
pub struct SweepRequest {
    pub parameter: String,
    pub min: f64,
    pub max: f64,
    pub steps: usize,
}

/// The values the sweep would evaluate, in order.
///
/// Errors are strings because they cross the IPC boundary into JavaScript; the
/// typed variants live in `atlas_solve::SampleError` and are stringified only
/// at this edge.
#[tauri::command]
pub fn sweep_preview(request: SweepRequest) -> Result<Vec<f64>, String> {
    plan_sweep(&request)
}

fn plan_sweep(request: &SweepRequest) -> Result<Vec<f64>, String> {
    let bounds = Bounds::new(request.min, request.max)
        .ok_or_else(|| "min and max must be finite, with min <= max".to_string())?;

    let parameter = ParameterId::new(&request.parameter);
    let study = Study {
        name: "preview".into(),
        kind: StudyKind::Sweep {
            steps: request.steps,
        },
        variables: vec![DesignVariable {
            parameter: parameter.clone(),
            bounds,
        }],
        objectives: Vec::new(),
        constraints: Vec::new(),
    };

    sample_points(&study, &ParameterSet::new())
        .map_err(|e| e.to_string())?
        .iter()
        .map(|p| {
            p.get(&parameter)
                .ok_or_else(|| format!("sampled point is missing {parameter}"))
        })
        .collect()
}

/// Solve the ride and roll rates, roll gradient and load transfer for one
/// setup.
///
/// Every value in and out is SI — the webview converts at the field, using the
/// same factors `atlas_core::Unit` uses. Errors are stringified here for the
/// same reason `sweep_preview`'s are: the typed variants live in
/// `atlas_elastic::ElasticError` and only flatten at this edge.
#[tauri::command]
pub fn ride_roll(request: RideRoll) -> Result<RideRollResponse, String> {
    request.solve().map_err(|e| e.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn req(min: f64, max: f64, steps: usize) -> SweepRequest {
        SweepRequest {
            parameter: "springs.front.rate".into(),
            min,
            max,
            steps,
        }
    }

    #[test]
    fn sweep_hits_both_ends_of_the_range() {
        let v = plan_sweep(&req(20_000.0, 80_000.0, 4)).expect("planned");
        assert_eq!(v, vec![20_000.0, 40_000.0, 60_000.0, 80_000.0]);
    }

    #[test]
    fn inverted_range_is_an_error_not_an_empty_sweep() {
        let e = plan_sweep(&req(80_000.0, 20_000.0, 4)).expect_err("must reject");
        assert!(e.contains("min <= max"), "unexpected message: {e}");
    }

    #[test]
    fn single_step_sweep_is_rejected() {
        assert!(plan_sweep(&req(0.0, 1.0, 1)).is_err());
    }

    /// The shape the webview actually posts. Written as JSON rather than as a
    /// Rust literal so that a field rename in `atlas_elastic` shows up here as
    /// a failing test rather than as a silently absent input.
    const SETUP: &str = r#"{
        "front": {
            "spring_rate": 35000.0,
            "motion_ratio": 0.6,
            "tire_rate": 90000.0,
            "bar_roll_rate": 3000.0,
            "track": 1.2,
            "roll_centre_height": 0.045,
            "unsprung_mass": 24.0,
            "unsprung_cg_height": 0.23
        },
        "rear": {
            "spring_rate": 40000.0,
            "motion_ratio": 0.6,
            "tire_rate": 90000.0,
            "bar_roll_rate": 2000.0,
            "track": 1.2,
            "roll_centre_height": 0.075,
            "unsprung_mass": 24.0,
            "unsprung_cg_height": 0.23
        },
        "sprung_mass": 230.0,
        "sprung_cg_height": 0.3,
        "front_sprung_fraction": 0.47,
        "lateral_acceleration": 1.4
    }"#;

    fn setup() -> RideRoll {
        serde_json::from_str(SETUP).expect("the documented request shape must deserialise")
    }

    #[test]
    fn the_webview_request_shape_round_trips_into_a_solve() {
        let r = ride_roll(setup()).expect("a sane setup must solve");
        assert!(r.roll_gradient > 0.0);
        assert!(r.front.wheel_rate > 0.0);
        assert!((0.0..=1.0).contains(&r.front_transfer_fraction));
    }

    #[test]
    fn a_rejected_setup_arrives_as_a_message_naming_the_field() {
        let mut bad = setup();
        bad.rear.track = 0.0;
        let e = ride_roll(bad).expect_err("zero track must not solve");
        assert!(e.contains("rear"), "unhelpful message: {e}");
        assert!(e.contains("track"), "unhelpful message: {e}");
    }

    #[test]
    fn an_invalid_motion_ratio_is_refused_during_deserialisation() {
        let json = SETUP.replacen("\"motion_ratio\": 0.6", "\"motion_ratio\": 0.0", 1);
        assert!(serde_json::from_str::<RideRoll>(&json).is_err());
    }
}
