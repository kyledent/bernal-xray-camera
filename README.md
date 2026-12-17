# Bernal's X-ray camera

A working virtual copy of the 1928 oscillation-rotation X-ray diffraction camera used by J. D. Bernal. Mount a crystal, run the motor, develop the plate and measure the spots.

**Open it:** https://kyledent.github.io/bernal-xray-camera/

## What you can do

- Turn the 3D camera, or crank the spindle by hand and watch reflections flash.
- Choose rock salt, sylvine, diamond, graphite, fluorspar or urea, and set the crystal's size.
- Expose a plate by full rotation or oscillation. It stays blank until you develop it.
- Read spots with a Bernal chart, and straighten a crooked crystal with the goniometer arcs.
- Compare an unfiltered beam, with Kβ ghosts and white-radiation streaks, against a filtered one.

## What is original and what is inferred

The hardware is scaled by eye from the Science Museum Group's two photographs of [object 1963-44](https://collection.sciencemuseumgroup.org.uk/objects/co13268/j-d-bernals-x-ray-diffraction-camera-united-kingdom-1928) and its recorded size. Expect errors of several millimetres.

- The gearbox ends in an off-centre disc that looks like a cam. Neither photograph shows what joined it to the spindle, so the model leaves that gap open.
- The crystal head is raised to beam height. The museum shows it lowered.
- The cylindrical film is an addition.
- The 1928 tube settings are unknown. The model assumes 40 kV and typical line strengths.

## Physics

Spot positions come from the lattice, the wavelength and the Ewald construction. Intensities include atomic scattering, thermal motion, polarisation, the Lorentz factor, absorption and the response of a silver bromide plate. The crystal absorbs as a sphere sitting wholly in the beam. Trust positions more than exact darkness.

## Files

| File | Contents |
|---|---|
| `physics.js` | Crystals, diffraction, spectrum, absorption and plate response |
| `instrument.js` | The 3D model |
| `app.js` | The plate, measuring and controls |
| `tests/` | Physics checks |

There is no build step. Serve the folder with any static server:

```
python -m http.server 8000
```

Run the checks by opening `/tests/`, or with `node tests/check.js`.

## Credits

Drawn with [three.js](https://threejs.org). The Bernal chart follows the method in J. D. Bernal, "On the interpretation of X-ray, single crystal, rotation photographs", [Proc. R. Soc. A (1926)](https://doi.org/10.1098/rspa.1926.0143). It is calculated here from the geometry.

Built with [Claude Code](https://claude.com/claude-code).

## Licence

Copyright 2026 Kyle Dent. Licensed under the [Apache License 2.0](LICENSE).
