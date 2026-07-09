from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite:///./aso.db"
    app_name: str = "SimpleASO"
    debug: bool = True
    cors_origins: list[str] = ["http://localhost:3000", "http://localhost:3001"]
    apple_search_api_base: str = "https://api.appstoreconnect.apple.com/v1"
    itunes_search_api: str = "https://itunes.apple.com/search"
    itunes_lookup_api: str = "https://itunes.apple.com/lookup"

    class Config:
        env_file = ".env"


settings = Settings()
