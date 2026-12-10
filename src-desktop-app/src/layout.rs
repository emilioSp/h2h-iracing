// Owns the portable JSON layout; only explicit saves write window positions.
use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "lowercase")]
pub(crate) enum Overlay {
    Car,
    H2h,
}

impl Overlay {
    pub(crate) const ALL: [Self; 2] = [Self::Car, Self::H2h];

    pub(crate) fn label(self) -> &'static str {
        match self {
            Self::Car => "car",
            Self::H2h => "h2h",
        }
    }

    pub(crate) fn title(self) -> &'static str {
        match self {
            Self::Car => "Car Dashboard",
            Self::H2h => "H2H",
        }
    }
}

#[derive(Clone, Copy, Debug, PartialEq, Deserialize, Serialize)]
pub(crate) struct Position {
    pub(crate) x: i32,
    pub(crate) y: i32,
}

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub(crate) struct Placement {
    pub(crate) enabled: bool,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub(crate) position: Option<Position>,
}

#[derive(Clone, Copy, Default, Deserialize, Serialize)]
pub(crate) struct Layout {
    pub(crate) car: Placement,
    pub(crate) h2h: Placement,
}

impl Layout {
    pub(crate) fn placement(&self, overlay: Overlay) -> &Placement {
        match overlay {
            Overlay::Car => &self.car,
            Overlay::H2h => &self.h2h,
        }
    }

    pub(crate) fn placement_mut(&mut self, overlay: Overlay) -> &mut Placement {
        match overlay {
            Overlay::Car => &mut self.car,
            Overlay::H2h => &mut self.h2h,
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

    pub(crate) fn save_positions(
        &mut self,
        positions: impl IntoIterator<Item = (Overlay, Position)>,
    ) -> io::Result<()> {
        let mut next = self.saved;
        for (overlay, position) in positions {
            next.placement_mut(overlay).position = Some(position);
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
    fn given_no_layout_when_opened_then_both_overlays_are_off_without_positions() {
        let directory = TestDirectory::new();
        let layout = LayoutFile::open(directory.layout_path()).unwrap().saved;
        assert!(!layout.car.enabled && !layout.h2h.enabled);
        assert!(layout.car.position.is_none() && layout.h2h.position.is_none());
    }

    #[test]
    fn given_h2h_at_100_80_when_saved_at_350_220_then_the_file_reopens_at_350_220() {
        let directory = TestDirectory::new();
        let path = directory.layout_path();
        fs::write(
            &path,
            r#"{"car":{"enabled":false},"h2h":{"enabled":true,"position":{"x":100,"y":80}}}"#,
        )
        .unwrap();
        let mut file = LayoutFile::open(path.clone()).unwrap();

        file.save_positions([(Overlay::H2h, Position { x: 350, y: 220 })])
            .unwrap();

        let saved = LayoutFile::open(path).unwrap().saved;
        assert_eq!(saved.h2h.position, Some(Position { x: 350, y: 220 }));
        assert!(saved.h2h.enabled);
        assert!(saved.car.position.is_none());
    }

    #[test]
    fn given_saved_positions_when_toggles_change_then_flags_persist_without_moving_overlays() {
        let directory = TestDirectory::new();
        let path = directory.layout_path();
        fs::write(
            &path,
            r#"{"car":{"enabled":false},"h2h":{"enabled":true,"position":{"x":100,"y":80}}}"#,
        )
        .unwrap();
        let mut file = LayoutFile::open(path.clone()).unwrap();

        file.set_enabled(Overlay::H2h, false).unwrap();
        assert!(!LayoutFile::open(path.clone()).unwrap().saved.h2h.enabled);

        file.set_enabled(Overlay::Car, true).unwrap();
        let saved = LayoutFile::open(path).unwrap().saved;
        assert!(saved.car.enabled);
        assert_eq!(saved.h2h.position, Some(Position { x: 100, y: 80 }));
        assert!(saved.car.position.is_none());
    }
}
