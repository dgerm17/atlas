//! IPC surface exposed to the webview.
//!
//! Two commands today, both there to keep the UI → Rust → engineering-crate
//! path exercised end to end while the modules are still stubs. Real
//! engineering commands land alongside their module.

use atlas_core::{Bounds, ParameterId, ParameterSet};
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
}
