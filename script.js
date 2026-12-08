
const map = L.map("map").setView([42.8746, 74.5698], 7);

// OpenStreetMap
L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    maxZoom: 19
}).addTo(map);

// Default marker
let marker = null;

// HTML elements
const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const searchBtn = document.getElementById("searchBtn");
const locationBtn = document.getElementById("locationBtn");

const placeName = document.getElementById("placeName");
const latitude = document.getElementById("latitude");
const longitude = document.getElementById("longitude");
const message = document.getElementById("message");

// Nominatim API request limiter
let lastRequestTime = 0;

async function requestGeocoding(url) {
    const elapsed = Date.now() - lastRequestTime;
    const delay = Math.max(0, 1100 - elapsed);

    if (delay > 0) {
        await new Promise(resolve => setTimeout(resolve, delay));
    }

    lastRequestTime = Date.now();

    const response = await fetch(url, {
        headers: {
            "Accept": "application/json"
        }
    });

    if (!response.ok) {
        throw new Error("Unable to connect to the location service.");
    }

    return response.json();
}

// Show messages
function showMessage(text, type = "") {
    message.textContent = text;
    message.className = "message " + type;
}

// Update location information
function updateLocation(name, lat, lon) {
    placeName.textContent = name;
    latitude.textContent = Number(lat).toFixed(6);
    longitude.textContent = Number(lon).toFixed(6);
}

// Add or move marker
function showMarker(lat, lon, name) {
    if (marker) {
        map.removeLayer(marker);
    }

    marker = L.marker([lat, lon]).addTo(map);
    marker.bindPopup(name).openPopup();

    map.flyTo([lat, lon], 13, {
        duration: 1.2
    });

    updateLocation(name, lat, lon);
}

// Search for a city or address
searchForm.addEventListener("submit", async function(event) {
    event.preventDefault();

    const query = searchInput.value.trim();

    if (!query) {
        showMessage("Please enter a city or address.", "error");
        return;
    }

    searchBtn.disabled = true;
    searchBtn.textContent = "Searching...";
    showMessage("Searching for location...");

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(query)}&limit=1`;

        const data = await requestGeocoding(url);

        if (data.length === 0) {
            showMessage("Location not found. Try another search.", "error");
            return;
        }

        const location = data[0];
        const lat = Number(location.lat);
        const lon = Number(location.lon);

        showMarker(lat, lon, location.display_name);

        showMessage("Location found successfully!", "success");

    } catch (error) {
        console.error(error);
        showMessage("Something went wrong. Please try again.", "error");

    } finally {
        searchBtn.disabled = false;
        searchBtn.textContent = "Search";
    }
});

// Find user's current location
locationBtn.addEventListener("click", function() {

    if (!navigator.geolocation) {
        showMessage("Geolocation is not supported by your browser.", "error");
        return;
    }

    locationBtn.disabled = true;
    locationBtn.textContent = "Getting location...";

    showMessage("Waiting for location permission...");

    navigator.geolocation.getCurrentPosition(
        async function(position) {

            const lat = position.coords.latitude;
            const lon = position.coords.longitude;

            showMarker(lat, lon, "Your current location");
            showMessage("Your location was detected!", "success");

            try {
                const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;

                const data = await requestGeocoding(url);

                if (data.display_name) {
                    marker.setPopupContent(data.display_name);
                    updateLocation(data.display_name, lat, lon);
                }

            } catch (error) {
                console.error(error);
                showMessage("Coordinates found, but address information is unavailable.");
            } finally {
                locationBtn.disabled = false;
                locationBtn.innerHTML = "<span>◎</span> Find My Location";
            }
        },

        function(error) {

            let errorMessage = "Unable to get your location.";

            if (error.code === 1) {
                errorMessage = "Location permission was denied. Please allow access.";
            } else if (error.code === 2) {
                errorMessage = "Your location is currently unavailable.";
            } else if (error.code === 3) {
                errorMessage = "Location request timed out. Please try again.";
            }

            showMessage(errorMessage, "error");

            locationBtn.disabled = false;
            locationBtn.innerHTML = "<span>◎</span> Find My Location";
        },

        {
            enableHighAccuracy: false,
            timeout: 15000,
            maximumAge: 60000
        }
    );
});

// Click anywhere on the map
map.on("click", async function(event) {

    const lat = event.latlng.lat;
    const lon = event.latlng.lng;

    showMarker(lat, lon, "Selected location");
    showMessage("Getting address information...");

    try {
        const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}`;

        const data = await requestGeocoding(url);

        if (data.display_name) {
            marker.setPopupContent(data.display_name);
            updateLocation(data.display_name, lat, lon);
            showMessage("Location selected successfully!", "success");
        } else {
            showMessage("Coordinates selected. Address not found.");
        }

    } catch (error) {
        console.error(error);
        showMessage("Coordinates selected, but address lookup failed.", "error");
    }
});
