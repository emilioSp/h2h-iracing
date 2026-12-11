// Owns the portable JSON layout; only explicit saves write window positions and scales.
use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Overlay {
    Car,
    H2h,
    Weather,
    Fuel,
    Spotter,
    Traffic,
}

impl Overlay {
    pub(crate) const ALL: [Self; 6] = [
        Self::Car,
        Self::H2h,
        Self::Weather,
        Self::Fuel,
        Self::Spotter,
        Self::Traffic,
    ];

    pub(crate) fn label(self) -> &'static str {
        match self {
            Self::Car => "car",
            Self::H2h => "h2h",
            Self::Weather => "weather",
            Self::Fuel => "fuel",
            Self::Spotter => "spotter",
            Self::Traffic => "traffic",
        }
    }

    pub(crate) fn page_path(self) -> &'static str {
        match self {
            Self::Weather => "weather-dashboard/",
            _ => self.label(),
        }
    }

    pub(crate) fn scaled_size(self, scale: Scale) -> (f64, f64) {
        let (width, height) = match self {
            Self::Spotter => (800.0, 200.0),
            Self::Traffic => (500.0, 200.0),
            _ => (800.0, 480.0),
        };
        (width * scale.factor(), height * scale.factor())
    }

    pub(crate) fn title(self) -> &'static str {
        match self {
            Self::Car => "Car Dashboard",
            Self::H2h => "H2H",
            Self::Weather => "Weather",
            Self::Fuel => "Fuel",
            Self::Spotter => "Spotter",
            Self::Traffic => "Traffic",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Deserialize, Serialize)]
pub(crate) struct Position {
    pub(crate) x: i32,
    pub(crate) y: i32,
}

#[derive(Clone, Copy, Debug, PartialEq, Deserialize, Serialize)]
#[serde(try_from = "f64")]
pub(crate) struct Scale(f64);

impl Scale {
    pub(crate) const MIN_PERCENT: u8 = 25;
    pub(crate) const MAX_PERCENT: u8 = 150;

    pub(crate) fn factor(self) -> f64 {
        self.0
    }
}

impl Default for Scale {
    fn default() -> Self {
        Self(1.0)
    }
}

impl TryFrom<f64> for Scale {
    type Error = &'static str;

    fn try_from(value: f64) -> Result<Self, Self::Error> {
        let min = f64::from(Self::MIN_PERCENT) / 100.0;
        let max = f64::from(Self::MAX_PERCENT) / 100.0;
        if (min..=max).contains(&value) {
            Ok(Self(value))
        } else {
            Err("Overlay scale is outside the supported range")
        }
    }
}

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub(crate) struct Placement {
    pub(crate) enabled: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) position: Option<Position>,
    pub(crate) scale: Scale,
}

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub(crate) struct Layout {
    car: Placement,
    h2h: Placement,
    weather: Placement,
    fuel: Placement,
    spotter: Placement,
    traffic: Placement,
}

impl Layout {
    pub(crate) fn has_enabled_overlays(&self) -> bool {
        Overlay::ALL
            .into_iter()
            .any(|overlay| self.placement(overlay).enabled)
    }

    pub(crate) fn placement(&self, overlay: Overlay) -> &Placement {
        match overlay {
            Overlay::Car => &self.car,
            Overlay::H2h => &self.h2h,
            Overlay::Weather => &self.weather,
            Overlay::Fuel => &self.fuel,
            Overlay::Spotter => &self.spotter,
            Overlay::Traffic => &self.traffic,
        }
    }

    pub(crate) fn placement_mut(&mut self, overlay: Overlay) -> &mut Placement {
        match overlay {
            Overlay::Car => &mut self.car,
            Overlay::H2h => &mut self.h2h,
            Overlay::Weather => &mut self.weather,
            Overlay::Fuel => &mut self.fuel,
            Overlay::Spotter => &mut self.spotter,
            Overlay::Traffic => &mut self.traffic,
        }
    }
}

pub(crate) struct LayoutFile {
    path: PathBuf,
    pub(crate) saved: Layout,
}

impl LayoutFile {
    pub(crate) fn beside_executable() -> io::Result<Self> {
        Self::open(std::env::current_exe()?.with_file_name("overlay-layout.json"))
    }

    fn open(path: PathBuf) -> io::Result<Self> {
        let saved = match fs::read(&path) {
            Ok(json) => serde_json::from_slice(&json)?,
            Err(error) if error.kind() == io::ErrorKind::NotFound => Layout::default(),
            Err(error) => return Err(error),
        };
        Ok(Self { path, saved })
    }

    pub(crate) fn set_enabled(&mut self, overlay: Overlay, enabled: bool) -> io::Result<()> {
        let mut next = self.saved;
        next.placement_mut(overlay).enabled = enabled;
        self.write(next)
    }

