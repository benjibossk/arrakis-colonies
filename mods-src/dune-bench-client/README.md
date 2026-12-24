# Dune - Bench client

For automated tests only, never shipped with the pack.

A test client started in the background must not disturb the person using the PC. With this mod the window
opens without the focus, and the game never hides, locks or moves the real cursor. The game still behaves as if
it were active, so scripted keys and clicks keep working.

`config/fml.toml` of the test client needs `earlyWindowControl = false`: the early loading window opens before
any mod is loaded and takes the focus.
