// Owns the Node child and learns its port only after that child reports listening.
use std::io::{self, BufRead, BufReader};
use std::process::{Child, Command, Stdio};
use std::thread;

pub(crate) struct Server {
    child: Child,
    pub(crate) port: Option<u16>,
}

impl Server {
    pub(crate) fn start() -> io::Result<Self> {
        let mut child = server_command()?
            .args(["--env-file=.env", "src/server/server.ts"])
            .stdout(Stdio::piped())
            .spawn()?;

        let mut output = BufReader::new(child.stdout.take().expect("piped Node stdout"));
        let mut server = Self { child, port: None };
        // Probing the port alone could mistake a different server for this child.
        loop {
            let mut line = String::new();
            if output.read_line(&mut line)? == 0 {
                break;
            }
            print!("{line}");
            if let Some(port) = line
                .trim()
                .strip_prefix("Server running on http://localhost:")
            {
                server.port = port.parse().ok();
                break;
            }
        }

        thread::spawn(move || {
            let _ = io::copy(&mut output, &mut io::stdout());
        });
        Ok(server)
    }

    pub(crate) fn stop(&mut self) {
        let _ = self.child.kill();
        let _ = self.child.wait();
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
        self.stop();
    }
}