    pub(crate) fn save_geometry(
        &mut self,
        positions: impl IntoIterator<Item = (Overlay, Position)>,
        draft: Layout,
    ) -> io::Result<()> {
        let mut next = self.saved;
        for (overlay, position) in positions {
            let placement = next.placement_mut(overlay);
            placement.position = Some(position);
            placement.scale = draft.placement(overlay).scale;
        }
        self.write(next)
    }

    fn write(&mut self, next: Layout) -> io::Result<()> {
        write_json(&self.path, &next)?;
        self.saved = next;
        Ok(())
    }
}

fn write_json(path: &Path, layout: &Layout) -> io::Result<()> {
    let temporary = path.with_extension("json.tmp");
    fs::write(&temporary, serde_json::to_vec_pretty(layout)?)?;
    fs::rename(temporary, path)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::atomic::{AtomicUsize, Ordering};
    use std::time::{SystemTime, UNIX_EPOCH};

    static NEXT_DIRECTORY: AtomicUsize = AtomicUsize::new(0);

    struct TestDirectory(PathBuf);

    impl TestDirectory {
        fn new() -> Self {
            let nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos();
            let sequence = NEXT_DIRECTORY.fetch_add(1, Ordering::Relaxed);
            let path = std::env::temp_dir().join(format!(
                "h2h-layout-{}-{nanos}-{sequence}",
                std::process::id()
            ));
            fs::create_dir(&path).unwrap();
            Self(path)
        }

        fn layout_path(&self) -> PathBuf {
            self.0.join("overlay-layout.json")
        }
    }

    impl Drop for TestDirectory {
        fn drop(&mut self) {
            let _ = fs::remove_dir_all(&self.0);
        }
    }

    #[test]
    fn given_no_layout_when_opened_then_all_overlays_are_off_at_original_size() {
        let directory = TestDirectory::new();
        let layout = LayoutFile::open(directory.layout_path()).unwrap().saved;

        for overlay in Overlay::ALL {
            let placement = layout.placement(overlay);
            assert!(!placement.enabled, "{} should be off", overlay.label());
            assert_eq!(
                placement.position,
                None,
                "{} should have no position",
                overlay.label()
            );
            assert_eq!(
                placement.scale.factor(),
                1.0,
                "{} should use 100%",
                overlay.label()
            );
        }
    }

    #[test]
    fn given_a_layout_without_traffic_scale_when_opened_then_it_is_rejected() {
        let directory = TestDirectory::new();
        let path = directory.layout_path();
        fs::write(
            &path,
            r#"{
                "car": {"enabled": false, "scale": 1.0},
                "h2h": {"enabled": false, "scale": 1.0},
                "weather": {"enabled": false, "scale": 1.0},
                "fuel": {"enabled": false, "scale": 1.0},
                "spotter": {"enabled": false, "scale": 1.0},
                "traffic": {"enabled": false}
            }"#,
        )
        .unwrap();

        let error = LayoutFile::open(path).err().unwrap();

        assert!(error.to_string().contains("missing field `scale`"));
    }

    #[test]
    fn given_spotter_at_twenty_five_percent_when_sized_then_it_is_200_by_50() {
        let scale = Scale::try_from(0.25).unwrap();
        assert_eq!(Overlay::Spotter.scaled_size(scale), (200.0, 50.0));
    }

    #[test]
    fn given_traffic_is_enabled_when_its_geometry_is_saved_then_its_position_and_scale_are_restored()
     {
        let directory = TestDirectory::new();
        let path = directory.layout_path();
        let mut file = LayoutFile::open(path.clone()).unwrap();
        file.set_enabled(Overlay::Traffic, true).unwrap();
        let mut draft = file.saved;
        draft.traffic.scale = Scale(0.83);

        file.save_geometry([(Overlay::Traffic, Position { x: 50, y: 120 })], draft)
            .unwrap();

        let saved = LayoutFile::open(path).unwrap().saved;
        assert!(saved.traffic.enabled);
        assert_eq!(saved.traffic.position, Some(Position { x: 50, y: 120 }));
        assert_eq!(saved.traffic.scale, Scale(0.83));
    }

    #[test]
    fn given_saved_geometry_when_h2h_is_disabled_then_its_position_and_scale_stay_unchanged() {
        let directory = TestDirectory::new();
        let path = directory.layout_path();
        let mut file = LayoutFile::open(path.clone()).unwrap();
        file.saved.h2h = Placement {
            enabled: true,
            position: Some(Position { x: 100, y: 80 }),
            scale: Scale(0.85),
        };
        file.write(file.saved).unwrap();

        file.set_enabled(Overlay::H2h, false).unwrap();

        let saved = LayoutFile::open(path).unwrap().saved;
        assert!(!saved.h2h.enabled);
        assert_eq!(saved.h2h.position, Some(Position { x: 100, y: 80 }));
        assert_eq!(saved.h2h.scale, Scale(0.85));
    }
}
