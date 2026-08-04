use serde::{Deserialize, Serialize};

/// Which chassis sign convention a set of coordinates is expressed in.
///
/// Atlas works in ISO 8855 internally. This enum exists so that an imported
/// hardpoint table records what its source *claimed*, and the conversion into
/// the internal frame is an explicit, auditable step rather than an assumption
/// buried in an importer. Getting this wrong silently mirrors a car.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum SignConvention {
    /// ISO 8855: x forward, y left, z up.
    #[default]
    Iso8855,
    /// SAE J670: x forward, y right, z down.
    SaeJ670,
}

impl SignConvention {
    /// Per-axis multipliers that take a coordinate from `self` into ISO 8855.
    pub fn to_iso8855(self) -> [f64; 3] {
        match self {
            SignConvention::Iso8855 => [1.0, 1.0, 1.0],
            SignConvention::SaeJ670 => [1.0, -1.0, -1.0],
        }
    }

    pub fn label(self) -> &'static str {
        match self {
            SignConvention::Iso8855 => "ISO 8855",
            SignConvention::SaeJ670 => "SAE J670",
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Axis {
    X,
    Y,
    Z,
}

impl Axis {
    pub const ALL: [Axis; 3] = [Axis::X, Axis::Y, Axis::Z];

    pub fn index(self) -> usize {
        match self {
            Axis::X => 0,
            Axis::Y => 1,
            Axis::Z => 2,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn iso_conversion_is_identity() {
        assert_eq!(SignConvention::Iso8855.to_iso8855(), [1.0, 1.0, 1.0]);
    }

    #[test]
    fn sae_flips_y_and_z_only() {
        let m = SignConvention::SaeJ670.to_iso8855();
        assert_eq!(m[Axis::X.index()], 1.0);
        assert_eq!(m[Axis::Y.index()], -1.0);
        assert_eq!(m[Axis::Z.index()], -1.0);
    }
}
