//! `atlas-solve` — study definition and design-space iteration.
//!
//! This is the spine of Atlas's stated purpose: iterate over suspension and
//! vehicle-dynamics parameters to optimize a package against stated criteria.
//!
//! The crate is deliberately physics-free. It defines *what a study is* — the
//! variables it may move, the metrics it reads back, the objectives it scores
//! against, and the constraints that make a candidate feasible — and delegates
//! the actual evaluation to whatever implements [`Evaluator`]. Engineering
//! modules plug in behind that trait, so the search machinery never has to
//! know whether it is moving a hardpoint or a spring rate.

use std::collections::BTreeMap;

use atlas_core::{Bounds, ParameterId, ParameterSet};
use serde::{Deserialize, Serialize};

pub mod sample;

pub use sample::sample_points;

/// Stable identifier for a scalar read back out of an evaluated design point,
/// e.g. `skidpad.lateral_g` or `kinematics.front.camber_gain`.
#[derive(Debug, Clone, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct MetricId(String);

impl MetricId {
    pub fn new(id: impl Into<String>) -> Self {
        MetricId(id.into())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }
}

impl std::fmt::Display for MetricId {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

/// Which way a metric should move to be "better".
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Sense {
    Minimise,
    Maximise,
}

/// One term of the scoring function.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Objective {
    pub metric: MetricId,
    pub sense: Sense,
    /// Relative importance. Objectives are combined as a weighted sum, so
    /// weights must account for differing metric magnitudes.
    pub weight: f64,
}

/// A hard limit. A candidate violating any constraint is infeasible and is
/// never returned as a best result, regardless of score.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Constraint {
    pub metric: MetricId,
    pub bounds: Bounds,
}

/// A parameter the study is allowed to move, and the range it may move within.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct DesignVariable {
    pub parameter: ParameterId,
    pub bounds: Bounds,
}

/// Metrics read back from one evaluated design point.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct Evaluation {
    pub inputs: ParameterSet,
    metrics: BTreeMap<MetricId, f64>,
}

impl Evaluation {
    pub fn new(inputs: ParameterSet) -> Self {
        Evaluation {
            inputs,
            metrics: BTreeMap::new(),
        }
    }

    pub fn metric(&self, id: &MetricId) -> Option<f64> {
        self.metrics.get(id).copied()
    }

    pub fn set_metric(&mut self, id: MetricId, value: f64) -> Option<f64> {
        self.metrics.insert(id, value)
    }

    pub fn with_metric(mut self, id: MetricId, value: f64) -> Self {
        self.set_metric(id, value);
        self
    }

    pub fn metrics(&self) -> impl Iterator<Item = (&MetricId, f64)> {
        self.metrics.iter().map(|(k, v)| (k, *v))
    }

    /// `false` when the metric is missing — an unmeasured constraint is
    /// treated as violated rather than quietly satisfied.
    pub fn satisfies(&self, c: &Constraint) -> bool {
        self.metric(&c.metric).is_some_and(|v| c.bounds.contains(v))
    }
}

/// Anything that can turn a design point into metrics: a kinematics solve, a
/// quasi-static load-transfer calculation, a lap simulation.
pub trait Evaluator {
    type Error;

    fn evaluate(&self, inputs: &ParameterSet) -> Result<Evaluation, Self::Error>;
}

/// How the study walks design space.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case", tag = "kind")]
pub enum StudyKind {
    /// One variable at a time, `steps` points across its range, others held at
    /// the baseline. Cheapest, and the one engineers reach for first.
    Sweep { steps: usize },
    /// Full factorial: `levels` per variable, every combination.
    FullFactorial { levels: usize },
    /// Space-filling sample of `points` design points.
    LatinHypercube { points: usize },
    /// Directed search toward the objectives.
    Optimise { max_evaluations: usize },
}

/// A complete study: what to move, what "better" means, and what must hold.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct Study {
    pub name: String,
    pub kind: StudyKind,
    pub variables: Vec<DesignVariable>,
    pub objectives: Vec<Objective>,
    pub constraints: Vec<Constraint>,
}

