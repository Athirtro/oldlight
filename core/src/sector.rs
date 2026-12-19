use crate::coords::SectorPos;

/// A star system placed on the galactic grid (Layer 2).
#[derive(Debug, Clone, PartialEq)]
pub struct StarSystem {
    pub id: u32,
    pub name: String,
    pub pos: SectorPos,
    /// Visual/seed hint (e.g. for procedural star color/size in the renderer).
    pub seed: u64,
}

impl StarSystem {
    pub fn new(id: u32, name: impl Into<String>, pos: SectorPos, seed: u64) -> Self {
        Self { id, name: name.into(), pos, seed }
    }
}

/// Fixed systems required by the GDD (Phase 1 / tutorial setup).
pub fn fixed_systems() -> Vec<StarSystem> {
    vec![
        StarSystem::new(0, "Sol", SectorPos::from_global_ly(0.0, 0.0, 0.0), 0x0053_4F4C_0001),
        StarSystem::new(
            1,
            "Alpha Centauri (AC-1)",
            // 4.37 ly from Earth/Sol. Placed on +X for the prototype.
            SectorPos::from_global_ly(4.37, 0.0, 0.0),
            0x0041_4331_0001,
        ),
    ]
}
