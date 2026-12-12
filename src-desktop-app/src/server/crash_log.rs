// Keeps the telemetry reader's latest output in memory for unexpected exits.
use std::collections::VecDeque;
use std::io::{self, BufRead, BufReader, Read, Write};
use std::process::ExitStatus;
use std::sync::mpsc::Sender;

const LOG_BYTES: usize = 64 * 1024;

pub(crate) struct CrashLog(VecDeque<u8>);

impl CrashLog {
    pub(super) fn capture(output: impl Read, ready: Sender<u16>) -> Self {
        let mut reader = BufReader::new(output);
        let mut log = Self(VecDeque::with_capacity(LOG_BYTES));
        let mut line = Vec::new();
        let mut listening = false;
        // Bound each read even when the child emits a long line without a newline.
        while let Ok(1..) = reader.by_ref().take(8192).read_until(b'\n', &mut line) {
            if cfg!(all(debug_assertions, not(test))) {
                let _ = io::stdout().write_all(&line);
            }
            log.append(&line);
            if !listening
                && let Ok(text) = std::str::from_utf8(&line)
                && let Some(port) = text
                    .trim()
                    .strip_prefix("Server running on http://localhost:")
                    .and_then(|port| port.parse::<u16>().ok())
                    .filter(|&port| port != 0)
            {
                let _ = ready.send(port);
                listening = true;
            }
            line.clear();
        }
        log
    }

    fn append(&mut self, bytes: &[u8]) {
        let overflow = (self.0.len() + bytes.len()).saturating_sub(LOG_BYTES);
        self.0.drain(..overflow);
        self.0.extend(bytes);
    }

    pub(super) fn save(mut self, status: ExitStatus) -> io::Result<()> {
        let path = std::env::current_exe()?.with_file_name(format!("{}_crash.txt", timestamp()));
        let mut file = std::fs::File::create_new(path)?;
        writeln!(file, "Node.js: {status}")?;
        file.write_all(self.0.make_contiguous())
    }
}

#[cfg(windows)]
fn timestamp() -> String {
    #[link(name = "kernel32")]
    unsafe extern "system" {
        fn GetLocalTime(time: *mut [u16; 8]);
    }
    let mut time = [0; 8];
    // SAFETY: Windows SYSTEMTIME consists of eight consecutive WORD fields.
    unsafe { GetLocalTime(&mut time) };
    let [year, month, _, day, hour, minute, second, _] = time;
    format!("{year:04}-{month:02}-{day:02}_{hour:02}-{minute:02}-{second:02}")
}

#[cfg(not(windows))]
fn timestamp() -> String {
    std::time::UNIX_EPOCH
        .elapsed()
        .unwrap_or_default()
        .as_secs()
        .to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::sync::mpsc;

    #[test]
    fn given_a_full_log_when_more_output_arrives_then_only_the_oldest_bytes_are_lost() {
        let mut log = CrashLog(VecDeque::from(vec![b'x'; LOG_BYTES]));
        log.append(b"error");
        assert_eq!(log.0.len(), LOG_BYTES);
        assert!(log.0.make_contiguous().ends_with(b"xerror"));
    }

    #[test]
    fn given_a_ready_reader_when_it_fails_then_the_port_and_final_error_are_captured() {
        let (ready, port) = mpsc::channel();
        let output = b"Server running on http://localhost:3000\r\nError: connection lost";
        let mut log = CrashLog::capture(&output[..], ready);
        assert_eq!(port.try_recv().unwrap(), 3000);
        assert_eq!(log.0.make_contiguous(), output);
    }
}
