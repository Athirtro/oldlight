use crate::coords::{SectorPos, distance_ly};

/// Speed of light constant in the simulation model: 1 light-year per year.
/// Kept explicit to make the unit model unambiguous.
pub const LIGHT_SPEED_LY_PER_YEAR: f64 = 1.0;

/// Light delay in years for a given distance in light-years.
pub fn delay_years_for_distance(distance_ly: f64) -> f64 {
    distance_ly / LIGHT_SPEED_LY_PER_YEAR
}

/// Light delay in years between two sector positions.
pub fn delay_years_between(a: SectorPos, b: SectorPos) -> f64 {
    delay_years_for_distance(distance_ly(a, b))
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::coords::{SectorCell, SectorPos};

    #[test]
    fn earth_alpha_centauri_delay() {
        let earth = SectorPos::new(SectorCell::new(0, 0, 0), 0.0, 0.0, 0.0);
        let ac1 = SectorPos::from_global_ly(4.37, 0.0, 0.0);
        let d = delay_years_between(earth, ac1);
        assert!((d - 4.37).abs() < 1e-6, "expected ~4.37 years, got {d}");
    }
}
