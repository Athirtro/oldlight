use crate::coords::LocalPos;

/// A simple deterministic PRNG (xorshift64*). No OS dependencies.
#[derive(Debug, Clone)]
pub struct Rng {
    state: u64,
}

impl Rng {
    pub fn new(seed: u64) -> Self {
        // Avoid the zero lock-up state.
        Self { state: if seed == 0 { 0x9E3779B97F4A7C15 } else { seed } }
    }

    pub fn next_u64(&mut self) -> u64 {
        let mut x = self.state;
        x ^= x >> 12;
        x ^= x << 25;
        x ^= x >> 27;
        self.state = x;
        x.wrapping_mul(0x2545F4914F6CDD1D)
    }

    /// Float in [0, 1).
    pub fn next_f64(&mut self) -> f64 {
        // Use the top 53 bits for a uniform f64 in [0,1).
        let v = self.next_u64() >> 11;
        (v as f64) / ((1u64 << 53) as f64)
    }

    /// Float in [min, max).
    pub fn range_f64(&mut self, min: f64, max: f64) -> f64 {
        min + (max - min) * self.next_f64()
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum BodyKind {
    Star,
    RockyPlanet,
    GasGiant,
}

#[derive(Debug, Clone, PartialEq)]
pub struct Body {
    pub name: String,
    pub kind: BodyKind,
    /// Orbital radius in AU from the system origin (star). 0 for the star.
    pub orbit_au: f64,
    /// Initial angle in radians (used for a static prototype position).
    pub angle_rad: f64,
    /// Display radius hint in pixels at 1:1 zoom (renderer can scale).
    pub radius_px: f32,
}

impl Body {
    pub fn position(&self) -> LocalPos {
        if self.orbit_au == 0.0 {
            return LocalPos::new(0.0, 0.0);
        }
        LocalPos::new(self.orbit_au * self.angle_rad.cos(), self.orbit_au * self.angle_rad.sin())
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct LocalSystem {
    pub name: String,
    pub seed: u64,
    pub bodies: Vec<Body>,
}

impl LocalSystem {
    /// Deterministic Sol system used by the prototype.
    /// Includes the Sun and a pair of planets with orbits in AU (Earth + Mars).
    pub fn sol() -> Self {
        Self {
            name: "Sol".to_string(),
            seed: 0x0053_4F4C_0001,
            bodies: vec![
                Body {
                    name: "Sol".to_string(),
                    kind: BodyKind::Star,
                    orbit_au: 0.0,
                    angle_rad: 0.0,
                    radius_px: 10.0,
                },
                Body {
                    name: "Tierra".to_string(),
                    kind: BodyKind::RockyPlanet,
                    orbit_au: 1.0,
                    angle_rad: 0.7,
                    radius_px: 4.0,
                },
                Body {
                    name: "Marte".to_string(),
                    kind: BodyKind::RockyPlanet,
                    orbit_au: 1.524,
                    angle_rad: 2.1,
                    radius_px: 3.2,
                },
            ],
        }
    }

    /// A minimal Alpha Centauri local system placeholder (fixed identity, deterministic).
    pub fn alpha_centauri() -> Self {
        Self {
            name: "Alpha Centauri (AC-1)".to_string(),
            seed: 0x0041_4331_0001,
            bodies: vec![
                Body {
                    name: "Alpha Centauri A".to_string(),
                    kind: BodyKind::Star,
                    orbit_au: 0.0,
                    angle_rad: 0.0,
                    radius_px: 9.0,
                },
                Body {
                    name: "AC-1b".to_string(),
                    kind: BodyKind::RockyPlanet,
                    orbit_au: 1.2,
                    angle_rad: 1.0,
                    radius_px: 3.8,
                },
            ],
        }
    }
}

/// A deterministic procedural background starfield for the galaxy/sector view.
/// Returns flat [x_ly, y_ly, size, alpha, seed_hint] per star.
pub fn generate_starfield(seed: u64, count: usize, radius_ly: f64) -> Vec<f32> {
    let mut rng = Rng::new(seed ^ 0x535441525F464C44); // "STAR_FLD"
    let mut out = Vec::with_capacity(count * 5);
    for _ in 0..count {
        // Uniform-ish disk via sqrt(radius) for area uniformity.
        let u = rng.next_f64();
        let r = radius_ly * u.sqrt();
        let theta = rng.range_f64(0.0, std::f64::consts::TAU);
        let x = r * theta.cos();
        let y = r * theta.sin();
        let size = rng.range_f64(0.4, 1.8) as f32;
        let alpha = rng.range_f64(0.25, 0.95) as f32;
        let hint = (rng.next_u64() & 0xFFFF_FFFF) as f32;
        out.push(x as f32);
        out.push(y as f32);
        out.push(size);
        out.push(alpha);
        out.push(hint);
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn rng_deterministic() {
        let mut a = Rng::new(42);
        let mut b = Rng::new(42);
        for _ in 0..100 {
            assert_eq!(a.next_u64(), b.next_u64());
        }
    }

    #[test]
    fn starfield_deterministic() {
        let a = generate_starfield(123, 128, 50.0);
        let b = generate_starfield(123, 128, 50.0);
        assert_eq!(a, b);
        assert_eq!(a.len(), 128 * 5);
    }
}
