(function () {
    const vscode = acquireVsCodeApi();

    const img = document.getElementById('source-image');
    const canvas = document.getElementById('selection-canvas');
    const ctx = canvas.getContext('2d');
    const saveBtn = document.getElementById('save-btn');
    const coordsDisplay = document.getElementById('coordinates');
    const canvasWrapper = document.querySelector('.canvas-wrapper');
    const editorContainer = document.querySelector('.editor-container');

    // Transformation variables
    let scale = 1;
    let translateX = 0;
    let translateY = 0;

    // Interaction states
    let state = 'NONE'; // NONE, PANNING, CREATING, MOVING, RESIZING
    const HANDLE_SIZE = 8;

    // Multi-Selection state
    let selections = []; // Array of {x, y, w, h}
    let activeSelectionIndex = -1; // -1 means none

    let dragStart = { x: 0, y: 0 };
    let initialSelection = null;
    let activeHandle = null;

    // Initialize
    img.onload = () => {
        initEditor();
        // Signal ready? 
    };

    if (img.complete) {
        initEditor();
    }

    // Listen for extension messages (Loading existing JSON)
    window.addEventListener('message', event => {
        const message = event.data;
        switch (message.type) {
            case 'loadSelections':
                if (message.data && Array.isArray(message.data)) {
                    selections = message.data;
                    activeSelectionIndex = -1;
                    updateUI();
                    draw();
                }
                break;
        }
    });

    window.addEventListener('keydown', (e) => {
        if ((e.key === 'Delete' || e.key === 'Backspace') && activeSelectionIndex !== -1) {
            selections.splice(activeSelectionIndex, 1);
            activeSelectionIndex = -1;
            updateUI();
            draw();
        }
    });

    // Resize canvas on window resize
    window.addEventListener('resize', () => {
        resizeCanvas();
        draw();
    });

    function initEditor() {
        // Center the image initially
        const containerW = editorContainer.clientWidth;
        const containerH = editorContainer.clientHeight;
        const imgW = img.naturalWidth;
        const imgH = img.naturalHeight;

        scale = 1;
        // If image is larger than container, fit it? Nah, pixel art usually small.
        // If very small, maybe zoom in? Let's start at 1x.

        translateX = Math.floor((containerW - imgW) / 2);
        translateY = Math.floor((containerH - imgH) / 2);

        resizeCanvas();
        updateTransform();
    }

    function resizeCanvas() {
        // Canvas covers the entire editor container viewport
        canvas.width = editorContainer.clientWidth;
        canvas.height = editorContainer.clientHeight;

        // Image styles
        img.style.width = img.naturalWidth + 'px';
        img.style.height = img.naturalHeight + 'px';
    }

    function updateTransform() {
        const transform = `translate(${translateX}px, ${translateY}px) scale(${scale})`;
        canvasWrapper.style.transform = transform;
        canvasWrapper.style.imageRendering = 'pixelated';
        draw(); // Redraw selection overlay
    }

    window.addEventListener('wheel', (e) => {
        if (e.ctrlKey) {
            e.preventDefault();
            const delta = -Math.sign(e.deltaY) * 0.1; // Slow zoom
            let newScale = scale + delta;

            // Limit scale
            newScale = Math.max(0.1, Math.min(50, newScale));

            // Zoom towards mouse
            const rect = editorContainer.getBoundingClientRect();
            const mouseX = e.clientX - rect.left;
            const mouseY = e.clientY - rect.top;

            // Current mouse position in image space (before zoom change)
            // mouseX = translateX + imgX * scale
            // imgX = (mouseX - translateX) / scale
            const imgX = (mouseX - translateX) / scale;
            const imgY = (mouseY - translateY) / scale;

            scale = newScale;

            // New translate to keep imgX under mouse
            // mouseX = newTranslateX + imgX * newScale
            // newTranslateX = mouseX - imgX * newScale
            translateX = mouseX - imgX * scale;
            translateY = mouseY - imgY * scale;

            updateTransform();
        }
    }, { passive: false });

    // --- Mouse Event Handling ---

    // Convert screen coordinates to IMAGE coordinates
    function getImageCoords(clientX, clientY) {
        const rect = canvas.getBoundingClientRect(); // Canvas is same as container now
        const screenX = clientX - rect.left;
        const screenY = clientY - rect.top;

        return {
            x: (screenX - translateX) / scale,
            y: (screenY - translateY) / scale
        };
    }

    // Convert Screen Coords to local Canvas Coords (for drawing handles checking?)
    // Actually handles are checked in Screen Coords for constant hit size?
    // No, logic was cleaner in Image Coords, let's keep logic in Image Coords but draw in Screen Coords.

    // Check handles in IMAGE coords, but adjust handle size by scale?
    // Or check handles in SCREEN coords. 
    // Checking in SCREEN coords is better for UX (constant hit target size).

    function getScreenCoords(imgX, imgY) {
        return {
            x: imgX * scale + translateX,
            y: imgY * scale + translateY
        };
    }

    function isInsideRect(x, y, rect) {
        return x >= rect.x && x <= rect.x + rect.w &&
            y >= rect.y && y <= rect.y + rect.h;
    }

    // Get handle for ACTIVE selection only
    function getActiveHandleAt(screenX, screenY) {
        if (activeSelectionIndex === -1) return null;
        const s = selections[activeSelectionIndex];

        const x = s.x * scale + translateX;
        const y = s.y * scale + translateY;
        const w = s.w * scale;
        const h = s.h * scale;

        const handles = {
            nw: [x, y], n: [x + w / 2, y], ne: [x + w, y],
            e: [x + w, y + h / 2], se: [x + w, y + h], s: [x + w / 2, y + h],
            sw: [x, y + h], w: [x, y + h / 2]
        };

        const dist = 6;
        for (const [key, p] of Object.entries(handles)) {
            if (Math.abs(screenX - p[0]) < dist && Math.abs(screenY - p[1]) < dist) {
                return key;
            }
        }
        return null;
    }

    // Find if clicked on ANY selection
    function getSelectionIndexAt(x, y) {
        // Iterate backwards to select top-most
        for (let i = selections.length - 1; i >= 0; i--) {
            if (isInsideRect(x, y, selections[i])) return i;
        }
        return -1;
    }

    canvas.addEventListener('mousedown', (e) => {
        const rect = canvas.getBoundingClientRect();
        const screenX = e.clientX - rect.left;
        const screenY = e.clientY - rect.top;
        const { x: floatX, y: floatY } = getImageCoords(e.clientX, e.clientY);
        const x = Math.floor(floatX);
        const y = Math.floor(floatY);

        if (e.button === 1 || e.getModifierState('Space')) {
            state = 'PANNING';
            dragStart = { x: e.clientX, y: e.clientY };
            return;
        }

        // 1. Check handles of ACTIVE selection
        const handle = getActiveHandleAt(screenX, screenY);
        if (handle) {
            state = 'RESIZING';
            activeHandle = handle;
            dragStart = { x, y };
            initialSelection = { ...selections[activeSelectionIndex] };
            return;
        }

        // 2. Check if clicked on a selection logic
        const clickedIndex = getSelectionIndexAt(floatX, floatY);

        // If clicked on active selection, move it
        if (clickedIndex !== -1 && clickedIndex === activeSelectionIndex) {
            state = 'MOVING';
            dragStart = { x, y };
            initialSelection = { ...selections[activeSelectionIndex] };
            return;
        }

        // If clicked on another selection, switch active
        if (clickedIndex !== -1) {
            activeSelectionIndex = clickedIndex;
            state = 'MOVING';
            dragStart = { x, y };
            initialSelection = { ...selections[activeSelectionIndex] };
            updateUI();
            draw();
            return;
        }

        // 3. Clicked empty space -> Create new
        state = 'CREATING';
        dragStart = { x, y };
        const newSel = { x, y, w: 0, h: 0 };
        selections.push(newSel);
        activeSelectionIndex = selections.length - 1;
        updateUI();
        draw();
    });

    window.addEventListener('mousemove', (e) => {
        if (state === 'PANNING') {
            const dx = e.clientX - dragStart.x;
            const dy = e.clientY - dragStart.y;
            translateX += dx;
            translateY += dy;
            dragStart = { x: e.clientX, y: e.clientY };
            updateTransform();
            return;
        }

        const rect = canvas.getBoundingClientRect();
        const screenX = e.clientX - rect.left;
        const screenY = e.clientY - rect.top;
        const rawCoords = getImageCoords(e.clientX, e.clientY);
        const x = Math.floor(rawCoords.x);
        const y = Math.floor(rawCoords.y);

        if (state === 'NONE') {
            const handle = getActiveHandleAt(screenX, screenY);
            if (handle) {
                canvas.style.cursor = handle + '-resize';
            } else if (getSelectionIndexAt(rawCoords.x, rawCoords.y) !== -1) {
                canvas.style.cursor = 'move';
            } else {
                canvas.style.cursor = 'crosshair';
            }
        }

        if (state === 'CREATING') {
            const curX = Math.max(0, Math.min(img.naturalWidth, x));
            const curY = Math.max(0, Math.min(img.naturalHeight, y));
            const startX = Math.max(0, Math.min(img.naturalWidth, dragStart.x));
            const startY = Math.max(0, Math.min(img.naturalHeight, dragStart.y));

            const s = selections[activeSelectionIndex];
            s.x = Math.min(startX, curX);
            s.y = Math.min(startY, curY);
            s.w = Math.abs(curX - startX);
            s.h = Math.abs(curY - startY);
            draw();
        }

        if (state === 'MOVING') {
            const dx = x - dragStart.x;
            const dy = y - dragStart.y;
            const s = selections[activeSelectionIndex];

            let newX = initialSelection.x + dx;
            let newY = initialSelection.y + dy;

            newX = Math.max(0, Math.min(img.naturalWidth - initialSelection.w, newX));
            newY = Math.max(0, Math.min(img.naturalHeight - initialSelection.h, newY));

            s.x = newX;
            s.y = newY;
            draw();
        }

        if (state === 'RESIZING') {
            const dx = x - dragStart.x;
            const dy = y - dragStart.y;
            const s = selections[activeSelectionIndex]; // Modify in place
            const init = initialSelection;

            // ... (Simple calc first)
            let nx = init.x;
            let ny = init.y;
            let nw = init.w;
            let nh = init.h;

            if (activeHandle.includes('e')) nw += dx;
            if (activeHandle.includes('s')) nh += dy;
            if (activeHandle.includes('w')) { nx += dx; nw -= dx; }
            if (activeHandle.includes('n')) { ny += dy; nh -= dy; }

            if (nw < 0) { nx += nw; nw = Math.abs(nw); }
            if (nh < 0) { ny += nh; nh = Math.abs(nh); }

            // Clamping needs care. Let's maximize within bounds.
            let x1 = nx;
            let y1 = ny;
            let x2 = nx + nw;
            let y2 = ny + nh;

            x1 = Math.max(0, Math.min(img.naturalWidth, x1));
            y1 = Math.max(0, Math.min(img.naturalHeight, y1));
            x2 = Math.max(0, Math.min(img.naturalWidth, x2));
            y2 = Math.max(0, Math.min(img.naturalHeight, y2));

            s.x = Math.min(x1, x2);
            s.y = Math.min(y1, y2);
            s.w = Math.abs(x2 - x1);
            s.h = Math.abs(y2 - y1);

            draw();
        }
    });

    window.addEventListener('mouseup', () => {
        if (state === 'PANNING') {
            state = 'NONE';
            return;
        }

        if (['CREATING', 'MOVING', 'RESIZING'].includes(state)) {
            // Cleanup active selection
            if (activeSelectionIndex !== -1) {
                const s = selections[activeSelectionIndex];
                s.x = Math.round(s.x);
                s.y = Math.round(s.y);
                s.w = Math.round(s.w);
                s.h = Math.round(s.h);

                // Remove if too small
                if (s.w === 0 || s.h === 0) {
                    selections.splice(activeSelectionIndex, 1);
                    activeSelectionIndex = -1;
                }
            }
            updateUI();
            state = 'NONE';
            draw();
        }
    });

    function updateUI() {
        if (selections.length > 0) {
            saveBtn.disabled = false;
            saveBtn.textContent = 'Save Atlas JSON';
            if (activeSelectionIndex !== -1) {
                const s = selections[activeSelectionIndex];
                coordsDisplay.textContent = `Sel #${activeSelectionIndex + 1}: ${s.x},${s.y} (${s.w}x${s.h})`;
            } else {
                coordsDisplay.textContent = `${selections.length} regions`;
            }
        } else {
            saveBtn.disabled = true;
            saveBtn.textContent = 'Save Atlas JSON';
            coordsDisplay.textContent = 'No Selections';
        }
    }

    // --- Drawing ---

    function draw() {
        // Clear screen canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        selections.forEach((sel, index) => {
            const isActive = index === activeSelectionIndex;

            const x = Math.floor(sel.x * scale + translateX);
            const y = Math.floor(sel.y * scale + translateY);
            const w = (sel.w * scale);
            const h = (sel.h * scale);

            // Color: Red for active, White/Dim for inactive
            ctx.strokeStyle = isActive ? '#ff0000' : 'rgba(255, 255, 255, 0.5)';
            ctx.lineWidth = 1;

            ctx.strokeRect(x + 0.5, y + 0.5, w, h);
            ctx.fillStyle = isActive ? 'rgba(255, 0, 0, 0.2)' : 'rgba(255, 255, 255, 0.1)';
            ctx.fillRect(x, y, w, h);

            if (isActive) {
                // Draw Handles
                const handleSize = 6;
                const handles = [
                    [x, y], [x + w / 2, y], [x + w, y],
                    [x + w, y + h / 2], [x + w, y + h],
                    [x + w / 2, y + h], [x, y + h],
                    [x, y + h / 2]
                ];

                ctx.fillStyle = 'white';
                ctx.strokeStyle = '#ff0000';
                ctx.lineWidth = 1;

                handles.forEach(([hx, hy]) => {
                    ctx.fillRect(hx - handleSize / 2 + 0.5, hy - handleSize / 2 + 0.5, handleSize, handleSize);
                    ctx.strokeRect(hx - handleSize / 2 + 0.5, hy - handleSize / 2 + 0.5, handleSize, handleSize);
                });
            }
        });
    }

    saveBtn.addEventListener('click', () => {
        if (selections.length === 0) return;
        vscode.postMessage({
            type: 'saveAtlas',
            data: selections // Send array
        });
    });

}());
