use serde::{Deserialize, Serialize};

/// Physical unit tag carried alongside a numeric parameter.
///
/// Atlas stores every value in SI base units internally (m, rad, kg, N, N/m,
/// N·m/rad, Pa, m/s). A `Unit` records what the user typed or what an imported
/// file declared, so display and round-trip export never have to guess.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Unit {
    Millimetre,
    Metre,
    Inch,
    Degree,
    Radian,
    Kilogram,
    Newton,
    /// Wheel or spring rate as engineers quote it.
    NewtonPerMillimetre,
    /// Anti-roll bar rate as engineers quote it.
    NewtonMetrePerDegree,
    Bar,
    Psi,
    MetrePerSecond,
    /// Motion ratios, load-transfer distribution, damping ratios.
    Dimensionless,
}

impl Unit {
    /// Multiply a value expressed in this unit by this factor to get the SI
    /// base value Atlas stores.
    pub fn to_si(self) -> f64 {
        match self {
            Unit::Millimetre => 1e-3,
            Unit::Metre => 1.0,
            Unit::Inch => 0.0254,
            Unit::Degree => std::f64::consts::PI / 180.0,
            Unit::Radian => 1.0,
            Unit::Kilogram => 1.0,
            Unit::Newton => 1.0,
            Unit::NewtonPerMillimetre => 1e3,
            Unit::NewtonMetrePerDegree => 180.0 / std::f64::consts::PI,
            Unit::Bar => 1e5,
            Unit::Psi => 6_894.757_293_168_361,
            Unit::MetrePerSecond => 1.0,
            Unit::Dimensionless => 1.0,
        }
    }

    /// Convert a value from this unit into SI.
    pub fn si(self, value: f64) -> f64 {
        value * self.to_si()
    }

    /// Convert an SI value back into this unit for display.
    pub fn from_si(self, si_value: f64) -> f64 {
        si_value / self.to_si()
    }

    pub fn symbol(self) -> &'static str {
        match self {
            Unit::Millimetre => "mm",
            Unit::Metre => "m",
            Unit::Inch => "in",
            Unit::Degree => "deg",
            Unit::Radian => "rad",
            Unit::Kilogram => "kg",
            Unit::Newton => "N",
            Unit::NewtonPerMillimetre => "N/mm",
            Unit::NewtonMetrePerDegree => "N·m/deg",
            Unit::Bar => "bar",
            Unit::Psi => "psi",
            Unit::MetrePerSecond => "m/s",
            Unit::Dimensionless => "",
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() < 1e-9
    }

    #[test]
    fn si_round_trips() {
        for u in [
            Unit::Millimetre,
            Unit::Inch,
            Unit::Degree,
            Unit::NewtonPerMillimetre,
            Unit::NewtonMetrePerDegree,
            Unit::Psi,
        ] {
            assert!(
                close(u.from_si(u.si(12.5)), 12.5),
                "{u:?} failed round trip"
            );
        }
    }

    #[test]
    fn known_conversions() {
        assert!(close(Unit::Inch.si(1.0), 0.0254));
        assert!(close(Unit::Millimetre.si(1000.0), 1.0));
        assert!(close(Unit::Degree.si(180.0), std::f64::consts::PI));
        // 100 N/mm is 100 000 N/m.
        assert!(close(Unit::NewtonPerMillimetre.si(100.0), 1e5));
    }
}
