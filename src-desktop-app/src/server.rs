// Owns the Node child and learns its port only after that child reports listening.
mod crash_log;

use crash_log::CrashLog;
use std::io;
use std::process::{Child, Command};
use std::sync::{Mutex, mpsc};
use std::thread;
use std::time::Duration;

#[derive(Default)]
pub(crate) enum Server {
    #[default]
    Pending,
    Running(Child, Option<thread::JoinHandle<CrashLog>>),
    Stopped,
}

impl Server {
    pub(crate) fn monitor(server: &Mutex<Self>, report_port: impl Fn(Option<u16>)) {
        let ready = match server.lock().expect("desktop server").start() {
            Ok(ready) => ready,
            Err(error) => {
                eprintln!("Could not start telemetry reader: {error}");
                return;
            }
        };
        let mut listening = false;
        while server.lock().expect("desktop server").is_running() {
            if !listening && let Ok(port) = ready.try_recv() {
                listening = true;
                report_port(Some(port));
            }
            thread::sleep(Duration::from_secs(1));
        }
        if listening {
            report_port(None);
        }
    }

    fn start(&mut self) -> io::Result<mpsc::Receiver<u16>> {
        let (ready, readiness) = mpsc::channel();
        if !matches!(self, Self::Pending) {
            return Ok(readiness);
        }
        *self = Self::Stopped;
        let mut command = server_command()?;
        if tauri::is_dev() {
            command.env("NODE_ENV", "development");
        }
        command.args(["--env-file=.env", "src/server/server.ts"]);
        self.launch(command, ready)?;
        Ok(readiness)
    }

    fn launch(&mut self, mut command: Command, ready: mpsc::Sender<u16>) -> io::Result<()> {
        // One pipe preserves the order of writes and needs only one blocking reader.
        let (output, writer) = io::pipe()?;
        let child = command.stdout(writer.try_clone()?).stderr(writer).spawn()?;
        let log = thread::spawn(move || CrashLog::capture(output, ready));
        *self = Self::Running(child, Some(log));
        Ok(())
    }

    fn is_running(&mut self) -> bool {
        if let Self::Running(child, log) = self {
            match child.try_wait() {
                Ok(None) => return true,
                Ok(Some(status)) => {
                    // Drain the final stack trace before writing the report.
                    if !status.success()
                        && let Some(reader) = log.take()
                        && let Ok(output) = reader.join()
                        && let Err(error) = output.save(status)
                    {
                        eprintln!("Could not save telemetry reader crash log: {error}");
                    }
                    *self = Self::Stopped;
                }
                Err(error) => {
                    eprintln!("Could not check telemetry reader: {error}");
                    self.stop();
                }
            }
        }
        false
    }

    pub(crate) fn stop(&mut self) {
        *self = Self::Stopped;
    }
}

#[cfg(windows)]
fn server_command() -> io::Result<Command> {
    use std::os::windows::process::CommandExt;

    const CREATE_NO_WINDOW: u32 = 0x08000000;
    let executable = std::env::current_exe()?;
    let distribution = executable
        .parent()
        .ok_or_else(|| io::Error::other("desktop executable has no parent directory"))?;
    let mut command = Command::new(distribution.join("node.exe"));
    command.creation_flags(CREATE_NO_WINDOW);
    command.current_dir(distribution).env("DATA_MODE", "live");
    Ok(command)
}

#[cfg(not(windows))]
fn server_command() -> io::Result<Command> {
    let repository = std::path::Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
    let mut command = Command::new("node");
    command.current_dir(repository).env("DATA_MODE", "mock");
    Ok(command)
}

impl Drop for Server {
    fn drop(&mut self) {
        if let Self::Running(child, _) = self {
            let _ = child.kill();
            let _ = child.wait();
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn given_shutdown_before_launch_when_start_is_called_then_no_child_is_spawned() {
        let mut server = Server::default();
        server.stop();

        let readiness = server.start().unwrap();

        assert!(matches!(
            readiness.try_recv(),
            Err(mpsc::TryRecvError::Disconnected)
        ));
    }
}
