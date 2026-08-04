//! Turning a [`Study`] definition into the concrete list of design points to
//! evaluate.
//!
//! Only the enumerable study kinds are handled here. `LatinHypercube` needs a
//! seeded RNG and `Optimise` decides its next point from previous results, so
//! neither can hand back a fixed list up front — both return
//! [`SampleError::NotEnumerable`] rather than an empty vector, so a caller can
//! never mistake "not supported yet" for "nothing to evaluate".

use atlas_core::ParameterSet;

use crate::{Study, StudyKind};

/// Refuse to enumerate a factorial larger than this. At one evaluation per
/// millisecond this is already ~3 minutes of solving; anything bigger wants a
/// space-filling sample, not a grid.
pub const MAX_FACTORIAL_POINTS: usize = 200_000;

#[derive(Debug, Clone, PartialEq, Eq, thiserror::Error)]
pub enum SampleError {
    #[error("study has no design variables to move")]
    NoVariables,

    #[error("a sweep needs at least 2 steps, got {got}")]
    TooFewSteps { got: usize },

    #[error("a full factorial needs at least 2 levels, got {got}")]
    TooFewLevels { got: usize },

    #[error(
        "full factorial over {variables} variables at {levels} levels exceeds the {limit}-point cap"
    )]
    FactorialTooLarge {
        variables: usize,
        levels: usize,
        limit: usize,
    },

    #[error("{0} does not produce a fixed sample set up front")]
    NotEnumerable(&'static str),
}

/// The design points a study will evaluate, each one a full [`ParameterSet`]
/// formed by overlaying the study's variables onto `baseline`.
pub fn sample_points(
    study: &Study,
    baseline: &ParameterSet,
) -> Result<Vec<ParameterSet>, SampleError> {
    if study.variables.is_empty() {
        return Err(SampleError::NoVariables);
    }

    match study.kind {
        StudyKind::Sweep { steps } => sweep(study, baseline, steps),
        StudyKind::FullFactorial { levels } => full_factorial(study, baseline, levels),
        StudyKind::LatinHypercube { .. } => {
            Err(SampleError::NotEnumerable("a Latin hypercube sample"))
        }
        StudyKind::Optimise { .. } => Err(SampleError::NotEnumerable("a directed optimisation")),
    }
}

/// One variable at a time across its range, everything else held at baseline.
fn sweep(
    study: &Study,
    baseline: &ParameterSet,
    steps: usize,
) -> Result<Vec<ParameterSet>, SampleError> {
    if steps < 2 {
        return Err(SampleError::TooFewSteps { got: steps });
    }

    let mut points = Vec::with_capacity(study.variables.len() * steps);
    for var in &study.variables {
        for i in 0..steps {
            // steps >= 2, so the divisor is never zero and the last step
            // lands exactly on bounds.max.
            let t = i as f64 / (steps - 1) as f64;
            let mut p = baseline.clone();
            p.set(var.parameter.clone(), var.bounds.lerp(t));
            points.push(p);
        }
    }
    Ok(points)
}

