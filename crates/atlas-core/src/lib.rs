//! `atlas-core` — shared domain primitives for the Atlas vehicle-dynamics suite.
//!
//! This crate deliberately contains no vehicle physics. It defines the
//! vocabulary that every other crate and the UI agree on: what a corner is,
//! what sign convention a geometry set is expressed in, what unit a number
//! carries, and how a tunable parameter is identified and bounded.
//!
//! Keeping that vocabulary in one place is what lets the optimizer in
//! `atlas-solve` iterate over *any* parameter without knowing which
//! engineering module owns it.

pub mod corner;
pub mod frame;
pub mod param;
pub mod units;

pub use corner::Corner;
pub use frame::{Axis, SignConvention};
pub use param::{Bounds, ParameterId, ParameterSet, ParameterSpec};
pub use units::Unit;
