//! Microphone recording for speaking practice (cpal: CoreAudio, WASAPI, ALSA).
//!
//! The stream lives on its own thread (it isn't `Send` everywhere). Samples are mixed to mono and
//! kept in memory; `rec_stop` trims the silence around the speech and returns a WAV, and keeps the
//! recording for `asr_transcribe`. Nothing is written to disk.
//!
//! Testing without a microphone: set LINGUARDEN_FAKE_MIC=/path/to/file.wav and that file is
//! "recorded" instead.

use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
use cpal::{FromSample, Sample, SampleFormat, SizedSample};
use std::sync::mpsc;
use std::sync::{Arc, Mutex};
use std::thread::JoinHandle;
use std::time::{Duration, Instant};
use tauri::{AppHandle, Emitter};

/// Longest recording; the stream stops by itself after this.
pub const MAX_SECONDS: u64 = 30;

#[derive(Clone, Default)]
pub struct Recording {
    pub samples: Vec<f32>,
    pub rate: u32,
}

#[cfg(test)]
impl Recording {
    pub fn seconds(&self) -> f32 {
        if self.rate == 0 { 0.0 } else { self.samples.len() as f32 / self.rate as f32 }
    }
}

struct Active {
    stop: mpsc::Sender<()>,
    join: JoinHandle<Result<Recording, String>>,
}

static ACTIVE: Mutex<Option<Active>> = Mutex::new(None);
static LAST: Mutex<Option<Recording>> = Mutex::new(None);

pub fn last() -> Option<Recording> {
    LAST.lock().unwrap_or_else(|e| e.into_inner()).clone()
}

fn rms(x: &[f32]) -> f32 {
    if x.is_empty() { 0.0 } else { (x.iter().map(|v| v * v).sum::<f32>() / x.len() as f32).sqrt() }
}

/// Cuts the silence before and after the speech, keeping a short margin. `None` if nothing was heard.
pub fn trim(r: &Recording) -> Option<Recording> {
    let frame = (r.rate as usize / 50).max(1); // 20 ms
    let levels: Vec<f32> = r.samples.chunks(frame).map(rms).collect();
    let peak = levels.iter().cloned().fold(0.0, f32::max);
    if peak < 0.004 {
        return None;
    }
    let gate = (peak * 0.08).max(0.003);
    let first = levels.iter().position(|&l| l > gate)?;
    let last = levels.iter().rposition(|&l| l > gate)?;
    let pad = 10; // 200 ms
    let a = first.saturating_sub(pad) * frame;
    let b = ((last + 1 + pad) * frame).min(r.samples.len());
    Some(Recording { samples: r.samples[a..b].to_vec(), rate: r.rate })
}

fn push_mono<T>(data: &[T], channels: usize, buf: &Mutex<Vec<f32>>, cap: usize)
where
    T: Sample,
    f32: FromSample<T>,
{
    let mut b = buf.lock().unwrap_or_else(|e| e.into_inner());
    for frame in data.chunks(channels.max(1)) {
        if b.len() >= cap {
            return;
        }
        b.push(frame.iter().map(|s| f32::from_sample(*s)).sum::<f32>() / frame.len() as f32);
    }
}

fn build<T>(device: &cpal::Device, config: cpal::StreamConfig, buf: Arc<Mutex<Vec<f32>>>, cap: usize) -> Result<cpal::Stream, String>
where
    T: SizedSample,
    f32: FromSample<T>,
{
    let channels = config.channels as usize;
    device
        .build_input_stream::<T, _, _>(config, move |data: &[T], _: &_| push_mono(data, channels, &buf, cap), |e| eprintln!("microphone: {e}"), None)
        .map_err(|e| e.to_string())
}

fn mic_error(e: impl std::fmt::Display) -> String {
    let m = e.to_string();
    if m.to_lowercase().contains("permission") || m.to_lowercase().contains("denied") {
        "microphone access was denied".into()
    } else {
        format!("could not open the microphone: {m}")
    }
}

