
from fastapi import FastAPI

app = FastAPI(
    title="Twiggy Genie API",
    description="AI-Powered Food Ordering Agent Backend",
    version="1.0.0"
)


@app.get("/")
def home():
    return {
        "message": "Welcome to Twiggy Genie Backend!",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "service": "Twiggy Genie"
    }
