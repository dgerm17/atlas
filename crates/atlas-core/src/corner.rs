use serde::{Deserialize, Serialize};

/// The four wheel stations.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Corner {
    FrontLeft,
    FrontRight,
    RearLeft,
    RearRight,
}

impl Corner {
    /// Front-to-rear, left-to-right. Iterate this rather than hand-writing the
    /// order so every per-corner table in the UI lines up.
    pub const ALL: [Corner; 4] = [
        Corner::FrontLeft,
        Corner::FrontRight,
        Corner::RearLeft,
        Corner::RearRight,
    ];

    pub fn is_front(self) -> bool {
        matches!(self, Corner::FrontLeft | Corner::FrontRight)
    }

    pub fn is_left(self) -> bool {
        matches!(self, Corner::FrontLeft | Corner::RearLeft)
    }

    /// Two-letter label used in setup sheets and plots.
    pub fn short(self) -> &'static str {
        match self {
            Corner::FrontLeft => "FL",
            Corner::FrontRight => "FR",
            Corner::RearLeft => "RL",
            Corner::RearRight => "RR",
        }
    }

    /// The corner diagonally opposite — the pairing that matters for cross
    /// weight and warp stiffness.
    pub fn diagonal(self) -> Corner {
        match self {
            Corner::FrontLeft => Corner::RearRight,
            Corner::FrontRight => Corner::RearLeft,
            Corner::RearLeft => Corner::FrontRight,
            Corner::RearRight => Corner::FrontLeft,
        }
    }
}

impl std::fmt::Display for Corner {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(self.short())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn all_corners_are_distinct() {
        let mut seen = Corner::ALL.to_vec();
        seen.sort();
        seen.dedup();
        assert_eq!(seen.len(), 4);
    }

    #[test]
    fn diagonal_is_an_involution() {
        for c in Corner::ALL {
            assert_eq!(c.diagonal().diagonal(), c);
            assert_ne!(c.is_front(), c.diagonal().is_front());
            assert_ne!(c.is_left(), c.diagonal().is_left());
        }
    }
}
