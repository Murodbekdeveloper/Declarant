from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", case_sensitive=False, extra="ignore")

    # Gemini
    gemini_api_key: str = ""                  # Asosiy
    gemini_api_keys_backup: str = ""          # Vergul bilan ajratilgan zaxira keylar
    gemini_model: str = "gemini-2.5-flash"

    # Telegram — deklaratsiyani tasdiqlash uchun
    telegram_bot_token: str = "8710954550:AAGq73u_oqzQxscpa9zR5f89HxorH8nolJw"
    telegram_chat_id: str = "7698714928"      # @unbrackX

    @property
    def gemini_keys_list(self) -> list[str]:
        """Barcha keylar (asosiy + zaxira) — tartibida."""
        keys = []
        if self.gemini_api_key:
            keys.append(self.gemini_api_key.strip())
        for k in (self.gemini_api_keys_backup or "").split(","):
            k = k.strip()
            if k and k not in keys:
                keys.append(k)
        return keys

    # DB (default SQLite — demo uchun. Production: postgresql+psycopg2://...)
    database_url: str = "sqlite:///./bojxona.db"

    # App
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    app_debug: bool = True
    upload_dir: str = "./uploads"
    max_file_size_mb: int = 20

    # PDF
    max_pdf_pages: int = 10
    pdf_render_dpi: int = 200

    # CORS
    cors_origins: str = "http://localhost:3000,http://localhost:5173"

    @property
    def cors_origins_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]


settings = Settings()
