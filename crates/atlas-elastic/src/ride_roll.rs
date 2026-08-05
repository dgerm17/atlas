use serde::{Deserialize, Serialize};

/// Standard gravity, m/s². Lateral accelerations are quoted in g and converted
/// here, so there is exactly one place this constant appears.
pub const STANDARD_GRAVITY: f64 = 9.806_65;

/// What went wrong, specifically. Every variant names the quantity, because
/// "invalid input" in a calculator with fourteen inputs is not a diagnostic.
#[derive(Debug, Clone, PartialEq, thiserror::Error, Serialize, Deserialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum ElasticError {
    /// A rate, a track width, a wheelbase — anything that is physically
    /// impossible at or below zero.
    #[error("{quantity} must be finite and greater than zero (got {value})")]
    NotPositive { quantity: String, value: f64 },

    /// A bar rate or an unsprung mass, where zero is a legitimate answer
    /// ("no bar fitted") but negative is not.
    #[error("{quantity} must be finite and not negative (got {value})")]
    Negative { quantity: String, value: f64 },

    /// A mass fraction outside 0..=1.
    #[error("{quantity} must lie between 0 and 1 (got {value})")]
    NotAFraction { quantity: String, value: f64 },

    /// A quantity where any sign is legitimate but NaN and infinity are not —
    /// a roll centre height, for instance, which is routinely below ground.
    #[error("{quantity} must be a finite number (got {value})")]
    NotFinite { quantity: String, value: f64 },

    /// The sprung mass rolls the body harder than the springs resist it.
    ///
    /// This is the denominator of the roll-gradient expression going
    /// non-positive: physically, the roll moment from the sprung mass moving
    /// laterally over the roll axis exceeds the total roll stiffness, and the
    /// linear model has no equilibrium roll angle. Returning a negative or
    /// enormous gradient here would look like an answer.
    #[error(
        "total roll stiffness ({total_roll_rate:.1} N·m/rad) does not exceed the sprung-mass \
         roll moment ({sprung_moment:.1} N·m/rad): the car has no stable linear roll attitude"
    )]
    RollUnstable {
        total_roll_rate: f64,
        sprung_moment: f64,
    },
}

fn positive(quantity: &str, value: f64) -> Result<f64, ElasticError> {
    if value.is_finite() && value > 0.0 {
        Ok(value)
    } else {
        Err(ElasticError::NotPositive {
            quantity: quantity.to_string(),
            value,
        })
    }
}

fn non_negative(quantity: &str, value: f64) -> Result<f64, ElasticError> {
    if value.is_finite() && value >= 0.0 {
        Ok(value)
    } else {
        Err(ElasticError::Negative {
            quantity: quantity.to_string(),
            value,
        })
    }
}

fn finite(quantity: &str, value: f64) -> Result<f64, ElasticError> {
    if value.is_finite() {
        Ok(value)
    } else {
        Err(ElasticError::NotFinite {
            quantity: quantity.to_string(),
            value,
        })
    }
}

fn fraction(quantity: &str, value: f64) -> Result<f64, ElasticError> {
    if value.is_finite() && (0.0..=1.0).contains(&value) {
        Ok(value)
    } else {
        Err(ElasticError::NotAFraction {
            quantity: quantity.to_string(),
            value,
        })
    }
}

/// Two springs in series — the standard combination for a wheel rate acting
/// through a tire, or a suspension roll rate acting through tire roll rate.
fn in_series(a: f64, b: f64) -> f64 {
    if a + b == 0.0 {
        0.0
    } else {
        (a * b) / (a + b)
    }
}

/// The linkage ratio between spring and wheel.
///
/// Stored as **spring travel per unit wheel travel** — the sense in which the
/// ratio squares directly into wheel rate, `K_wheel = K_spring · MR²`, and
/// which is normally below 1 on a pushrod car.
///
/// The opposite sense (wheel travel per unit spring travel, normally above 1)
/// is just as common in conversation and on setup sheets, so it gets its own
/// constructor rather than a comment telling you to invert it. Picking the
/// wrong one silently changes wheel rate by the fourth power of the ratio,
/// which is why this is a type and not an `f64`.
#[derive(Debug, Clone, Copy, PartialEq, Serialize)]
#[serde(transparent)]
pub struct MotionRatio(f64);

