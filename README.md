# Lecture Downloader

Save permitted lecture recordings as MP4 video or M4A audio for offline study. Free Chrome extension. No extra software required.

[![Download latest ZIP](docs/download-button.svg)](https://github.com/approxagi/icai-lecture-downloader/releases/latest/download/Lecture-Downloader.zip)

**[Download latest ZIP](https://github.com/approxagi/icai-lecture-downloader/releases/latest/download/Lecture-Downloader.zip)** · [Release notes](https://github.com/approxagi/icai-lecture-downloader/releases/latest)

## Install once

1. [Download the latest ZIP](https://github.com/approxagi/icai-lecture-downloader/releases/latest/download/Lecture-Downloader.zip) and extract it to a permanent folder.
2. Open `chrome://extensions` in desktop Chrome (version 120+).
3. Enable **Developer mode** (top right), then click **Load unpacked** (top left).

   <img src="docs/screenshots/install-controls.png" alt="Chrome Extensions: Developer mode enabled and Load unpacked button (cropped controls)" width="400">

4. Select the extracted folder containing `manifest.json`.


## Chrome download settings (one time)

1. Open `chrome://settings/downloads` in the address bar.
2. Choose your preferred download location.
3. Turn **off** the switch for **Ask where to save each file before downloading**, as shown below.

<img src="docs/screenshots/download-settings.png" alt="Chrome download settings: Ask where to save each file before downloading switched off" width="740">

This prevents repeated Save As dialogs during a queue.

## Download lectures

1. Sign in to the supported learning portal and open your starting lecture.
2. Click the extension icon.
3. Choose **Audio only (M4A)** or **Video (MP4)**.
4. Enter the number of lectures, including the current one.
5. Click **Download N lectures**.

<img src="docs/screenshots/download-controls.png" alt="Extension audio and video selector, lecture counter and download button" width="380">

The Download button is enabled when a supported lecture is open.

During a download, the progress card shows received data, saved/skipped counts and pause/stop controls.

<img src="docs/screenshots/active-download-queue.png" alt="Live download queue progress and controls" width="400">

Test one lecture first. Keep the learning tab open. Use Pause, Resume or Stop to manage the queue. Files appear in a lecture subfolder of Chrome's download location.

Audio mode saves smaller files without re-encoding, but still retrieves the original media.

## Update

Click **Check for updates** at the top of the extension. If a newer version is available, click **Download update** to save the ZIP.

<img src="docs/screenshots/check-updates.png" alt="Installed version and Check for updates button at the top of the extension" width="380">

1. Stop the queue and finish active downloads.
2. Extract the ZIP and copy the contents of the folder containing `manifest.json` into your existing installation folder, replacing old files.
3. Open `chrome://extensions`, enable Developer mode if needed, and click the circular **Reload** icon on the extension card.

<img src="docs/screenshots/reload-extension.png" alt="Chrome extension card: circular Reload icon highlighted" width="500">

*Screenshots show an earlier version with the same controls.*

## Troubleshooting

| Problem | Fix |
| --- | --- |
| Save As popup | Disable the prompt in Chrome download settings. |
| File saved as `converted_123.mp4` or a random `.m4a` name | Another download/rename extension is overriding file names. Reload the extension after updating; if it persists, disable that extension while downloading. |
| Start disabled | Open a supported lecture in the same profile. |
| Only one lecture saved | Check the requested count and Diagnostics. |
| Audio seems stuck | Check transfer progress; the source may be large. |
| Manifest missing | Select the extracted folder containing manifest.json. |
| Unsupported or restricted media | Use the portal's permitted playback options. |

For bug reports, share the version and sanitized Diagnostics log, not credentials or media URLs.

Independent utility, not affiliated with the learning platform. Use only for authorized offline copies. Do not redistribute recordings or bypass restrictions. No recordings or credentials are included in the release ZIP.