/// Records until `stop` fires or MAX_SECONDS pass; sends a level (0–1) about 10 times a second.
fn record(app: AppHandle, stop: mpsc::Receiver<()>, ready: mpsc::Sender<Result<(), String>>) -> Result<Recording, String> {
    let buf = Arc::new(Mutex::new(Vec::<f32>::new()));
    let (rate, _stream) = if let Ok(fake) = std::env::var("LINGUARDEN_FAKE_MIC") {
        let w = sherpa_onnx::Wave::read(&fake).ok_or("fake microphone file not readable")?;
        buf.lock().unwrap().extend_from_slice(w.samples());
        (w.sample_rate() as u32, None)
    } else {
        let host = cpal::default_host();
        let device = match host.default_input_device() {
            Some(d) => d,
            None => {
                let e = "no microphone found".to_string();
                let _ = ready.send(Err(e.clone()));
                return Err(e);
            }
        };
        let opened = device.default_input_config().map_err(mic_error).and_then(|sc| {
            let rate = sc.sample_rate();
            let cap = rate as usize * MAX_SECONDS as usize;
            let cfg = sc.config();
            let stream = match sc.sample_format() {
                SampleFormat::F32 => build::<f32>(&device, cfg, buf.clone(), cap),
                SampleFormat::I16 => build::<i16>(&device, cfg, buf.clone(), cap),
                SampleFormat::I32 => build::<i32>(&device, cfg, buf.clone(), cap),
                SampleFormat::U16 => build::<u16>(&device, cfg, buf.clone(), cap),
                SampleFormat::I8 => build::<i8>(&device, cfg, buf.clone(), cap),
                f => Err(format!("unsupported microphone format {f}")),
            }
            .map_err(mic_error)?;
            stream.play().map_err(mic_error)?;
            Ok((rate, stream))
        });
        match opened {
            Ok((rate, stream)) => (rate, Some(stream)),
            Err(e) => {
                let _ = ready.send(Err(e.clone()));
                return Err(e);
            }
        }
    };
    let _ = ready.send(Ok(()));
    let start = Instant::now();
    let mut seen = 0;
    loop {
        match stop.recv_timeout(Duration::from_millis(100)) {
            Ok(()) | Err(mpsc::RecvTimeoutError::Disconnected) => break,
            Err(mpsc::RecvTimeoutError::Timeout) => {}
        }
        let level = {
            let b = buf.lock().unwrap_or_else(|e| e.into_inner());
            let l = rms(&b[seen.min(b.len())..]);
            seen = b.len();
            l
        };
        // a rough loudness for the meter: speech is around 0.05–0.3 RMS
        let _ = app.emit("rec-level", (level * 4.0).sqrt().min(1.0));
        if start.elapsed() >= Duration::from_secs(MAX_SECONDS) {
            let _ = app.emit("rec-limit", ());
            // wait for rec_stop so the recording is handed over in the usual way
            let _ = stop.recv();
            break;
        }
    }
    drop(_stream);
    let samples = std::mem::take(&mut *buf.lock().unwrap_or_else(|e| e.into_inner()));
    Ok(Recording { samples, rate })
}

#[tauri::command]
pub fn rec_start(app: AppHandle) -> Result<(), String> {
    let mut active = ACTIVE.lock().unwrap_or_else(|e| e.into_inner());
    if let Some(a) = active.take() {
        let _ = a.stop.send(());
        let _ = a.join.join();
    }
    let (stop_tx, stop_rx) = mpsc::channel();
    let (ready_tx, ready_rx) = mpsc::channel();
    let join = std::thread::spawn(move || record(app, stop_rx, ready_tx));
    match ready_rx.recv_timeout(Duration::from_secs(10)) {
        Ok(Ok(())) => {
            *active = Some(Active { stop: stop_tx, join });
            Ok(())
        }
        Ok(Err(e)) => Err(e),
        Err(_) => {
            let _ = stop_tx.send(());
            Err("the microphone did not start".into())
        }
    }
}

/// Stops recording and returns the speech as a WAV (silence trimmed).
#[tauri::command]
pub fn rec_stop() -> Result<tauri::ipc::Response, String> {
    let a = ACTIVE.lock().unwrap_or_else(|e| e.into_inner()).take().ok_or("not recording")?;
    let _ = a.stop.send(());
    let rec = a.join.join().map_err(|_| "recording failed".to_string())??;
    let speech = trim(&rec).ok_or("I didn't hear anything. Check that the right microphone is selected and try again.")?;
    let bytes = crate::voice::wav(&speech.samples, speech.rate);
    *LAST.lock().unwrap_or_else(|e| e.into_inner()) = Some(speech);
    Ok(tauri::ipc::Response::new(bytes))
}

/// Stops recording and throws it away.
#[tauri::command]
pub fn rec_cancel() {
    if let Some(a) = ACTIVE.lock().unwrap_or_else(|e| e.into_inner()).take() {
        let _ = a.stop.send(());
        let _ = a.join.join();
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trims_silence_and_rejects_quiet_recordings() {
        let rate = 16000;
        let mut s = vec![0.0f32; rate]; // 1 s silence
        s.extend((0..rate / 2).map(|i| (i as f32 * 0.05).sin() * 0.3)); // 0.5 s "speech"
        s.extend(vec![0.0f32; rate]);
        let t = trim(&Recording { samples: s, rate: rate as u32 }).unwrap();
        // speech plus about 200 ms on each side
        assert!((0.85..0.95).contains(&t.seconds()), "{}", t.seconds());
        assert!(trim(&Recording { samples: vec![0.001; rate], rate: rate as u32 }).is_none());
    }

    #[test]
    fn mixes_channels_to_mono() {
        let buf = Mutex::new(Vec::new());
        push_mono(&[0.5f32, -0.5, 1.0, 0.0], 2, &buf, 10);
        assert_eq!(*buf.lock().unwrap(), vec![0.0, 0.5]);
        push_mono(&[i16::MAX, i16::MAX], 1, &buf, 3);
        assert_eq!(buf.lock().unwrap().len(), 3);
    }
}
