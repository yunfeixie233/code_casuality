# T Pushing · Sub-20ms Partial Denoising (PushT2)

Interactive world-model demo combining deterministic 120 Hz Planck.js rigid-body physics in
code with live sub-20ms (~15 ms, 60+ FPS) FLUX.1-distilled unified SDEdit + FlowEdit partial
denoising strictly around the robot grippers on two RTX 3090 GPUs.

- Play with WASD (left arm) and IJKL (right arm), drag either gripper, or use the touch pads.
- Toggle **FLUX.1 Grippers** to compare live partial-denoised photorealistic grippers against
  the pixel-space code draft, or open **GPU Settings** to switch between **Real-Time Distilled
  FlowEdit (<18 ms)**, **2-Branch FlowEdit**, and **Stage 1 FLUX.1-dev Quality**, or connect to
  a custom GPU endpoint.
- If the remote GPU server is offline, the 120 Hz browser simulation remains playable locally.

[Planck.js license](vendor/planck-LICENSE.txt) · [Inter license](vendor/inter-license.txt).