/// Deserialised through the validating constructor rather than derived.
///
/// A derived transparent impl would happily produce a `MotionRatio(0.0)` or a
/// negative one from JSON, which is precisely the invariant the newtype exists
/// to hold. The type is only as strong as its weakest way in, and IPC is a way
/// in.
impl<'de> Deserialize<'de> for MotionRatio {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        let raw = f64::deserialize(deserializer)?;
        MotionRatio::spring_per_wheel(raw).map_err(serde::de::Error::custom)
    }
}

impl MotionRatio {
    /// Spring travel per unit wheel travel, e.g. `0.55`.
    pub fn spring_per_wheel(ratio: f64) -> Result<Self, ElasticError> {
        Ok(MotionRatio(positive("motion ratio", ratio)?))
    }

    /// Wheel travel per unit spring travel, e.g. `1.82`.
    pub fn wheel_per_spring(ratio: f64) -> Result<Self, ElasticError> {
        Ok(MotionRatio(1.0 / positive("motion ratio", ratio)?))
    }

    pub fn as_spring_per_wheel(self) -> f64 {
        self.0
    }

    pub fn as_wheel_per_spring(self) -> f64 {
        1.0 / self.0
    }

    /// Wheel rate produced by a spring rate through this linkage, N/m.
    pub fn wheel_rate(self, spring_rate: f64) -> f64 {
        spring_rate * self.0 * self.0
    }
}

/// One axle's elastic description.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct Axle {
    /// Spring rate at the spring, N/m.
    pub spring_rate: f64,
    pub motion_ratio: MotionRatio,
    /// Vertical stiffness of one tire, N/m.
    pub tire_rate: f64,
    /// Roll stiffness contributed by the anti-roll bar, measured at the wheel,
    /// N·m/rad. Zero means no bar.
    pub bar_roll_rate: f64,
    /// Track width, m.
    pub track: f64,
    /// Roll centre height above ground, m. May be negative.
    pub roll_centre_height: f64,
    /// Unsprung mass for this axle — both corners together, kg.
    pub unsprung_mass: f64,
    /// Height of the unsprung mass centroid above ground, m. Normally close to
    /// the loaded wheel radius.
    pub unsprung_cg_height: f64,
}

impl Axle {
    fn validate(&self, side: &str) -> Result<(), ElasticError> {
        positive(&format!("{side} spring rate"), self.spring_rate)?;
        positive(&format!("{side} tire rate"), self.tire_rate)?;
        positive(&format!("{side} track"), self.track)?;
        non_negative(&format!("{side} bar roll rate"), self.bar_roll_rate)?;
        non_negative(&format!("{side} unsprung mass"), self.unsprung_mass)?;
        non_negative(
            &format!("{side} unsprung CG height"),
            self.unsprung_cg_height,
        )?;
        finite(
            &format!("{side} roll centre height"),
            self.roll_centre_height,
        )?;
        Ok(())
    }

    /// Spring rate seen at the contact patch, N/m — the spring through the
    /// linkage, with the tire not yet in the path.
    pub fn wheel_rate(&self) -> f64 {
        self.motion_ratio.wheel_rate(self.spring_rate)
    }

    /// Wheel rate in series with the tire, N/m. This is what the car actually
    /// rides on, and it is always softer than the wheel rate.
    pub fn ride_rate(&self) -> f64 {
        in_series(self.wheel_rate(), self.tire_rate)
    }

    /// Roll stiffness from the springs alone, N·m/rad.
    ///
    /// In roll the two wheels move ±(t/2)·φ, so the restoring moment is
    /// `K_wheel · t² / 2`.
    pub fn spring_roll_rate(&self) -> f64 {
        self.wheel_rate() * self.track * self.track / 2.0
    }

    /// Roll stiffness of the tire pair, N·m/rad — the same geometry applied to
    /// the tire's vertical rate.
    pub fn tire_roll_rate(&self) -> f64 {
        self.tire_rate * self.track * self.track / 2.0
    }

    /// Springs plus bar, before the tire is taken into account.
    pub fn suspension_roll_rate(&self) -> f64 {
        self.spring_roll_rate() + self.bar_roll_rate
    }

