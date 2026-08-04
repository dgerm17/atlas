use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::units::Unit;

/// Stable dotted identifier for one tunable quantity, e.g.
/// `kinematics.front.upper_fore.y` or `springs.rear.rate`.
///
/// These strings are the contract between the UI, the saved vehicle file, and
/// the optimizer. Renaming one is a migration, not a refactor.
#[derive(Debug, Clone, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
pub struct ParameterId(String);

impl ParameterId {
    pub fn new(id: impl Into<String>) -> Self {
        ParameterId(id.into())
    }

    pub fn as_str(&self) -> &str {
        &self.0
    }

    /// Leading segment of the dotted path — the module that owns this
    /// parameter, e.g. `kinematics`.
    pub fn group(&self) -> &str {
        self.0.split('.').next().unwrap_or(&self.0)
    }
}

impl std::fmt::Display for ParameterId {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

/// Inclusive range a parameter may take.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Bounds {
    pub min: f64,
    pub max: f64,
}

impl Bounds {
    /// Returns `None` if the range is inverted or non-finite — an invalid
    /// bound should never silently become a valid one.
    pub fn new(min: f64, max: f64) -> Option<Self> {
        if min.is_finite() && max.is_finite() && min <= max {
            Some(Bounds { min, max })
        } else {
            None
        }
    }

    pub fn contains(&self, v: f64) -> bool {
        v >= self.min && v <= self.max
    }

    pub fn clamp(&self, v: f64) -> f64 {
        v.clamp(self.min, self.max)
    }

    pub fn span(&self) -> f64 {
        self.max - self.min
    }

    /// Map a unit-interval position onto this range. `t` is clamped, so
    /// samplers can't walk a design variable out of bounds.
    pub fn lerp(&self, t: f64) -> f64 {
        self.min + self.span() * t.clamp(0.0, 1.0)
    }
}

/// Everything the UI and the optimizer need to know about one parameter,
/// independent of any particular vehicle's value for it.
#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct ParameterSpec {
    pub id: ParameterId,
    pub label: String,
    /// Module that owns it, matching the rail: `kinematics`, `springs`, …
    pub group: String,
    pub unit: Unit,
    /// Range the optimizer may explore. `None` means this parameter is an
    /// output or a fixed input, not a design variable.
    pub bounds: Option<Bounds>,
    pub description: Option<String>,
}

impl ParameterSpec {
    pub fn is_design_variable(&self) -> bool {
        self.bounds.is_some()
    }
}

/// A concrete assignment of values to parameters — one point in design space.
///
/// Values are always SI; the `Unit` on the matching [`ParameterSpec`] governs
/// display only.
#[derive(Debug, Clone, Default, PartialEq, Serialize, Deserialize)]
pub struct ParameterSet {
    values: BTreeMap<ParameterId, f64>,
}

impl ParameterSet {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn get(&self, id: &ParameterId) -> Option<f64> {
        self.values.get(id).copied()
    }

    /// Returns the previous value, if the parameter was already present.
    pub fn set(&mut self, id: ParameterId, value: f64) -> Option<f64> {
        self.values.insert(id, value)
    }

    pub fn with(mut self, id: ParameterId, value: f64) -> Self {
        self.set(id, value);
        self
    }

    pub fn remove(&mut self, id: &ParameterId) -> Option<f64> {
        self.values.remove(id)
    }

    pub fn len(&self) -> usize {
        self.values.len()
    }

    pub fn is_empty(&self) -> bool {
        self.values.is_empty()
    }

    pub fn iter(&self) -> impl Iterator<Item = (&ParameterId, f64)> {
        self.values.iter().map(|(k, v)| (k, *v))
    }

    pub fn ids(&self) -> impl Iterator<Item = &ParameterId> {
        self.values.keys()
    }

    /// Parameter ids where the two sets disagree — the basis of every
    /// "what changed between these two setups" view.
    pub fn diff<'a>(&'a self, other: &'a ParameterSet) -> Vec<&'a ParameterId> {
        self.values
            .keys()
            .chain(other.values.keys())
            .filter(|id| self.get(id) != other.get(id))
            .collect::<std::collections::BTreeSet<_>>()
            .into_iter()
            .collect()
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn id(s: &str) -> ParameterId {
        ParameterId::new(s)
    }

    #[test]
    fn group_is_the_leading_segment() {
        assert_eq!(id("kinematics.front.upper_fore.y").group(), "kinematics");
        assert_eq!(id("bare").group(), "bare");
    }

    #[test]
    fn inverted_and_nonfinite_bounds_are_rejected() {
        assert!(Bounds::new(1.0, 0.0).is_none());
        assert!(Bounds::new(f64::NAN, 1.0).is_none());
        assert!(Bounds::new(0.0, f64::INFINITY).is_none());
        assert!(Bounds::new(0.0, 1.0).is_some());
    }

    #[test]
    fn lerp_clamps_outside_the_unit_interval() {
        let b = Bounds::new(10.0, 20.0).expect("valid bounds");
        assert_eq!(b.lerp(0.0), 10.0);
        assert_eq!(b.lerp(1.0), 20.0);
        assert_eq!(b.lerp(-5.0), 10.0);
        assert_eq!(b.lerp(5.0), 20.0);
    }

    #[test]
    fn diff_reports_added_removed_and_changed() {
        let a = ParameterSet::new()
            .with(id("springs.front.rate"), 1.0)
            .with(id("springs.rear.rate"), 2.0);
        let b = ParameterSet::new()
            .with(id("springs.front.rate"), 9.0)
            .with(id("aero.rear_wing.angle"), 3.0);

        let d = a.diff(&b);
        assert_eq!(
            d.iter().map(|i| i.as_str()).collect::<Vec<_>>(),
            vec![
                "aero.rear_wing.angle",
                "springs.front.rate",
                "springs.rear.rate"
            ]
        );
    }

    #[test]
    fn identical_sets_have_no_diff() {
        let a = ParameterSet::new().with(id("x"), 1.0);
        let b = ParameterSet::new().with(id("x"), 1.0);
        assert!(a.diff(&b).is_empty());
    }
}
