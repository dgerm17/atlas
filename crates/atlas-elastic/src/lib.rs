//! `atlas-elastic` — the elastic package.
//!
//! Springs, motion ratios, anti-roll bars and tire vertical stiffness, and the
//! ride and roll rates they produce. This is the first crate in Atlas that
//! computes vehicle behaviour rather than describing vehicle vocabulary, and
//! it is deliberately the simplest one that produces a number an engineer
//! checks against the car: **roll gradient and lateral load transfer
//! distribution**.
//!
//! Everything here is quasi-static and linear. No damper, no bump stop, no
//! compliance, no aero. Those are separate phases and adding them must not
//! require re-deriving what is here.
//!
//! # Conventions
//!
//! - All values are SI: metres, kilograms, newtons, N/m, N·m/rad, radians.
//! - Rates are *per wheel* unless the name says `roll`, which is *per axle*.
//! - Roll centre heights are measured from the ground, positive up.
//! - Lateral acceleration is quoted in **g**, because that is how it is read
//!   off a data trace, and converted internally.

pub mod ride_roll;

pub use ride_roll::{
    Axle, AxleResponse, ElasticError, MotionRatio, RideRoll, RideRollResponse, STANDARD_GRAVITY,
};
