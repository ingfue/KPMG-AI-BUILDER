from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Azure Storage — covers both Blob and Table Storage
    azure_storage_connection_string: str = ""

    # Azure OpenAI
    azure_openai_endpoint: str = ""
    azure_openai_key: str = ""
    azure_openai_deployment: str = "gpt-4.1"

    # Azure Video Indexer
    vi_account_id: str = ""
    vi_location: str = "trial"
    vi_subscription_key: str = ""

    # CORS — comma-separated origins
    cors_origins: str = "http://localhost:5173"

    class Config:
        env_file = ".env"
        case_sensitive = False


settings = Settings()
