# Conversational AI for Instant Business Intelligence Dashboards

An intelligent system that allows non-technical users to generate fully functional, interactive data dashboards using natural language prompts.

## Features
- **CSV Upload:** Seamlessly drop your dataset and get the schema auto-analyzed.
- **Chat Interface:** Ask plain-English questions about your data.
- **Dynamic Charting:** Automatically generates the best Chart.js visualization (Bar, Line, Pie, Doughnut) along with the data.
- **Follow-up Questions:** Maintains conversation history so you can filter or alter previous visualizations.
- **Modern Aesthetics:** Dark-mode, glassmorphic UI design matching premium enterprise BI tools.
- **Explainable AI:** Provides a short context text explaining the insight and chart choice.

## Prerequisite
- Python 3.9+
- A Google Gemini API Key

## Setup & Installation (Windows CMD)

1. Open **Command Prompt** (`cmd`).

2. Navigate to your project folder:
   ```cmd
   cd "C:\Users\harsh\Antigravity tasks\Hackathon\ai-bi-dashboard"
   ```

3. We recommend creating a virtual environment to keep dependencies clean. Run:
   ```cmd
   python -m venv venv
   ```

4. Activate the virtual environment:
   ```cmd
   venv\Scripts\activate
   ```

5. Navigate to the `backend` directory:
   ```cmd
   cd backend
   ```

6. Install the required Python packages:
   ```cmd
   pip install -r requirements.txt
   ```

7. Start the FastAPI backend server:
   ```cmd
   python -m uvicorn main:app --reload
   ```

8. Leave the terminal running. Open your browser and navigate to:
   ```
   http://localhost:8000/static/index.html
   ```

## Usage Instructions

1. **Upload Data:** Drag and drop the provided `sample_sales.csv` (or any of your own CSV files) into the Data Source area. Wait for the success message.
2. **Ask Questions:** In the bottom chat bar, type queries like:
   - *"Show me the total revenue by region as a bar chart."*
   - *"What are the total units sold by category? Show me a pie chart."*
   - *"Filter the previous chart to only show the East region."*

## Technology Stack
- **Frontend:** Vanilla HTML/CSS/Vanilla JS with custom Glassmorphism UI, Chart.js, Phosphor Icons.
- **Backend:** Python FastAPI, Uvicorn, SQLite (In-Memory), Pandas.
- **LLM:** Google Gemini 2.5 Flash API (Text-to-SQL + JSON schema generation).

## Evaluation Criteria Addressed
- **Accuracy:** The backend constructs SQL efficiently by passing the table schema into the Gemini prompt. Error handling is built-in.
- **Aesthetics & UX:** Responsive layout, interactive charts, loading states, intuitive user flow.
- **Approach & Innovation:** Agentic workflow parsing schema to LLM, creating reliable JSON objects that feed dynamically into Chart.js rendering without manual intervention.
- **Bonus:** Chat history is maintained for follow-up questions, and the system accepts ANY CSV dynamically instead of relying on a hardcoded DB schema.
