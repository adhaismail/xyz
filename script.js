// CONFIGURATION
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbyv5R18xHa74Aib9Ua78eFy3bkdrQ8zr8j89o1cy3Rz9mG2RiwJYE6cSJAtOty81P2W/exec";

let mainChart;

// Range Definitions for Gauges
const RANGES = {
    temp: { min: 0, max: 50 },
    hum: { min: 0, max: 100 },
    vol: { min: 0, max: 15 },
    lvl: { min: 0, max: 100 },
    deb: { min: 0, max: 20 }
};

async function fetchData() {
    try {
        const response = await fetch(SCRIPT_URL);
        const data = await response.json();

        if (data && data.length > 0) {
            updateDashboard(data);
            document.getElementById('connection-status').style.background = '#4ade80';
        }
    } catch (error) {
        console.error("Error fetching data:", error);
        document.getElementById('connection-status').style.background = '#f87171';
    }
}

function updateDashboard(data) {
    const latest = data[data.length - 1];

    // Update Main Values
    updateGauge('temp', latest.temp, 1);
    updateGauge('hum', latest.hum, 0);
    updateGauge('vol', latest.volume, 2);
    updateGauge('lvl', latest.level, 0);
    updateGauge('deb', latest.debit || 0, 1);

    // Calculate High/Low for the last 24 hours (data provided by script)
    calculateStats(data, 'temp', 'temp');
    calculateStats(data, 'hum', 'hum');
    calculateStats(data, 'volume', 'vol');
    calculateStats(data, 'level', 'lvl');
    calculateStats(data, 'debit', 'deb');

    document.getElementById('last-update').innerText = `Last sync: ${latest.timestamp}`;

    updateMainChart(data);
}

function updateGauge(id, value, decimals) {
    const valElement = document.getElementById(`val-${id}`);
    const needle = document.getElementById(`needle-${id}`);
    const path = document.getElementById(`gauge-${id}-path`);

    const range = RANGES[id];
    let percent = (value - range.min) / (range.max - range.min);
    percent = Math.max(0, Math.min(1, percent));

    // Update Text
    valElement.innerText = parseFloat(value).toFixed(decimals);

    // Update Needle (0 to 180 degrees)
    const rotation = percent * 180;
    needle.style.transform = `rotate(${rotation}deg)`;

    // Update SVG Path (stroke-dashoffset from 126 to 0)
    const offset = 126 - (percent * 126);
    path.style.strokeDashoffset = offset;
}

function calculateStats(data, dataKey, uiId) {
    let high = -Infinity;
    let low = Infinity;
    let highTime = "";
    let lowTime = "";

    data.forEach(d => {
        const val = parseFloat(d[dataKey] || 0);
        const time = d.timestamp.split(' ')[1].substring(0, 5); // HH:mm

        if (val > high) {
            high = val;
            highTime = time;
        }
        if (val < low) {
            low = val;
            lowTime = time;
        }
    });

    document.getElementById(`${uiId}-high`).innerText = high.toFixed(uiId === 'vol' ? 2 : 1);
    document.getElementById(`${uiId}-low`).innerText = low.toFixed(uiId === 'vol' ? 2 : 1);
    document.getElementById(`${uiId}-high-time`).innerText = highTime;
    document.getElementById(`${uiId}-low-time`).innerText = lowTime;
}

function initChart() {
    const ctx = document.getElementById('mainChart').getContext('2d');

    const gradientBlue = ctx.createLinearGradient(0, 0, 0, 400);
    gradientBlue.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
    gradientBlue.addColorStop(1, 'transparent');

    mainChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'Temperature',
                    data: [],
                    borderColor: '#38bdf8',
                    backgroundColor: gradientBlue,
                    fill: true,
                    tension: 0.4,
                    yAxisID: 'y'
                },
                {
                    label: 'Water Level',
                    data: [],
                    borderColor: '#4ade80',
                    borderDash: [5, 5],
                    tension: 0.4,
                    yAxisID: 'y1'
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { labels: { color: '#94a3b8', font: { family: 'Outfit' } } }
            },
            scales: {
                x: {
                    grid: { display: false },
                    ticks: { color: '#64748b', maxRotation: 0 }
                },
                y: {
                    position: 'left',
                    grid: { color: 'rgba(255,255,255,0.05)' },
                    ticks: { color: '#38bdf8' }
                },
                y1: {
                    position: 'right',
                    grid: { display: false },
                    ticks: { color: '#4ade80' }
                }
            }
        }
    });
}

function updateMainChart(data) {
    // Show only every Nth data point for better chart performance if history is long
    const step = Math.ceil(data.length / 50);
    const filteredData = data.filter((_, i) => i % step === 0);

    mainChart.data.labels = filteredData.map(d => d.timestamp.split(' ')[1].substring(0, 5));
    mainChart.data.datasets[0].data = filteredData.map(d => d.temp);
    mainChart.data.datasets[1].data = filteredData.map(d => d.level);
    mainChart.update('none'); // Update without animation for performance
}

// Start
initChart();
fetchData();
setInterval(fetchData, 10000); // 10 seconds refresh
