// Owns the Node child and learns its port only after that child reports listening.
use std::io::{self, BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::sync::{Mutex, mpsc};
use std::thread;
use std::time::Duration;

#[derive(Default)]
pub(crate) enum Server {
    #[default]
    Pending,
    Running(Child),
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
        let mut child = command
            .args(["--env-file=.env", "src/server/server.ts"])
            .stdout(Stdio::piped())
            .spawn()?;
        let mut output = BufReader::new(child.stdout.take().expect("piped Node stdout"));
        *self = Self::Running(child);

        // Read readiness from this child's stdout, never from another listener on the port.
        thread::spawn(move || {
            let mut line = String::new();
            while let Ok(1..) = output.read_line(&mut line) {
                print!("{line}");
                if let Some(port) = line
                    .trim()
                    .strip_prefix("Server running on http://localhost:")
                    .and_then(|port| port.parse::<u16>().ok())
                    .filter(|&port| port != 0)
                {
                    let _ = ready.send(port);
                    break;
                }
                line.clear();
            }
            let _ = io::copy(&mut output, &mut io::stdout());
        });
        Ok(readiness)
    }

    fn is_running(&mut self) -> bool {
        if let Self::Running(child) = self {
            match child.try_wait() {
                Ok(None) => return true,
                Ok(Some(_)) => *self = Self::Stopped,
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
    let executable = std::env::current_exe()?;
    let distribution = executable
        .parent()
        .ok_or_else(|| io::Error::other("desktop executable has no parent directory"))?;
    let mut command = Command::new(distribution.join("node.exe"));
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
        if let Self::Running(child) = self {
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