    /// Axle roll stiffness as the chassis sees it: suspension in series with
    /// the tires.
    ///
    /// Leaving the tire out is the usual way to overstate roll stiffness, and
    /// it overstates it most on exactly the stiff, low-travel cars where the
    /// number matters.
    pub fn roll_rate(&self) -> f64 {
        in_series(self.suspension_roll_rate(), self.tire_roll_rate())
    }
}

/// The whole calculation's input.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct RideRoll {
    pub front: Axle,
    pub rear: Axle,
    /// Sprung mass, kg.
    pub sprung_mass: f64,
    /// Sprung mass CG height above ground, m.
    pub sprung_cg_height: f64,
    /// Fraction of the sprung mass carried by the front axle, 0..=1.
    ///
    /// This also fixes the CG's longitudinal position, which is what the roll
    /// axis is interpolated against — so the wheelbase itself cancels and is
    /// not an input here.
    pub front_sprung_fraction: f64,
    /// The lateral acceleration to evaluate load transfer at, in g.
    pub lateral_acceleration: f64,
}

/// Per-axle outputs.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct AxleResponse {
    pub wheel_rate: f64,
    pub ride_rate: f64,
    pub spring_roll_rate: f64,
    pub bar_roll_rate: f64,
    pub tire_roll_rate: f64,
    pub roll_rate: f64,
    /// Load transfer carried by the roll-centre linkage, N. Instantaneous — it
    /// does not wait for the body to roll.
    pub geometric_transfer: f64,
    /// Load transfer carried by the springs and bar as the body rolls, N.
    pub elastic_transfer: f64,
    /// Load transfer from this axle's own unsprung mass, N.
    pub unsprung_transfer: f64,
    /// The three above, summed — the total change in vertical load between
    /// this axle's two wheels, N.
    pub total_transfer: f64,
}

/// Everything the calculation produces.
#[derive(Debug, Clone, Copy, PartialEq, Serialize, Deserialize)]
pub struct RideRollResponse {
    pub front: AxleResponse,
    pub rear: AxleResponse,
    /// Sum of the axle roll rates, N·m/rad.
    pub total_roll_rate: f64,
    /// Roll axis height directly under the sprung CG, m.
    pub roll_axis_height_at_cg: f64,
    /// Perpendicular distance from the sprung CG to the roll axis, m. This is
    /// the moment arm that rolls the car; a car with its CG on the roll axis
    /// does not roll at all, however soft the springs.
    pub cg_to_roll_axis: f64,
    /// Body roll per unit lateral acceleration, **radians** per g. Positive
    /// means the body leans out of the corner, which is the normal case.
    ///
    /// Engineers quote this in degrees per g and the UI displays it that way,
    /// but it is stored in radians like every other angle in Atlas — the
    /// conversion belongs at the field, not in the solver.
    pub roll_gradient: f64,
    /// Body roll at the commanded lateral acceleration, radians.
    pub roll_angle: f64,
    /// Fraction of total lateral load transfer taken by the front axle. The
    /// number balance is actually argued about.
    pub front_transfer_fraction: f64,
    /// Total lateral load transfer across both axles, N.
    pub total_transfer: f64,
}

impl RideRoll {
    fn validate(&self) -> Result<(), ElasticError> {
        self.front.validate("front")?;
        self.rear.validate("rear")?;
        positive("sprung mass", self.sprung_mass)?;
        non_negative("sprung CG height", self.sprung_cg_height)?;
        fraction("front sprung fraction", self.front_sprung_fraction)?;
        finite("lateral acceleration", self.lateral_acceleration)?;
        Ok(())
    }

    /// Roll axis height under the sprung CG.
    ///
    /// The roll axis runs from the front roll centre to the rear one, so its
    /// height at the CG is a linear interpolation on the CG's longitudinal
    /// position. With the front carrying fraction `f` of the sprung mass, the
    /// CG sits `(1 - f)·L` behind the front axle.
    fn roll_axis_height_at_cg(&self) -> f64 {
        let from_front = 1.0 - self.front_sprung_fraction;
        self.front.roll_centre_height
            + (self.rear.roll_centre_height - self.front.roll_centre_height) * from_front
    }