/// Every combination of every variable at `levels` evenly spaced values.
fn full_factorial(
    study: &Study,
    baseline: &ParameterSet,
    levels: usize,
) -> Result<Vec<ParameterSet>, SampleError> {
    if levels < 2 {
        return Err(SampleError::TooFewLevels { got: levels });
    }

    let n = study.variables.len();
    // checked_pow, not pow: 10 variables at 20 levels overflows usize on
    // 32-bit and would wrap to a small, wrong total.
    let total = levels
        .checked_pow(n as u32)
        .filter(|t| *t <= MAX_FACTORIAL_POINTS)
        .ok_or(SampleError::FactorialTooLarge {
            variables: n,
            levels,
            limit: MAX_FACTORIAL_POINTS,
        })?;

    let mut points = Vec::with_capacity(total);
    for idx in 0..total {
        let mut p = baseline.clone();
        let mut rem = idx;
        for var in &study.variables {
            let level = rem % levels;
            rem /= levels;
            let t = level as f64 / (levels - 1) as f64;
            p.set(var.parameter.clone(), var.bounds.lerp(t));
        }
        points.push(p);
    }
    Ok(points)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::DesignVariable;
    use atlas_core::{Bounds, ParameterId};

    fn var(name: &str, min: f64, max: f64) -> DesignVariable {
        DesignVariable {
            parameter: ParameterId::new(name),
            bounds: Bounds::new(min, max).expect("valid bounds"),
        }
    }

    fn study(kind: StudyKind, variables: Vec<DesignVariable>) -> Study {
        Study {
            name: "t".into(),
            kind,
            variables,
            objectives: vec![],
            constraints: vec![],
        }
    }

    fn value(p: &ParameterSet, name: &str) -> f64 {
        p.get(&ParameterId::new(name)).expect("parameter present")
    }

    #[test]
    fn sweep_spans_the_full_range_per_variable() {
        let s = study(
            StudyKind::Sweep { steps: 5 },
            vec![var("a", 0.0, 100.0), var("b", -1.0, 1.0)],
        );
        let pts = sample_points(&s, &ParameterSet::new()).expect("sampled");

        assert_eq!(pts.len(), 10);
        assert_eq!(value(&pts[0], "a"), 0.0);
        assert_eq!(value(&pts[4], "a"), 100.0);
        assert_eq!(value(&pts[5], "b"), -1.0);
        assert_eq!(value(&pts[9], "b"), 1.0);
    }

    #[test]
    fn sweep_holds_other_variables_at_baseline() {
        let baseline = ParameterSet::new()
            .with(ParameterId::new("a"), 42.0)
            .with(ParameterId::new("b"), 7.0);
        let s = study(
            StudyKind::Sweep { steps: 3 },
            vec![var("a", 0.0, 10.0), var("b", 0.0, 10.0)],
        );
        let pts = sample_points(&s, &baseline).expect("sampled");

        // While `a` is being swept, `b` stays at its baseline value.
        assert_eq!(value(&pts[0], "b"), 7.0);
        // …and vice versa.
        assert_eq!(value(&pts[3], "a"), 42.0);
    }

    #[test]
    fn factorial_covers_every_combination_exactly_once() {
        let s = study(
            StudyKind::FullFactorial { levels: 3 },
            vec![var("a", 0.0, 2.0), var("b", 0.0, 2.0)],
        );
        let pts = sample_points(&s, &ParameterSet::new()).expect("sampled");
        assert_eq!(pts.len(), 9);

        let mut combos: Vec<(i64, i64)> = pts
            .iter()
            .map(|p| (value(p, "a") as i64, value(p, "b") as i64))
            .collect();
        combos.sort_unstable();
        assert_eq!(
            combos,
            vec![
                (0, 0),
                (0, 1),
                (0, 2),
                (1, 0),
                (1, 1),
                (1, 2),
                (2, 0),
                (2, 1),
                (2, 2),
            ]
        );
    }

    #[test]
    fn degenerate_studies_are_rejected_not_silently_empty() {
        let no_vars = study(StudyKind::Sweep { steps: 5 }, vec![]);
        assert_eq!(
            sample_points(&no_vars, &ParameterSet::new()),
            Err(SampleError::NoVariables)
        );

        let one_step = study(StudyKind::Sweep { steps: 1 }, vec![var("a", 0.0, 1.0)]);
        assert_eq!(
            sample_points(&one_step, &ParameterSet::new()),
            Err(SampleError::TooFewSteps { got: 1 })
        );

        let one_level = study(
            StudyKind::FullFactorial { levels: 1 },
            vec![var("a", 0.0, 1.0)],
        );
        assert_eq!(
            sample_points(&one_level, &ParameterSet::new()),
            Err(SampleError::TooFewLevels { got: 1 })
        );
    }

    #[test]
    fn oversized_factorial_is_refused_rather_than_allocated() {
        let vars: Vec<_> = (0..12).map(|i| var(&format!("v{i}"), 0.0, 1.0)).collect();
        let s = study(StudyKind::FullFactorial { levels: 10 }, vars);
        assert!(matches!(
            sample_points(&s, &ParameterSet::new()),
            Err(SampleError::FactorialTooLarge { .. })
        ));
    }

    #[test]
    fn search_kinds_report_that_they_are_not_enumerable() {
        for kind in [
            StudyKind::LatinHypercube { points: 50 },
            StudyKind::Optimise {
                max_evaluations: 50,
            },
        ] {
            let s = study(kind, vec![var("a", 0.0, 1.0)]);
            assert!(matches!(
                sample_points(&s, &ParameterSet::new()),
                Err(SampleError::NotEnumerable(_))
            ));
        }
    }
}
