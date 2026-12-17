<p align="center">
  <img src="site/assets/h2h-logo-square.svg" alt="H2H logo" width="120" />
</p>

# H2H for iRacing

H2H is a Windows app that puts live race information over iRacing. Choose from six overlays, move them where you want them and save your layout. You can set it up before
joining a session.

[Download H2H for Windows](https://github.com/emilioSp/h2h-iracing/releases)

## Overlays

- **H2H** compares your pace and gaps to the drivers immediately ahead and behind.
- **Car Dashboard** shows ABS, traction control, brake bias and pit limiter status.
- **Weather** shows track conditions and wind direction relative to your car.
- **Fuel** estimates how much fuel you need at your next stop, with a choice of safety margins.
- **Spotter** shows how far cars overlap yours on either side and warns you when you are three wide.
- **Traffic** shows cars from faster classes within two seconds behind you, including each driver's position in their class.

## Screenshots

<img src="docs/H2H_dashboard.jpg" alt="H2H showing the drivers ahead and behind" width="800" />

<img src="docs/H2H_multiclass_traffic_spotter_combined_dashboard.png" alt="Traffic and Spotter overlays shown together" width="800" />

<details>
<summary>Car Dashboard, Weather and Fuel</summary>

<img src="docs/H2H_car_telemetry_dashboard.jpg" alt="Car Dashboard" width="800" />
<img src="docs/H2H_weather_dashboard.jpg" alt="Weather overlay" width="800" />
<img src="docs/H2H_fuel_dashboard.png" alt="Fuel overlay" width="800" />

</details>

[Watch the overlays in action](https://www.youtube.com/watch?v=PTLM69iB8SU)

## Requirements

- 64-bit Windows (x64).
- iRacing in borderless windowed mode so the desktop overlays can appear above the game.

## Download and installation

1. Download the `h2h-iracing-<version>.zip` file from [GitHub Releases](https://github.com/emilioSp/h2h-iracing/releases).
2. Extract the entire ZIP to a folder where you can save files. Keep the executable and the other files together.
3. Open `h2h-iracing-app.exe` and leave it running while you race.

## Set up your layout

1. Choose **Edit Layout**. You can start with all overlays off.
2. Select an overlay and turn on **Enabled** to see it with sample data. Repeat for each overlay you want.
3. Drag the overlays into place. Select each one in the manager to adjust **Scale** and **Background opacity**.
4. Choose **Save Layout**. Clicks now pass through to the game. Join a session and get in the car to see live data.

Press **Ctrl + Space** or use **Hide overlays** to hide or show all desktop overlays without changing your layout.

## OBS and SimHub

To use an overlay outside the desktop layout, select it in the manager and copy the **OBS / SimHub** URL at the bottom.

- **OBS:** Add a [Browser Source](https://obsproject.com/kb/browser-source) and paste the URL. Use a separate source for each overlay.
- **SimHub:** Use the URL in a web view in your dashboard. Select the HTML renderer as described below if the view is blank.

## Troubleshooting

### The preview works, but I see nothing on track

Check that **Hide overlays** is off, the overlay is enabled and you have saved the layout. **Telemetry reader started** means H2H is ready to read data, not that iRacing
is sending it. Try **Car Dashboard** while in the car. Spotter and Traffic stay hidden until there is something to warn you about.

### The manager says "Telemetry reader stopped"

If the message persists, close H2H, check that no other copy is running and reopen it from the fully extracted folder. You can still edit your layout while the reader is
stopped, but live data and the OBS / SimHub URLs are unavailable.

### The overlay is blank in SimHub

In SimHub, open **Settings > Performance**. Set **Default desktop renderer** to **HTML render engine (WebView2)** instead of **WPF render engine**.

## How the overlays work

- [Gap calculation](docs/gap-calculation.md)
- [Fuel estimates](docs/fuel-computation.md)
- [Spotter overlap](docs/spotter-overlap.md)
- [Multiclass traffic detection](docs/traffic-detection.md)
