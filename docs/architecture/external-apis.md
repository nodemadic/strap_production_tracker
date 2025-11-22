# External APIs

## PCB DFU (Device Firmware Update) Interface
- **Purpose:** Interface with the DFU flashing tool/script for PCB serial number assignment and firmware loading
- **Documentation:** To be provided by hardware team (internal tool)
- **Base URL(s):** Local process communication (not HTTP)
- **Authentication:** None (local process)
- **Rate Limits:** Sequential operation (one PCB at a time)

**Key Endpoints Used:**
- `CLI COMMAND` - Triggers DFU flash process with serial number parameter

**Integration Notes:** This is likely a command-line tool or local script that the backend will execute via child process. Need to coordinate with hardware team for exact interface specification.

*Note: The system is designed to be largely self-contained for the MVP. Future integrations may include company SSO system, shipping carrier APIs, ERP system for order import, and email service for notifications.*
