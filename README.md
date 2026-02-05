# Sprite Cutter

**Sprite Cutter** is a lightweight, pixel-perfect sprite editor and texture atlas generator designed specifically for 8-bit pixel art workflows within VS Code. Quickly select multiple regions, create texture atlases, and export JSON data directly from your spritesheets without ever leaving your editor.

![Screenshot](images/screenshot.png)

## Features

*   **Pixel-Perfect Selection**: Selection handles snap to the grid for precise 8-bit editing.
*   **Texture Atlas Generator**:
    *   Create multiple selections on a single image.
    *   **Auto-Save JSON**: Exports a `.json` file with coordinates for all regions, perfect for game engines.
    *   **Auto-Load**: Automatically restores your selections when you reopen the image.
*   **Intuitive Controls**:
    *   **Draw**: Click and drag to create new regions.
    *   **Edit**: Click existing regions to move or resize.
    *   **Delete**: Select a region and press `Delete` or `Backspace`.
    *   **Zoom**: `Ctrl` + `Scroll` for zero-blur pixelated zoom.
    *   **Pan**: `Space` + `Drag` or `Middle Mouse Click`.
*   **Seamless Integration**: Opens directly with `.png` files via "Open With".

## Installation

### From VS Code Marketplace
(Coming Soon)

### From Source
1.  Clone the repository:
    ```bash
    git clone https://github.com/justwynee/sprite-cutter.git
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Press `F5` to run the extension in a Debug window.

## Usage

1.  Open any `.png` spritesheet in VS Code.
2.  Right-click the file -> **"Open With..."** -> **"Sprite Cutter"**.
3.  **Draw selections** over your sprites.
4.  Click **"Save Atlas JSON"**.
    *   A `.json` file (e.g., `sheet.json`) will be created next to your image.
    *   Use this JSON in your game engine to slice the texture at runtime.

## Contributing

Contributions are welcome!
1.  Fork the repository.
2.  Create your feature branch (`git checkout -b feature/amazing-feature`).
3.  Commit your changes (`git commit -m 'Add some amazing feature'`).
4.  Push to the branch (`git push origin feature/amazing-feature`).
5.  Open a Pull Request.

## License

Distributed under the MIT License. See `LICENSE` for more information.

---

**Created by Wynee**  
[GitHub Repository](https://github.com/justwynee/sprite-cutter)
