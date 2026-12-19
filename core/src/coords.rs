/// Layer 1: in-system position in astronomical units (AU), f64.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct LocalPos {
    pub x_au: f64,
    pub y_au: f64,
}

impl LocalPos {
    pub const fn new(x_au: f64, y_au: f64) -> Self {
        Self { x_au, y_au }
    }
}

/// Polar representation used internally for galaxy generation and rotation.
/// The sector grid (Layer 2) remains Cartesian and canonical.
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct PolarPos {
    pub radius: f64,
    pub angle_rad: f64,
}

impl PolarPos {
    pub const fn new(radius: f64, angle_rad: f64) -> Self {
        Self { radius, angle_rad }
    }

    pub fn from_cartesian(x: f64, y: f64) -> Self {
        Self { radius: x.hypot(y), angle_rad: y.atan2(x) }
    }

    pub fn to_cartesian(&self) -> (f64, f64) {
        (self.radius * self.angle_rad.cos(), self.radius * self.angle_rad.sin())
    }

    /// Rotate around the origin by `delta` radians.
    pub fn rotate(&mut self, delta: f64) {
        self.angle_rad += delta;
    }
}

/// Galactic position in light-years with origin at the Galactic Center (Sagittarius A*).
/// This is the Layer 2 reference frame for galaxy-scale rotation. The angle 0 rad
/// is defined by the line from the Galactic Center to Sol (the reference angular plane).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct GalacticPos {
    pub x_ly: f64,
    pub y_ly: f64,
    pub z_ly: f64,
}

impl GalacticPos {
    pub const fn new(x_ly: f64, y_ly: f64, z_ly: f64) -> Self {
        Self { x_ly, y_ly, z_ly }
    }

    /// Distance from the Galactic Center (origin).
    pub fn radius_from_center(&self) -> f64 {
        self.x_ly.hypot(self.y_ly).hypot(self.z_ly)
    }

    /// Polar angle in the galactic plane (radians, 0 = direction of Sol from Galactic Center).
    pub fn angle_rad(&self) -> f64 {
        self.y_ly.atan2(self.x_ly)
    }
}

/// Layer 2: galactic sector cell (1 light-year per cell) + local offset in ly.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct SectorCell {
    pub x: i32,
    pub y: i32,
    pub z: i32,
}

impl SectorCell {
    pub const fn new(x: i32, y: i32, z: i32) -> Self {
        Self { x, y, z }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct SectorPos {
    pub cell: SectorCell,
    /// Local offset inside the cell, in light-years, expected in [0, 1).
    pub offset_x_ly: f64,
    pub offset_y_ly: f64,
    pub offset_z_ly: f64,
}

impl SectorPos {
    pub const fn new(
        cell: SectorCell,
        offset_x_ly: f64,
        offset_y_ly: f64,
        offset_z_ly: f64,
    ) -> Self {
        Self { cell, offset_x_ly, offset_y_ly, offset_z_ly }
    }

    /// Global position in light-years (cell + offset). Used for distance calculations.
    pub fn to_global_ly(&self) -> (f64, f64, f64) {
        (
            self.cell.x as f64 + self.offset_x_ly,
            self.cell.y as f64 + self.offset_y_ly,
            self.cell.z as f64 + self.offset_z_ly,
        )
    }

    /// Build a SectorPos from a global light-year coordinate.
    /// Cells are 1 ly wide; offsets are kept in [0, 1).
    pub fn from_global_ly(x: f64, y: f64, z: f64) -> Self {
        let cx = x.floor() as i32;
        let cy = y.floor() as i32;
        let cz = z.floor() as i32;
        Self {
            cell: SectorCell::new(cx, cy, cz),
            offset_x_ly: x - cx as f64,
            offset_y_ly: y - cy as f64,
            offset_z_ly: z - cz as f64,
        }
    }
}

/// Layer 3: interstellar transit (no per-tick integration).
#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Transit {
    pub origin: SectorPos,
    pub destination: SectorPos,
    /// Simulation time in years at departure.
    pub departure_year: f64,
    /// Simulation time in years at arrival.
    pub arrival_year: f64,
}

impl Transit {
    pub const fn new(
        origin: SectorPos,
        destination: SectorPos,
        departure_year: f64,
        arrival_year: f64,
    ) -> Self {
        Self { origin, destination, departure_year, arrival_year }
    }

    /// Progress in [0, 1] for a given simulation time.
    pub fn progress(&self, now_year: f64) -> f64 {
        if self.arrival_year <= self.departure_year {
            return 1.0;
        }
        let t = (now_year - self.departure_year) / (self.arrival_year - self.departure_year);
        t.clamp(0.0, 1.0)
    }

    /// Analytic position at a given simulation time (linear interpolation in ly space).
    pub fn position_at(&self, now_year: f64) -> (f64, f64, f64) {
        let p = self.progress(now_year);
        let (ox, oy, oz) = self.origin.to_global_ly();
        let (dx, dy, dz) = self.destination.to_global_ly();
        (ox + (dx - ox) * p, oy + (dy - oy) * p, oz + (dz - oz) * p)
    }
}

/// Distance in light-years between two sector positions.
pub fn distance_ly(a: SectorPos, b: SectorPos) -> f64 {
    let (ax, ay, az) = a.to_global_ly();
    let (bx, by, bz) = b.to_global_ly();
    let dx = ax - bx;
    let dy = ay - by;
    let dz = az - bz;
    (dx * dx + dy * dy + dz * dz).sqrt()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn sector_round_trip() {
        let p = SectorPos::from_global_ly(4.37, 0.0, 0.0);
        assert_eq!(p.cell, SectorCell::new(4, 0, 0));
        assert!((p.offset_x_ly - 0.37).abs() < 1e-9);
        let (x, y, z) = p.to_global_ly();
        assert!((x - 4.37).abs() < 1e-9);
        assert!(y.abs() < 1e-9);
        assert!(z.abs() < 1e-9);
    }

    #[test]
    fn polar_round_trip() {
        let p = PolarPos::from_cartesian(3.0, 4.0);
        assert!((p.radius - 5.0).abs() < 1e-9);
        let (x, y) = p.to_cartesian();
        assert!((x - 3.0).abs() < 1e-9);
        assert!((y - 4.0).abs() < 1e-9);
    }

    #[test]
    fn sector_negative_coords() {
        let p = SectorPos::from_global_ly(-1.2, 0.5, 0.0);
        assert_eq!(p.cell, SectorCell::new(-2, 0, 0));
        let (x, _, _) = p.to_global_ly();
        assert!((x - (-1.2)).abs() < 1e-9);
    }
}
