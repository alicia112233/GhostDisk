@echo off
rem Headless Kiro CLI workflow: the poltergeist attacks, the warden reviews, then everything is verified.
rem Requires kiro-cli and a stored login (or KIRO_API_KEY).
setlocal
kiro-cli chat --v3 --no-interactive --agent poltergeist-tester --trust-all-tools "Find one new way to make the GhostDisk codec or validator accept bad data. Write the smallest failing test and run it. Report what you found." || exit /b 1
kiro-cli chat --v3 --no-interactive --agent integrity-warden --trust-all-tools "Run npm run test:core. If any test fails, fix src/core so properties P1-P8 hold, then rerun and report." || exit /b 1
call npm run verify