impl Study {
    /// Weighted score, lower is better regardless of each objective's sense.
    ///
    /// Returns `None` if any objective's metric is missing, so a partially
    /// evaluated point can never outrank a fully evaluated one.
    pub fn score(&self, e: &Evaluation) -> Option<f64> {
        let mut total = 0.0;
        for o in &self.objectives {
            let v = e.metric(&o.metric)?;
            total += match o.sense {
                Sense::Minimise => o.weight * v,
                Sense::Maximise => -o.weight * v,
            };
        }
        Some(total)
    }

    pub fn is_feasible(&self, e: &Evaluation) -> bool {
        self.constraints.iter().all(|c| e.satisfies(c))
    }

    /// Constraints this evaluation violates — what the UI shows next to a
    /// rejected candidate so the engineer knows *why* it was rejected.
    pub fn violations<'a>(&'a self, e: &Evaluation) -> Vec<&'a Constraint> {
        self.constraints
            .iter()
            .filter(|c| !e.satisfies(c))
            .collect()
    }

    /// Best feasible evaluation by score. `None` when nothing is both feasible
    /// and fully scored.
    pub fn best<'a>(&self, evaluations: &'a [Evaluation]) -> Option<&'a Evaluation> {
        evaluations
            .iter()
            .filter(|e| self.is_feasible(e))
            .filter_map(|e| self.score(e).map(|s| (s, e)))
            .min_by(|(a, _), (b, _)| a.total_cmp(b))
            .map(|(_, e)| e)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn pid(s: &str) -> ParameterId {
        ParameterId::new(s)
    }
    fn mid(s: &str) -> MetricId {
        MetricId::new(s)
    }
    fn bounds(a: f64, b: f64) -> Bounds {
        Bounds::new(a, b).expect("valid bounds")
    }

    fn study() -> Study {
        Study {
            name: "skidpad".into(),
            kind: StudyKind::Sweep { steps: 5 },
            variables: vec![DesignVariable {
                parameter: pid("springs.front.rate"),
                bounds: bounds(20e3, 80e3),
            }],
            objectives: vec![Objective {
                metric: mid("skidpad.lateral_g"),
                sense: Sense::Maximise,
                weight: 1.0,
            }],
            constraints: vec![Constraint {
                metric: mid("kinematics.front.camber_gain"),
                bounds: bounds(-1.5, 0.0),
            }],
        }
    }

    fn eval(lat: Option<f64>, camber: Option<f64>) -> Evaluation {
        let mut e = Evaluation::new(ParameterSet::new());
        if let Some(v) = lat {
            e.set_metric(mid("skidpad.lateral_g"), v);
        }
        if let Some(v) = camber {
            e.set_metric(mid("kinematics.front.camber_gain"), v);
        }
        e
    }

    #[test]
    fn maximise_scores_negatively_so_lower_is_better() {
        let s = study();
        let weak = s.score(&eval(Some(1.2), None)).expect("scored");
        let strong = s.score(&eval(Some(1.8), None)).expect("scored");
        assert!(strong < weak, "more lateral g must score lower");
    }

    #[test]
    fn missing_objective_metric_is_unscored() {
        assert!(study().score(&eval(None, Some(-0.5))).is_none());
    }

    #[test]
    fn missing_constraint_metric_counts_as_violated() {
        let s = study();
        let e = eval(Some(1.5), None);
        assert!(!s.is_feasible(&e));
        assert_eq!(s.violations(&e).len(), 1);
    }

    #[test]
    fn best_ignores_infeasible_and_unscored_candidates() {
        let s = study();
        let candidates = vec![
            eval(Some(2.0), Some(0.5)),  // best score, but camber out of bounds
            eval(Some(1.4), Some(-0.5)), // feasible
            eval(Some(1.6), Some(-1.0)), // feasible and better
            eval(None, Some(-1.0)),      // feasible but unscored
        ];
        let best = s.best(&candidates).expect("a feasible candidate exists");
        assert_eq!(best.metric(&mid("skidpad.lateral_g")), Some(1.6));
    }

    #[test]
    fn best_of_nothing_feasible_is_none() {
        let s = study();
        assert!(s.best(&[eval(Some(2.0), Some(9.0))]).is_none());
        assert!(s.best(&[]).is_none());
    }
}
