document.addEventListener('DOMContentLoaded', () => {
    document.body.classList.add('loaded');
    const desktop = document.getElementById('desktop');

    // Make desktop icons draggable
    interact('.desktop-icon').draggable({
        inertia: true,
        modifiers: [
            interact.modifiers.restrictRect({
                restriction: 'parent', 
                endOnly: true
            })
        ],
        autoScroll: true,
        listeners: {
            move: dragMoveListener
        }
    });

    // Arrange icons randomly without overlap and handle taps
    const icons = document.querySelectorAll('.desktop-icon');
    const margin = 20; // px from edge
    const iconPositions = [];
    const iconSpacing = 120; // Minimum spacing between icons

    function checkOverlap(x, y) {
        for (const pos of iconPositions) {
            const dist = Math.sqrt(Math.pow(pos.x - x, 2) + Math.pow(pos.y - y, 2));
            if (dist < iconSpacing) {
                return true; // Overlap detected
            }
        }
        return false; // No overlap
    }

    if (localStorage.getItem('iconPositions')) {
        loadIconPositions();
    } else {
        icons.forEach(icon => {
            const desktopWidth = desktop.clientWidth;
            const desktopHeight = desktop.clientHeight;
            const iconWidth = icon.clientWidth;
            const iconHeight = icon.clientHeight;

            let x, y, overlap;
            do {
                x = Math.random() * (desktopWidth - iconWidth - 2 * margin) + margin;
                y = Math.random() * (desktopHeight - iconHeight - 2 * margin) + margin;
                overlap = checkOverlap(x, y);
            } while (overlap);

            iconPositions.push({ x, y });

            icon.style.transform = `translate(${x}px, ${y}px)`;
            icon.setAttribute('data-x', x);
            icon.setAttribute('data-y', y);
        });
        saveIconPositions();
    }

    interact('.desktop-icon').on('tap', (event) => {
        const icon = event.currentTarget;
        const appId = icon.getAttribute('data-app');
        const windowEl = document.getElementById(`${appId}-window`);

        if (windowEl) {
            if (windowEl.style.display === 'flex') {
                // If window is already open, just bring it to the front
                windowEl.style.zIndex = ++highestZ;
            } else {
                // If window is closed, open it at a random position
                // To get the real size, we need to make it visible first
                windowEl.style.visibility = 'hidden';
                windowEl.style.display = 'flex';

                const desktopWidth = desktop.clientWidth;
                const desktopHeight = desktop.clientHeight;
                const windowWidth = windowEl.offsetWidth;
                const windowHeight = windowEl.offsetHeight;

                // Now hide it again until it's positioned
                windowEl.style.display = 'none';
                windowEl.style.visibility = 'visible';

                const x = Math.random() * (desktopWidth - windowWidth - margin) + margin;
                const y = Math.random() * (desktopHeight - windowHeight - margin) + margin;

                windowEl.style.transform = `translate(${x}px, ${y}px)`;
                windowEl.setAttribute('data-x', x);
                windowEl.setAttribute('data-y', y);

                windowEl.style.display = 'flex';
                windowEl.style.zIndex = ++highestZ;
            }
            saveWindowStates();
        }
    });

    // Make windows draggable by the title bar
    interact('.title-bar').draggable({
        inertia: true,
        modifiers: [
            interact.modifiers.restrictRect({
                restriction: 'parent',
                endOnly: true
            })
        ],
        autoScroll: true,
        listeners: {
            move: (event) => {
                dragMoveListener(event);
                saveWindowStates();
            }
        }
    });

    // Make windows resizable
    interact('.window').resizable({
        edges: { left: true, right: true, bottom: true, top: false },
        listeners: {
            move(event) {
                const windowEl = event.target;
                let { x, y } = windowEl.dataset;

                x = (parseFloat(x) || 0) + event.deltaRect.left;
                y = (parseFloat(y) || 0) + event.deltaRect.top;

                Object.assign(windowEl.style, {
                    width: `${event.rect.width}px`,
                    height: `${event.rect.height}px`,
                    transform: `translate(${x}px, ${y}px)`
                });

                Object.assign(windowEl.dataset, { x, y });
                saveWindowStates();
            }
        }
    });

    // Handle closing windows
    document.querySelectorAll('.close-button').forEach(button => {
        button.addEventListener('click', (e) => {
            e.target.closest('.window').style.display = 'none';
            saveWindowStates();
        });
    });

    document.querySelectorAll('.new-tab-button').forEach(button => {
        button.addEventListener('click', (e) => {
            const iframe = e.target.closest('.window').querySelector('iframe');
            if (iframe) {
                try {
                    const newUrl = iframe.contentWindow.location.href;
                    window.open(newUrl, '_blank');
                } catch (error) {
                    window.open(iframe.src, '_blank');
                }
            }
        });
    });

    // Drag-to-select functionality
    let selectionBox = document.getElementById('selection-box');
    let startX, startY;

    desktop.addEventListener('mousedown', (e) => {
        // Only start selection if clicking on the desktop itself
        if (e.target !== desktop) return;

        startX = e.clientX;
        startY = e.clientY;

        selectionBox.style.left = `${startX}px`;
        selectionBox.style.top = `${startY}px`;
        selectionBox.style.width = '0px';
        selectionBox.style.height = '0px';
        selectionBox.style.display = 'block';

        function onMouseMove(e) {
            const currentX = e.clientX;
            const currentY = e.clientY;

            const width = Math.abs(currentX - startX);
            const height = Math.abs(currentY - startY);

            const newX = Math.min(startX, currentX);
            const newY = Math.min(startY, currentY);

            selectionBox.style.left = `${newX}px`;
            selectionBox.style.top = `${newY}px`;
            selectionBox.style.width = `${width}px`;
            selectionBox.style.height = `${height}px`;
        }

        function onMouseUp() {
            desktop.removeEventListener('mousemove', onMouseMove);
            desktop.removeEventListener('mouseup', onMouseUp);
            selectionBox.style.display = 'none';

            // Logic to select icons within the box
            const boxRect = selectionBox.getBoundingClientRect();
            icons.forEach(icon => {
                const iconRect = icon.getBoundingClientRect();
                if (
                    boxRect.left < iconRect.right &&
                    boxRect.right > iconRect.left &&
                    boxRect.top < iconRect.bottom &&
                    boxRect.bottom > iconRect.top
                ) {
                    icon.classList.add('selected');
                } else {
                    icon.classList.remove('selected');
                }
            });
        }

        desktop.addEventListener('mousemove', onMouseMove);
        desktop.addEventListener('mouseup', onMouseUp);
    });

    // Deselect icons when clicking elsewhere
    desktop.addEventListener('click', (e) => {
        if (e.target === desktop) {
            icons.forEach(icon => icon.classList.remove('selected'));
        }
    });

    // --- Simplified Menu Logic ---
    const startMenu = document.getElementById('start-menu');
    const startButton = document.getElementById('start-button');
    const appleLogo = document.getElementById('apple-logo');

    function populateMenu() {
        const menuAppsContainer = document.getElementById('start-menu-apps');
        if (!menuAppsContainer) return;
        menuAppsContainer.innerHTML = ''; // Clear existing apps
        const desktopIcons = document.querySelectorAll('.desktop-icon');

        desktopIcons.forEach(icon => {
            const clonedIcon = icon.cloneNode(true);
            clonedIcon.classList.remove('desktop-icon');
            clonedIcon.classList.add('start-menu-icon');
            clonedIcon.style.position = 'relative';
            clonedIcon.style.transform = 'none';
            clonedIcon.style.left = 'auto';
            clonedIcon.style.top = 'auto';
            menuAppsContainer.appendChild(clonedIcon);
        });
    }

    function toggleWindowsMenu() {
        const isVisible = startMenu.style.display === 'flex';
        if (isVisible) {
            startMenu.style.display = 'none';
        } else {
            if (document.documentElement.classList.contains('ubuntu-theme')) {
                startMenu.className = 'ubuntu-style';
            } else {
                startMenu.className = 'win-style'; // Set style
            }
            startMenu.style.display = 'flex';
        }
    }

    const ubuntuStartMenuCloseButton = document.getElementById('ubuntu-start-menu-close-button');
    if (ubuntuStartMenuCloseButton) {
        ubuntuStartMenuCloseButton.addEventListener('click', () => {
            startMenu.style.display = 'none';
        });
    }

    const macosLaunchpadCloseButton = document.getElementById('macos-launchpad-close-button');
    if (macosLaunchpadCloseButton) {
        macosLaunchpadCloseButton.addEventListener('click', () => {
            startMenu.style.display = 'none';
        });
    }

    function toggleLaunchpad() {
        const isVisible = startMenu.style.display === 'flex';
        let macosLaunchpadCloseButton = document.getElementById('macos-launchpad-close-button');

        if (isVisible) {
            startMenu.style.display = 'none';
            if (macosLaunchpadCloseButton) {
                macosLaunchpadCloseButton.remove();
            }
        } else {
            startMenu.className = 'mac-style'; // Set style
            startMenu.style.display = 'flex';

            // Create and append close button for macOS Launchpad
            if (!macosLaunchpadCloseButton) {
                macosLaunchpadCloseButton = document.createElement('div');
                macosLaunchpadCloseButton.id = 'macos-launchpad-close-button';
                macosLaunchpadCloseButton.classList.add('close-button');
                macosLaunchpadCloseButton.textContent = 'X';
                startMenu.prepend(macosLaunchpadCloseButton);

                macosLaunchpadCloseButton.addEventListener('click', () => {
                    startMenu.style.display = 'none';
                    macosLaunchpadCloseButton.remove();
                });
            }
        }
    }

    startButton.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleWindowsMenu();
    });

    appleLogo.addEventListener('click', (e) => {
        e.stopPropagation();
        if (document.documentElement.classList.contains('macos-theme')) {
            toggleLaunchpad();
        }
    });

    // Handle clicks on apps inside the main menu/launchpad
    startMenu.addEventListener('click', (e) => {
        const icon = e.target.closest('.start-menu-icon');
        if (icon) {
            const appId = icon.getAttribute('data-app');
            const windowEl = document.getElementById(`${appId}-window`);
            if (windowEl) {
                windowEl.style.display = 'flex';
                windowEl.style.zIndex = ++highestZ;
                saveWindowStates();
            }
            // Hide the menu after opening an app
            startMenu.style.display = 'none';
        }
    });

    // Add click-away to close menus
    document.addEventListener('click', (e) => {
        if (startMenu.style.display === 'flex' && !startMenu.contains(e.target)) {
            startMenu.style.display = 'none';
            // If the macos launchpad close button exists, remove it when clicking away
            const macosLaunchpadCloseButton = document.getElementById('macos-launchpad-close-button');
            if (macosLaunchpadCloseButton) {
                macosLaunchpadCloseButton.remove();
            }
        }
    });

    // Search functionality remains the same
    const launchpadSearch = document.getElementById('launchpad-search');
    launchpadSearch.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const icons = document.querySelectorAll('#start-menu-apps .start-menu-icon');
        icons.forEach(icon => {
            const appName = icon.querySelector('span').textContent.toLowerCase();
            if (appName.includes(searchTerm)) {
                icon.style.display = 'flex';
            } else {
                icon.style.display = 'none';
            }
        });
    });

    // Theme switcher
    const themeSelect = document.getElementById('theme-select');
    const macThemeStylesheet = document.getElementById('mac-theme-stylesheet');
    const appleLoadingScreen = document.getElementById('apple-loading-screen');
    const windowsLoadingScreen = document.getElementById('windows-loading-screen');
    const progressBar = document.querySelector('.progress-bar');

        function applyTheme(theme) {
        const dock = document.getElementById('dock');
        const macosLaunchpadCloseButton = document.getElementById('macos-launchpad-close-button');
        const macosWidgets = document.getElementById('macos-widgets');
        const ubuntuThemeStylesheet = document.getElementById('ubuntu-theme-stylesheet');
        const ubuntuLoadingScreen = document.getElementById('ubuntu-loading-screen');
        const customBackground = localStorage.getItem('customBackground');

        // Disable all theme stylesheets first
        macThemeStylesheet.disabled = true;
        if (ubuntuThemeStylesheet) ubuntuThemeStylesheet.disabled = true;

        // Hide all theme-specific elements
        startButton.style.display = 'block'; // Default for Windows
        appleLogo.style.display = 'none';
        dock.style.display = 'none';
        if (macosWidgets) macosWidgets.style.display = 'none';
        if (macosLaunchpadCloseButton) macosLaunchpadCloseButton.remove();
        document.getElementById('ubuntu-top-bar').style.display = 'none';

        // Hide all loading screens
        appleLoadingScreen.style.display = 'none';
        windowsLoadingScreen.style.display = 'none';
        if (ubuntuLoadingScreen) ubuntuLoadingScreen.style.display = 'none';

        // Apply theme-specific settings
        if (theme === 'macos') {
            document.documentElement.classList.add('macos-theme');
            document.documentElement.classList.remove('ubuntu-theme');
            macThemeStylesheet.disabled = false;
            startButton.style.display = 'none';
            appleLogo.style.display = 'block';
            dock.style.display = 'flex';
            if (macosWidgets) macosWidgets.style.display = 'flex';
            clearUbuntuTaskbar();
        } else if (theme === 'ubuntu') {
            document.documentElement.classList.remove('macos-theme');
            document.documentElement.classList.add('ubuntu-theme');
            if (ubuntuThemeStylesheet) ubuntuThemeStylesheet.disabled = false;
            startButton.style.display = 'block'; // Ubuntu has a start button
            document.getElementById('ubuntu-top-bar').style.display = 'flex';
            populateUbuntuTaskbar();
        } else {
            // Windows theme
            document.documentElement.classList.remove('macos-theme');
            document.documentElement.classList.remove('ubuntu-theme');
            startButton.style.display = 'block';
            clearUbuntuTaskbar();
        }

        // Apply background: custom first, then theme default
        if (customBackground) {
            document.getElementById('desktop').style.background = customBackground;
        } else if (theme === 'macos') {
            document.getElementById('desktop').style.background = "url('background2.png') no-repeat center center fixed";
        } else if (theme === 'ubuntu') {
            document.getElementById('desktop').style.background = "url('background3.png') no-repeat center center fixed";
        } else {
            document.getElementById('desktop').style.background = "url('background.png') no-repeat center center fixed";
        }
        document.getElementById('desktop').style.backgroundSize = 'cover';

        themeSelect.value = theme;
    }

    themeSelect.addEventListener('change', (e) => {
        const theme = e.target.value;
        startMenu.style.display = 'none';
        localStorage.setItem('theme', theme);

        if (theme === 'macos') {
            appleLoadingScreen.style.display = 'flex';
            setTimeout(() => {
                progressBar.style.width = '100%';
            }, 100);

            setTimeout(() => {
                applyTheme(theme);
                updateWidgets(); // Update widgets after theme change
                setTimeout(() => {
                    appleLoadingScreen.style.display = 'none';
                    progressBar.style.width = '0';
                }, 100);
            }, 2500);
        } else if (theme === 'ubuntu') {
            const ubuntuLoadingScreen = document.getElementById('ubuntu-loading-screen');
            if (ubuntuLoadingScreen) ubuntuLoadingScreen.style.display = 'flex';

            setTimeout(() => {
                applyTheme(theme);
                updateWidgets(); // Update widgets after theme change
                setTimeout(() => {
                    if (ubuntuLoadingScreen) ubuntuLoadingScreen.style.display = 'none';
                }, 100);
            }, 2500);
        } else {
            windowsLoadingScreen.style.display = 'flex';

            setTimeout(() => {
                applyTheme(theme);
                updateWidgets(); // Update widgets after theme change
                setTimeout(() => {
                    windowsLoadingScreen.style.display = 'none';
                }, 100);
            }, 2500);
        }
    });

    // Load theme from localStorage on page load
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme) {
        applyTheme(savedTheme);
    }


    // Clock
    const clockElement = document.getElementById('taskbar-clock');
    const ubuntuClockElement = document.getElementById('ubuntu-clock');

    function updateClock() {
        const now = new Date();
        if (document.documentElement.classList.contains('ubuntu-theme')) {
            const dateString = now.toLocaleDateString();
            ubuntuClockElement.innerHTML = `${dateString}`;
            clockElement.innerHTML = '';
        } else if (document.documentElement.classList.contains('macos-theme')) {
            const day = now.toDateString().split(' ')[0];
            const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
            clockElement.innerHTML = `${day} ${timeString}`;
            ubuntuClockElement.innerHTML = '';
        } else {
            const timeString = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
            const dateString = now.toLocaleDateString();
            clockElement.innerHTML = `${timeString}<br>${dateString}`;
            ubuntuClockElement.innerHTML = '';
        }
    }

    setInterval(updateClock, 1000);
    updateClock(); // Initial call


    let highestZ = 1001;
    document.querySelectorAll('.window').forEach(window => {
        window.addEventListener('mousedown', () => {
            window.style.zIndex = ++highestZ;
        });
    });

    function dragMoveListener(event) {
        let target = event.target;
        // If the target is a title-bar, move the parent window instead
        if (target.classList.contains('title-bar')) {
            target = target.closest('.window');
        }

        const x = (parseFloat(target.getAttribute('data-x')) || 0) + event.dx;
        const y = (parseFloat(target.getAttribute('data-y')) || 0) + event.dy;

        target.style.transform = `translate(${x}px, ${y}px)`;

        target.setAttribute('data-x', x);
        target.setAttribute('data-y', y);

        if (target.classList.contains('desktop-icon')) {
            saveIconPositions();
        }
    }

    function saveIconPositions() {
        const iconPositions = [];
        document.querySelectorAll('.desktop-icon').forEach(icon => {
            iconPositions.push({
                app: icon.getAttribute('data-app'),
                x: icon.getAttribute('data-x'),
                y: icon.getAttribute('data-y')
            });
        });
        localStorage.setItem('iconPositions', JSON.stringify(iconPositions));
    }

    function loadIconPositions() {
        const savedIconPositions = JSON.parse(localStorage.getItem('iconPositions'));
        if (savedIconPositions) {
            savedIconPositions.forEach(pos => {
                const icon = document.querySelector(`.desktop-icon[data-app="${pos.app}"]`);
                if (icon) {
                    icon.style.transform = `translate(${pos.x}px, ${pos.y}px)`;
                    icon.setAttribute('data-x', pos.x);
                    icon.setAttribute('data-y', pos.y);
                }
            });
        }
    }

    function saveWindowStates() {
        const windowStates = [];
        document.querySelectorAll('.window').forEach(win => {
            windowStates.push({
                app: win.id.replace('-window', ''),
                display: win.style.display,
                x: win.getAttribute('data-x'),
                y: win.getAttribute('data-y'),
                width: win.style.width,
                height: win.style.height,
                zIndex: win.style.zIndex
            });
        });
        localStorage.setItem('windowStates', JSON.stringify(windowStates));
    }

    function loadWindowStates() {
        const savedWindowStates = JSON.parse(localStorage.getItem('windowStates'));
        if (savedWindowStates) {
            savedWindowStates.forEach(state => {
                const win = document.getElementById(`${state.app}-window`);
                if (win) {
                    win.style.display = state.display;
                    win.style.transform = `translate(${state.x}px, ${state.y}px)`;
                    win.setAttribute('data-x', state.x);
                    win.setAttribute('data-y', state.y);
                    win.style.width = state.width;
                    win.style.height = state.height;
                    win.style.zIndex = state.zIndex;
                }
            });
        }
    }

        function populateDock() {
            const dock = document.getElementById('dock');
            dock.innerHTML = ''; // Clear existing icons
            const desktopIcons = document.querySelectorAll('.desktop-icon');
            
            desktopIcons.forEach(icon => {
                const clonedIcon = icon.cloneNode(true);
                clonedIcon.classList.remove('desktop-icon');
                clonedIcon.classList.add('dock-icon');
                clonedIcon.style.position = 'relative';
                clonedIcon.style.transform = 'none';
                clonedIcon.style.left = 'auto';
                clonedIcon.style.top = 'auto';
                dock.appendChild(clonedIcon);
            });
    
            dock.addEventListener('click', (e) => {
                const icon = e.target.closest('.dock-icon');
                if (!icon) return;
    
                const appId = icon.getAttribute('data-app');
                const windowEl = document.getElementById(`${appId}-window`);
                if (windowEl) {
                    windowEl.style.display = 'flex';
                    windowEl.style.zIndex = ++highestZ;
                    saveWindowStates();
                }
            });
        }

        function clearUbuntuTaskbar() {
            const taskbar = document.getElementById('taskbar');
            const existingIcons = taskbar.querySelectorAll('.taskbar-icon');
            existingIcons.forEach(icon => icon.remove());
        }

        function populateUbuntuTaskbar() {
            const taskbar = document.getElementById('taskbar');
            const desktopIcons = document.querySelectorAll('.desktop-icon');

            // Clear existing icons except for the start button
            clearUbuntuTaskbar();

            desktopIcons.forEach(icon => {
                const clonedIcon = icon.cloneNode(true);
                clonedIcon.classList.remove('desktop-icon');
                clonedIcon.classList.add('taskbar-icon');
                clonedIcon.style.position = 'relative';
                clonedIcon.style.transform = 'none';
                clonedIcon.style.left = 'auto';
                clonedIcon.style.top = 'auto';
                taskbar.insertBefore(clonedIcon, document.getElementById('start-button'));
            });

            taskbar.addEventListener('click', (e) => {
                const icon = e.target.closest('.taskbar-icon');
                if (!icon) return;

                const appId = icon.getAttribute('data-app');
                const windowEl = document.getElementById(`${appId}-window`);
                if (windowEl) {
                    windowEl.style.display = 'flex';
                    windowEl.style.zIndex = ++highestZ;
                    saveWindowStates();
                }
            });
        }
    
        function updateWidgets() {
            // Weather data for Auckland, NZ (static for now)
            const weatherTempElement = document.querySelector('#weather-widget .weather-temp');
            const weatherConditionElement = document.querySelector('#weather-widget .weather-condition');
            const weatherIconElement = document.querySelector('#weather-widget .weather-icon');

            if (weatherTempElement) weatherTempElement.textContent = '17°C';
            if (weatherConditionElement) weatherConditionElement.textContent = 'Cloudy';
            if (weatherIconElement) weatherIconElement.src = 'https://img.icons8.com/ios-filled/50/ffffff/cloud.png';

            // Dynamic Stock Data
            const stocks = [
                { symbol: 'AAPL', basePrice: 175.00 },
                { symbol: 'GOOG', basePrice: 140.20 },
                { symbol: 'MSFT', basePrice: 420.00 },
                { symbol: 'AMZN', basePrice: 180.00 }
            ];

            let stockHtml = '';
            stocks.forEach(stock => {
                const change = (Math.random() * 5 - 2.5).toFixed(2); // Random change between -2.5 and +2.5
                const newPrice = (stock.basePrice + parseFloat(change)).toFixed(2);
                const isPositive = parseFloat(change) >= 0;
                const changeClass = isPositive ? 'positive' : 'negative';

                stockHtml += `
                    <div class="stock-item">
                        <span class="stock-symbol">${stock.symbol}</span>
                        <span class="stock-price">$${newPrice}</span>
                        <span class="stock-change ${changeClass}">${isPositive ? '+' : ''}${change}%</span>
                    </div>
                `;
            });
            const stocksWidgetContent = document.querySelector('#stocks-widget .widget-content');
            if (stocksWidgetContent) stocksWidgetContent.innerHTML = stockHtml;
        }

        // Update widgets every 5 seconds
        setInterval(updateWidgets, 5000);

    loadWindowStates();
    populateMenu();
    populateDock();
    updateWidgets(); // Initialize widgets

    // --- Custom Context Menu for Background ---
    const contextMenu = document.getElementById('context-menu');
    const uploadBgMenuItem = document.getElementById('upload-bg');
    const resetBgMenuItem = document.getElementById('reset-bg');
    const backgroundUploader = document.getElementById('background-uploader');
    const defaultWindowsBackground = "url('background.png') no-repeat center center fixed";
    const defaultMacosBackground = "url('background2.png') no-repeat center center fixed";

    function applyBackground(bgValue) {
        document.getElementById('desktop').style.background = bgValue;
        document.getElementById('desktop').style.backgroundSize = 'cover';
    }

    function loadSavedBackground() {
        const savedBg = localStorage.getItem('customBackground');
        if (savedBg) {
            applyBackground(savedBg);
            resetBgMenuItem.style.display = 'block';
        } else {
            resetBgMenuItem.style.display = 'none';
        }
    }

    // Initial load of background
    loadSavedBackground();

    desktop.addEventListener('contextmenu', (e) => {
        e.preventDefault(); // Prevent default right-click menu
        contextMenu.style.left = `${e.clientX}px`;
        contextMenu.style.top = `${e.clientY}px`;
        contextMenu.style.display = 'block';

        // Show/hide reset option based on whether a custom background is set
        if (localStorage.getItem('customBackground')) {
            resetBgMenuItem.style.display = 'block';
        } else {
            resetBgMenuItem.style.display = 'none';
        }
    });

    document.addEventListener('click', () => {
        contextMenu.style.display = 'none';
    });

    uploadBgMenuItem.addEventListener('click', () => {
        backgroundUploader.click();
    });

    backgroundUploader.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const fileType = file.type;
            if (fileType === 'image/png' || fileType === 'image/jpeg' || fileType === 'image/jpg') {
                const reader = new FileReader();
                reader.onload = (event) => {
                    const dataUrl = event.target.result;
                    localStorage.setItem('customBackground', `url('${dataUrl}')`);
                    applyBackground(`url('${dataUrl}')`);
                    resetBgMenuItem.style.display = 'block';
                };
                reader.readAsDataURL(file);
            } else {
                alert('Please upload a PNG or JPG image.');
            }
        }
    });

    resetBgMenuItem.addEventListener('click', () => {
        localStorage.removeItem('customBackground');
        const currentTheme = localStorage.getItem('theme') || 'windows';
        if (currentTheme === 'macos') {
            applyBackground(defaultMacosBackground);
        } else {
            applyBackground(defaultWindowsBackground);
        }
        resetBgMenuItem.style.display = 'none';
    });

    // Update applyTheme to respect custom background
    const originalApplyTheme = applyTheme;
    applyTheme = (theme) => {
        originalApplyTheme(theme);
        // If there's a custom background, it should override theme defaults
        if (localStorage.getItem('customBackground')) {
            applyBackground(localStorage.getItem('customBackground'));
        } else if (theme === 'macos') {
            applyBackground(defaultMacosBackground);
        } else {
            applyBackground(defaultWindowsBackground);
        }
    };
});

// Image Modal
const modal = document.getElementById('image-modal');
const modalImg = document.getElementById('modal-image');
const modalVideo = document.getElementById('modal-video');
const galleryImages = document.querySelectorAll('.gallery-image');
const galleryVideos = document.querySelectorAll('.gallery-video');
const closeModal = document.querySelector('.close-modal');

galleryImages.forEach(img => {
    img.addEventListener('click', () => {
        modal.style.display = 'block';
        modalImg.src = img.src;
        modalImg.style.display = 'block';
        modalVideo.style.display = 'none';
    });
});

galleryVideos.forEach(video => {
    video.addEventListener('click', (e) => {
        if (e.target === video) {
            modal.style.display = 'block';
            modalVideo.src = video.src;
            modalVideo.style.display = 'block';
            modalImg.style.display = 'none';
        }
    });
});

function closeTheModal() {
    modal.style.display = 'none';
    modalVideo.pause();
}

closeModal.addEventListener('click', closeTheModal);

modal.addEventListener('click', (e) => {
    if (e.target === modal) {
        closeTheModal();
    }
});
