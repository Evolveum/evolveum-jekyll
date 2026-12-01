$(document).ready(async function() {

    // Add document-wide event listener to close the lightbox on <Escape> key press
    document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
        // Fire closeLightbox() only if the fence element has a child (the image).
        // If it does not, there is nothing to close.
        if (document.getElementById('lightbox-fence').firstChild) {
            closeLightbox();
        }
    }
    });

    // Add mermaid generation code here for better synchronization
    // Note: mermaid.initialize() must be called BEFORE document ready to prevent auto-rendering.
    // If diagrams are already rendered (contain SVG), skip them.
    if (typeof mermaid !== 'undefined' && $('.mermaid').length > 0) {
        const elements = $('.mermaid');
        console.log('Found ' + elements.length + ' mermaid diagrams in the page.');
        
        for (let i = 0; i < elements.length; i++) {
            const element = elements[i];
            // Skip if already rendered (contains SVG element)
            if (element.querySelector('svg') || element.tagName.toLowerCase() === 'svg') {
                console.log('Mermaid diagram ' + i + ' already rendered, skipping.');
                continue;
            }
            const text = element.textContent;
            const { svg } = await mermaid.render('mermaid-svg-' + i, text);
            element.innerHTML = svg;
        }
        console.log('Mermaid diagrams rendered.');
    }

    // Set up the current zoom scale variable globally because it is needed across multiple functions,
    // some of which are called via event listener callbacks, making it more painful to pass values across them all.
    let currentZoomScale = 0;

    // Enumerate all SVGs in the page and convert them to images for better lightbox support
    const svgs = document.querySelectorAll('#main-content svg:not([aria-hidden="true"])');

    let encode64 = function(bytes) {
        const binString = Array.from(bytes, (byte) =>
            String.fromCodePoint(byte),
        ).join("");
        return btoa(binString);
    }


    console.log('Found ' + svgs.length + ' svgs in the page');
    if (svgs.length > 0) {
        console.log('Converting svgs to imgs for lightbox support.');
        const svgLoadPromises = [];
        for (let i = 0; i < svgs.length; i++) {
            const svg = svgs[i];
            if (svg) {
                const XML = new XMLSerializer().serializeToString(svg);
                console.log('SVG XML length: ' + XML.length);
                console.log('SVG XML preview: ' + XML.substring(0, 100) + '...');
                const SVG64 = encode64(new TextEncoder().encode(XML));

                const svgImg = new Image();

                const loadPromise = new Promise((resolve, reject) => {
                    svgImg.onload = function() {
                        console.log('SVG img loaded: ' + svgImg.clientWidth + ' x ' + svgImg.clientHeight);
                        resolve(svgImg);
                    };
                    svgImg.onerror = function(err) {
                        console.error('Failed to load SVG image:', err);
                        reject(err);
                    };
                });
                svgLoadPromises.push(loadPromise);
                
                svgImg.src = 'data:image/svg+xml;base64,' + SVG64;

                let container = svg.parentElement;
                container.classList.remove('mermaid');
                container.replaceChild(svgImg, svg);
            }
        }
        
        await Promise.all(svgLoadPromises);
        console.log('All SVG images loaded.');
    }
    
    // Enumerate all images in the page
    let images = document.querySelectorAll('main img');

    // Classes for unzoomed (fit size) and zoomed image (zooming by double click in the lightbox)
    const fitSizeClass = 'image-in-lb-fit-size';
    const zoomedSizeClass = 'image-in-lb-zoomed-size';

    // Create persistent DOM elements for the lightbox - used for any image in the page
    // The image label
    const labelEl = document.createElement('p');
    labelEl.setAttribute('class', 'image-in-content-label');

    // The wrapper covering the whole viewport and blurring the background of displayed lightbox
    const lightboxWrapper = document.createElement('div');
    lightboxWrapper.setAttribute('id', 'image-lightbox-wrapper');

    // Element to show hint about zoom on scroll. Only shown on first lightbox open until page reload
    const zoomHelperTip = document.createElement('div');
    zoomHelperTip.setAttribute('id', 'lightbox-zoom-helper-tip');
    zoomHelperTip.innerHTML = 'Scroll to zoom';
    // Remove the zoom helper from the DOM if user clicks it (i.e., wants to get rid of it)
    zoomHelperTip.addEventListener('click', function() {
        zoomHelperTip.remove();
    });

    let zoomHelperDisplayedAlready = false;

    document.body.appendChild(lightboxWrapper);

    // The lightbox closing button
    const lightboxCloseButton = document.createElement('button');
    lightboxCloseButton.setAttribute('type', 'button');
    lightboxCloseButton.innerHTML = '×';
    lightboxCloseButton.setAttribute('id', 'image-lightbox-close-btn');
    lightboxCloseButton.setAttribute('title', 'Close the image lightbox');
    lightboxCloseButton.setAttribute('aria-label', 'Close the image lightbox');
    lightboxCloseButton.addEventListener('click', function() {
        closeLightbox();
    });

    const lightboxZoomInButton = document.createElement('button');
    lightboxZoomInButton.setAttribute('type', 'button');
    lightboxZoomInButton.setAttribute('id', 'zoom-in-btn');
    lightboxZoomInButton.innerHTML = '+';
    lightboxZoomInButton.setAttribute('title', 'Zoom in');
    lightboxZoomInButton.setAttribute('aria-label', 'Zoom in');

    const lightboxZoomOutButton = document.createElement('button');
    lightboxZoomOutButton.setAttribute('type', 'button');
    lightboxZoomOutButton.setAttribute('id', 'zoom-out-btn');
    lightboxZoomOutButton.innerHTML = '−';
    lightboxZoomOutButton.setAttribute('title', 'Zoom out');
    lightboxZoomOutButton.setAttribute('aria-label', 'Zoom out');

    const lightboxZoomResetButton = document.createElement('button');
    lightboxZoomResetButton.setAttribute('type', 'button');
    lightboxZoomResetButton.setAttribute('id', 'zoom-reset-btn');
    lightboxZoomResetButton.innerHTML = '•';
    lightboxZoomResetButton.setAttribute('title', 'Reset zoom');
    lightboxZoomResetButton.setAttribute('aria-label', 'Reset zoom');

    // Element in the wrapper but beneath the lightbox element to enable closing the lightbox when user clicks the blurred lightbox background
    const lightboxKillingFloor = document.createElement('div');
    lightboxKillingFloor.setAttribute('id', 'lightbox-killing-floor');
    lightboxKillingFloor.addEventListener('click', function() {
        closeLightbox();
    });

    lightboxWrapper.appendChild(lightboxKillingFloor);

    // The lightbox
    const lightbox = document.createElement('div');
    lightbox.setAttribute('id', 'image-lightbox');
    lightbox.setAttribute('role', 'dialog');
    lightbox.setAttribute('aria-modal', 'true');
    lightbox.setAttribute('tabindex', '-1');

    const lightboxButtons = [lightboxCloseButton, lightboxZoomInButton, lightboxZoomOutButton, lightboxZoomResetButton];
    let lightboxOpener = null;

    lightboxWrapper.addEventListener('keydown', function(event) {
        if (event.key !== 'Tab') return;
        const first = lightboxButtons[0];
        const last = lightboxButtons[lightboxButtons.length - 1];
        if (event.shiftKey && (document.activeElement === first || !lightbox.contains(document.activeElement))) {
            event.preventDefault();
            last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
        }
    });
    lightbox.appendChild(lightboxCloseButton);
    lightbox.appendChild(lightboxZoomInButton);
    lightbox.appendChild(lightboxZoomOutButton);
    lightbox.appendChild(lightboxZoomResetButton);

    // Separate bounding box for the lightbox inside the lightbox element
    // It has to be separate to
    // - prevent zoomed image from overflowing the lightbox
    // - but enable closing button and label be beyond the bounding box of the displayed image
    const lightboxFence = document.createElement('div');
    lightboxFence.setAttribute('id', 'lightbox-fence');

    lightbox.appendChild(lightboxFence);

    lightboxWrapper.appendChild(lightbox);
    lightboxWrapper.appendChild(zoomHelperTip);

    // Function to open the lightbox, set required properties and call functions
    function openLightbox(image, imageLabel, originalImage, opener) {
        lightboxOpener = opener || null;
        lightbox.setAttribute('aria-label', image.alt || 'Image');
        // TODO: some element selections could be improved by using the variables holding the elements instead of using getElementById or …byClass.
        document.getElementById('image-lightbox-wrapper').style.display = 'block';
        lightboxKillingFloor.style.display = 'block';

        // If the zoom helper has not been shown yet, let it show for N miliseconds
        // and then give it a disappearing transition, and, after N+(transition time) miliseconds,
        // remove it from the DOM.
        if (!zoomHelperDisplayedAlready) {
            setTimeout(function() {
                zoomHelperTip.style.animation = 'fadeOut 700ms ease-out forwards';
            }, 5000);
            setTimeout(function() {
                zoomHelperTip.remove();
            }, 5700);
            zoomHelperDisplayedAlready = true;
        }

        // Switch classes from in-article image to in-lightbox image
        image.classList.remove('image-in-content');
        image.classList.add('image-in-lightbox');
        image.classList.add('image-in-lb-fit-size');

        // Remove image and label (<p>) elements from the lightbox element
        // (this is used when user opens one image, closes it, and opens the lightbox again, possibly with another image in the page - the child elements need to be replaced)
        const lightboxChildren = lightbox.childNodes;
        lightboxChildren.forEach(child => {
            if (child.nodeName == 'IMG' || child.nodeName == 'P') {
                lightbox.removeChild(child);
            }
        });

        // Create label for the image and fill it with the text found in the next sibling element; see the calling statement for details
        labelEl.innerHTML = (imageLabel);

        // Set size of the displayed image
        // I seem to have lost my train of thought and don't use the widths from herein. TODO - this should be refactored to avoid unneeded calculations
        // If the image is SVG, we cannot depend on the "natural" width
        // because that is an arbitrary value set by browsers and, at least in FF, it is too small -> set it to 90vw instead
        // The lightbox has max-width and max-height of 90vw in case the image is bigger than user's viewport
        if (image.src.includes('.svg') || image.src.includes('data:image/svg+xml')) {
            lightboxWidth = '90vw';
            image.style.width = '90vw';
        }
        else {
            lightboxWidth = image.width + 'px';
        }
        document.getElementById('lightbox-fence').appendChild(image);

        // Append image label to the lightbox (grand-parent of the image, parent is the fence)
        if (imageLabel) {
            image.parentNode.parentNode.appendChild(labelEl);
        }

        // Display the lightbox by setting it to block and prevent the body to show scrollbars when lightbox open
        document.getElementById('image-lightbox').style.display = 'block';
        document.body.style.overflow = 'hidden';
        lightboxCloseButton.focus();

        // Don't set explicit width/height on lightbox - let CSS handle it with fit-content
        // The CSS centering with transform: translate(-50%, -50%) will work correctly
        lightbox.style.width = 'fit-content';
        lightbox.style.height = 'fit-content';
        lightboxFence.style.width = 'fit-content';
        lightboxFence.style.height = 'fit-content';

        // Make sure the label is not higher than the ( viewport height minus image height ) divided by two
        // The magical value of 50 is uncomfortable but needed.
        // The solution is very suboptimal - TODO - it would be better to move the image higher and if that would not be enough, make it smaller.
        labelEl.style.maxHeight = (window.innerHeight - image.height - 30) / 2 + 'px';

        // Determine whether to allow zoom&pan - if the lightbox is of the same size as the image 100% size, then do not allow zoom&pan
        // If zoom allowed, cal zoom function on double-click and double-touch
        // Temporarily commented out to allow zoom by scroll on smaller images.
        // TODO: It would be preferable to enlarge and shrink the lightbox when zooming small images
        // if ((image.clientWidth < image.naturalWidth) || (image.clientHeight < image.naturalHeight)) {
            image.setAttribute('title', 'Scroll to zoom');
            // image.style.cursor = 'zoom-in';
            let initialZoomScale = 1;
            currentZoomScale = initialZoomScale;

            lightboxZoomInButton.onclick = function() {
                manualZoom(image, initialZoomScale, 'plus');
            };

            lightboxZoomOutButton.onclick = function() {
                manualZoom(image, initialZoomScale, 'minus');
            };

            lightboxZoomResetButton.onclick = function() {
                manualZoom(image, initialZoomScale, 'reset');
            };

            image.addEventListener("wheel", function() {
            zoomImageByWheel(image, initialZoomScale);
            });
        // }
        // else {
        // }

        // Improved double-tap/double-click handling
        let lastTapTime = 0;

        // Count tapping is a double-tap if they occur less than 300ms apart
        function handleDoubleTap(e) {
            const currentTime = new Date().getTime();
            const tapLength = currentTime - lastTapTime;

            if (tapLength < 300 && tapLength > 0) {
                // Prevent default to stop potential zooming or other default behaviors
                e.preventDefault();
                zoomImageInLightbox(image);
            }

            lastTapTime = currentTime;
        }

        // Add both mouse and touch event listeners
        // Note: Adding event listeners does not work as the events do not get fired if the lightbox is closed and opened again
        // That is why we are using the ondblclick() abd ontouchend()
        // image.addEventListener('dblclick', handleDoubleTap);
        // image.addEventListener('touchend', handleDoubleTap);
    }

    // Handle events when lightbox is closed - hide the lightbox, wrapper, image, remove zoomed classes
    function closeLightbox() {
        let lightboxedImageToClose = document.getElementById('active-lightboxed-image');
        removeImagePanning(lightboxedImageToClose);
        document.getElementById('image-lightbox-wrapper').style.animation = 'fadeOut 0.5s ease-out forwards';
        setTimeout(function() {
            lightboxedImageToClose.classList.remove(zoomedSizeClass);
            lightboxedImageToClose.classList.remove(fitSizeClass);
            lightboxedImageToClose.removeAttribute('style');
            lightboxedImageToClose.remove();

            document.getElementById('image-lightbox-wrapper').style.animation = '';
            document.getElementById('image-lightbox-wrapper').style.display = 'none';
            lightboxKillingFloor.style.display = 'none';

            document.body.style.overflow = 'auto';
            document.getElementById('image-lightbox').style.display = 'none';
        }, 500);

        if (lightboxOpener && document.body.contains(lightboxOpener)) {
            lightboxOpener.focus();
        }
        lightboxOpener = null;

        event.stopPropagation();
    }

    // Handle zooming the image if allowed and setup panning support on mousedown
    // The image is zoomed to the center, the panning has to start there as well.
    // The top-left corner also must not be moved beyond the top-left corner of the fence and similarly with the bottom-right corner.
    function zoomImageInLightbox(boxedImage) {
        boxedImage.classList.toggle(fitSizeClass);
        boxedImage.classList.toggle(zoomedSizeClass);

        if (boxedImage.classList.contains(zoomedSizeClass)) {
            setupImagePanning(boxedImage);
        } else {
            removeImagePanning(boxedImage);
            // boxedImage.style.cursor = 'zoom-in';
        }
    }


    // zoomDirection:
    //  <0 means zoom in
    //  >0 means zoom out
    //      (Yes, the directions are reversed because that is what the mouse event sends and, by convention, we zoom in by wheel up.)
    //  ==2 means reset zoom
    //  The mouse wheel event sends deltaY between 0.X and a few hundreds, depending on the scroll speed setting in the operating system.
    //  The manual buttons in manualZoom() are set to send +/-1
    //
    // The function takes the event.deltaY ("scroll distance", see the paragraph above) and normalizes it roughly into a manageable range
    // (that is necessary because otherwise, it ranges in three orders of magnitude). Then, the normalized scroll distance (scrollMultiplier) is multiplied
    // by the base zoomStep (which is set very very low), resulting into normalizedZoomStep which drives the one-step magnification and can range between 0.007 and 0.315
    // Note that this normalization does not solve anything. Higher scroll speeds (system setting) cause the function be triggered many times repeatedly,
    // so the zoom can be quite erratic despite all my efforts to keep it calm, yet responsive. This is especially problematic on touchpads and trackpads
    // (because the scroll event is fired many dozens times per second, especially on touchpads - the deltaY is very low but it repeats very often).
    // The chosen "magic" numbers are purely empirical. #itWorksOnMyMachine
    function zoomImageByWheel(image, initialZoomScale, zoomDirection = 0) {
        // Base zoom step
        const zoomStep = 0.007;

        let scrollDistancea;
        if (event.deltaY != null) {
            scrollDistance = Math.abs(event.deltaY);
        }
        else {
            scrollDistance = 10;
        }

        let scrollMultiplier = 4;
        if (scrollDistance > 25) {
            scrollMultiplier = 45;
        }
        else if (scrollDistance > 5) {
            scrollMultiplier = 15;
        }
        else if (scrollDistance > 0 && scrollDistance < 2) {
            scrollMultiplier = 1;
        }

        let normalizedZoomStep;
        normalizedZoomStep = zoomStep * scrollMultiplier;

        // If zoom direction not set manually, read the event deltaY value
        // (event.deltaY is negative for wheel up which we want to interpret as zoom in)
        if (zoomDirection == 0) {
            if (event.deltaY < 0) {
                zoomDirection = -1;
            }
            else if (event.deltaY > 0) {
                zoomDirection = 1;
            }
            // zoomDirection = event.deltaY;
        }

        // Reset zoom button pressed
        else if (zoomDirection == 2) {
            currentZoomScale = initialZoomScale;
        }

        // If zoom is not to be reset
        if (zoomDirection != 2) {
            // If the zoom addition results in more than max zoom, set zoom to max
            if ((zoomDirection < 0) && (currentZoomScale + normalizedZoomStep >= 4)) {
                currentZoomScale = 4;
            }
            // If there is still space too zoom in, do it
            else if ((zoomDirection < 0) && (currentZoomScale < 4)) {
                currentZoomScale += normalizedZoomStep;
            }
            // If there is still space to zoom out, do it
            else if (currentZoomScale - normalizedZoomStep > initialZoomScale) {
                currentZoomScale -= normalizedZoomStep;
            }
            // If the zoom subtraction results in less than initial scale, set initial scale.
            // This is the last possible case so it needs not to be conditioned explicitly
            else {
                currentZoomScale = initialZoomScale;
            }
        }

        // If the image is zoomed, set up panning (so that user can move around),
        // otherwise, remove it
        if (currentZoomScale > 1) {
            // image.classList.remove(fitSizeClass);
            // image.classList.add(zoomedSizeClass);
            if (!isPanningUp) {
                setupImagePanning(image);
            }
        }
        else {
            removeImagePanning(image);
            // image.style.cursor = 'zoom-in';
        }

        // And finally, set the image scale as calculated
        image.style.transform = 'scale(' + currentZoomScale + ')';
    }

    function manualZoom(image, initialZoomScale, zoomDirection) {
        if (zoomDirection == 'plus') {
            zoomImageByWheel(image, initialZoomScale, -1)
        }
        else if (zoomDirection == 'minus') {
            zoomImageByWheel(image, initialZoomScale, 1)
        }
        else if (zoomDirection == 'reset') {
            zoomImageByWheel(image, initialZoomScale, 2)
        }
    }

    // This global variable lets us know if the panning is set up already
    // and helps prevent us from setting it up multiple times on the same image.
    // Without this check, the panning calculations are doubled after repeated zoom-in/outs,
    // and the panning distance per mouse movement increases to the point of making it unusable.
    let isPanningUp = false;

    function setupImagePanning(image) {
        isPanningUp = true;
        let isDragging = false;
        let startX, startY;
        let transformX = 0, transformY = 0;

        // Ensure initial translation is set up
        // Since the panning position is set in pixels, the initial panning position means recalculate the translation(50%, 50%) to pixels,
        // i.e., half the dimensions of the full-sized image
        if (!image.initialTranslation) {
            const rect = image.getBoundingClientRect();
            image.initialTranslation = {
                x: -rect.width / 2,
                y: -rect.height / 2
            };
        }

        function getEventCoordinates(e) {
            // Support both mouse and touch events
            return e.touches ? e.touches[0] : e;
        }

        function startDrag(e) {
            // Prevent default for both mouse and touch events
            e.preventDefault();

            // Only handle primary mouse button for mouse events
            if (e.type === 'mousedown' && e.button !== 0) return;

            // Do not allow panning if the image fits the lightbox (is not zoomed)
            if (currentZoomScale <= 1) {
                return;
            }
            isDragging = true;

            // Get coordinates
            const event = getEventCoordinates(e);

            // Record the initial position
            startX = event.clientX;
            startY = event.clientY;

            image.style.cursor = 'grabbing';
        }

        function drag(e) {
            if (!isDragging) return;

            // Prevent default scrolling during drag
            e.preventDefault();

            // Get coordinates
            const event = getEventCoordinates(e);

            // Calculate the difference in movement (i.e., mouse position difference between the JS events)
            let deltaX = event.clientX - startX;
            let deltaY = event.clientY - startY;

            // We need to perform some dark magic correcting the movement of the panned image.
            // All the constants are chosen based on empirical experience during the testing.
            // If the zoom scale == 2, no correction is needed because the image moves exactly as the mouse pointer does.
            // The lesser than 2 the zoom scale is, the faster the image needs to move (the mouse position delta needs to be multiplied by >1).
            //      In this case, the required correction is not even linear, hence the "to the power of three" operation.
            //      The (3 - currentZoomScale) is done to always get a number greater than 1
            //      but also keep the requirement that the closer to 2 the zoom scale is, the lower the multiplier needs to be (and vice versa).
            // The greater than 2 the zoom scale is, the slower the image needs to move (delta needs to be multiplied by <1).
            if (currentZoomScale < 2) {
                deltaX = deltaX * ((3 - currentZoomScale) ** 3);
                deltaY = deltaY * ((3 - currentZoomScale) ** 3);
            }
            else {
                deltaX = deltaX * (2 / (currentZoomScale * 1.2));
                deltaY = deltaY * (2 / (currentZoomScale * 1.2));
            }

            // Update total translation
            transformX = image.initialTranslation.x + deltaX;
            transformY = image.initialTranslation.y + deltaY;

            // Prevent panning the image beyond the visible lightbox borders
            // Note that the transformX and transformY values are negative
            // because they were used for translation in the past. 
            lightboxWidth = image.parentNode.clientWidth;
            lightboxHeight = image.parentNode.clientHeight;
            if (transformX >= 0) {
                transformX = 0;
            }
            if (transformY >= 0) {
                transformY = 0;
            }
            if (transformX <= -lightboxWidth) {
                transformX = -lightboxWidth;
            }
            if (transformY <= -lightboxHeight) {
                transformY = -lightboxHeight;
            }

            // Apply origin transformation
            image.style.transformOrigin = `${-transformX}px ${-transformY}px`;

            // Update the initial translation to the new position
            image.initialTranslation.x = transformX;
            image.initialTranslation.y = transformY;

            // Reset start position for next move
            startX = event.clientX;
            startY = event.clientY;
        }

        function stopDrag() {
            isDragging = false;
            image.style.cursor = 'grab';
        }

        // Set initial cursor style
        image.style.cursor = 'grab';

        // Add event listeners for both mouse and touch events
        const mouseEvents = [
            { type: 'mousedown', listener: startDrag, target: image },
            { type: 'touchstart', listener: startDrag, target: image },
            { type: 'mousemove', listener: drag, target: document },
            { type: 'touchmove', listener: drag, target: document },
            { type: 'mouseup', listener: stopDrag, target: document },
            { type: 'touchend', listener: stopDrag, target: document }
        ];

        // Store and add listeners
        image.panningListeners = mouseEvents.map(event => {
            event.target.addEventListener(event.type, event.listener, { passive: false });
            return event;
        });
    }

    // Remove control variables and event listeners used for panning
    function removeImagePanning(image) {
        if (image.panningListeners) {
            // Remove all stored event listeners
            image.panningListeners.forEach(event => {
                event.target.removeEventListener(event.type, event.listener);
            });

            image.style.cursor = '';

            isPanningUp = false;

            // Reset transform and remove stored translation
            image.style.transform = '';
            delete image.initialTranslation;
        }
    }

    // Loop through each image in the page
    images.forEach(img => {
        if (img.closest('a[href], button') || img.classList.contains('personal-photo') || img.getAttribute('alt') === '' || img.closest('.logo-title') || img.classList.contains('ev-funding-logo')) {
            return;
        }

        // Create a new link element
        const link = document.createElement('button');
        link.setAttribute('type', 'button');
        link.setAttribute('aria-label', img.alt ? 'Enlarge image: ' + img.alt : 'Enlarge image');

        // Remove the hardcoded width attribute which comes probably from the template and conflicts with the lightbox
        // (and, in general, is unneeded as we set responsive width for not-lightboxed in-content images).
        img.removeAttribute('width');

        // Optionally, add a title from the alt text
        link.setAttribute('title', img.alt || '');

        // New class for the lightboxable image links
        link.setAttribute('class', 'image-in-content-link');

        // Create image label
        // In our EvoDocs context, it is the content of the nextSibling element (which is the <p> right after the image);
        // this is very specific for our Documentation and the declaration here needs to change should the template change
        let imageLabel = '';
        if (img.parentNode.nextElementSibling) {
            imageLabel = img.parentNode.nextElementSibling.innerHTML;
        }

        // New class for the lightboxable images
        img.setAttribute('class', 'image-in-content');

        // Clone the image for the lightbox so that we can leave the properties of the original image as they were
        const imgInLB = img.cloneNode();
        imgInLB.setAttribute('id', 'active-lightboxed-image');

        // Open the lightbox on mouse click
        link.addEventListener('click', function() {
            openLightbox(imgInLB, imageLabel, img, link);
        });

        // Replace the image with the link element
        img.parentNode.replaceChild(link, img);

        // Append the image inside the link
        link.appendChild(img);
    });
});