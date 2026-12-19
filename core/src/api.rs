use crate::coords::SectorPos;
use crate::light::{delay_years_between, delay_years_for_distance};
use crate::sector::fixed_systems;
use crate::system::{LocalSystem, generate_starfield};

/// Flat world snapshot for the web prototype.
/// Layout (all f32): [system_count, then per system: id, x_ly, y_ly, z_ly, kind, seed_hint]
pub fn fixed_systems_flat() -> Vec<f32> {
    let systems = fixed_systems();
    let mut out = Vec::with_capacity(1 + systems.len() * 6);
    out.push(systems.len() as f32);
    for s in systems {
        let (x, y, z) = s.pos.to_global_ly();
        out.push(s.id as f32);
        out.push(x as f32);
        out.push(y as f32);
        out.push(z as f32);
        out.push(0.0); // kind = fixed
        out.push((s.seed & 0xFFFF_FFFF) as f32);
    }
    out
}

/// Sol local bodies as flat buffer.
/// Per body: [orbit_au, angle_rad, radius_px, kind_code]
/// kind_code: 0=star,1=rocky,2=gas
pub fn sol_bodies_flat() -> Vec<f32> {
    encode_bodies(&LocalSystem::sol())
}

/// Alpha Centauri local bodies as flat buffer.
pub fn ac1_bodies_flat() -> Vec<f32> {
    encode_bodies(&LocalSystem::alpha_centauri())
}

fn encode_bodies(system: &LocalSystem) -> Vec<f32> {
    let mut out = Vec::with_capacity(1 + system.bodies.len() * 4);
    out.push(system.bodies.len() as f32);
    for b in &system.bodies {
        let kind = match b.kind {
            crate::system::BodyKind::Star => 0.0,
            crate::system::BodyKind::RockyPlanet => 1.0,
            crate::system::BodyKind::GasGiant => 2.0,
        };
        out.push(b.orbit_au as f32);
        out.push(b.angle_rad as f32);
        out.push(b.radius_px);
        out.push(kind);
    }
    out
}

/// Deterministic procedural starfield. Returns flat [x,y,size,alpha,hint] per star.
pub fn starfield_flat(seed: u64, count: u32, radius_ly: f32) -> Vec<f32> {
    generate_starfield(seed, count as usize, radius_ly as f64)
}

/// Light delay in years between Earth/Sol (origin) and Alpha Centauri (4.37 ly on +X).
pub fn light_delay_sol_ac1_years() -> f64 {
    let sol = SectorPos::from_global_ly(0.0, 0.0, 0.0);
    let ac1 = SectorPos::from_global_ly(4.37, 0.0, 0.0);
    delay_years_between(sol, ac1)
}

/// Generic light delay for a distance in light-years.
pub fn light_delay_years(distance_ly: f64) -> f64 {
    delay_years_for_distance(distance_ly)
}

/// Distance in light-years between two points given as global ly coordinates.
pub fn distance_ly_between(ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64) -> f64 {
    let a = SectorPos::from_global_ly(ax, ay, az);
    let b = SectorPos::from_global_ly(bx, by, bz);
    crate::coords::distance_ly(a, b)
}

// WASM bindings (thin wrappers). Compiled only when the `wasm` feature is enabled.
#[cfg(feature = "wasm")]
mod wasm_api {
    use super::*;
    use wasm_bindgen::prelude::*;

    #[wasm_bindgen]
    pub fn get_fixed_systems_flat() -> Vec<f32> {
        super::fixed_systems_flat()
    }

    #[wasm_bindgen]
    pub fn get_sol_bodies_flat() -> Vec<f32> {
        super::sol_bodies_flat()
    }

    #[wasm_bindgen]
    pub fn get_ac1_bodies_flat() -> Vec<f32> {
        super::ac1_bodies_flat()
    }

    #[wasm_bindgen]
    pub fn get_starfield_flat(seed: u64, count: u32, radius_ly: f32) -> Vec<f32> {
        super::starfield_flat(seed, count, radius_ly)
    }

    #[wasm_bindgen]
    pub fn light_delay_sol_ac1_years() -> f64 {
        super::light_delay_sol_ac1_years()
    }

    #[wasm_bindgen]
    pub fn light_delay_years(distance_ly: f64) -> f64 {
        super::light_delay_years(distance_ly)
    }

    #[wasm_bindgen]
    pub fn distance_ly_between(ax: f64, ay: f64, az: f64, bx: f64, by: f64, bz: f64) -> f64 {
        super::distance_ly_between(ax, ay, az, bx, by, bz)
    }
}

#[cfg(feature = "wasm")]
pub use wasm_api::*;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn flat_buffers_have_expected_shape() {
        let systems = fixed_systems_flat();
        assert_eq!(systems[0] as usize, 2);
        assert_eq!(systems.len(), 1 + 2 * 6);

        let sol = sol_bodies_flat();
        assert_eq!(sol[0] as usize, 3);
        assert_eq!(sol.len(), 1 + 3 * 4);
    }
}
