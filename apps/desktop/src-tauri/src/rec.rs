//! Microphone recording for speaking practice (cpal: CoreAudio, WASAPI, ALSA).
//!
//! The stream lives on its own thread (it isn't `Send` everywhere). Samples are mixed to mono and
//! kept in memory; `rec_stop` trims the silence around the speech and returns a WAV, and keeps the
//! recording for `asr_transcribe`. Nothing is written to disk.
//!
//! Testing without a microphone: set LINGUARDEN_FAKE_MIC=/path/to/file.wav and that file is
//! "recorded" instead.
//!
//! On phones there is no cpal: the webview records (getUserMedia, which asks for the microphone
//! permission) and hands the samples over with `rec_submit` (see docs/MOBILE.md).

#[cfg(desktop)]
use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
#[cfg(desktop)]
use cpal::{FromSample, Sample, SampleFormat, SizedSample};
use std::sync::Mutex;
#[cfg(desktop)]
use std::sync::{mpsc, Arc};
#[cfg(desktop)]
use std::thread::JoinHandle;
#[cfg(desktop)]
use std::time::{Duration, Instant};
#[cfg(desktop)]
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

#[cfg(desktop)]
struct Active {
    stop: mpsc::Sender<()>,
    join: JoinHandle<Result<Recording, String>>,
}

#[cfg(desktop)]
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

#[cfg(desktop)]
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

#[cfg(desktop)]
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

#[cfg(desktop)]
fn mic_error(e: impl std::fmt::Display) -> String {
    let m = e.to_string();
    if m.to_lowercase().contains("permission") || m.to_lowercase().contains("denied") {
        "microphone access was denied".into()
    } else {
        format!("could not open the microphone: {m}")
    }
}

#[cfg(desktop)]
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

#[cfg(desktop)]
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

/// Trims the silence, keeps the speech for `asr_transcribe` and returns it as a WAV.
fn keep(rec: &Recording) -> Result<Vec<u8>, String> {
    let speech = trim(rec).ok_or("I didn't hear anything. Check that the right microphone is selected and try again.")?;
    let bytes = crate::voice::wav(&speech.samples, speech.rate);
    *LAST.lock().unwrap_or_else(|e| e.into_inner()) = Some(speech);
    Ok(bytes)
}

/// Stops recording and returns the speech as a WAV (silence trimmed).
#[cfg(desktop)]
#[tauri::command]
pub fn rec_stop() -> Result<tauri::ipc::Response, String> {
    let a = ACTIVE.lock().unwrap_or_else(|e| e.into_inner()).take().ok_or("not recording")?;
    let _ = a.stop.send(());
    let rec = a.join.join().map_err(|_| "recording failed".to_string())??;
    Ok(tauri::ipc::Response::new(keep(&rec)?))
}

/// Mono samples recorded by the webview: little-endian f32 values, at most MAX_SECONDS long.
pub fn parse_samples(body: &[u8], rate: u32) -> Result<Recording, String> {
    if !(8000..=96000).contains(&rate) {
        return Err("bad sample rate".into());
    }
    if body.len() % 4 != 0 {
        return Err("bad recording".into());
    }
    let cap = rate as usize * MAX_SECONDS as usize;
    let samples: Vec<f32> = body.chunks_exact(4).take(cap).map(|b| f32::from_le_bytes([b[0], b[1], b[2], b[3]])).map(|v| if v.is_finite() { v.clamp(-1.0, 1.0) } else { 0.0 }).collect();
    Ok(Recording { samples, rate })
}

/// Phones: the webview recorded the speech; the raw request body holds the samples (see
/// `parse_samples`) and the `x-sample-rate` header the rate. Returns the speech as a WAV.
#[tauri::command]
pub fn rec_submit(request: tauri::ipc::Request<'_>) -> Result<tauri::ipc::Response, String> {
    let rate: u32 = request.headers().get("x-sample-rate").and_then(|v| v.to_str().ok()).and_then(|v| v.parse().ok()).ok_or("missing sample rate")?;
    let tauri::ipc::InvokeBody::Raw(body) = request.body() else {
        return Err("expected raw samples".into());
    };
    Ok(tauri::ipc::Response::new(keep(&parse_samples(body, rate)?)?))
}

/// Stops recording and throws it away.
#[cfg(desktop)]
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
    fn reads_samples_from_the_webview() {
        let vals = [0.5f32, -0.25, 2.0, f32::NAN];
        let body: Vec<u8> = vals.iter().flat_map(|v| v.to_le_bytes()).collect();
        let r = parse_samples(&body, 16000).unwrap();
        assert_eq!(r.samples, vec![0.5, -0.25, 1.0, 0.0]);
        assert!(parse_samples(&body[..3], 16000).is_err());
        assert!(parse_samples(&body, 100).is_err());
        let long = vec![0u8; 8000 * 4 * (MAX_SECONDS as usize + 5)];
        assert_eq!(parse_samples(&long, 8000).unwrap().samples.len(), 8000 * MAX_SECONDS as usize);
    }

    #[cfg(desktop)]
    #[test]
    fn mixes_channels_to_mono() {
        let buf = Mutex::new(Vec::new());
        push_mono(&[0.5f32, -0.5, 1.0, 0.0], 2, &buf, 10);
        assert_eq!(*buf.lock().unwrap(), vec![0.0, 0.5]);
        push_mono(&[i16::MAX, i16::MAX], 1, &buf, 3);
        assert_eq!(buf.lock().unwrap().len(), 3);
    }
}
