# GKE Node Pool Explorer

A beautiful, modern web application for querying and visualizing Google Kubernetes Engine (GKE) node pools. Built with **FastAPI** and **Vanilla JS/CSS**.

## Features

- **Label Search**: Filter nodes by specific Kubernetes labels (Key/Value).
- **Node Name Search**: Fuzzy search functionality to find nodes by name.
- **Visuals**: Premium dark-mode UI with glassmorphism effects.
- **Details**: View Node Name, Status (Ready/NotReady), Node Pool, and Capacity (CPU/Memory).

## Prerequisites

- **Python 3.8+**
- **Kubectl** configured with access to your GKE cluster.
- **Google Cloud SDK** (optional, for authentication).

## Installation

1. **Clone the repository** (if applicable) or navigate to the project directory.

2. **Create and Activate Virtual Environment**:
   ```bash
   python3 -m venv venv
   source venv/bin/activate
   ```

3. **Install Python Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```
   *Note: If you are in a Google internal environment, ensure you run `gcert` first.*

## Usage

1. **Start the Backend Server**:
   ```bash
   uvicorn main:app --reload
   ```

2. **Access the Application**:
   Open your browser and navigate to:
   [http://localhost:8000](http://localhost:8000)

3. **Query Nodes**:
   - **Label Search Tab**: Enter a label key (e.g., `cloud.google.com/gke-nodepool`) and optional value.
   - **Name Search Tab**: Enter part of a node name to search across the cluster.

## Troubleshooting

- **"Stuck" Search**: If the search hangs, check your terminal for errors. Ensure you have valid credentials (`kubectl get nodes` works).
- **Authentication Errors**: Run `gcloud auth login` or `gcloud container clusters get-credentials ...` to refresh your kubeconfig.

## Project Structure

- `main.py`: FastAPI backend service.
- `static/`: Frontend assets (HTML, CSS, JS).
- `requirements.txt`: Python package dependencies.
