"""Runtime configuration. Everything comes from environment variables
(set by Docker / the Kubernetes ConfigMap) so no code change is needed per environment."""

import os


class Settings:
    app_env: str = os.getenv("APP_ENV", "development")
    app_version: str = os.getenv("APP_VERSION", "dev")
    log_level: str = os.getenv("LOG_LEVEL", "info")
    # Directory containing the built React app. Empty/missing => API only.
    static_dir: str = os.getenv("STATIC_DIR", "")


settings = Settings()
