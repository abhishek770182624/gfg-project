import os
import sqlite3
import pandas as pd
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import google.generativeai as genai
from typing import List, Optional

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# Mount static files
app.mount("/static", StaticFiles(directory="../static"), name="static")

# In-memory database
conn = sqlite3.connect(":memory:", check_same_thread=False)

# Store schema globally for simplicity in prototype
current_schema = ""
table_name = "data_table"

class QueryRequest(BaseModel):
    query: str
    history: Optional[List[dict]] = []
    api_key: Optional[str] = None

@app.post("/upload")
async def upload_file(file: UploadFile = File(...)):
    global current_schema
    if not file.filename.endswith('.csv'):
        raise HTTPException(status_code=400, detail="Only CSV files are supported.")
    
    try:
        df = pd.read_csv(file.file)
        # Clean column names (strip spaces, replace invalid chars if necessary)
        df.columns = df.columns.str.strip().str.replace(' ', '_').str.replace('[^a-zA-Z0-9_]', '', regex=True)
        # Store in sqlite
        df.to_sql(table_name, conn, if_exists="replace", index=False)
        
        # Extract schema for LLM
        schema_info = []
        for col, dtype in zip(df.columns, df.dtypes):
            schema_info.append(f"{col} ({dtype})")
        
        current_schema = f"Table '{table_name}' with columns: " + ", ".join(schema_info)
        return {"message": "File uploaded and parsed successfully.", "columns": df.columns.tolist()}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/query")
async def process_query(req: QueryRequest):
    global current_schema
    if not current_schema:
         raise HTTPException(status_code=400, detail="No data uploaded yet. Please upload a CSV first.")
    
    api_key = os.environ.get("GEMINI_API_KEY", "AIzaSyC7-NlfE2G1P8iCca3H1Pjw3I4KskqeS-c")
    if not api_key:
        raise HTTPException(status_code=500, detail="Gemini API Key is missing in the backend configuration.")
        
    genai.configure(api_key=api_key)
    # Using gemini-2.5-flash since we are returning JSON
    model = genai.GenerativeModel('gemini-2.5-flash', generation_config={"response_mime_type": "application/json"})
    
    # Simple history formatting
    history_context = ""
    if req.history:
        history_context = "Previous Conversation History:\n"
        for h in req.history:
            history_context += f"{h['role']}: {h['content']}\n"
    
    prompt = f"""
You are an expert SQL Data Analyst and Visualization designer.
The user will ask you a question about their data.
Here is the schema of their SQLite database:
{current_schema}

{history_context}

User Question: {req.query}

Determine the BEST SQL query to answer this question.
Also determine the BEST Chart.js chart type to visualize this data (bar, line, pie, doughnut).
Return a valid JSON object with the following EXACT structure and NO markdown wrapping:
{{
  "sql": "SELECT ... FROM {table_name} ...",
  "chart_type": "bar", 
  "x_axis_column": "Exact name of the selected column to use for X-axis labels (or pie slices)",
  "y_axis_column": "Exact name of the selected column to use for Y-axis numerical values",
  "explanation": "A natural language explanation of the insight (1-2 sentences) addressing the user's question, including your thought process on why you chose this chart type.",
  "error": "If the question cannot be answered with the given schema, explain why here. Leave empty otherwise."
}}
"""
    try:
        response = model.generate_content(prompt)
        import json
        result = json.loads(response.text)
        
        if result.get("error"):
            return {"error": result["error"]}
            
        sql = result["sql"]
        # Execute SQL
        cursor = conn.cursor()
        cursor.execute(sql)
        rows = cursor.fetchall()
        
        # Get column names
        col_names = [description[0] for description in cursor.description]
        
        # Format results (list of dicts)
        data = [dict(zip(col_names, row)) for row in rows]
        
        return {
            "sql": sql,
            "chart_type": result.get("chart_type", "bar"),
            "x_axis_column": result.get("x_axis_column"),
            "y_axis_column": result.get("y_axis_column"),
            "explanation": result.get("explanation"),
            "data": data,
            "columns": col_names
        }
    except Exception as e:
        print("Error processing query:", e)
        raise HTTPException(status_code=500, detail=f"Failed to process query. The AI returned an invalid response, or the SQL was invalid. Internal error: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
