# Server RCON Password Rotation & Environment Variable

This note records the RCON password configuration and server operator rotation procedure for Arrakis Colonies.

## Environment Variable (`DUNE_RCON_PASSWORD`)

1. **Configuration**: All administrative server automation scripts in `tools/` (`rcon.py`, `build_vehicles.py`, `save_vehicles.py`) read the RCON password directly from the `DUNE_RCON_PASSWORD` environment variable.
2. **Setting the Variable**:
   - Bash / Linux / macOS: `export DUNE_RCON_PASSWORD='your_strong_password'`
   - PowerShell: `$env:DUNE_RCON_PASSWORD='your_strong_password'`
3. **Server Configuration**: Set `rcon.password` in the untracked `server.properties` file only, to match `DUNE_RCON_PASSWORD`. Never put a real password in the tracked `server.properties.example`, and never commit raw passwords to Git.

## Rotation Steps for Server Operators

1. Generate a new high-entropy password (32+ random characters).
2. Update `rcon.password` in the production `server.properties` file.
3. Update `DUNE_RCON_PASSWORD` on the production server host environment.
4. Restart the Minecraft server process to apply the new RCON credentials.
