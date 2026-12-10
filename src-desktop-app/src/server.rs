// Owns the Node child and learns its port only after that child reports listening.
use std::io::{self, BufRead, BufReader};
use std::path::Path;
use std::process::{Child, Command, Stdio};
use std::thread;

pub(crate) struct Server {
    child: Child,
    pub(crate) port: Option<u16>,
}

impl Server {
    pub(crate) fn start() -> io::Result<Self> {
        let repository = Path::new(env!("CARGO_MANIFEST_DIR")).join("..");
        let mut child = Command::new("node")
            .args(["--env-file=.env", "src/server/server.ts"])
            .current_dir(repository)
            .env("DATA_MODE", "mock")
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

impl Drop for Server {
    fn drop(&mut self) {
        self.stop();
    }
}
