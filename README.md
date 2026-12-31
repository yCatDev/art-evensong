# Evensong

A living painted 3D scene in the browser. Made with Blender and three.js.

**Open it: https://ycatdev.github.io/art-evensong/**

![Evensong](preview.jpg)

- Drag to look around, scroll to zoom, double-click to reset the view.
- On a phone: drag to look around, pinch to zoom, double-tap to reset, tap to show **Settings**.
- Press `H` or the **Settings** button to change the fire, wind, water, staff, camera, colour and frame format.
- **Save** keeps your settings in this browser only. **Original look** brings the published look back.

The page needs WebGL 2 and downloads about 50 MB.

## Run locally

```
python -m http.server 8000
```

Then open http://localhost:8000. There is no build step. The `.bin` meshes are packed without loss, `src/common.js` unpacks them.
