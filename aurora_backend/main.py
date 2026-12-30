import os

import uvicorn

if __name__ == "__main__":
    uvicorn.run("app.api:app", host=os.getenv("AURORA_HOST", "127.0.0.1"), port=int(os.getenv("AURORA_PORT", "8000")))
