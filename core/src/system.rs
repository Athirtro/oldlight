use crate::coords::{LocalPos, PolarPos};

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

    /// Standard normal via Box-Muller, deterministic.
    pub fn normal(&mut self) -> f64 {
        let mut u1 = self.next_f64();
        if u1 < 1e-12 {
            u1 = 1e-12;
        }
        let u2 = self.next_f64();
        (-2.0 * u1.ln()).sqrt() * (std::f64::consts::TAU * u2).cos()
    }
}

/// Master seed for the whole game. Changing this single value changes every
/// procedurally generated aspect: galaxy layout, solar system orbital angles,
/// system identities, etc.
const MASTER_SEED: u64 = 0x4f4c444c49544754; // "OLDLIGHT"

/// Sub-seed identifiers for each procedural subsystem (mirrors web/src/config.ts).
const SUB_GALAXY: u64 = 0x47414c4158595f31; // "GALAXY_1"
const SUB_SOL_SYSTEM: u64 = 0x534f4c0001; // "SOL\x00\x01"
const SUB_AC1_SYSTEM: u64 = 0x4143310001; // "AC1\x00\x01"

/// Derive a deterministic sub-seed from the master seed (mirrors web side).
fn derive_sub_seed(master: u64, sub_id: u64) -> u64 {
    let mut x = master ^ sub_id;
    x ^= x << 13;
    x ^= x >> 7;
    x ^= x << 17;
    x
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
    /// Local bodies already use a polar representation (orbit + angle).
    pub fn polar(&self) -> PolarPos {
        PolarPos::new(self.orbit_au, self.angle_rad)
    }

    pub fn position(&self) -> LocalPos {
        let (x_au, y_au) = self.polar().to_cartesian();
        LocalPos::new(x_au, y_au)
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
            seed: derive_sub_seed(MASTER_SEED, SUB_SOL_SYSTEM),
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
            seed: derive_sub_seed(MASTER_SEED, SUB_AC1_SYSTEM),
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

/// Parameters for the procedural galaxy (visual future systems/worlds).
/// Galactic Center (Sagittarius A*) is the origin (0, 0, 0).
/// The reference angular plane is the line from Galactic Center to Sol.
#[derive(Debug, Clone)]
pub struct GalaxyParams {
    pub seed: u64,
    pub count: usize,
    pub radius_ly: f64,
    pub arms: u32,
    pub pitch_deg: f64,
    pub arm_fraction: f64,
    pub arm_dispersion_ly: f64,
    pub disk_scale_length_ly: f64,
    pub core_scale_ly: f64,
    pub core_fraction: f64,
    /// Distance from Galactic Center to Sol (ly).
    pub sol_galactic_radius_ly: f64,
    /// Initial angle of Sol from Galactic Center (rad). Defines angle 0 = reference plane.
    pub sol_galactic_angle_rad: f64,
    /// Duration of one Galactic Year (time for Sol to complete one orbit around GC).
    pub galactic_year_length_years: f64,
    pub base_omega: f64,
    pub omega_falloff_radius_ly: f64,
    pub sol_ac1_distance_ly: f64,
}

impl Default for GalaxyParams {
    fn default() -> Self {
        Self {
            seed: derive_sub_seed(MASTER_SEED, SUB_GALAXY),
            count: 12_000,
            radius_ly: 500.0,
            arms: 4,
            pitch_deg: 14.0,
            arm_fraction: 0.7,
            arm_dispersion_ly: 1.5,
            disk_scale_length_ly: 120.0,
            core_scale_ly: 8.0,
            core_fraction: 0.15,
            // Sol orbits the Galactic Center at this radius; angle 0 defines the reference plane.
            sol_galactic_radius_ly: 250.0,
            sol_galactic_angle_rad: 0.0,
            // Approximate: time for Sol to complete one orbit around Galactic Center.
            galactic_year_length_years: 225_000_000.0,
            base_omega: 12.0,
            omega_falloff_radius_ly: 40.0,
            sol_ac1_distance_ly: 4.37,
        }
    }
}

/// Angular velocity at radius r from Galactic Center. Computed once per body and then kept fixed.
pub fn omega_at(r: f64, p: &GalaxyParams) -> f64 {
    p.base_omega / (1.0 + r / p.omega_falloff_radius_ly)
}

/// Convert Galactic Years to simulation years (Earth years).
pub fn galactic_years_to_sim_years(gy: f64, p: &GalaxyParams) -> f64 {
    gy * p.galactic_year_length_years
}

/// Convert simulation years (Earth years) to Galactic Years.
pub fn sim_years_to_galactic_years(sy: f64, p: &GalaxyParams) -> f64 {
    sy / p.galactic_year_length_years
}

/// Rotate a point around the Galactic Center (origin) by `angle` radians.
pub fn rotate_about_origin(x: f64, y: f64, angle: f64) -> (f64, f64) {
    let c = angle.cos();
    let s = angle.sin();
    (x * c - y * s, x * s + y * c)
}

/// Returns true if a star at (r_star, theta_star0) with angular velocity omega_star
/// will come within `ac1_dist` ly of Sol during [0, t_max] years.
/// Sol orbits Galactic Center at (sol_radius, sol_theta0) with angular velocity sol_omega.
/// Uses the analytic distance law for two bodies on circular orbits:
///   d²(t) = R² + Rs² - 2·R·Rs·cos(delta_theta0 + delta_omega·t)
/// If the relative angle completes a full turn within [0, t_max], the minimum
/// distance is |R - Rs|. Otherwise the minimum is at one of the interval ends
/// (or at the closest approach to a full turn inside the interval).
#[allow(clippy::too_many_arguments)]
fn will_approach_sol_within(
    r_star: f64,
    theta_star0: f64,
    omega_star: f64,
    t_max: f64,
    sol_radius: f64,
    sol_theta0: f64,
    sol_omega: f64,
    ac1_dist: f64,
) -> bool {
    let threshold = ac1_dist + 0.05;
    let d_r = (r_star - sol_radius).abs();

    let dw = omega_star - sol_omega;

    // Same angular velocity: distance is constant.
    if dw.abs() < 1e-12 {
        return d_r <= threshold;
    }

    // If the relative angle completes a full turn within [0, t_max],
    // the stars will align (cos = 1) and d_min = |R - Rs|.
    let t_align = (2.0 * std::f64::consts::PI) / dw.abs();
    if t_max >= t_align {
        return d_r <= threshold;
    }

    // No full alignment in the window. Check interval ends.
    let d_theta0 = theta_star0 - sol_theta0;
    let d_theta_end = d_theta0 + dw * t_max;

    let cos0 = d_theta0.cos();
    let cos_t = d_theta_end.cos();
    let d0 = (r_star * r_star + sol_radius * sol_radius - 2.0 * r_star * sol_radius * cos0).sqrt();
    let d_t =
        (r_star * r_star + sol_radius * sol_radius - 2.0 * r_star * sol_radius * cos_t).sqrt();
    if d0 <= threshold || d_t <= threshold {
        return true;
    }

    // Check if the relative-angle path crosses 0 (mod 2π) inside the window.
    let two_pi = 2.0 * std::f64::consts::PI;
    let a = ((d_theta0 % two_pi) + two_pi) % two_pi;
    let b = ((d_theta_end % two_pi) + two_pi) % two_pi;

    if dw > 0.0 {
        // Angle increases. Crosses 0 if we wrap past 2π.
        if a > b {
            return true;
        }
    } else {
        // Angle decreases. Crosses 0 if we wrap past 0 downward.
        if a < b {
            return true;
        }
    }

    false
}

/// Generate the galaxy using logarithmic spiral arms as the primary structure,
/// plus a smooth exponential disk and a dense core. All positions are relative
/// to the Galactic Center (origin). No hard zones or rejection sampling rings.
/// Output layout per star (5 f32): [x_ly, y_ly, size, alpha, omega].
pub fn generate_galaxy(p: &GalaxyParams) -> Vec<f32> {
    // p.seed is already a master-derived sub-seed; no extra XOR needed.
    let mut rng = Rng::new(p.seed);
    let mut out: Vec<f32> = Vec::with_capacity(p.count * 5);

    let m = p.arms.max(1) as usize;
    let pitch_rad = p.pitch_deg * std::f64::consts::PI / 180.0;
    let tan_pitch = pitch_rad.tan();

    // Sol's position relative to Galactic Center defines the reference plane (angle 0).
    let sol_radius = p.sol_galactic_radius_ly;
    // Mirror the worker's f32 storage so all rigidly rotating bodies use the
    // exact same angular velocity as Sol and AC-1.
    let sol_omega = (omega_at(sol_radius, p) as f32) as f64;

    // Precompute arm base angles.
    let mut arm_base_angles = Vec::with_capacity(m);
    for k in 0..m {
        arm_base_angles.push(2.0 * std::f64::consts::PI * k as f64 / m as f64);
    }

    let mut accepted = 0usize;
    let mut attempts = 0usize;
    let max_attempts = p.count.saturating_mul(10); // much less waste; we place stars directly

    // Guarantee AC-1 stays the closest system to Sol for at least 10,000 sim years.
    let ac1_guard_years = 10_000.0;

    while accepted < p.count && attempts < max_attempts {
        attempts += 1;

        // Decide component: core / arm / smooth disk.
        let u_comp = rng.next_f64();
        let mut r: f64;
        let theta: f64;
        let mut on_arm = false;

        if u_comp < p.core_fraction {
            // Dense core: exponential with scale p.core_scale_ly.
            let u = rng.next_f64();
            r = -p.core_scale_ly * (1.0 - u + 1e-12).ln();
            r = r.min(p.core_scale_ly * 4.0);
            theta = rng.next_f64() * std::f64::consts::TAU;
        } else if u_comp < p.core_fraction + p.arm_fraction * (1.0 - p.core_fraction) {
            // Spiral arm: sample along logarithmic spirals.
            on_arm = true;
            let arm_idx = (rng.next_f64() * m as f64).floor() as usize;
            let arm_base = arm_base_angles[arm_idx];

            // Sample radius with exponential disk profile.
            let u = rng.next_f64();
            r = -p.disk_scale_length_ly * (1.0 - u + 1e-12).ln();
            r = r.min(p.radius_ly * 0.95);

            // Logarithmic spiral: theta = armBase + (r / r0) * cot(pitch) + noise
            let spiral = (r / p.disk_scale_length_ly) * (1.0 / tan_pitch);
            let noise_r = rng.normal() * p.arm_dispersion_ly;
            let noise_t = rng.normal() * (p.arm_dispersion_ly / r.max(0.1));
            theta = arm_base + spiral + noise_t;

            // Small radial scatter along the arm.
            r += noise_r;
            if r < 0.0 {
                r = 0.0;
            }
            if r > p.radius_ly {
                r = p.radius_ly;
            }
        } else {
            // Smooth exponential disk.
            let u = rng.next_f64();
            r = -p.disk_scale_length_ly * (1.0 - u + 1e-12).ln();
            r = r.min(p.radius_ly * 0.95);
            theta = rng.next_f64() * std::f64::consts::TAU;
        }

        // Polar -> Cartesian relative to Galactic Center (origin).
        let polar = PolarPos::new(r, theta);
        let (rel_x, rel_y) = polar.to_cartesian();
        let x = rel_x; // center is (0,0)
        let y = rel_y;

        // Bodies near Sol's galactic radius share Sol's omega: the local group
        // rotates rigidly around the Galactic Center and AC-1 stays the nearest.
        let omega = if (r - sol_radius).abs() <= 30.0 { sol_omega } else { omega_at(r, p) };

        // Guarantee AC-1 remains the closest system to Sol for at least 10,000 years.
        if will_approach_sol_within(
            r,
            theta,
            omega,
            ac1_guard_years,
            sol_radius,
            p.sol_galactic_angle_rad,
            sol_omega,
            p.sol_ac1_distance_ly,
        ) {
            continue;
        }

        let rn = (r / p.radius_ly).min(1.0);
        // Core boost for visual brightness.
        let core_boost = (-rn * 3.2).exp();
        // Arm stars are slightly brighter.
        let arm_boost = if on_arm { 0.15 } else { 0.0 };
        let size = (0.5 + core_boost * 1.8 + arm_boost + rng.next_f64() * 0.5).min(2.8) as f32;
        let alpha =
            (0.15 + core_boost * 0.6 + arm_boost * 0.3 + (1.0 - rn) * 0.1 + rng.next_f64() * 0.08)
                .clamp(0.1, 0.95) as f32;

        out.push(x as f32);
        out.push(y as f32);
        out.push(size);
        out.push(alpha);
        out.push(omega as f32);
        accepted += 1;
    }

    out
}

/// Backwards-compatible wrapper using the default galaxy parameters.
pub fn generate_starfield(seed: u64, count: usize, radius_ly: f64) -> Vec<f32> {
    let params = GalaxyParams { seed, count, radius_ly, ..GalaxyParams::default() };
    generate_galaxy(&params)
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
    fn galaxy_deterministic() {
        let p = GalaxyParams { count: 128, ..GalaxyParams::default() };
        let a = generate_galaxy(&p);
        let b = generate_galaxy(&p);
        assert_eq!(a, b);
        assert_eq!(a.len(), 128 * 5);
    }

    #[test]
    fn ac1_is_closest_to_sol_in_generated_field() {
        let p = GalaxyParams { count: 512, ..GalaxyParams::default() };
        let field = generate_galaxy(&p);
        let sol_radius = p.sol_galactic_radius_ly;
        let sol_omega = (omega_at(sol_radius, &p) as f32) as f64;
        let ac1_dist = p.sol_ac1_distance_ly;
        for chunk in field.as_chunks::<5>().0 {
            let x = chunk[0] as f64;
            let y = chunk[1] as f64;
            let r = x.hypot(y);
            let theta = y.atan2(x);
            let omega = chunk[4] as f64;
            assert!(
                !will_approach_sol_within(
                    r,
                    theta,
                    omega,
                    10_000.0,
                    sol_radius,
                    p.sol_galactic_angle_rad,
                    sol_omega,
                    ac1_dist,
                ),
                "generated body will approach Sol closer than AC-1 within 10,000 years"
            );
        }
    }

    #[test]
    fn ac1_stays_closest_while_galaxy_rotates() {
        let p = GalaxyParams { count: 512, ..GalaxyParams::default() };
        let field = generate_galaxy(&p);
        let sol_radius = p.sol_galactic_radius_ly;
        let sol_omega = (omega_at(sol_radius, &p) as f32) as f64;

        for t in [0.0, 100.0, 1000.0, 10_000.0] {
            let angle = sol_omega * t;
            let (sol_x, sol_y) = rotate_about_origin(
                sol_radius * p.sol_galactic_angle_rad.cos(),
                sol_radius * p.sol_galactic_angle_rad.sin(),
                angle,
            );
            let ac1_base_x = sol_radius + p.sol_ac1_distance_ly;
            let ac1_base_y = 0.0;
            let (ac_x, ac_y) = rotate_about_origin(ac1_base_x, ac1_base_y, angle);
            let ac_dist = (ac_x - sol_x).hypot(ac_y - sol_y);
            assert!((ac_dist - p.sol_ac1_distance_ly).abs() < 1e-4);

            for chunk in field.as_chunks::<5>().0 {
                let (x, y) =
                    rotate_about_origin(chunk[0] as f64, chunk[1] as f64, (chunk[4] as f64) * t);
                let d = (x - sol_x).hypot(y - sol_y);
                assert!(d >= p.sol_ac1_distance_ly, "body overtook AC-1 at t={t}: {d}");
            }
        }
    }
}