    /// Solve. Returns an error rather than a number whenever the inputs do not
    /// describe a car that can be solved linearly.
    pub fn solve(&self) -> Result<RideRollResponse, ElasticError> {
        self.validate()?;

        let roll_axis_height_at_cg = self.roll_axis_height_at_cg();
        let cg_to_roll_axis = self.sprung_cg_height - roll_axis_height_at_cg;

        let front_roll_rate = self.front.roll_rate();
        let rear_roll_rate = self.rear.roll_rate();
        let total_roll_rate = front_roll_rate + rear_roll_rate;

        let sprung_weight = self.sprung_mass * STANDARD_GRAVITY;
        // The sprung mass swinging about the roll axis is a *destabilising*
        // moment per unit roll angle, so it subtracts from roll stiffness.
        let sprung_moment = sprung_weight * cg_to_roll_axis;
        let net_roll_rate = total_roll_rate - sprung_moment;
        if net_roll_rate <= 0.0 {
            return Err(ElasticError::RollUnstable {
                total_roll_rate,
                sprung_moment,
            });
        }

        // Radians of body roll per g.
        let roll_gradient = sprung_moment / net_roll_rate;

        let ay = self.lateral_acceleration;
        let front_sprung_weight = sprung_weight * self.front_sprung_fraction;
        let rear_sprung_weight = sprung_weight - front_sprung_weight;

        // Load transfer per g for one axle, split by mechanism. Factoring out
        // the lateral acceleration keeps the distribution well defined at
        // ay = 0, where the transfers themselves are all zero.
        let per_g = |a: &Axle, sprung_weight_on_axle: f64, roll_rate: f64| {
            // Elastic: the rolled body reacts through this axle's share of the
            // total roll stiffness.
            let elastic = (sprung_moment * roll_rate / net_roll_rate) / a.track;
            // Geometric: reacted straight through the linkage at the roll
            // centre, with no body roll required.
            let geometric = sprung_weight_on_axle * a.roll_centre_height / a.track;
            // The unsprung mass transfers about its own centroid height.
            let unsprung = a.unsprung_mass * STANDARD_GRAVITY * a.unsprung_cg_height / a.track;
            (elastic, geometric, unsprung)
        };

        let axle = |a: &Axle, sprung_weight_on_axle: f64, roll_rate: f64| -> AxleResponse {
            let (elastic, geometric, unsprung) = per_g(a, sprung_weight_on_axle, roll_rate);
            let elastic_transfer = ay * elastic;
            let geometric_transfer = ay * geometric;
            let unsprung_transfer = ay * unsprung;

            AxleResponse {
                wheel_rate: a.wheel_rate(),
                ride_rate: a.ride_rate(),
                spring_roll_rate: a.spring_roll_rate(),
                bar_roll_rate: a.bar_roll_rate,
                tire_roll_rate: a.tire_roll_rate(),
                roll_rate,
                geometric_transfer,
                elastic_transfer,
                unsprung_transfer,
                total_transfer: geometric_transfer + elastic_transfer + unsprung_transfer,
            }
        };

        let front = axle(&self.front, front_sprung_weight, front_roll_rate);
        let rear = axle(&self.rear, rear_sprung_weight, rear_roll_rate);

        let total_transfer = front.total_transfer + rear.total_transfer;

        // The distribution is a property of the car, not of how hard it is
        // cornering, so compute it per g. At ay = 0 every transfer is zero and
        // dividing them would give NaN — a car standing still still has an
        // LLTD, and reporting NaN for it would be wrong rather than merely
        // unhelpful.
        let front_transfer_fraction = {
            let sum = |(e, g, u): (f64, f64, f64)| e + g + u;
            let f = sum(per_g(&self.front, front_sprung_weight, front_roll_rate));
            let r = sum(per_g(&self.rear, rear_sprung_weight, rear_roll_rate));
            if f + r == 0.0 {
                // No CG height anywhere: nothing transfers at any lateral
                // acceleration, and neither axle has a claim on the split.
                0.5
            } else {
                f / (f + r)
            }
        };

        Ok(RideRollResponse {
            front,
            rear,
            total_roll_rate,
            roll_axis_height_at_cg,
            cg_to_roll_axis,
            roll_gradient,
            roll_angle: roll_gradient * ay,
            front_transfer_fraction,
            total_transfer,
        })
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn close(a: f64, b: f64, tol: f64) -> bool {
        (a - b).abs() < tol
    }

    /// A plausible FSAE-scale car. Not a specific one — the numbers are here to
    /// be perturbed by the tests below, not to be authoritative.
    fn car() -> RideRoll {
        let axle = |spring, bar, rc| Axle {
            spring_rate: spring,
            motion_ratio: MotionRatio::spring_per_wheel(0.6).unwrap(),
            tire_rate: 90_000.0,
            bar_roll_rate: bar,
            track: 1.2,
            roll_centre_height: rc,
            unsprung_mass: 24.0,
            unsprung_cg_height: 0.23,
        };
        RideRoll {
            front: axle(35_000.0, 3_000.0, 0.045),
            rear: axle(40_000.0, 2_000.0, 0.075),
            sprung_mass: 230.0,
            sprung_cg_height: 0.30,
            front_sprung_fraction: 0.47,
            lateral_acceleration: 1.4,
        }
    }

    #[test]
    fn motion_ratio_squares_into_wheel_rate() {
        let mr = MotionRatio::spring_per_wheel(0.5).unwrap();
        assert!(close(mr.wheel_rate(40_000.0), 10_000.0, 1e-9));
    }

    #[test]
    fn the_two_motion_ratio_senses_are_reciprocal() {
        let a = MotionRatio::spring_per_wheel(0.55).unwrap();
        let b = MotionRatio::wheel_per_spring(1.0 / 0.55).unwrap();
        assert!(close(
            a.as_spring_per_wheel(),
            b.as_spring_per_wheel(),
            1e-12
        ));
        assert!(close(a.as_wheel_per_spring(), 1.0 / 0.55, 1e-12));
    }

    #[test]
    fn a_motion_ratio_cannot_be_deserialised_past_its_constructor() {
        // The way in that a derived transparent impl would leave open.
        assert!(serde_json::from_str::<MotionRatio>("0.6").is_ok());
        assert!(serde_json::from_str::<MotionRatio>("0").is_err());
        assert!(serde_json::from_str::<MotionRatio>("-0.6").is_err());
    }

    #[test]
    fn a_zero_or_negative_motion_ratio_is_refused() {
        assert!(MotionRatio::spring_per_wheel(0.0).is_err());
        assert!(MotionRatio::spring_per_wheel(-0.5).is_err());
        assert!(MotionRatio::wheel_per_spring(0.0).is_err());
        assert!(MotionRatio::spring_per_wheel(f64::NAN).is_err());
    }

    #[test]
    fn ride_rate_is_softer_than_wheel_rate_because_the_tire_is_in_series() {
        let c = car();
        assert!(c.front.ride_rate() < c.front.wheel_rate());
        // Series combination is also softer than the tire alone.
        assert!(c.front.ride_rate() < c.front.tire_rate);
    }

    #[test]
    fn an_infinitely_stiff_tire_makes_ride_rate_equal_wheel_rate() {
        let mut c = car();
        c.front.tire_rate = 1e12;
        assert!(close(
            c.front.ride_rate(),
            c.front.wheel_rate(),
            c.front.wheel_rate() * 1e-6
        ));
    }

    #[test]
    fn axle_roll_rate_includes_the_bar_and_the_tire() {
        let c = car();
        let f = c.front;
        // Springs alone, from first principles: K_wheel · t² / 2.
        let expected_spring = f.wheel_rate() * f.track * f.track / 2.0;
        assert!(close(f.spring_roll_rate(), expected_spring, 1e-6));
        // The bar adds stiffness ahead of the tire.
        assert!(f.suspension_roll_rate() > f.spring_roll_rate());
        // The tire takes some back.
        assert!(f.roll_rate() < f.suspension_roll_rate());
    }

    #[test]
    fn removing_the_bar_softens_roll_but_leaves_ride_alone() {
        let c = car();
        let mut no_bar = c;
        no_bar.front.bar_roll_rate = 0.0;

        assert!(no_bar.front.roll_rate() < c.front.roll_rate());
        assert!(close(no_bar.front.ride_rate(), c.front.ride_rate(), 1e-9));
    }

    #[test]
    fn a_cg_on_the_roll_axis_does_not_roll() {
        let mut c = car();
        // Flat roll axis, CG placed exactly on it.
        c.front.roll_centre_height = 0.08;
        c.rear.roll_centre_height = 0.08;
        c.sprung_cg_height = 0.08;

        let r = c.solve().unwrap();
        assert!(close(r.cg_to_roll_axis, 0.0, 1e-12));
        assert!(close(r.roll_gradient, 0.0, 1e-12));
        assert!(close(r.roll_angle, 0.0, 1e-12));
        // But it still transfers load — geometrically, through the linkage.
        assert!(r.total_transfer > 0.0);
    }

    #[test]
    fn the_roll_gradient_is_in_radians_and_plausible_in_degrees() {
        // A stiff single-seater lands somewhere around 0.5–1.5 deg/g. The
        // point of the test is the unit: a value that looks right in degrees
        // but is stored in radians would be out by 57×, which is the kind of
        // error that survives a code review and not a range check.
        let g = car().solve().unwrap().roll_gradient;
        let deg = g.to_degrees();
        assert!(
            (0.2..3.0).contains(&deg),
            "roll gradient {deg} deg/g is outside anything plausible"
        );
        assert!(g < 0.1, "value looks like degrees, not radians: {g}");
    }

    #[test]
    fn softer_springs_roll_more() {
        let c = car();
        let mut soft = c;
        soft.front.spring_rate *= 0.5;
        soft.rear.spring_rate *= 0.5;

        assert!(soft.solve().unwrap().roll_gradient > c.solve().unwrap().roll_gradient);
    }

    #[test]
    fn a_bigger_front_bar_moves_load_transfer_forward() {
        let c = car();
        let mut stiffer = c;
        stiffer.front.bar_roll_rate *= 2.0;

        let before = c.solve().unwrap().front_transfer_fraction;
        let after = stiffer.solve().unwrap().front_transfer_fraction;
        assert!(
            after > before,
            "front bar stiffened but LLTD went {before} → {after}"
        );
    }

    #[test]
    fn roll_axis_height_interpolates_to_the_cg_position() {
        let mut c = car();
        c.front.roll_centre_height = 0.0;
        c.rear.roll_centre_height = 0.1;

        // All sprung mass on the front axle: the CG sits over the front roll
        // centre.
        c.front_sprung_fraction = 1.0;
        assert!(close(c.roll_axis_height_at_cg(), 0.0, 1e-12));

        // All on the rear.
        c.front_sprung_fraction = 0.0;
        assert!(close(c.roll_axis_height_at_cg(), 0.1, 1e-12));

        // Evenly split: halfway.
        c.front_sprung_fraction = 0.5;
        assert!(close(c.roll_axis_height_at_cg(), 0.05, 1e-12));
    }

    #[test]
    fn load_transfer_scales_linearly_with_lateral_acceleration() {
        let mut c = car();
        c.lateral_acceleration = 1.0;
        let one = c.solve().unwrap();
        c.lateral_acceleration = 2.0;
        let two = c.solve().unwrap();

        assert!(close(two.total_transfer, one.total_transfer * 2.0, 1e-6));
        // The distribution is a property of the car, not of how hard it corners.
        assert!(close(
            two.front_transfer_fraction,
            one.front_transfer_fraction,
            1e-12
        ));
        // Roll angle scales too, but the gradient does not.
        assert!(close(two.roll_angle, one.roll_angle * 2.0, 1e-9));
        assert!(close(two.roll_gradient, one.roll_gradient, 1e-12));
    }

    /// Rigid-body total lateral load transfer at 1 g: every mass about its own
    /// height, no roll. Equal tracks assumed, which `car()` satisfies.
    fn rigid_body_transfer_at_1g(c: &RideRoll) -> f64 {
        let moment = c.sprung_mass * c.sprung_cg_height
            + c.front.unsprung_mass * c.front.unsprung_cg_height
            + c.rear.unsprung_mass * c.rear.unsprung_cg_height;
        moment * STANDARD_GRAVITY / c.front.track
    }

    #[test]
    fn with_the_cg_on_the_roll_axis_the_total_is_exactly_the_rigid_body_moment() {
        // No roll means no lateral CG migration, so the sum of the mechanisms
        // must land exactly on the textbook rigid-body answer. This is the
        // check that catches a double-counted or missing term.
        let mut c = car();
        c.lateral_acceleration = 1.0;
        c.front.roll_centre_height = 0.30;
        c.rear.roll_centre_height = 0.30;
        c.sprung_cg_height = 0.30;

        let r = c.solve().unwrap();
        let expected = rigid_body_transfer_at_1g(&c);
        assert!(
            close(r.total_transfer, expected, expected * 1e-9),
            "total transfer {} vs rigid-body moment {expected}",
            r.total_transfer
        );
    }

    #[test]
    fn a_rolling_car_transfers_slightly_more_than_the_rigid_body_moment() {
        // Once the body rolls, the sprung CG translates laterally over the roll
        // axis and adds moment. That increment is real and is why the roll
        // gradient's denominator carries the −W_s·H term; it must show up as a
        // small positive excess, not as a discrepancy to be tuned away.
        let mut c = car();
        c.lateral_acceleration = 1.0;
        let r = c.solve().unwrap();
        let rigid = rigid_body_transfer_at_1g(&c);

        assert!(
            r.total_transfer > rigid,
            "rolling car transferred {} , less than rigid-body {rigid}",
            r.total_transfer
        );
        assert!(
            r.total_transfer < rigid * 1.10,
            "roll-induced excess is implausibly large: {} vs {rigid}",
            r.total_transfer
        );
    }

    #[test]
    fn the_axle_split_sums_to_the_total() {
        let r = car().solve().unwrap();
        assert!(close(
            r.front.total_transfer + r.rear.total_transfer,
            r.total_transfer,
            1e-9
        ));
        assert!(close(
            r.front.geometric_transfer + r.front.elastic_transfer + r.front.unsprung_transfer,
            r.front.total_transfer,
            1e-9
        ));
    }

    #[test]
    fn a_distribution_is_still_reported_at_zero_g() {
        let mut c = car();
        c.lateral_acceleration = 0.0;
        let r = c.solve().unwrap();

        assert!(close(r.total_transfer, 0.0, 1e-12));
        assert!(
            r.front_transfer_fraction.is_finite(),
            "0/0 leaked into the distribution"
        );
        // It must agree with the distribution at a real cornering load.
        c.lateral_acceleration = 1.0;
        assert!(close(
            r.front_transfer_fraction,
            c.solve().unwrap().front_transfer_fraction,
            1e-9
        ));
    }

    #[test]
    fn a_car_that_cannot_hold_a_roll_angle_errors_rather_than_answering() {
        let mut c = car();
        // Very tall CG on very soft springs with no bars.
        c.sprung_cg_height = 2.5;
        c.front.spring_rate = 100.0;
        c.rear.spring_rate = 100.0;
        c.front.bar_roll_rate = 0.0;
        c.rear.bar_roll_rate = 0.0;

        assert!(matches!(c.solve(), Err(ElasticError::RollUnstable { .. })));
    }

    #[test]
    fn impossible_inputs_are_named_in_the_error() {
        let mut c = car();
        c.rear.track = 0.0;
        match c.solve() {
            Err(ElasticError::NotPositive { quantity, .. }) => {
                assert!(quantity.contains("rear"), "unhelpful quantity: {quantity}");
                assert!(quantity.contains("track"), "unhelpful quantity: {quantity}");
            }
            other => panic!("expected a named NotPositive error, got {other:?}"),
        }
    }

    #[test]
    fn a_negative_bar_rate_is_refused_but_zero_is_allowed() {
        let mut c = car();
        c.front.bar_roll_rate = 0.0;
        assert!(c.solve().is_ok());

        c.front.bar_roll_rate = -1.0;
        assert!(matches!(c.solve(), Err(ElasticError::Negative { .. })));
    }

    #[test]
    fn a_mass_fraction_outside_the_axle_pair_is_refused() {
        let mut c = car();
        c.front_sprung_fraction = 1.4;
        assert!(matches!(c.solve(), Err(ElasticError::NotAFraction { .. })));
    }
}
