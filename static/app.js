document.addEventListener("DOMContentLoaded", () => {
    const dropZone = document.getElementById("dropZone");
    const fileInput = document.getElementById("fileInput");
    const uploadStatus = document.getElementById("uploadStatus");
    const schemaInfo = document.getElementById("schemaInfo");
    const columnList = document.getElementById("columnList");
    
    const queryForm = document.getElementById("queryForm");
    const queryInput = document.getElementById("queryInput");
    const sendBtn = document.getElementById("sendBtn");
    const clearBtn = document.getElementById("clearBtn");
    const chatHistory = document.getElementById("chatHistory");
    
    const emptyState = document.getElementById("emptyState");
    const chartPanel = document.getElementById("chartPanel");
    const chartTitle = document.getElementById("chartTitle");
    const insightExplanation = document.getElementById("insightExplanation");
    const apiKeyInput = document.getElementById("apiKey");
    
    let currentChart = null;
    let conversationHistory = [];

    // Chart.js global defaults
    Chart.defaults.color = "#9a9cae";
    Chart.defaults.font.family = "'Inter', sans-serif";
    Chart.defaults.plugins.tooltip.backgroundColor = "rgba(13, 15, 23, 0.9)";
    Chart.defaults.plugins.tooltip.padding = 12;
    Chart.defaults.plugins.tooltip.cornerRadius = 8;
    Chart.defaults.plugins.tooltip.titleFont = { size: 14, weight: 'bold' };

    // --- File Upload Logic ---
    dropZone.addEventListener("click", () => fileInput.click());

    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.classList.add("dragover");
    });

    dropZone.addEventListener("dragleave", () => {
        dropZone.classList.remove("dragover");
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.classList.remove("dragover");
        if (e.dataTransfer.files.length) {
            handleFileUpload(e.dataTransfer.files[0]);
        }
    });

    fileInput.addEventListener("change", (e) => {
        if (e.target.files.length) {
            handleFileUpload(e.target.files[0]);
        }
    });

    async function handleFileUpload(file) {
        if (!file.name.endsWith(".csv")) {
            showStatus("Please upload a CSV file.", "error");
            return;
        }

        showStatus("Uploading and parsing data...", "");
        
        const formData = new FormData();
        formData.append("file", file);

        try {
            const response = await fetch("http://localhost:8000/upload", {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || "Upload failed");
            }

            const data = await response.json();
            showStatus("Data ready for analysis!", "success");
            
            // Show columns
            columnList.innerHTML = "";
            data.columns.forEach(col => {
                const li = document.createElement("li");
                li.textContent = col;
                columnList.appendChild(li);
            });
            schemaInfo.classList.remove("hidden");
            
            // Enable chat
            queryInput.disabled = false;
            sendBtn.disabled = false;
            clearBtn.disabled = false;
            queryInput.focus();

        } catch (error) {
            showStatus(error.message, "error");
        }
    }

    function showStatus(msg, type) {
        uploadStatus.textContent = msg;
        uploadStatus.className = "status-message";
        if (type === "success") uploadStatus.classList.add("status-success");
        if (type === "error") uploadStatus.classList.add("status-error");
    }

    // --- Chat & Query Logic ---
    queryForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        const query = queryInput.value.trim();
        if (!query) return;

        // Add user message to UI
        addChatMessage("user", query);
        queryInput.value = "";
        
        // Disable input while loading
        queryInput.disabled = true;
        sendBtn.disabled = true;
        sendBtn.innerHTML = '<i class="ph ph-spinner-gap spinner"></i>';

        try {
            const response = await fetch("http://localhost:8000/query", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    query: query,
                    history: conversationHistory
                })
            });

            if (!response.ok) {
                const err = await response.json();
                throw new Error(err.detail || "Error processing query");
            }

            const data = await response.json();
            
            if (data.error) {
                addChatMessage("system", `I couldn't answer that: ${data.error}`);
            } else {
                addChatMessage("system", "Here is your dashboard based on the data requested.");
                // Add to history
                conversationHistory.push({ role: "user", content: query });
                conversationHistory.push({ role: "model", content: "Returned a dashboard for: " + data.sql });
                
                renderDashboard(data, query);
            }

        } catch (error) {
            addChatMessage("system", "Error: " + error.message);
        } finally {
            queryInput.disabled = false;
            sendBtn.disabled = false;
            sendBtn.innerHTML = '<i class="ph ph-paper-plane-right"></i>';
            queryInput.focus();
        }
    });

    let chartInstances = [];

    // --- Clear Logic ---
    clearBtn.addEventListener("click", () => {
        conversationHistory = [];
        chatHistory.innerHTML = "";
        
        // Destroy all charts and remove from DOM
        chartInstances.forEach(chart => chart.destroy());
        chartInstances = [];
        const dashboardArea = document.getElementById("dashboardArea");
        const panels = dashboardArea.querySelectorAll('.chart-container');
        panels.forEach(panel => panel.remove());
        
        emptyState.classList.remove("hidden");
    });

    function addChatMessage(sender, text) {
        const msgDiv = document.createElement("div");
        msgDiv.className = `message ${sender}`;
        msgDiv.textContent = text;
        chatHistory.appendChild(msgDiv);
        chatHistory.scrollTop = chatHistory.scrollHeight;
    }

    // --- Dashboard Rendering Logic ---
    function renderDashboard(data, queryContext) {
        const dashboardArea = document.getElementById("dashboardArea");
        emptyState.classList.add("hidden");
        
        // Create container
        const panel = document.createElement("div");
        panel.className = "chart-container glass-panel";
        
        const canvasId = `chart_${Date.now()}`;

        panel.innerHTML = `
            <div class="chart-header">
                <h3>Insights for: "${queryContext}"</h3>
                <div class="chart-actions">
                    <button class="btn-icon" title="Save Dashboard as active"><i class="ph ph-check"></i></button>
                </div>
            </div>
            <div class="canvas-wrapper">
                 <canvas id="${canvasId}"></canvas>
            </div>
            <p class="explanation-text">${data.explanation}</p>
        `;

        // Add to DOM at the top of the history feed
        dashboardArea.prepend(panel);
        dashboardArea.scrollTo({ top: 0, behavior: 'smooth' });

        const ctx = document.getElementById(canvasId).getContext("2d");

        const labels = data.data.map(row => String(row[data.x_axis_column]));
        const values = data.data.map(row => Number(row[data.y_axis_column]));

        // Color palettes based on modern UI
        const backgroundColors = [
            'rgba(99, 102, 241, 0.8)',
            'rgba(168, 85, 247, 0.8)',
            'rgba(236, 72, 153, 0.8)',
            'rgba(16, 185, 129, 0.8)',
            'rgba(245, 158, 11, 0.8)',
            'rgba(59, 130, 246, 0.8)'
        ];

        const chartConfig = {
            type: data.chart_type,
            data: {
                labels: labels,
                datasets: [{
                    label: data.y_axis_column,
                    data: values,
                    backgroundColor: data.chart_type === 'line' ? 'rgba(99, 102, 241, 0.2)' : backgroundColors,
                    borderColor: data.chart_type === 'line' ? 'rgba(99, 102, 241, 1)' : 'rgba(255,255,255,0.1)',
                    borderWidth: 2,
                    fill: data.chart_type === 'line' ? true : false,
                    tension: 0.4,
                    borderRadius: data.chart_type === 'bar' ? 6 : 0,
                    pointBackgroundColor: '#fff',
                    pointBorderColor: 'rgba(99, 102, 241, 1)',
                    pointRadius: 4,
                    pointHoverRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                layout: {
                    padding: 24
                },
                plugins: {
                    legend: {
                        display: data.chart_type === 'pie' || data.chart_type === 'doughnut',
                        position: 'right',
                        labels: { 
                            color: '#f0f0f5',
                            font: { size: 14 }
                        },
                        title: {
                            display: true,
                            text: data.x_axis_column,
                            color: '#9a9cae',
                            font: { size: 14, weight: 'bold' }
                        }
                    }
                },
                scales: (data.chart_type === 'pie' || data.chart_type === 'doughnut') ? {} : {
                    y: {
                        beginAtZero: true,
                        grid: {
                            color: 'rgba(255, 255, 255, 0.05)',
                            drawBorder: false
                        },
                        ticks: { color: '#9a9cae' },
                        title: {
                            display: true,
                            text: data.y_axis_column,
                            color: '#f0f0f5',
                            font: { size: 14, weight: 'bold' }
                        }
                    },
                    x: {
                        grid: {
                            display: false,
                            drawBorder: false
                        },
                        ticks: { color: '#9a9cae' },
                        title: {
                            display: true,
                            text: data.x_axis_column,
                            color: '#f0f0f5',
                            font: { size: 14, weight: 'bold' }
                        }
                    }
                }
            }
        };

        const newChart = new Chart(ctx, chartConfig);
        chartInstances.push(newChart);
    }
});
